package pl.shoker.host

/**
 * Katalog gier, które telefon może hostować (menu gier w aplikacji).
 *
 * Wybór gry zakłada na lokalnym serwerze pokój tej gry (POST /api/rooms
 * z `id` gry), a aplikacja i goście wchodzą pod /r/<kod pokoju>.
 * Nowa gra to:
 * 1) wpis w katalogu GAMES w server/rooms.js (fabryka gry),
 * 2) wpis tutaj z tym samym `id` i `available = true`.
 * Start serwera, udostępnianie, QR i ekran gry są wspólne.
 */
data class GameEntry(
    val id: String,
    val title: String,
    val tagline: String,
    val players: String,
    val available: Boolean,
    val glyph: String,
)

object GameCatalog {
    val poker = GameEntry(
        id = "poker",
        title = "Poker na shoty",
        tagline = "Karty fizyczne lub wirtualne, stawki w kieliszkach i ruletka po pasie.",
        players = "2–8 graczy",
        available = true,
        glyph = "♠",
    )

    val minefield = GameEntry(
        id = "minefield",
        title = "Pole minowe",
        tagline = "Ogórki, Kieliszki i blef. Trafisz Kieliszek, to pijesz.",
        players = "3–8 graczy",
        available = true,
        glyph = "!",
    )

    val games: List<GameEntry> = listOf(
        poker,
        minefield,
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
