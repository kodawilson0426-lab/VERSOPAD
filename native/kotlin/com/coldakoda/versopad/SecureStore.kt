package com.coldakoda.versopad

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.KeyPermanentlyInvalidatedException
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Keystore-backed secret store (C2, phase-2 sync): WebDAV credentials
 * and OAuth tokens. Canonical source in native/kotlin/, mirrored to
 * android/app/src/main/java/ (keep `diff -r` clean).
 *
 * Design:
 *  - One AES-256-GCM key, alias [KEY_ALIAS], generated inside the
 *    Android Keystore. The key material never leaves the Keystore and
 *    is not extractable; only the Keystore performs encrypt/decrypt.
 *  - Each entry is encrypted with a fresh random 12-byte IV (the
 *    Keystore generates it; randomized encryption is required) and
 *    the entry key name as AES-GCM additional authenticated data, so a
 *    ciphertext copied to a different entry name fails authentication
 *    instead of decrypting there.
 *  - Only `1:<base64 iv>:<base64 ciphertext+tag>` is persisted, in
 *    app-private SharedPreferences ([PREFS_NAME], MODE_PRIVATE). The
 *    prefs file is excluded from Android backup / device transfer
 *    (res/xml/backup_rules.xml + data_extraction_rules.xml): the
 *    Keystore key does not travel, so backed-up ciphertext would be
 *    useless exposure.
 *  - No user-authentication binding: sync must work without a fresh
 *    biometric/PIN prompt per request. The protection boundary is the
 *    app sandbox + Keystore (hardware-backed where the device offers
 *    it). This is app-data encryption, unrelated to APK release
 *    signing keys.
 *  - Writes use commit() so a stored credential is durable before the
 *    bridge resolves; a failed commit is an error, never silent.
 *
 * Failure modes (never a crash, never silent credential loss):
 *  - Corrupted/tampered entry or invalidated key: [get] throws
 *    [SecureStoreException] instead of returning null, so the UI can
 *    say "saved credentials could not be read, re-enter them" rather
 *    than pretending no credentials exist.
 *  - Key permanently invalidated (e.g. Keystore/TEE failure): the
 *    old key can never decrypt anything again. [set] regenerates the
 *    key automatically ONLY when no other entries exist (nothing
 *    else can be lost; the entry being written replaces itself).
 *    When other entries exist, [set] throws a distinct error and
 *    recovery is the explicit, user-confirmed [reset] — regenerating
 *    silently there would orphan every other saved credential
 *    without telling the user.
 * Error messages never contain the secret value.
 *
 * Key/value validation (allowlist pattern, length caps) is done by
 * the plugin before calling here, mirrored in src/native/bridge.ts.
 */
class SecureStore(context: Context) {

    class SecureStoreException(message: String, cause: Throwable? = null) :
        Exception(message, cause)

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    /** Encrypt and persist [value] under [key], replacing any prior entry. */
    fun set(key: String, value: String) {
        synchronized(LOCK) {
            try {
                encryptAndPersist(key, value)
            } catch (e: KeyPermanentlyInvalidatedException) {
                recoverFromInvalidatedKey(key, value, e)
            } catch (e: SecureStoreException) {
                throw e
            } catch (e: Exception) {
                throw SecureStoreException("Could not encrypt the secret", e)
            }
        }
    }

    private fun encryptAndPersist(key: String, value: String) {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        cipher.updateAAD(aad(key))
        val ciphertext = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val iv = cipher.iv
            ?: throw SecureStoreException("Could not encrypt the secret")
        val encoded = encodeEntry(iv, ciphertext)
        if (!prefs.edit().putString(prefKey(key), encoded).commit()) {
            throw SecureStoreException("Could not persist the secret")
        }
    }

    /**
     * The Keystore key is permanently invalidated. Regenerate it and
     * retry once only when this write cannot orphan other entries;
     * otherwise surface a distinct error so the user can explicitly
     * reset the store (see [reset]) with full knowledge that the
     * other saved secrets are unrecoverable.
     */
    private fun recoverFromInvalidatedKey(
        key: String,
        value: String,
        cause: KeyPermanentlyInvalidatedException,
    ) {
        val otherEntries = try {
            prefs.all.keys.any { it != prefKey(key) }
        } catch (e: Exception) {
            true // Unknown state: never risk silent loss.
        }
        if (otherEntries) {
            throw SecureStoreException(
                "The device secure-store key was invalidated, so saved " +
                    "secrets can no longer be read. Reset the secure " +
                    "store and re-enter them.",
                cause,
            )
        }
        try {
            deleteKeyAlias()
            encryptAndPersist(key, value)
        } catch (e: SecureStoreException) {
            throw e
        } catch (e: Exception) {
            throw SecureStoreException("Could not encrypt the secret", e)
        }
    }

    /** Decrypted value for [key], or null when no entry exists. */
    fun get(key: String): String? = synchronized(LOCK) {
        // The prefs read itself is inside the try: a corrupted prefs
        // file (wrong value type, I/O failure) must surface as a
        // SecureStoreException, never as an uncaught crash.
        val encoded = try {
            prefs.getString(prefKey(key), null)
        } catch (e: Exception) {
            throw SecureStoreException(
                "Saved secret could not be read; re-enter it", e,
            )
        } ?: return null
        try {
            val (iv, ciphertext) = decodeEntry(encoded)
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(
                Cipher.DECRYPT_MODE,
                secretKey(),
                GCMParameterSpec(GCM_TAG_BITS, iv),
            )
            cipher.updateAAD(aad(key))
            String(cipher.doFinal(ciphertext), Charsets.UTF_8)
        } catch (e: SecureStoreException) {
            throw e
        } catch (e: KeyPermanentlyInvalidatedException) {
            throw SecureStoreException(
                "The device secure-store key was invalidated, so this " +
                    "saved secret can no longer be read. Reset the " +
                    "secure store and re-enter it.",
                e,
            )
        } catch (e: Exception) {
            // AEADBadTagException (tampered/swapped ciphertext),
            // bad base64, provider failure, ...
            throw SecureStoreException(
                "Saved secret could not be decrypted; re-enter it",
                e,
            )
        }
    }

    /** Remove [key]; true when an entry existed. */
    fun delete(key: String): Boolean = synchronized(LOCK) {
        try {
            val existed = prefs.contains(prefKey(key))
            if (!prefs.edit().remove(prefKey(key)).commit()) {
                throw SecureStoreException("Could not delete the secret")
            }
            existed
        } catch (e: SecureStoreException) {
            throw e
        } catch (e: Exception) {
            throw SecureStoreException("Could not delete the secret", e)
        }
    }

    /**
     * Explicit recovery from an invalidated/corrupted store: removes
     * every saved secret and the Keystore key, so the next [set]
     * generates a fresh key. Destructive by design — call only after
     * the user confirms, because the removed secrets are
     * unrecoverable. Entries are cleared before the key is deleted,
     * so a failure mid-reset never leaves ciphertext whose key is
     * already gone while claiming success.
     */
    fun reset() {
        synchronized(LOCK) {
            try {
                if (!prefs.edit().clear().commit()) {
                    throw SecureStoreException(
                        "Could not clear the saved secrets",
                    )
                }
            } catch (e: SecureStoreException) {
                throw e
            } catch (e: Exception) {
                throw SecureStoreException(
                    "Could not clear the saved secrets", e,
                )
            }
            try {
                deleteKeyAlias()
            } catch (e: Exception) {
                throw SecureStoreException(
                    "Saved secrets were cleared, but the old " +
                        "secure-store key could not be removed",
                    e,
                )
            }
        }
    }

    private fun deleteKeyAlias() {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
            .apply { load(null) }
        if (keyStore.containsAlias(KEY_ALIAS)) {
            keyStore.deleteEntry(KEY_ALIAS)
        }
    }

    private fun prefKey(key: String): String = "v1.$key"

    private fun aad(key: String): ByteArray =
        "$KEY_ALIAS:v1:$key".toByteArray(Charsets.UTF_8)

    /**
     * The Keystore key, created on first use. Existing key is reused
     * as-is; it is never exported (Keystore keys are non-extractable
     * by construction — getEncoded() returns null for them).
     */
    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getEntry(KEY_ALIAS, null)
        if (existing != null) {
            // An entry under our alias that is not a secret key means
            // corruption or an alias collision. Generating over it
            // would fail obscurely; surface it so reset() can recover.
            return (existing as? KeyStore.SecretKeyEntry)?.secretKey
                ?: throw SecureStoreException(
                    "The device secure-store key is damaged. Reset the " +
                        "secure store and re-enter saved secrets.",
                )
        }
        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE,
        )
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }

    companion object {
        const val KEY_ALIAS = "versopad-secure-store"
        const val PREFS_NAME = "versopad-secure-store"

        /** Serializes every instance: the key alias and prefs are global. */
        private val LOCK = Any()

        /**
         * Entry wire format `1:<base64 iv>:<base64 ciphertext+tag>`.
         * Pure JVM (no Android types) so it is host-testable; the
         * format is unchanged from 0.7.0, so existing entries keep
         * decrypting after this hardening.
         */
        internal fun encodeEntry(iv: ByteArray, ciphertext: ByteArray): String =
            ENTRY_VERSION + ":" +
                Base64.getEncoder().encodeToString(iv) + ":" +
                Base64.getEncoder().encodeToString(ciphertext)

        /** Parses [encodeEntry] output; throws on any malformed entry. */
        internal fun decodeEntry(encoded: String): Pair<ByteArray, ByteArray> {
            val parts = encoded.split(":")
            if (parts.size != 3 || parts[0] != ENTRY_VERSION) {
                throw SecureStoreException(
                    "Saved secret is in an unknown format",
                )
            }
            val iv: ByteArray
            val ciphertext: ByteArray
            try {
                iv = Base64.getDecoder().decode(parts[1])
                ciphertext = Base64.getDecoder().decode(parts[2])
            } catch (e: IllegalArgumentException) {
                throw SecureStoreException("Saved secret is damaged", e)
            }
            if (iv.size != GCM_IV_BYTES || ciphertext.size <= GCM_TAG_BYTES) {
                throw SecureStoreException("Saved secret is damaged")
            }
            return iv to ciphertext
        }

        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val ENTRY_VERSION = "1"
        private const val GCM_IV_BYTES = 12
        private const val GCM_TAG_BITS = 128
        private const val GCM_TAG_BYTES = GCM_TAG_BITS / 8
    }
}
