package com.coldakoda.versopad

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.database.sqlite.SQLiteException
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction
import java.util.Base64
import java.util.Locale
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.Semaphore
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * Capacitor plugin "VersoPadNative" — implements the native plugin interface
 * in docs/CONTRACT.md (v3 universal: v2 analysis + docType/metadata)
 * exactly. The TypeScript side is
 * src/native/bridge.ts, which also provides an identical-semantics
 * localStorage implementation for browser dev; keep validation rules,
 * limits, normalization, and error codes in sync between the two.
 *
 * Envelopes resolved to JS:
 *   listDocuments  -> { documents: Summary[] }
 *   createDocument -> { document: Document }        (storage schemaVersion 1)
 *   loadDocument   -> { document: Document }
 *   saveDocument   -> { document: Document }
 *   deleteDocument -> { deleted: boolean }
 *   analyzeText    -> { analysis: Analysis }        (analysis schemaVersion 2)
 *   rhymeSearch    -> { results: Candidate[], dictionaryLoaded: boolean }
 *   listOverrides / setOverride / deleteOverride -> { overrides: {word: phonemes} }
 *   listSavedWords / addSavedWord / removeSavedWord -> { words: string[] }
 *   shareText      -> { shared: boolean }  (true = handed to the system
 *                      chooser; Android reports no completion signal)
 *   shareFile      -> { shared: boolean }  (binary twin of shareText:
 *                      canonical base64 payload, decoded-size capped)
 *   pickTextFile   -> { cancelled: true }
 *                     | { cancelled: false, name: string, text: string }
 *   secureStoreSet -> { persistent: true }   (Keystore AES-GCM secret)
 *   secureStoreGet -> { value: string|null, persistent: true }
 *   secureStoreDelete -> { deleted: boolean, persistent: true }
 *   httpRequest    -> { status, headers, bodyText, bodyBase64? }
 *                     (sync transport; see HttpBridge.kt policy)
 *   openExternalUrl -> { opened: boolean }  (https, system browser)
 *   getLaunchOAuthUrl -> { url: string|null } (cold-start redirect,
 *                     consumed on read; warm redirects notify the
 *                     "oauthRedirect" listener event with { url })
 *   secureStoreReset -> { reset: true }  (explicit recovery from an
 *                     invalidated Keystore key; destructive, UI must
 *                     confirm first — see SecureStore.reset)
 *   micPermissionState -> { state, canAskAgain }  (granted |
 *                     not_asked | denied | permanently_denied, so
 *                     the recorder UI can distinguish "ask again"
 *                     from "send the user to Settings")
 *   openAppSettings -> { opened: boolean }  (system app-settings
 *                     page; the permanently-denied mic recovery)
 *
 * Rejection codes:
 *   "NOT_FOUND"          unknown document id (load/save)
 *   "INVALID_ARGUMENT"   wrong type, missing field, bad ARPABET, size limit
 *   "NATIVE_UNAVAILABLE" C++ core library could not be loaded
 *   "NATIVE_ERROR"       C++ core returned malformed/unsupported JSON
 *   "STORAGE_ERROR"      SQLite failure
 *   "BUSY"               a pickTextFile picker is already open
 *   "FILE_TOO_LARGE"     picked file exceeds [MAX_PICK_BYTES]
 *   "INVALID_FILE"       picked file is not readable UTF-8 text
 *   "READ_ERROR"         picked file could not be read (I/O, permission)
 *   "PICK_UNAVAILABLE"   no activity / no document picker to launch
 *   "SECURE_STORE_ERROR" Keystore encrypt/decrypt/persist failure
 *   "INSECURE_URL"       plain HTTP to non-localhost / https downgrade
 *   "NETWORK_ERROR"      transport failure (generic; no URL/headers)
 *   "RESPONSE_TOO_LARGE" response body over the 32 MiB cap
 *   "EXTERNAL_URL_UNAVAILABLE" no browser/activity for openExternalUrl
 *
 * Overrides semantics for analyzeText/rhymeSearch: when the `overrides`
 * field is omitted, the stored overrides (SQLite) are applied; when it is
 * present — even as `{}` — exactly those overrides are applied. The TS
 * fallback mirrors this with its localStorage overrides.
 *
 * Document type/metadata (contract v3): documents and summaries carry
 * `docType` (song|novel|poem|screenplay|journal|general) and `metadata`
 * (JSON object, validated/capped by [validatedMetadata]). createDocument
 * defaults omitted values to song/{}; saveDocument preserves the stored
 * values when the fields are omitted and replaces them when present
 * (metadata wholesale, never merged). Pre-v3 rows read as song/{} via
 * the SQLite column defaults.
 *
 * Dictionary: `assets/cmudict.tsv` is read once, lazily, on the first
 * analyze/rhyme call and its bytes handed to the C++ core via
 * [NativeCore.nativeSetDictionary]. A missing/unreadable/invalid asset is
 * not an error: the core simply keeps reporting `dictionaryLoaded:false`
 * with heuristic analysis. Never crashes on bad dictionary data.
 *
 * Plugin methods run on Capacitor's bridge thread, not the UI thread.
 * [DocumentStore] serializes its own access. Share/pick intents are
 * launched on the UI thread; picked-file reading happens on a worker
 * thread so a 10 MB file never blocks the UI.
 */
@CapacitorPlugin(name = "VersoPadNative")
class VersoPadNativePlugin : Plugin() {

    private lateinit var store: DocumentStore

    /** Lazily created so document paths never pay Keystore setup. */
    private val secureStore: SecureStore by lazy { SecureStore(context) }

    private val dictionaryLock = Any()

    @Volatile
    private var dictionaryAttempted = false

    /** True iff the asset was present and the C++ core accepted it. */
    @Volatile
    private var dictionaryLoaded = false

    private val pickInProgress = AtomicBoolean(false)

    /**
     * Bounds concurrent sync HTTP exchanges. Each request holds its
     * request/response bodies in memory (up to the 32/64 MiB caps),
     * so unbounded parallelism is a memory/thread exhaustion risk on
     * a phone; excess calls reject BUSY instead of queueing bodies.
     */
    private val httpPermits = Semaphore(MAX_CONCURRENT_HTTP)

    override fun load() {
        store = DocumentStore(context)
        instance = this
    }

    override fun handleOnDestroy() {
        // A stale plugin instance must not swallow OAuth redirects:
        // hasListeners() can stay true on a dead bridge, so clear
        // the static reference and let later redirects be held for
        // getLaunchOAuthUrl instead of notified into the void.
        if (instance === this) instance = null
        pickInProgress.set(false)
        super.handleOnDestroy()
    }

    // -- Documents (M0 semantics + v3 docType/metadata) -------------------

    @PluginMethod
    fun listDocuments(call: PluginCall) = guard(call) {
        val documents = JSArray()
        for (summary in store.listSummaries()) {
            documents.put(
                JSObject().apply {
                    put("id", summary.id)
                    put("title", summary.title)
                    put("updatedAt", summary.updatedAt)
                    put("wordCount", summary.wordCount)
                    put("docType", validatedStoredDocType(summary.docType))
                    put("metadata", storedMetadataJson(summary.metadataJson))
                },
            )
        }
        call.resolve(JSObject().apply { put("documents", documents) })
    }

    @PluginMethod
    fun createDocument(call: PluginCall) = guard(call) {
        val document = store.create(
            title = validatedTitle(call),
            bodyJson = EMPTY_BODY_JSON,
            bodyText = "",
            now = System.currentTimeMillis(),
            docType = validatedDocType(call) ?: DocumentStore.DEFAULT_DOC_TYPE,
            metadataJson = (validatedMetadata(call) ?: JSONObject()).toString(),
        )
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun loadDocument(call: PluginCall) = guard(call) {
        val id = validatedId(call)
        val document = store.get(id)
        if (document == null) {
            call.reject("Document not found: $id", CODE_NOT_FOUND)
            return@guard
        }
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun saveDocument(call: PluginCall) = guard(call) {
        val id = validatedId(call)
        val document = store.update(
            id = id,
            title = validatedTitle(call),
            bodyJson = validatedBodyJson(call),
            bodyText = validatedBodyText(call),
            now = System.currentTimeMillis(),
            // Null = field omitted = preserve stored value.
            docType = validatedDocType(call),
            metadataJson = validatedMetadata(call)?.toString(),
        )
        if (document == null) {
            call.reject("Document not found: $id", CODE_NOT_FOUND)
            return@guard
        }
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun deleteDocument(call: PluginCall) = guard(call) {
        // Unknown id is not an error here: { deleted: false }.
        val deleted = store.delete(validatedId(call))
        call.resolve(JSObject().apply { put("deleted", deleted) })
    }

    // -- Analysis + rhyme search (C++ core) -------------------------------

    @PluginMethod
    fun analyzeText(call: PluginCall) = guard(call) {
        val text = validatedText(call)
        val request = JSONObject()
            .put("schemaVersion", ANALYSIS_SCHEMA_VERSION)
            .put("text", text)
            .put("strictness", validatedStrictness(call))
            .put("overrides", overridesJson(resolveOverrides(call)))

        val analysis = callNativeCore(call, "analyzeText") {
            NativeCore.analyzeText(request.toString())
        } ?: return@guard

        if (analysis.optInt("schemaVersion", -1) != ANALYSIS_SCHEMA_VERSION) {
            call.reject(
                "Native analysis core returned unsupported schemaVersion",
                CODE_NATIVE_ERROR,
            )
            return@guard
        }
        // The core owns this flag; only patch it if absent so the contract
        // shape holds even against an older core build.
        when (val flag = analysis.opt("dictionaryLoaded")) {
            is Boolean -> Unit
            null -> analysis.put("dictionaryLoaded", dictionaryLoaded)
            else -> {
                call.reject(
                    "Native analysis core returned malformed dictionaryLoaded",
                    CODE_NATIVE_ERROR,
                )
                return@guard
            }
        }
        call.resolve(JSObject().apply { put("analysis", analysis) })
    }

    @PluginMethod
    fun rhymeSearch(call: PluginCall) = guard(call) {
        val word = validatedWordField(call, "word")
        val strictness = validatedStrictness(call)
        val limit = validatedOptionalInt(call, "limit", 1, MAX_RHYME_LIMIT)
            ?: DEFAULT_RHYME_LIMIT
        val minSyllables = validatedOptionalInt(call, "minSyllables", 0, MAX_SYLLABLE_BOUND)
        val maxSyllables = validatedOptionalInt(call, "maxSyllables", 0, MAX_SYLLABLE_BOUND)
        val minLength = validatedOptionalInt(call, "minLength", 1, MAX_WORD_LENGTH)
        val maxLength = validatedOptionalInt(call, "maxLength", 1, MAX_WORD_LENGTH)
        if (minSyllables != null && maxSyllables != null && minSyllables > maxSyllables) {
            throw InvalidArgument("minSyllables must be at most maxSyllables")
        }
        if (minLength != null && maxLength != null && minLength > maxLength) {
            throw InvalidArgument("minLength must be at most maxLength")
        }

        val request = JSONObject()
            .put("schemaVersion", ANALYSIS_SCHEMA_VERSION)
            .put("word", word)
            .put("strictness", strictness)
            .put("limit", limit)
            .put("overrides", overridesJson(resolveOverrides(call)))
        // Optional bounds are omitted when unset (never sent as null).
        minSyllables?.let { request.put("minSyllables", it) }
        maxSyllables?.let { request.put("maxSyllables", it) }
        minLength?.let { request.put("minLength", it) }
        maxLength?.let { request.put("maxLength", it) }

        val result = callNativeCore(call, "rhymeSearch") {
            NativeCore.rhymeSearch(request.toString())
        } ?: return@guard

        if (result.has("schemaVersion") &&
            result.optInt("schemaVersion", -1) != ANALYSIS_SCHEMA_VERSION
        ) {
            call.reject(
                "Native rhyme core returned unsupported schemaVersion",
                CODE_NATIVE_ERROR,
            )
            return@guard
        }
        val results = result.opt("results")
        if (results !is JSONArray || !isValidRhymeResults(results)) {
            call.reject("Native rhyme core returned malformed results", CODE_NATIVE_ERROR)
            return@guard
        }
        val loaded = when (val flag = result.opt("dictionaryLoaded")) {
            is Boolean -> flag
            null -> dictionaryLoaded
            else -> {
                call.reject(
                    "Native rhyme core returned malformed dictionaryLoaded",
                    CODE_NATIVE_ERROR,
                )
                return@guard
            }
        }
        call.resolve(
            JSObject().apply {
                put("results", results)
                put("dictionaryLoaded", loaded)
            },
        )
    }

    /**
     * Ensures the dictionary was offered to the core (once), runs [block],
     * and parses its JSON result. Returns null after rejecting the call on
     * any native failure.
     */
    private fun callNativeCore(
        call: PluginCall,
        operation: String,
        block: () -> String,
    ): JSObject? {
        ensureDictionaryLoaded()
        val resultJson: String = try {
            block()
        } catch (e: LinkageError) {
            // UnsatisfiedLinkError on first load, ExceptionInInitializerError
            // wrapping it, or NoClassDefFoundError on later attempts.
            call.reject("Native analysis core unavailable: ${e.message}", CODE_NATIVE_UNAVAILABLE)
            return null
        } catch (e: IllegalArgumentException) {
            // C++ core rejected the request (should be unreachable via our
            // own validation; reject gracefully anyway).
            call.reject("Native $operation rejected request: ${e.message}", CODE_NATIVE_ERROR)
            return null
        } catch (e: RuntimeException) {
            call.reject("Native $operation failed: ${e.message}", CODE_NATIVE_ERROR)
            return null
        }
        return try {
            JSObject(resultJson)
        } catch (e: JSONException) {
            call.reject("Native $operation core returned invalid JSON", CODE_NATIVE_ERROR)
            null
        }
    }

    private fun isValidRhymeResults(results: JSONArray): Boolean {
        for (i in 0 until results.length()) {
            val candidate = results.opt(i) as? JSONObject ?: return false
            if (candidate.opt("word") !is String ||
                candidate.opt("syllables") !is Number ||
                candidate.opt("stress") !is String ||
                candidate.opt("score") !is Number ||
                candidate.opt("kind") !is String ||
                candidate.optString("kind") !in RHYME_KINDS
            ) {
                return false
            }
        }
        return true
    }

    /**
     * Reads `assets/cmudict.tsv` once and hands its bytes to the C++ core.
     * Missing/unreadable/oversized/invalid asset, or an unloadable native
     * library, all leave [dictionaryLoaded] false and let the core serve
     * its heuristic fallback — this method never throws.
     */
    private fun ensureDictionaryLoaded() {
        if (dictionaryAttempted) return
        synchronized(dictionaryLock) {
            if (dictionaryAttempted) return
            dictionaryAttempted = true
            val bytes = readDictionaryAsset() ?: return
            if (bytes.isEmpty()) return
            dictionaryLoaded = try {
                NativeCore.nativeSetDictionary(bytes)
            } catch (e: LinkageError) {
                false // analyze/rhyme will reject NATIVE_UNAVAILABLE itself
            } catch (e: RuntimeException) {
                false // bad dictionary data must never crash the app
            }
        }
    }

    private fun readDictionaryAsset(): ByteArray? {
        return try {
            context.assets.open(DICTIONARY_ASSET).use { input ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(64 * 1024)
                var total = 0L
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    total += read
                    if (total > MAX_DICTIONARY_BYTES) return null
                    out.write(buffer, 0, read)
                }
                out.toByteArray()
            }
        } catch (e: IOException) {
            null // asset absent (dictionary lane not landed) or unreadable
        } catch (e: RuntimeException) {
            null
        }
    }

    // -- Overrides + saved words ------------------------------------------

    @PluginMethod
    fun listOverrides(call: PluginCall) = guard(call) {
        call.resolve(overridesEnvelope(store.listOverrides()))
    }

    @PluginMethod
    fun setOverride(call: PluginCall) = guard(call) {
        val word = validatedWordField(call, "word")
        val phonemes = validatedPhonemesField(call, "phonemes")
        if (!store.hasOverride(word) && store.overrideCount() >= MAX_OVERRIDES) {
            throw InvalidArgument("at most $MAX_OVERRIDES overrides can be stored")
        }
        call.resolve(overridesEnvelope(store.setOverride(word, phonemes)))
    }

    @PluginMethod
    fun deleteOverride(call: PluginCall) = guard(call) {
        val word = validatedWordField(call, "word")
        call.resolve(overridesEnvelope(store.deleteOverride(word)))
    }

    @PluginMethod
    fun listSavedWords(call: PluginCall) = guard(call) {
        call.resolve(wordsEnvelope(store.listSavedWords()))
    }

    @PluginMethod
    fun addSavedWord(call: PluginCall) = guard(call) {
        val word = validatedWordField(call, "word")
        if (!store.hasSavedWord(word) && store.savedWordCount() >= MAX_SAVED_WORDS) {
            throw InvalidArgument("at most $MAX_SAVED_WORDS saved words can be stored")
        }
        call.resolve(wordsEnvelope(store.addSavedWord(word, System.currentTimeMillis())))
    }

    @PluginMethod
    fun removeSavedWord(call: PluginCall) = guard(call) {
        val word = validatedWordField(call, "word")
        call.resolve(wordsEnvelope(store.removeSavedWord(word)))
    }

    private fun overridesEnvelope(overrides: Map<String, String>): JSObject =
        JSObject().apply { put("overrides", overridesJson(overrides)) }

    private fun overridesJson(overrides: Map<String, String>): JSONObject {
        val json = JSONObject()
        for ((word, phonemes) in overrides.toSortedMap()) {
            json.put(word, phonemes)
        }
        return json
    }

    private fun wordsEnvelope(words: List<String>): JSObject =
        JSObject().apply {
            val array = JSArray()
            for (word in words) array.put(word)
            put("words", array)
        }

    // -- Share -------------------------------------------------------------

    /**
     * Shares [text] as a file named `filename` through the system chooser
     * (ACTION_SEND + FileProvider URI into app cache, so large exports do
     * not hit the Binder transaction limit that EXTRA_TEXT would).
     * Resolves `{shared:true}` once the chooser is launched — Android
     * gives no signal for whether the user completed the share — and
     * `{shared:false}` if the file cannot be written or no chooser can
     * be shown. Validation failures reject as usual.
     */
    @PluginMethod
    fun shareText(call: PluginCall) = guard(call) {
        val filename = validatedFilename(call)
        val mimeType = validatedMimeType(call)
        val text = validatedShareText(call)
        launchShareChooser(call, filename, mimeType, text.toByteArray(Charsets.UTF_8))
    }

    /**
     * Binary twin of [shareText]: [base64] is strict canonical padded
     * base64 decoding to at most [MAX_SHARE_FILE_BYTES] bytes. Same
     * chooser semantics: {shared:true} once launched, {shared:false} if
     * the file cannot be written or no chooser can be shown; validation
     * failures reject INVALID_ARGUMENT.
     */
    @PluginMethod
    fun shareFile(call: PluginCall) = guard(call) {
        val filename = validatedFilename(call)
        val mimeType = validatedMimeType(call)
        val bytes = validatedShareFileBytes(call)
        launchShareChooser(call, filename, mimeType, bytes)
    }

    private fun launchShareChooser(
        call: PluginCall,
        filename: String,
        mimeType: String,
        bytes: ByteArray,
    ) {
        // Writing up to MAX_SHARE_FILE_BYTES must not block the
        // bridge thread (document autosave queues behind it).
        val worker = Thread({
            val uri = try {
                writeShareFile(filename, bytes)
            } catch (e: IOException) {
                call.resolve(JSObject().apply { put("shared", false) })
                return@Thread
            } catch (e: RuntimeException) {
                call.resolve(JSObject().apply { put("shared", false) })
                return@Thread
            }

            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_TITLE, filename)
                putExtra(Intent.EXTRA_SUBJECT, filename)
                clipData = ClipData.newRawUri(filename, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, filename).apply {
                // ClipData + grant on the chooser itself as well as
                // the send intent: some OEM choosers only propagate
                // the URI grant to the chosen target from the
                // chooser's clip data.
                clipData = ClipData.newRawUri(filename, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            val activity = activity
            if (activity == null || activity.isFinishing || activity.isDestroyed) {
                call.resolve(JSObject().apply { put("shared", false) })
                return@Thread
            }
            activity.runOnUiThread {
                // Re-check on the UI thread: the activity may have
                // finished while the file was being written.
                val shared = if (activity.isFinishing || activity.isDestroyed) {
                    false
                } else {
                    try {
                        activity.startActivity(chooser)
                        true
                    } catch (e: RuntimeException) {
                        false // ActivityNotFoundException, SecurityException, ...
                    }
                }
                call.resolve(JSObject().apply { put("shared", shared) })
            }
        }, "versopad-share-write")
        try {
            worker.start()
        } catch (e: RuntimeException) {
            call.resolve(JSObject().apply { put("shared", false) })
        }
    }

    private fun writeShareFile(filename: String, bytes: ByteArray): Uri {
        val shareRoot = File(context.cacheDir, SHARE_DIR)
        if (!shareRoot.exists() && !shareRoot.mkdirs()) {
            throw IOException("Could not create share directory")
        }
        pruneStaleShareFiles(shareRoot)
        // One directory per share: re-sharing the same filename must
        // never truncate a file a previous share target is still
        // reading, and a failed write leaves no partial file behind
        // under a name a later share would reuse.
        val dir = File(
            shareRoot,
            "${System.currentTimeMillis()}-${UUID.randomUUID()}",
        )
        if (!dir.mkdirs()) throw IOException("Could not create share directory")
        // filename is validated to contain no path separators; verify the
        // canonical parent anyway so a share can never escape the cache dir.
        val file = File(dir, shareFileNameOnDisk(filename))
        if (file.canonicalFile.parentFile != dir.canonicalFile) {
            throw IOException("Invalid share filename")
        }
        try {
            FileOutputStream(file).use { out -> out.write(bytes) }
        } catch (e: IOException) {
            file.delete()
            dir.delete()
            throw e
        }
        // Authority matches the FileProvider declared in AndroidManifest.xml
        // (${applicationId}.fileprovider, cache-path "." covers cacheDir).
        return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    }

    /**
     * Best-effort removal of share files older than a day (including
     * flat files written by older builds). Without this, every
     * export — up to 64 MiB — would accumulate in cache forever.
     * A share target still reading after 24h is not a real case;
     * failures here never block the current share.
     */
    private fun pruneStaleShareFiles(shareRoot: File) {
        try {
            val cutoff = System.currentTimeMillis() - SHARE_RETENTION_MS
            shareRoot.listFiles()?.forEach { child ->
                if (child.lastModified() in 1 until cutoff) {
                    if (child.isDirectory) {
                        child.listFiles()?.forEach { it.delete() }
                    }
                    child.delete()
                }
            }
        } catch (e: RuntimeException) {
            // Pruning is housekeeping only.
        }
    }

    /**
     * Filename as stored on disk. validatedFilename caps characters,
     * but filesystems cap bytes (255): a 255-character name of
     * multibyte characters would fail the write outright. Truncate
     * the stem on a code-point boundary, preserving the extension,
     * so the share still happens under a near-identical name.
     */
    private fun shareFileNameOnDisk(filename: String): String {
        if (filename.toByteArray(Charsets.UTF_8).size <= MAX_FILENAME_BYTES) {
            return filename
        }
        val dot = filename.lastIndexOf('.')
        val rawExtension = if (dot > 0) filename.substring(dot) else ""
        // An absurdly long "extension" is really part of the stem;
        // preserving it would defeat the byte cap.
        val extension = if (rawExtension.toByteArray(Charsets.UTF_8).size <= 32) {
            rawExtension
        } else {
            ""
        }
        val stem = if (extension.isNotEmpty()) {
            filename.substring(0, dot)
        } else {
            filename
        }
        val budget = MAX_FILENAME_BYTES -
            extension.toByteArray(Charsets.UTF_8).size
        val truncated = StringBuilder()
        var used = 0
        var index = 0
        while (index < stem.length) {
            val codePoint = stem.codePointAt(index)
            val charCount = Character.charCount(codePoint)
            val byteCount = String(Character.toChars(codePoint))
                .toByteArray(Charsets.UTF_8).size
            if (used + byteCount > budget) break
            truncated.appendCodePoint(codePoint)
            used += byteCount
            index += charCount
        }
        val safeStem = truncated.toString().trimEnd('.', ' ')
            .ifEmpty { "versopad-export" }
        return safeStem + extension
    }

    // -- Pick a text file ---------------------------------------------------

    @PluginMethod
    fun pickTextFile(call: PluginCall) {
        if (!pickInProgress.compareAndSet(false, true)) {
            call.reject("A file picker is already open", CODE_BUSY)
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(
                Intent.EXTRA_MIME_TYPES,
                arrayOf("text/plain", "text/markdown", "text/x-markdown", "application/json"),
            )
        }
        val activity = activity
        if (activity == null || activity.isFinishing) {
            pickInProgress.set(false)
            call.reject("No activity available to show the file picker", CODE_PICK_UNAVAILABLE)
            return
        }
        activity.runOnUiThread {
            try {
                startActivityForResult(call, intent, "pickTextFileResult")
            } catch (e: RuntimeException) {
                pickInProgress.set(false)
                call.reject(
                    "Could not open the file picker: ${e.message}",
                    CODE_PICK_UNAVAILABLE,
                )
            }
        }
    }

    @ActivityCallback
    fun pickTextFileResult(call: PluginCall?, result: ActivityResult) {
        pickInProgress.set(false)
        if (call == null) return // process death etc.; nobody left to answer
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            call.resolve(JSObject().apply { put("cancelled", true) })
            return
        }
        // Read off the UI thread: up to MAX_PICK_BYTES of I/O + decoding.
        try {
            Thread({ readPickedFile(call, uri) }, "versopad-pick-read").start()
        } catch (e: RuntimeException) {
            call.reject("Picked file could not be read", CODE_READ_ERROR)
        }
    }

    private fun readPickedFile(call: PluginCall, uri: Uri) {
        var displayName: String? = null
        var declaredSize: Long? = null
        try {
            context.contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                null, null, null,
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (nameIdx >= 0 && !cursor.isNull(nameIdx)) {
                        displayName = cursor.getString(nameIdx)
                    }
                    val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                    if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                        declaredSize = cursor.getLong(sizeIdx)
                    }
                }
            }
        } catch (e: RuntimeException) {
            // Metadata is best-effort; the capped read below is authoritative.
        }
        val size = declaredSize
        if (size != null && size > MAX_PICK_BYTES) {
            call.reject(
                "Picked file is larger than $MAX_PICK_BYTES bytes",
                CODE_FILE_TOO_LARGE,
            )
            return
        }

        val bytes: ByteArray = try {
            val input = context.contentResolver.openInputStream(uri)
            if (input == null) {
                call.reject("Picked file could not be opened", CODE_INVALID_FILE)
                return
            }
            input.use { stream ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(64 * 1024)
                var total = 0L
                while (true) {
                    val read = stream.read(buffer)
                    if (read < 0) break
                    total += read
                    if (total > MAX_PICK_BYTES) {
                        call.reject(
                            "Picked file is larger than $MAX_PICK_BYTES bytes",
                            CODE_FILE_TOO_LARGE,
                        )
                        return
                    }
                    out.write(buffer, 0, read)
                }
                out.toByteArray()
            }
        } catch (e: IOException) {
            call.reject("Picked file could not be read: ${e.message}", CODE_READ_ERROR)
            return
        } catch (e: RuntimeException) {
            // SecurityException (grant revoked) and friends.
            call.reject("Picked file could not be read: ${e.message}", CODE_READ_ERROR)
            return
        }

        val text = try {
            Charsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes))
                .toString()
                .removePrefix("\uFEFF") // strip a UTF-8 BOM if present
        } catch (e: CharacterCodingException) {
            call.reject("Picked file is not valid UTF-8 text", CODE_INVALID_FILE)
            return
        }

        val name = (displayName ?: uri.lastPathSegment ?: "picked-file.txt")
            .substringAfterLast('/')
            .substringAfterLast('\\')
            // A provider-supplied display name is untrusted text:
            // strip control and bidi-override characters so it
            // cannot spoof its own extension in the UI.
            .filter { it.code >= 0x20 && it.code != 0x7F && it !in BIDI_CONTROLS }
            .trim()
            .take(MAX_FILENAME_LENGTH)
            .ifEmpty { "picked-file.txt" }
        call.resolve(
            JSObject().apply {
                put("cancelled", false)
                put("name", name)
                put("text", text)
            },
        )
    }

    // -- Secure store + HTTP transport (C2, phase-2 sync) ------------------
    // Secrets (WebDAV credentials, OAuth tokens) live in SecureStore
    // (Android Keystore AES-GCM); sync traffic goes through HttpBridge
    // (HTTPS-only, manual redirects, auth stripped cross-host) instead
    // of the WebView, so provider/WebDAV servers need no CORS headers.

    @PluginMethod
    fun secureStoreSet(call: PluginCall) = guard(call) {
        val key = validatedSecureStoreKey(call)
        val value = validatedSecureStoreValue(call)
        try {
            secureStore.set(key, value)
        } catch (e: SecureStore.SecureStoreException) {
            call.reject(e.message ?: "Secure store failure", CODE_SECURE_STORE_ERROR)
            return@guard
        }
        call.resolve(JSObject().apply { put("persistent", true) })
    }

    @PluginMethod
    fun secureStoreGet(call: PluginCall) = guard(call) {
        val key = validatedSecureStoreKey(call)
        val value = try {
            secureStore.get(key)
        } catch (e: SecureStore.SecureStoreException) {
            call.reject(e.message ?: "Secure store failure", CODE_SECURE_STORE_ERROR)
            return@guard
        }
        call.resolve(
            JSObject().apply {
                // JSObject.put with a null Any removes the key in
                // org.json; JSONObject.NULL keeps value:null explicit.
                put("value", value ?: JSONObject.NULL)
                put("persistent", true)
            },
        )
    }

    @PluginMethod
    fun secureStoreDelete(call: PluginCall) = guard(call) {
        val key = validatedSecureStoreKey(call)
        val deleted = try {
            secureStore.delete(key)
        } catch (e: SecureStore.SecureStoreException) {
            call.reject(e.message ?: "Secure store failure", CODE_SECURE_STORE_ERROR)
            return@guard
        }
        call.resolve(
            JSObject().apply {
                put("deleted", deleted)
                put("persistent", true)
            },
        )
    }

    /**
     * Explicit recovery from an invalidated Keystore key or damaged
     * store. Destructive: every saved secret is removed and must be
     * re-entered. The UI must confirm with the user first; this is
     * never called automatically.
     */
    @PluginMethod
    fun secureStoreReset(call: PluginCall) = guard(call) {
        try {
            secureStore.reset()
        } catch (e: SecureStore.SecureStoreException) {
            call.reject(e.message ?: "Secure store failure", CODE_SECURE_STORE_ERROR)
            return@guard
        }
        call.resolve(JSObject().apply { put("reset", true) })
    }

    /**
     * Microphone permission state for the recorder UI:
     * granted / not_asked / denied (can ask again) /
     * permanently_denied (only Settings can re-enable it). Android
     * cannot distinguish not_asked from permanently_denied by
     * itself, so this combines the live permission + rationale
     * flags with MainActivity's asked/last-granted bookkeeping.
     */
    @PluginMethod
    fun micPermissionState(call: PluginCall) = guard(call) {
        val granted = ContextCompat.checkSelfPermission(
            context, Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED
        val prefs = context.getSharedPreferences(
            MainActivity.MIC_PREFS, Context.MODE_PRIVATE,
        )
        val asked = prefs.getBoolean(MainActivity.MIC_PREF_ASKED, false)
        val lastGranted = prefs.getBoolean(
            MainActivity.MIC_PREF_LAST_GRANTED, false,
        )
        val currentActivity = activity
        val canAskAgain = !granted && currentActivity != null &&
            ActivityCompat.shouldShowRequestPermissionRationale(
                currentActivity, Manifest.permission.RECORD_AUDIO,
            )
        val state = when {
            granted -> "granted"
            // Granted before, now revoked (Settings): Android will
            // show the prompt again, so this is not permanent.
            !asked || lastGranted -> "not_asked"
            canAskAgain -> "denied"
            else -> "permanently_denied"
        }
        call.resolve(
            JSObject().apply {
                put("state", state)
                put("canAskAgain", state == "not_asked" || state == "denied")
            },
        )
    }

    /**
     * Opens VersoPad's system app-settings page — the recovery path
     * when the mic permission is permanently denied. Resolves
     * {opened:false} instead of rejecting when no settings activity
     * can be shown, mirroring share semantics.
     */
    @PluginMethod
    fun openAppSettings(call: PluginCall) = guard(call) {
        val currentActivity = activity
        if (currentActivity == null ||
            currentActivity.isFinishing || currentActivity.isDestroyed
        ) {
            call.resolve(JSObject().apply { put("opened", false) })
            return@guard
        }
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", context.packageName, null),
        )
        currentActivity.runOnUiThread {
            val opened = if (currentActivity.isFinishing ||
                currentActivity.isDestroyed
            ) {
                false
            } else {
                try {
                    currentActivity.startActivity(intent)
                    true
                } catch (e: RuntimeException) {
                    false
                }
            }
            call.resolve(JSObject().apply { put("opened", opened) })
        }
    }

    /**
     * One sync HTTP request. Validation runs on the bridge thread;
     * the network exchange runs on a worker thread so a slow server
     * never blocks document autosave behind it. Rejection messages
     * are generic (no URL/host/headers) — see HttpBridge.
     */
    @PluginMethod
    fun httpRequest(call: PluginCall) = guard(call) {
        val request = validatedHttpRequest(call)
        if (!httpPermits.tryAcquire()) {
            call.reject(
                "Too many sync requests are already running; " +
                    "wait for one to finish and try again.",
                CODE_BUSY,
            )
            return@guard
        }
        val worker = Thread({
            try {
                val response = HttpBridge.execute(request)
                val headers = JSObject()
                for ((name, value) in response.headers) headers.put(name, value)
                call.resolve(
                    JSObject().apply {
                        put("status", response.status)
                        put("headers", headers)
                        put("bodyText", response.bodyText)
                        if (response.bodyBase64 != null) {
                            put("bodyBase64", response.bodyBase64)
                        }
                    },
                )
            } catch (e: HttpBridge.HttpBridgeException) {
                call.reject(e.message ?: "Network request failed", e.code)
            } catch (e: RuntimeException) {
                call.reject(
                    "Network request failed. Check the server address " +
                        "and connection.",
                    CODE_NETWORK_ERROR,
                )
            } finally {
                httpPermits.release()
            }
        }, "versopad-http")
        try {
            worker.start()
        } catch (e: RuntimeException) {
            httpPermits.release()
            call.reject(
                "Network request failed. Check the server address " +
                    "and connection.",
                CODE_NETWORK_ERROR,
            )
        }
    }

    // -- OAuth connect (D1): external browser + redirect capture ----------
    // Sign-in happens in the system browser (never an embedded WebView
    // credential prompt). The browser returns via the
    // com.coldakoda.versopad://oauth/<provider> deep link; MainActivity
    // forwards it to handleOAuthRedirectUrl, which validates
    // scheme/host/path strictly, then notifies JS listeners (warm
    // start) or holds the URL for getLaunchOAuthUrl (cold start). The
    // URL carries the authorization code: it is never logged and never
    // embedded in an error message.

    @PluginMethod
    fun openExternalUrl(call: PluginCall) = guard(call) {
        val raw = requiredString(call, "url")
        // Uri.parse is lenient about spaces/controls/backslashes
        // that a browser would interpret differently; refuse them
        // so the URL opened is exactly the URL validated.
        if (raw.isEmpty() || raw.length > MAX_HTTP_URL_LENGTH ||
            raw.any { it <= ' ' || it.code == 0x7F || it == '\\' }
        ) {
            throw InvalidArgument("url must be a non-empty https URL")
        }
        val uri = Uri.parse(raw)
        if (uri.scheme != "https" || uri.host.isNullOrEmpty() ||
            uri.userInfo != null
        ) {
            throw InvalidArgument(
                "url must be https without embedded credentials",
            )
        }
        val currentActivity = activity
        if (currentActivity == null ||
            currentActivity.isFinishing || currentActivity.isDestroyed
        ) {
            call.reject(
                "No browser is available to open sign-in.",
                CODE_EXTERNAL_URL_UNAVAILABLE,
            )
            return@guard
        }
        currentActivity.runOnUiThread {
            if (currentActivity.isFinishing || currentActivity.isDestroyed) {
                call.reject(
                    "No browser is available to open sign-in.",
                    CODE_EXTERNAL_URL_UNAVAILABLE,
                )
                return@runOnUiThread
            }
            try {
                currentActivity.startActivity(
                    Intent(Intent.ACTION_VIEW, uri),
                )
                call.resolve(JSObject().apply { put("opened", true) })
            } catch (e: RuntimeException) {
                // ActivityNotFoundException (no browser),
                // SecurityException (blocked intent), ...
                call.reject(
                    "No browser is available to open sign-in.",
                    CODE_EXTERNAL_URL_UNAVAILABLE,
                )
            }
        }
    }

    @PluginMethod
    fun getLaunchOAuthUrl(call: PluginCall) = guard(call) {
        val url = synchronized(pendingOAuthLock) {
            val held = pendingOAuthUrl
            pendingOAuthUrl = null
            held
        }
        call.resolve(
            JSObject().apply { put("url", url ?: JSONObject.NULL) },
        )
    }

    // -- Validation ---------------------------------------------------------
    // Types are checked against the raw JSON payload (call.data) rather
    // than PluginCall getters, so a number/boolean/object/null passed from
    // JS is rejected instead of being silently coerced or defaulted.
    // Lengths are UTF-16 code units (String.length), matching JS .length.
    // Every rule here is mirrored in src/native/bridge.ts.

    private class InvalidArgument(message: String) : Exception(message)

    /**
     * Runs [block], mapping validation/storage failures to
     * rejections. The RuntimeException catch-all is deliberate
     * device hardening: an unexpected native failure (corrupt row,
     * provider quirk, uninitialized store) must reject the call so
     * JS can show an error, never crash the app mid-writing. The
     * message stays generic — exception text can embed user data.
     */
    private fun guard(call: PluginCall, block: () -> Unit) {
        try {
            block()
        } catch (e: RejectWithCode) {
            call.reject(e.failure.message ?: "Request refused", e.failure.code)
        } catch (e: InvalidArgument) {
            call.reject(e.message ?: "Invalid argument", CODE_INVALID_ARGUMENT)
        } catch (e: SQLiteException) {
            call.reject("Storage failure: ${e.message}", CODE_STORAGE_ERROR)
        } catch (e: RuntimeException) {
            call.reject("Native operation failed", CODE_NATIVE_ERROR)
        }
    }

    private fun requiredString(call: PluginCall, field: String): String {
        val value = call.data.opt(field)
        if (value !is String) throw InvalidArgument("$field must be a string")
        return value
    }

    /** True iff [field] is present; present-but-null is invalid. */
    private fun fieldPresent(call: PluginCall, field: String): Boolean {
        if (!call.data.has(field)) return false
        if (call.data.isNull(field)) throw InvalidArgument("$field must not be null")
        return true
    }

    private fun validatedId(call: PluginCall): String {
        val id = requiredString(call, "id")
        if (id.isEmpty() || id.length > MAX_ID_LENGTH) {
            throw InvalidArgument("id must be a non-empty string")
        }
        return id
    }

    private fun validatedTitle(call: PluginCall): String {
        val title = requiredString(call, "title").trim()
        if (title.length > MAX_TITLE_LENGTH) {
            throw InvalidArgument("title must be at most $MAX_TITLE_LENGTH characters")
        }
        return title
    }

    private fun validatedBodyJson(call: PluginCall): String {
        val bodyJson = requiredString(call, "bodyJson")
        if (bodyJson.length > MAX_BODY_JSON_LENGTH) {
            throw InvalidArgument("bodyJson must be at most $MAX_BODY_JSON_LENGTH characters")
        }
        return bodyJson
    }

    private fun validatedBodyText(call: PluginCall): String {
        val bodyText = requiredString(call, "bodyText")
        if (bodyText.length > MAX_TEXT_LENGTH) {
            throw InvalidArgument("bodyText must be at most $MAX_TEXT_LENGTH characters")
        }
        return bodyText
    }

    private fun validatedText(call: PluginCall): String {
        val text = requiredString(call, "text")
        if (text.length > MAX_TEXT_LENGTH) {
            throw InvalidArgument("text must be at most $MAX_TEXT_LENGTH characters")
        }
        return text
    }

    /**
     * Document type (contract v3): null when the field is omitted
     * (create defaults to song; save preserves). Present values are
     * trimmed/lowercased and must be in the enum.
     */
    private fun validatedDocType(call: PluginCall): String? {
        if (!fieldPresent(call, "docType")) return null
        val raw = call.data.opt("docType")
        if (raw !is String) throw InvalidArgument("docType must be a string")
        val normalized = raw.trim().lowercase(Locale.ROOT)
        if (normalized !in DOCUMENT_TYPES) {
            throw InvalidArgument(
                "docType must be one of: ${DOCUMENT_TYPES.joinToString(", ")}",
            )
        }
        return normalized
    }

    /** Stored docType, defensively defaulted (hand-edited DBs). */
    private fun validatedStoredDocType(docType: String): String =
        if (docType in DOCUMENT_TYPES) docType else DocumentStore.DEFAULT_DOC_TYPE

    /**
     * Document metadata (contract v3): null when omitted. Present values
     * are validated + normalized exactly as validateMetadata in
     * src/native/bridge.ts: known fields strictly typed/sane (bpm
     * 20-400, musical key, timeSignature, goalWords, capped deduped
     * tags, folder, private, crypto exactly {salt, iv, iterations}),
     * unknown extension keys preserved but bounded generic JSON
     * (key/string/array/depth caps, serialized size cap).
     */
    private fun validatedMetadata(call: PluginCall): JSONObject? {
        if (!fieldPresent(call, "metadata")) return null
        val raw = call.data.opt("metadata")
        if (raw !is JSONObject) throw InvalidArgument("metadata must be an object")
        return normalizeMetadata(raw)
    }

    private fun normalizeMetadata(raw: JSONObject): JSONObject {
        if (raw.length() > MAX_METADATA_KEYS) {
            throw InvalidArgument("metadata must contain at most $MAX_METADATA_KEYS keys")
        }
        val normalized = JSONObject()
        val keys = raw.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            validateMetadataKey(key, "metadata")
            val value = raw.opt(key)
            when (key) {
                "bpm" -> {
                    val bpm = (value as? Number)?.toDouble()
                    if (bpm == null || !bpm.isFinite() || bpm < MIN_BPM || bpm > MAX_BPM) {
                        throw InvalidArgument(
                            "metadata.bpm must be a number between $MIN_BPM and $MAX_BPM",
                        )
                    }
                    normalized.put(key, value)
                }
                "key" -> {
                    if (value !is String) throw InvalidArgument("metadata.key must be a string")
                    val musicalKey = value.trim()
                    if (musicalKey.length > MAX_MUSICAL_KEY_LENGTH ||
                        !MUSICAL_KEY_REGEX.matches(musicalKey)
                    ) {
                        throw InvalidArgument(
                            "metadata.key must be a musical key such as \"C\", " +
                                "\"C# minor\", or \"Bb\"",
                        )
                    }
                    normalized.put(key, musicalKey)
                }
                "timeSignature" -> {
                    if (value !is String) {
                        throw InvalidArgument("metadata.timeSignature must be a string")
                    }
                    val timeSignature = value.trim()
                    val match = TIME_SIGNATURE_REGEX.matchEntire(timeSignature)
                    val numerator = match?.groupValues?.get(1)?.toIntOrNull() ?: 0
                    val denominator = match?.groupValues?.get(2)?.toIntOrNull() ?: 0
                    if (match == null || numerator !in 1..32 ||
                        denominator !in setOf(1, 2, 4, 8, 16, 32)
                    ) {
                        throw InvalidArgument(
                            "metadata.timeSignature must look like \"4/4\" or \"6/8\"",
                        )
                    }
                    normalized.put(key, timeSignature)
                }
                "goalWords" -> {
                    val goal = (value as? Number)?.toDouble()
                    if (goal == null || !goal.isFinite() || goal % 1.0 != 0.0 ||
                        goal < 0 || goal > MAX_GOAL_WORDS
                    ) {
                        throw InvalidArgument(
                            "metadata.goalWords must be an integer between 0 and $MAX_GOAL_WORDS",
                        )
                    }
                    normalized.put(key, goal.toLong())
                }
                "tags" -> {
                    if (value !is JSONArray || value.length() > MAX_TAGS) {
                        throw InvalidArgument(
                            "metadata.tags must be an array of at most $MAX_TAGS strings",
                        )
                    }
                    val tags = JSONArray()
                    val seen = mutableSetOf<String>()
                    for (i in 0 until value.length()) {
                        val tag = value.opt(i)
                        if (tag !is String) {
                            throw InvalidArgument("metadata.tags must contain only strings")
                        }
                        val trimmed = tag.trim()
                        if (trimmed.length > MAX_TAG_LENGTH || hasControlChars(trimmed)) {
                            throw InvalidArgument(
                                "metadata.tags entries must be at most $MAX_TAG_LENGTH characters",
                            )
                        }
                        if (trimmed.isNotEmpty() && seen.add(trimmed)) tags.put(trimmed)
                    }
                    normalized.put(key, tags)
                }
                "folder" -> {
                    if (value !is String) throw InvalidArgument("metadata.folder must be a string")
                    val folder = value.trim()
                    if (folder.length > MAX_FOLDER_LENGTH || hasControlChars(folder)) {
                        throw InvalidArgument(
                            "metadata.folder must be at most $MAX_FOLDER_LENGTH characters",
                        )
                    }
                    if (folder.isNotEmpty()) normalized.put(key, folder)
                }
                "private" -> {
                    if (value !is Boolean) {
                        throw InvalidArgument("metadata.private must be a boolean")
                    }
                    normalized.put(key, value)
                }
                "crypto" -> normalized.put(key, normalizeCryptoMetadata(value))
                else -> normalized.put(
                    key,
                    validateMetadataExtension(value, "metadata.$key", 1),
                )
            }
        }
        if (normalized.toString().length > MAX_METADATA_JSON_LENGTH) {
            throw InvalidArgument(
                "metadata must serialize to at most $MAX_METADATA_JSON_LENGTH characters",
            )
        }
        return normalized
    }

    private fun normalizeCryptoMetadata(value: Any?): JSONObject {
        if (value !is JSONObject) {
            throw InvalidArgument("metadata.crypto must be an object {salt, iv, iterations}")
        }
        val keys = value.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            if (key !in setOf("salt", "iv", "iterations")) {
                throw InvalidArgument("metadata.crypto has unknown key \"$key\"")
            }
        }
        val salt = value.opt("salt")
        if (salt !is String || !CRYPTO_VALUE_REGEX.matches(salt)) {
            throw InvalidArgument(
                "metadata.crypto.salt must be a base64 string of 8 to 256 characters",
            )
        }
        val iv = value.opt("iv")
        if (iv !is String || !CRYPTO_VALUE_REGEX.matches(iv)) {
            throw InvalidArgument(
                "metadata.crypto.iv must be a base64 string of 8 to 256 characters",
            )
        }
        val iterations = (value.opt("iterations") as? Number)?.toDouble()
        if (iterations == null || !iterations.isFinite() || iterations % 1.0 != 0.0 ||
            iterations < 1 || iterations > MAX_CRYPTO_ITERATIONS
        ) {
            throw InvalidArgument(
                "metadata.crypto.iterations must be an integer between 1 and " +
                    "$MAX_CRYPTO_ITERATIONS",
            )
        }
        return JSONObject()
            .put("salt", salt)
            .put("iv", iv)
            .put("iterations", iterations.toLong())
    }

    /**
     * Bounded generic JSON for unknown metadata keys: scalars, arrays,
     * and objects up to MAX_METADATA_DEPTH container levels, each level
     * capped. Returns a normalized copy. Mirrors the TS bridge.
     */
    private fun validateMetadataExtension(value: Any?, field: String, depth: Int): Any {
        return when (value) {
            null, JSONObject.NULL -> JSONObject.NULL
            is Boolean -> value
            is Number -> {
                if (!value.toDouble().isFinite()) {
                    throw InvalidArgument("$field must be a finite number")
                }
                value
            }
            is String -> {
                if (value.length > MAX_METADATA_STRING_LENGTH) {
                    throw InvalidArgument(
                        "$field must be at most $MAX_METADATA_STRING_LENGTH characters",
                    )
                }
                value
            }
            is JSONArray -> {
                if (depth > MAX_METADATA_DEPTH) {
                    throw InvalidArgument("$field is nested too deeply")
                }
                if (value.length() > MAX_METADATA_ARRAY_LENGTH) {
                    throw InvalidArgument(
                        "$field must contain at most $MAX_METADATA_ARRAY_LENGTH entries",
                    )
                }
                val copy = JSONArray()
                for (i in 0 until value.length()) {
                    copy.put(
                        validateMetadataExtension(value.opt(i), "$field[$i]", depth + 1),
                    )
                }
                copy
            }
            is JSONObject -> {
                if (depth > MAX_METADATA_DEPTH) {
                    throw InvalidArgument("$field is nested too deeply")
                }
                if (value.length() > MAX_METADATA_KEYS) {
                    throw InvalidArgument("$field must contain at most $MAX_METADATA_KEYS keys")
                }
                val copy = JSONObject()
                val keys = value.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    validateMetadataKey(key, field)
                    copy.put(
                        key,
                        validateMetadataExtension(value.opt(key), "$field.$key", depth + 1),
                    )
                }
                copy
            }
            else -> throw InvalidArgument(
                "$field must be a string, number, boolean, null, array, or object",
            )
        }
    }

    private fun validateMetadataKey(key: String, field: String) {
        if (key.isEmpty() || key.length > MAX_METADATA_KEY_LENGTH || hasControlChars(key)) {
            throw InvalidArgument(
                "$field keys must be 1 to $MAX_METADATA_KEY_LENGTH characters " +
                    "without control characters",
            )
        }
    }

    private fun hasControlChars(value: String): Boolean =
        value.any { it.code < 0x20 || it.code == 0x7F }

    /**
     * Stored metadata_json -> object for JS. Values were validated on
     * write; a corrupt/hand-edited row degrades to {} rather than
     * failing the whole document read (never lose the writing).
     */
    private fun storedMetadataJson(metadataJson: String): JSONObject =
        try {
            normalizeMetadata(JSONObject(metadataJson))
        } catch (e: Exception) {
            JSONObject()
        }

    private fun validatedStrictness(call: PluginCall): Double {
        if (!fieldPresent(call, "strictness")) return DEFAULT_STRICTNESS
        val value = call.data.opt("strictness")
        if (value !is Number) throw InvalidArgument("strictness must be a number")
        val strictness = value.toDouble()
        if (!strictness.isFinite() || strictness < 0.0 || strictness > 1.0) {
            throw InvalidArgument("strictness must be between 0 and 1")
        }
        return strictness
    }

    private fun validatedOptionalInt(
        call: PluginCall,
        field: String,
        min: Int,
        max: Int,
    ): Int? {
        if (!fieldPresent(call, field)) return null
        val value = call.data.opt(field)
        if (value !is Number) throw InvalidArgument("$field must be a number")
        val number = value.toDouble()
        if (!number.isFinite() || number % 1.0 != 0.0 || number < min || number > max) {
            throw InvalidArgument("$field must be an integer between $min and $max")
        }
        return number.toInt()
    }

    /**
     * Normalizes a word for overrides/saved words/rhyme queries: trimmed,
     * lowercased, letters with internal apostrophes only ("don't" is a
     * word; "'tis", "well-known", and "abc123" are not).
     */
    private fun validatedWord(raw: String, field: String): String {
        val word = raw.trim().lowercase(Locale.ROOT)
        if (word.length > MAX_WORD_LENGTH || !WORD_REGEX.matches(word)) {
            throw InvalidArgument(
                "$field must be a single word (letters and internal apostrophes, " +
                    "at most $MAX_WORD_LENGTH characters)",
            )
        }
        return word
    }

    private fun validatedWordField(call: PluginCall, field: String): String =
        validatedWord(requiredString(call, field), field)

    /**
     * Normalizes an ARPABET pronunciation: uppercased, single-spaced
     * tokens, each a known phoneme; stress digits 0/1/2 allowed on vowels
     * only; at least one vowel (a syllable) required.
     */
    private fun validatedPhonemes(raw: String, field: String): String {
        val tokens = raw.trim().uppercase(Locale.ROOT)
            .split(WHITESPACE_REGEX)
            .filter { it.isNotEmpty() }
        if (tokens.isEmpty() || tokens.size > MAX_PHONEME_TOKENS) {
            throw InvalidArgument(
                "$field must contain 1 to $MAX_PHONEME_TOKENS ARPABET phonemes",
            )
        }
        var vowels = 0
        for (token in tokens) {
            val base = if (token.last().isDigit()) token.dropLast(1) else token
            val stress = if (token.last().isDigit()) token.last() else null
            when {
                base in ARPABET_VOWELS -> {
                    if (stress != null && stress !in '0'..'2') {
                        throw InvalidArgument("$field has invalid stress in \"$token\"")
                    }
                    vowels++
                }
                base in ARPABET_CONSONANTS -> {
                    if (stress != null) {
                        throw InvalidArgument(
                            "$field consonant \"$token\" must not carry a stress digit",
                        )
                    }
                }
                else -> throw InvalidArgument("$field has unknown ARPABET phoneme \"$token\"")
            }
        }
        if (vowels == 0) {
            throw InvalidArgument("$field must contain at least one vowel phoneme")
        }
        return tokens.joinToString(" ")
    }

    private fun validatedPhonemesField(call: PluginCall, field: String): String =
        validatedPhonemes(requiredString(call, field), field)

    /**
     * Overrides for analyze/rhyme: stored overrides when the field is
     * omitted, exactly the validated field when present (even `{}`).
     */
    private fun resolveOverrides(call: PluginCall): Map<String, String> {
        if (!fieldPresent(call, "overrides")) return store.listOverrides()
        val value = call.data.opt("overrides")
        if (value !is JSONObject) {
            throw InvalidArgument("overrides must be an object of word to phonemes")
        }
        if (value.length() > MAX_OVERRIDES) {
            throw InvalidArgument("overrides must contain at most $MAX_OVERRIDES entries")
        }
        val overrides = sortedMapOf<String, String>()
        val keys = value.keys()
        while (keys.hasNext()) {
            val rawWord = keys.next()
            val word = validatedWord(rawWord, "overrides key")
            if (word in overrides) {
                throw InvalidArgument("overrides contains duplicate word \"$word\"")
            }
            val phonemes = value.opt(rawWord)
            if (phonemes !is String) {
                throw InvalidArgument("overrides[\"$rawWord\"] must be a string")
            }
            overrides[word] = validatedPhonemes(phonemes, "overrides[\"$rawWord\"]")
        }
        return overrides
    }

    private fun validatedFilename(call: PluginCall): String {
        val filename = requiredString(call, "filename").trim()
        if (filename.isEmpty() ||
            filename.length > MAX_FILENAME_LENGTH ||
            filename == "." ||
            filename == ".." ||
            filename.any {
                it == '/' || it == '\\' || it.code < 0x20 ||
                    it.code == 0x7F || it in BIDI_CONTROLS
            }
        ) {
            throw InvalidArgument(
                "filename must be a plain file name of at most " +
                    "$MAX_FILENAME_LENGTH characters",
            )
        }
        return filename
    }

    /** Returns the base MIME type (parameters validated, then stripped). */
    private fun validatedMimeType(call: PluginCall): String {
        val mimeType = requiredString(call, "mimeType").trim().lowercase(Locale.ROOT)
        if (!MIME_REGEX.matches(mimeType)) {
            throw InvalidArgument("mimeType must be a valid MIME type")
        }
        return mimeType.substringBefore(';').trim()
    }

    private fun validatedShareText(call: PluginCall): String {
        val text = requiredString(call, "text")
        if (text.length > MAX_SHARE_TEXT_LENGTH) {
            throw InvalidArgument("text must be at most $MAX_SHARE_TEXT_LENGTH characters")
        }
        return text
    }

    /**
     * Strict canonical-base64 decode mirroring bridge.ts: length a
     * multiple of 4, standard alphabet, final "=" / "==" padding only,
     * decoded size capped before allocating the full payload.
     */
    private fun validatedShareFileBytes(call: PluginCall): ByteArray {
        val base64 = requiredString(call, "base64")
        if (base64.length > MAX_SHARE_FILE_BASE64_LENGTH) {
            throw InvalidArgument(
                "base64 must decode to at most $MAX_SHARE_FILE_BYTES bytes",
            )
        }
        if (base64.length % 4 != 0 || !BASE64_REGEX.matches(base64)) {
            throw InvalidArgument("base64 must be canonical padded base64")
        }
        val padding = when {
            base64.endsWith("==") -> 2
            base64.endsWith("=") -> 1
            else -> 0
        }
        val decodedLength = (base64.length / 4) * 3 - padding
        if (decodedLength < 0 || decodedLength > MAX_SHARE_FILE_BYTES) {
            throw InvalidArgument(
                "base64 must decode to at most $MAX_SHARE_FILE_BYTES bytes",
            )
        }
        val bytes = try {
            Base64.getDecoder().decode(base64)
        } catch (e: IllegalArgumentException) {
            throw InvalidArgument("base64 must be canonical padded base64")
        }
        if (bytes.size != decodedLength) {
            throw InvalidArgument("base64 must be canonical padded base64")
        }
        return bytes
    }

    // -- Secure store + HTTP validation (mirror bridge.ts) -----------------

    private fun validatedSecureStoreKey(call: PluginCall): String {
        val key = requiredString(call, "key")
        if (!SECURE_STORE_KEY_REGEX.matches(key)) {
            throw InvalidArgument(
                "key must match ${SECURE_STORE_KEY_REGEX.pattern} " +
                    "(at most $MAX_SECURE_STORE_KEY_LENGTH characters)",
            )
        }
        return key
    }

    private fun validatedSecureStoreValue(call: PluginCall): String {
        val value = requiredString(call, "value")
        if (value.isEmpty()) {
            throw InvalidArgument("value must be a non-empty string")
        }
        if (value.length > MAX_SECURE_STORE_VALUE_LENGTH) {
            throw InvalidArgument(
                "value must be at most $MAX_SECURE_STORE_VALUE_LENGTH characters",
            )
        }
        return value
    }

    /**
     * Full httpRequest validation mirroring validateHttpRequestOptions
     * in bridge.ts. URL scheme/host/credential rules are enforced by
     * HttpBridge.validateUrl (shared with redirect targets); its
     * INSECURE_URL code must reach JS unchanged, so it is rethrown as
     * a rejection here rather than folded into INVALID_ARGUMENT.
     */
    private fun validatedHttpRequest(call: PluginCall): HttpBridge.Request {
        val url = requiredString(call, "url")
        if (url.isEmpty() || url.length > MAX_HTTP_URL_LENGTH) {
            throw InvalidArgument(
                "url must be a string of at most $MAX_HTTP_URL_LENGTH characters",
            )
        }
        try {
            HttpBridge.validateUrl(url)
        } catch (e: HttpBridge.HttpBridgeException) {
            if (e.code == HttpBridge.CODE_INSECURE_URL) throw RejectWithCode(e)
            throw InvalidArgument(e.message ?: "url is invalid")
        }
        val method = requiredString(call, "method").trim().uppercase(Locale.ROOT)
        if (method !in HTTP_METHODS) {
            throw InvalidArgument(
                "method must be one of ${HTTP_METHODS.joinToString(", ")}",
            )
        }
        val headers = validatedHttpHeaders(call)
        val hasText = fieldPresent(call, "bodyText")
        val hasBase64 = fieldPresent(call, "bodyBase64")
        if (hasText && hasBase64) {
            throw InvalidArgument("bodyText and bodyBase64 are mutually exclusive")
        }
        if ((method == "GET" || method == "HEAD") && (hasText || hasBase64)) {
            throw InvalidArgument("$method requests must not carry a body")
        }
        val body: ByteArray? = when {
            hasText -> {
                val bytes = requiredString(call, "bodyText")
                    .toByteArray(Charsets.UTF_8)
                if (bytes.size > MAX_HTTP_REQUEST_BYTES) {
                    throw InvalidArgument(
                        "bodyText must encode to at most " +
                            "$MAX_HTTP_REQUEST_BYTES bytes",
                    )
                }
                bytes
            }
            hasBase64 -> validatedCanonicalBase64(
                requiredString(call, "bodyBase64"),
                MAX_HTTP_REQUEST_BYTES,
                "bodyBase64",
            )
            else -> null
        }
        var timeoutMs = DEFAULT_HTTP_TIMEOUT_MS
        if (fieldPresent(call, "timeoutMs")) {
            val raw = call.data.opt("timeoutMs")
            val parsed = (raw as? Number)?.toDouble()
            if (parsed == null || parsed % 1.0 != 0.0 ||
                parsed < MIN_HTTP_TIMEOUT_MS || parsed > MAX_HTTP_TIMEOUT_MS
            ) {
                throw InvalidArgument(
                    "timeoutMs must be an integer between " +
                        "$MIN_HTTP_TIMEOUT_MS and $MAX_HTTP_TIMEOUT_MS",
                )
            }
            timeoutMs = parsed.toInt()
        }
        return HttpBridge.Request(url, method, headers, body, timeoutMs)
    }

    private fun validatedHttpHeaders(call: PluginCall): Map<String, String> {
        if (!fieldPresent(call, "headers")) return emptyMap()
        val raw = call.data.opt("headers")
        if (raw !is JSONObject) {
            throw InvalidArgument("headers must be an object of string values")
        }
        if (raw.length() > MAX_HTTP_HEADERS) {
            throw InvalidArgument("at most $MAX_HTTP_HEADERS headers can be sent")
        }
        val headers = LinkedHashMap<String, String>()
        val names = raw.keys()
        while (names.hasNext()) {
            val name = names.next()
            if (name.isEmpty() ||
                name.length > MAX_HTTP_HEADER_NAME_LENGTH ||
                !HTTP_HEADER_NAME_REGEX.matches(name)
            ) {
                throw InvalidArgument(
                    "invalid header name: ${name.take(64)}",
                )
            }
            if (name.lowercase(Locale.ROOT) in FORBIDDEN_HTTP_HEADERS) {
                throw InvalidArgument(
                    "header $name is managed by the transport and must not be set",
                )
            }
            val value = raw.opt(name)
            if (value !is String ||
                value.length > MAX_HTTP_HEADER_VALUE_LENGTH ||
                value.any { it.code < 0x20 || it.code == 0x7F }
            ) {
                throw InvalidArgument(
                    "header $name must be a string of at most " +
                        "$MAX_HTTP_HEADER_VALUE_LENGTH characters without " +
                        "control characters",
                )
            }
            headers[name] = value
        }
        return headers
    }

    /** Canonical padded base64 decode with a decoded-size cap. */
    private fun validatedCanonicalBase64(
        base64: String,
        maxBytes: Int,
        field: String,
    ): ByteArray {
        if (base64.length > ((maxBytes + 2) / 3) * 4) {
            throw InvalidArgument("$field must decode to at most $maxBytes bytes")
        }
        if (base64.length % 4 != 0 || !BASE64_REGEX.matches(base64)) {
            throw InvalidArgument("$field must be canonical padded base64")
        }
        val padding = when {
            base64.endsWith("==") -> 2
            base64.endsWith("=") -> 1
            else -> 0
        }
        val decodedLength = (base64.length / 4) * 3 - padding
        if (decodedLength < 0 || decodedLength > maxBytes) {
            throw InvalidArgument("$field must decode to at most $maxBytes bytes")
        }
        val bytes = try {
            Base64.getDecoder().decode(base64)
        } catch (e: IllegalArgumentException) {
            throw InvalidArgument("$field must be canonical padded base64")
        }
        if (bytes.size != decodedLength) {
            throw InvalidArgument("$field must be canonical padded base64")
        }
        return bytes
    }

    /** Rejection carrying its own code (INSECURE_URL passthrough). */
    private class RejectWithCode(val failure: HttpBridge.HttpBridgeException) :
        Exception(failure.message)

    private fun DocumentStore.StoredDocument.toJSObject(): JSObject = JSObject().apply {
        put("schemaVersion", SCHEMA_VERSION)
        put("id", id)
        put("title", title)
        put("bodyJson", bodyJson)
        put("bodyText", bodyText)
        put("createdAt", createdAt)
        put("updatedAt", updatedAt)
        put("docType", validatedStoredDocType(docType))
        put("metadata", storedMetadataJson(metadataJson))
    }

    companion object {
        /** Storage/document schema (unchanged in M1). */
        const val SCHEMA_VERSION = 1

        /** Analysis/rhyme request+result schema (contract v2). */
        const val ANALYSIS_SCHEMA_VERSION = 2

        const val MAX_TITLE_LENGTH = 500
        const val MAX_TEXT_LENGTH = 2_000_000

        // bodyJson is serialized ProseMirror JSON, larger than the plain
        // text it encodes; cap it generously rather than at the text limit.
        const val MAX_BODY_JSON_LENGTH = 16_000_000
        const val MAX_ID_LENGTH = 256

        const val DEFAULT_STRICTNESS = 0.7
        const val DEFAULT_RHYME_LIMIT = 50
        const val MAX_RHYME_LIMIT = 500
        const val MAX_SYLLABLE_BOUND = 50
        const val MAX_WORD_LENGTH = 64
        const val MAX_PHONEME_TOKENS = 64
        const val MAX_OVERRIDES = 10_000
        const val MAX_SAVED_WORDS = 10_000
        // Contract v3 document type/metadata caps (mirror bridge.ts).
        val DOCUMENT_TYPES = listOf(
            "song", "novel", "poem", "screenplay", "journal", "general",
        )
        const val MAX_METADATA_JSON_LENGTH = 16_384
        const val MAX_METADATA_KEYS = 32
        const val MAX_METADATA_KEY_LENGTH = 64
        const val MAX_METADATA_STRING_LENGTH = 2048
        const val MAX_METADATA_ARRAY_LENGTH = 200
        const val MAX_METADATA_DEPTH = 4
        const val MAX_TAGS = 50
        const val MAX_TAG_LENGTH = 64
        const val MAX_FOLDER_LENGTH = 200
        const val MAX_MUSICAL_KEY_LENGTH = 32
        const val MIN_BPM = 20
        const val MAX_BPM = 400
        const val MAX_GOAL_WORDS = 10_000_000
        const val MAX_CRYPTO_ITERATIONS = 5_000_000

        const val MAX_FILENAME_LENGTH = 255
        const val MAX_SHARE_TEXT_LENGTH = 16_000_000
        const val MAX_SHARE_FILE_BYTES = 64 * 1024 * 1024
        // Longest canonical base64 string within the decoded cap.
        const val MAX_SHARE_FILE_BASE64_LENGTH =
            ((MAX_SHARE_FILE_BYTES + 2) / 3) * 4
        const val MAX_PICK_BYTES = 10L * 1024 * 1024

        const val DICTIONARY_ASSET = "cmudict.tsv"

        // Sanity ceiling only (no product size limit): a corrupt asset
        // must not OOM the app. Real cmudict.tsv is a few MB.
        const val MAX_DICTIONARY_BYTES = 256L * 1024 * 1024
        const val SHARE_DIR = "shared"
        const val SHARE_RETENTION_MS = 24L * 60 * 60 * 1000
        const val MAX_FILENAME_BYTES = 240
        const val MAX_CONCURRENT_HTTP = 8
        const val MAX_DELIVERED_OAUTH_HASHES = 16

        /** Bidi/format controls that can spoof a displayed filename. */
        val BIDI_CONTROLS: Set<Char> = setOf(
            '\u200E', '\u200F', '\u202A', '\u202B', '\u202C',
            '\u202D', '\u202E', '\u2066', '\u2067', '\u2068',
            '\u2069', '\uFEFF',
        )

        /**
         * Body of a freshly created document: an empty ProseMirror doc with
         * one empty paragraph. Must match EMPTY_BODY_JSON in
         * src/native/bridge.ts so browser-dev and native documents agree.
         * (The M1 editor migrates this shape into a section on load.)
         */
        const val EMPTY_BODY_JSON = """{"type":"doc","content":[{"type":"paragraph"}]}"""

        const val CODE_NOT_FOUND = "NOT_FOUND"
        const val CODE_INVALID_ARGUMENT = "INVALID_ARGUMENT"
        const val CODE_NATIVE_UNAVAILABLE = "NATIVE_UNAVAILABLE"
        const val CODE_NATIVE_ERROR = "NATIVE_ERROR"
        const val CODE_STORAGE_ERROR = "STORAGE_ERROR"
        const val CODE_BUSY = "BUSY"
        const val CODE_FILE_TOO_LARGE = "FILE_TOO_LARGE"
        const val CODE_INVALID_FILE = "INVALID_FILE"
        const val CODE_READ_ERROR = "READ_ERROR"
        const val CODE_PICK_UNAVAILABLE = "PICK_UNAVAILABLE"
        const val CODE_SECURE_STORE_ERROR = "SECURE_STORE_ERROR"
        const val CODE_NETWORK_ERROR = "NETWORK_ERROR"
        const val CODE_EXTERNAL_URL_UNAVAILABLE = "EXTERNAL_URL_UNAVAILABLE"

        // OAuth redirect capture (D1; mirror bridge.ts). Exact scheme,
        // host, and provider paths registered in the provider consoles.
        const val OAUTH_REDIRECT_SCHEME = "com.coldakoda.versopad"
        const val OAUTH_REDIRECT_HOST = "oauth"
        val OAUTH_REDIRECT_PATHS = setOf("/google", "/dropbox")
        const val OAUTH_REDIRECT_EVENT = "oauthRedirect"
        const val MAX_OAUTH_REDIRECT_URL_LENGTH = 8192

        @Volatile
        private var instance: VersoPadNativePlugin? = null

        private val pendingOAuthLock = Any()

        /** Cold-start redirect held for getLaunchOAuthUrl; never logged. */
        private var pendingOAuthUrl: String? = null

        /**
         * Hashes of redirect URLs already delivered in this process,
         * newest last. Activity recreation (font-scale change,
         * don't-keep-activities) replays the original VIEW intent
         * through onCreate, and authorization codes are single-use:
         * delivering the same URL twice would make JS retry a spent
         * code. Only hashes are kept, never the code itself.
         */
        private val deliveredOAuthHashes = LinkedHashSet<String>()

        /**
         * Entry point for MainActivity deep links. Anything that is not
         * exactly com.coldakoda.versopad://oauth/google|dropbox (no
         * credentials, port, or fragment) is dropped silently. Warm
         * start (JS listener registered): notify the bridge event.
         * Otherwise hold for getLaunchOAuthUrl (cold start). Exact
         * duplicates within the process are delivered only once.
         */
        @JvmStatic
        fun handleOAuthRedirectUrl(raw: String?) {
            if (raw == null || !isValidOAuthRedirectUrl(raw)) return
            val hash = MessageDigest.getInstance("SHA-256")
                .digest(raw.toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it) }
            synchronized(pendingOAuthLock) {
                if (!deliveredOAuthHashes.add(hash)) return
                while (deliveredOAuthHashes.size > MAX_DELIVERED_OAUTH_HASHES) {
                    deliveredOAuthHashes.remove(deliveredOAuthHashes.first())
                }
            }
            val plugin = instance
            val pluginActivity = plugin?.activity
            if (plugin != null &&
                pluginActivity != null &&
                !pluginActivity.isFinishing &&
                !pluginActivity.isDestroyed &&
                plugin.hasListeners(OAUTH_REDIRECT_EVENT)
            ) {
                try {
                    plugin.notifyListeners(
                        OAUTH_REDIRECT_EVENT,
                        JSObject().apply { put("url", raw) },
                    )
                    return
                } catch (e: RuntimeException) {
                    // Bridge died between the check and the notify:
                    // fall through and hold the URL instead of
                    // losing the sign-in return entirely.
                }
            }
            synchronized(pendingOAuthLock) { pendingOAuthUrl = raw }
        }

        private fun isValidOAuthRedirectUrl(raw: String): Boolean {
            if (raw.isEmpty() ||
                raw.length > MAX_OAUTH_REDIRECT_URL_LENGTH ||
                raw.any { it <= ' ' || it == '\u007f' }
            ) {
                return false
            }
            val uri = Uri.parse(raw)
            return uri.scheme == OAUTH_REDIRECT_SCHEME &&
                uri.host == OAUTH_REDIRECT_HOST &&
                uri.path in OAUTH_REDIRECT_PATHS &&
                uri.userInfo == null &&
                uri.port == -1 &&
                uri.fragment == null
        }

        // Secure store + HTTP transport caps (C2; mirror bridge.ts).
        const val MAX_SECURE_STORE_KEY_LENGTH = 128
        const val MAX_SECURE_STORE_VALUE_LENGTH = 65_536
        const val MAX_HTTP_URL_LENGTH = 8192
        const val MAX_HTTP_HEADERS = 64
        const val MAX_HTTP_HEADER_NAME_LENGTH = 128
        const val MAX_HTTP_HEADER_VALUE_LENGTH = 8192
        const val MAX_HTTP_REQUEST_BYTES = 64 * 1024 * 1024
        const val DEFAULT_HTTP_TIMEOUT_MS = 30_000
        const val MIN_HTTP_TIMEOUT_MS = 100
        const val MAX_HTTP_TIMEOUT_MS = 300_000
        val HTTP_METHODS = listOf(
            "GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS",
            "PROPFIND", "MKCOL",
        )
        val FORBIDDEN_HTTP_HEADERS = setOf(
            "host", "content-length", "connection", "transfer-encoding",
            "te", "trailer", "upgrade", "proxy-authorization",
            "proxy-connection", "keep-alive", "expect",
        )

        private val MUSICAL_KEY_REGEX = Regex(
            "^[A-Ga-g][#b\u266F\u266D]?\\s?(major|minor|maj|min|m|dorian|" +
                "phrygian|lydian|mixolydian|aeolian|ionian|locrian)?$",
            RegexOption.IGNORE_CASE,
        )
        private val TIME_SIGNATURE_REGEX = Regex("^(\\d{1,2})/(\\d{1,2})$")
        private val CRYPTO_VALUE_REGEX = Regex("^[A-Za-z0-9+/=_-]{8,256}$")
        private val WORD_REGEX = Regex("^[a-z]+('[a-z]+)*$")
        private val WHITESPACE_REGEX = Regex("\\s+")
        private val BASE64_REGEX = Regex("^[A-Za-z0-9+/]*={0,2}$")
        private val SECURE_STORE_KEY_REGEX =
            Regex("^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
        private val HTTP_HEADER_NAME_REGEX =
            Regex("^[!#\$%&'*+\\-.^_`|~0-9A-Za-z]+$")
        private val MIME_REGEX = Regex(
            "^[a-z0-9!#$&^_.+\\-]+/[a-z0-9!#$&^_.+\\-]+" +
                "(\\s*;\\s*[a-z0-9!#$&^_.+\\-]+=[a-z0-9!#$&^_.+\\-]+)*$",
        )
        private val RHYME_KINDS = setOf("perfect", "multisyllabic", "slant", "assonance")

        private val ARPABET_VOWELS = setOf(
            "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY",
            "IH", "IY", "OW", "OY", "UH", "UW",
        )
        private val ARPABET_CONSONANTS = setOf(
            "B", "CH", "D", "DH", "F", "G", "HH", "JH", "K", "L", "M", "N",
            "NG", "P", "R", "S", "SH", "T", "TH", "V", "W", "Y", "Z", "ZH",
        )
    }
}
