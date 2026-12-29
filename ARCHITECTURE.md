# Jeleniowo Slash — architektura i historia prac

Notatki dla kogoś (człowieka albo AI), kto będzie dalej rozwijał grę.
Zasady gry i sterowanie są w `README.md`, a znaczenie nazw (Kraina, Lokacja, Loch, Polana…) w `SLOWNIK.md`; tutaj jest opisane, **jak to jest zbudowane i dlaczego**.

## Cel i ograniczenia

- Hack'n'slash dla 1–4 graczy na jednym ekranie, sterowany padami, dla dzieci.
- Docelowa platforma: **przeglądarka internetowa PS4** (oprogramowanie 14). Ma stary silnik WebKit i słaby procesor.
- Z tego wynikają twarde zasady:
  - **Tylko ES5**: `var` i `function`; bez `let`, `const`, funkcji strzałkowych, klas i template stringów.
    Po każdej zmianie kod (`logika.js`, `game.js`, skrypty w HTML) jest sprawdzany parserem `acorn` z `ecmaVersion: 5`.
  - **Bez bibliotek, bez plików graficznych i dźwiękowych**: wszystko jest rysowane kodem na Canvas 2D,
    a dźwięki i muzyka są generowane przez WebAudio.
  - **Reset karty graficznej**: przeglądarka czyści wtedy wszystkie płótna. `repaintAll` (po zdarzeniu `contextrestored`) maluje od nowa tło i kasuje gotowe obrazki. Nowy obrazek malowany raz dopisz do tej funkcji; pilnuje tego test.
  - **Cache przeglądarki PS4**: po każdej zmianie podbij `game.js?v=N` w `index.html` (teraz `v=69`, także dla `logika.js`; ten sam numer przy `config.js` w `index.html` i `pad.html`).

## Pliki

| Plik                       | Rola                                                                               |
|----------------------------|------------------------------------------------------------------------------------|
| `index.html`               | canvas `#game`, `config.js`, `logika.js` i `game.js`; z `#ABCD` (albo `/ABCD`) gra działa jako gość w grze o kodzie ABCD |
| `config.js`                | `window.JELENIOWO_RELAY`: adres przekaźnika do gry przez internet (pusty = wyłączona) |
| `404.html`                 | GitHub Pages: `/jeleniowo-slasher/ABCD` przekierowuje do `#ABCD` (gra jako gość), inne nieznane adresy do gry |
| `przekaznik/`              | przekaźnik do gry przez internet: Cloudflare Worker + Durable Object na pokój (`worker.js`, `wrangler.toml`) |
| `logika.js`                | logika gry bez przeglądarki (~2400 linii, zmienne globalne): bohaterowie, wrogowie, fale, krainy, zderzenia, sterowanie w `sources` |
| `game.js`                  | przeglądarka (~4700 linii, jedna funkcja IIFE): rysowanie, dźwięk, muzyka, pady/klawiatura/dotyk, sieć, pętla gry |
| `testy/logika.js`          | `node testy/logika.js`: logika w pustym środowisku Node, bot przechodzi wszystkie krainy z mapy, sprawdza dźwięki i brak odwołań do przeglądarki |
| `testy/fabula.js`          | `node testy/fabula.js` (kilka sekund): cała opowieść od menu do finału, prawdziwymi przyciskami; walki pomija, każdy cel musi być osiągalny otwartymi drogami |
| `testy/druzyna.js`         | `node testy/druzyna.js` (kilka sekund): klasy pancerzy, stroje za bossów, towarzysze, sieci pająków, pożary na mapie wioski |
| `serwer.js`, `uruchom.bat` | wersja na komputer: serwer Node (tylko wbudowane moduły) na porcie 8080, bez cache, wypisuje adresy w sieci domowej, otwiera przeglądarkę; WebSocket `/ws` łączy grę z padami (też pokoje z kodem, jak przekaźnik) |
| `pad.html`                 | strona pada dla telefonu / drugiego komputera (dotyk, klawiatura, pad; bez obrazu)  |
| `README.md`                | instrukcja dla graczy: sterowanie, postacie, wrogowie, krainy                      |
| `ARCHITECTURE.md`          | ten plik                                                                           |

**Hosting:** GitHub Pages z gałęzi `main`, adres https://jamnic.github.io/jeleniowo-slasher/
(repozytorium `Jamnic/jeleniowo-slasher`). Po pushu strona aktualizuje się w 1–2 minuty.

**Wersje (tagi w gicie):** `v0.1`: gra lokalna i pady z telefonów w sieci domowej. `v0.2`: gra przez internet
(przekaźnik i kod gry) oraz nowe sterowanie na komputerze (WASD + myszka, Shift unik, spacja atak specjalny).

**Przekaźnik (Cloudflare):** w katalogu `przekaznik/` raz `npx wrangler login`, potem `npx wrangler deploy`
(konto ustawione w `wrangler.toml`; darmowy plan, Durable Objects z SQLite). Wypisany adres `https://….workers.dev`
wpisz w `config.js` jako `wss://….workers.dev`. Test bez Cloudflare: `node serwer.js` i
`http://localhost:8080/?relay=ws://localhost:8080` (pad dostaje link z tym samym `?relay=`); przekaźnik lokalnie: `npx wrangler dev`.

## Logika i przeglądarka (od v0.3)

- `logika.js` ładuje się przed `game.js` i deklaruje zmienne globalne (`state`, `players`, `enemies`, `land`, …);
  `game.js` czyta je wprost. Logika **nie może** używać `window`, `document`, canvas, dźwięku ani `localStorage`
  (pilnuje tego `testy/logika.js`). Nazwy z `game.js` nie są widoczne w logice (IIFE).
- **Efekty przez `FX`**: logika woła `SND.nazwa()`, `burst`, `addParticle`, `addText`, `fxShake`, `saveSetting`, `FX.scroll`,
  `FX.clear`, `FX.tick` (aktualizacja cząsteczek) i `FX.land(res)` (narysuj tło krainy). `game.js` podstawia pod `FX`
  prawdziwe funkcje (`SOUND`, `fxBurst`, `fxParticle`, `fxText`, `paintLand`, …). Cząsteczki, napisy i wstrząs (`particles`,
  `texts`, `shake`) są tylko w `game.js`. Nowy dźwięk: dopisz go do `SOUND` (game.js) **i** `SND_NAMES` (logika.js).
- **Kraina**: `buildLand(n)` (logika) daje przeszkody i teren z ziarna zależnego od `n`, a `paintLand(res, płótno)`
  (game.js) rysuje tło, losując dalej od `res.seed`. Ta sama kraina i to samo tło u każdego, kto zna `n`.
- **Klatka** (`frame` w game.js): `pollInput` (`inputBegin`, pady/klawiatura/dotyk/sieć, `inputEnd`), `menuKeys` (muzyka, gra
  przez internet), `gameStep(dt)` (logika), muzyka, `render`, `netTick`. Wyjątek w klatce rysuje czerwony pasek
  i zapisuje `window.JELENIOWO_BLAD`.
- Podział zrobiono skryptem (deklaracje osiągalne z `update*` i `changeDiff` → `logika.js`), a test porównawczy
  (stałe losowanie i zegar, bot, skróty obrazu co 300 klatek) dał obraz identyczny z v0.2 przez 20 000 klatek.
- Poniższy opis sekcji dotyczy obu plików łącznie (kolejność jak przed podziałem).

## Budowa gry (sekcje w kolejności)

1. **Ustawienia**: rozmiar świata 960×540 (canvas skalowany CSS-em do ekranu), `ARENA`, `MAXHP`,
   `MAXAMMO`, `ULTS` (ulty broni), czasy uniku, `COLORS` (4 kolory graczy).
2. **`HEROES`**: dane 9 postaci: Kotek Witek, Myszoskoczek Leon, Jeleń, Żabka Rzekotka, Kotka Łatka,
   Królik Archibald, Wiewiór Piotrek, Maltańczyk Ferbi, Skunks Dawid. Do `WEAPONS` trafia broń tylko pierwszych 8 (numery broni są w zapisach
   graczy), więc każdy następny bohater musi mieć `w0`; jego `shot` dostaje kolejny numer w `RANGED_NAMES`.
   Każda ma `kind` (wybiera funkcję rysującą), rozmiar, prędkość, parametry ciosu
   (`atkTime`, `atkCd`, `reach`, `arc`, `dmg`, `kb`, `style`) oraz `shot`
   (rodzaj pocisku, prędkość, obrażenia, odstęp `cd`, `pierce`, `n`, `spread`).
   Łatka to `kind: 'cat'` z flagą `rogue` (czarne futro, skórzany pancerz, opaska, sztylety).
3. **`ETYPES`**: wrogowie: hieny `grey`, `blue`, `yellow`, `red`, boss `boss` (Sęp Czarnoksiężnik),
   ptaki `gull`, `xbow`, `flamingo`, `pelican` i boss `archgull` (Arcymewa), owady `mosquito`, `dragonfly`, `spider`
   i boss `basilisk` (Bazyliszek), pustynia: `gecko` (siatka: pocisk `net` ustawia `p.netT`, spowolnienie `NET_SLOW`),
   `snake` (tarcza: `damageEnemy` blokuje ciosy z przodu z szansą `SHIELD_SNAKE`), `snakebow`, `croc` (zachowanie `pelican`)
   i `catapult` (żółw: kamień jako `hazards` `kind: 'boulder'` z miejscem startu `sx, sy`). Pole `ai` mówi, czyje zachowanie
   przejmuje wróg (`aiOf`). Sęp z bliska: tryb `claw` / `clawEnd` (uderzenie dookoła, `CLAW_REACH`). Flaga `fly` (szara mewa, komar, ważka) oznacza,
   że postać lata: omija ją `pushOut` i spowolnienie terenu. `isBossType`, `bossTypeFor(kraina)` (z tablicy `STAGES`)
   i `BOSS_NAMES`. Stałe spowolnienia: `WATER_SLOW`, `BUSH_SLOW`, `RUBBLE_SLOW`.
4. **Dźwięk (`SND`)**: krótkie efekty z syntezatora (`sfx`).
5. **Muzyka**: sekwencer z wyprzedzeniem 0,25 s, trzy proste utwory (`TRACKS`: `menu`, `battle`, `boss`) i melodie krain: `THEMES` (nuty zapisane napisami, czyta je `readTheme`), `INSTR` (instrumenty), `THEME_OF` (klucz krainy → melodia, lokacje biorą ją po `rootOf`).
   `wantedTrack` wybiera utwór, `playTheme` gra jedną ósemkę, `newBus` robi płynne przejście i echo; po powrocie w ciągu 25 s melodia gra od miejsca, w którym ucichła. Takty i akordy sprawdza test.
   Włączanie i wyłączanie kwadratem; ustawienie zapisane w `localStorage` (`jeleniowo_music`).
6. **Sterowanie**:
   - Gamepad API w standardowym układzie (0=X, 1=O, 2=□, 3=△, 4=L1, 5=R1, 6=L2, 7=R2, 9=OPTIONS, 12–15=krzyżak)
     i dwa układy klawiatury do testów na PC.
   - Każde źródło (pad albo klawiatura) to `source` z przyciskami z `BTN_KEYS`; `pressed()` wykrywa moment naciśnięcia.
   - Dotyk (telefon): źródło `touch` (zachowuje się jak pad). `onTouch` śledzi palce w `touches`; pierwszy palec na lewej
     połowie ekranu to pływająca gałka `stickT` (promień `STICK_R`), pozostałe trafiają w przyciski `TBTNS`
     (`touchBtnAt`, układ zależny od stanu gry). `pollTouch` zamienia to na `mx/my` i przyciski, `drawTouch` rysuje
     przyciski na końcu `render` oraz prośbę o obrócenie telefonu. Nic się nie pokazuje, dopóki nikt nie dotknie ekranu
     (`touchOn`), więc na PS4 nic się nie zmienia.
   - Klawiatura `kb1` z myszką (`mouse`): lewy klik atak, prawy strzał, kursor ustawia `ax/ay` względem bohatera
     przez 2,5 s od ruchu myszką; `cl/cr` zatrzaskują klik krótszy niż klatka. Telefon po dotyku udaje klik — pomijany.
   - Sieć: dwa łącza w `net.links` — `l` (sieć domowa) i `i` (internet). Źródło pada to `'net' + łącze + cid`.
     Internet: `netSetInet` (G / SHARE / BACK w Podgrodziu i pauzie) łączy się z `JELENIOWO_RELAY/ws?host&room=KOD&key=…`;
     kod (`net.room`, 4 litery bez I/O/Q/V) i klucz gospodarza (`net.hkey`) są w `localStorage`. Przekaźnik odpowiada
     `taken` (kod ma inna gra: losujemy nowy) albo `replaced` (ta sama gra w nowym oknie: stare się wyłącza).
     Kod na środku ekranu rysuje `renderCode` (gdy `net.panel`), a w pauzie link pokazuje `renderInetLine` (`inetLink`).
   - Pady Xbox: układ `standard` jest ten sam co PlayStation; `rawXbox` tłumaczy surowy układ z Linuksa (`XBOX_RAW`). `padStyle` (ostatnio używany pad)
     decyduje, czy `drawBtn` rysuje znaczki PS, czy A/B/X/Y (`XBOX_BTN`, `XBOX_NAME`). W kodzie nazwy przycisków są zawsze z PS (`x`, `o`, `sq`, `tri`).
   - **Stan gry dla gości (v0.3)**: gość (`net.guest`, strona z `#KOD`) łączy się jako pad (`/ws?pad&room=KOD&cid=…`)
     z `{t:'view', on:true}` i wysyła sterowanie wszystkich swoich źródeł naraz: `{t:'in', ss:{kb1:{…}, pad0:{…}}}`
     (gospodarz robi z nich źródła `'neti' + cid + '_' + źródło`; `bye` usuwa wszystkie źródła urządzenia).
     Gospodarz w `netTick` co 1/30 s wysyła `{t:'st', v: syncVersion(), d: encodeState(), fx:[…]}`; przekaźnik daje
     to tylko widzom (`view`). `encodeState` (logika.js) zapisuje zmienne z `SYNC_VARS`: liczby do 2 miejsc, stałe
     (np. `HEROES`, `ETYPES`, `LANDS`) jako `{$c:i}`, powtórzone obiekty jako `{$r:i}`; `decodeState` odtwarza je u gościa.
     `fx` to efekty od poprzedniej paczki (dźwięki `s`, iskry `b`, cząsteczki `p`, napisy `t`, wstrząs `k`, przewinięcie `c`,
     czyszczenie `x`), zbierane przez `netFx` w podpiętych `FX.*`. Gość nie wywołuje `gameStep`: `guestState` podmienia stan,
     rysuje tło nowej krainy (`landNo` → `buildLand` + `paintLand`), a postacie (gracze po `slot`, wrogowie i sojusznicy
     po `id`, król, wóz) przesuwa płynnie między paczkami (`guestTick`); pociski lecą dalej po `vx/vy`.
     Kłopoty (łączenie, brak gospodarza, inna wersja) pokazuje `renderGuest`. Nowa zmienna stanu w logika.js musi trafić
     do `SYNC_VARS` (sprawdza to `testy/logika.js`). Przekaźnik Cloudflare przepuszcza jeszcze klatki obrazu dla starej v0.2.
   - **Wspólny świat** (`world` w game.js): przy włączonym internecie druga wtyczka `/ws?world&room=SWIAT`. Przekaźnik nadaje `id` i rozsyła
     `{t:'w', p}` (gdzie jest drużyna: `worldPos`; `k` = c miasto, v wioska, m mapa, f walka), a `{t:'to', to, m}` przekazuje jednemu jako `{t:'msg', id, m}`.
     Dokładne miejsce idzie tylko wtedy, gdy ktoś jest obok; poza tym przy zmianie i co 10 s. Dane od obcych sprawdza `worldPeer` (inna `syncVersion` = niewidoczny).
     Zaproszenie `inv` (kod pokoju) → `yes`: `worldJoin` odkłada własną grę (`encodeState` w `net.guest.world.save`) i wchodzi jako zwykły gość, a `joinFrom` (logika.js)
     stawia go u gospodarza z jego wyposażeniem (`g` w `ss`). `worldLeave` odtwarza grę, dopisuje wspólne wygrane do `done` i wraca do Podgrodzia.
     `left` / `part` = odłącza się gość / gospodarz. Ta sama rola jest w `serwer.js` i `przekaznik/worker.js`: zmieniaj oba. Stary przekaźnik: `world.old`, działa tylko gra na kod.
     Próba lokalna: `?relay=ws://localhost:8080` w dwóch przeglądarkach (dwa profile, bo kod gry jest w `localStorage`).
   - Sieć domowa: serwer wstawia do `index.html` `window.JELENIOWO_LAN = 1`, wtedy gra łączy się z `/ws?host` (`net`,
     `netConnect`). Pady (`pad.html`, `/ws?pad&cid=…`, `cid` zapamiętany w telefonie) wysyłają stan przycisków `{t:'in', s}`
     przy każdej zmianie i co 250 ms; serwer przekazuje go do ostatnio otwartego okna gry. `pollNet` robi z tego źródła
     `net<cid>` (z zatrzaskiem krótkich stuknięć). `netTick` co 0,3 s wysyła padom ich bohatera i życie (`info` → `me`).
     Bez serwera (GitHub Pages) ta część nic nie robi.
   - Sztuczka z `history.pushState`, żeby Kółko nie działało w przeglądarce PS4 jak „wstecz”.
7. **Stan gry**: `state` przyjmuje wartości `title | pick | lobby | test | play | pause | gameover` (`title` i `pick`: menu i wybór bohatera, ustawia je `openTitle` przy starcie `game.js`; sama logika zaczyna w `lobby`). `lobby` to Podgrodzie (dawniej Jeleniowo): kraina 0 (`HOME_LAND`, układ w `HOME`),
   do której wchodzi się przez `goHome()`; `land.home` rozpoznaje ją także w pauzie. `autoPlayer` stawia bohatera (`p.auto`), którego przejmuje pierwsze
   źródło (`joinHome`). Budynki: `HOME.shops`, `p.shop` = pokój, w którym jest gracz. Wnętrza (`roomOf`, `updateRoom`, `nearItem`, `takeItem`) leżą na planszy
   dokładnie tam, gdzie stoi budynek (wymiary: `ROOM_DIM`, ściany: `ROOM_WALL`, `ROOM_SIDE`, `ROOM_FRONT`, przejście: `ROOM_DOOR`). Dla reszty świata budynek to jedna przeszkoda `townhouse` z polem `shop`; przez próg przechodzi się
   bez przeskoku (`enterShop`, `leaveShop` zmieniają tylko `p.shop`). Budynków nie ma w tle miasta: `roomPic` = wnętrze, `shopShell` = dach z fasadą, a `roofs` mówi, jak bardzo dach jest przezroczysty (otwiera go każdy gracz w środku, widzą to wszyscy).
   Do kolejki rysowania dokłada je `listShop`. Układy miast są zapisane dla dawnych małych sklepów, a rozsuwa je `roomy(M)`; `M.at(x, y)` przelicza punkt z zapisu na planszę. Zmiana układu = podbij ostatnią liczbę w `syncVersion`. Brama: `readyCount`, `gateT` → `startGame`.
   Mieszkańcy: `folk`, `updateFolk`, hasła w `FOLK_*`; goście dostają ich w skrócie (`packFolk`), rysuje `drawFolk` i `drawTalk`.
   **Wyposażenie**: `p.gear` {h, w, s, f, c} (postać, broń, dystansowa, strój, kolor; -1 = własne) → `applyGear` → `p.hero = mixHero(h, w, s)`.
   Bronie są w `WEAPONS` (0–7 z `HEROES`, 8–10 z kuźni, 11 łuk, 12 kusza, 13–16 różdżki, 17–20 z miasteczek, 21 katana: `iai` = mnożnik ciosu zaraz po uniku, 22 szabla, 24 trójząb, 23 czarna szabla z białą tarczą; `back` = drugi cios w połowie, `crush` = mnożnik na kamień i skrzynie; numerów nie zmieniać, bo są w zapisie).
   Pole `main` ('bow' | 'xbow' | 'wand') przenosi strzał pod atak; `elem` wybiera czary: `castA` (□, `p.spCd`), `castB` (△, `p.magT`), opis i czasy w `SPELLS`.
   Trwające czary: `spells` (`addSpell`, `updateSpells`, rysuje `drawSpell`), ściana ziemi to przeszkoda `spellwall` z polem `life`.
   Mieszanka ma pola bohatera, `WEAPON_KEYS` od broni i `shot` od broni albo od właściciela broni dystansowej; w paczce dla gościa idzie jako `{$h:'h,w,s'}`.
   Zapis: `gearBook` (`jeleniowo_stroj`). Rysowanie: `HERO_PARTS` (ogon, tułów, głowa) + `drawWeapon` (wg `h.wpn`) + `drawOutfit` (strój inny niż własny).
   W trakcie gry `waveState`
   to `intro | fight | clear | travel`.
8. **Gracze**: `updatePlayer` obsługuje ruch (spowolnienie z `terrainAt`, znoszenie przez fale `seaDrift`), cios, ult (□), unik i strzał.
   Strzał leci od razu po △/L1 (odstęp `p.shotCd` = `shot.cd`) i kosztuje 1 z 5 strzał (`p.ammo`). `p.stoneT`
   (spojrzenie bazyliszka) mocno spowalnia, `drawStone` rysuje kamienną skorupę.
   Dalej `playerHits` (trafienia bronią w hieny, barykady i pociski), `heroShots` z `updateHeroShots`
   oraz `damageEnemy`, `killEnemy` i `dropPickup` (serca, monety, kołczany).
9. **Wrogowie**: `updateEnemy` z zachowaniem dla każdego typu:
   - szara: stado, rzuca oszczepem, potem gryzie;
   - niebieska: szabla;
   - żółta: łuk, chowa się za barykadą (`archerSpot`);
   - czerwona: młot i uderzenie w ziemię;
   - boss: czary (pierścień kul, seria kul, przywołanie hien) i nurkowanie w locie;
   - szara mewa (`gull`): krąży (`orbit`), `wind` (linia ostrzegawcza), `dive` (szybki lot, `diveHit` pilnuje jednego trafienia), `rest`;
   - błękitna mewa (`xbow`): jak żółta hiena, ale bełty (`bolt`) z dalszej odległości i dłuższe ładowanie (`throw`);
   - flaming: jak niebieska hiena (`wind` → `strike`), topór;
   - pelikan: `wind` → `strike` halabardą (`HALB_REACH`, `HALB_ARC`), ostrzeżenie: czerwony wycinek koła;
   - Arcymewa: włócznia z muszlą (`wind` -> `thrust` z doskokiem, seria `combo`, `SPEAR_REACH`/`SPEAR_ARC`), czary w
     kolejności: deszcz kropli (`hazards` z `kind: 'drop'`), gejzery, deszcz, przywołanie szarych mew.
   - Obrona zamku: `castleTarget` daje bohatera, którego widać, albo flagę. Do flagi prowadzi `flagStep` po siatce `NAV.flag`
     (`castleFlood`: zamknięta brama i brak drabiny to droższe pola, `softList`). `updateCastle`: rąbanie bramy, stawianie drabin (`ladder.raise`), zrywanie flagi, `castleLost`.
   - komar (`mosquito`): ten sam kod co szara mewa (`case 'gull': case 'mosquito':`, zmienna `mq`), bliżej i krócej;
   - ognista ważka (`dragonfly`): trzyma dystans, `wind` → kule `fire` (od poziomu Normalny trzy), potem `rest` (wisi w miejscu);
   - pająk (`spider`): `wind` → `strike` z serią `combo` (3–4 ciosy `enemyStrike`);
   - Bazyliszek (`basilisk`): `wind` z `e.atk` = `gaze` (stożek `GAZE_REACH`/`GAZE_ARC`, ustawia `p.stoneT`), `tail`
     (krąg wokół), `spit` (wachlarz kul `poison`), `summon` (pająki i komary); potem `rest`.
   - Pradawny Wąż (`serpent`): `e.atk` = `tail` (krąg `SERPENT_TAIL`) albo `spit` (`hazards` `kind: 'venom'`, po upadku
     kałuża w `pools` z polem `life`: `terrainAt` zwraca `venom`, po `VENOM_LIFE` s znika). Ciało `e.body` ciągnie
     `updateBody`; `nearPart` daje część najbliżej ciosu lub strzału, więc trafić można w całe ciało.
   - Posiłki bossów: `BOSS_SOLDIERS`, `updateBossSoldiers`, odliczanie `bossT` (nowi dopiero, gdy poprzednich zostało mało).
   - Wóz (`updateCart`): bez nikogo na pokładzie `CART_SLOW`, z bohaterem `CART_SPEED`.
   - Lisi Legion: `makeSquad` daje każdemu bohaterowi 3 legionistów (`owner` = slot, szyk `SQUAD`); atakują w promieniu
     `SQUAD_GUARD` od niego, dalej niż `SQUAD_LEASH` najpierw wracają. Podnosi ich tylko właściciel.
   - Strach na wróble (`dummy`): cel do ćwiczeń w szkoleniu.
   - Obrona króla: `king` (obiekt z `king: true`, `makeKing`, `updateKing`, `hurtKing`, `kingLost`). Król ucieka od
     wrogów i pocisków, trzyma się drużyny i unika ścian. Na czas ruchu wrogów, pocisków i czarów `updatePlay`
     dokłada go na koniec `players` (wtedy `nearestPlayer`, ciosy i pociski działają na niego jak na bohatera),
     a potem zdejmuje. `hurtPlayer` przekazuje go do `hurtKing`. Część wrogów ma `huntKing`.
   - Tarcza Witka: `shieldBlocks`/`showBlock` (`SHIELD_ARC`), działa na pociski, nurkujące mewy i cięcia z `dmg < 2`.

   Wspólne dla wszystkich: omijanie przeszkód (`blockT`, `slideDir`) i spowolnienie terenu (`terrainAt`).
10. **Aktualizacja stanów**: `updateLobby`, `updatePause`, `updatePlay` (pociski, znajdźki, fale, przejście `travel`).
11. **Krainy**: `LANDS` to 10 krain: Królewskie Łąki, Zarzecze (dawna Rzeczka Jeleniówka), Hienowy Las, Czerwony Zamek
    (krainy hien), Góry Borsucze, Statek, Złota Dolina, Krecie Wybrzeże (flaga `gulls`: `buildWave` zamienia
    hieny na mewy według `GULL_OF`), Żabie Bagna i Czarne Moczary
    (flaga `bugs`: owady według `INSECT_OF`). Flaga `king` (Hienowy Las, Złota Dolina) = obrona króla.
    **Mapa wyprawy: `STAGES`** — jedyne miejsce, które mówi, gdzie leży kraina (`x`, `y`), skąd prowadzi do niej droga
    (`par`, dodatkowe `also`: numer albo lista, czyta je `alsoOf`) i jaki ma boss (`boss`). Numer w tablicy to `wave` i `landNo`; `key` służy do zapisu ukończenia.
    **Kraina i lokacja**: `in: numer krainy` w `STAGES` robi z miejsca lokację. `regionAt` daje lokację tylko w kole `TOWN_R` dookoła niej, a wszędzie indziej krainę; teren najbliższy lokacji należy do jej krainy (`rootOf`, `isPlace`, `placesIn`). `d` podane wprost = siła wrogów niezależna od długości drogi.
    Walki nowych krain: flagi `raiders` (Książęce Wybrzeże) i `kobolds` (Kretonia) w `buildWaveBase`; `maples` = czerwone klony (`drawTree`).
    `wide: true` = kraina bez skrzyżowania (Kretonia, Egalia, Kraina Północy, Zagórski Las, Złota Dolina, Sawanny Burz, Słoneczne Wybrzeże): `x`, `y` to miejsce nazwy, dróg nie ma, `goToMap` stawia drużynę w `wideSpot` (kawałek drogi w tej krainie). `area` = dodatkowe punkty terenu (pasmo gór Egalii).
    **Nazwy krain** są wmalowane w tło mapy po łuku (`placeLabel` szuka miejsca, rozmiaru, nachylenia i wygięcia, `labelPoint` ustawia literę, `paintLabel` rysuje); `mapName` podpisuje już tylko lokacje i rysuje chorągiewki.
    `off: true` = miejsce zdjęte z mapy (Śpiący Olbrzym, Smocze Jajo): kod i testy przygód zostają, żeby je przywrócić, usuń `off` i podaj `x`, `y`, `par`, `in`. `offMap(n)` = nie ma go na mapie (`off` albo `talk`).
    `regionAt` liczy teren z gotowej listy punktów `MAP_SEEDS`. Gęstość drzew: `DENSE` w `paintMap` (lasy gęste, reszta rzadka); pasma gór (`PEAKS`) stoją wzdłuż granic podanych par krain. Drzewa z rysunków zabudowań, które stanęłyby na drodze, są pomijane (`onRoad`). Droga (`roadPoint`) to krzywa Hermite'a: `roadTangent(n, m)` łączy w miejscu `n` naprzeciwległe drogi w pary o wspólnej stycznej, więc biegną przez nie bez załamania. `ROAD_BOW` wygina wybrany szlak (morskie).
    Biała Przystań ma wystrój Cezarei (`theme: 'coast'`), a `own: 'gull'` daje jej własnego karczmarza, kapłana, dachy i pokoje. Mieszkańcy 24 kot, 25 borsuk, 26 mewa; nowy gatunek musi mieć wpis w `FOLK_SPEED`, bez niego znika. Morze: `mapSea` (zachód i wschód).
    **Jeleniówka** (`RIVER` w `logika.js`, krzywe Béziera od źródła do morza) jest granicą krain: `westBank` mówi, po której stronie leży punkt, a `WEST_BANK` / `EAST_BANK`, które krainy mogą być tylko na jednym brzegu (`regionAt`). `riverX(y)` = górny bieg, `riverY(x)` = dolny. Mosty stawia `paintMap` wszędzie, gdzie droga przecina rzekę.
    **Najazdy** (`raids` = [{ n, t, max, lv }], `updateRaids`): krainy z `settle` (klucz w `SETTLERS`) to wioski. `raidOn(n)` = trwa najazd: `enterStage` ustawia `diff = lv` (poziom graczy czeka w `mapDiff`, `restoreDiff` w `goToMap` i `goHome`), a `stagePart = -1` daje planszę z `NIGHT_LANDS` (kopia krainy z `town`, `dark`, `night`; bandy z `VILLAGES[settle].gangs`). `winRaid` zapisuje następny poziom w `done['raid_' + klucz]`. Kolory: `RAID_COL` w `game.js`, pinezka: `drawRaidPin`.
    Bez najazdu `hamlet.calm` i `visiting()`: brak wrogów, wyjście każdą drogą (`exitAt`, `leaveByRoad`). `first: true` = za pierwszym razem porywacze (`raided(n)`, `updateHamlet`).
    **Polany** (`glades: [plansza, ile]` w `STAGES`): `stagePart` 1..ile to polany, 0 = sama lokacja. `landNow(n)` oddaje planszę obecnej części; `openGlade` otwiera wyjście (`gladeOut`), `updateGladeExit` przechodzi dalej (`nextGlade`). W wersji lokalnej (`DEBUG`) `skipGlade` przepuszcza też bez walki. Fala na polanie to `GLADE_SHARE` zwykłej. Plansza polany nie może mieć `road`, `chase`, `ship` ani `town`. Gość rozpoznaje tło po `bgKey()` (numer krainy i `stagePart`). Zamiast jednej planszy może być lista (`[[a, b, c], 3]`, `gladeLand`): tak Bazyliszek ma podziemia od drugiej części (`CELLAR_LAND`), a Cmentarzysko nocną hordę przed Liszem.
    **Połączone lochy** (`next` w `STAGES`): po ukończeniu 35 (Ruiny Uldahar) od razu zaczyna się 36 (`at: 35`, bez własnego miejsca na mapie). `missionAt(35)` oddaje 36, gdy kryształy są już zebrane, a Golem jeszcze nie; chorągiewka i twarz bossa na mapie są z `lastOf(35)`.
    **Łódki** (`boats`, `PIKE_LAND`): `terrainAt` oddaje `'float'`, ruch jak na lodzie, ale z `BOAT_GRIP`; `heroBoat` rysuje łódkę za i przed bohaterem, `drawReeds` trzciny (`slows` `reeds`), `paintPond` jezioro. Ryby `perch` i `bream` (AI `blue`) rysuje `drawFish`.
    **Cezarea** (54) i jej port (32, `at: 54` = nie ma go osobno na mapie): `missionAt(54)` oddaje port, dopóki `done.port` jest puste albo trwa najazd na Cezareę.
    **Oblężenie** (`siege`, zamek Skalne Gniazdo): `king` z `nest: true` (`makeNest`, `drawNest`), drużyny jak w bitwie z `eagle: true`. `graves` = wrogowie wychodzą spod nagrobków (`spawnPoint`), `undead`, `besiegers` = składy fal.
    Z odległości liczą się `d` i `lvl` (= 1 + 3·d); `lvl()` skaluje liczbę, życie i szybkość wrogów.
    `buildWave` mnoży wrogów przez liczbę graczy i trudność. `changeDiff` działa tylko, gdy `canChangeDiff()` (Podgrodzie i mapa).
    Przebieg: `startGame` → `goToMap` → `updateMap` (chodzenie po drogach, `walkMap`) → `enterStage` → `beginStage` → `markDone` → `goToMap`;
    `leaveStage` wraca na mapę po przegranej albo z pauzy. `done` (klucz krainy → poziom) zapisuje się w `jeleniowo_done`.
    Szkolenie na Królewskich Łąkach (tylko dopóki `done.laki` jest puste): flaga `tutorial`, stan `tut`, kroki `TUT`, `updateTut`; napisy rysuje `renderTut`.
    - Jaskinia Skarbów: `CAVE_LAND` (`cave`, `chests`).
    - Daleka północ (`ice: true` = zimowi wrogowie `ICE_POOL` i śnieg na skałach i świerkach): `PEAKS_LAND`, `WINTER_LAND`,
      `LAKE_LAND`, `SPIKES_LAND`. `wind` = kierunek śnieżycy: `windSlow()` zwalnia ruch i strzały pod wiatr, `renderSnow` rysuje. `rain` = ulewa i pioruny (`renderRain`, tylko wygląd), `hive` = jedna wyspa z ruinami gniazda (Ruiny Roju).
      Lód: `terrainAt` zwraca `'ice'` (kałuże z `ice: true` w `pools`; z `life` = ślizgawka po smoku, `iceFloor`), prędkość po lodzie `p.ix/iy`.
      `iceHit`: `frozenT` (zamrożony), `frostImm` (chwila odporności), `chillT` (spowolniony). Boss: `updateIceDragon`, w locie `e.air`.
      Rysowanie: `drawIceFoe`, `drawIceDragon`, `drawIceSpike`, `paintSnowDeco`, `paintIceLake`.
    - Podgrodzie jest też na mapie: `STAGES[HOME_NO]` (środek, `x`, `y` = 0). Wejście = `goHome()`. Królewskie Łąki mają `d: 0`, żeby szkolenie zostało najłatwiejsze; są krainą bez skrzyżowania (`wide`), a na skrzyżowaniu stoją Wielkie Mysiary (`STAGES[73]`).
    - Turniej (`FAIR_NO`), Miejska Arena (`DUEL_NO`) i Szranki (`JOUST_NO`) mają `talk: true`, więc nie ma ich na mapie: `HOSTS` (Marszałek, Lew, Byk na rynku), `nearHost`, `talkHost`, `backToHost`;
      arena (`QUESTS.duel`): `duelAs(p)` na czas ruchu bohatera, lotu strzały i czaru wstawia do `enemies` ciała rywali z innych drużyn, a `damageEnemy` oddaje cios przez `duelHurt`; poza tym `enemies` jest puste;
      szranki (`QUESTS.joust`): stan jeźdźców w `quest.k`, trafienie liczy `joustZone` i `joustHit`, tor z podzielonym ekranem rysuje `joustGround`; o Turnieju: pytanie rysuje `askBox` (wspólne z karczmarzem).
    - Bohaterowie komputera na arenie to zwykli gracze z `p.cpu` (`addBot`, `src` = `cpu0`..`cpu3`): `updatePlayer` bierze ich przyciski z `botInput` zamiast z pada, więc wszystkie bronie i ulty działają bez wyjątków. Zręczność: `BOT_SKILL[diff]`, pamięć: `duelMinds` (tylko u gospodarza). `clearField` usuwa ich przy każdym wyjściu z areny (`dropBots`).
    - Miasteczka: krainy z `home: true` i polem `map` (`HOME`, `SANDS`, `FOXTOWN`, `BARBAR`, `MOLETOWN`, `KUMAKI`, `CEZAREA`, `GOLCOWKA`; nowe składa `makeCity`). `CITY` = miasto, w którym stoi drużyna
      (ustawia je `setLand`, u gościa `setSyncState`); cały kod lobby czyta `CITY`, nie `HOME`. Towar: `wpns`, `mags`, `fits` → przedmioty w `roomOf` (skrzynia `own` = własna broń albo strój). `need` w `STAGES`: co ukończyć, żeby miasteczko się otworzyło (`townMissing`). Doświadczenie: `teamXp` liczone wprost z `done`, poziom → `heroPower`, `heroMaxHp` (`p.maxhp`).
      Wejście z mapy `goHome(numer)`, brama `startGame` wraca na mapę do tego samego miasta. Mieszkańcy: `folk` [gatunek, dorośli, dzieci], hasła `say`.
      Rysowanie: `paintHome` (Podgrodzie), `paintCity` (`theme`, kolory w `CITY_LOOK`), ozdoby `drawCityProp`, ubrania mieszkańców wg `theme` w `drawFolk`, stroje `outfitFromTown`.
    - Podziemia Uldahar (`UNDER_LAND`, flaga `under`): boss `titan` (`TITAN_*`, `roofRocks`: `hazards` `boulder` z `roof`), rysuje go `drawTitan`; kryształy ze światłem w `land.crystals`.
    - Skały: `crag` (wielościan z palety `ROCK_PAL`, kształt zależy od `v`), używają go przeszkody, brzegi krain i lecące kamienie.
    - Układ wiosek: `VILLAGE_DEF` (uprawy, kapliczka, młyn, tartak `saw`, gęstość lasu `woods`) i `layVillage`, które przy starcie układa `VILLAGES[settle]` = { `exits`, `roads`, `houses`, `fields`, `obs` }. Kierunki dróg pochodzą z `stageLinks` i `roadPoint`, więc zmiana mapy wyprawy sama zmienia drogi w wiosce. Losowanie ma stałe ziarno, a u gości i gospodarza układ jest ten sam (`VIL_OBS` w `CONST_ROOTS`). `bigLand(L)`: plansza większa niż ekran (miasto albo wioska).
      Rysowanie: `paintVillage` (ziemia i drogi), `listVillage` i `cropRow` (rzędy roślin, `CROP`), `drawChapel`, `drawWindmill`, `drawVStand`, `drawSignpost`, `renderHamletHud`.
    - Króliczówka ma w zapisach klucz `wioska`, Chomiczówka `chomiczowka`. Stan `hamlet` = { `folk`, `total`, `lost`, `max` }. `updateHamlet`: mieszkańcy chodzą, uciekają, `by` = id porywacza,
      który ich niesie; porywacz ma `carry` i idzie do brzegu (`exitFor`). `thiefStep` daje kierunek porywacza, `aroundCottages` omija domy (przeszkody z `hut`).
      Przegrana to `villageLost`. Rysowanie: `drawHamster`, `drawCottage`.
    - Sawanny Burz (`storm: true`): stan `storm` = { `t`, `n`, `tw` }. `updateStorm` najpierw ostrzega (`tw.wait`), potem tornado `tw` jedzie
      przez planszę; `tossAway` wyrzuca bohatera albo wroga (`o.toss`, lot liczy `moveToss`), wróg w locie ma `air`. Rysowanie: `drawTornado`, `renderStorm`.
    - Pościg (`chase: true`): stan `chase` = { `dist`, `speed` }. `updateChase` przesuwa przeszkody, krzaki i `pools` z polem `scroll`
      i wstawia je znów z prawej; zderzenie to `crashInto` (`p.crashT`), a nie `pushOut`. Król: `updateChaseKing`. Boss: `updateWyvern`
      (`mode`: fly, wind, dive, land, rest; `z` = wysokość, `air` = nie da się trafić). Hieny nie atakują tu króla. Rysowanie: `drawRider`
      (koń to `drawHorse` z `ride`), `drawWyvern`, `drawWyvernWarn`, `paintChaseBg`; u gościa przeszkody jadą razem z tłem (`G.rolling`).
    - Pożar w wiosce (najazd z `kind: 'fire'`, zapis `done['fire_' + klucz]`; plansza z `BERRY_LAND`: `village` + `bucket`): domy, owce i łąka działają jak w Białym Drzewie (`updateVillage`), ale bez wrogów.
      `useBucket` zastępuje `useWeapons` (`p.water`, `p.pourT`), `pourWater` gasi `slows` `fire` i zmniejsza `h.fire` domu, `updateFires` liczy
      ogniska (`village.fires`) i rzuca iskry (`spark`). Jeziorko to `pools[0]` = `village.lake`. Rysowanie: `drawBucket`, `drawVillager`, `drawLakeHint`.
    - **Jeleniowo** (`TOWN_LAND`, flaga `town`): miasto 1960×1420. `buildLand` ustawia granice `ARENA` na rozmiar krainy.
      Kamera `cam` (stan, liczy `moveCam` z prostokąta wokół graczy; `clampToView` nie wypuszcza nikogo z ekranu);
      w innych krainach `cam` = 0,0. Układ miasta w stałej `TOWN` (domy, drzewa, miejsca band), więc w paczce dla gościa
      idą tylko numery stałych. `makeTown` dzieli kolejkę wrogów na bandy, `updateTown` wystawia bandę tuż poza ekranem,
      a budzi ją `wakeGang` (`e.awake`). Droga między domami: siatka `NAV`, `navFlood` (fala od graczy), `townStep`,
      `seeInTown` (czy dom nie zasłania). Goście dostają tylko wrogów z okolicy ekranu (`syncEnemies`), reszta: `town.gangs`.
      Rysowanie: `paintTown` raz maluje miasto do `bg` i ciemność z dziurami światła do `townDark`; `drawBandit`, `renderTownHud`.
    - Pustynia (`desert`: wrogowie według `DESERT_OF`, `catapults`): `DESERT_LAND` (wydmy: `slows` `kind: 'dune'`, `DUNE_SLOW`),
      `OASIS_LAND` (jeziorko: `pools` z `lake: true`, palmy `palm`), `CANYON_LAND` (`canyon`, świnie `pigs`: skały u góry i u dołu,
      murki `stonewall` jako osłona strzelców, flaga `shooters` = trochę wężów-łuczników).
    - Białe Drzewo: `dark` (noc) i `flames`: płomienie to `slows` `kind: 'fire'` (`fireAt`); parzą graczy w `updatePlayer`
      i wrogów w `updateEnemy`. W `renderDark` świecą płomienie, płonące domy, łąka i drzewo (`darkExtraLights`).
    - Statek (`boarding`): dwa statki, wymiary w `SHIPS` (morze `y0..y1`, kładki `planks`). Morze to przeszkody `gap` (nie
      rysowane, pociski przelatują). `boardTarget` prowadzi wrogów przez kładki (z kolejką przy wejściu: `e.plank`), strzelcy
      zostają na swoim statku. Rysowanie: `paintShips` (tło) i `drawShipGap` (fale).
    - Żabie Bagna: `pools` (elipsy; `poison` = jadowita, parzy w `updatePlay`), przeszkody `willow` i `mushroom`.
    - Czarne Moczary (`marsh`): `islands`; poza wyspami `terrainAt` zwraca `swamp` (spowolnienie 0,6).
    - Ruiny (`ruins`, `dark`): kolumny `column`, skrzynie `chest` (do rozbicia, w środku skarb). `renderDark`
      zaciemnia świat osobnym canvasem `darkCv` z dziurami światła wokół bohaterów (pochodnie), kul ognia i strzał;
      na wierzch rysuje pochodnie, oczy bazyliszka i ostrzeżenia przed jego atakami.
    - Obrona zamku (`isCastle`, `CASTLE_LAND`): duża plansza (`town: true`, ale `town` = null), układ w `CASTLE`. Murki `parapet` (`CASTLE.walls`) mają przerwy
      na drabiny i schody; `castle` = { `gate`, `ladders`, `flag` }, a `open` znaczy, że da się przejść. Prostokąty do rozbicia mają `breakable`.
      Żołnierze to `allies` z `st` ('idle' | 'follow' | 'post') i `grp`: `makeGuards`, `guardOrder`/`giveOrder` (□), `updateGuards` (idą śladem bohatera `TRAIL`). Bitwa używa `updateAllies` i `land.battle`.
    - Duże plansze (`townMap`): miasto, `MINE`, `PORT`, `ULDAHAR`, `CASTLE`, `HOME`. `updateViews`: wspólna kamera najpierw się oddala (`VZ`, najwyżej do `ZOOM_OUT`; widok mieści `VW` × `VH` świata),
      potem ekran się dzieli (`cutPoly`, `drawViews`, `drawSeams`). Miejsca grupek na ekranie (`viewSpots`) przesuwają się najwyżej `SPOT_SPEED`, a przy zmianie grupek widok dopływa (`ex`, `ey`), więc linie nie skaczą.
      Rysowanie na dużej planszy musi używać `VW`/`VH`, nie `W`/`H`.
    - Przeszkody w `obstacles`: prostokątne mają pole `w` (barykada, skrzynia: da się rozbić, nie zatrzymują pocisków),
      okrągłe mają `r` (drzewo, drzewo owocowe `fruittree` z polem `fruit`, kamień, beczka, maszt, kretowisko).
    - `slows`: krzaki (`bush`, rysowane z sortowaniem po `y`) i kamyki (`rubble`, w tle) tylko spowalniają.
    - Krecie Wybrzeże: `sea` i `seaT`; `updateSea` liczy wysokość fali (`surgeAt`, okres `SEA_PERIOD`) i `drift`,
      `shoreY` daje linię brzegu, `drawSea` rysuje morze co klatkę.
    - `buildLand(n)` losuje teren deterministycznie z ziarna zależnego od numeru krainy: drzewa, kamienie,
      strumyk z mostem i barykady. Rysuje tło do osobnego canvasu `bg` tylko raz na krainę.
    - `pushOut` odpowiada za kolizje, `projectileBlocked` zwraca przeszkodę, która zatrzymała pocisk.
    - Chodzenie po mapie: drużyna jest na drodze z `travelFrom` do `travelSel`, `travelPos` jednostek od początku (stoi przy miejscu, gdy oba numery są równe). `roadPoint` daje punkt
      krętej drogi, `travelPoint` miejsce drużyny, `regionAt` krainę pod punktem (najbliższe miejsce z falistą granicą; lokacja to tylko koło `TOWN_R`), `travelLand` krainę, w której stoją. `crossTurn`: skręt do `CROSS_R` jednostek przed skrzyżowaniem i za nim.
      X: `travelGo`, potem `travelOutT` i `enterStage(travelLand())`. `goToMap(n)` zostawia drużynę w pół drogi, a `goToMap(n, true)` stawia ją przy miejscu n.
    - `renderTravel` rysuje mapę: tło raz w `paintMap` (`mapCv`, powiększone `MAP_Z` razy). Kolory i roślinność krain: `MAP_LOOK`; zabudowania: `MAP_PLACE` (oba według `key` ze `STAGES`, nowa kraina
      potrzebuje wpisu w obu); morze: `mapSea`; drużyna na morzu płynie łódką (`drawParty`). W rogu `renderMiniMap`, na dole `renderStagePanel` (opis, siła, trudność).
    - Pogoda na mapie wynika tylko z `time` (nic nie jest zapisywane ani wysyłane gościom): `STORMS` = [kraina, `rain` / `storm` / `snow` / `sand`, promień, okres w sekundach, przesunięcie, dx, dy], `stormsNow` liczy, co teraz widać, `drawWeather` rysuje. Chmury nad drużyną i osadami są przejrzyste (`skyClear`).
      Drzew nie ma w tle: funkcje `mTree`, `mFir` itd. w czasie `pickTrees` zapisują się do `mapTrees` (`windTree`), a `drawMapTrees` rysuje je pochylone wiatrem (`gustAt`). Dlatego nazwy krain (`paintLabel`) też są rysowane co klatkę, nad drzewami.
      Flagi krain: `FLAGS` (`draw` maluje obrazek 180 × 120, `regs` = krainy, `at` = gdzie stoi maszt), `wavingFlag` faluje płótnem, `drawBigFlag` pokazuje flagę krainy w lewym górnym rogu.
12. **Rysowanie**: pomocnicze (`circle`, `ellipsePath`, `text`, ikony przycisków PS), postacie
    (`weaponPose`, `drawBlade`, funkcje każdego bohatera), hieny (humanoidalne: tułów, 2 nogi, 2 łapy, irokez,
    broń wg typu), sęp (`drawVulture`), pociski (`drawProjectile`, `drawHeroShot`), sceny
    (`renderWorld` sortuje obiekty po `y`, potem `renderHUD`, `renderLobby`, `renderPause`, `renderGameOver`).
13. **Pętla**: `frame()` co `requestAnimationFrame` odczytuje wejście, robi update według stanu, gra muzykę
    i rysuje (`render`). Błędy są łapane i pokazywane na ekranie.

## Jak testowano (poza PS4)

**`node testy/logika.js`** (w repozytorium) — uruchamiaj po każdej zmianie logiki. Szybciej: osiem części naraz, `node testy/logika.js 1` … `8`
(1, 2, 5, 6: krainy na zmianę, 3: miasteczka, 7: przygody, 8: wioski, 4: pozostałe).

Starsze skrypty pomocnicze leżały w folderze tymczasowym sesji, poza repozytorium, i mogły już zniknąć. Opis, żeby dało się je odtworzyć:

- **Symulacja bez przeglądarki (`sim.js`)**: Node, udawany DOM i canvas oraz 4 wirtualne pady z botami,
  które chodzą, atakują, ładują strzały i robią pauzę. Gra przechodzi dziesiątki tysięcy klatek; test pilnuje,
  żeby nie było wyjątków, i wypisuje stan (fala, kraina, HP, strzały, boss).
- **Podglądy PNG** przez `@napi-rs/canvas`: menu, każda kraina, mapa wyprawy, arkusze póz hien, sępa i bohaterów
  (kierunki, cios, ult, ładowanie).
  Arkusz ptaków: 7 typów × 6 póz (4 kierunki, `wind`, atak).
- **Skoki do krain**: symulacja z funkcjami `__jump(fala)`, `__god()` (nieśmiertelni gracze) i `__killAll()`;
  sprawdza, czy każda kraina mew da się ukończyć bez utykania wrogów za skałami (70–100 s z losowymi botami).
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
12. Grzywy hien rysowane za uszami i pod hełmem. Rzeka mocniej spowalnia, nowe krzaki spowalniają.
    Mewy po pokonaniu Sępa (szara ze sztyletem, błękitna z kuszą, flaming z toporem, pelikan z halabardą),
    boss Arcymewa z magią wody, 4 nowe krainy: Mewie Skały, Statek, Złota Dolina, Krecie Wybrzeże.
13. Obrona zamku co trzecią wielką bitwę (mur, brama, drabiny, flaga). Tarcza Witka blokuje więcej,
    szable Leona wygięte w drugą stronę, szpada Rzekotki przesuwa się w pchnięciu zamiast się wydłużać.
    Arcymewa walczy włócznią z muszlą i zrzuca deszcz kropli z nieba (już nie kopiuje Sępa).
14. Debug: skok między krainami L1 / R1 (później zastąpiony wyborem krainy na mapie wyprawy).
15. Poziomy trudności `DIFF` (`diff`, `changeDiff`, `scaleQueue`): L2 / R2 w każdym stanie gry; skalują życie, szybkość
    i liczbę wrogów, a na łatwych część ciosów tylko odpycha (`soft`), na bardzo trudnym czasem bije za 2 (`hard`).
16. Wybór krainy na mapie wyprawy (lewo / prawo, X). Wspinaczka po drabinach widoczna przed murem, rozbita brama
    bez szarego bloku, oczy ptaków widoczne z boku. Strzał znów bez ładowania (z limitem strzał), krety zniknęły.
17. Owady (komar, ognista ważka, pająk), boss Bazyliszek w ciemnych ruinach, krainy Żabie Bagna i Czarne Moczary,
    obrona króla w Hienowym Lesie i Złotej Dolinie.
18. Sterowanie dotykiem na telefonie: gałka pod lewym kciukiem, przyciski pod prawym, pauza i trudność w rogu.
19. Wersja na komputer z graniem przez sieć: `serwer.js` z WebSocketem, `pad.html` jako pad na telefonie lub drugim
    komputerze, podgląd obrazu gry na padzie.
20. **v0.2**: gra przez internet (przekaźnik Cloudflare, pokoje z 4-literowym kodem, link `…/KOD`), sterowanie
    na komputerze WASD + myszka, Shift unik, spacja atak specjalny; to samo na padzie w przeglądarce komputera.
21. **v0.3 (w toku)**: logika w osobnym pliku `logika.js` bez przeglądarki, efekty przez `FX`, `buildLand`/`paintLand`,
    test `testy/logika.js`. Zamiast obrazu przez sieć idzie stan gry: gość otwiera link z kodem i rysuje grę u siebie
    (`encodeState`/`decodeState`, płynne przesuwanie postaci); pad nie pokazuje już obrazu.
    Bohaterowie mają ręce, ostrza mają jasną i ciemną połówkę. Białe Drzewo nocą z płomieniami, które parzą; bitwa
    z dwa razy większą hordą; na wozie strzały bez końca; Sęp bije z bliska. Nowe krainy: Pustynne Piaski, Oaza,
    Kamienny Wąwóz, z gekonami, wężami w złotych zbrojach, krokodylami i żółwiami z katapultami.
    Nowy bohater Maltańczyk Ferbi (`maltese`, `drawHeroHalberd`). Broń dwuręczna: każda ręka z innego barku (`drawTwoArms`),
    wolna ręka przy broni jednoręcznej (`drawFreeArm`). Ostrza toporka i halabardy są po stronie rosnącego kąta (kierunek cięcia).
    Statek zamieniony w abordaż dwóch statków; ikony bossów na mapie wyprawy pokazują twarze (`BADGE_HEAD`).
22. **v0.4 (w toku)**: mapa wyprawy zamiast jednej linii (`STAGES`), szkolenie na Królewskich Łąkach, Jaskinia Skarbów
    z Pradawnym Wężem, zapis ukończonych krain z poziomem trudności, trudność zmieniana tylko w menu i na mapie,
    liczba wrogów razy liczba graczy. Daleka północ: Jagódkowo, 4 zimowe krainy i Lodowy Smok. Jeleniowo z kamerą i bandytami. Klawisze komputera obok przycisków pada
    (`hint`: `KEY_OF`, `drawKey`). Każdy ma 3 legionistów, bossom przychodzą posiłki, wóz sam toczy się powoli. Kamienny Wąwóz zajęły świnie, a mewy i hieny już się nie mieszają (poza Zamkiem Jeleniowo).
23. **v0.5 (w toku)**: zamiast menu miasto Jeleniowo, po którym się chodzi: fryzjer, zbrojmistrz, łuczarz, krawiec, brama na wyprawę, mieszkańcy
    z hasłami, kod dla kolegów na środku ekranu. Broń i strój niezależne od postaci. Dawna kraina „Jeleniowo” to „Napad na Jeleniowo”. Pady Xbox.
    Sawanny Burz z tornadem i Pościg: jazda na koniach, Wiwerna goni króla.
    Lobby nazywa się Podgrodzie i leży na środku mapy, Królewskie Łąki zaczynają drogę w prawo, a nad nimi jest Wioska chomików.
24. **v0.6**: Kopalnie Złotoryi, Port w Cezarei, Na Morzu (`ship`), Głębina z Krakenem, Ruiny Uldahar (`town.gems`), podzielony ekran na dużych planszach.
    Nowy Zamek Jeleniowo z murem dookoła i żołnierzami do rozstawiania. Kowal zamiast zbrojmistrza, łuk i kusza jako broń główna, Wieża Maga z czterema różdżkami.
25. **Po v0.6**: Skunks Dawid (`skunk`, `broccoli`, pocisk `stink`), Jagódkowo z gaszeniem pożaru wiadrami, nowy układ południa mapy, Podziemia Uldahar z Magicznym Golemem, skały z płaskimi ściankami.
    Cztery miasteczka ze sklepami (Castelvetrano, Lisia Huta, Wioska Barbarzyńców, Kretowisko), bronie i stroje podzielone między miasta, 4 nowe bronie i 7 strojów.
    Doświadczenie i poziomy drużyny, wnętrza budynków (karczma, kuźnia, łuczarz, krawiec), świątynie zamiast wież maga, miasteczka zamknięte do czasu przejścia okolicy.
    Siedmioro nowych bohaterów (numery 9–15), katana i szabla. Karczma w każdym mieście: `heroes` = kto w niej siedzi; życie karczmy (`tavern`: karczmarz, dania, rozmowy) liczy się z zegara w game.js, bez stanu i bez sieci.
    Czarna Pantera Punia (numer 16, `panther`): broń 23, biała tarcza w `drawShield`, hełm z nosalem w `pantherParts`.
    Niedźwiedź Piter (numer 17, `bear`): broń 10, strój 5, rysuje go `bearParts`.
    Chomiczka Agata (18, `hamster`): broń 16, strój 2; włosy to `longHair` i `hairLocks` z kolorami `DARK_HAIR` (Ala ma `PUMA_HAIR`).
    Pies Antek (19, `dog`): broń 24, strój 1; szalik Wisły Kraków (`wislaScarf`) rysuje się razem z głową, więc widać go przy każdym stroju.
    Ulty: `ULTS[numer broni]` = nazwa, rodzaj (`spin`, `dash`, `stab`, `guard`, `shoot`, `slam`), czas, przerwa i siła. `startUlt` zaczyna, `ultStep` prowadzi go co klatkę,
    `playerHits` liczy trafienia. Pola gracza: `spT`, `spDur`, `spK`, `spA` (kierunek), `spN` (które trafienie), `guardT` (mur tarczy). Nowa broń poza różdżką musi mieć wpis w `ULTS` (pilnuje test).
    Rysowanie: `weaponPose` i `drawSwoosh` (broń), `drawUltFx` (poświata), `drawBackGear` (broń na plecach), `drawCast` (żywioł na bohaterze przez `castT`).
    Wielkość bohatera (`size`, tabela `SIZES`): serca, unik (`dodging`), rozpęd (`ramHits`) i celność (`steadyAim`). Okrzyki wrogów: `SHOUTS`, `updateShouts`, dymek `e.say`.
    Sześć przygód (krainy z `quest:`): cały stan w `quest` (jest w `SYNC_VARS`), zasady w tabeli `QUESTS` (`make`, `step`, `hands`, `clamp`, `nav`, `pace`, `spot`, `end`), rysunki w tabeli `QDRAW` w game.js (tło, ziemia, wierzch, paski).
    Nocny Pociąg: tor `TRACK` (odcinki z `TRACK_SEGS`, zapętlony), `trackAt(s)` punkt toru, `trainPoses(s)` położenia wagonów, `carXY` / `carLocal` przelicza wagon ↔ ekran; bohater w układzie wagonu jedzie razem z nim. Kamera: `trainCam`.
    Kuchnia Szopa ma w `STAGES` pole `talk: true` (`KITCHEN_NO`): nie ma jej na mapie ani w `stageLinks`. Zaczyna ją `talkKeeper` (`p.askT` = trwa rozmowa), a `goToMap` odsyła drużynę do karczmy (`backToTavern`). Karczmarz chodzi według `roomT` (zegar gospodarza, w `SYNC_VARS`), miejsce liczy `keeperPos`.
    Kapłani w świątyniach: tabela `PRIESTS` w game.js, liczeni z zegara, bez stanu i bez sieci. `DEBUG` (gra z własnego komputera) otwiera miasteczka.
26. **v0.7**: mapa wyprawy z drogami, zabudowaniami i podziałem na krainy; swobodne chodzenie i walka w każdym miejscu drogi. Oddalanie kamery przed podziałem ekranu i spokojniejsze linie podziału.
    Do budynków wchodzi się bez X (idąc w drzwi). Szczupły Wilczur Jurek.
    Nocny Pociąg na krętym torze, azteckie Kumaki, kamienice w Kretowisku, Złoty Zamek, trzy nowe lasy, poziom trudności pod nazwą krainy, kuchnia po rozmowie z szopem.
27. **Po v0.7**: krainy z lokacjami, Jeleniowo tuż obok Podgrodzia (kamienice za murem i drewniane domy: `tenement`, `woodHouse`), nowe krainy Jeleniowy Las, Książęce Wybrzeże i Kretonia, nowe miasta Cezarea (`theme: 'coast'`) i Golcówka (`theme: 'golc'`, `pierHouse`), mieszkańcy 19 wydra i 20 golec, stroje 29–32. Mewie Skały to teraz Góry Borsucze.
    Potem: małe wioski z najazdami (Świniary, Szpakowo, Leśnowo, Złotkowo), Dolina Kurhanów z Cmentarzyskiem i Kryptą Smoka (`updateBoneDragon`), Egalia z Orlą Przełęczą (dawny Kamienny Wąwóz) i zamkiem Skalne Gniazdo, Kraina Północy, Zagórski Las (dawna Droga na Zagórzu), Czerwone Piaski (dawne Pustynne) pod Sawannami, Złotoryja na skrzyżowaniu Kretonii połączona z Cezareą. Mieszkańcy 21 świnka, 22 szczur, 23 złoty pies.
    Budynki w miastach nie otwierają się już na osobnym ekranie: stoją na ulicy w prawdziwej wielkości, z ciasnymi wnętrzami pod znikającym dachem.
    Duże wioski z uprawami i drogami jak na mapie, Wielkie Mysiary, Króliczówka (na miejscu Chomiczówki) i Chomiczówka (na miejscu Turnieju), Marszałek Nosorożec w Podgrodziu. Ptaki mają skrzydła i ptasie nogi (`birdWing`, `birdLeg`, `birdBill`). Mieszkańcy 27 mysz, 28 nosorożec.
    Przebudowana mapa na północy i zachodzie: skrzyżowanie dawnych Czarnych Moczarów należy do Żabich Bagien (`STAGES[13]`), a Kumaki stoją na ich starym skrzyżowaniu; Czarne Moczary i Góry Borsucze są `wide`. Nowa kraina Krecie Wzgórza (74, `wzgorza`) i wioska Grabno (75, `grabno`, mieszkańcy 29 świstak). Brzeg Kretonii jest prosty (`mapSea`), mosty stoją wszędzie, gdzie rzeka przecina drogę (`FLOW`).
    Morze Księżycowe (dawniej Na Morzu, `SEA_NO`): `regionAt` oddaje mu całą wodę na zachodzie (`mapSea`, teraz w `logika.js`). Brzegi mają pasek piasku. Jeleniówka zaczyna się w górach pod Śnieżnymi Szczytami. Zimowy Las (24) ma `off: true`: jego miejsce zajęła Wioska Barbarzyńców. Hienowy Las (7) ma skrzyżowanie na drodze Szpakowo–Mruczki, a z niego ścieżka w prawo prowadzi do Czerwonego Zamku. Leśnowo stoi na dawnym miejscu Jagódkowa i robi meble (`planks`), Jagódkowo jest bliżej Cezarei.
    Kolorowe pinezki i nocne najazdy na wioski, polany przed lokacjami i bossami, gładkie drogi, Grzybowy Las w Żabich Bagnach, Cezarea połączona z portem, Biała Przystań nad samą wodą. Jeleniówka jest granicą między Kretonią i Górami Borsuczymi a Mewimi Skałami (`riverY`, `NORTH_BANK`, `SOUTH_BANK`), z dużymi górami na południowym brzegu.

    Jezioro Szczupaka (76, `szczupak`), Lisz (`updateLich`), Królowa Os w Ruinach Roju (`updateWaspQueen`, roje `wasps` jak `bees`, `isSwarm`), Pampa (`updatePampa`) w Pajęczej Sieci (77, `WEB_LAND`; klejące miejsca to `slows` `web`, trzymają przez `p.rootT` z `p.rootK = 'web'`), schody z bagien do lochów (`STAIRS_LAND`, `gladeExit`, `paintStairs`), Wiedźma Kaczka (`updateWitch`, `witchDodge`; `p.frogT` żabka, `p.rootT` korzenie, pocisk `bees` skręca w `steerBees`) w Chatce Wiedźmy (49, `WITCH_LAND`, klucz `grzybowylas` bez zmian) i grzyboludki (`SHROOM_FOLK`, `drawShroomer`). Brzozowy Las to teraz Stary Las (klucz `brzozowylas` bez zmian, przeszkoda `hollow`), a oba Uldahary to jeden loch w tym lesie. Egalia jest niebieska, otoczona górami (`PEAKS`, para `[64, 0]`) i ma dolinki (`valleys`); wzgórza na mapie rysuje `mMound` (półkola), a góry `mHill`.
    Czerwony Zamek (`czerwonyzamek`, `land.redcastle`, 4 części: `paintRedCastle`, `drawThrone`) zamiast Obozu Hien; gawrony (`drawRook`), berserk i płomienna tarcza, przewracanie (`knockDown`, `drawFalling`), pożary jako drugi rodzaj najazdu.
    **Sołtysi**: tabela `CHIEFS` (wioska, boss, nagroda, prośba) jest jedynym miejscem z zadaniami. `talkChiefs` (X przy `VILLAGES[k].chief`), stan w `done['sol_' + wioska]` (0 = przyjęte, 1 = nagroda), `chiefPrize` w `markDone`. Nowa wioska potrzebuje wpisu (pilnuje test).
    **Warsztat** (`JELENIOWO`, sklep `bob`): `missionAt(21)` oddaje spokojne miasto (82) po wygranej nocy. Bronie 25–34 mają zachowanie zwykłych broni z `WPN_BASE` (`wpnBase`), a własny wygląd w `drawWeapon` i siłę w `WEAPONS`; zbroje 33–35: `FIT_HP`, `BONE_FIT`, `WYVERN_FIT`.
    **Zasada poziomów**: `gateOf(n)` = kraina, od której zależy lokacja, `gateLevel`, `gateShut` (blokuje X w `updateMap`; `startRaid` obniża do niej `lv`).
    **Orla Perć** (89) i **Kamienna Świątynia** (90), na północ od Skalnego Gniazda. Krainy z `flight` (`{ peaks, firs, clouds, hi }`) to widok z boku: stan `flight` (`dist`, `speed`, `items`), `makeFlight`, `updateFlight`, a latawiec bohatera to `flyKite` (`p.vz`, `p.flapT`). Góry i drzewa są w `flight.items`, nie w `obstacles`; zderzenia sprawdza `flightHit`. Chmury to `slows` z `kind: 'cloud'`. `rollItems()` podaje, co jedzie razem z tłem (Pościg i lot), z tego korzysta też gość. Tło rysują `paintSkyBg` i `drawFlightBack`. Bossowie: `updateGreenDragon`, `updateSkorpena`. Gargulec ma tryb `statue`. Opcje krain: `temple`, `halls` (kolumny), `statues` (posągi `gstatue`), `deco: 'temple'`.
    **Mubia** (85) z Piramidą (86, `updatePharaoh`) i Mastabą (87, `updateGoldGolem`): kraina `tomb` w `buildWaveBase`, `updateIrbis` (podmuch i `hasteT`). Nagrody w `CHIEFS` z `free: true` nie potrzebują sołtysa. Skalne Gniazdo (65, `EYRIE_NO`) to miasto, a oblężenie (88, `SIEGE_NO`) jest tylko najazdem. Rzeka **Mil**: `MIL`, `milX(y)`, brzegi `MIL_WEST` / `MIL_EAST`, delta `inDelta`. Szlaki morskie zaczynają się na pomostach (`PIERS`, `seaLink`); wioska z `port` ma brzeg `shore`, pomosty `piers` i wyjścia `sea: true`.
    **Bezczynność**: `updateIdle` liczy `p.idleT`; po `IDLE_MAX` sekundach bez wejścia gracz odchodzi (`dropPlayer`), a ostatni na wyprawie dostaje pauzę. Pomija `auto`, `cpu` i leżących. Ostrzeżenie: `renderIdle`.
    **Morze Gwiazd** (81) i Majorka (79) z portem Can Picafort (80): `southShore(x)` to brzeg na południu, `isIsle` obrys wyspy. Szlaki wygina `ROAD_BOW`; test pilnuje, żeby nie szły po lądzie. Wioska z `port: true` w `VILLAGE_DEF` dostaje zatokę (`paintHarbor`, przeszkoda `harbor`, której nikt nie rysuje osobno). Dżinn: `updateDjinn`, `drawDjinn`, `hazards` `geyser` i `flame`.

- **v0.9**: opowieść. Sekcja „Opowieść” w `logika.js`: `CHAPTERS` (co się otwiera, kwestie króla, cele, relacja), `story` = `{ch, g, v, n}` albo `null` (wolna wyprawa), `scene` = trwająca rozmowa (zatrzymuje grę w `updatePlay` i `updateLobby`), `menu` = stan `title`/`pick`; wszystkie trzy są w `SYNC_VARS`.
  Zapis: `jeleniowo_fabula` z własnym `done`, a wolna wyprawa zostaje w `jeleniowo_done`; zapisuje je tylko `saveProgress`. `storyOpen(n)` zamyka krainy także przy `DEBUG`: pytają o nią `mapNeighbor`, `updateMap`, najazdy i rysowanie mapy (`mapFog`, `goalMark`). W opowieści `townMissing` nie działa, a `gateOf` pilnuje tylko bossów.
  Sala Tronowa to miejsce 91 (`tron`, quest `throne`), wchodzi się tam przez `missionAt(20)`. Burmistrzowie: `CITY.mayor` w każdym mieście (wyliczany), tylko w opowieści; w wioskach mówi sołtys. Nowy rozdział = wpis w `CHAPTERS`, potem `node testy/fabula.js`.
- **Po v0.9**: klasy pancerzy (`FIT_CLASS`, `wears`) i stroje za bossów (`FIT_NEED`, `fitMissing`); towarzysze z karczmy (`recruit`, `p.mate`, `p.cpu`, przy `noMates` czekają w `bench`);
  pożary na prawdziwej mapie wioski z balią (`FIRE_LANDS`, `buildFire`, przeszkoda `tub`); pająki rzucają sieć (`mode 'web'`, `p.netW`); ruch ust (`mouth`, `mouthNow`, `MOUTH`).

## Znane problemy i plany

- **Gra mocno muli w przeglądarce PS4 (oprogramowanie 14).** PKG nie jest rozwiązaniem: oficjalny wymaga licencji
  Sony, domowy wymaga jailbreaka, a gra HTML w PKG i tak działałaby na tym samym silniku przeglądarki.
  Plan optymalizacji:
  1. licznik FPS do pomiarów na PS4;
  2. tryb 30 klatek (rysowanie co drugą klatkę, logika bez zmian);
  3. mniejsza rozdzielczość rysowania (np. 640×360), skalowana do ekranu;
  4. postacie i hieny rysowane raz do pamięci w kilku pozach, a potem tylko wklejane;
  5. lżejsze efekty: HUD odświeżany tylko przy zmianie, napisy bez obrysu, mniej cząsteczek, bez poświat
     (`createRadialGradient`). Najcięższa jest ciemność w ruinach (`renderDark`: drugi canvas i gradienty co klatkę).
  - Szybka diagnoza: wyłączyć muzykę (□ w pauzie) i sprawdzić, czy przestaje mulić.
- **Sprawdzone na PS4 (oprogramowanie 14): przeglądarka nie przekazuje padów do strony.** Przyciski obsługują
  samą przeglądarkę (trójkąt: wpisywanie adresu, kwadrat: pełny ekran, kółko: anuluj), a gra widzi tylko menu.
  Na PS4 w przeglądarce nie da się więc grać padami. Rozważane wyjścia: komputer lub laptop podłączony
  do telewizora z padami DualShock 4 (Chrome/Edge obsługują Gamepad API) albo telefony jako kontrolery
  przez `serwer.js` i WebSocket.
