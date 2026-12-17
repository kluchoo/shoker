package pl.shoker.host.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import pl.shoker.host.GameCatalog
import pl.shoker.host.GameEntry
import pl.shoker.host.HostRuntime
import pl.shoker.host.HostUiState
import pl.shoker.host.ui.theme.ShokerColors
import pl.shoker.host.ui.theme.SpaceGrotesk

/** Ekran startowy: menu gier. Poker jest pierwszą grą, kolejne czekają w katalogu. */
@Composable
fun HomeScreen(
    state: HostUiState,
    onPlay: (GameEntry) -> Unit,
    onInstructions: () -> Unit,
    onResumeTable: () -> Unit,
    onHotspot: () -> Unit,
) {
    val running = state.serverState == HostRuntime.State.Running
    val featured = GameCatalog.games.first { it.available }
    val soon = GameCatalog.games.filter { !it.available }

    ScreenBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().enter(0),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    "Shoker",
                    style = MaterialTheme.typography.titleLarge,
                    color = ShokerColors.text,
                )
                if (running) {
                    StatusPill(text = "Stół aktywny", active = true)
                }
            }

            Spacer(Modifier.height(28.dp))
            Text(
                "MENU GIER",
                style = MaterialTheme.typography.labelMedium,
                color = ShokerColors.accent,
                modifier = Modifier.enter(1),
            )
            Text(
                "W co dziś gramy?",
                style = MaterialTheme.typography.displayLarge,
                color = ShokerColors.text,
                modifier = Modifier.padding(top = 6.dp).enter(1),
            )

            Spacer(Modifier.height(22.dp))
            FeaturedGameCard(
                game = featured,
                running = running,
                players = state.playerCount,
                onPlay = { if (running) onResumeTable() else onPlay(featured) },
                modifier = Modifier.enter(2),
            )

            if (state.hotspotHintVisible && !running) {
                Spacer(Modifier.height(12.dp))
                HotspotHint(onHotspot = onHotspot, modifier = Modifier.enter(3))
            }

            if (state.error != null) {
                Text(
                    state.error,
                    color = ShokerColors.dangerSoft,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(top = 12.dp),
                )
            }
            if (state.message != null) {
                Text(
                    state.message,
                    color = ShokerColors.accent,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(top = 12.dp),
                )
            }

            Spacer(Modifier.height(26.dp))
            Row(
                modifier = Modifier.fillMaxWidth().enter(4),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("WKRÓTCE", style = MaterialTheme.typography.labelMedium, color = ShokerColors.muted)
                Text("1 gra dostępna", style = MaterialTheme.typography.bodyMedium, color = ShokerColors.muted)
            }
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth().enter(5),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                soon.forEach { game ->
                    SoonTile(game = game, modifier = Modifier.weight(1f))
                }
            }

            Spacer(Modifier.height(20.dp))
            TextButton(
                onClick = onInstructions,
                modifier = Modifier.align(Alignment.CenterHorizontally).enter(6),
            ) {
                Text("Jak to działa", color = ShokerColors.accent, style = MaterialTheme.typography.titleMedium)
            }
            Text(
                "Gra dla dorosłych. Pijcie odpowiedzialnie.",
                style = MaterialTheme.typography.bodyMedium,
                color = ShokerColors.muted,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 8.dp).enter(6),
            )
        }
    }
}

@Composable
private fun FeaturedGameCard(
    game: GameEntry,
    running: Boolean,
    players: Int,
    onPlay: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(26.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    listOf(ShokerColors.feltLight, ShokerColors.felt, ShokerColors.feltDeep),
                ),
            )
            .border(1.dp, Color.White.copy(alpha = 0.07f), shape)
            .clickable(onClick = onPlay),
    ) {
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 18.dp, end = 18.dp),
        ) {
            MiniCard(rank = "K", suit = "♥", red = true, modifier = Modifier.offset(x = (-30).dp, y = 6.dp).rotate(-10f))
            MiniCard(rank = "A", suit = "♠", red = false, modifier = Modifier.rotate(8f))
        }
        Column(modifier = Modifier.padding(20.dp)) {
            Chip(
                text = if (running) {
                    if (players > 0) "Stół otwarty · $players przy stole" else "Stół czeka na graczy"
                } else {
                    "Dostępna"
                },
                live = running,
            )
            Spacer(Modifier.height(54.dp))
            Text(
                game.title,
                style = MaterialTheme.typography.headlineMedium,
                color = ShokerColors.text,
            )
            Text(
                game.tagline,
                style = MaterialTheme.typography.bodyMedium,
                color = ShokerColors.text.copy(alpha = 0.75f),
                modifier = Modifier.padding(top = 6.dp).width(260.dp),
            )
            Text(
                game.players,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = ShokerColors.accent,
                modifier = Modifier.padding(top = 8.dp),
            )
            Spacer(Modifier.height(18.dp))
            BrassButton(
                text = if (running) "Wróć do stołu" else "Graj",
                onClick = onPlay,
            )
        }
    }
}

@Composable
private fun MiniCard(rank: String, suit: String, red: Boolean, modifier: Modifier = Modifier) {
    val ink = if (red) ShokerColors.cardRed else ShokerColors.cardBlack
    Box(
        modifier = modifier
            .size(width = 52.dp, height = 72.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(ShokerColors.paper),
    ) {
        Column(modifier = Modifier.padding(start = 6.dp, top = 4.dp)) {
            Text(rank, color = ink, fontFamily = SpaceGrotesk, fontWeight = FontWeight.Bold, fontSize = 15.sp, lineHeight = 15.sp)
            Text(suit, color = ink, fontSize = 11.sp, lineHeight = 11.sp)
        }
        Text(
            suit,
            color = ink,
            fontSize = 28.sp,
            modifier = Modifier.align(Alignment.Center).offset(y = 6.dp),
        )
    }
}

@Composable
private fun Chip(text: String, live: Boolean) {
    val shape = RoundedCornerShape(999.dp)
    Row(
        modifier = Modifier
            .clip(shape)
            .background(Color.Black.copy(alpha = 0.25f))
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(if (live) ShokerColors.safe else ShokerColors.accent),
        )
        Spacer(Modifier.width(6.dp))
        Text(text, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp), color = ShokerColors.text)
    }
}

@Composable
private fun SoonTile(game: GameEntry, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(ShokerColors.surface)
            .border(1.dp, ShokerColors.line, shape)
            .padding(12.dp)
            .graphicsLayer { alpha = 0.8f },
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(ShokerColors.surface2),
            contentAlignment = Alignment.Center,
        ) {
            Text(game.glyph, color = ShokerColors.muted, fontSize = 17.sp, fontFamily = SpaceGrotesk)
        }
        Text(
            game.title,
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.sp),
            color = ShokerColors.text,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 10.dp),
        )
        Text(
            "Wkrótce",
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = ShokerColors.muted,
        )
    }
}

@Composable
private fun HotspotHint(onHotspot: () -> Unit, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(18.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(ShokerColors.accentSoft)
            .border(1.dp, ShokerColors.accent.copy(alpha = 0.25f), shape)
            .clickable(onClick = onHotspot)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text("Włącz hotspot", style = MaterialTheme.typography.titleMedium, color = ShokerColors.text)
            Text(
                "Goście łączą się z Twoją siecią, zanim zeskanują QR.",
                style = MaterialTheme.typography.bodyMedium,
            )
        }
        Spacer(Modifier.width(10.dp))
        Text("Ustawienia", style = MaterialTheme.typography.titleMedium, color = ShokerColors.accent)
    }
}

/** Łagodne wejście elementów ekranu, kolejno według `index`. */
@Composable
private fun Modifier.enter(index: Int): Modifier {
    val progress = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        progress.animateTo(
            1f,
            tween(durationMillis = 520, delayMillis = index * 70, easing = FastOutSlowInEasing),
        )
    }
    return this.graphicsLayer {
        alpha = progress.value
        translationY = (1f - progress.value) * 18.dp.toPx()
    }
}
