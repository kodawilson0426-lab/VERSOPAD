package com.coldakoda.versopad

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * SQLite-backed storage for VersoPad (contract v3, docs/CONTRACT.md).
 *
 * Schema is ours:
 *   documents(id TEXT PK, title TEXT, body_json TEXT, body_text TEXT,
 *             word_count INTEGER, created_at INTEGER, updated_at INTEGER,
 *             doc_type TEXT, metadata_json TEXT)    -- v3 cols, DB v3
 *   overrides(word TEXT PK, phonemes TEXT)          -- M1, DB v2
 *   saved_words(word TEXT PK, created_at INTEGER)   -- M1, DB v2
 *
 * DB v1 (M0) had only `documents`. Migrations are purely additive:
 * v1 -> v2 creates the two M1 tables; v2 -> v3 adds `doc_type`
 * (DEFAULT 'song') and `metadata_json` (DEFAULT '{}') columns, so every
 * M0/M1 document reads back as a song with empty metadata. Existing
 * document content is never rewritten. See [onUpgrade].
 *
 * docType/metadataJson values stored here are already validated and
 * normalized by the plugin (docType enum; metadata JSON object string);
 * this class stores them verbatim.
 *
 * Words/phonemes stored here are already normalized and validated by the
 * plugin (lowercase word, uppercase ARPABET tokens); this class trusts
 * its callers on shape and only enforces storage semantics.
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
        val docType: String = DEFAULT_DOC_TYPE,
        val metadataJson: String = DEFAULT_METADATA_JSON,
    )

    /** List-view summary, mirroring the contract v3 Summary shape. */
    data class Summary(
        val id: String,
        val title: String,
        val updatedAt: Long,
        val wordCount: Int,
        val docType: String = DEFAULT_DOC_TYPE,
        val metadataJson: String = DEFAULT_METADATA_JSON,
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
                updated_at INTEGER NOT NULL,
                doc_type TEXT NOT NULL DEFAULT 'song',
                metadata_json TEXT NOT NULL DEFAULT '{}'
            )
            """.trimIndent(),
        )
        // List view is always "most recently updated first".
        db.execSQL(
            "CREATE INDEX idx_documents_updated_at ON documents(updated_at DESC)",
        )
        createM1Tables(db)
    }

    /** M1 tables (DB v2). IF NOT EXISTS so fresh installs and the
     *  v1 -> v2 upgrade share exactly this code path. */
    private fun createM1Tables(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS overrides (
                word TEXT PRIMARY KEY,
                phonemes TEXT NOT NULL
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS saved_words (
                word TEXT PRIMARY KEY,
                created_at INTEGER NOT NULL
            )
            """.trimIndent(),
        )
        // Saved-word list is "most recently saved first".
        db.execSQL(
            "CREATE INDEX IF NOT EXISTS idx_saved_words_created_at " +
                "ON saved_words(created_at DESC)",
        )
    }

    /**
     * Migrations must never drop user writing. Additive steps only,
     * gated per version; deliberately no DROP anywhere.
     *
     * v1 -> v2 (M1): add `overrides` + `saved_words`. An M0 database
     * upgrades in place; every document row is preserved as-is.
     * v2 -> v3 (contract v3): add `doc_type` / `metadata_json` columns
     * with song/{} defaults; existing rows take the defaults.
     */
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion < 2) {
            createM1Tables(db)
        }
        if (oldVersion < 3) {
            addV3Columns(db)
        }
        // Future steps go here as `if (oldVersion < N) { ... }`.
    }

    /**
     * Adds the v3 columns if absent. The existence check (rather than a
     * bare ALTER) covers downgrade-then-upgrade: onDowngrade is a no-op,
     * so a database that already has the columns can arrive here again
     * with oldVersion < 3, and a duplicate-column ALTER would throw.
     */
    private fun addV3Columns(db: SQLiteDatabase) {
        val existing = mutableSetOf<String>()
        db.rawQuery("PRAGMA table_info($TABLE)", null).use { cursor ->
            val nameIdx = cursor.getColumnIndex("name")
            while (cursor.moveToNext()) {
                if (nameIdx >= 0) cursor.getString(nameIdx)?.let { existing += it }
            }
        }
        if (COL_DOC_TYPE !in existing) {
            db.execSQL(
                "ALTER TABLE $TABLE ADD COLUMN $COL_DOC_TYPE " +
                    "TEXT NOT NULL DEFAULT '$DEFAULT_DOC_TYPE'",
            )
        }
        if (COL_METADATA_JSON !in existing) {
            db.execSQL(
                "ALTER TABLE $TABLE ADD COLUMN $COL_METADATA_JSON " +
                    "TEXT NOT NULL DEFAULT '$DEFAULT_METADATA_JSON'",
            )
        }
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
            arrayOf(
                COL_ID, COL_TITLE, COL_UPDATED_AT, COL_WORD_COUNT,
                COL_DOC_TYPE, COL_METADATA_JSON,
            ),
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
            val docTypeIdx = cursor.getColumnIndexOrThrow(COL_DOC_TYPE)
            val metadataIdx = cursor.getColumnIndexOrThrow(COL_METADATA_JSON)
            while (cursor.moveToNext()) {
                summaries += Summary(
                    id = cursor.getString(idIdx),
                    title = cursor.getString(titleIdx),
                    updatedAt = cursor.getLong(updatedIdx),
                    wordCount = cursor.getInt(wordCountIdx),
                    // Defensive defaults: columns are NOT NULL with
                    // defaults, but a hand-edited DB must not crash us.
                    docType = cursor.getString(docTypeIdx) ?: DEFAULT_DOC_TYPE,
                    metadataJson = cursor.getString(metadataIdx)
                        ?: DEFAULT_METADATA_JSON,
                )
            }
        }
        summaries
    }

    /**
     * Creates a document with a fresh UUID. [now] is epoch milliseconds.
     * [docType]/[metadataJson] are plugin-validated; defaults are the
     * M0/M1 behavior (song / {}).
     */
    fun create(
        title: String,
        bodyJson: String,
        bodyText: String,
        now: Long,
        docType: String = DEFAULT_DOC_TYPE,
        metadataJson: String = DEFAULT_METADATA_JSON,
    ): StoredDocument =
        synchronized(lock) {
            val document = StoredDocument(
                id = UUID.randomUUID().toString(),
                title = title,
                bodyJson = bodyJson,
                bodyText = bodyText,
                wordCount = countWords(bodyText),
                createdAt = now,
                updatedAt = now,
                docType = docType,
                metadataJson = metadataJson,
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
                    docType = cursor.getString(
                        cursor.getColumnIndexOrThrow(COL_DOC_TYPE),
                    ) ?: DEFAULT_DOC_TYPE,
                    metadataJson = cursor.getString(
                        cursor.getColumnIndexOrThrow(COL_METADATA_JSON),
                    ) ?: DEFAULT_METADATA_JSON,
                )
            }
        }
    }

    /**
     * Replaces title/body of an existing document, preserving created_at and
     * stamping updated_at with [now] (epoch milliseconds). Returns the full
     * updated document, or null if [id] does not exist (save is not upsert;
     * the plugin maps null to a NOT_FOUND rejection).
     *
     * [docType]/[metadataJson]: null preserves the stored value (autosave
     * snapshots that omit them must never wipe metadata); non-null
     * replaces it. Values are plugin-validated.
     */
    fun update(
        id: String,
        title: String,
        bodyJson: String,
        bodyText: String,
        now: Long,
        docType: String? = null,
        metadataJson: String? = null,
    ): StoredDocument? = synchronized(lock) {
        val values = ContentValues().apply {
            put(COL_TITLE, title)
            put(COL_BODY_JSON, bodyJson)
            put(COL_BODY_TEXT, bodyText)
            put(COL_WORD_COUNT, countWords(bodyText))
            put(COL_UPDATED_AT, now)
            if (docType != null) put(COL_DOC_TYPE, docType)
            if (metadataJson != null) put(COL_METADATA_JSON, metadataJson)
        }
        val rows = writableDatabase.update(TABLE, values, "$COL_ID = ?", arrayOf(id))
        if (rows == 0) null else getLocked(id)
    }

    /** Deletes the document with [id]. Returns true iff a row was removed. */
    fun delete(id: String): Boolean = synchronized(lock) {
        writableDatabase.delete(TABLE, "$COL_ID = ?", arrayOf(id)) > 0
    }


    // -- Pronunciation overrides (M1) ------------------------------------

    /** All overrides as word -> phonemes, sorted by word. */
    fun listOverrides(): Map<String, String> = synchronized(lock) {
        val overrides = LinkedHashMap<String, String>()
        readableDatabase.query(
            TABLE_OVERRIDES,
            arrayOf(COL_WORD, COL_PHONEMES),
            null, null, null, null,
            "$COL_WORD ASC",
        ).use { cursor ->
            val wordIdx = cursor.getColumnIndexOrThrow(COL_WORD)
            val phonemesIdx = cursor.getColumnIndexOrThrow(COL_PHONEMES)
            while (cursor.moveToNext()) {
                overrides[cursor.getString(wordIdx)] = cursor.getString(phonemesIdx)
            }
        }
        overrides
    }

    /** Number of stored overrides (for the plugin's entry cap). */
    fun overrideCount(): Int = synchronized(lock) { countRows(TABLE_OVERRIDES) }

    fun hasOverride(word: String): Boolean = synchronized(lock) {
        exists(TABLE_OVERRIDES, word)
    }

    /** Inserts or replaces one override; returns the full updated map. */
    fun setOverride(word: String, phonemes: String): Map<String, String> =
        synchronized(lock) {
            val values = ContentValues().apply {
                put(COL_WORD, word)
                put(COL_PHONEMES, phonemes)
            }
            writableDatabase.insertWithOnConflict(
                TABLE_OVERRIDES, null, values, SQLiteDatabase.CONFLICT_REPLACE,
            )
            listOverrides()
        }

    /** Deletes one override (absent word is not an error); returns the map. */
    fun deleteOverride(word: String): Map<String, String> = synchronized(lock) {
        writableDatabase.delete(TABLE_OVERRIDES, "$COL_WORD = ?", arrayOf(word))
        listOverrides()
    }

    // -- Saved words (M1) -------------------------------------------------

    /** Saved words, most recently saved first (word ASC tie-break). */
    fun listSavedWords(): List<String> = synchronized(lock) {
        val words = mutableListOf<String>()
        readableDatabase.query(
            TABLE_SAVED_WORDS,
            arrayOf(COL_WORD),
            null, null, null, null,
            "$COL_CREATED_AT DESC, $COL_WORD ASC",
        ).use { cursor ->
            val wordIdx = cursor.getColumnIndexOrThrow(COL_WORD)
            while (cursor.moveToNext()) {
                words += cursor.getString(wordIdx)
            }
        }
        words
    }

    /** Number of stored saved words (for the plugin's entry cap). */
    fun savedWordCount(): Int = synchronized(lock) { countRows(TABLE_SAVED_WORDS) }

    fun hasSavedWord(word: String): Boolean = synchronized(lock) {
        exists(TABLE_SAVED_WORDS, word)
    }

    /**
     * Saves [word], stamping created_at with [now] (epoch ms). Re-saving
     * an already-saved word refreshes its timestamp, moving it to the
     * front of [listSavedWords]. Returns the full updated list.
     */
    fun addSavedWord(word: String, now: Long): List<String> = synchronized(lock) {
        val values = ContentValues().apply {
            put(COL_WORD, word)
            put(COL_CREATED_AT, now)
        }
        writableDatabase.insertWithOnConflict(
            TABLE_SAVED_WORDS, null, values, SQLiteDatabase.CONFLICT_REPLACE,
        )
        listSavedWords()
    }

    /** Removes one saved word (absent word is not an error); returns list. */
    fun removeSavedWord(word: String): List<String> = synchronized(lock) {
        writableDatabase.delete(TABLE_SAVED_WORDS, "$COL_WORD = ?", arrayOf(word))
        listSavedWords()
    }

    private fun countRows(table: String): Int {
        readableDatabase.rawQuery("SELECT COUNT(*) FROM $table", null).use { cursor ->
            return if (cursor.moveToFirst()) cursor.getInt(0) else 0
        }
    }

    private fun exists(table: String, word: String): Boolean {
        readableDatabase.query(
            table, arrayOf(COL_WORD), "$COL_WORD = ?", arrayOf(word),
            null, null, null, "1",
        ).use { cursor -> return cursor.moveToFirst() }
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
        put(COL_DOC_TYPE, docType)
        put(COL_METADATA_JSON, metadataJson)
    }

    companion object {
        const val DB_NAME = "versopad.db"

        /** v2 = M1 tables; v3 = doc_type/metadata_json columns. */
        const val DB_VERSION = 3

        const val DEFAULT_DOC_TYPE = "song"
        const val DEFAULT_METADATA_JSON = "{}"

        private const val TABLE = "documents"
        private const val TABLE_OVERRIDES = "overrides"
        private const val TABLE_SAVED_WORDS = "saved_words"
        private const val COL_WORD = "word"
        private const val COL_PHONEMES = "phonemes"
        private const val COL_ID = "id"
        private const val COL_TITLE = "title"
        private const val COL_BODY_JSON = "body_json"
        private const val COL_BODY_TEXT = "body_text"
        private const val COL_WORD_COUNT = "word_count"
        private const val COL_CREATED_AT = "created_at"
        private const val COL_UPDATED_AT = "updated_at"
        private const val COL_DOC_TYPE = "doc_type"
        private const val COL_METADATA_JSON = "metadata_json"

        private val ALL_COLUMNS = arrayOf(
            COL_ID,
            COL_TITLE,
            COL_BODY_JSON,
            COL_BODY_TEXT,
            COL_WORD_COUNT,
            COL_CREATED_AT,
            COL_UPDATED_AT,
            COL_DOC_TYPE,
            COL_METADATA_JSON,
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
