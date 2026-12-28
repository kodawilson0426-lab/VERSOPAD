package com.coldakoda.versopad

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * SQLite-backed document storage for VersoPad (contract v1, docs/CONTRACT.md).
 *
 * Schema is ours and intentionally minimal for M0:
 *   documents(id TEXT PK, title TEXT, body_json TEXT, body_text TEXT,
 *             word_count INTEGER, created_at INTEGER, updated_at INTEGER)
 *
 * Timestamps are epoch milliseconds. [StoredDocument.wordCount] is computed
 * from body_text on every create/save using the contract word definition
 * (maximal runs of [A-Za-z'] containing at least one letter) and stored in
 * the word_count column so list summaries never need to scan body text.
 *
 * Threading: Capacitor plugin methods may run on the bridge thread and
 * several calls can be in flight at once. Every public operation here is
 * serialized on [lock]; SQLite itself would tolerate concurrent access, but
 * serializing keeps read-modify-write sequences (update returning the full
 * row, delete reporting whether a row existed) atomic and deterministic.
 */
class DocumentStore(context: Context) :
    SQLiteOpenHelper(context.applicationContext, DB_NAME, null, DB_VERSION) {

    /** Full document row, mirroring the contract Document model. */
    data class StoredDocument(
        val id: String,
        val title: String,
        val bodyJson: String,
        val bodyText: String,
        val wordCount: Int,
        val createdAt: Long,
        val updatedAt: Long,
    )

    /** List-view summary, mirroring the contract Summary shape. */
    data class Summary(
        val id: String,
        val title: String,
        val updatedAt: Long,
        val wordCount: Int,
    )

    private val lock = Any()

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE documents (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                body_json TEXT NOT NULL,
                body_text TEXT NOT NULL,
                word_count INTEGER NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent(),
        )
        // List view is always "most recently updated first".
        db.execSQL(
            "CREATE INDEX idx_documents_updated_at ON documents(updated_at DESC)",
        )
    }

    /**
     * Migrations must never drop user writing. There is only schema v1 so
     * far; when DB_VERSION is bumped, add additive ALTER TABLE / CREATE
     * TABLE steps per version here. Deliberately no DROP anywhere.
     */
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // No migrations yet (v1 is the first shipped schema). Future steps
        // go here as `if (oldVersion < N) { ... }` additive changes only.
    }

    /**
     * A downgrade (older APK over a newer database) must not destroy data
     * either. The default SQLiteOpenHelper implementation throws; keeping
     * the database as-is lets the older build keep reading v1 columns.
     */
    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Intentionally a no-op: never drop user documents.
    }

    /** All summaries, most recently updated first (deterministic tie-breaks). */
    fun listSummaries(): List<Summary> = synchronized(lock) {
        val summaries = mutableListOf<Summary>()
        readableDatabase.query(
            TABLE,
            arrayOf(COL_ID, COL_TITLE, COL_UPDATED_AT, COL_WORD_COUNT),
            null,
            null,
            null,
            null,
            "$COL_UPDATED_AT DESC, $COL_CREATED_AT DESC, $COL_ID ASC",
        ).use { cursor ->
            val idIdx = cursor.getColumnIndexOrThrow(COL_ID)
            val titleIdx = cursor.getColumnIndexOrThrow(COL_TITLE)
            val updatedIdx = cursor.getColumnIndexOrThrow(COL_UPDATED_AT)
            val wordCountIdx = cursor.getColumnIndexOrThrow(COL_WORD_COUNT)
            while (cursor.moveToNext()) {
                summaries += Summary(
                    id = cursor.getString(idIdx),
                    title = cursor.getString(titleIdx),
                    updatedAt = cursor.getLong(updatedIdx),
                    wordCount = cursor.getInt(wordCountIdx),
                )
            }
        }
        summaries
    }

    /** Creates a document with a fresh UUID. [now] is epoch milliseconds. */
    fun create(title: String, bodyJson: String, bodyText: String, now: Long): StoredDocument =
        synchronized(lock) {
            val document = StoredDocument(
                id = UUID.randomUUID().toString(),
                title = title,
                bodyJson = bodyJson,
                bodyText = bodyText,
                wordCount = countWords(bodyText),
                createdAt = now,
                updatedAt = now,
            )
            writableDatabase.insertOrThrow(TABLE, null, document.toContentValues())
            document
        }

    /** Returns the document with [id], or null if there is no such document. */
    fun get(id: String): StoredDocument? = synchronized(lock) {
        readableDatabase.query(
            TABLE,
            ALL_COLUMNS,
            "$COL_ID = ?",
            arrayOf(id),
            null,
            null,
            null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) {
                null
            } else {
                StoredDocument(
                    id = cursor.getString(cursor.getColumnIndexOrThrow(COL_ID)),
                    title = cursor.getString(cursor.getColumnIndexOrThrow(COL_TITLE)),
                    bodyJson = cursor.getString(cursor.getColumnIndexOrThrow(COL_BODY_JSON)),
                    bodyText = cursor.getString(cursor.getColumnIndexOrThrow(COL_BODY_TEXT)),
                    wordCount = cursor.getInt(cursor.getColumnIndexOrThrow(COL_WORD_COUNT)),
                    createdAt = cursor.getLong(cursor.getColumnIndexOrThrow(COL_CREATED_AT)),
                    updatedAt = cursor.getLong(cursor.getColumnIndexOrThrow(COL_UPDATED_AT)),
                )
            }
        }
    }

    /**
     * Replaces title/body of an existing document, preserving created_at and
     * stamping updated_at with [now] (epoch milliseconds). Returns the full
     * updated document, or null if [id] does not exist (save is not upsert;
     * the plugin maps null to a NOT_FOUND rejection).
     */
    fun update(
        id: String,
        title: String,
        bodyJson: String,
        bodyText: String,
        now: Long,
    ): StoredDocument? = synchronized(lock) {
        val values = ContentValues().apply {
            put(COL_TITLE, title)
            put(COL_BODY_JSON, bodyJson)
            put(COL_BODY_TEXT, bodyText)
            put(COL_WORD_COUNT, countWords(bodyText))
            put(COL_UPDATED_AT, now)
        }
        val rows = writableDatabase.update(TABLE, values, "$COL_ID = ?", arrayOf(id))
        if (rows == 0) null else getLocked(id)
    }

    /** Deletes the document with [id]. Returns true iff a row was removed. */
    fun delete(id: String): Boolean = synchronized(lock) {
        writableDatabase.delete(TABLE, "$COL_ID = ?", arrayOf(id)) > 0
    }

    /**
     * Same as [get] but for callers already holding [lock] (synchronized is
     * reentrant on the same monitor, so this is only about clarity).
     */
    private fun getLocked(id: String): StoredDocument? = get(id)

    private fun StoredDocument.toContentValues(): ContentValues = ContentValues().apply {
        put(COL_ID, id)
        put(COL_TITLE, title)
        put(COL_BODY_JSON, bodyJson)
        put(COL_BODY_TEXT, bodyText)
        put(COL_WORD_COUNT, wordCount)
        put(COL_CREATED_AT, createdAt)
        put(COL_UPDATED_AT, updatedAt)
    }

    companion object {
        const val DB_NAME = "versopad.db"
        const val DB_VERSION = 1

        private const val TABLE = "documents"
        private const val COL_ID = "id"
        private const val COL_TITLE = "title"
        private const val COL_BODY_JSON = "body_json"
        private const val COL_BODY_TEXT = "body_text"
        private const val COL_WORD_COUNT = "word_count"
        private const val COL_CREATED_AT = "created_at"
        private const val COL_UPDATED_AT = "updated_at"

        private val ALL_COLUMNS = arrayOf(
            COL_ID,
            COL_TITLE,
            COL_BODY_JSON,
            COL_BODY_TEXT,
            COL_WORD_COUNT,
            COL_CREATED_AT,
            COL_UPDATED_AT,
        )

        /**
         * Contract word definition: maximal runs of [A-Za-z'] that contain
         * at least one letter. A run of apostrophes alone is not a word.
         * Single pass, no regex, safe on multi-megabyte input.
         */
        fun countWords(text: String): Int {
            var count = 0
            var inRun = false
            var runHasLetter = false
            for (ch in text) {
                val isLetter = (ch in 'a'..'z') || (ch in 'A'..'Z')
                if (isLetter || ch == '\'') {
                    if (!inRun) {
                        inRun = true
                        runHasLetter = false
                    }
                    if (isLetter) runHasLetter = true
                } else {
                    if (inRun && runHasLetter) count++
                    inRun = false
                    runHasLetter = false
                }
            }
            if (inRun && runHasLetter) count++
            return count
        }
    }
}
