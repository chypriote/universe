package loupe.core

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneOffset
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

private fun at(text: String) = LocalDateTime.parse(text).toInstant(ZoneOffset.UTC).toEpochMilli()

class DaysTest {
    @Test
    fun `groups by capture date, by file date when there is none, newest first`() {
        val late = Photo(1, "a.jpg", at("2026-12-01T23:59:00"), at("2026-12-05T10:00:00"), 1)
        val noTime = Photo(2, "b.jpg", null, at("2026-12-02T08:00:00"), 1)
        val early = Photo(3, "c.jpg", at("2026-12-01T07:00:00"), at("2026-12-01T07:00:00"), 1)

        val days = days(listOf(late, noTime, early), ZoneOffset.UTC)

        assertEquals(listOf(LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 1)), days.keys.toList())
        assertEquals(listOf(3L, 1L), days.getValue(LocalDate.of(2026, 12, 1)).map { it.id })
    }

    @Test
    fun `only a camera Photo that is not edited is left to sort`() {
        fun photo(folder: String) = Photo(1, "a.jpg", null, 0, 1, folder = folder)

        assertFalse(photo("DCIM/Camera/").isSorted)
        assertTrue(photo("DCIM/Screenshots/").isSorted)
        assertTrue(photo("Pictures/AdobeLightroom/").isSorted)
        assertTrue(photo("DCIM/Camera/").copy(owner = EDITOR_PACKAGE).isSorted)
    }

    @Test
    fun `a Photo looks Edited from its editor or its folder, not from being outside the camera folder`() {
        val photo = Photo(1, "a.jpg", null, 0, 1, folder = "Pictures/Meals/")

        assertFalse(photo.looksEdited)
        assertFalse(photo.listedIn("trips,").looksEdited)
        assertTrue(photo.listedIn("trips, meals").looksEdited)
        assertTrue(photo.copy(folder = "DCIM/_trip/").looksEdited)
        assertTrue(photo.copy(owner = EDITOR_PACKAGE).looksEdited)
    }
}
