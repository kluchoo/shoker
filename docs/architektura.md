# Architektura

## Widok z lotu ptaka

```
                    ┌────────────────────────────────────────────┐
  Telefony graczy   │  Proces Node (desktop albo nodejs-mobile)  │
  (przeglądarka)    │                                            │
 ┌──────────────┐   │  server.js                                 │
 │ public/      │◄──┼─► Express: pliki statyczne, /api/status    │
 │ index.html   │   │   Socket.IO: zdarzenia gry ──► game.js     │
 │ js/client.js │   │                     ▲          (stan stołu)│
 └──────────────┘   │                     │ broadcast "state"    │
                    │  android-entry.js (tylko Android)          │
                    │   kontroler 127.0.0.1:3010 start/stop/host │
                    └──────────────▲─────────────────────────────┘
                                   │ HTTP localhost + Socket.IO
                    ┌──────────────┴─────────────────────────────┐
                    │  Aplikacja Android pl.shoker.host (Kotlin) │
                    │  ShokerHostService → NodeBridge (JNI)      │
                    │  StatusPoller, GameSocket, mDNS, UI Compose│
                    └────────────────────────────────────────────┘
```

Jedno źródło prawdy: stan stołu żyje tylko w `createGame()` w `server/game.js`, w pamięci procesu. Nie ma bazy danych ani zapisu na dysk.

## Warstwy

### 1. Logika gry: `server/game.js`

- Fabryka `createGame(random, onChange)` zwraca obiekt z metodami akcji (`join`, `act`, `reveal`, `castVote`…) i `view(clientId)`.
- Nie wie nic o sieci. Każda akcja zwraca `{ ok: true }` albo `{ ok: false, code, message, params }`.
- Po zmianie stanu woła `onChange()`, a serwer rozsyła wtedy nowy widok do wszystkich.
- Ma własne timery: auto-odsłonięcie kart (4,2 s) i czas trwania obrotu ruletki (`holdMs`).
- `random` jest wstrzykiwany, więc logikę da się testować deterministycznie.

Szczegóły: [logika-gry.md](logika-gry.md).

### 2. Serwer: `server.js`

- `startServer(options)` tworzy Express + `http.Server` + Socket.IO, słucha na `0.0.0.0:<port>`. `stopServer()` zamyka wszystko z timeoutami (żeby restart na Androidzie nie wisiał na porcie).
- Trzyma jeden globalny `runtime` (serwer, io, gra, mapa `clientId → socket`).
- Socket jest wiązany z graczem przez `clientId` (UUID z przeglądarki). Nowe połączenie z tym samym `clientId` wyrzuca poprzednie (`replaced`), dzięki czemu odświeżenie strony nie dubluje gracza.
- Każdy klient dostaje **własny** widok (`game.view(clientId)`), bo zawiera pola typu `you`, `ready.mine`, `vote.mine`.
- Błędy akcji wracają do jednego klienta jako zdarzenie `toast`.
- Buduje listę adresów dołączenia (IP z interfejsów sieciowych, z preferencją `192.168.*`, i opcjonalnie nazwa mDNS) razem z kodami QR jako data URL.
- Działa jako moduł (eksportuje funkcje dla `android-entry.js` i testów) i jako skrypt (`node server.js`).

### 3. Frontend: `public/`

- Bez frameworka i bundlera. `index.html` ładuje `socket.io.js` (serwowany przez Socket.IO), `gsap.min.js` (z `/vendor`) i moduł `js/client.js`.
- `client.js` łączy się, wysyła `hello` z `clientId`, odbiera `state` i renderuje jeden z widoków: `wait`, `menu`, `lobby`, `table` (`chooseView`).
- Widoki to funkcje zwracające HTML jako string (`menu.js`, `lobby.js`, `table.js`). Animacje są w `anim.js` (GSAP), dźwięki w `audio.js` (Web Audio, bez plików), teksty w `i18n.js` + `locales/{pl,en}.js`.
- Kliknięcia są obsługiwane delegacją po atrybucie `data-act` i zamieniane na `socket.emit(...)`.
- Serwer wysyła zarówno gotowy polski tekst (`prompt`, `message`), jak i klucz (`promptKey`, `code`), więc klient tłumaczy po kluczu, a polski tekst jest awaryjny.

### 4. Host na Androidzie

Cel: telefon jest serwerem w hotspocie, a goście nie instalują nic.

| Element | Rola |
| --- | --- |
| `NodeBridge.kt` + `cpp/node-bridge.cpp` | JNI: ładuje `libnode.so` i woła `node::Start(argv)`. Blokuje wątek na całe życie procesu, Node da się uruchomić tylko raz na proces. |
| `AssetExtractor.kt` | Kopiuje `assets/nodejs-project` do `filesDir`, gdy zmienił się `versionCode` (w debug zawsze). |
| `android-entry.js` | Punkt wejścia Node na telefonie. Startuje serwer gry na porcie 80 (fallback 8080, nigdy 67/DHCP) i **kontroler** na `127.0.0.1:3010`. Trzyma event loop przy życiu, żeby można było stopować i ponownie startować stół bez drugiego `node::Start`. Operacje start/stop są serializowane kolejką `enqueue`. |
| `ShokerHostService.kt` | Foreground Service (`specialUse`). Przy pierwszym starcie uruchamia Node w wątku, przy kolejnych prosi kontroler o `/start`. Czeka max 15 s na gotowość. `HostRuntime` to globalny stan (Stopped/Starting/Running/Error). |
| `StatusPoller.kt` | Klient HTTP do kontrolera (`/status`, `/start`, `/stop`, `/host`) i do `/api/status` gry, z ponawianiem. |
| `GameSocket.kt` | Klient Socket.IO do lokalnego serwera. Wysyła `hello` i `host` (aplikacja przejmuje rolę hosta gry, nie siadając przy stole), parsuje `state` do `GameModels.kt`. |
| `LocalDomainAdvertiser.kt` | Ogłasza `shoker.local` przez JmDNS, pilnuje konfliktów nazw, zgłasza wybraną nazwę do serwera (`/host`), żeby trafiła do linków i QR. |
| `NetworkAddressFinder.kt`, `HotspotHelper.kt` | Wybór najlepszego IPv4 i heurystyka „czy hotspot działa”, skrót do ustawień hotspotu. |
| `HostViewModel.kt` | Stan UI: ekrany Home / Instructions / Booting / Table, tworzenie i kończenie stołu, linki, QR, akcje hosta gry. |
| `ui/*.kt` | Composables (ekrany, panel admina, przyciski, motyw w kolorach desktopu). |

Sekwencja „Utwórz stół” na telefonie:

```
HostViewModel.createTable()
  └─ ShokerHostService.start()
       ├─ LocalDomainAdvertiser.start()            (mDNS shoker.local)
       ├─ [pierwszy raz] AssetExtractor → NodeBridge.startNodeWithArguments(android-entry.js)
       │     └─ android-entry: kontroler :3010 + startServer(port 80 → 8080)
       ├─ [kolejny raz] StatusPoller.ensureStarted() → POST 127.0.0.1:3010/start
       └─ waitUntilReady(): poll /api/status aż running (max 15 s)
HostViewModel → GameSocket.connect("http://127.0.0.1:<port>") → emit hello + host
```

„Zakończ stół” → `ShokerHostService.stop()` → mDNS stop → `POST /stop` na kontrolerze → `stopServer()`. Proces Node żyje dalej, czekając na kolejny `/start`.

## Bezpieczeństwo i ograniczenia

- `POST /api/shutdown` na serwerze gry i cały kontroler `:3010` odpowiadają tylko na połączenia z localhost.
- Brak uwierzytelnienia graczy: każdy w sieci może dołączyć, a rolę hosta gry dostaje pierwszy, kto usiądzie (albo aplikacja Android).
- Nicki są walidowane ręcznie po zakresach Unicode, bo V8 w nodejs-mobile nie obsługuje `\p{L}` w regexach. Trzymaj się tego w kodzie, który ma działać na Androidzie.
- Android uruchamia Node 18, więc kod serwera nie powinien używać API nowszych niż Node 18.
- Klient wstawia HTML przez `innerHTML`; dane od użytkowników przechodzą przez `esc()` z `format.js`. Pilnuj tego przy dodawaniu nowych widoków.
