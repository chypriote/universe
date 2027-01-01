package loupe.core

import com.sun.net.httpserver.HttpServer
import java.io.IOException
import java.net.InetSocketAddress
import java.time.LocalDate
import kotlin.test.AfterTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

/** A fake Loupe: it logs the requests and gives one answer per path. */
class LoupeTest {
    private val requests = mutableListOf<String>()
    private val answers = mutableMapOf<String, Pair<Int, String>>()
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
        createContext("/") { exchange ->
            val path = exchange.requestURI.path.removePrefix("/api/app/days/")
            val body = exchange.requestBody.readBytes().decodeToString()
            requests += "${exchange.requestMethod} $path ${exchange.requestHeaders.getFirst("x-loupe-token")} $body".trim()
            val (code, text) = answers[path] ?: (200 to "{}")
            exchange.sendResponseHeaders(code, text.toByteArray().size.toLong())
            exchange.responseBody.use { it.write(text.toByteArray()) }
        }
        start()
    }
    private val loupe = Loupe("127.0.0.1:${server.address.port}", "secret")
    private val day = LocalDate.of(2026, 12, 1)

    @AfterTest
    fun stop() = server.stop(0)

    @Test
    fun `sends Small copies and the rule names, never the paths`() {
        loupe.sendSmallCopy(day, 11, "jpeg".toByteArray())
        loupe.sendDone(day, listOf(FolderRule("Meals", "Food", "private/plain", "private/edited")))
        loupe.setsDone(day, listOf(11))
        loupe.shortListDone(day, mapOf(11L to Choice.REJECTED))

        assertEquals(
            listOf(
                "PUT 2026-12-01/photos/11.jpg secret jpeg",
                """POST 2026-12-01/send-done secret {"rules":[{"name":"Meals","description":"Food"}]}""",
                """POST 2026-12-01/sets secret {"kept":["11"]}""",
                """POST 2026-12-01/short-list secret {"choices":{"11":"rejected"}}""",
            ),
            requests,
        )
    }

    @Test
    fun `reads the status of a Day and reports what Loupe refuses`() {
        answers["2026-12-01"] = 200 to
            """{"sorter":{"running":false,"error":"","done":true},"sets":[{"photos":["1","2"],"suggestions":[{"id":"1","reason":"Sharp"}]}],"shortList":{"running":false,"error":"","picks":null},"guesses":{"1":"Meals"}}"""
        val status = loupe.status(day)
        assertEquals("1", status.sets.single().suggestions.single().id)
        assertEquals(mapOf("1" to "Meals"), status.guesses)

        answers["2026-12-01"] = 401 to """{"message":"This phone is not paired."}"""
        assertEquals("This phone is not paired.", assertFailsWith<IOException> { loupe.status(day) }.message)
    }

    @Test
    fun `takes sorted Photos out of a Day sent before`() {
        val sorter = SorterState(running = false, done = true)
        val picks = listOf(Suggestion("1", "Sharp"), Suggestion("2", "Calm"))
        val sets = listOf(SimilarSet(listOf("1", "2"), picks), SimilarSet(listOf("3")))
        val status = DayStatus(sorter, sets, ShortList(running = false, picks = picks))

        val left = status.without(setOf("1", "3"))

        assertEquals(listOf(SimilarSet(listOf("2"), picks.drop(1))), left.sets)
        assertEquals(picks.drop(1), left.shortList.picks)
    }
}
