package loupe.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.security.KeyStore
import java.time.LocalDate
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import loupe.core.DayState
import loupe.core.FolderRule

@Serializable
data class Settings(
    val loupeAddress: String = "",
    val loupeToken: String = "",
    val nasHost: String = "",
    val nasShare: String = "",
    val nasUser: String = "",
    val nasPassword: String = "",
    val rules: List<FolderRule> = emptyList(),
    val starterRulesAnswered: Boolean = false,
    /** names of the phone folders whose photos move as Edited, with commas between them */
    val editedFolders: String = "",
) {
    /** A phone that has rules never gets the offer. */
    val offersStarterRules get() = rules.isEmpty() && !starterRulesAnswered
}

/** Generic folders: the Owner's real ones are never in the repo. */
val STARTER_RULES = listOf(
    FolderRule("Food", "Dishes and drinks", "{year}/food/other", "{year}/food"),
    FolderRule("Cats", "Cats", "{year}/cats", "{year}/cats/edited"),
    FolderRule("Concerts", "Concerts and stages", "music/{year}-{month}-{day} {name}", ""),
    FolderRule("Other", "Any other photo", "{year}/{month} {name}", "{year}/{month} {name}/edited"),
)

private const val KEY = "loupe"
private const val CIPHER = "AES/GCM/NoPadding"

/** Settings and the state of each Day, on the phone only. The two secrets are encrypted. */
class Store(context: Context) {
    private val preferences = context.getSharedPreferences("loupe", Context.MODE_PRIVATE)
    private val days = File(context.filesDir, "days").apply { mkdirs() }
    private val json = Json { ignoreUnknownKeys = true }

    fun settings(): Settings {
        val saved = preferences.getString("settings", null) ?: return Settings()
        val settings = json.decodeFromString<Settings>(saved)
        return settings.copy(
            loupeToken = decrypt(settings.loupeToken),
            nasPassword = decrypt(settings.nasPassword),
        )
    }

    fun save(settings: Settings) {
        val hidden = settings.copy(
            loupeToken = encrypt(settings.loupeToken),
            nasPassword = encrypt(settings.nasPassword),
        )
        preferences.edit().putString("settings", json.encodeToString(hidden)).apply()
    }

    fun day(day: LocalDate): DayState {
        val file = File(days, "$day.json")
        return if (file.exists()) json.decodeFromString(file.readText()) else DayState()
    }

    @Synchronized
    fun save(day: LocalDate, state: DayState) {
        val temporary = File(days, "$day.tmp")
        temporary.writeText(json.encodeToString(state))
        temporary.renameTo(File(days, "$day.json"))
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY, null) as SecretKey?)?.let { return it }
        val purposes = KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        val spec = KeyGenParameterSpec.Builder(KEY, purposes)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            .apply { init(spec) }
            .generateKey()
    }

    private fun encrypt(text: String): String {
        val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, key()) }
        return Base64.encodeToString(cipher.iv + cipher.doFinal(text.toByteArray()), Base64.NO_WRAP)
    }

    private fun decrypt(text: String): String {
        if (text.isEmpty()) return ""
        val bytes = Base64.decode(text, Base64.NO_WRAP)
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, 12))
        return cipher.doFinal(bytes, 12, bytes.size - 12).decodeToString()
    }
}
