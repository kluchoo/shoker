# Dokumentacja Shokera

Shoker to gra imprezowa: „poker shotów” w sieci lokalnej. Karty leżą fizycznie na stole, a aplikacja w przeglądarce prowadzi kolejkę, stawki w kieliszkach, głosowanie na zwycięzcę i ruletkę picia. Stół hostuje komputer (`npm start`) albo telefon z Androidem (APK z wbudowanym Node.js). Gracze dołączają zawsze przez przeglądarkę.

Wersja opisana tutaj: **1.3.1** (`package.json`, `android/app/build.gradle.kts`).

## Spis treści

| Plik | O czym |
| --- | --- |
| [przeglad.md](przeglad.md) | Co to jest, zasady gry, słownik pojęć |
| [uruchamianie.md](uruchamianie.md) | Jak odpalić na desktopie, jak zbudować i debugować APK, skrypty npm, CI |
| [architektura.md](architektura.md) | Jak współpracują serwer, przeglądarka i aplikacja Android |
| [logika-gry.md](logika-gry.md) | Maszyna stanów stołu w `server/game.js`, ruletka, głosowanie |
| [protokol.md](protokol.md) | Zdarzenia Socket.IO, endpointy HTTP, kształt obiektu `state` |
| [mapa-plikow.md](mapa-plikow.md) | Co jest w którym pliku i gdzie szukać, gdy chcesz coś zmienić |

## Najkrótsza ścieżka

```bash
npm install
npm start          # http://<IP-w-LAN>:3000
```

Pierwsza osoba, która poda nick, zostaje hostem gry. Szczegóły w [uruchamianie.md](uruchamianie.md).

## Gdzie zacząć czytać kod

1. `server/game.js`: cała logika gry, czysty JS bez I/O.
2. `server.js`: Express + Socket.IO, mapuje zdarzenia z sieci na metody gry.
3. `public/js/client.js`: klient w przeglądarce, renderuje widok na podstawie `state`.
4. `android-entry.js` i `android/app/src/main/java/pl/shoker/host/`: host na telefonie.
