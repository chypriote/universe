package loupe.app

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import loupe.core.FolderRule

@Composable
private fun Field(label: String, value: String, secret: Boolean = false, onChange: (String) -> Unit) {
    OutlinedTextField(
        value,
        onChange,
        Modifier.fillMaxWidth(),
        label = { Text(label) },
        visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
        singleLine = true,
    )
}

/** Loupe, the NAS and the Folder rules. All of it stays on the phone. */
@Composable
fun SettingsScreen(model: AppModel) {
    var settings by remember { mutableStateOf(model.settings) }
    var open by remember { mutableStateOf<Int?>(null) }

    fun rule(index: Int, change: (FolderRule) -> FolderRule) {
        settings = settings.copy(rules = settings.rules.mapIndexed { i, old -> if (i == index) change(old) else old })
    }

    Page("Settings", "On this phone only") {
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()),
            Arrangement.spacedBy(8.dp),
        ) {
            Field("Loupe address (100.x.y.z:4318)", settings.loupeAddress) { settings = settings.copy(loupeAddress = it) }
            Field("Loupe token", settings.loupeToken, secret = true) { settings = settings.copy(loupeToken = it.trim()) }
            Field("NAS address", settings.nasHost) { settings = settings.copy(nasHost = it.trim()) }
            Field("NAS share", settings.nasShare) { settings = settings.copy(nasShare = it.trim()) }
            Field("NAS user", settings.nasUser) { settings = settings.copy(nasUser = it) }
            Field("NAS password", settings.nasPassword, secret = true) { settings = settings.copy(nasPassword = it) }
            Note("A folder path can hold {year}, {month}, {day} and {name}.")
            settings.rules.forEachIndexed { index, item ->
                Panel {
                    Row(
                        Modifier.fillMaxWidth().clickable { open = if (open == index) null else index }.heightIn(min = 48.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(item.name.ifBlank { "New rule" }, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                        Text(if (open == index) "▲" else "▼", color = Muted)
                    }
                    if (open == index) {
                        Field("Name", item.name) { text -> rule(index) { it.copy(name = text) } }
                        Field("Short description for the AI", item.description) { text -> rule(index) { it.copy(description = text) } }
                        Field("NAS folder", item.path) { text -> rule(index) { it.copy(path = text) } }
                        Field("NAS folder for Edited photos", item.editedPath) { text -> rule(index) { it.copy(editedPath = text) } }
                        Action("Remove rule", plain = true) {
                            settings = settings.copy(rules = settings.rules.filterIndexed { i, _ -> i != index })
                            open = null
                        }
                    }
                }
            }
            Action("Add a folder rule", plain = true) {
                open = settings.rules.size
                settings = settings.copy(rules = settings.rules + FolderRule("", "", "", ""))
            }
        }
        Action("Save") {
            model.save(settings.copy(rules = settings.rules.filter { it.name.isNotBlank() && it.path.isNotBlank() }))
            model.screen = Screen.Days
        }
    }
}
