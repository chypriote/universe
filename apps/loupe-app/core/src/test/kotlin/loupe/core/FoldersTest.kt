package loupe.core

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class FoldersTest {
    private val day = LocalDate.of(2026, 3, 7)

    @Test
    fun `fills the date and the typed name`() {
        assertEquals("Pictures/2026/03. spring", folderPath("Pictures/{year}/{month}. {name}", day, "spring"))
        assertEquals("shows/2026-03-07 a_b", folderPath("/shows/{year}-{month}-{day} {name}/", day, " a/b "))
    }

    @Test
    fun `refuses a missing name and a step out of the share`() {
        assertFailsWith<IllegalArgumentException> { folderPath("shows/{name}", day, " ") }
        assertFailsWith<IllegalArgumentException> { folderPath("shows/{name}", day, "..") }
    }

    @Test
    fun `an Edited photo goes to the folder for Edited photos`() {
        val rule = FolderRule("Meals", "Food", "Pictures/plain", "Pictures/edited")
        assertEquals("Pictures/edited", rule.template(edited = true))
        assertEquals("Pictures/plain", rule.template(edited = false))
    }
}
