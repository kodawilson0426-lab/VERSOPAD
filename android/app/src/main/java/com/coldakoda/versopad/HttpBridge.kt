package com.coldakoda.versopad

import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URI
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction
import java.util.Base64
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import java.util.zip.GZIPInputStream
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SNIHostName
import javax.net.ssl.SSLParameters
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

/**
 * Native HTTP transport for user-configured sync (C2). Canonical source
 * in native/kotlin/, mirrored to android/app/src/main/java/.
 *
 * Why not HttpURLConnection: Android's implementation rejects request
 * methods outside GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS/TRACE with
 * ProtocolException, and WebDAV sync needs PROPFIND and MKCOL. This is
 * a small original HTTP/1.1 client over Socket/SSLSocket instead — no
 * new dependency, and full control over redirect/auth policy:
 *
 *  - HTTPS only; plain HTTP is refused (INSECURE_URL) except
 *    localhost/127.0.0.1/[::1] for local dev servers. TLS uses the
 *    platform default trust manager (system CAs), SNI, and hostname
 *    verification (endpoint identification + explicit verifier check).
 *  - Redirects (301/302/303/307/308 with Location, max
 *    [MAX_REDIRECTS]) are followed manually. Authorization and Cookie
 *    are stripped when the host changes; an https -> http downgrade is
 *    refused; 301/302/303 rewrite non-GET/HEAD to GET without a body.
 *    A 3xx without Location (e.g. Google Drive's 308 resume signal)
 *    is returned to the caller as-is.
 *  - Response body capped at [MAX_RESPONSE_BYTES] (decompressed);
 *    header block capped at [MAX_HEADER_BYTES]. Chunked and
 *    Content-Length framing, gzip content-encoding, and
 *    connection-close bodies are supported. One request per
 *    connection (Connection: close); no keep-alive pool to leak auth
 *    across hosts.
 *  - Whole-request deadline from timeoutMs (connect + redirects +
 *    body), enforced by per-read socket timeouts plus a watchdog that
 *    closes the socket at the deadline (Java sockets have no write
 *    timeout, so a server that stops reading could otherwise pin the
 *    worker thread forever). DNS resolution itself is not
 *    interruptible; the platform resolver bounds it in practice.
 *    Error messages are generic and never embed the URL, host, or
 *    headers — credentials travel in Authorization.
 *  - Interim 1xx responses (100 Continue, 103 Early Hints) are
 *    consumed and the final response read; unsupported
 *    Transfer-/Content-Encoding fails closed instead of returning
 *    garbled bytes as a successful sync payload.
 *
 * This file has no Android imports on purpose: it is plain JVM
 * (java.net / javax.net.ssl) so it can be host-tested against a local
 * server. The plugin validates inputs (mirroring bridge.ts) and runs
 * [execute] on a worker thread.
 */
object HttpBridge {

    const val MAX_RESPONSE_BYTES = 32 * 1024 * 1024
    const val MAX_REQUEST_BYTES = 64 * 1024 * 1024
    const val MAX_REDIRECTS = 5
    const val MAX_HEADER_BYTES = 64 * 1024
    const val MAX_RESPONSE_HEADERS = 200
    private const val MAX_CONNECT_TIMEOUT_MS = 20_000
    private const val MAX_INTERIM_RESPONSES = 8
    private const val BUFFER_BYTES = 64 * 1024

    const val CODE_INVALID_ARGUMENT = "INVALID_ARGUMENT"
    const val CODE_INSECURE_URL = "INSECURE_URL"
    const val CODE_NETWORK_ERROR = "NETWORK_ERROR"
    const val CODE_RESPONSE_TOO_LARGE = "RESPONSE_TOO_LARGE"

    class HttpBridgeException(val code: String, message: String) :
        Exception(message)

    data class Request(
        val url: String,
        val method: String,
        val headers: Map<String, String>,
        val body: ByteArray?,
        val timeoutMs: Int,
    )

    data class Response(
        val status: Int,
        /** Lowercase header names; repeated headers joined with ", ". */
        val headers: Map<String, String>,
        val bodyText: String,
        /** Present only when the body is not valid UTF-8 (bodyText lossy). */
        val bodyBase64: String?,
    )

    private fun networkError(): HttpBridgeException = HttpBridgeException(
        CODE_NETWORK_ERROR,
        "Network request failed. Check the server address and connection.",
    )

    fun isLocalhost(host: String): Boolean {
        val normalized = host.lowercase(Locale.ROOT).removeSurrounding("[", "]")
        return normalized == "localhost" ||
            normalized == "127.0.0.1" ||
            normalized == "::1"
    }

    /**
     * Validate a request/redirect URL: absolute http(s), host present,
     * no embedded credentials, HTTPS unless localhost. Returns the
     * parsed URI (fragment ignored by the caller).
     */
    fun validateUrl(rawUrl: String): URI {
        val uri = try {
            URI(rawUrl)
        } catch (e: Exception) {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT,
                "url must be a valid absolute URL",
            )
        }
        val scheme = uri.scheme?.lowercase(Locale.ROOT)
        if (scheme != "https" && scheme != "http") {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT,
                "url must use https (http is allowed only for localhost)",
            )
        }
        val host = uri.host
        if (host.isNullOrEmpty()) {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT,
                "url must contain a host",
            )
        }
        if (scheme == "http" && !isLocalhost(host)) {
            throw HttpBridgeException(
                CODE_INSECURE_URL,
                "Refusing plain HTTP to a non-localhost server; use HTTPS " +
                    "so credentials and tokens are not readable on the path.",
            )
        }
        if (uri.userInfo != null) {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT,
                "url must not contain embedded credentials",
            )
        }
        if (uri.port != -1 && (uri.port < 1 || uri.port > 65535)) {
            throw HttpBridgeException(CODE_INVALID_ARGUMENT, "url port is invalid")
        }
        return uri
    }

    /** Execute one request, following redirects per the policy above. */
    fun execute(request: Request): Response {
        if (request.body != null && request.body.size > MAX_REQUEST_BYTES) {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT,
                "request body must be at most $MAX_REQUEST_BYTES bytes",
            )
        }
        val deadline = System.currentTimeMillis() + request.timeoutMs
        var uri = validateUrl(request.url)
        var method = request.method
        var headers: Map<String, String> = LinkedHashMap(request.headers)
        var body = request.body

        var hop = 0
        while (true) {
            val raw = executeOnce(uri, method, headers, body, deadline)
            val location = raw.headers["location"]
            val isRedirect = raw.status in REDIRECT_STATUSES &&
                !location.isNullOrEmpty()
            if (!isRedirect) return raw.toResponse()

            if (hop >= MAX_REDIRECTS) {
                throw HttpBridgeException(
                    CODE_NETWORK_ERROR,
                    "Too many redirects (more than $MAX_REDIRECTS)",
                )
            }
            hop++
            val next = try {
                validateUrl(uri.resolve(location).toString())
            } catch (e: HttpBridgeException) {
                throw e
            } catch (e: Exception) {
                throw networkError()
            }
            if (uri.scheme.equals("https", true) &&
                next.scheme.equals("http", true)
            ) {
                throw HttpBridgeException(
                    CODE_INSECURE_URL,
                    "Refusing redirect from HTTPS to plain HTTP.",
                )
            }
            val nextHeaders = LinkedHashMap(headers)
            if (!sameHost(uri, next)) {
                nextHeaders.keys.removeAll {
                    it.equals("authorization", true) ||
                        it.equals("cookie", true) ||
                        it.equals("cookie2", true)
                }
            }
            // Fetch-spec rewrite: 303 turns any method but GET/HEAD
            // into GET; 301/302 rewrite only POST (rewriting e.g. a
            // WebDAV PROPFIND that a server 301s to a trailing-slash
            // URL would silently turn the listing into a GET).
            val rewrites = when (raw.status) {
                303 -> method != "GET" && method != "HEAD"
                301, 302 -> method == "POST"
                else -> false
            }
            if (rewrites) {
                method = "GET"
                body = null
                nextHeaders.keys.removeAll {
                    it.equals("content-type", true) ||
                        it.equals("content-length", true)
                }
            }
            headers = nextHeaders
            uri = next
        }
    }

    private val REDIRECT_STATUSES = setOf(301, 302, 303, 307, 308)

    private fun effectivePort(uri: URI): Int =
        if (uri.port != -1) uri.port
        else if (uri.scheme.equals("https", true)) 443 else 80

    private fun sameHost(a: URI, b: URI): Boolean =
        a.host.equals(b.host, true) && effectivePort(a) == effectivePort(b)

    private class RawResponse(
        val status: Int,
        val headers: Map<String, String>,
        val body: ByteArray,
    ) {
        fun toResponse(): Response {
            val strict = try {
                Charsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(body))
                    .toString()
            } catch (e: CharacterCodingException) {
                null
            }
            return if (strict != null) {
                Response(status, headers, strict, null)
            } else {
                Response(
                    status,
                    headers,
                    String(body, Charsets.UTF_8),
                    Base64.getEncoder().encodeToString(body),
                )
            }
        }
    }

    private fun remainingMs(deadline: Long): Int {
        val remaining = deadline - System.currentTimeMillis()
        if (remaining <= 0) throw networkError()
        return remaining.coerceAtMost(Int.MAX_VALUE.toLong()).toInt()
    }

    private fun executeOnce(
        uri: URI,
        method: String,
        headers: Map<String, String>,
        body: ByteArray?,
        deadline: Long,
    ): RawResponse {
        val host = uri.host.removeSurrounding("[", "]")
        val port = effectivePort(uri)
        val useTls = uri.scheme.equals("https", true)
        val socketRef = AtomicReference<Socket?>(null)
        val watchdog = startDeadlineWatchdog(socketRef, deadline)
        try {
            // Build (and validate) the request head before connecting,
            // so a malformed method/header fails as INVALID_ARGUMENT
            // without opening a connection to the server first.
            val requestHead = buildRequestHead(uri, method, headers, body)
            val socket = openSocket(host, port, useTls, deadline) {
                socketRef.set(it)
            }
            socket.soTimeout = remainingMs(deadline)
            val out = socket.getOutputStream()
            out.write(requestHead)
            if (body != null && body.isNotEmpty()) {
                // Chunked writes with deadline checks; the watchdog
                // covers a single write blocked on a non-reading peer.
                var offset = 0
                while (offset < body.size) {
                    if (System.currentTimeMillis() > deadline) {
                        throw networkError()
                    }
                    val chunk = minOf(BUFFER_BYTES, body.size - offset)
                    out.write(body, offset, chunk)
                    offset += chunk
                }
            }
            out.flush()

            val input = BufferedInputStream(socket.getInputStream(), BUFFER_BYTES)
            val reader = LineReader(input, deadline, socket)
            // Consume interim 1xx (100 Continue / 103 Early Hints from
            // CDNs) and read the final response that follows on the
            // same connection. 101 Switching Protocols is never
            // expected here and fails closed.
            var interimCount = 0
            while (true) {
                val statusLine = reader.readLine(MAX_HEADER_BYTES)
                    ?: throw networkError()
                val status = parseStatusLine(statusLine)
                val responseHeaders = readHeaders(reader)
                if (status in 100..199) {
                    if (status == 101 || ++interimCount > MAX_INTERIM_RESPONSES) {
                        throw networkError()
                    }
                    continue
                }
                val responseBody = readBody(
                    method, status, responseHeaders, input, reader,
                    deadline, socket,
                )
                return RawResponse(status, responseHeaders, responseBody)
            }
        } catch (e: HttpBridgeException) {
            throw e
        } catch (e: IOException) {
            throw networkError()
        } catch (e: RuntimeException) {
            throw networkError()
        } finally {
            watchdog.cancel()
            try {
                socketRef.get()?.close()
            } catch (_: IOException) {
                // Closing a failed socket must not mask the real result.
            }
        }
    }

    /**
     * Closes the in-flight socket when the whole-request deadline
     * passes, unblocking any read/write/handshake stuck on a peer
     * that stopped cooperating. One short-lived daemon thread per
     * request hop; cancelled (interrupted) on completion.
     */
    private class DeadlineWatchdog(private val thread: Thread) {
        private val cancelled = AtomicBoolean(false)
        fun cancel() {
            cancelled.set(true)
            thread.interrupt()
        }
        fun isCancelled(): Boolean = cancelled.get()
    }

    private fun startDeadlineWatchdog(
        socketRef: AtomicReference<Socket?>,
        deadline: Long,
    ): DeadlineWatchdog {
        lateinit var watchdog: DeadlineWatchdog
        val thread = Thread({
            try {
                val waitMs = deadline - System.currentTimeMillis()
                if (waitMs > 0) Thread.sleep(waitMs)
            } catch (_: InterruptedException) {
                return@Thread
            }
            if (!watchdog.isCancelled()) {
                try {
                    socketRef.get()?.close()
                } catch (_: IOException) {
                    // The request thread reports the failure itself.
                }
            }
        }, "versopad-http-deadline")
        thread.isDaemon = true
        watchdog = DeadlineWatchdog(thread)
        thread.start()
        return watchdog
    }

    private fun openSocket(
        host: String,
        port: Int,
        useTls: Boolean,
        deadline: Long,
        onSocketCreated: (Socket) -> Unit,
    ): Socket {
        val connectTimeout = minOf(remainingMs(deadline), MAX_CONNECT_TIMEOUT_MS)
        val address = InetSocketAddress(host, port)
        if (!useTls) {
            val socket = Socket()
            onSocketCreated(socket)
            socket.connect(address, connectTimeout)
            return socket
        }
        val factory = SSLSocketFactory.getDefault() as SSLSocketFactory
        val socket = factory.createSocket() as SSLSocket
        onSocketCreated(socket)
        val params: SSLParameters = socket.sslParameters
        // Hostname verification during the handshake, plus SNI for
        // IP-literal hosts skipped (SNI must be a DNS name).
        params.endpointIdentificationAlgorithm = "HTTPS"
        if (!isIpLiteral(host)) {
            params.serverNames = listOf(SNIHostName(host))
        }
        socket.sslParameters = params
        socket.connect(address, connectTimeout)
        socket.soTimeout = remainingMs(deadline)
        socket.startHandshake()
        // Belt and braces: verify the peer identity explicitly too.
        val verifier = HttpsURLConnection.getDefaultHostnameVerifier()
        if (!verifier.verify(host, socket.session)) {
            try {
                socket.close()
            } catch (_: IOException) {
            }
            throw networkError()
        }
        return socket
    }

    private fun isIpLiteral(host: String): Boolean =
        host.contains(':') || host.all { it.isDigit() || it == '.' }

    private fun buildRequestHead(
        uri: URI,
        method: String,
        headers: Map<String, String>,
        body: ByteArray?,
    ): ByteArray {
        val path = uri.rawPath?.ifEmpty { "/" } ?: "/"
        val target = if (uri.rawQuery != null) "$path?${uri.rawQuery}" else path
        val hostHeader = buildString {
            // URI.getHost() keeps IPv6 brackets on some runtimes.
            val host = uri.host.removeSurrounding("[", "]")
            if (host.contains(':')) append('[').append(host).append(']')
            else append(host)
            val defaultPort =
                if (uri.scheme.equals("https", true)) 443 else 80
            if (uri.port != -1 && uri.port != defaultPort) {
                append(':').append(uri.port)
            }
        }
        // Defense in depth (the plugin allowlists methods and header
        // names/values too): nothing reaching the wire may contain
        // CR/LF, or a crafted header could smuggle a second request.
        if (method.isEmpty() || method.any { it <= ' ' || it.code == 0x7F }) {
            throw HttpBridgeException(
                CODE_INVALID_ARGUMENT, "method is invalid",
            )
        }
        val head = StringBuilder()
        head.append(method).append(' ').append(target).append(" HTTP/1.1\r\n")
        head.append("Host: ").append(hostHeader).append("\r\n")
        var hasUserAgent = false
        var hasAcceptEncoding = false
        for ((name, value) in headers) {
            // Framing headers are owned by the transport (validated
            // upstream too; never trust a single layer with smuggling).
            when (name.lowercase(Locale.ROOT)) {
                "host", "content-length", "connection", "transfer-encoding" ->
                    continue
                "user-agent" -> hasUserAgent = true
                "accept-encoding" -> hasAcceptEncoding = true
            }
            if (name.any { it <= ' ' || it == ':' || it.code == 0x7F } ||
                value.any { it == '\r' || it == '\n' || it.code == 0 }
            ) {
                throw HttpBridgeException(
                    CODE_INVALID_ARGUMENT, "header is invalid",
                )
            }
            head.append(name).append(": ").append(value).append("\r\n")
        }
        if (!hasUserAgent) head.append("User-Agent: VersoPad/1.0\r\n")
        if (!hasAcceptEncoding) head.append("Accept-Encoding: gzip\r\n")
        if (body != null) {
            head.append("Content-Length: ").append(body.size).append("\r\n")
        } else if (method in BODY_METHODS) {
            head.append("Content-Length: 0\r\n")
        }
        head.append("Connection: close\r\n\r\n")
        // UTF-8, not US-ASCII: header values can legitimately carry
        // non-ASCII (e.g. a Dropbox-API-Arg JSON path); US-ASCII
        // encoding would silently mangle those bytes to '?'.
        return head.toString().toByteArray(Charsets.UTF_8)
    }

    private val BODY_METHODS = setOf("POST", "PUT", "PATCH")

    private fun parseStatusLine(line: String): Int {
        // HTTP/1.1 207 Multi-Status
        val parts = line.split(' ', limit = 3)
        if (parts.size < 2 || !parts[0].startsWith("HTTP/")) {
            throw networkError()
        }
        val status = parts[1].toIntOrNull() ?: throw networkError()
        if (status < 100 || status > 599) throw networkError()
        return status
    }

    private fun readHeaders(reader: LineReader): Map<String, String> {
        val headers = LinkedHashMap<String, String>()
        var totalBytes = 0
        var count = 0
        while (true) {
            val line = reader.readLine(MAX_HEADER_BYTES) ?: throw networkError()
            if (line.isEmpty()) break
            totalBytes += line.length + 2
            count++
            if (totalBytes > MAX_HEADER_BYTES || count > MAX_RESPONSE_HEADERS) {
                throw networkError()
            }
            // Obsolete line folding is a smuggling vector; refuse it.
            if (line[0] == ' ' || line[0] == '\t') throw networkError()
            val colon = line.indexOf(':')
            if (colon <= 0) throw networkError()
            val name = line.substring(0, colon).trim()
                .lowercase(Locale.ROOT)
            if (name.isEmpty() || name.any { it <= ' ' || it == ':' }) {
                throw networkError()
            }
            val value = line.substring(colon + 1).trim()
            val existing = headers[name]
            headers[name] = if (existing == null) value else "$existing, $value"
        }
        return headers
    }

    private fun readBody(
        method: String,
        status: Int,
        headers: Map<String, String>,
        input: BufferedInputStream,
        reader: LineReader,
        deadline: Long,
        socket: Socket,
    ): ByteArray {
        if (method == "HEAD" || status == 204 || status == 304) {
            return ByteArray(0)
        }
        // We advertise only gzip. A server answering with a transfer
        // or content encoding we cannot decode must fail closed, not
        // hand garbled bytes to sync as a successful payload.
        val transferTokens = headers["transfer-encoding"]
            ?.lowercase(Locale.ROOT)
            ?.split(',')?.map { it.trim() }?.filter { it.isNotEmpty() }
        if (transferTokens != null &&
            transferTokens.any { it != "chunked" && it != "identity" }
        ) {
            throw networkError()
        }
        val contentEncoding = headers["content-encoding"]
            ?.trim()?.lowercase(Locale.ROOT)
        if (contentEncoding != null &&
            contentEncoding != "gzip" && contentEncoding != "identity"
        ) {
            throw networkError()
        }
        val framed: InputStream = when {
            transferTokens?.contains("chunked") == true ->
                ChunkedInputStream(input, reader, deadline, socket)
            headers["content-length"] != null -> {
                // Repeated Content-Length headers arrive joined with
                // ", "; identical duplicates are legal, conflicting
                // values are a smuggling signal and fail closed.
                val lengths = headers["content-length"]!!
                    .split(',').map { it.trim().toLongOrNull() }
                if (lengths.any { it == null } ||
                    lengths.distinct().size != 1
                ) {
                    throw networkError()
                }
                val length = lengths[0]!!
                if (length < 0) throw networkError()
                if (length > MAX_RESPONSE_BYTES &&
                    headers["content-encoding"] == null
                ) {
                    throw HttpBridgeException(
                        CODE_RESPONSE_TOO_LARGE,
                        "Response body exceeds $MAX_RESPONSE_BYTES bytes",
                    )
                }
                BoundedInputStream(input, length)
            }
            else -> input // connection-close framing
        }
        val decoded: InputStream =
            if (contentEncoding == "gzip") {
                try {
                    GZIPInputStream(framed)
                } catch (e: IOException) {
                    throw networkError()
                }
            } else {
                framed
            }
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(BUFFER_BYTES)
        var total = 0L
        while (true) {
            // Refresh the per-read timeout to the time actually left,
            // so one blocking read cannot overshoot the deadline by
            // up to a whole timeout window.
            socket.soTimeout = remainingMs(deadline)
            val read = decoded.read(buffer)
            if (read < 0) break
            total += read
            if (total > MAX_RESPONSE_BYTES) {
                throw HttpBridgeException(
                    CODE_RESPONSE_TOO_LARGE,
                    "Response body exceeds $MAX_RESPONSE_BYTES bytes",
                )
            }
            out.write(buffer, 0, read)
        }
        return out.toByteArray()
    }

    /**
     * Reads one CRLF/LF-terminated line; null at clean EOF. Decoded
     * as ISO-8859-1, which maps bytes 1:1, so non-ASCII header bytes
     * survive instead of becoming replacement characters.
     */
    private class LineReader(
        private val input: InputStream,
        private val deadline: Long,
        private val socket: Socket,
    ) {
        fun readLine(maxBytes: Int): String? {
            val out = ByteArrayOutputStream()
            var previous = -1
            while (true) {
                socket.soTimeout = remainingMs(deadline)
                val byte = input.read()
                if (byte < 0) {
                    return if (out.size() == 0 && previous == -1) null
                    else String(out.toByteArray(), Charsets.ISO_8859_1)
                        .removeSuffix("\r")
                }
                if (byte == '\n'.code) {
                    return String(out.toByteArray(), Charsets.ISO_8859_1)
                        .removeSuffix("\r")
                }
                out.write(byte)
                previous = byte
                if (out.size() > maxBytes) throw networkError()
            }
        }
    }

    /** Exactly [length] bytes from the underlying stream, then EOF. */
    private class BoundedInputStream(
        private val input: InputStream,
        private var remaining: Long,
    ) : InputStream() {
        override fun read(): Int {
            if (remaining <= 0) return -1
            val byte = input.read()
            if (byte >= 0) remaining--
            return byte
        }

        override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
            if (remaining <= 0) return -1
            val toRead = minOf(length.toLong(), remaining).toInt()
            val read = input.read(buffer, offset, toRead)
            if (read > 0) remaining -= read
            return read
        }
    }

    /** HTTP chunked transfer decoding with trailer consumption. */
    private class ChunkedInputStream(
        private val input: InputStream,
        private val reader: LineReader,
        private val deadline: Long,
        private val socket: Socket,
    ) : InputStream() {
        private var chunkRemaining = 0L
        private var finished = false

        private fun nextChunk(): Boolean {
            if (finished) return false
            val sizeLine = reader.readLine(8192) ?: throw networkError()
            val size = sizeLine.substringBefore(';').trim()
                .toLongOrNull(16) ?: throw networkError()
            if (size < 0) throw networkError()
            if (size == 0L) {
                // Trailers until the empty line.
                var trailerBytes = 0
                while (true) {
                    val trailer = reader.readLine(MAX_HEADER_BYTES)
                        ?: throw networkError()
                    if (trailer.isEmpty()) break
                    trailerBytes += trailer.length + 2
                    if (trailerBytes > MAX_HEADER_BYTES) throw networkError()
                }
                finished = true
                return false
            }
            chunkRemaining = size
            return true
        }

        override fun read(): Int {
            val single = ByteArray(1)
            val read = read(single, 0, 1)
            return if (read < 0) -1 else single[0].toInt() and 0xFF
        }

        override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
            if (length == 0) return 0
            if (chunkRemaining == 0L && !nextChunk()) return -1
            socket.soTimeout = remainingMs(deadline)
            val toRead = minOf(length.toLong(), chunkRemaining).toInt()
            val read = input.read(buffer, offset, toRead)
            if (read < 0) throw networkError() // truncated chunk
            chunkRemaining -= read
            if (chunkRemaining == 0L) {
                // Consume the CRLF after the chunk data.
                val crlf = reader.readLine(8192) ?: throw networkError()
                if (crlf.isNotEmpty()) throw networkError()
            }
            return read
        }
    }
}
