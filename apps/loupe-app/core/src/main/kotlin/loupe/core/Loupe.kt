package loupe.core

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.time.LocalDate
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

@Serializable
data class Suggestion(val id: String, val reason: String)

@Serializable
data class SimilarSet(val photos: List<String>, val suggestions: List<Suggestion> = emptyList())

@Serializable
data class SorterState(val running: Boolean, val error: String = "", val done: Boolean)

@Serializable
data class ShortList(val running: Boolean, val error: String = "", val picks: List<Suggestion>? = null)

@Serializable
data class DayStatus(
    val sorter: SorterState,
    val sets: List<SimilarSet>,
    val shortList: ShortList,
    val guesses: Map<String, String> = emptyMap(),
) {
    /** Takes Photos out of the sets and the Short list: a Day sent before can still hold them. */
    fun without(ids: Set<String>) = copy(
        sets = sets.map { set ->
            SimilarSet(set.photos - ids, set.suggestions.filterNot { it.id in ids })
        }.filter { it.photos.isNotEmpty() },
        shortList = shortList.copy(picks = shortList.picks?.filterNot { it.id in ids }),
    )
}

@Serializable
data class Criterion(val score: Int, val text: String)

@Serializable
data class Critique(
    val title: String,
    val score: Int,
    val impact: Criterion,
    val composition: Criterion,
    val originality: Criterion,
)

private val json = Json { ignoreUnknownKeys = true }

/** Loupe web on the PC. The app names a Day, never a PC path. */
class Loupe(address: String, private val token: String) {
    private val base = address.trim().trimEnd('/').let { if ("://" in it) it else "http://$it" }

    fun sendSmallCopy(day: LocalDate, id: Long, jpeg: ByteArray) {
        request("PUT", "$day/photos/$id.jpg", jpeg, "image/jpeg")
    }

    /** "Send done", with the names and descriptions of the Folder rules. The paths stay on the phone. */
    fun sendDone(day: LocalDate, rules: List<FolderRule>) {
        val named = rules.map {
            buildJsonObject {
                put("name", JsonPrimitive(it.name))
                put("description", JsonPrimitive(it.description))
            }
        }
        post(day, "send-done", "rules", json.encodeToJsonElement(ListSerializer(JsonObject.serializer()), named))
    }

    fun status(day: LocalDate): DayStatus = json.decodeFromString(DayStatus.serializer(), request("GET", "$day"))

    fun setsDone(day: LocalDate, kept: List<Long>) {
        val ids = kept.map { it.toString() }
        post(day, "sets", "kept", json.encodeToJsonElement(ListSerializer(String.serializer()), ids))
    }

    fun shortListDone(day: LocalDate, choices: Map<Long, Choice>) {
        val body = JsonObject(
            choices.entries.associate { (id, choice) -> id.toString() to JsonPrimitive(choice.name.lowercase()) },
        )
        post(day, "short-list", "choices", body)
    }

    fun critique(day: LocalDate, id: Long): Critique =
        json.decodeFromString(Critique.serializer(), post(day, "critique", "id", JsonPrimitive(id.toString())))

    private fun post(day: LocalDate, step: String, key: String, value: JsonElement): String =
        request("POST", "$day/$step", JsonObject(mapOf(key to value)).toString().toByteArray(), "application/json")

    private fun request(method: String, path: String, body: ByteArray? = null, type: String? = null): String {
        val connection = URI("$base/api/app/days/$path").toURL().openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.connectTimeout = 10_000
            // A Critique takes minutes.
            connection.readTimeout = 300_000
            connection.setRequestProperty("x-loupe-token", token)
            // Without it, Loupe answers an error with an HTML page and the message is lost.
            connection.setRequestProperty("accept", "application/json")
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("content-type", type)
                connection.setFixedLengthStreamingMode(body.size)
                connection.outputStream.use { it.write(body) }
            }
            val code = connection.responseCode
            if (code !in 200..299) {
                val text = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                val message = runCatching {
                    json.parseToJsonElement(text).jsonObject.getValue("message").jsonPrimitive.content
                }.getOrDefault("Loupe answered $code.")
                throw IOException(message)
            }
            return connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }
}
