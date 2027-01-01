package loupe.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** One picture file on the phone. */
data class Photo(
    val id: Long,
    val name: String,
    /** capture time, null when the file has none */
    val takenMillis: Long?,
    val modifiedMillis: Long,
    val size: Long,
    /** the package of the app that saved the file */
    val owner: String? = null,
)

/** The photo editor whose exports are proposed as Edited (issue #794). */
const val EDITOR_PACKAGE = "com.adobe.lrmobile"

/** The capture date, or the date of the file when there is none. */
fun dayOf(photo: Photo, zone: ZoneId = ZoneId.systemDefault()): LocalDate =
    Instant.ofEpochMilli(photo.takenMillis ?: photo.modifiedMillis).atZone(zone).toLocalDate()

/** All Days, newest first, each with its Photos in capture order. */
fun days(photos: List<Photo>, zone: ZoneId = ZoneId.systemDefault()): Map<LocalDate, List<Photo>> =
    photos
        .sortedWith(compareBy({ it.takenMillis ?: it.modifiedMillis }, { it.id }))
        .groupBy { dayOf(it, zone) }
        .toSortedMap(reverseOrder())
