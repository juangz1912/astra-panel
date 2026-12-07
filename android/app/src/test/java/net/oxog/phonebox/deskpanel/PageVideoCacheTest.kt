package net.oxog.phonebox.deskpanel

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.File
import java.nio.file.Files

/** The on-phone copy of a page video: one file per revision, and the byte range a player asks for. */
class PageVideoCacheTest {
    @Test
    fun aRevisionIsCachedAndAnOlderOneGoes() {
        val dir = Files.createTempDirectory("page-video").toFile()
        try {
            val cache = PageVideoCache(dir)
            val key = cache.key("home", "42")!!
            assertTrue(cache.store(key, "video/mp4", ByteArrayInputStream(byteArrayOf(1, 2, 3, 4, 5))))
            val next = cache.key("home", "99")!!
            assertTrue(cache.store(next, "video/webm", ByteArrayInputStream(byteArrayOf(9, 8, 7))))
            assertNull(cache.stored(key))
            val stored = cache.stored(next)!!
            assertEquals("video/webm", stored.mime)
            assertArrayEquals(byteArrayOf(9, 8, 7), stored.file.readBytes())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun aRangeIsASliceOfTheCachedFile() {
        val dir = Files.createTempDirectory("page-video-range").toFile()
        try {
            val cache = PageVideoCache(dir)
            val key = cache.key("wallpaper", "-7")!!
            assertTrue(cache.store(key, "video/mp4", ByteArrayInputStream(byteArrayOf(0, 1, 2, 3, 4))))
            val stored = cache.stored(key)!!
            val slice = cache.open(stored, "bytes=1-3")
            assertEquals(206, slice.status)
            assertEquals(1L, slice.start)
            assertEquals(3L, slice.end)
            assertArrayEquals(byteArrayOf(1, 2, 3), slice.stream.readBytes())
            val past = cache.open(stored, "bytes=9-")
            assertEquals(416, past.status)
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun aBadNameOrAFileOverTheCapIsRefused() {
        val dir = Files.createTempDirectory("page-video-cap").toFile()
        try {
            val cache = PageVideoCache(dir)
            assertNull(cache.key("../x", "1"))
            assertNull(cache.key("home", "v1"))
            val key = cache.key("home", "1")!!
            assertEquals(false, cache.store(key, "image/png", ByteArrayInputStream(byteArrayOf(1))))
            assertEquals(false, cache.store(key, "video/mp4", ByteArrayInputStream(byteArrayOf(1, 2, 3)), maxBytes = 2))
            assertNull(cache.stored(key))
        } finally {
            dir.deleteRecursively()
        }
    }
}
