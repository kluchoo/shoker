# Protokół: Socket.IO i HTTP

## Zdarzenia klient → serwer (Socket.IO)

Wszystkie poza `hello` wymagają wcześniejszego `hello` na tym sockecie. Obsługa w `server.js`, w `io.on("connection")`.

| Zdarzenie | Payload | Metoda gry | Kto może |
| --- | --- | --- | --- |
| `hello` | `{ clientId }` (UUID v4) | `setConnected(id, true)` | każdy |
| `join` | `{ nick }` | `join` (pierwszy siedzący zostaje hostem gry) | każdy |
| `host` | `{ sit?, nick? }` | `claimHost` | gdy host wolny albo to ten sam klient |
| `settings` | `{ entry, finalEntry, allIn, chambers, soplica, cardMode? }` | `updateSettings` | host, w `lobby`/`handEnd`; `cardMode` (`"physical"`/`"virtual"`) tylko w `lobby`, brak pola = bez zmiany |
| `reorder` | `{ playerId, direction: -1 \| 1 }` | `reorder` | host, poza `roulette` |
| `kick` | `{ playerId }` | `kick` | host |
| `start` | – | `start` | host, `lobby`, ≥2 graczy |
| `act` | `{ type: "enter" \| "allin" \| "fold" }` | `act` | gracz na turze |
| `reveal` | – | `reveal` | host, `reveal` |
| `winner` | `{ playerId }` | `castVote` (to głos, nie decyzja hosta) | siedzący, `showdown` |
| `ready` | `{ ready?: boolean }` | `setReady` | siedzący, `handEnd` |
| `next` | – | `nextHand` | host, `handEnd` |
| `skip` | – | `skip` (fold za gracza na turze) | host, `betting` |

## Zdarzenia serwer → klient

| Zdarzenie | Payload | Kiedy |
| --- | --- | --- |
| `state` | obiekt z `game.view(clientId)` (niżej) | po każdej zmianie, do każdego podłączonego |
| `toast` | `{ code, message, params }` | gdy akcja tego klienta się nie udała |

## Obiekt `state` (najważniejsze pola)

```js
{
  urls: [{ url, qr }],          // adresy dołączenia + QR (data URL)
  phase: "lobby" | "betting" | "reveal" | "showdown" | "roulette" | "handEnd",
  settings: { entry, finalEntry, allIn, chambers, soplica },
  street: 0..3, streetName, streetNameKey,
  handNumber, allInActive, handAllIn,
  prompt, promptKey, promptParams, // komunikat na środku stołu
  winnerId, summary, log: [string],
  roulette: { id, playerId, nick, kind, chambers, hot: [bool], landing, loaded,
              drinks, outcome: "safe"|"drink"|"soplica", soplicaPercent, holdMs, startedAt } | null,
  risk: { num, den, safeNum, safePct, streetPct, drinks, soplica, entry, finalEntry, allIn, nextNum },
  vote: { need, needPct, total, voters, counts, mine } | null,   // tylko w showdown
  ready: { count, total, mine } | null,                          // tylko w handEnd
  players: [{ id, nick, connected, status, inHand, acted, ready, handDrank,
              dealer, turn, winner, owed, stake, votedFor }],
  alive: [{ id, nick }],
  decision: { playerId, canAllIn, allInLive, addAmount, isFinalStreet,
              safeNum, safeDen, safePct, streetPct, soplica } | null, // tylko w betting
  host: { start, reveal, pick, next, skip, settings, cardMode, reorder }, // co host może teraz zrobić
  // Tryb kart (w trybie fizycznym tablice puste, reszta null):
  cardMode: "physical" | "virtual", handMode,  // handMode = tryb bieżącego rozdania
  myCards: ["Ah", "Kd"],                       // tylko karty tego klienta
  board: ["Qh", "Jh", "Th"],                   // tylko odsłonięte (0/3/4/5)
  revealing: ["9c"],                           // w fazie reveal: karty, które właśnie wjeżdżają
  myHand: { key: "hand.pair", name, params } | null,   // mój najlepszy układ z widocznych kart
  showdownHands: [{ playerId, nick, cards, best, hand: { key, name, params }, winner }] | null,
  winnerIds: [id],                             // kilku przy remisie; winnerId = pierwszy
  notice: { id, key: "notice.foldSafe", params: { nick }, text } | null, // jednorazowy komunikat
  // roulette.trigger: "fold" (zaraz po pasie) | "showdown" (koniec rozdania)
  you: { isHost, seated, nick }
}
```

`status` gracza: `waiting` (poza rozdaniem), `active`, `allin`, `folded`.

Ten sam kształt parsuje aplikacja Android w `GameSocket.parseState()` do klas z `GameModels.kt`. Zmieniając pola, zaktualizuj oba miejsca.

## HTTP serwera gry (`server.js`)

| Metoda i ścieżka | Opis |
| --- | --- |
| `GET /` i pliki statyczne | z `public/` (`SHOKER_PUBLIC`), bez cache |
| `GET /vendor/*` | GSAP z `node_modules/gsap/dist` (`SHOKER_VENDOR`), cache 1 dzień |
| `GET /socket.io/*` | Socket.IO |
| `GET /api/status` | `{ running, phase, playerCount, connectedCount, port, portWarning, advertisedHost, bindHost }` |
| `POST /api/shutdown` | Zatrzymuje serwer. Tylko localhost (inaczej 403). |

## Kontroler Androida (`android-entry.js`, `127.0.0.1:3010`)

Odpowiada tylko na localhost. Operacje są wykonywane po kolei.

| Metoda i ścieżka | Opis |
| --- | --- |
| `GET /status` (`/api/status`) | jak `/api/status` serwera gry |
| `POST /start` (`/api/start`) | startuje serwer gry; port 80, przy braku uprawnień 8080, do 6 prób przy `EADDRINUSE` |
| `POST /stop` (`/api/stop`, `/api/shutdown`) | zatrzymuje serwer gry, proces Node żyje dalej |
| `POST /host` (`/api/host`) | body `{ name }`: ustawia nazwę mDNS (np. `shoker.local`) w linkach i QR; 409, gdy stół nie działa |

## Linie logów, na które patrzy reszta systemu

`server.js` i `android-entry.js` wypisują znaczniki: `SHOKER_READY`, `SHOKER_STOPPED`, `SHOKER_CONTROL 3010`, `SHOKER_PORT_WARNING`, `SHOKER_PORT_DENIED`, `SHOKER_PORT_REJECTED`, `SHOKER_START_ATTEMPT_n`, `SHOKER_START_ERROR`. Przydają się przy czytaniu logów serwera (konsola na desktopie, logi Node na telefonie).
