# Jeleniowo Slash

Hack'n'slash dla 1–4 graczy na jednym ekranie, sterowany padami. Działa w przeglądarce (także na PS4).

## Jak zagrać na PS4

Najprościej: w przeglądarce PS4 otwórz **https://jamnic.github.io/jeleniowo-slasher/**.

Albo z własnego komputera:

1. Na komputerze kliknij dwa razy `uruchom.bat` (potrzebny Node.js).
   Przy pierwszym uruchomieniu Windows zapyta o zaporę: zezwól dla **sieci prywatnej**.
2. W oknie pojawi się adres, np. `http://192.168.0.147:8080`.
3. Na PS4 otwórz **Przeglądarkę internetową** i wpisz ten adres.
4. Każdy gracz naciska **X** na swoim padzie i wybiera postać gałką w lewo/prawo. **OPTIONS** lub **trójkąt** startuje grę.

PS4 i komputer muszą być w tej samej sieci domowej.

**Na PS4 nie włączaj pełnego ekranu**: w nim przyciski pada wyrzucają z gry do przeglądarki. Graj w zwykłym widoku strony, gra sama dopasuje się do okna. Jeśli w menu gry napis **Wykryte pady** pokazuje 0, przeglądarka nie przekazuje padów do gry (wtedy pad steruje tylko kursorem).

## Sterowanie

| Pad | Klawiatura (gracz 1 / gracz 2) | Akcja |
|---|---|---|
| Lewa gałka / krzyżak | WASD / strzałki | ruch |
| X (można trzymać) | J lub spacja / numeryczne 1 | atak bronią |
| Kwadrat | K / numeryczne 2 | obrót z bronią (co 3 s) |
| Trójkąt lub L1 (przytrzymaj) | I / numeryczne 5 | ładowanie strzału; strzał leci, gdy kółko wokół postaci się zapełni (zapas 5, patrz niżej) |
| Kółko lub R1 | L lub Shift / numeryczne 3 | unik (chwilowa nieśmiertelność) |
| Prawa gałka | – | celowanie |
| OPTIONS | Enter / Esc | pauza |
| L1 + R1 (w menu) | T | test pada |

## Postacie

Postać wybiera się w menu gałką albo krzyżakiem w lewo/prawo. Dwoje dzieci może grać tą samą postacią: kolor gracza (peleryna, tunika, pióropusz) pokazuje, kto jest kim.

| Postać | Broń | Strzela / rzuca | Jak walczy |
|---|---|---|---|
| Kotek Witek | miecz i tarcza | kusza (wolno, ale mocno) | zwykłe cięcia; tarcza blokuje pociski lecące z przodu |
| Myszoskoczek Leon | dwie czarne szable | łuk (szybkie strzały) | szybki, tnie na zmianę lewą i prawą szablą, krótki zasięg |
| Jeleń | miecz dwuręczny | oszczepy (przebijają do 3 hien) | największy, wolniejsze, ale podwójnie mocne i szerokie cięcia |
| Żabka Rzekotka | szpada | shurikeny (bardzo często) | długie, wąskie pchnięcia na duży zasięg |
| Kotka Łatka | dwa sztylety, skórzany pancerz | dwa noże naraz | podrzuca sztylety, które wracają jej do łapek; obrót: sztylety krążą dookoła niej |

**Strzały:** każdy bohater ma najwyżej 5 strzałów (strzałki obok serduszek). Nowe zdobywa się z hien-strzelców: żółta hiena zawsze, a szara czasem zostawia **kołczan** (+3). Kołczan leci do najbliższego gracza, któremu brakuje strzał.

## Wrogowie: hieny

| Hiena | Uzbrojenie | Jak walczy |
|---|---|---|
| szara grzywa | oszczep | słaba, bardzo szybka, przychodzi stadami; rzuca oszczepem, potem gryzie |
| niebieska grzywa | szabla, skórzana zbroja | podchodzi, robi zamach (wykrzyknik) i tnie |
| żółta grzywa | łuk, skórzana zbroja | trzyma dystans i strzela; chowa się za barykadami |
| czerwona grzywa | młot, pełna zbroja | wytrzymała; zamach (czerwone koło na ziemi), potem uderzenie w to miejsce |
| Sęp Czarnoksiężnik (boss co 4. falę) | laska z czerwonym kryształem | czaruje (wykrzyknik): pierścień czerwonych kul, seria kul w bohatera, przywołuje szare hieny; nurkuje w locie z rozłożonymi skrzydłami |

## Krainy

Po każdej fali bohaterowie idą (mapa wyprawy) do nowej krainy:
**Królewskie Łąki**, **Rzeczka Jeleniówka**, **Hienowy Las**, **Obóz Hien** (tu czeka Sęp Czarnoksiężnik), potem od nowa, za każdym razem z innym ułożeniem terenu.

- **drzewa i kamienie** blokują ruch i zatrzymują strzały oraz oszczepy,
- **strumyk** spowalnia o połowę (po moście idzie się normalnie),
- **barykady** blokują ruch i strzały bohaterów, ale hieny strzelają zza nich; bronią albo strzałami można je rozwalić.

## Muzyka

Muzyka gra w tle (osobna w menu, w walce i przy bossie). **Kwadrat** w menu albo w pauzie (klawisz K) włącza/wyłącza muzykę.

Powalony gracz może się powoli czołgać. Kolega podnosi go, stojąc obok przez chwilę.
Po każdej pokonanej fali wszyscy wracają do gry. Co 4. fala przychodzi boss.

## Zmiany w grze

Cała gra jest w `game.js` (celowo w starym JavaScripcie ES5, bo przeglądarka PS4 ma stary silnik).
Po zmianie podbij numer w `index.html` (`game.js?v=11` itd.), żeby PS4 nie wzięło starej wersji z pamięci.
