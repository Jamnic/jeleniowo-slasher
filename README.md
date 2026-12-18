# Jeleniowo Slash

Hack'n'slash dla 1–4 graczy na jednym ekranie, sterowany padami. Działa w przeglądarce (także na PS4).

## Jak zagrać na PS4

1. Na komputerze kliknij dwa razy `uruchom.bat` (potrzebny Node.js).
   Przy pierwszym uruchomieniu Windows zapyta o zaporę: zezwól dla **sieci prywatnej**.
2. W oknie pojawi się adres, np. `http://192.168.0.147:8080`.
3. Na PS4 otwórz **Przeglądarkę internetową** i wpisz ten adres.
4. Każdy gracz naciska **X** na swoim padzie i wybiera postać gałką w lewo/prawo. **OPTIONS** lub **trójkąt** startuje grę.

PS4 i komputer muszą być w tej samej sieci domowej.

## Sterowanie

| Pad | Klawiatura (gracz 1 / gracz 2) | Akcja |
|---|---|---|
| Lewa gałka / krzyżak | WASD / strzałki | ruch |
| X (można trzymać) | J lub spacja / numeryczne 1 | atak bronią |
| Kwadrat | K / numeryczne 2 | obrót z bronią (co 3 s) |
| Kółko lub R1 | L lub Shift / numeryczne 3 | unik (chwilowa nieśmiertelność) |
| Prawa gałka | – | celowanie |
| OPTIONS | Enter / Esc | pauza |
| L1 + R1 (w menu) | T | test pada |

## Postacie

Postać wybiera się w menu gałką albo krzyżakiem w lewo/prawo. Dwoje dzieci może grać tą samą postacią: kolor gracza (peleryna, tunika, pióropusz) pokazuje, kto jest kim.

| Postać | Broń | Jak walczy |
|---|---|---|
| Kotek Witek | miecz i tarcza | zwykłe cięcia; tarcza blokuje pociski lecące z przodu |
| Myszoskoczek Leon | dwie czarne szable | najszybszy, tnie na zmianę lewą i prawą szablą, krótki zasięg |
| Jeleń | miecz dwuręczny | największy, wolniejsze, ale podwójnie mocne i szerokie cięcia |
| Żabka Rzekotka | szpada | długie, wąskie pchnięcia na duży zasięg |

## Wrogowie: hieny

| Hiena | Uzbrojenie | Jak walczy |
|---|---|---|
| szara grzywa | oszczep | słaba, bardzo szybka, przychodzi stadami; rzuca oszczepem, potem gryzie |
| niebieska grzywa | szabla, skórzana zbroja | podchodzi, robi zamach (wykrzyknik) i tnie |
| żółta grzywa | łuk, skórzana zbroja | trzyma dystans i strzela; chowa się za barykadami |
| czerwona grzywa | młot, pełna zbroja | wytrzymała; zamach (czerwone koło na ziemi), potem uderzenie w to miejsce |
| Król Hien (boss co 5. falę) | wielki złoty młot, złota zbroja, korona | rzuca oszczepami dookoła, przywołuje szare hieny, szarżuje |

## Krainy

Po każdej fali bohaterowie idą (mapa wyprawy) do nowej krainy:
Zielona Polana, Szepczący Las, Szumiący Strumyk, Obóz Hien, Twierdza Króla Hien, potem mieszane krainy (las ze strumykiem, obóz w lesie, bród przy obozie, puszcza) i znów Król Hien.

- **drzewa i kamienie** blokują ruch i zatrzymują strzały oraz oszczepy,
- **strumyk** spowalnia o połowę (po moście idzie się normalnie),
- **barykady** blokują ruch, ale hieny strzelają zza nich; bronią można je rozwalić.

## Muzyka

Muzyka gra w tle (osobna w menu, w walce i przy bossie). **Kwadrat** w menu albo w pauzie (klawisz K) włącza/wyłącza muzykę.

Powalony gracz może się powoli czołgać. Kolega podnosi go, stojąc obok przez chwilę.
Po każdej pokonanej fali wszyscy wracają do gry. Co 5. fala przychodzi boss.

## Zmiany w grze

Cała gra jest w `game.js` (celowo w starym JavaScripcie ES5, bo przeglądarka PS4 ma stary silnik).
Po zmianie podbij numer w `index.html` (`game.js?v=6` itd.), żeby PS4 nie wzięło starej wersji z pamięci.
