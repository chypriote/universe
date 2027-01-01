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
    fun `a Photo in an editor folder or an underscore folder is sorted`() {
        fun sorted(folder: String) = Photo(1, "a.jpg", null, 0, 1, folder = folder).isSorted

        assertTrue(sorted("Pictures/AdobeLightroom/"))
        assertTrue(sorted("DCIM/_trip/"))
        assertFalse(sorted("DCIM/Camera/"))
        assertFalse(sorted("DCIM/my_trip/"))
    }

    @Test
    fun `an editor export and a Photo in a listed folder are sorted`() {
        val photo = Photo(1, "a.jpg", null, 0, 1, folder = "Pictures/Meals/")

        assertTrue(photo.copy(owner = EDITOR_PACKAGE).isSorted)
        assertTrue(photo.listedIn("trips, meals").isSorted)
        assertFalse(photo.listedIn("trips,").isSorted)
    }
}
