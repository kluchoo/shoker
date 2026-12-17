package pl.shoker.host.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import pl.shoker.host.GameCatalog
import pl.shoker.host.HostRuntime
import pl.shoker.host.HostUiState
import pl.shoker.host.ui.theme.ShokerColors

/**
 * Ekran gry: strona gry z lokalnego serwera w WebView, czyli ten sam wygląd
 * co u gości w przeglądarce. Telefon wchodzi z identyfikatorem hosta,
 * więc ustawia stół i może grać. Przycisk wstecz otwiera natywny arkusz stołu.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GameScreen(
    state: HostUiState,
    clientId: String,
    onShareUrl: (String) -> Unit,
    onOpenPanel: () -> Unit,
    onClosePanel: () -> Unit,
    onBackHome: () -> Unit,
    onEnd: () -> Unit,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onToggleQr: () -> Unit,
    onHotspot: () -> Unit,
    onRefreshNetwork: () -> Unit,
) {
    val game = GameCatalog.find(state.activeGameId)
    val port = state.port.takeIf { it > 0 } ?: 80
    // Gra ładuje pokój tego telefonu; dopóki serwer go nie założy, pokazujemy krótkie czekanie.
    val url = state.roomId?.let { "http://127.0.0.1:$port/r/$it?app=1" }
    val bridge = remember(clientId) { AppBridge(clientId) }
    bridge.onShare = onShareUrl
    bridge.onPanel = onOpenPanel

    BackHandler(enabled = !state.panelOpen) { onOpenPanel() }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ShokerColors.bg)
            .windowInsetsPadding(WindowInsets.safeDrawing),
    ) {
        if (url != null) {
            GameWebView(url = url, bridge = bridge, modifier = Modifier.fillMaxSize())
        } else {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                CircularProgressIndicator(color = ShokerColors.accent, strokeWidth = 3.dp)
                VerticalSpace(14)
                Text("Otwieram pokój…", style = MaterialTheme.typography.bodyLarge, color = ShokerColors.muted)
            }
        }
    }

    if (state.panelOpen) {
        var confirmEnd by remember { mutableStateOf(false) }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = onClosePanel,
            sheetState = sheetState,
            containerColor = ShokerColors.surface,
            contentColor = ShokerColors.text,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .navigationBarsPadding()
                    .padding(bottom = 16.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("STÓŁ", style = MaterialTheme.typography.labelMedium, color = ShokerColors.accent)
                        Text(game.title, style = MaterialTheme.typography.titleLarge, color = ShokerColors.text)
                        if (state.roomId != null) {
                            Text("Kod pokoju: ${state.roomId}", style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                    StatusPill(
                        text = if (state.serverState == HostRuntime.State.Running) {
                            "${state.playerCount} przy stole"
                        } else {
                            state.statusText
                        },
                        active = state.serverState == HostRuntime.State.Running,
                    )
                }
                VerticalSpace(16)
                ShareBlock(
                    preferredUrl = state.preferredUrl,
                    fallbackUrl = state.fallbackUrl,
                    joinUrl = state.joinUrl,
                    qr = state.qr,
                    qrUsesFallback = state.qrUsesFallback,
                    mdnsNote = state.mdnsNote,
                    portNote = state.portNote,
                    hotspotHint = state.hotspotHintVisible,
                    onCopy = onCopy,
                    onShare = onShare,
                    onToggleQr = onToggleQr,
                    onHotspot = onHotspot,
                    onRefresh = onRefreshNetwork,
                )
                VerticalSpace(16)
                BrassButton(text = "Wróć do gry", onClick = onClosePanel)
                VerticalSpace(8)
                GhostButton(text = "Menu gier (stół dalej działa)", onClick = onBackHome)
                VerticalSpace(8)
                TextButton(
                    onClick = { confirmEnd = true },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text("Zakończ stół", color = ShokerColors.dangerSoft, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
        if (confirmEnd) {
            AlertDialog(
                onDismissRequest = { confirmEnd = false },
                containerColor = ShokerColors.surface2,
                title = { Text("Zakończyć stół?", style = MaterialTheme.typography.titleLarge) },
                text = {
                    Text(
                        "Serwer się wyłączy, a wszyscy gracze stracą połączenie i wynik rozgrywki.",
                        style = MaterialTheme.typography.bodyLarge,
                        color = ShokerColors.muted,
                    )
                },
                confirmButton = {
                    TextButton(onClick = {
                        confirmEnd = false
                        onEnd()
                    }) { Text("Zakończ", color = ShokerColors.dangerSoft) }
                },
                dismissButton = {
                    TextButton(onClick = { confirmEnd = false }) { Text("Anuluj", color = ShokerColors.text) }
                },
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun GameWebView(url: String, bridge: AppBridge, modifier: Modifier = Modifier) {
    AndroidView(
        modifier = modifier,
        factory = { context ->
            WebView(context).apply {
                setBackgroundColor(ShokerColors.bg.toArgb())
                overScrollMode = View.OVER_SCROLL_NEVER
                isVerticalScrollBarEnabled = false
                keepScreenOn = true
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                // Zawsze świeże pliki gry: po aktualizacji aplikacji nie ma starego JS w pamięci.
                settings.cacheMode = WebSettings.LOAD_NO_CACHE
                settings.textZoom = 100
                addJavascriptInterface(bridge, "ShokerApp")
                webViewClient = GameWebClient()
                tag = url
                loadUrl(url)
            }
        },
        update = { view ->
            if (view.tag != url) {
                view.tag = url
                view.loadUrl(url)
            }
        },
        onRelease = { view ->
            view.removeJavascriptInterface("ShokerApp")
            view.destroy()
        },
    )
}

private class GameWebClient : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val host = request.url.host ?: return false
        if (host == "127.0.0.1" || host == "localhost") return false
        // Linki na zewnątrz (np. adres stołu w sieci) otwieramy w przeglądarce.
        runCatching {
            view.context.startActivity(
                Intent(Intent.ACTION_VIEW, request.url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        }
        return true
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        // Serwer mógł jeszcze nie przyjmować połączeń albo zmienić port: spróbuj ponownie.
        if (request.isForMainFrame) {
            view.postDelayed({ view.reload() }, 900)
        }
    }
}

/**
 * Most JS → aplikacja, widoczny w grze jako `window.ShokerApp`.
 * Metody wołane są z wątku WebView, więc tylko przekazują zdarzenia dalej.
 */
class AppBridge(private val id: String) {
    @Volatile var onShare: (String) -> Unit = {}
    @Volatile var onPanel: () -> Unit = {}

    @JavascriptInterface
    fun clientId(): String = id

    @JavascriptInterface
    fun share(url: String?) {
        val clean = url?.trim().orEmpty()
        if (clean.startsWith("http://") || clean.startsWith("https://")) onShare(clean)
    }

    @JavascriptInterface
    fun openPanel() {
        onPanel()
    }

    @JavascriptInterface
    fun version(): Int = 1
}
