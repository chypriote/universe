package loupe.core

import java.io.IOException
import java.io.InputStream
import java.time.LocalDate

data class MoveResult(val state: DayState, val errors: List<String>)

/**
 * Moves every Photo of a Day that has a folder and no checked copy yet. `onState` gets the state
 * after each copy, so a stop keeps what is done. A failed Photo does not stop the others.
 */
fun moveDay(
    nas: Nas,
    day: LocalDate,
    photos: List<Photo>,
    state: DayState,
    rules: List<FolderRule>,
    open: (Photo) -> InputStream,
    onState: (DayState) -> Unit = {},
): MoveResult {
    var now = state
    val errors = mutableListOf<String>()
    for (photo in photos) {
        val rule = rules.find { it.name == now.folders[photo.id] } ?: continue
        if (now.isMoved(photo)) continue
        try {
            val folder = folderPath(rule.template(now.isEdited(photo)), day, now.names[rule.name].orEmpty())
            val path = copyToNas(nas, folder, photo.name, photo.modifiedMillis) { open(photo) }
            now = now.copy(moved = now.moved + (photo.id to Moved(path, photo.size, photo.modifiedMillis)))
            onState(now)
        } catch (error: IOException) {
            errors += "${photo.name}: ${error.message}"
        } catch (error: IllegalArgumentException) {
            errors += "${photo.name}: ${error.message}"
        }
    }
    return MoveResult(now, errors)
}
