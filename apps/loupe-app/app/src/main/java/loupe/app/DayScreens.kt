package loupe.app

import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.delay
import loupe.core.Photo

private val TITLE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy")

fun title(day: LocalDate): String = TITLE.format(day)

@Composable
private fun DeleteButton(model: AppModel, photos: List<Photo>) {
    val confirm = rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) {
        if (it.resultCode == Activity.RESULT_OK) model.load()
    }
    Action("Delete ${photos.size} from the phone", plain = true) {
        val request = model.gallery.deleteRequest(photos.map { it.id })
        confirm.launch(IntentSenderRequest.Builder(request.intentSender).build())
    }
}

/** All Days. The moved Days that are still on the phone wait at the bottom. */
@Composable
fun DaysScreen(model: AppModel) {
    val (waiting, open) = model.days.keys.partition { model.state(it).deletable(model.photos(it)).isNotEmpty() }
    val subtitle = if (model.loading) "Reading your photos." else "${model.days.size} days on the phone"
    Page("Loupe", subtitle, working = model.loading) {
        Action("Settings", plain = true) { model.screen = Screen.Settings }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(open) { day -> DayRow(model, day, "${model.photos(day).size} photos") }
            items(waiting) { day ->
                Panel {
                    Text(title(day), Modifier.clickable { model.screen = Screen.Day(day) }, fontWeight = FontWeight.SemiBold)
                    Note("Moved · still on the phone")
                    DeleteButton(model, model.state(day).deletable(model.photos(day)))
                }
            }
        }
    }
}

@Composable
private fun DayRow(model: AppModel, day: LocalDate, note: String) {
    Column(Modifier.fillMaxWidth().clickable { model.screen = Screen.Day(day) }) {
        Panel {
            Text(title(day), fontWeight = FontWeight.SemiBold)
            Note(note)
        }
    }
}

@Composable
private fun Step(
    number: Int,
    name: String,
    done: Boolean,
    note: String,
    waiting: Boolean = false,
    content: @Composable () -> Unit = {},
) {
    Panel {
        Text("${if (done) "✓" else "$number ·"} $name", fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (waiting) Spinner()
            Note(note)
        }
        content()
    }
}

/** A Day is a checklist. */
@Composable
fun DayScreen(model: AppModel, day: LocalDate) {
    val photos = model.photos(day)
    val state = model.state(day)
    val status = model.status[day]
    val idle = model.busy == null
    val toSort = model.toSort(day).size

    LaunchedEffect(day, state.sent) {
        while (true) {
            model.refresh(day)
            delay(10_000)
        }
    }

    // Sent, and the first answer of Loupe is not here yet.
    val asking = state.sent && status == null && model.message == null

    Page(title(day), model.busy ?: "${photos.size} photos", working = !idle) {
        model.message?.let { Note(it) }
        Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (!state.byHand) {
                val sorter = status?.sorter
                Step(
                    1,
                    "Send to Loupe",
                    state.sent,
                    when {
                        !state.sent -> "Small copies, for the suggestions."
                        sorter == null -> "Sent."
                        sorter.error.isNotEmpty() -> sorter.error
                        sorter.done -> "Suggestions are ready."
                        else -> "Sent. Loupe is looking."
                    },
                    waiting = asking || sorter?.running == true,
                ) {
                    Action("Send $toSort photos", enabled = idle && toSort > 0, plain = state.sent) { model.send(day) }
                    if (sorter != null && !sorter.done && !sorter.running) {
                        Action("Ask again", enabled = idle) { model.sortAgain(day) }
                    }
                    if (!state.setsDone) {
                        Action("Sort by hand", plain = true) { model.update(day) { it.copy(byHand = true) } }
                    }
                }
                val setsReady = state.sent && sorter != null && (sorter.done || !sorter.running)
                Step(
                    2,
                    "Similar shots",
                    state.setsDone,
                    when {
                        status == null -> "After the send."
                        !setsReady && !state.setsDone -> "${status.sets.size} sets. Wait for Loupe."
                        else -> "${status.sets.size} sets. Pick the best of each."
                    },
                    waiting = sorter?.running == true && !state.setsDone,
                ) {
                    if (setsReady && !state.setsDone) {
                        Action("Continue", enabled = idle) { model.screen = Screen.Sets(day) }
                    }
                }
                val shortList = status?.shortList
                Step(
                    3,
                    "Post-worthy",
                    state.shortListDone,
                    when {
                        !state.setsDone || shortList == null -> "After the similar shots."
                        shortList.error.isNotEmpty() -> shortList.error
                        shortList.picks == null -> if (shortList.running) "Loupe is choosing." else "Not ready."
                        else -> "${shortList.picks!!.size} suggestions to keep or drop."
                    },
                    waiting = state.setsDone && shortList?.running == true && shortList.picks == null,
                ) {
                    if (state.setsDone && shortList != null) {
                        if (shortList.picks != null) {
                            Action("Open", plain = state.shortListDone) { model.screen = Screen.ShortList(day) }
                        } else if (!shortList.running) {
                            Action("Ask again", enabled = idle) { model.setsDone(day) }
                        }
                    }
                }
            } else {
                Action("Use Loupe", plain = true) { model.update(day) { it.copy(byHand = false) } }
            }
            val assigned = photos.count { it.id in state.folders }
            Step(
                4,
                "Folders",
                assigned > 0,
                if (assigned == 0) "Check the guesses." else "${photos.size - assigned} photos with no folder stay on the phone.",
            ) {
                if (model.settings.rules.isEmpty()) {
                    Action("Add folder rules", plain = true) { model.screen = Screen.Settings }
                } else {
                    Action("Choose", plain = assigned > 0) { model.screen = Screen.Folders(day) }
                }
            }
            val moved = photos.count(state::isMoved)
            Step(5, "Move to the NAS", assigned > 0 && moved >= assigned, "$moved moved. On home Wi-Fi. Delete later.") {
                if (moved < assigned) Action("Move ${assigned - moved} photos", enabled = idle) { model.move(day) }
                val deletable = state.deletable(photos)
                if (deletable.isNotEmpty() && idle) DeleteButton(model, deletable)
            }
        }
    }
}
