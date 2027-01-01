package loupe.app

import android.graphics.Bitmap
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private val Accent = Color(0xFFFFB454)
private val OnAccent = Color(0xFF17120A)
private val Ground = Color(0xFF101112)
private val Card = Color(0xFF1B1D1F)
private val Line = Color(0xFF33363A)
private val Ink = Color(0xFFF2EFE9)
val Muted = Color(0xFFA6A8AB)

@Composable
fun LoupeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Accent,
            onPrimary = OnAccent,
            background = Ground,
            onBackground = Ink,
            surface = Ground,
            onSurface = Ink,
            surfaceVariant = Card,
            onSurfaceVariant = Muted,
            outline = Line,
        ),
    ) { Surface(Modifier.fillMaxSize(), content = content) }
}

/** A screen: its title, one line under it and its content. */
@Composable
fun Page(title: String, subtitle: String, working: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxSize().safeDrawingPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column {
            Text(title, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Note(subtitle)
        }
        if (working) LinearProgressIndicator(Modifier.fillMaxWidth())
        content()
    }
}

@Composable
fun Note(text: String) = Text(text, color = Muted, fontSize = 13.sp)

@Composable
fun Spinner(modifier: Modifier = Modifier) = CircularProgressIndicator(modifier.size(16.dp), strokeWidth = 2.dp)

@Composable
fun Panel(content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Card).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}

@Composable
fun Action(
    text: String,
    modifier: Modifier = Modifier.fillMaxWidth(),
    enabled: Boolean = true,
    plain: Boolean = false,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(12.dp)
    val sized = modifier.heightIn(min = 48.dp)
    if (plain) {
        OutlinedButton(onClick, sized, enabled, shape) { Text(text) }
    } else {
        Button(onClick, sized, enabled, shape) { Text(text, fontWeight = FontWeight.SemiBold) }
    }
}

/** One picture of the phone, with labels and an outline when chosen. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Tile(
    model: AppModel,
    id: Long,
    modifier: Modifier,
    chosen: Boolean = false,
    top: String? = null,
    bottom: String? = null,
    onLongClick: (() -> Unit)? = null,
    onClick: () -> Unit,
) {
    // null while the picture loads; a failed load stays empty.
    val picture by produceState<Result<Bitmap>?>(null, id) {
        value = withContext(Dispatchers.IO) { runCatching { model.gallery.thumbnail(id, 600) } }
    }
    val outline = if (chosen) Modifier.border(3.dp, Accent) else Modifier
    Box(modifier.background(Card).combinedClickable(onLongClick = onLongClick, onClick = onClick)) {
        if (picture == null) Spinner(Modifier.align(Alignment.Center))
        picture?.getOrNull()?.let {
            Image(it.asImageBitmap(), "Photo", Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
        }
        Box(Modifier.fillMaxSize().then(outline))
        top?.let { Label(it, Accent, OnAccent, Modifier.align(Alignment.TopStart)) }
        bottom?.let { Label(it, Ground, Ink, Modifier.align(Alignment.BottomStart)) }
    }
}

@Composable
private fun Label(text: String, ground: Color, ink: Color, modifier: Modifier) {
    Text(
        text,
        modifier.padding(8.dp).clip(RoundedCornerShape(6.dp)).background(ground).padding(7.dp, 2.dp),
        color = ink,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
    )
}
