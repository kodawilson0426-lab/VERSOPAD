package com.coldakoda.versopad

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONException
import org.json.JSONObject

/**
 * Capacitor plugin "VersoPadNative" — implements the native plugin interface
 * in docs/CONTRACT.md exactly. The TypeScript side is src/native/bridge.ts,
 * which also provides an identical-semantics localStorage implementation for
 * browser dev; keep validation rules and limits in sync between the two.
 *
 * Envelopes resolved to JS:
 *   listDocuments  -> { documents: Summary[] }
 *   createDocument -> { document: Document }
 *   loadDocument   -> { document: Document }
 *   saveDocument   -> { document: Document }
 *   deleteDocument -> { deleted: boolean }
 *   analyzeText    -> { analysis: Analysis }
 *
 * Rejection codes:
 *   "NOT_FOUND"          unknown document id (load/save)
 *   "INVALID_ARGUMENT"   wrong type, missing field, or size limit exceeded
 *   "NATIVE_UNAVAILABLE" C++ core library could not be loaded
 *   "NATIVE_ERROR"       C++ core returned malformed/unsupported JSON
 *
 * Plugin methods run on Capacitor's bridge thread, not the UI thread.
 * [DocumentStore] serializes its own access, so no extra locking is needed
 * here. analyzeText calls straight into the C++ core on the calling thread;
 * input is capped at [MAX_TEXT_LENGTH] chars, which keeps that bounded.
 */
@CapacitorPlugin(name = "VersoPadNative")
class VersoPadNativePlugin : Plugin() {

    private lateinit var store: DocumentStore

    override fun load() {
        store = DocumentStore(context)
    }

    @PluginMethod
    fun listDocuments(call: PluginCall) {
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
    fun createDocument(call: PluginCall) {
        val title = validatedTitle(call) ?: return
        val document = store.create(
            title = title,
            bodyJson = EMPTY_BODY_JSON,
            bodyText = "",
            now = System.currentTimeMillis(),
        )
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun loadDocument(call: PluginCall) {
        val id = validatedId(call) ?: return
        val document = store.get(id)
        if (document == null) {
            call.reject("Document not found: $id", CODE_NOT_FOUND)
            return
        }
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun saveDocument(call: PluginCall) {
        val id = validatedId(call) ?: return
        val title = validatedTitle(call) ?: return
        val bodyJson = validatedBodyJson(call) ?: return
        val bodyText = validatedBodyText(call) ?: return
        val document = store.update(
            id = id,
            title = title,
            bodyJson = bodyJson,
            bodyText = bodyText,
            now = System.currentTimeMillis(),
        )
        if (document == null) {
            call.reject("Document not found: $id", CODE_NOT_FOUND)
            return
        }
        call.resolve(JSObject().apply { put("document", document.toJSObject()) })
    }

    @PluginMethod
    fun deleteDocument(call: PluginCall) {
        val id = validatedId(call) ?: return
        // Unknown id is not an error here: { deleted: false }.
        val deleted = store.delete(id)
        call.resolve(JSObject().apply { put("deleted", deleted) })
    }

    @PluginMethod
    fun analyzeText(call: PluginCall) {
        val text = validatedText(call) ?: return

        val requestJson = JSONObject()
            .put("schemaVersion", SCHEMA_VERSION)
            .put("text", text)
            .toString()

        val resultJson: String = try {
            NativeCore.analyzeText(requestJson)
        } catch (e: LinkageError) {
            // UnsatisfiedLinkError on first load, ExceptionInInitializerError
            // wrapping it, or NoClassDefFoundError on later attempts.
            call.reject("Native analysis core unavailable: ${e.message}", CODE_NATIVE_UNAVAILABLE)
            return
        } catch (e: IllegalArgumentException) {
            // C++ core rejected the request (should be unreachable via
            // our own request construction; reject gracefully anyway).
            call.reject("Native analysis rejected request: ${e.message}", CODE_NATIVE_ERROR)
            return
        }

        val analysis: JSObject = try {
            JSObject(resultJson)
        } catch (e: JSONException) {
            call.reject("Native analysis core returned invalid JSON", CODE_NATIVE_ERROR)
            return
        }
        if (analysis.optInt("schemaVersion", -1) != SCHEMA_VERSION) {
            call.reject(
                "Native analysis core returned unsupported schemaVersion",
                CODE_NATIVE_ERROR,
            )
            return
        }
        call.resolve(JSObject().apply { put("analysis", analysis) })
    }

    // -- Validation -------------------------------------------------------
    // Each helper returns the validated value, or null after rejecting the
    // call. Types are checked against the raw JSON payload (call.data)
    // rather than PluginCall.getString, so a number/boolean/object passed
    // from JS is rejected instead of being silently coerced or defaulted.
    // Lengths are UTF-16 code units (String.length), matching JS .length.

    private fun validatedId(call: PluginCall): String? {
        val id = rawString(call, "id") ?: return null
        if (id.isEmpty() || id.length > MAX_ID_LENGTH) {
            call.reject("id must be a non-empty string", CODE_INVALID_ARGUMENT)
            return null
        }
        return id
    }

    private fun validatedTitle(call: PluginCall): String? {
        val raw = rawString(call, "title") ?: return null
        val title = raw.trim()
        if (title.length > MAX_TITLE_LENGTH) {
            call.reject(
                "title must be at most $MAX_TITLE_LENGTH characters",
                CODE_INVALID_ARGUMENT,
            )
            return null
        }
        return title
    }

    private fun validatedBodyJson(call: PluginCall): String? {
        val bodyJson = rawString(call, "bodyJson") ?: return null
        if (bodyJson.length > MAX_BODY_JSON_LENGTH) {
            call.reject(
                "bodyJson must be at most $MAX_BODY_JSON_LENGTH characters",
                CODE_INVALID_ARGUMENT,
            )
            return null
        }
        return bodyJson
    }

    private fun validatedBodyText(call: PluginCall): String? {
        val bodyText = rawString(call, "bodyText") ?: return null
        if (bodyText.length > MAX_TEXT_LENGTH) {
            call.reject(
                "bodyText must be at most $MAX_TEXT_LENGTH characters",
                CODE_INVALID_ARGUMENT,
            )
            return null
        }
        return bodyText
    }

    private fun validatedText(call: PluginCall): String? {
        val text = rawString(call, "text") ?: return null
        if (text.length > MAX_TEXT_LENGTH) {
            call.reject(
                "text must be at most $MAX_TEXT_LENGTH characters",
                CODE_INVALID_ARGUMENT,
            )
            return null
        }
        return text
    }

    /** Returns the field iff it is present and a JSON string; else rejects. */
    private fun rawString(call: PluginCall, field: String): String? {
        val value = call.data.opt(field)
        if (value !is String) {
            call.reject("$field must be a string", CODE_INVALID_ARGUMENT)
            return null
        }
        return value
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
        const val SCHEMA_VERSION = 1
        const val MAX_TITLE_LENGTH = 500
        const val MAX_TEXT_LENGTH = 2_000_000

        // bodyJson is serialized ProseMirror JSON, larger than the plain
        // text it encodes; cap it generously rather than at the text limit.
        const val MAX_BODY_JSON_LENGTH = 16_000_000
        const val MAX_ID_LENGTH = 256

        /**
         * Body of a freshly created document: an empty ProseMirror doc with
         * one empty paragraph. Must match EMPTY_BODY_JSON in
         * src/native/bridge.ts so browser-dev and native documents agree.
         */
        const val EMPTY_BODY_JSON = """{"type":"doc","content":[{"type":"paragraph"}]}"""

        const val CODE_NOT_FOUND = "NOT_FOUND"
        const val CODE_INVALID_ARGUMENT = "INVALID_ARGUMENT"
        const val CODE_NATIVE_UNAVAILABLE = "NATIVE_UNAVAILABLE"
        const val CODE_NATIVE_ERROR = "NATIVE_ERROR"
    }
}
