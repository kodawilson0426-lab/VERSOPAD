package com.coldakoda.versopad

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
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
 *  - Only `v1:<base64 iv>:<base64 ciphertext+tag>` is persisted, in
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
 * Failure mode: if the Keystore key is invalidated or an entry is
 * corrupted, [get] throws [SecureStoreException] instead of returning
 * null, so the UI can say "saved credentials could not be read,
 * re-enter them" (delete + set recovers) rather than pretending no
 * credentials exist. Error messages never contain the secret value.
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
    @Synchronized
    fun set(key: String, value: String) {
        try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, secretKey())
            cipher.updateAAD(aad(key))
            val ciphertext = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
            val encoded = ENTRY_VERSION + ":" +
                Base64.getEncoder().encodeToString(cipher.iv) + ":" +
                Base64.getEncoder().encodeToString(ciphertext)
            if (!prefs.edit().putString(prefKey(key), encoded).commit()) {
                throw SecureStoreException("Could not persist the secret")
            }
        } catch (e: SecureStoreException) {
            throw e
        } catch (e: Exception) {
            throw SecureStoreException("Could not encrypt the secret", e)
        }
    }

    /** Decrypted value for [key], or null when no entry exists. */
    @Synchronized
    fun get(key: String): String? {
        val encoded = prefs.getString(prefKey(key), null) ?: return null
        try {
            val parts = encoded.split(":")
            if (parts.size != 3 || parts[0] != ENTRY_VERSION) {
                throw SecureStoreException("Saved secret is in an unknown format")
            }
            val iv = Base64.getDecoder().decode(parts[1])
            val ciphertext = Base64.getDecoder().decode(parts[2])
            if (iv.size != GCM_IV_BYTES || ciphertext.size <= GCM_TAG_BYTES) {
                throw SecureStoreException("Saved secret is damaged")
            }
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(
                Cipher.DECRYPT_MODE,
                secretKey(),
                GCMParameterSpec(GCM_TAG_BITS, iv),
            )
            cipher.updateAAD(aad(key))
            return String(cipher.doFinal(ciphertext), Charsets.UTF_8)
        } catch (e: SecureStoreException) {
            throw e
        } catch (e: Exception) {
            // AEADBadTagException (tampered/swapped ciphertext),
            // KeyPermanentlyInvalidatedException, bad base64, ...
            throw SecureStoreException(
                "Saved secret could not be decrypted; re-enter it",
                e,
            )
        }
    }

    /** Remove [key]; true when an entry existed. */
    @Synchronized
    fun delete(key: String): Boolean {
        val existed = prefs.contains(prefKey(key))
        if (!prefs.edit().remove(prefKey(key)).commit()) {
            throw SecureStoreException("Could not delete the secret")
        }
        return existed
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
        (keyStore.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)
            ?.let { return it.secretKey }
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

        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val ENTRY_VERSION = "1"
        private const val GCM_IV_BYTES = 12
        private const val GCM_TAG_BITS = 128
        private const val GCM_TAG_BYTES = GCM_TAG_BITS / 8
    }
}
