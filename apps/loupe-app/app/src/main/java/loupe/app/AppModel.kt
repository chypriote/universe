package loupe.app

import android.app.Application
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import loupe.core.Choice
import loupe.core.Critique
import loupe.core.DayState
import loupe.core.DayStatus
import loupe.core.Loupe
import loupe.core.Photo
import loupe.core.days
import loupe.core.moveDay

sealed interface Screen {
    data object Days : Screen
    data object Settings : Screen
    data class Day(val day: LocalDate) : Screen
    data class Sets(val day: LocalDate) : Screen
    data class ShortList(val day: LocalDate) : Screen
    data class Folders(val day: LocalDate) : Screen
}

class AppModel(application: Application) : AndroidViewModel(application) {
    val gallery = Gallery(application)
    private val store = Store(application)

    var settings by mutableStateOf(store.settings())
        private set
    var screen by mutableStateOf<Screen>(Screen.Days)
    var days by mutableStateOf<Map<LocalDate, List<Photo>>>(emptyMap())
        private set
    /** true while the photos of the phone are read */
    var loading by mutableStateOf(true)
        private set
    var states by mutableStateOf<Map<LocalDate, DayState>>(emptyMap())
        private set
    var status by mutableStateOf<Map<LocalDate, DayStatus>>(emptyMap())
        private set
    var critiques by mutableStateOf<Map<Long, Critique>>(emptyMap())
        private set
    /** what runs now; null when nothing runs */
    var busy by mutableStateOf<String?>(null)
        private set
    var message by mutableStateOf<String?>(null)

    private val loupe get() = Loupe(settings.loupeAddress, settings.loupeToken)

    fun photos(day: LocalDate) = days[day].orEmpty()

    /** The Photos of a Day that Loupe sorts. */
    fun toSort(day: LocalDate) = photos(day).filterNot { it.isSorted }

    fun state(day: LocalDate) = states[day] ?: DayState()

    fun load() = viewModelScope.launch {
        val folders = settings.editedFolders
        val found = withContext(Dispatchers.IO) { days(gallery.photos().map { it.listedIn(folders) }) }
        states = withContext(Dispatchers.IO) { found.keys.associateWith(store::day) }
        days = found
        loading = false
    }

    fun save(new: Settings) {
        // Rules that were there once count as an answer, also after the Owner removes them all.
        val answered = new.starterRulesAnswered || settings.rules.isNotEmpty() || new.rules.isNotEmpty()
        settings = new.copy(starterRulesAnswered = answered)
        store.save(settings)
        load()
    }

    fun answerStarterRules(add: Boolean) =
        save(settings.copy(rules = if (add) STARTER_RULES else settings.rules, starterRulesAnswered = true))

    fun update(day: LocalDate, change: (DayState) -> DayState) {
        val new = change(state(day))
        states = states + (day to new)
        store.save(day, new)
    }

    /** Runs one long action at a time and shows its failure. */
    private fun run(label: String, action: suspend () -> Unit) {
        if (busy != null) return
        busy = label
        message = null
        viewModelScope.launch {
            try {
                action()
            } catch (error: Exception) {
                message = error.message ?: error.javaClass.simpleName
            } finally {
                busy = null
            }
        }
    }

    fun send(day: LocalDate) = run("Send") {
        val photos = toSort(day)
        val loupe = loupe
        photos.forEachIndexed { index, photo ->
            busy = "Sending ${index + 1} of ${photos.size}"
            withContext(Dispatchers.IO) { loupe.sendSmallCopy(day, photo.id, gallery.smallCopy(photo)) }
        }
        withContext(Dispatchers.IO) { loupe.sendDone(day, settings.rules) }
        update(day) { it.copy(sent = true) }
        fetch(day)
    }

    private suspend fun fetch(day: LocalDate) {
        val new = withContext(Dispatchers.IO) { loupe.status(day) }
        val sorted = photos(day).filter { it.isSorted }.map { it.id.toString() }.toSet()
        status = status + (day to new.without(sorted))
        val guesses = new.guesses.mapKeys { it.key.toLong() }
        if (guesses.isNotEmpty()) update(day) { it.copy(guesses = guesses) }
    }

    /** Asks for the results. The PC can be off: then the Owner sorts by hand. */
    suspend fun refresh(day: LocalDate) {
        if (!state(day).sent) return
        try {
            fetch(day)
        } catch (error: IOException) {
            message = "Loupe: ${error.message}"
        }
    }

    /** "Send done" again, after the Sorter failed. */
    fun sortAgain(day: LocalDate) = run("Asking Loupe") {
        withContext(Dispatchers.IO) { loupe.sendDone(day, settings.rules) }
        fetch(day)
    }

    /** "Sets done", also used to ask for the Short list again. */
    fun setsDone(day: LocalDate) = run("Asking Loupe") {
        val inSets = status[day]?.sets.orEmpty().flatMap { it.photos }.map { it.toLong() }.toSet()
        val kept = state(day).choices.filter { it.key in inSets && it.value == Choice.KEPT }.keys
        withContext(Dispatchers.IO) { loupe.setsDone(day, kept.toList()) }
        update(day) { it.copy(setsDone = true, shortListDone = false) }
        fetch(day)
        screen = Screen.Day(day)
    }

    fun shortListDone(day: LocalDate) = run("Asking Loupe") {
        val picks = status[day]?.shortList?.picks.orEmpty().map { it.id.toLong() }
        val choices = state(day).choices.filterKeys { it in picks }
        withContext(Dispatchers.IO) { loupe.shortListDone(day, choices) }
        update(day) { it.copy(shortListDone = true) }
        screen = Screen.Day(day)
    }

    fun critique(day: LocalDate, id: Long) = run("Loupe writes a Critique") {
        critiques = critiques + (id to withContext(Dispatchers.IO) { loupe.critique(day, id) })
    }

    private fun onWifi(): Boolean {
        val connectivity = getApplication<Application>().getSystemService(ConnectivityManager::class.java)
        val capabilities = connectivity.getNetworkCapabilities(connectivity.activeNetwork) ?: return false
        return capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
    }

    fun move(day: LocalDate) = run("Moving") {
        if (!onWifi()) throw IOException("Connect to the home Wi-Fi first.")
        val photos = photos(day)
        val settings = settings
        val start = state(day)
        val result = withContext(Dispatchers.IO) {
            SmbNas(settings.nasHost, settings.nasShare, settings.nasUser, settings.nasPassword).use { nas ->
                moveDay(nas, day, photos, start, settings.rules, gallery::original) { now ->
                    store.save(day, now)
                    val count = photos.count(now::isMoved)
                    viewModelScope.launch { if (busy != null) busy = "Moved $count of ${now.folders.size}" }
                }
            }
        }
        // Only the copies: the Owner may have changed something else during the Move.
        update(day) { it.copy(moved = result.state.moved) }
        message = result.errors.takeIf { it.isNotEmpty() }?.joinToString("\n")
    }
}
