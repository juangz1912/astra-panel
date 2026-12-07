package net.oxog.phonebox.deskpanel

import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * The phone's copy of a page or wallpaper video. The WebView is LOAD_NO_CACHE, so a versioned URL alone would still
 * download the file on every panel reload. The revision in the name is the file's hash: a new upload is a new file,
 * and the previous one for that page is deleted.
 */
internal class PageVideoCache(private val root: File) {
    fun key(page: String?, version: String?): String? {
        if (version == null || !VERSION.matches(version)) return null
        val name = if (page.isNullOrEmpty()) "wallpaper" else if (PAGE.matches(page)) page else return null
        return name + "__" + version
    }

    fun stored(key: String): Stored? {
        if (!SAFE.matches(key)) return null
        val file = File(root, "$key.bin")
        val mimeFile = File(root, "$key.mime")
        if (!file.isFile || file.length() <= 0L || !mimeFile.isFile) return null
        val mime = mimeFile.readText().trim().lowercase()
        if (mime != "video/mp4" && mime != "video/webm") return null
        return Stored(file, mime)
    }

    /** Copies [body] into the cache. Closes [body]. False when the type is wrong, the file is empty, or it is over [maxBytes]. */
    fun store(key: String, mime: String, body: InputStream, maxBytes: Long = MAX_BYTES): Boolean {
        val type = mime.lowercase().substringBefore(';').trim()
        if ((type != "video/mp4" && type != "video/webm") || !SAFE.matches(key)) {
            body.close()
            return false
        }
        synchronized(lock(key)) {
            val tmp = File(root, "$key.bin.tmp")
            try {
                root.mkdirs()
                tmp.outputStream().use { out ->
                    val buf = ByteArray(81920)
                    var total = 0L
                    while (true) {
                        val n = body.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > maxBytes) {
                            tmp.delete()
                            return false
                        }
                        out.write(buf, 0, n)
                    }
                }
                if (tmp.length() <= 0L) {
                    tmp.delete()
                    return false
                }
                val dest = File(root, "$key.bin")
                if (dest.exists() && !dest.delete()) tmp.copyTo(dest, overwrite = true) else if (!tmp.renameTo(dest)) tmp.copyTo(dest, overwrite = true)
                if (tmp.exists()) tmp.delete()
                File(root, "$key.mime").writeText(type)
                val prefix = key.substringBeforeLast("__") + "__"
                root.listFiles()?.forEach { file ->
                    if (!file.name.startsWith(prefix) || file.name == dest.name || file.name == "$key.mime") return@forEach
                    if (!file.name.endsWith(".tmp")) file.delete()
                }
                return dest.isFile && dest.length() > 0L
            } catch (_: IOException) {
                tmp.delete()
                return false
            } finally {
                try { body.close() } catch (_: IOException) {}
            }
        }
    }

    fun open(stored: Stored, rangeHeader: String?): Slice {
        val total = stored.file.length()
        val range = slice(rangeHeader, total)
        val stream = when (range) {
            is SlicePlan.All -> FileInputStream(stored.file)
            is SlicePlan.Partial -> LimitedFileStream(stored.file, range.start, range.length)
            SlicePlan.Bad -> ByteArrayInputStream(ByteArray(0))
        }
        return when (range) {
            is SlicePlan.All -> Slice(200, "OK", stored.mime, 0, total - 1, total, false, stream)
            is SlicePlan.Partial -> Slice(206, "Partial Content", stored.mime, range.start, range.start + range.length - 1, total, true, stream)
            SlicePlan.Bad -> Slice(416, "Range Not Satisfiable", stored.mime, 0, -1, total, false, stream)
        }
    }

    private fun lock(key: String) = gates.getOrPut(key) { Any() }

    data class Stored(val file: File, val mime: String)
    data class Slice(val status: Int, val reason: String, val mime: String, val start: Long, val end: Long, val total: Long, val partial: Boolean, val stream: InputStream)

    private sealed class SlicePlan {
        data object All : SlicePlan()
        data class Partial(val start: Long, val length: Long) : SlicePlan()
        data object Bad : SlicePlan()
    }

    companion object {
        const val MAX_BYTES = 60L * 1024 * 1024
        private val VERSION = Regex("-?\\d+")
        private val PAGE = Regex("[a-z0-9-]{1,120}")
        private val SAFE = Regex("[a-z0-9-]+__-?\\d+")
        private val gates = ConcurrentHashMap<String, Any>()

        /** No header, or one this player should ignore, is the whole file. A start past the end is unsatisfiable. */
        private fun slice(header: String?, total: Long): SlicePlan {
            if (header.isNullOrBlank() || total <= 0L) return if (total <= 0L && !header.isNullOrBlank()) SlicePlan.Bad else SlicePlan.All
            val text = header.trim()
            if (!text.startsWith("bytes=", ignoreCase = true)) return SlicePlan.All
            val spec = text.substring(6)
            if (spec.contains(',')) return SlicePlan.Bad
            val dash = spec.indexOf('-')
            if (dash < 0) return SlicePlan.Bad
            if (dash == 0) {
                val tail = spec.substring(1).toLongOrNull() ?: return SlicePlan.Bad
                if (tail <= 0L) return SlicePlan.Bad
                val length = minOf(tail, total)
                return SlicePlan.Partial(total - length, length)
            }
            val start = spec.substring(0, dash).toLongOrNull() ?: return SlicePlan.Bad
            if (start < 0L || start >= total) return SlicePlan.Bad
            val endText = spec.substring(dash + 1)
            val end = if (endText.isEmpty()) total - 1 else endText.toLongOrNull() ?: return SlicePlan.Bad
            if (end < start) return SlicePlan.Bad
            val last = minOf(end, total - 1)
            return SlicePlan.Partial(start, last - start + 1)
        }
    }

    private class LimitedFileStream(file: File, start: Long, private var left: Long) : InputStream() {
        private val input = FileInputStream(file).also { it.channel.position(start) }
        override fun read(): Int {
            if (left <= 0L) return -1
            val b = input.read()
            if (b >= 0) left--
            return b
        }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0L) return -1
            val n = input.read(b, off, minOf(len.toLong(), left).toInt())
            if (n > 0) left -= n
            return n
        }
        override fun close() = input.close()
    }
}
