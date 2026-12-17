package pl.shoker.host

import android.app.Application
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.Build
import android.provider.Settings
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.net.toUri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class AppScreen { Home, Instructions, Booting, Table }

data class HostUiState(
    val screen: AppScreen = AppScreen.Home,
    val serverState: HostRuntime.State = HostRuntime.State.Stopped,
    val statusText: String = "Zatrzymany",
    val joinUrl: String? = null,
    val preferredUrl: String? = null,
    val fallbackUrl: String? = null,
    val qrUsesFallback: Boolean = false,
    val mdnsNote: String? = null,
    val portNote: String? = null,
    val hostIp: String? = null,
    val port: Int = 80,
    val playerCount: Int = 0,
    val connectedCount: Int = 0,
    val phase: String? = null,
    val qr: Bitmap? = null,
    val hotspotHintVisible: Boolean = true,
    val error: String? = null,
    val message: String? = null,
    val game: GameState = GameState(),
    val socketReady: Boolean = false,
    val bootStartedAtMs: Long = 0L,
    val bootElapsedMs: Long = 0L,
    // Gra wybrana w menu gier (GameCatalog). Na razie serwer hostuje tylko pokera.
    val activeGameId: String = GameCatalog.poker.id,
    // Natywny arkusz stołu nad grą: udostępnianie, powrót do menu, koniec stołu.
    val panelOpen: Boolean = false,
    // Kod pokoju tego telefonu na lokalnym serwerze. Link i QR prowadzą do /r/<kod>.
    val roomId: String? = null,
)

class HostViewModel(app: Application) : AndroidViewModel(app) {
    private val _ui = MutableStateFlow(HostUiState())
    val ui: StateFlow<HostUiState> = _ui.asStateFlow()

    private val _shareRequests = MutableSharedFlow<String>(extraBufferCapacity = 1)
    val shareRequests: SharedFlow<String> = _shareRequests.asSharedFlow()

    private var pollJob: Job? = null
    private var socketConnectedForSession = false
    private var socketUrl: String? = null
    private var qrPreferFallback = false
    private var roomRequest: Job? = null
    private var lastQrUrl: String? = null
    // Ile świeżych odpytań z rzędu nie widziało naszego pokoju na serwerze.
    private var roomMissingPolls = 0
    private val gameSocket = GameSocket(
        context = app,
        onState = { game ->
            _ui.update {
                it.copy(
                    game = game,
                    socketReady = true,
                    playerCount = game.players.size,
                    connectedCount = game.players.count { p -> p.connected },
                    phase = game.phase,
                )
            }
        },
        onToast = { message ->
            _ui.update { it.copy(message = message) }
        },
    )

    /**
     * Ten sam identyfikator dostaje gra w WebView (most `ShokerApp.clientId()`),
     * więc telefon jest hostem stołu i może też usiąść jako gracz.
     * Natywny socket nie łączy się już z serwerem: serwer trzyma jedno
     * połączenie na identyfikator, a stołem steruje teraz gra w WebView.
     */
    val clientId: String get() = gameSocket.clientId

    init {
        _ui.update { it.copy(roomId = HostRuntime.roomId) }
        refreshNetwork()
        startPolling()
        if (HostRuntime.state == HostRuntime.State.Running) {
            _ui.update { it.copy(screen = AppScreen.Table) }
        }
    }

    /**
     * Zakłada pokój wybranej gry, gdy serwer już działa, a pokoju jeszcze nie ma (albo zniknął).
     * `status` musi pochodzić ze świeżego odpytania serwera. Stara lista pokoi
     * nie zna dopiero co założonego pokoju i kazałaby zakładać go w kółko.
     */
    private fun ensureRoom(status: ServerStatus) {
        if (HostRuntime.state != HostRuntime.State.Running || !status.reachable || !status.running) return
        if (roomRequest?.isActive == true) return
        val current = HostRuntime.roomId
        val known = status.roomIds
        if (current != null) {
            if (known == null || current in known) {
                roomMissingPolls = 0
                return
            }
            // Odpytanie mogło ruszyć tuż przed założeniem pokoju, więc jedno
            // „nie ma” to za mało, żeby zmieniać kod pokoju.
            roomMissingPolls += 1
            if (roomMissingPolls < ROOM_MISSING_LIMIT) return
        }
        roomMissingPolls = 0
        val port = status.port.takeIf { it > 0 } ?: _ui.value.port
        val game = _ui.value.activeGameId
        roomRequest = viewModelScope.launch {
            val id = withContext(Dispatchers.IO) {
                StatusPoller.createRoom(port, game, clientId, deviceName())
            } ?: return@launch
            HostRuntime.roomId = id
            _ui.update { it.copy(roomId = id) }
            rebuildLinks()
        }
    }

    private fun deviceName(): String {
        val resolver = getApplication<Application>().contentResolver
        val named = runCatching { Settings.Global.getString(resolver, "device_name") }.getOrNull()
        return (named?.takeIf { it.isNotBlank() } ?: Build.MODEL ?: "Telefon").take(32)
    }

    fun openPanel() {
        _ui.update { it.copy(panelOpen = true) }
    }

    fun closePanel() {
        _ui.update { it.copy(panelOpen = false) }
    }

    fun goHome() {
        _ui.update { it.copy(screen = AppScreen.Home, error = null, panelOpen = false) }
    }

    fun openInstructions() {
        _ui.update { it.copy(screen = AppScreen.Instructions, error = null) }
    }

    fun openTableScreen() {
        if (HostRuntime.state == HostRuntime.State.Running || HostRuntime.state == HostRuntime.State.Starting) {
            _ui.update { it.copy(screen = AppScreen.Table, error = null, message = null) }
        }
    }

    fun refreshNetwork() {
        val best = NetworkAddressFinder.findBestIpv4()
        _ui.update {
            it.copy(
                hostIp = best?.ip,
                hotspotHintVisible = !HotspotHelper.looksLikeHotspotActive(),
            )
        }
        rebuildLinks()
    }

    fun toggleQr() {
        val state = _ui.value
        if (state.preferredUrl == null || state.fallbackUrl == null) return
        qrPreferFallback = !state.qrUsesFallback
        rebuildLinks()
    }

    fun createTable(gameId: String = _ui.value.activeGameId) {
        val target = GameCatalog.find(gameId).id
        if (HostRuntime.state == HostRuntime.State.Running) {
            switchGame(target)
            return
        }
        _ui.update { it.copy(activeGameId = target) }
        refreshNetwork()
        if (_ui.value.hostIp == null) {
            _ui.update {
                it.copy(
                    error = "Brak adresu IPv4. Włącz hotspot, wróć tutaj i spróbuj ponownie.",
                    hotspotHintVisible = true,
                    screen = AppScreen.Home,
                )
            }
            return
        }
        socketConnectedForSession = false
        HostRuntime.errorMessage = null
        HostRuntime.roomId = null
        roomRequest?.cancel()
        HostRuntime.state = HostRuntime.State.Starting
        val startedAt = System.currentTimeMillis()
        _ui.update {
            it.copy(
                screen = AppScreen.Booting,
                panelOpen = false,
                roomId = null,
                serverState = HostRuntime.State.Starting,
                statusText = "Uruchamianie",
                error = null,
                message = null,
                game = GameState(),
                socketReady = false,
                bootStartedAtMs = startedAt,
                bootElapsedMs = 0L,
            )
        }
        ShokerHostService.start(getApplication())
    }

    /**
     * Serwer już działa: zakłada pokój innej gry bez restartu serwera.
     * Stary pokój znika sam, gdy opustoszeje.
     */
    private fun switchGame(gameId: String) {
        if (gameId == _ui.value.activeGameId && HostRuntime.roomId != null) {
            openTableScreen()
            return
        }
        roomRequest?.cancel()
        HostRuntime.roomId = null
        _ui.update {
            it.copy(
                activeGameId = gameId,
                roomId = null,
                panelOpen = false,
                screen = AppScreen.Table,
                error = null,
                message = null,
            )
        }
        rebuildLinks()
        roomMissingPolls = 0
        ensureRoom(HostRuntime.lastStatus)
    }

    fun cancelBoot() {
        gameSocket.disconnect()
        socketConnectedForSession = false
        socketUrl = null
        ShokerHostService.stop(getApplication())
        HostRuntime.errorMessage = null
        HostRuntime.state = HostRuntime.State.Stopped
        _ui.update {
            it.copy(
                screen = AppScreen.Home,
                serverState = HostRuntime.State.Stopped,
                statusText = "Zatrzymany",
                error = null,
                message = null,
                socketReady = false,
                bootStartedAtMs = 0L,
                bootElapsedMs = 0L,
            )
        }
    }

    fun endTable() {
        gameSocket.disconnect()
        socketConnectedForSession = false
        socketUrl = null
        // Mark stopped before the service finishes, or the next poll
        // still sees Running and the home button offers to resume the table.
        HostRuntime.state = HostRuntime.State.Stopped
        HostRuntime.lastStatus = ServerStatus(running = false)
        HostRuntime.errorMessage = null
        HostRuntime.roomId = null
        roomRequest?.cancel()
        ShokerHostService.stop(getApplication())
        _ui.update {
            it.copy(
                screen = AppScreen.Home,
                panelOpen = false,
                roomId = null,
                serverState = HostRuntime.State.Stopped,
                statusText = "Zatrzymany",
                playerCount = 0,
                connectedCount = 0,
                phase = null,
                socketReady = false,
                game = GameState(),
                message = "Stół zakończony",
                bootStartedAtMs = 0L,
                bootElapsedMs = 0L,
                error = null,
            )
        }
    }

    fun openHotspotSettings() {
        HotspotHelper.openHotspotSettings(getApplication())
    }

    fun copyLink(): Boolean {
        val url = _ui.value.joinUrl ?: return false
        val clipboard = getApplication<Application>().getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("Shoker", url))
        _ui.update { it.copy(message = "Skopiowano adres stołu") }
        return true
    }

    fun shareLink() {
        val url = _ui.value.joinUrl ?: return
        _shareRequests.tryEmit(url)
    }

    /** Udostępnianie wywołane z gry (przycisk „Wyślij” w lobby). */
    fun shareUrl(url: String) {
        _shareRequests.tryEmit(url)
    }

    fun openLocalGame() {
        val tabs = CustomTabsIntent.Builder().build()
        tabs.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val port = _ui.value.port.takeIf { it > 0 } ?: 80
        tabs.launchUrl(getApplication(), "http://127.0.0.1:$port".toUri())
    }

    fun clearMessage() {
        _ui.update { it.copy(message = null) }
    }

    fun startHand() = gameSocket.start()
    fun reveal() = gameSocket.reveal()
    fun nextHand() = gameSocket.next()
    fun skipTurn() = gameSocket.skip()
    fun kick(playerId: String) = gameSocket.kick(playerId)
    fun pickWinner(playerId: String) = gameSocket.winner(playerId)
    fun reorder(playerId: String, direction: Int) = gameSocket.reorder(playerId, direction)

    fun bumpSetting(field: String, delta: Double) {
        val current = _ui.value.game.settings
        if (!_ui.value.game.host.settings) return
        val next = when (field) {
            "entry" -> {
                val clampedEntry = (((current.entry + delta) * 2).toInt() / 2.0).coerceIn(0.5, 20.0)
                // All-in ≥ 3× wejście (rozdanie + flop + turn).
                val minAllIn = kotlin.math.round(clampedEntry * 3 * 2) / 2.0
                current.copy(
                    entry = clampedEntry,
                    allIn = maxOf(current.allIn, minAllIn).coerceIn(minAllIn, 60.0),
                )
            }
            "allIn" -> {
                val minAllIn = kotlin.math.round(current.entry * 3 * 2) / 2.0
                val allIn = ((current.allIn + delta) * 2).toInt() / 2.0
                current.copy(allIn = allIn.coerceIn(minAllIn, 60.0))
            }
            "chambers" -> current.copy(chambers = (current.chambers + delta.toInt()).coerceIn(2, 12))
            "soplica" -> current.copy(soplica = (current.soplica + delta.toInt()).coerceIn(0, 100))
            // delta > 0 → karty wirtualne, delta < 0 → fizyczne. Serwer pozwala zmienić tryb tylko w lobby.
            "cardMode" -> {
                if (!_ui.value.game.host.cardMode) return
                current.copy(cardMode = if (delta > 0) "virtual" else "physical")
            }
            else -> return
        }
        if (next == current) return
        gameSocket.updateSettings(next)
    }

    fun setSoplica(value: Int) {
        if (!_ui.value.game.host.settings) return
        val current = _ui.value.game.settings
        gameSocket.updateSettings(current.copy(soplica = value.coerceIn(0, 100)))
    }

    private fun startPolling() {
        pollJob?.cancel()
        pollJob = viewModelScope.launch {
            while (isActive) {
                syncFromRuntime()
                delay(800)
            }
        }
    }

    private suspend fun syncFromRuntime() {
        val runtimeState = HostRuntime.state
        val polled = if (runtimeState == HostRuntime.State.Running || runtimeState == HostRuntime.State.Starting) {
            // Sieć poza głównym wątkiem: na nim Android odrzuca każde połączenie
            // (NetworkOnMainThreadException), więc status nigdy by się nie odświeżał.
            withContext(Dispatchers.IO) { StatusPoller.fetch() }
        } else {
            null
        }
        val status = when {
            polled == null -> HostRuntime.lastStatus
            polled.reachable -> {
                HostRuntime.lastStatus = polled
                if (polled.running && HostRuntime.state != HostRuntime.State.Stopped) {
                    HostRuntime.state = HostRuntime.State.Running
                }
                polled
            }
            HostRuntime.state == HostRuntime.State.Running -> HostRuntime.lastStatus
            else -> polled
        }

        val best = NetworkAddressFinder.findBestIpv4()
        val port = status.port.takeIf { it > 0 } ?: _ui.value.port
        val portNote = if (polled != null && polled.reachable) polled.portWarning else _ui.value.portNote

        val state = HostRuntime.state
        val now = System.currentTimeMillis()
        val bootStarted = _ui.value.bootStartedAtMs
        val bootElapsed = if (bootStarted > 0L) now - bootStarted else 0L
        val bootTimedOut = bootStarted > 0L && bootElapsed >= ShokerHostService.BOOT_TIMEOUT_MS

        // During boot only surface an error after the full timeout window.
        if (
            _ui.value.screen == AppScreen.Booting &&
            state == HostRuntime.State.Starting &&
            bootTimedOut &&
            HostRuntime.errorMessage == null
        ) {
            HostRuntime.state = HostRuntime.State.Error
            HostRuntime.errorMessage = "Serwer nie wystartował w ciągu 15 sekund"
        }

        // Tylko świeża odpowiedź serwera może uznać, że pokoju nie ma.
        if (polled != null && polled.reachable) ensureRoom(polled)

        val effectiveState = HostRuntime.state
        val bootError = if (
            _ui.value.screen == AppScreen.Booting &&
            (effectiveState == HostRuntime.State.Error || bootTimedOut)
        ) {
            HostRuntime.errorMessage ?: "Serwer nie wystartował w ciągu 15 sekund"
        } else {
            null
        }

        _ui.update {
            val nextScreen = when {
                it.screen == AppScreen.Booting && effectiveState == HostRuntime.State.Running -> AppScreen.Table
                it.screen == AppScreen.Booting && effectiveState == HostRuntime.State.Error -> AppScreen.Booting
                effectiveState == HostRuntime.State.Stopped &&
                    it.screen == AppScreen.Table &&
                    !socketConnectedForSession -> AppScreen.Home
                else -> it.screen
            }
            it.copy(
                serverState = effectiveState,
                statusText = when (effectiveState) {
                    HostRuntime.State.Stopped -> "Zatrzymany"
                    HostRuntime.State.Starting -> "Uruchamianie"
                    HostRuntime.State.Running -> "Aktywny"
                    HostRuntime.State.Error -> "Błąd"
                },
                playerCount = if (it.socketReady) it.playerCount else status.playerCount,
                connectedCount = if (it.socketReady) it.connectedCount else status.connectedCount,
                phase = if (it.socketReady) it.phase else status.phase,
                hostIp = best?.ip,
                hotspotHintVisible = !HotspotHelper.looksLikeHotspotActive(),
                port = port,
                portNote = portNote,
                error = bootError,
                bootElapsedMs = bootElapsed,
                screen = nextScreen,
            )
        }
        rebuildLinks()
    }

    private fun rebuildLinks() {
        val current = _ui.value
        // Link i QR prowadzą prosto do pokoju tego telefonu (/r/<kod>).
        val roomPath = current.roomId?.let { "/r/$it" }.orEmpty()
        val ipUrl = current.hostIp?.let { NetworkAddressFinder.httpUrl(it, current.port) + roomPath }
        val mdns = HostRuntime.mdns
        val domain = when (mdns.phase) {
            MdnsPhase.Ready, MdnsPhase.Conflict ->
                mdns.hostname?.let { NetworkAddressFinder.httpUrl(it, current.port) + roomPath }
            else -> null
        }
        val preferred = domain ?: ipUrl
        val fallback = if (domain != null && ipUrl != null && domain != ipUrl) ipUrl else null
        val useFallback = fallback != null && qrPreferFallback
        val active = if (useFallback) fallback else preferred
        val qr = when {
            active == null -> {
                lastQrUrl = null
                null
            }
            active == lastQrUrl -> current.qr
            else -> {
                lastQrUrl = active
                runCatching { QrBitmap.fromUrl(active) }.getOrNull()
            }
        }
        _ui.update {
            it.copy(
                preferredUrl = preferred,
                fallbackUrl = fallback,
                joinUrl = active,
                qr = qr,
                qrUsesFallback = useFallback,
                mdnsNote = mdns.message,
            )
        }
    }

    private companion object {
        const val ROOM_MISSING_LIMIT = 3
    }

    override fun onCleared() {
        gameSocket.disconnect()
        super.onCleared()
    }
}
