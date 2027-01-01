package loupe.core

import java.io.IOException
import java.io.InputStream
import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

private class FakeNas(private val damage: Boolean = false) : Nas {
    val files = mutableMapOf<String, ByteArray>()
    val times = mutableMapOf<String, Long>()

    override fun exists(path: String) = path in files

    override fun read(path: String): InputStream = files.getValue(path).inputStream()

    override fun create(path: String, content: InputStream, modifiedMillis: Long) {
        if (path in files) throw IOException("exists")
        val bytes = content.readBytes()
        files[path] = if (damage) bytes.copyOf(bytes.size - 1) else bytes
        times[path] = modifiedMillis
    }

    override fun remove(path: String) {
        files.remove(path)
    }
}

class MoveTest {
    private val day = LocalDate.of(2026, 12, 1)
    private val rules = listOf(FolderRule("Meals", "Food", "plain/{year}", "edited/{year}"))
    private val first = Photo(1, "a.jpg", null, 5_000, 3)
    private val second = Photo(2, "b.jpg", null, 6_000, 3, owner = EDITOR_PACKAGE)
    private val open = { photo: Photo -> "p-${photo.id}".toByteArray().inputStream() as InputStream }
    private val state = DayState(folders = mapOf(1L to "Meals", 2L to "Meals"))

    @Test
    fun `copies each photo to its folder and keeps the file date`() {
        val nas = FakeNas()
        val result = moveDay(nas, day, listOf(first, second), state, rules, open)

        assertEquals(setOf("plain/2026/a.jpg", "edited/2026/b.jpg"), nas.files.keys)
        assertEquals(5_000, nas.times["plain/2026/a.jpg"])
        assertTrue(result.errors.isEmpty())
        assertEquals(listOf(first), result.state.deletable(listOf(first, second)))
    }

    @Test
    fun `never overwrites, and counts the same content as copied`() {
        val nas = FakeNas()
        nas.files["plain/2026/a.jpg"] = "other".toByteArray()

        val once = moveDay(nas, day, listOf(first), state, rules, open)
        val again = moveDay(nas, day, listOf(first), state, rules, open)

        assertEquals("other", nas.files.getValue("plain/2026/a.jpg").decodeToString())
        assertEquals("plain/2026/a-2.jpg", once.state.moved.getValue(1).path)
        assertEquals("plain/2026/a-2.jpg", again.state.moved.getValue(1).path)
        assertEquals(2, nas.files.size)
    }

    @Test
    fun `never deletes an unverified photo`() {
        val nas = FakeNas(damage = true)
        val result = moveDay(nas, day, listOf(first), state, rules, open)

        assertEquals(1, result.errors.size)
        assertTrue(nas.files.isEmpty())
        assertTrue(result.state.deletable(listOf(first)).isEmpty())
    }

    @Test
    fun `Delete leaves Kept photos, photos with no folder and photos changed after the move`() {
        val third = Photo(3, "c.jpg", null, 7_000, 3)
        val plain = Photo(4, "e.jpg", null, 9_000, 3)
        val all = listOf(first, second, third, plain)
        val folders = state.folders + (4L to "Meals")
        val moved = moveDay(FakeNas(), day, all, state.copy(folders = folders), rules, open).state
        val kept = moved.copy(choices = mapOf(1L to Choice.KEPT))

        assertEquals(listOf(plain), kept.deletable(all))
        assertTrue(kept.deletable(listOf(plain.copy(size = 4))).isEmpty())
    }

    @Test
    fun `a sorted Photo moves as Edited and a Delete leaves it`() {
        val sorted = Photo(4, "d.jpg", null, 8_000, 3, folder = "DCIM/_trip/")
        val nas = FakeNas()
        val moved = moveDay(nas, day, listOf(sorted), DayState(folders = mapOf(4L to "Meals")), rules, open).state

        assertEquals(setOf("edited/2026/d.jpg"), nas.files.keys)
        assertTrue(moved.deletable(listOf(sorted)).isEmpty())
    }
}
