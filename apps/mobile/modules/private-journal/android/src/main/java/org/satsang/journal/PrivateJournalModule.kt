package org.satsang.journal

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileNotFoundException
import java.security.KeyStore
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

class PrivateJournalModule : Module() {
  private val lock = Any()
  private val keyAlias = "org.satsang.private-journal.v1"

  override fun definition() = ModuleDefinition {
    Name("SatsangPrivateJournal")

    AsyncFunction("read") {
      synchronized(lock) { readJournal() }
    }

    AsyncFunction("write") { document: String ->
      synchronized(lock) { writeJournal(document) }
    }
  }

  private fun journalFile(): AtomicFile {
    val context = checkNotNull(appContext.reactContext) { "Journal storage is unavailable" }
    return AtomicFile(File(context.noBackupFilesDir, "satsang-private-journal.v1"))
  }

  private fun readSealed(file: AtomicFile): ByteArray? {
    return try {
      file.readFully()
    } catch (error: FileNotFoundException) {
      if (file.baseFile.exists()) throw error
      null
    }
  }

  private fun readJournal(): String? {
    val sealed = readSealed(journalFile()) ?: return null
    return JournalCipher.decrypt(sealed, journalKey(create = false)).decodeToString(throwOnInvalidSequence = true)
  }

  private fun writeJournal(document: String) {
    val file = journalFile()
    val previous = readSealed(file)
    val key = journalKey(create = previous == null)
    // A missing key or failed authentication must never overwrite an existing journal.
    if (previous != null) JournalCipher.decrypt(previous, key)
    val sealed = JournalCipher.encrypt(document.encodeToByteArray(), key)

    val stream = file.startWrite()
    try {
      stream.write(sealed)
      file.finishWrite(stream)
    } catch (error: Exception) {
      file.failWrite(stream)
      throw error
    }
    check(file.readFully().contentEquals(sealed)) { "Could not save the journal" }
  }

  private fun journalKey(create: Boolean): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    val existing = store.getKey(keyAlias, null) as? SecretKey
    if (existing != null) return existing
    check(create && !store.containsAlias(keyAlias)) { "Journal key is unavailable" }

    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    val spec = KeyGenParameterSpec.Builder(keyAlias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setKeySize(256)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .build()
    generator.init(spec)
    return generator.generateKey()
  }
}
