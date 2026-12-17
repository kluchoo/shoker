# Mapa plików

Legenda: **[gen]** plik lub katalog generowany, w `.gitignore`, nie edytuj ręcznie.

## Korzeń repozytorium

| Ścieżka | Co to jest |
| --- | --- |
| `server.js` | Serwer HTTP + Socket.IO, start/stop, adresy dołączenia i QR. Eksportuje API dla Androida i testów. |
| `server/game.js` | Cała logika gry (fazy, stawki, ruletka, głosowanie, tryb kart, widok dla klienta). |
| `server/poker.js` | Talia, tasowanie (`crypto.randomInt`), ocena układów Texas Hold'em i polskie nazwy układów. |
| `public/js/cards.js` | Grafika kart w SVG: `cardSvg(card)`, `cardBackSvg()`. |
| `test/*.test.js` | `npm test` (`node --test`): ocena układów, rozdawanie, prywatność kart, showdown, ruletka po pasie. |
| `android-entry.js` | Wejście Node na telefonie: port 80/8080, kontroler `127.0.0.1:3010`. |
| `public/` | Frontend w przeglądarce (opis niżej). |
| `scripts/` | Narzędzia deweloperskie (opis niżej). |
| `android/` | Aplikacja hosta na Androida (opis niżej). |
| `package.json` | Zależności i skrypty npm. Wersja aplikacji (`version`). |
| `README.md` | Krótki opis po polsku (część o porcie na Androidzie jest nieaktualna, patrz [uruchamianie.md](uruchamianie.md)). |
| `.github/workflows/release.yml` | CI: build release APK i GitHub Release przy każdym pushu na `main`. |
| `.vscode/` | Taski (Android build/run/logcat/emulator) i konfiguracje debugowania. |
| `.cursor/` | Pusty katalog edytora Cursor. |
| `.demo-tour-status.json` | **[gen]** Status ostatniego `npm run demo:tour`. |
| `.android-deps/` | **[gen]** Cache pobranego nodejs-mobile. |
| `node_modules/` | **[gen]** |
| `docs/` | Ta dokumentacja. |

## `public/` (przeglądarka)

| Plik | Odpowiada za |
| --- | --- |
| `index.html` | Szkielet strony: kontenery `#root`, `#dock`, `#overlay`, `#sheet`, `#toast`, przełącznik języka i dźwięku. |
| `style.css` | Cały wygląd (ok. 29 KB), motyw charcoal/gold. |
| `js/client.js` | Punkt wejścia: `clientId`, połączenie Socket.IO, `chooseView`, `render`, obsługa kliknięć `data-act` → `socket.emit`. |
| `js/menu.js` | Ekran wejścia (nick, kto już siedzi). |
| `js/lobby.js` | Lobby: lista graczy, ustawienia hosta, QR, stawki. |
| `js/table.js` | Stół w trakcie gry: board, szanse, panel akcji (dock), lista graczy (sheet), HUD kolejki. |
| `js/anim.js` | Animacje GSAP: nalewanie, odsłanianie kart, ruletka, dock. |
| `js/audio.js` | Dźwięki generowane w Web Audio, wyciszenie w `localStorage` (`shoker-mute`). |
| `js/format.js` | `esc()` (escapowanie HTML), formatowanie kieliszków, SVG kieliszka, `minAllInForEntry`. |
| `js/i18n.js` | `t(key, params)`, wybór języka (`localStorage` `shoker-lang`), tłumaczenie komunikatów serwera. |
| `js/locales/pl.js`, `en.js` | Słowniki tekstów. Nowy tekst dodawaj do obu. |

## `scripts/`

| Plik | Do czego |
| --- | --- |
| `prepare-android-assets.js` | `npm run android:prepare`: pakuje grę do assetów i pobiera `libnode.so`. |
| `android-run.ps1` | `npm run android:run`: sync assetów, `installDebug`, start aplikacji. |
| `android-emulator.ps1` | `npm run android:emulator`: start AVD. |
| `android-logcat.ps1` | `npm run android:logcat`: przefiltrowany logcat. |
| `demo-tour.js` | `npm run demo:tour`: boty przechodzą całe rozdanie. |
| `join-address.test.js` | `npm run check:address`: testy portów, adresów i startu serwera. Uruchamiany też przez `npm test`. |

## `android/` (host na telefonie)

| Ścieżka | Co to jest |
| --- | --- |
| `build.gradle.kts`, `settings.gradle.kts`, `gradle.properties`, `gradlew.bat`, `gradle/` | Konfiguracja Gradle. |
| `app/build.gradle.kts` | `applicationId pl.shoker.host`, `versionName`/`versionCode`, SDK 26–35, NDK, podpis release, zależności (Compose, ZXing, JmDNS, socket.io-client). |
| `shoker-release.keystore` | Klucz podpisu release (celowo publiczny). |
| `local.properties` | **[gen]** Ścieżka do SDK na tym komputerze. |
| `.idea/runConfigurations/Shoker_Debug.xml` | Konfiguracja debugowania w Android Studio. |
| `app/src/main/AndroidManifest.xml` | Uprawnienia (sieć, multicast, powiadomienia, foreground service), `MainActivity`, `ShokerHostService`. |
| `app/src/main/cpp/` | `node-bridge.cpp` (JNI → `node::Start`) i `CMakeLists.txt`. `cpp/libnode/` to **[gen]** nagłówki Node. |
| `app/src/main/jniLibs/` | **[gen]** `libnode.so` dla `arm64-v8a`, `armeabi-v7a`, `x86_64`. |
| `app/src/main/assets/nodejs-project/` | **[gen]** Kopia gry (`server.js`, `server/`, `public/`, `node_modules/`). Edytuj oryginały w korzeniu repo, nie tę kopię. |
| `app/src/main/res/` | Ikony, kolory, teksty, motyw, `network_security_config.xml` (cleartext HTTP). |

### `app/src/main/java/pl/shoker/host/`

| Plik | Odpowiada za |
| --- | --- |
| `MainActivity.kt` | Aktywność Compose, prośba o uprawnienie do powiadomień. |
| `ShokerApp.kt` | Klasa `Application` (pusta). |
| `ShokerHostService.kt` | Foreground Service: start Node / restart przez kontroler, oczekiwanie na gotowość, stop. Zawiera `HostRuntime` (globalny stan). |
| `NodeBridge.kt` | Ładowanie `libnode` i `native-lib`, funkcja JNI. |
| `AssetExtractor.kt` | Wypakowanie `nodejs-project` z assetów do `filesDir`. |
| `StatusPoller.kt` | HTTP do kontrolera `:3010` i `/api/status`. |
| `GameSocket.kt` | Klient Socket.IO jako host gry, parsowanie `state`. |
| `GameModels.kt` | Klasy danych `GameState`, `GamePlayer`, `GameSettings`… |
| `HostViewModel.kt` | Stan i akcje UI: ekrany, tworzenie/kończenie stołu, linki, QR, ustawienia. |
| `LocalDomainAdvertiser.kt` | mDNS `shoker.local` przez JmDNS. |
| `NetworkAddressFinder.kt` | Wybór IPv4 hosta, budowa URL (bez `:80`). |
| `HotspotHelper.kt` | Wykrywanie hotspotu, otwarcie ustawień. |
| `QrBitmap.kt` | QR jako `Bitmap` (ZXing). |

### `.../host/ui/`

| Plik | Co to jest |
| --- | --- |
| `ShokerAppNav.kt` | Przełączanie ekranów według `AppScreen`. |
| `HomeScreen.kt` | Ekran startowy: „Utwórz stół”, hotspot, instrukcje. |
| `InstructionsScreen.kt` | Instrukcja hostowania. |
| `BootingScreen.kt` | Ekran ładowania przy starcie stołu. |
| `TableScreen.kt` | Działający stół: status, udostępnianie, panel admina. |
| `ShareBlock.kt` | Link, QR (przełączany domena/IP), kopiuj/udostępnij. |
| `AdminPanel.kt` | Akcje hosta gry i lista graczy (kick, kolejność, zwycięzca). |
| `StepperRow.kt`, `Buttons.kt`, `StatusPill.kt`, `Avatar.kt`, `FeltPanel.kt`, `ScreenBackground.kt`, `UiPrimitives.kt` | Komponenty wielokrotnego użytku. |
| `TableFormat.kt` | Etykiety faz i formatowanie kieliszków. |
| `theme/Theme.kt` | Kolory i typografia. |

## Gdzie co zmienić

| Chcę… | Zajrzyj do |
| --- | --- |
| zmienić zasady, limity, domyślne ustawienia | `server/game.js` (`createGame`, `updateSettings`, `ERRORS`, `MAX_PLAYERS`) |
| dodać nową akcję gracza | `server/game.js` (metoda) → `server.js` (`socket.on`) → `public/js/client.js` (`data-act`) → ewentualnie `GameSocket.kt` |
| dodać pole do stanu | `view()` w `server/game.js`, użycie w `public/js/*`, parsowanie w `GameSocket.kt` + `GameModels.kt` |
| zmienić tekst w przeglądarce | `public/js/locales/pl.js` i `en.js` |
| zmienić wygląd przeglądarki | `public/style.css`, HTML w `menu.js` / `lobby.js` / `table.js` |
| zmienić animacje / ruletkę na ekranie | `public/js/anim.js` |
| zmienić port lub adresy | `server.js` (`DEFAULT_PORT`, `lanAddresses`), `android-entry.js`, `NetworkAddressFinder.kt`; uruchom `npm run check:address` |
| zmienić UI aplikacji Android | `android/app/src/main/java/pl/shoker/host/ui/` i `HostViewModel.kt` |
| wydać nową wersję | `versionName`/`versionCode` w `android/app/build.gradle.kts`, `version` w `package.json`, push na `main` |
