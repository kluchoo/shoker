# Logika gry (`server/game.js`)

## Fazy stołu (`table.phase`)

```
            start (host, ≥2 graczy)
  lobby ───────────────────────────► betting ◄──────────────┐
    ▲                                  │                    │
    │ <2 graczy                        │ wszyscy aktywni    │ applyReveal
    │ (kick / nextHand)                │ zagrali            │ (auto 4,2 s albo host)
    │                                  ▼                    │
    │                       ulica < 3 ? reveal ─────────────┘
    │                       ulica = 3 ? showdown
    │                                  │ ≥60% głosów na jednego
    │       zostaje ≤1 gracz w grze    ▼
    │      ───────────────────────► endHand ──► roulette (kolejka obrotów)
    │                                                │
    │                                                ▼
    └──────────────────────────────────────────── handEnd
                         wszyscy podłączeni "ready" albo host "next" → betting
```

| Faza | Co się dzieje | Kto działa |
| --- | --- | --- |
| `lobby` | Siadanie, ustawienia, kolejność | Host gry: ustawienia, start, kick, reorder |
| `betting` | Gracz z `turnId` decyduje: `enter` / `allin` / `fold` | Gracz na turze; host może `skip` (= fold za niego) |
| `reveal` | Klient pokazuje animację kart; po 4,2 s (`armRevealAuto`) albo na `reveal` hosta przechodzimy do następnej ulicy | Host (opcjonalnie) |
| `showdown` | Głosowanie na zwycięzcę spośród graczy w grze | Każdy siedzący |
| `roulette` | Kolejno kręcą przegrani ze stawką > 0; każdy obrót trwa `holdMs` | Nikt, timer |
| `handEnd` | Podsumowanie, ustawienia znów odblokowane | Każdy: `ready`; host: `next` |

## Ulice

`table.street`: 0 przed flopem, 1 flop (3 karty), 2 turn (4), 3 river (5). Klient przelicza to na liczbę odkrytych kart w `boardRevealed()` (`public/js/table.js`).

Na ulicy 3 wejście kosztuje `finalEntry` zamiast `entry` (`streetEntryAmount`).

## Akcje w `betting` (`act`)

| Akcja | Efekt |
| --- | --- |
| `enter` | Bez all-in na stole: `stake += wejście` dla tej ulicy. Gdy ktoś jest all-in: stawka zostaje **ustawiona** na `allIn`, a gracz też staje się all-in. |
| `allin` | Stawka = `allIn` (nie dolicza się do poprzednich wejść). Wszyscy pozostali aktywni muszą zadecydować jeszcze raz. Dozwolony jeden all-in na stół w danym momencie (`allInActive`). |
| `fold` | Gracz odpada, `riskStreet` = bieżąca ulica. Jeśli miał stawkę i ma ≥1 gorącą komorę, **jego ruletka kręci się od razu** (faza `roulette`, `roulette.trigger = "fold"`), a po obrocie gra wraca do tury. Bez stawki albo z 0 gorących komór (pas przed flopem): bez obrotu, za to `notice` `notice.foldSafe`. |

Po każdej akcji `continueAfterAction()`: jeśli został ≤1 gracz → `endHand`; jeśli wszyscy zagrali → `endStreet` (reveal albo showdown); w przeciwnym razie tura przechodzi do następnego oczekującego.

Kolejność: pierwszy decyduje gracz po rozdającym (`dealerId`), rozdający przesuwa się co rozdanie. Kolejność graczy to kolejność w tablicy `players` (host może ją zmieniać `reorder`).

## Showdown i głosowanie (karty fizyczne)

- Głosować może każdy siedzący przy stole (także ci, którzy spasowali), kandydatami są tylko gracze, którzy zostali w rozdaniu.
- Próg: `ceil(liczba_graczy × 0,6)`, minimum 1 (`VOTE_NEED`, `voteThreshold`).
- Można zmieniać głos. Gdy któryś kandydat osiągnie próg → `endHand(zwycięzca)`.

## Tryb wirtualnych kart

Włączany `settings.cardMode = "virtual"`; zmiana tylko w lobby (`cardModeLocked`). Tryb jest zapamiętywany na starcie rozdania w `table.handMode`.

- **Talia i tasowanie** (`server/poker.js`): 52 karty jako stringi `"Qh"` (ranga `23456789TJQKA`, kolor `s h d c`), Fisher-Yates na `crypto.randomInt`. Testy mogą wstrzyknąć `createGame(random, onChange, { randomInt, showdownMs })`.
- **Rozdanie** (`dealCards` w `startHand`): każdy gracz w rozdaniu dostaje 2 karty (`table.holes`), od razu losowane jest 5 kart boardu (`table.board`). Kto dosiądzie się w trakcie, dostaje karty od następnego rozdania.
- **Prywatność**: `view(clientId)` wysyła tylko karty tego klienta (`myCards`) i tylko odsłonięty board (`board`: 0/3/4/5 kart wg ulicy; w fazie `reveal` karty wjeżdżające są w `revealing`). Cudze karty trafiają do klientów dopiero w `showdownHands`.
- **Ocena układów** (`poker.evaluate`): najlepszy układ z 2 + 5 kart, od wysokiej karty do pokera królewskiego, z kickerami; strit A-2-3-4-5 liczy się do piątki. `score` porównuje się leksykograficznie (`poker.compare`).
- **Showdown** (`openVirtualShowdown`): bez głosowania. Serwer ocenia ręce graczy, którzy zostali, zapisuje `showdownHands` i po `SHOWDOWN_MS` (4 s) woła `endHand(zwycięzcy)`.
- **Remis**: kilku zwycięzców (`winnerIds`, `summary.split`), żaden z nich nie kręci ruletką.

## Ruletka (`makeStakeRoll`)

Pasujący kręci od razu po pasie (patrz `fold` wyżej). Na końcu rozdania kręci każdy przegrany, któremu została stawka > 0:

- **Zwykła stawka**: liczba gorących komór = `min(riskStreet, chambers)`, rozmieszczonych losowo. Kto spasował przed flopem (riskStreet 0), ma 0 gorących komór i nie pije. Losowane jest pole lądowania; trafienie w gorącą komorę → pije całą stawkę.
- **All-in**: wszystkie komory gorące, ale z szansą `soplica`% wynik to `soplica` (nie pije).
- Wynik `drink` dolicza stawkę do `owed` (suma od początku stołu) i `handDrank`.
- Czas obrotu (`holdMs`): 7,2 s all-in, 6,2 s przy gorących komorach, 4,6 s gdy nic nie grozi.

Obroty idą kolejką (`rouletteQueue`). Wyrzucenie gracza w trakcie usuwa jego obroty. `table.afterRoulette` mówi, co po kolejce: `"handEnd"` (koniec rozdania) albo inna wartość (powrót do `continueAfterAction`, np. po pasie).

## Koniec rozdania i następne

- `enterHandEnd()` buduje `summary` (kto ile wypił, kto wygrał).
- `setReady`: gdy wszyscy **podłączeni** gracze (min. 2) są gotowi, startuje kolejne rozdanie.
- `nextHand`: host wymusza kolejne rozdanie (albo wraca do lobby, jeśli jest <2 graczy).

## Inne reguły

- Max 8 graczy (`MAX_PLAYERS`), nick 2–16 znaków, unikalny bez względu na wielkość liter.
- Gracz, który dołączy w trakcie rozdania, siada ze statusem `waiting` i gra od następnego.
- Rozłączenie nie usuwa gracza (`connected: false`), wraca po ponownym `hello` z tym samym `clientId`.
- Wszystkie kwoty są zaokrąglane do 0,5 kieliszka.
- `log` trzyma 20 ostatnich zdarzeń tekstowych.
- Komunikaty błędów są w `ERRORS` (polskie teksty); klient tłumaczy po `code`.
