# Jeleniowo Slash — architektura i historia prac

Notatki dla kogoś (człowieka albo AI), kto będzie dalej rozwijał grę.
Zasady gry i sterowanie są w `README.md`; tutaj jest opisane, **jak to jest zbudowane i dlaczego**.

## Cel i ograniczenia

- Hack'n'slash dla 1–4 graczy na jednym ekranie, sterowany padami, dla dzieci.
- Docelowa platforma: **przeglądarka internetowa PS4** (oprogramowanie 14). Ma stary silnik WebKit i słaby procesor.
- Z tego wynikają twarde zasady:
  - **Tylko ES5**: `var` i `function`; bez `let`, `const`, funkcji strzałkowych, klas i template stringów.
    Po każdej zmianie kod jest sprawdzany parserem `acorn` z `ecmaVersion: 5`.
  - **Bez bibliotek, bez plików graficznych i dźwiękowych**: wszystko jest rysowane kodem na Canvas 2D,
    a dźwięki i muzyka są generowane przez WebAudio.
  - **Cache przeglądarki PS4**: po każdej zmianie podbij `game.js?v=N` w `index.html` (teraz `v=10`).

## Pliki

| Plik                       | Rola                                                                               |
|----------------------------|------------------------------------------------------------------------------------|
| `index.html`               | canvas `#game` i `<script src="game.js?v=N">`                                      |
| `game.js`                  | cała gra (~3100 linii, jedna funkcja IIFE)                                         |
| `serwer.js`, `uruchom.bat` | lokalny serwer Node na porcie 8080 (bez cache, wypisuje adresy IP w sieci domowej) |
| `README.md`                | instrukcja dla graczy: sterowanie, postacie, wrogowie, krainy                      |
| `ARCHITECTURE.md`          | ten plik                                                                           |

**Hosting:** GitHub Pages z gałęzi `main`, adres https://jamnic.github.io/jeleniowo-slasher/
(repozytorium `Jamnic/jeleniowo-slasher`). Po pushu strona aktualizuje się w 1–2 minuty.

## Budowa `game.js` (sekcje w kolejności w pliku)

1. **Ustawienia**: rozmiar świata 960×540 (canvas skalowany CSS-em do ekranu), `ARENA`, `MAXHP`,
   `MAXAMMO`, czasy obrotu i uniku, `COLORS` (4 kolory graczy).
2. **`HEROES`**: dane 5 postaci: Kotek Witek, Myszoskoczek Leon, Jeleń, Żabka Rzekotka, Kotka Łatka.
   Każda ma `kind` (wybiera funkcję rysującą), rozmiar, prędkość, parametry ciosu
   (`atkTime`, `atkCd`, `reach`, `arc`, `dmg`, `kb`, `style`) oraz `shot`
   (rodzaj pocisku, prędkość, obrażenia, czas ładowania `charge`, `pierce`, `n`, `spread`).
   Łatka to `kind: 'cat'` z flagą `rogue` (czarne futro, skórzany pancerz, opaska, sztylety).
3. **`ETYPES`**: wrogowie: hieny `grey`, `blue`, `yellow`, `red` oraz `boss` (Sęp Czarnoksiężnik).
4. **Dźwięk (`SND`)**: krótkie efekty z syntezatora (`sfx`).
5. **Muzyka**: sekwencer z wyprzedzeniem 0,25 s, trzy utwory (`menu`, `battle`, `boss`).
   Włączanie i wyłączanie kwadratem; ustawienie zapisane w `localStorage` (`jeleniowo_music`).
6. **Sterowanie**:
   - Gamepad API w standardowym układzie (0=X, 1=O, 2=□, 3=△, 4=L1, 5=R1, 6=L2, 7=R2, 9=OPTIONS, 12–15=krzyżak)
     i dwa układy klawiatury do testów na PC.
   - Każde źródło (pad albo klawiatura) to `source` z przyciskami z `BTN_KEYS`; `pressed()` wykrywa moment naciśnięcia.
   - Sztuczka z `history.pushState`, żeby Kółko nie działało w przeglądarce PS4 jak „wstecz”.
7. **Stan gry**: `state` przyjmuje wartości `lobby | test | play | pause | gameover`. W trakcie gry `waveState`
   to `intro | fight | clear | travel`.
8. **Gracze**: `updatePlayer` obsługuje ruch, woda, cios, obrót (□), unik i strzał.
   Strzał ładuje się przez przytrzymanie △/L1 (`p.charge`) i kosztuje 1 z 5 strzał (`p.ammo`).
   Dalej `playerHits` (trafienia bronią w hieny, barykady i pociski), `heroShots` z `updateHeroShots`
   oraz `damageEnemy`, `killEnemy` i `dropPickup` (serca, monety, kołczany).
9. **Wrogowie**: `updateEnemy` z zachowaniem dla każdego typu:
   - szara: stado, rzuca oszczepem, potem gryzie;
   - niebieska: szabla;
   - żółta: łuk, chowa się za barykadą (`archerSpot`);
   - czerwona: młot i uderzenie w ziemię;
   - boss: czary (pierścień kul, seria kul, przywołanie hien) i nurkowanie w locie.

   Wspólne dla wszystkich: omijanie przeszkód (`blockT`, `slideDir`) i spowolnienie w wodzie.
10. **Aktualizacja stanów**: `updateLobby`, `updatePause`, `updatePlay` (pociski, znajdźki, fale, przejście `travel`).
11. **Krainy**: `LANDS` to 4 krainy w kółko: Królewskie Łąki, Rzeczka Jeleniówka, Hienowy Las, Obóz Hien.
    Boss przychodzi co 4. falę (`isBoss`).
    - `buildLand(n)` losuje teren deterministycznie z ziarna zależnego od numeru fali: drzewa, kamienie,
      strumyk z mostem i barykady. Rysuje tło do osobnego canvasu `bg` tylko raz na krainę.
    - `pushOut` odpowiada za kolizje, `projectileBlocked` za drzewa i kamienie zatrzymujące pociski.
    - `renderTravel` rysuje mapę „Wyprawa” między falami.
12. **Rysowanie**: pomocnicze (`circle`, `ellipsePath`, `text`, ikony przycisków PS), postacie
    (`weaponPose`, `drawBlade`, funkcje każdego bohatera), hieny (humanoidalne: tułów, 2 nogi, 2 łapy, irokez,
    broń wg typu), sęp (`drawVulture`), pociski (`drawProjectile`, `drawHeroShot`), sceny
    (`renderWorld` sortuje obiekty po `y`, potem `renderHUD`, `renderLobby`, `renderPause`, `renderGameOver`).
13. **Pętla**: `frame()` co `requestAnimationFrame` odczytuje wejście, robi update według stanu, gra muzykę
    i rysuje (`render`). Błędy są łapane i pokazywane na ekranie.

## Jak testowano (poza PS4)

Skrypty pomocnicze leżały w folderze tymczasowym sesji, poza repozytorium, i mogły już zniknąć. Opis, żeby dało się je odtworzyć:

- **Symulacja bez przeglądarki (`sim.js`)**: Node, udawany DOM i canvas oraz 4 wirtualne pady z botami,
  które chodzą, atakują, ładują strzały i robią pauzę. Gra przechodzi dziesiątki tysięcy klatek; test pilnuje,
  żeby nie było wyjątków, i wypisuje stan (fala, kraina, HP, strzały, boss).
- **Podglądy PNG** przez `@napi-rs/canvas`: menu, każda kraina, mapa wyprawy, arkusze póz hien, sępa i bohaterów
  (kierunki, cios, obrót, ładowanie).
- **Test muzyki** z udawanym `AudioContext`: liczenie zaplanowanych nut i przełączanie kwadratem.
- **Ograniczenie**: nikt nie słyszał muzyki na prawdziwym urządzeniu, a wydajności na PS4 nie dało się zmierzyć lokalnie.

## Historia zmian (w kolejności)

1. Podstawa gry: 4 graczy, ruch w każdym kierunku, cios, obrót, unik, fale wrogów, podnoszenie powalonych kolegów.
2. Pierwsza postać, kot-wojownik w zbroi, narysowany w kodzie.
3. Cztery postacie: Witek (tarcza), Leon (dwie czarne szable), Jeleń (większy, miecz dwuręczny), Rzekotka (szpada).
4. Wybór postaci w menu, zbroje dla wszystkich, hieny w 4 kolorach grzyw i boss Król Hien.
5. Muzyka, przejścia między krainami z mapą wyprawy, teren (drzewa, strumyk, barykady), szare hieny
   z oszczepami, żółte z łukami, poprawione hieny (mniej podobne do lwów).
6. Repozytorium na GitHubie i GitHub Pages.
7. Hieny humanoidalne, zbudowane jak bohaterowie.
8. Bohaterowie strzelają (kusza, łuk, oszczepy, shurikeny, noże). Nowa postać Kotka Łatka, nowe nazwy krain,
   nowy boss Sęp Czarnoksiężnik z laską z czerwonym kryształem; irokez hieny z boku na czubku głowy.
9. Limit 5 strzał z kołczanami od hien-strzelców.
10. Strzał ładowany przytrzymaniem przycisku; Łatka podrzuca sztylety wracające do łapek, a jej obrót
    to krążące sztylety.
11. Wyłączone automatyczne włączanie pełnego ekranu po kliknięciu (na PS4 przyciski wyrzucały z gry do przeglądarki).

## Znane problemy i plany

- **Gra mocno muli w przeglądarce PS4 (oprogramowanie 14).** PKG nie jest rozwiązaniem: oficjalny wymaga licencji
  Sony, domowy wymaga jailbreaka, a gra HTML w PKG i tak działałaby na tym samym silniku przeglądarki.
  Plan optymalizacji:
  1. licznik FPS do pomiarów na PS4;
  2. tryb 30 klatek (rysowanie co drugą klatkę, logika bez zmian);
  3. mniejsza rozdzielczość rysowania (np. 640×360), skalowana do ekranu;
  4. postacie i hieny rysowane raz do pamięci w kilku pozach, a potem tylko wklejane;
  5. lżejsze efekty: HUD odświeżany tylko przy zmianie, napisy bez obrysu, mniej cząsteczek, bez poświat
     (`createRadialGradient`).
  - Szybka diagnoza: wyłączyć muzykę (□ w menu) i sprawdzić, czy przestaje mulić.
- Nie wiadomo, czy przeglądarka PS4 przekazuje do gry przycisk OPTIONS i kilka padów naraz.
  Do sprawdzenia służy ekran „test pada” (L1+R1 w menu).
