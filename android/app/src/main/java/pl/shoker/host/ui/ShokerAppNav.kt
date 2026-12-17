package pl.shoker.host.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import pl.shoker.host.AppScreen
import pl.shoker.host.GameEntry
import pl.shoker.host.HostUiState

@Composable
fun ShokerAppNav(
    state: HostUiState,
    clientId: String,
    onPlay: (GameEntry) -> Unit,
    onRetry: () -> Unit,
    onInstructions: () -> Unit,
    onResumeTable: () -> Unit,
    onBackHome: () -> Unit,
    onCancelBoot: () -> Unit,
    onEnd: () -> Unit,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onShareUrl: (String) -> Unit,
    onToggleQr: () -> Unit,
    onHotspot: () -> Unit,
    onRefreshNetwork: () -> Unit,
    onOpenPanel: () -> Unit,
    onClosePanel: () -> Unit,
) {
    AnimatedContent(
        targetState = state.screen,
        transitionSpec = {
            (fadeIn(tween(260)) + scaleIn(tween(260), initialScale = 0.98f)) togetherWith fadeOut(tween(180))
        },
        label = "screen",
    ) { screen ->
        when (screen) {
            AppScreen.Home -> HomeScreen(
                state = state,
                onPlay = onPlay,
                onInstructions = onInstructions,
                onResumeTable = onResumeTable,
                onHotspot = onHotspot,
            )
            AppScreen.Instructions -> InstructionsScreen(onBack = onBackHome)
            AppScreen.Booting -> BootingScreen(
                state = state,
                onCancel = onCancelBoot,
                onRetry = onRetry,
            )
            AppScreen.Table -> GameScreen(
                state = state,
                clientId = clientId,
                onShareUrl = onShareUrl,
                onOpenPanel = onOpenPanel,
                onClosePanel = onClosePanel,
                onBackHome = onBackHome,
                onEnd = onEnd,
                onCopy = onCopy,
                onShare = onShare,
                onToggleQr = onToggleQr,
                onHotspot = onHotspot,
                onRefreshNetwork = onRefreshNetwork,
            )
        }
    }
}
