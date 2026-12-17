# Uruchamianie, budowanie, debugowanie

## Desktop (najprościej)

Wymagania: Node.js 18+, urządzenia graczy w tej samej sieci Wi‑Fi.

```bash
npm install
npm start
```

- Serwer słucha na `0.0.0.0:3000` (port zmienisz zmienną `PORT`).
- W konsoli pojawi się `SHOKER_READY` i lista adresów LAN, np. `http://192.168.1.20:3000`.
- Lobby w przeglądarce pokazuje też kody QR do tych adresów.
- W VS Code / Cursorze: **Run and Debug → „Shoker: Desktop server”** (`.vscode/launch.json`) uruchamia `server.js` z debuggerem.

### Zmienne środowiskowe serwera

| Zmienna | Domyślnie | Do czego |
| --- | --- | --- |
| `PORT` | `3000` (desktop), `80` (Android) | Port HTTP gry |
| `SHOKER_PUBLIC` | `./public` | Katalog z plikami frontendu |
| `SHOKER_VENDOR` | `./node_modules/gsap/dist` | Katalog serwowany pod `/vendor` |

## Skrypty npm

| Skrypt | Co robi |
| --- | --- |
| `npm start` | `node server.js`, serwer gry na desktopie |
| `npm run start:android-entry` | Uruchamia `android-entry.js` lokalnie (jak na telefonie: gra na 80, kontroler na `127.0.0.1:3010`). Na Windows port 80 może wymagać uprawnień; skrypt sam spadnie na 8080 tylko przy błędzie uprawnień. |
| `npm run check:address` | Testy `node:test` w `scripts/join-address.test.js`: porty, adresy dołączenia, mDNS, start serwera i połączenie Socket.IO. Trwa ok. 20 s. |
| `npm run demo:tour` | Boty Socket.IO przechodzą całe rozdanie, żebyś mógł oglądać UI w przeglądarce (szczegóły niżej). |
| `npm run android:prepare` | Pakuje grę do assetów Androida i pobiera `libnode.so` (nodejs-mobile 18.20.4). |
| `npm run android:run` | Build debug APK, instalacja na pierwszym urządzeniu `adb`, start aplikacji (PowerShell, Windows). |
| `npm run android:emulator` | Startuje AVD `Pixel_9_Pro_XL_API_35` (albo ten z `SHOKER_AVD`). |
| `npm run android:logcat` | Logcat przefiltrowany do tagów `ShokerNode` i `ShokerHostService`. |

Skrypty `android:*` (poza `prepare`) są w PowerShellu i zakładają Windows z SDK w `%LOCALAPPDATA%\Android\Sdk` oraz JDK z Android Studio (`C:\Program Files\Android\Android Studio\jbr`).

## Demo tour (podgląd UI bez kolegów)

```bash
npm start
# otwórz http://127.0.0.1:3000 i usiądź jako "Ania"
npm run demo:tour
```

Zmienne: `DEMO_URL`, `DEMO_PAUSE_MS` (domyślnie 2200), `DEMO_VIEWER_NICK` (domyślnie `Ania`), `DEMO_VIEWER_TIMEOUT_MS`, `DEMO_AUTO_VIEWER=1` (bot zamiast ciebie). Postęp zapisuje się do `.demo-tour-status.json` (plik jest w `.gitignore`).

## Android (telefon jako host)

### Wymagania do budowy

- JDK 17+, Android SDK (platforma 35), NDK `26.3.11579264`, CMake `3.22.1`
- Telefon z Androidem 8.0+ (API 26)

### Pierwsza budowa

```bash
npm install
npm run android:prepare
cd android
gradlew.bat :app:assembleDebug
```

APK debug: `android/app/build/outputs/apk/debug/app-debug.apk`, pakiet `pl.shoker.host.debug`.

`android:prepare` (`scripts/prepare-android-assets.js`):

1. kopiuje `server.js`, `android-entry.js`, `package.json`, `package-lock.json`, `public/`, `server/` i `node_modules/` do `android/app/src/main/assets/nodejs-project/` (pomija `*.md`, `*.ts`, `*.map`, katalogi `test`, `docs`, `examples` itd.),
2. pobiera `nodejs-mobile-v18.20.4-android.zip` z GitHuba do `.android-deps/` (cache),
3. instaluje `libnode.so` do `android/app/src/main/jniLibs/<abi>/` i nagłówki do `android/app/src/main/cpp/libnode/include/`.

Wszystkie te katalogi są w `.gitignore`, czyli generowane.

### Szybka pętla debug

```bash
npm run android:emulator   # opcjonalnie
npm run android:run        # build + install + launch
npm run android:logcat     # logi Node i serwisu
```

`android-run.ps1` przy każdym uruchomieniu synchronizuje `public/`, `server/` i pliki główne do assetów, więc nie trzeba za każdym razem robić pełnego `android:prepare`. W buildzie debug aplikacja przy każdym starcie wypakowuje assety od nowa (`AssetExtractor`), więc zmiany w JS są widoczne od razu po reinstalacji.

Breakpointy w Kotlinie: otwórz `android/` w Android Studio i użyj konfiguracji **Shoker Debug** (`android/.idea/runConfigurations/Shoker_Debug.xml`).

W Cursorze / VS Code są też gotowe taski (`.vscode/tasks.json`): prepare assets, assembleDebug, install + launch, start emulatora, logcat.

### Jak hostuje telefon

1. Włącz hotspot (aplikacja nie potrafi go włączyć sama, ma przycisk do ustawień).
2. Jeśli telefon ma opcję izolacji klientów AP, wyłącz ją.
3. **Utwórz stół** → poczekaj na status „Aktywny”.
4. Goście łączą się z hotspotem i otwierają link albo skanują QR.
5. **Zakończ stół** zatrzymuje serwer HTTP i Foreground Service.

Adres: aplikacja ogłasza `http://shoker.local` przez mDNS i pokazuje adres IP jako zapasowy (np. `http://192.168.43.1`). Gra na telefonie chodzi na porcie **80**, a gdy system na to nie pozwala, na **8080** (wtedy w adresie musi być `:8080`).

> Uwaga: główny `README.md` w kilku miejscach mówi o porcie 3000 na Androidzie (`http://<IP>:3000`, `http://127.0.0.1:3000`). Od commita „Let Android request port 80…” to nieaktualne: Android używa 80 z fallbackiem 8080, desktop nadal 3000.

## Release (CI)

`.github/workflows/release.yml` odpala się przy każdym pushu na `main`:

1. `npm ci`, `npm run android:prepare`,
2. instaluje SDK 35, NDK, CMake,
3. buduje `:app:assembleRelease`,
4. czyta `versionName` z `android/app/build.gradle.kts` i publikuje GitHub Release `v<wersja>` z plikiem `Shoker <wersja>.apk`. Jeśli release o tym tagu już istnieje, jest usuwany i tworzony od nowa.

Podbijając wersję, zmień `versionName` i `versionCode` w `android/app/build.gradle.kts` oraz `version` w `package.json`.

Release jest podpisywany kluczem `android/shoker-release.keystore`, który jest w repozytorium razem z hasłem w `build.gradle.kts`. To celowe („public sideload key”, żeby APK z GitHuba dało się aktualizować), ale oznacza, że każdy z dostępem do repo może podpisać APK jako Shoker.
