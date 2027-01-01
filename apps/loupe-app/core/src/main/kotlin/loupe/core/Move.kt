package loupe.core

import java.io.IOException
import java.io.InputStream
import java.security.MessageDigest

/** The share on the NAS. Paths use `/`. */
interface Nas {
    fun exists(path: String): Boolean

    fun read(path: String): InputStream

    /** Writes a new file with this modification time. Fails when the file is there. */
    fun create(path: String, content: InputStream, modifiedMillis: Long)

    /** Removes a file this app has just written. */
    fun remove(path: String)
}

data class Digest(val size: Long, val sha256: String)

fun digest(input: InputStream): Digest = input.use {
    val hash = MessageDigest.getInstance("SHA-256")
    val buffer = ByteArray(1 shl 16)
    var size = 0L
    while (true) {
        val read = it.read(buffer)
        if (read < 0) break
        hash.update(buffer, 0, read)
        size += read
    }
    Digest(size, hash.digest().joinToString("") { byte -> "%02x".format(byte) })
}

private fun withSuffix(name: String, n: Int): String {
    val dot = name.lastIndexOf('.').takeIf { it > 0 } ?: name.length
    return "${name.substring(0, dot)}-$n${name.substring(dot)}"
}

/**
 * Copies one file to its folder and checks the copy. It never overwrites: a file with the same name
 * and content counts as copied, another content gets a suffix. Returns the path of the checked copy.
 */
fun copyToNas(nas: Nas, folder: String, name: String, modifiedMillis: Long, open: () -> InputStream): String {
    val source = digest(open())
    for (n in 1 until 1000) {
        val path = "$folder/${safeName(if (n == 1) name else withSuffix(name, n))}"
        if (nas.exists(path)) {
            if (digest(nas.read(path)) == source) return path
            continue
        }
        try {
            open().use { nas.create(path, it, modifiedMillis) }
            if (digest(nas.read(path)) != source) throw IOException("$name: the copy on the NAS differs.")
        } catch (error: IOException) {
            // Only what this call wrote: the path did not exist before it.
            runCatching { nas.remove(path) }
            throw error
        }
        return path
    }
    throw IOException("$name: too many files with that name.")
}
