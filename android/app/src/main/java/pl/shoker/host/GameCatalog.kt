package pl.shoker.host

/**
 * Katalog gier, które telefon może hostować.
 *
 * Każda gra to strona serwowana przez lokalny serwer Node (`path`), którą
 * aplikacja otwiera w WebView, a goście w przeglądarce. Nowa gra to:
 * 1) nowa pozycja tutaj z `available = true`,
 * 2) jej strona i logika po stronie serwera pod tą ścieżką.
 * Natywny kod (start serwera, udostępnianie, QR, ekran gry) jest wspólny.
 */
data class GameEntry(
    val id: String,
    val title: String,
    val tagline: String,
    val players: String,
    val available: Boolean,
    val path: String = "/",
    val glyph: String,
)

object GameCatalog {
    val poker = GameEntry(
        id = "poker",
        title = "Poker na shoty",
        tagline = "Karty fizyczne lub wirtualne, stawki w kieliszkach i ruletka po pasie.",
        players = "2–8 graczy",
        available = true,
        path = "/",
        glyph = "♠",
    )

    val games: List<GameEntry> = listOf(
        poker,
        GameEntry(
            id = "dice",
            title = "Kości",
            tagline = "Szybkie rundy przy stole.",
            players = "2–8 graczy",
            available = false,
            glyph = "⚃",
        ),
        GameEntry(
            id = "who-drinks",
            title = "Kto pije?",
            tagline = "Głosowanie na telefonach.",
            players = "3–12 graczy",
            available = false,
            glyph = "?",
        ),
        GameEntry(
            id = "more",
            title = "Kolejna gra",
            tagline = "Już w drodze.",
            players = "",
            available = false,
            glyph = "+",
        ),
    )

    fun find(id: String?): GameEntry = games.firstOrNull { it.id == id && it.available } ?: poker
}
