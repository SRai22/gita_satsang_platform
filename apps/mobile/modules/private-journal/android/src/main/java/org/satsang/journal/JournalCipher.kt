package org.satsang.journal

import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object JournalCipher {
  private const val version: Byte = 1
  private const val nonceBytes = 12
  private const val tagBits = 128

  fun encrypt(plain: ByteArray, key: SecretKey): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key)
    val nonce = cipher.iv
    check(nonce.size == nonceBytes) { "Unsupported journal nonce size" }
    return byteArrayOf(version) + nonce + cipher.doFinal(plain)
  }

  fun decrypt(sealed: ByteArray, key: SecretKey): ByteArray {
    val payloadOffset = 1 + nonceBytes
    check(sealed.size >= payloadOffset + tagBits / 8 && sealed[0] == version) {
      "Unsupported journal file"
    }
    val nonce = GCMParameterSpec(tagBits, sealed, 1, nonceBytes)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key, nonce)
    return cipher.doFinal(sealed, payloadOffset, sealed.size - payloadOffset)
  }
}
