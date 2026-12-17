# Przegląd projektu

## Do czego to służy

Shoker zamienia pokera w grę na kieliszki. Host gry wybiera w lobby **tryb kart** (`settings.cardMode`):

- **Karty fizyczne** (`physical`, domyślny): gracie własną talią. Aplikacja nie zna kart, a zwycięzcę wybiera głosowanie.
- **Karty wirtualne** (`virtual`): serwer tasuje talię, rozdaje każdemu 2 karty na telefon (Texas Hold'em), odsłania board i sam ocenia układy na showdown. Szczegóły: [logika-gry.md](logika-gry.md#tryb-wirtualnych-kart).

W obu trybach aplikacja pilnuje:

- kolejki graczy (kto teraz decyduje),
- stawek w kieliszkach (wejście, all-in),
- momentu odsłaniania kart wspólnych (flop, turn, river),
- zwycięzcy showdownu (głosowanie albo ocena układów przez serwer),
- ruletki, która decyduje, kto z przegranych faktycznie pije.

Gra jest przeznaczona dla dorosłych. W README jest dopisek „Pijcie odpowiedzialnie”.

## Dwie role „hosta”

Łatwo je pomylić:

| Rola | Kto | Co robi |
| --- | --- | --- |
| **Host sieci** | Komputer z `npm start` albo telefon z APK `pl.shoker.host` | Uruchamia serwer HTTP/Socket.IO, pokazuje link i QR |
| **Host gry** | Pierwszy klient, który usiądzie (albo aplikacja Android, która przejmuje tę rolę przez zdarzenie `host`) | Zmienia ustawienia, startuje rozdania, odsłania karty, wyrzuca graczy, pomija turę |

## Przebieg rozdania (z perspektywy graczy)

1. Gracze siadają w lobby (2–8 osób, nick 2–16 znaków).
2. Host gry startuje rozdanie. Karty rozdajecie fizycznie.
3. Każdy po kolei: **wchodzi** (dokłada stawkę wejścia), idzie **all-in** albo **pasuje**.
4. Po okrążeniu odsłaniane są karty wspólne: 3 (flop), potem 1 (turn), potem 1 (river). Odsłonięcie dzieje się automatycznie po ok. 4,2 s albo wcześniej na żądanie hosta.
5. Na showdown gracze **głosują**, kto ma najlepszy układ. Wygrywa ten, kto zbierze co najmniej 60% głosów wszystkich graczy przy stole.
6. Każdy przegrany z niezerową stawką kręci **ruletką**. Im później odpadł (im więcej kart było na stole), tym więcej komór jest „gorących”. All-in ma wszystkie komory gorące, ale ma szansę „Soplica” na ratunek.
7. Podsumowanie rozdania. Gdy wszyscy podłączeni klikną „gotowe” (albo host wymusi), startuje kolejne.

## Ustawienia stołu

| Parametr | Pole | Domyślnie | Zakres |
| --- | --- | --- | --- |
| Wejście | `entry` | 1 | 0,5–20, krok 0,5 |
| Następne wejście (po river) | `finalEntry` | 1 | 0,5–20, krok 0,5 |
| All-in | `allIn` | 3 | 0,5–60, minimum 3× wejście (jest automatycznie podnoszone) |
| Komory ruletki | `chambers` | 5 | 5–12 |
| Soplica | `soplica` | 5% | 0–100% |

Ustawienia można zmieniać tylko w lobby albo między rozdaniami (`handEnd`).

## Słownik

| Pojęcie | Znaczenie |
| --- | --- |
| **Stół** | Jedna sesja gry w pamięci procesu Node. Restart serwera lub „Zakończ stół” ją kasuje. |
| **Ulica (street)** | Etap rozdania: 0 przed flopem, 1 flop, 2 turn, 3 river. |
| **Stawka (stake)** | Ile kieliszków gracz ryzykuje w tym rozdaniu. |
| **owed** | Suma kieliszków, które gracz „przegrał” od początku stołu. |
| **riskStreet** | Na której ulicy gracz ostatnio ryzykował; decyduje o liczbie gorących komór. |
| **Soplica** | Szansa, że all-in, mimo przegranej, nic nie pije („Tadeusz Soplica ratuje”). |
| **Rozdający (dealer)** | Przesuwa się co rozdanie, pierwszy decyduje gracz po nim. |
| **clientId** | UUID trzymany w `localStorage` przeglądarki (`shoker-id`); identyfikuje gracza po odświeżeniu strony. |

## Stack

- **Node.js** (desktop 18+, na Androidzie nodejs-mobile 18.20.4)
- **Express 4** i **Socket.IO 4**: serwer i synchronizacja stanu
- **qrcode**: QR w lobby przeglądarki
- **GSAP 3**: animacje w przeglądarce (serwowane z `node_modules/gsap/dist` pod `/vendor`)
- Przeglądarka: czyste moduły ES, bez bundlera i frameworka, i18n pl/en
- **Android**: Kotlin, Jetpack Compose, Foreground Service, JNI do `libnode.so`, ZXing (QR), JmDNS (`shoker.local`), klient Socket.IO
