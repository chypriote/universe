package loupe.core

import java.time.LocalDate
import kotlinx.serialization.Serializable

/** The Owner's private rule: which NAS folder a kind of Photo goes to. */
@Serializable
data class FolderRule(
    val name: String,
    val description: String,
    /** path in the share for plain photos; may hold {year}, {month}, {day} and {name} */
    val path: String,
    /** path for Edited photos */
    val editedPath: String,
) {
    fun template(edited: Boolean) = if (edited && editedPath.isNotBlank()) editedPath else path
}

/** True when the path holds a name the Owner types at the move. */
fun needsName(template: String) = "{name}" in template

/** The folder in the share, with `/` between its parts. */
fun folderPath(template: String, day: LocalDate, typedName: String = ""): String {
    require(!needsName(template) || typedName.isNotBlank()) { "Type a name for this folder." }
    val filled = template
        .replace("{year}", "%04d".format(day.year))
        .replace("{month}", "%02d".format(day.monthValue))
        .replace("{day}", "%02d".format(day.dayOfMonth))
        .replace("{name}", safeName(typedName.trim()))
    val parts = filled.split('/', '\\').filter { it.isNotBlank() }
    require(parts.none { it == "." || it == ".." }) { "A folder path cannot hold . or .." }
    return parts.joinToString("/")
}

/** A name Windows and the NAS accept. */
fun safeName(name: String) = name.replace(Regex("""[\\/:*?"<>|]"""), "_")
