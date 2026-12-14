package org.satsang.journal

import javax.crypto.AEADBadTagException
import javax.crypto.spec.SecretKeySpec
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test

class JournalCipherTest {
  private val key = SecretKeySpec(ByteArray(32) { 1 }, "AES")
  private val plain = "A private test entry. अभ्यास".encodeToByteArray()

  @Test
  fun authenticatesUnicodeAndUsesFreshNonces() {
    val first = JournalCipher.encrypt(plain, key)
    val second = JournalCipher.encrypt(plain, key)

    assertArrayEquals(plain, JournalCipher.decrypt(first, key))
    assertArrayEquals(plain, JournalCipher.decrypt(second, key))
    assertFalse(first.sliceArray(1..12).contentEquals(second.sliceArray(1..12)))
    assertFalse(first.decodeToString().contains(plain.decodeToString()))
  }

  @Test
  fun rejectsTamperingTruncationAndTheWrongKey() {
    val sealed = JournalCipher.encrypt(plain, key)
    val wrongKey = SecretKeySpec(ByteArray(32) { 2 }, "AES")
    assertThrows(AEADBadTagException::class.java) { JournalCipher.decrypt(sealed, wrongKey) }
    assertThrows(IllegalStateException::class.java) { JournalCipher.decrypt(sealed.copyOf(12), key) }

    sealed[sealed.lastIndex] = (sealed.last().toInt() xor 1).toByte()
    assertThrows(AEADBadTagException::class.java) { JournalCipher.decrypt(sealed, key) }
  }
}
