package loupe.app

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The app is always dark: light icons on both system bars, whatever the phone's theme.
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(bars, bars)
        setContent { LoupeTheme { App() } }
    }
}

private val PERMISSIONS = arrayOf(
    Manifest.permission.READ_MEDIA_IMAGES,
    Manifest.permission.ACCESS_MEDIA_LOCATION,
)

@androidx.compose.runtime.Composable
private fun App(model: AppModel = viewModel()) {
    val context = LocalContext.current
    var allowed by remember {
        mutableStateOf(
            PERMISSIONS.all { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED },
        )
    }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        allowed = it.values.all { granted -> granted }
    }
    // Keep the screen on during a Send or a Move.
    LocalView.current.keepScreenOn = model.busy != null

    if (!allowed) {
        Page("Loupe", "It needs all your photos, with their location.") {
            Action("Allow photo access") { ask.launch(PERMISSIONS) }
        }
        return
    }
    LaunchedEffect(Unit) { model.load() }

    val screen = model.screen
    BackHandler(enabled = screen != Screen.Days) {
        model.screen = when (screen) {
            is Screen.Sets -> Screen.Day(screen.day)
            is Screen.ShortList -> Screen.Day(screen.day)
            is Screen.Folders -> Screen.Day(screen.day)
            else -> Screen.Days
        }
    }
    when (screen) {
        Screen.Days -> DaysScreen(model)
        Screen.Settings -> SettingsScreen(model)
        is Screen.Day -> DayScreen(model, screen.day)
        is Screen.Sets -> SetsScreen(model, screen.day)
        is Screen.ShortList -> ShortListScreen(model, screen.day)
        is Screen.Folders -> FoldersScreen(model, screen.day)
    }

    if (model.settings.offersStarterRules) {
        AlertDialog(
            onDismissRequest = {},
            title = { Text("Add starter folder rules?") },
            text = { Text("${STARTER_RULES.joinToString { it.name }}. You can change them in Settings.") },
            confirmButton = { TextButton({ model.answerStarterRules(true) }) { Text("Add") } },
            dismissButton = { TextButton({ model.answerStarterRules(false) }) { Text("No") } },
        )
    }
}
