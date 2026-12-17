package pl.shoker.host.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import pl.shoker.host.ui.theme.ShokerColors

@Composable
fun InstructionsScreen(onBack: () -> Unit) {
    ScreenBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 20.dp),
        ) {
            TextButton(onClick = onBack) {
                Text("← Wróć", color = ShokerColors.accent)
            }
            Text(
                "Jak grać",
                style = MaterialTheme.typography.headlineMedium,
                color = ShokerColors.text,
            )
            Text(
                "Telefon jest stołem: prowadzi kolejkę, stawki w kieliszkach i ruletkę. Karty mogą być fizyczne albo wirtualne, rozdawane przez telefon.",
                style = MaterialTheme.typography.bodyLarge,
                color = ShokerColors.muted,
                modifier = Modifier.padding(top = 8.dp, bottom = 20.dp),
            )

            InstructionBlock(
                title = "Przygotowanie",
                lines = listOf(
                    "Włącz hotspot na tym telefonie.",
                    "Wyłącz izolację klientów AP, jeśli producent ma taką opcję.",
                    "Utwórz stół w aplikacji i pokaż QR albo wyślij link.",
                ),
            )
            VerticalSpace(14)
            InstructionBlock(
                title = "Dołączenie",
                lines = listOf(
                    "Goście łączą się z Twoim hotspotem.",
                    "W przeglądarce wpisują http://shoker.local albo skanują QR.",
                    "Jak domena nie działa na ich telefonie, używają adresu IP pod spodem.",
                    "Ty grasz i ustawiasz stół w aplikacji, goście nie muszą nic instalować.",
                ),
            )
            VerticalSpace(14)
            InstructionBlock(
                title = "Rozdanie",
                lines = listOf(
                    "Ustaw wejście, all-in, komory i Soplicę.",
                    "Wybierz karty fizyczne albo wirtualne. Gdy są co najmniej 2 osoby, rozdaj.",
                    "Po okrążeniu odkrywasz karty. Przy kartach fizycznych wskazujesz zwycięzcę, wirtualne ocenia telefon.",
                    "Kto spasuje, od razu kręci ruletkę. Przegrani ze stawką kręcą ją na koniec.",
                ),
            )
            VerticalSpace(24)
            Text(
                "Pijcie odpowiedzialnie. Gra dla osób pełnoletnich.",
                style = MaterialTheme.typography.bodyMedium,
                color = ShokerColors.muted,
            )
        }
    }
}

@Composable
private fun InstructionBlock(title: String, lines: List<String>) {
    FeltPanel {
        Text(title, style = MaterialTheme.typography.titleMedium, color = ShokerColors.accent)
        lines.forEachIndexed { index, line ->
            Text(
                "${index + 1}. $line",
                style = MaterialTheme.typography.bodyLarge,
                color = ShokerColors.text,
                modifier = Modifier.padding(top = 10.dp),
            )
        }
    }
}
