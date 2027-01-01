package loupe.app

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import loupe.core.FolderRule

class SettingsTest {
    @Test
    fun `the settings can be written and read again`() {
        val settings = Settings(nasHost = "nas", rules = listOf(FolderRule("Meals", "Food", "plain", "edited")))

        assertEquals(settings, Json.decodeFromString<Settings>(Json.encodeToString(settings)))
    }
}
