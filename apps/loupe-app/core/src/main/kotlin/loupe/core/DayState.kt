package loupe.core

import kotlinx.serialization.Serializable

@Serializable
enum class Choice { KEPT, REJECTED }

/** The checked copy of a Photo, with the file it was made from. */
@Serializable
data class Moved(val path: String, val size: Long, val modifiedMillis: Long)

/** Where the Owner is with one Day. Photos are named by their id. */
@Serializable
data class DayState(
    val sent: Boolean = false,
    val setsDone: Boolean = false,
    val shortListDone: Boolean = false,
    /** the Owner sorts this Day without Loupe */
    val byHand: Boolean = false,
    val choices: Map<Long, Choice> = emptyMap(),
    /** Loupe's Folder guess per Photo, kept so the folders step works with the PC off */
    val guesses: Map<Long, String> = emptyMap(),
    /** the Folder rule name the Owner confirmed per Photo */
    val folders: Map<Long, String> = emptyMap(),
    /** the Folder rules the Owner confirmed: their guesses no longer count */
    val confirmed: Set<String> = emptySet(),
    /** Edited, where the Owner corrected the proposal */
    val edited: Map<Long, Boolean> = emptyMap(),
    /** the name typed at the move, per Folder rule */
    val names: Map<String, String> = emptyMap(),
    val moved: Map<Long, Moved> = emptyMap(),
) {
    fun isEdited(photo: Photo) = edited[photo.id] ?: (photo.isSorted || photo.owner == EDITOR_PACKAGE)

    /** True when the checked copy still matches the file on the phone. */
    fun isMoved(photo: Photo) =
        moved[photo.id]?.let { it.size == photo.size && it.modifiedMillis == photo.modifiedMillis } == true

    /** The Photos a Delete removes: moved, checked, not Kept and not already sorted. */
    fun deletable(photos: List<Photo>) =
        photos.filter { isMoved(it) && !it.isSorted && choices[it.id] != Choice.KEPT }
}
