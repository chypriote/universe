package loupe.app

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import loupe.core.Choice
import loupe.core.needsName

/** One Similar set at a time: tap all the photos to keep, or none. */
@Composable
fun SetsScreen(model: AppModel, day: LocalDate) {
    val status = model.status[day] ?: return
    val choices = model.state(day).choices
    val sets = status.sets.map { set -> set to set.photos.map { it.toLong() } }
    // Resume at the first set with no choice yet.
    var index by remember {
        mutableIntStateOf(sets.indexOfFirst { (_, ids) -> ids.any { it !in choices } }.coerceAtLeast(0))
    }
    val current = sets.getOrNull(index)
    if (current == null) {
        Page("Similar shots", model.message ?: "No similar shots.", working = model.busy != null) {
            Action("Continue", enabled = model.busy == null) { model.setsDone(day) }
        }
        return
    }
    val (set, ids) = current
    var kept by remember(index) { mutableStateOf(ids.filter { choices[it] == Choice.KEPT }.toSet()) }

    fun next(keep: Set<Long>) {
        model.update(day) { state ->
            state.copy(choices = state.choices + ids.associateWith { if (it in keep) Choice.KEPT else Choice.REJECTED })
        }
        if (index + 1 < sets.size) index++ else model.setsDone(day)
    }

    Page("Set ${index + 1} of ${sets.size}", "${ids.size} similar · tap all you keep", working = model.busy != null) {
        model.message?.let { Note(it) }
        LazyVerticalGrid(
            GridCells.Fixed(2),
            Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            items(ids) { id ->
                val suggestion = set.suggestions.find { it.id.toLong() == id }
                Column {
                    Tile(
                        model,
                        id,
                        Modifier.fillMaxWidth().aspectRatio(0.75f),
                        chosen = id in kept,
                        top = if (id in kept) "✓ Keep" else null,
                        bottom = if (suggestion != null) "Suggested" else null,
                    ) { kept = if (id in kept) kept - id else kept + id }
                    suggestion?.let { Note(it.reason) }
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Action("Keep none", Modifier.weight(1f), enabled = model.busy == null, plain = true) { next(emptySet()) }
            Action("Next set", Modifier.weight(2f), enabled = model.busy == null) { next(kept) }
        }
    }
}

/** The Short list, one Photo at a time. */
@Composable
fun ShortListScreen(model: AppModel, day: LocalDate) {
    val picks = model.status[day]?.shortList?.picks ?: return
    var index by remember { mutableIntStateOf(0) }
    val pick = picks.getOrNull(index)
    if (pick == null) {
        Page("Post-worthy", model.message ?: "All seen.", working = model.busy != null) {
            Action("Done", enabled = model.busy == null) { model.shortListDone(day) }
            Action("See again", plain = true) { index = 0 }
        }
        return
    }
    val id = pick.id.toLong()
    val picture by produceState<Result<android.graphics.Bitmap>?>(null, id) {
        value = null
        value = withContext(Dispatchers.IO) { runCatching { model.gallery.picture(id) } }
    }

    fun choose(choice: Choice) {
        model.update(day) { it.copy(choices = it.choices + (id to choice)) }
        index++
    }

    Page("${index + 1} of ${picks.size}", model.busy ?: pick.reason, working = model.busy != null) {
        model.message?.let { Note(it) }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), Arrangement.spacedBy(10.dp)) {
            Box(Modifier.fillMaxWidth().height(460.dp), Alignment.Center) {
                if (picture == null) Spinner()
                picture?.getOrNull()?.let {
                    Image(it.asImageBitmap(), "Photo", Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
                }
            }
            model.critiques[id]?.let { critique ->
                Panel {
                    Text("${critique.title} · ${critique.score}/10", fontWeight = FontWeight.SemiBold)
                    Note("Impact ${critique.impact.score}. ${critique.impact.text}")
                    Note("Composition ${critique.composition.score}. ${critique.composition.text}")
                    Note("Originality ${critique.originality.score}. ${critique.originality.text}")
                }
            } ?: Action("Critique", enabled = model.busy == null, plain = true) { model.critique(day, id) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Action("Reject", Modifier.weight(1f), plain = true) { choose(Choice.REJECTED) }
            Action("Keep", Modifier.weight(1f)) { choose(Choice.KEPT) }
        }
    }
}

/** One folder at a time: the Owner confirms, removes or changes the guesses. */
@Composable
fun FoldersScreen(model: AppModel, day: LocalDate) {
    val rules = model.settings.rules
    var index by remember { mutableIntStateOf(0) }
    val rule = rules.getOrNull(index) ?: return
    val photos = model.photos(day)
    val state = model.state(day)
    val guessed = rule.name !in state.confirmed
    val mine = photos.filter {
        state.folders[it.id] == rule.name || (guessed && it.id !in state.folders && state.guesses[it.id] == rule.name)
    }
    val others = photos.filter { it.id !in state.folders && it !in mine }
    var chosen by remember(index) { mutableStateOf(mine.map { it.id }.toSet()) }
    var name by remember(index) { mutableStateOf(state.names[rule.name].orEmpty()) }
    val asksName = photos.any { it.id in chosen && needsName(rule.template(state.isEdited(it))) }

    Page(rule.name, "One folder at a time · ${index + 1} of ${rules.size}") {
        Note("Tap to add or remove. Hold to change Edited.")
        LazyVerticalGrid(
            GridCells.Fixed(3),
            Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            for ((heading, group) in listOf("These go here" to mine, "Other photos" to others)) {
                item(span = { GridItemSpan(maxLineSpan) }) { Text("$heading · ${group.size}") }
                items(group, key = { it.id }) { photo ->
                    val edited = state.isEdited(photo)
                    Tile(
                        model,
                        photo.id,
                        Modifier.fillMaxWidth().aspectRatio(1f),
                        chosen = photo.id in chosen,
                        top = if (edited) "Edited" else null,
                        bottom = if (photo.id in chosen) "✓" else null,
                        onLongClick = { model.update(day) { it.copy(edited = it.edited + (photo.id to !edited)) } },
                    ) { chosen = if (photo.id in chosen) chosen - photo.id else chosen + photo.id }
                }
            }
        }
        if (asksName) {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("Name for the folder") })
        }
        Action("Correct, next", enabled = !asksName || name.isNotBlank()) {
            model.update(day) { now ->
                val without = now.folders.filterValues { it != rule.name }
                now.copy(
                    folders = without + chosen.associateWith { rule.name },
                    confirmed = now.confirmed + rule.name,
                    names = now.names + (rule.name to name),
                )
            }
            if (index + 1 < rules.size) index++ else model.screen = Screen.Day(day)
        }
    }
}
