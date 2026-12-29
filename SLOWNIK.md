# Słownik Jeleniowo Slash

Wspólny język do rozmów o grze: gdy któreś z nas pisze „Loch" albo „Polana", chodzi dokładnie o to, co jest tutaj.
Nazwy ze słownika piszemy wielką literą. W nawiasach `tak` są nazwy z kodu.

## Jak to się układa

```
Mapa wyprawy
└── Kraina                      np. Czarne Moczary
    ├── walka w Krainie         X w dowolnym miejscu drogi
    └── Lokacje
        ├── Wioska              Wydarzenia: Najazd, Pożar, Porwanie
        ├── Miasto              zmiana Bohatera i wyposażenia; Wydarzenie: Napaść
        ├── Loch                Polana → Polana → (Polana) → Boss
        └── Przygoda            jedno zadanie z własnymi zasadami
```

## Świat

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Mapa wyprawy** | Mapa całego świata. Drużyna chodzi po niej Drogami i wybiera, gdzie wejść. | `STAGES`, `updateMap` |
| **Kraina** | Obszar na Mapie wyprawy z własnym krajobrazem, wrogami i muzyką. Leżą na nim Lokacje. W samej Krainie też się walczy: X w dowolnym miejscu poza Lokacją. Jest ich 26. | wpis w `STAGES` bez `in` |
| **Lokacja** | Miejsce w Krainie, do którego można wejść. Ma jeden z czterech rodzajów: Wioska, Miasto, Loch albo Przygoda. | wpis z `in: numer Krainy` |
| **Droga** | Połączenie między miejscami na Mapie. Drogą przez morze jest **Szlak morski** między portami. | `par`, `also`, `roadPoint` |
| **Podgrodzie** | Miasto startowe i dom Drużyny. | `HOME_NO`, stan `lobby` |
| **Sala Tronowa** | Miejsce w Królewskim Zamku, gdzie Król zaczyna i kończy Rozdziały Opowieści. | `TRON_NO` |

## Rodzaje Lokacji

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Wioska** | Mała osada z Mieszkańcami, polami i Sołtysem. Na co dzień spokojna, można ją zwiedzać. Dzieją się tu Wydarzenia: Najazd, Pożar, Porwanie. | `settle`, `hamlet` |
| **Miasto** | Większa osada z Karczmą i sklepami, w której zmienia się Bohatera, broń, strój i kolor. Zwykle bez walki, ale w niektórych zdarza się Napaść. | `home: true`, `CITY` |
| **Loch** (dungeon) | Seria Polan zakończona walką z Bossem. Nie musi być pod ziemią: Pościg i Orla Perć to też Lochy. | `glades` + `boss` |
| **Przygoda** | Lokacja z jednym zadaniem i własnymi zasadami, która nie jest Wioską, Miastem ani Lochem. | różnie, część w `QUESTS` |

**Wioski (13):** Jagódkowo, Leśnowo, Króliczówka, Chomiczówka, Szpakowo, Wielkie Mysiary, Świniary, Złotkowo, Mruczki, Borsukowo-Zdrój, Grabno, Selinunte, Can Picafort.

**Miasta (11):** Podgrodzie, Jeleniowo, Castelvetrano, Lisia Huta, Wioska Barbarzyńców (mimo nazwy to Miasto), Kretowisko, Kumaki, Cezarea, Golcówka, Biała Przystań, Skalne Gniazdo. Jeleniowo jest inne niż reszta: zamiast zwykłych sklepów ma Warsztat Bobra Benjamina.

**Lochy (18):**

| Loch | Kraina | Polany | Boss |
|---|---|---|---|
| Czerwony Zamek | Hienowy Las | 3 | Sęp Czarnoksiężnik |
| Pościg | Sawanny Burz | 3 | Wiwerna |
| Cmentarzysko | Dolina Kurhanów | 3 | Lisz |
| Krypta Smoka | Dolina Kurhanów | 3 | Kościany Smok |
| Oaza | Czerwone Piaski | 2 | Dżinn |
| Jaskinia Skarbów | Czerwone Piaski | 3 | Pradawny Wąż |
| Mastaba | Mubia | 3 | Złoty Golem |
| Piramida | Mubia | 3 | Faraon |
| Orla Perć | Egalia | 3 | Zielony Smok |
| Kamienna Świątynia | Egalia | 3 | Skorpena |
| Ruiny Zamku | Słoneczne Wybrzeże | 3 | Guziec Dwa Kły |
| Krecie Wybrzeże | Kretonia | 3 | Arcymewa |
| Pajęcza Sieć | Jagódkowy Las | 2 | Pampa |
| Chatka Wiedźmy | Żabie Bagna | 2 | Wiedźma Kaczka |
| Ruiny Roju | Czarne Moczary | 2 | Królowa Os |
| Ruiny Bazyliszka | Czarne Moczary | 3 | Bazyliszek |
| Uldahar (Ruiny, potem Podziemia) | Stary Las | 3 | Magiczny Golem |
| Lodowe Kolce | Kraina Północy | 3 | Lodowy Smok |

Uldahar przed Polanami ma jeszcze zamek, w którym zbiera się 5 kryształów.

**Przygody na mapie:** Pole Bitwy, Białe Drzewo, Statek, Głębina, Kopalnie Złotoryi, Nocny Pociąg, Złoty Zamek, Jezioro Szczupaka, Królewski Zamek (obrona zamku), Orla Przełęcz, Zamarznięte Jezioro.
**Przygody w Podgrodziu** (zaczyna się je rozmową): Turniej, Miejska Arena, Szranki, Kuchnia Szopa.

Przypadki graniczne: Głębina ma Bossa (Krakena), ale nie ma Polan, a Orla Przełęcz i Zamarznięte Jezioro mają po 2 Polany, ale nie mają Bossa. Dlatego są tu, a nie w Lochach.

## Loch od środka

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Polana** | Jeden etap drogi do celu: plansza z wrogami i Wyjściem po prawej. W zależności od miejsca gra nazywa ją też etapem, częścią albo podziemiami, ale w rozmowie zawsze mówimy Polana. | `stagePart` 1, 2, 3 |
| **Wyjście** | Przejście po prawej stronie Polany (w Czarnych Moczarach: schody). Otwiera się, gdy Polana jest czysta, czyli wszyscy wrogowie są pokonani. | `gladeExit`, `gladeOut` |
| **Sala Bossa** | Ostatnia plansza Lochu. Przed wejściem Drużyna odzyskuje wszystkie Serca. | `stagePart` 0 |
| **Boss** | Wyjątkowo silny wróg z własnym imieniem, paskiem życia i atakami. Pokonanie go kończy Loch. | `boss`, `BOSS_NAMES` |
| **Posiłki** | Zwykli wrogowie, którzy co jakiś czas przychodzą Bossowi na pomoc. | `updateBossSoldiers` |
| **Plansza** | Jeden ekran albo większy teren, na którym toczy się gra. Polana, Sala Bossa, Wioska i Miasto to plansze. | `land`, `buildLand` |
| **Fala** | Wszyscy wrogowie przygotowani na jedną planszę. Wchodzą stopniowo. | `buildWave`, `spawnQueue` |

## Wydarzenia

**Wydarzenie** to coś, co dzieje się w Wiosce albo Mieście tylko przez pewien czas i zmienia zwykłą, spokojną wizytę w zadanie. Na Mapie pokazuje je **Pinezka**: jej kolor to Trudność, a obwódka to czas, który został. Niepodjęte Wydarzenie po prostu mija.

| Wydarzenie | Gdzie | Co trzeba zrobić | W kodzie |
|---|---|---|---|
| **Najazd** | Wioska | Nocą pokonać wszystkie bandy na ulicach. | `raids`, `stagePart` -1 |
| **Pożar** | Wioska | Wiadrami ugasić domy i wynieść Mieszkańców. Wodę bierze się z **Balii** na środku Wioski. Bez wrogów. | `kind: 'fire'`, `stagePart` -2 |
| **Porwanie** | Króliczówka i Chomiczówka, za pierwszym razem | Uderzać porywaczy, zanim wywloką 5 z 10 Mieszkańców. Nie ma Pinezki ani limitu czasu. | `first: true`, `updateHamlet` |
| **Napaść** | Miasto: Jeleniowo, Cezarea (port), Skalne Gniazdo (oblężenie) | Przepędzić napastników z Miasta. W Jeleniowie i Cezarei pierwsza Napaść czeka od początku, a następne przychodzą z Pinezką. | `TOWN_NO`, `PORT_NO`, `SIEGE_NO` |

## Postacie

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Gracz** | Człowiek przy padzie, klawiaturze albo telefonie. Gra ich od 1 do 4. | `source`, `slot` |
| **Bohater** | Postać, którą steruje Gracz. Jest ich 20; różnią się wielkością, szybkością, liczbą Serc i bronią. | `HEROES`, `players` |
| **Drużyna** | Wszyscy Bohaterowie w grze. Razem chodzą po Mapie i mają wspólne Doświadczenie. | `players` |
| **Towarzysz** | Bohater z Karczmy, którego Drużyna zabrała ze sobą (kwadrat). Steruje nim komputer. Ustępuje miejsca nowemu Graczowi. | `p.mate`, `recruit` |
| **Gospodarz / Gość** | Przy grze przez internet: Gospodarz prowadzi grę u siebie, a Gość dołącza kodem albo przez Zaproszenie we Wspólnym świecie. | `net`, `net.guest` |
| **Wróg** | Każda postać, z którą się walczy. | `enemies`, `ETYPES` |
| **Mieszkaniec** | Spokojna postać w Wiosce albo Mieście. | `folk` |
| **Sołtys** | Przywódca Wioski. Prosi o pokonanie Bossa na Trudnym i daje za to Nagrodę. | `CHIEFS` |
| **Burmistrz** | Przywódca Miasta. W Opowieści mówi, dokąd iść dalej. | `CITY.mayor` |
| **Arcykapłan Aksolotl** | Zarządca Kumaków. Mówi to, co w innych Miastach Burmistrz. | `mayorKind` |
| **Król** | Król Raul Ojro. W Opowieści zleca zadania, a w Hienowym Lesie i Złotej Dolinie trzeba go bronić. | `king`, `kingTalk` |
| **Sojusznik** | Postać komputera walcząca po stronie Drużyny: legionista, orli strażnik, żołnierz. | `allies` |

## Walka i wyposażenie

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Broń główna** | Broń pod X: biała, łuk, kusza albo Różdżka. | `gear.w`, `WEAPONS` |
| **Broń dodatkowa** | Strzał albo rzut Bohatera z bronią białą. Ma zapas 5 strzałów, uzupełnia go Kołczan. | `gear.s`, `p.ammo` |
| **Różdżka** | Broń główna jednego z czterech żywiołów: ognia, wody, powietrza albo ziemi. Strzela bez końca i ma dwa **Czary**. | `main: 'wand'`, `SPELLS` |
| **Ult** | Specjalny atak broni pod kwadratem. Odnawia się po kilku sekundach. | `ULTS`, `p.spCd` |
| **Unik** | Szybki odskok, w czasie którego Bohatera nie da się zranić. Duzi Bohaterowie mają zamiast niego **Taran**, który tratuje, ale nie chroni. | `dash` |
| **Strój** | Ubranie Bohatera, czyli pancerz od Krawca. Ma Klasę, a niektóre trzeba odblokować, pokonując Bossów. | `gear.f`, `FIT_NEED` |
| **Klasa pancerza** | Lekki (szybszy bieg), Ciężki (lepsze blokowanie), Magiczny (szybszy Ult i Czary) albo Łuczniczy (szybsze strzały). | `FIT_CLASS`, `wears` |
| **Zbroja** | Strój z Nagrody, który daje też Serca albo inną premię. | `FIT_HP` |
| **Serce** | Jednostka życia Bohatera. | `p.hp`, `p.maxhp` |
| **Powalony** | Bohater bez Serc. Może się czołgać, a kolega podnosi go, stojąc obok. Gdy powaleni są wszyscy, to przegrana. | `p.down` |
| **Znajdźka** | Rzecz do podniesienia z ziemi: serce, moneta, owoc albo **Kołczan** (+3 strzały). | `pickups` |

## Budynki w Miastach

| Pojęcie | Co się tam robi |
|---|---|
| **Karczma** | Zmiana Bohatera. |
| **Kuźnia** | Zmiana Broni głównej. |
| **Łuczarz** | Zmiana Broni dodatkowej (tylko w Podgrodziu). |
| **Krawiec** | Zmiana Stroju i koloru. |
| **Świątynia** | Różdżki. W zależności od Miasta to kościół, cerkiew, minaret, piramida, latarnia… |
| **Warsztat Bobra Benjamina** | Odbiór Nagród (w Jeleniowie). |

## Postępy

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Opowieść** | Gra z fabułą. Król otwiera kolejne Krainy. | `story` |
| **Wolna wyprawa** | Gra bez fabuły, z otwartymi Krainami. | `story` puste |
| **Rozdział** | Część Opowieści: od rozkazu Króla do powrotu do Sali Tronowej. Jest ich 17. | `CHAPTERS` |
| **Cel** | Jedno zadanie w Rozdziale: porozmawiać albo wygrać. Na Mapie wskazuje go złoty wykrzyknik. | `goals`, `storyGoal` |
| **Trudność** | Poziom od Bardzo łatwego do Bardzo trudnego (5 poziomów). Wybiera się ją w Podgrodziu albo na Mapie. | `diff`, `DIFF` |
| **Ukończenie** | Wygrana w Krainie albo Lokacji. Gra pamięta najwyższą Trudność i stawia na Mapie Chorągiewkę w jej kolorze. | `done`, `markDone` |
| **Doświadczenie** | Punkty Drużyny za Ukończenia. Co 40 punktów rośnie Poziom drużyny, najwyżej do 10. | `teamXp` |
| **Poziom drużyny** | Daje mocniejsze ciosy i dodatkowe Serca. Nie mylić z Trudnością. | `teamLevel` |
| **Nagroda** | Wyjątkowa broń albo Zbroja za zadanie Sołtysa lub za Bossa w Mubii. Czeka w Warsztacie Bobra Benjamina. | `chiefPrize` |
| **Kłódka** | Znak na Mapie, że miejsce jest jeszcze zamknięte. | `gateShut`, `townMissing` |

## Praca nad grą

| Pojęcie | Co to jest | W kodzie |
|---|---|---|
| **Wersja lokalna** (testowa) | Gra uruchomiona z własnego komputera: plik, `localhost` albo adres w sieci domowej. W Wolnej wyprawie wszystkie Miasta są otwarte, a każdą Polanę, także w Opowieści, można pominąć bez walki. Dopisek `?debug=0` w adresie włącza zwykłe zasady. | `DEBUG`, `skipGlade` |
| **Wersja na stronie** | Gra dla wszystkich na GitHub Pages, ze zwykłymi zasadami. | gałąź `main` |
| **Wspólny świat** | Świat, do którego wchodzi się klawiszem G. Każda Drużyna gra swoje, ale widzi inne na Mapie, w Miastach i spokojnych Wioskach. | `world` |
| **Zaproszenie** | Kwadrat przy Bohaterze z innej Drużyny. Gdy druga strona też naciśnie kwadrat, gra jako Gość u zapraszającego. | `worldInvite`, `worldAccept` |
| **Odłączenie** | Koniec wspólnej gry: Gość wraca do swojego Podgrodzia z tym, co razem wygrali. | `worldLeave` |
| **Przekaźnik** | Mały serwer na Cloudflare, który łączy Gospodarza z Gośćmi. | `przekaznik/` |

## Uwaga na stare nazwy

- W kodzie i w starszych opisach „kraina" bywa użyta także dla Lokacji, bo obie są wpisami w `STAGES`.
- `isDungeon` w kodzie znaczy tylko „plansza pod ziemią", a nie Loch z tego słownika.
- „Miasteczko" w README to po prostu Miasto.
- `town` w kodzie to plansza z bandami do przepędzenia, a nie Miasto (Miasto to `home`).
