package com.coldakoda.versopad

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.database.sqlite.SQLiteException
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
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
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * Capacitor plugin "VersoPadNative" — implements the native plugin interface
 * in docs/CONTRACT.md (v2, M1) exactly. The TypeScript side is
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
 *   pickTextFile   -> { cancelled: true }
 *                     | { cancelled: false, name: string, text: string }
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
 *
 * Overrides semantics for analyzeText/rhymeSearch: when the `overrides`
 * field is omitted, the stored overrides (SQLite) are applied; when it is
 * present — even as `{}` — exactly those overrides are applied. The TS
 * fallback mirrors this with its localStorage overrides.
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

    private val dictionaryLock = Any()

    @Volatile
    private var dictionaryAttempted = false

    /** True iff the asset was present and the C++ core accepted it. */
    @Volatile
    private var dictionaryLoaded = false

    private val pickInProgress = AtomicBoolean(false)

    override fun load() {
        store = DocumentStore(context)
    }

    // -- Documents (M0, unchanged semantics) ------------------------------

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

        val uri = try {
            writeShareFile(filename, text)
        } catch (e: IOException) {
            call.resolve(JSObject().apply { put("shared", false) })
            return@guard
        } catch (e: RuntimeException) {
            call.resolve(JSObject().apply { put("shared", false) })
            return@guard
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
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }

        val activity = activity
        if (activity == null || activity.isFinishing) {
            call.resolve(JSObject().apply { put("shared", false) })
            return@guard
        }
        activity.runOnUiThread {
            val shared = try {
                activity.startActivity(chooser)
                true
            } catch (e: RuntimeException) {
                false // ActivityNotFoundException, SecurityException, ...
            }
            call.resolve(JSObject().apply { put("shared", shared) })
        }
    }

    private fun writeShareFile(filename: String, text: String): Uri {
        val dir = File(context.cacheDir, SHARE_DIR)
        if (!dir.exists() && !dir.mkdirs()) {
            throw IOException("Could not create share directory")
        }
        // filename is validated to contain no path separators; verify the
        // canonical parent anyway so a share can never escape the cache dir.
        val file = File(dir, filename)
        if (file.canonicalFile.parentFile != dir.canonicalFile) {
            throw IOException("Invalid share filename")
        }
        FileOutputStream(file).use { out ->
            out.write(text.toByteArray(Charsets.UTF_8))
        }
        // Authority matches the FileProvider declared in AndroidManifest.xml
        // (${applicationId}.fileprovider, cache-path "." covers cacheDir).
        return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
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
        Thread({ readPickedFile(call, uri) }, "versopad-pick-read").start()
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

    // -- Validation ---------------------------------------------------------
    // Types are checked against the raw JSON payload (call.data) rather
    // than PluginCall getters, so a number/boolean/object/null passed from
    // JS is rejected instead of being silently coerced or defaulted.
    // Lengths are UTF-16 code units (String.length), matching JS .length.
    // Every rule here is mirrored in src/native/bridge.ts.

    private class InvalidArgument(message: String) : Exception(message)

    /** Runs [block], mapping validation/storage failures to rejections. */
    private fun guard(call: PluginCall, block: () -> Unit) {
        try {
            block()
        } catch (e: InvalidArgument) {
            call.reject(e.message ?: "Invalid argument", CODE_INVALID_ARGUMENT)
        } catch (e: SQLiteException) {
            call.reject("Storage failure: ${e.message}", CODE_STORAGE_ERROR)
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
            filename.any { it == '/' || it == '\\' || it.code < 0x20 || it.code == 0x7F }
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

    private fun DocumentStore.StoredDocument.toJSObject(): JSObject = JSObject().apply {
        put("schemaVersion", SCHEMA_VERSION)
        put("id", id)
        put("title", title)
        put("bodyJson", bodyJson)
        put("bodyText", bodyText)
        put("createdAt", createdAt)
        put("updatedAt", updatedAt)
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
        const val MAX_FILENAME_LENGTH = 255
        const val MAX_SHARE_TEXT_LENGTH = 16_000_000
        const val MAX_PICK_BYTES = 10L * 1024 * 1024

        const val DICTIONARY_ASSET = "cmudict.tsv"

        // Sanity ceiling only (no product size limit): a corrupt asset
        // must not OOM the app. Real cmudict.tsv is a few MB.
        const val MAX_DICTIONARY_BYTES = 256L * 1024 * 1024
        const val SHARE_DIR = "shared"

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

        private val WORD_REGEX = Regex("^[a-z]+('[a-z]+)*$")
        private val WHITESPACE_REGEX = Regex("\\s+")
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
