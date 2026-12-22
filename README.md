# Jeleniowo Slash

Hack'n'slash dla 1–4 graczy na jednym ekranie, sterowany padami. Działa w przeglądarce (także na PS4).

## Gra przez internet (od wersji 0.2; od 0.3 każdy rysuje grę u siebie)

1. Otwórz grę (np. **https://jamnic.github.io/jeleniowo-slasher/** na komputerze albo PS4).
2. W menu naciśnij **G** na klawiaturze albo **L3** (wciśnięcie lewej gałki) na padzie. Na dole menu pojawi się link z kodem gry,
   np. `jamnic.github.io/jeleniowo-slasher/KXRT`. Ten sam link widać też w pauzie.
3. Kolega otwiera ten link w przeglądarce na komputerze (albo telefonie) i dostaje całą grę jako **gość**: tę samą krainę,
   tych samych bohaterów i wrogów, z dźwiękiem, płynnie. Dołącza jak przy jednym ekranie: klik / J / X na padzie
   (do 4 graczy razem). Grę liczy gospodarz, a gość dostaje od niego stan gry ok. 30 razy na sekundę (ok. 5 KB paczka)
   i rysuje go sam — żaden obraz nie jest wysyłany. Gospodarz i gość muszą mieć tę samą wersję gry (inaczej gość widzi prośbę o odświeżenie).
4. Kod jest zapamiętany w przeglądarce gospodarza, więc ten sam link działa następnym razem. **G** / **L3** wyłącza grę przez internet.

Link działa też w postaci `…/jeleniowo-slasher/#KXRT`. Kto zna kod, może dołączyć, więc wysyłaj go tylko znajomym.
Połączenie idzie przez mały przekaźnik na Cloudflare (`przekaznik/`, instrukcja wgrania w `ARCHITECTURE.md`); jego adres jest w `config.js`.

## Wersja na komputer i granie przez sieć domową

1. Na komputerze kliknij dwa razy `uruchom.bat` (potrzebny [Node.js](https://nodejs.org), wersja LTS).
   Gra sama otworzy się w przeglądarce. Przy pierwszym uruchomieniu Windows zapyta o zaporę: zezwól dla **sieci prywatnej**.
2. W menu gry (i w czarnym oknie) widać adres pada, np. `http://192.168.0.147:8080/pad`.
3. Każdy, kto jest w tej samej sieci wifi, otwiera ten adres na **telefonie, tablecie albo drugim komputerze**
   i naciska X (na komputerze: J). Dołącza jako kolejny gracz, do 4 osób razem z padami i klawiaturą.

Na stronie pada:

- **telefon**: gałka pod lewym kciukiem, przyciski pod prawym, u góry pauza / START i trudność „−” / „+”;
  widać imię bohatera, serca i strzały, a telefon wibruje, gdy bohater oberwie;
- **komputer**: WASD i myszka (lewy klik atak, prawy klik strzał, Shift unik, spacja obrót, Enter pauza) albo podłączony do niego pad.

Strona pada nie pokazuje obrazu gry — patrzy się na ekran z grą (od wersji 0.3; do grania z innego miejsca służy link z kodem).

Pady z sieci sterują oknem gry otwartym jako ostatnie. Można też otworzyć grę na PS4 (adres poniżej) i grać na niej telefonami.

## Jak zagrać na PS4

Najprościej: w przeglądarce PS4 otwórz **https://jamnic.github.io/jeleniowo-slasher/**.

Albo z własnego komputera:

1. Na komputerze kliknij dwa razy `uruchom.bat` (potrzebny Node.js).
   Przy pierwszym uruchomieniu Windows zapyta o zaporę: zezwól dla **sieci prywatnej**.
2. W oknie pojawi się adres, np. `http://192.168.0.147:8080`.
3. Na PS4 otwórz **Przeglądarkę internetową** i wpisz ten adres.
4. Każdy gracz naciska **X** na swoim padzie i wybiera postać gałką w lewo/prawo. **OPTIONS** lub **trójkąt** startuje grę.
   Telefony mogą dołączyć jako dodatkowe pady (adres `…/pad`, patrz wyżej).

PS4 i komputer muszą być w tej samej sieci domowej.

**Na PS4 nie włączaj pełnego ekranu**: w nim przyciski pada wyrzucają z gry do przeglądarki. Graj w zwykłym widoku strony, gra sama dopasuje się do okna. Jeśli w menu gry napis **Wykryte pady** pokazuje 0, przeglądarka nie przekazuje padów do gry (wtedy pad steruje tylko kursorem).

## Sterowanie

| Pad | Klawiatura (gracz 1 / gracz 2) | Akcja |
|---|---|---|
| Lewa gałka / krzyżak | WASD / strzałki | ruch |
| X (można trzymać) | lewy klik lub J / numeryczne 1 | atak bronią |
| Kwadrat | spacja lub K / numeryczne 2 | atak specjalny: obrót z bronią (co 3 s) |
| Trójkąt lub L1 | prawy klik lub I / numeryczne 5 | strzał albo rzut od razu (można trzymać; zapas 5, patrz niżej) |
| Kółko lub R1 | Shift lub L / numeryczne 3 | unik (chwilowa nieśmiertelność) |
| Prawa gałka | kursor myszki | celowanie (myszka celuje, dopóki się nią rusza) |
| L3 (w menu i pauzie) | G | gra przez internet: włącz / wyłącz |
| OPTIONS | Enter / Esc | pauza |
| L1 + R1 (w menu) | T | test pada |
| Gałka w lewo / prawo, potem X (na mapie wyprawy) | A / D, potem J | wybór następnej krainy: można iść dalej albo wrócić do wcześniejszej |
| **L2 / R2 (w każdej chwili)** | - / = | mniejsza / większa trudność (5 poziomów: Bardzo łatwy, Łatwy, Normalny, Trudny, Bardzo trudny). Zmienia od razu życie i szybkość wrogów na planszy oraz liczbę wrogów w fali. Wybór zapamiętuje się w przeglądarce. Dopóki `DIFF_KEYS = true`, L2 nie strzela, a R2 nie robi uniku (zostają Trójkąt / L1 i Kółko / R1) |

### Telefon / tablet

Wystarczy otworzyć stronę na telefonie i dotknąć ekranu: pojawią się przyciski. Telefon trzymaj poziomo
(pierwsze dotknięcie włącza pełny ekran, jeśli przeglądarka na to pozwala).

- **lewy kciuk**: gałka pojawia się tam, gdzie dotkniesz lewej połowy ekranu, i jedzie za palcem;
- **prawy kciuk**: X (atak, dołączenie), Kwadrat (obrót), Trójkąt (strzał), Kółko (unik);
- **w rogu**: START w menu, pauza w grze; „−” / „+” zmieniają trudność w menu i w pauzie.

Telefon to jeden gracz; inni mogą w tym czasie grać na padach podłączonych do telefonu.

## Postacie

Postać wybiera się w menu gałką albo krzyżakiem w lewo/prawo. Dwoje dzieci może grać tą samą postacią: kolor gracza (peleryna, tunika, pióropusz) pokazuje, kto jest kim.

| Postać | Broń | Strzela / rzuca | Jak walczy |
|---|---|---|---|
| Kotek Witek | miecz i tarcza | kusza (wolno, ale mocno) | zwykłe cięcia; tarcza osłania prawie cały przód: blokuje pociski, nurkujące mewy i zwykłe cięcia (nie blokuje młota ani halabardy) |
| Myszoskoczek Leon | dwie czarne szable | łuk (szybkie strzały) | szybki, tnie na zmianę lewą i prawą szablą, krótki zasięg |
| Jeleń | miecz dwuręczny | oszczepy (przebijają do 3 hien) | największy, wolniejsze, ale podwójnie mocne i szerokie cięcia |
| Żabka Rzekotka | szpada | shurikeny (bardzo często) | długie, wąskie pchnięcia na duży zasięg: łapka ze szpadą wysuwa się do przodu i wraca |
| Kotka Łatka | dwa sztylety, skórzany pancerz | dwa noże naraz | podrzuca sztylety, które wracają jej do łapek; obrót: sztylety krążą dookoła niej |
| Królik Archibald | kostur (słaby cios) | kule ognia **bez końca** | czarodziej w spiczastym kapeluszu; kula ognia parzy też wrogów obok |
| Wiewiór Piotrek | toporek (słaby cios) | bardzo mocne strzały z łuku (5 strzał) | strzała przebija dwóch wrogów i mocno odrzuca |

**Strzały:** każdy bohater ma najwyżej 5 strzałów (strzałki obok serduszek). Nowe zdobywa się ze strzelców: żółta hiena, błękitna mewa i ognista ważka zawsze, a szara hiena, szara mewa i komar czasem zostawiają **kołczan** (+3). Kołczany są też w skrzyniach na statku. Kołczan leci do najbliższego gracza, któremu brakuje strzał.

## Wrogowie: hieny

| Hiena | Uzbrojenie | Jak walczy |
|---|---|---|
| szara grzywa | oszczep | słaba, bardzo szybka, przychodzi stadami; rzuca oszczepem, potem gryzie |
| niebieska grzywa | szabla, skórzana zbroja | podchodzi, robi zamach (wykrzyknik) i tnie |
| żółta grzywa | łuk, skórzana zbroja | trzyma dystans i strzela; chowa się za barykadami |
| czerwona grzywa | młot, pełna zbroja | wytrzymała; zamach (czerwone koło na ziemi), potem uderzenie w to miejsce |
| Sęp Czarnoksiężnik (boss fali 4, 20, 36…) | laska z czerwonym kryształem | czaruje (wykrzyknik): pierścień czerwonych kul, seria kul w bohatera, przywołuje szare hieny; nurkuje w locie z rozłożonymi skrzydłami; kto stoi tuż przy nim, dostaje skrzydłami i szponami (skrzydła w górę i czerwony krąg dookoła: odskoczcie!) |

## Wrogowie: mewy (po pokonaniu Sępa)

| Ptak | Uzbrojenie | Jak walczy |
|---|---|---|
| szara mewa | sztylet w szponach | lata (nie zatrzymują jej skały ani woda), krąży stadami; szykuje się (wykrzyknik i czerwona przerywana linia), potem szybko nurkuje po tej linii. Tarcza Witka ją odbija |
| błękitno-biała mewa | kusza | strzela bełtami z daleka, potem długo ładuje kuszę; chowa się za skrzyniami |
| flaming | topór, skórzany pas | jak hiena z szablą: zamach (wykrzyknik), potem cięcie |
| pelikan | halabarda, zbroja | najsilniejszy, jak czerwona hiena; długi zamach (czerwony wycinek koła na ziemi), potem szerokie cięcie daleko przed sobą |
| Arcymewa (boss fali 8, 24, 40…) | korona, włócznia z morską muszlą zamiast grotu | serie 2–3 pchnięć włócznią z doskokiem (czerwony pas na ziemi), deszcz kropli spadających z nieba w losowe miejsca (uciekajcie z cieni!), gejzery pod bohaterami (niebieskie koło), przywołuje szare mewy |

## Wrogowie: owady (Żabie Bagna i Czarne Moczary)

| Owad | Jak walczy |
|---|---|
| komar | lata stadami i brzęczy zygzakiem; szykuje się (wykrzyknik i krótka czerwona linia), potem kąsa w szybkim doskoku |
| ognista ważka | lata z daleka i pluje kulami ognia (od fali 14 trzema naraz); po strzale chwilę wisi w miejscu: wtedy ją dopadnijcie |
| pająk | biegnie zygzakiem, unosi przednie odnóża (wykrzyknik) i zadaje serię 3 szybkich ciosów (od fali 16: 4) |
| Bazyliszek (boss fali 16, 32…) | wielki jaszczur w złotej koronie, czeka w ciemnych ruinach. **Spojrzenie** (żółty stożek): kto w nim stoi, zamienia się w kamień i przez chwilę ledwo się rusza, więc uciekajcie z boku. **Ogon** (czerwony krąg): zmiata wszystkich dookoła. Pluje wachlarzem kul jadu, woła pająki i komary |

## Wrogowie: pustynia (Pustynne Piaski, Oaza, Kamienny Wąwóz)

| Wróg | Uzbrojenie | Jak walczy |
|---|---|---|
| gekon | siatka | mały i szybki, chodzi stadami; rzuca siatką, która nie rani, ale na chwilę mocno spowalnia (tarcza Witka ją odbija), potem gryzie |
| wąż w złotej zbroi | szabla i złota tarcza | jak hiena z szablą (zamach i cięcie), ale często zasłania się tarczą przed ciosami z przodu („BLOK”): atakujcie z boku albo od tyłu |
| wąż-łucznik | łuk, złota zbroja | strzela z daleka i chowa się za kamiennymi murkami |
| krokodyl | partyzana | silny i wytrzymały; długi zamach (czerwony wycinek koła), potem szerokie cięcie daleko przed sobą |
| żółw z katapultą | katapulta na kołach | trzyma się z daleka i kręci korbą; kamień leci łukiem w miejsce bohatera (czerwony krąg na ziemi: uciekajcie z niego!) |

## Obrona króla (Hienowy Las, Złota Dolina)

W tych krainach z bohaterami idzie **Król**. Nie ma broni: trzyma się blisko drużyny, a gdy potwory podchodzą, ucieka i woła „RATUNKU!”. Część potworów poluje właśnie na niego. Pasek **KRÓL** na górze pokazuje jego serca (10, każdy cios zabiera jedno). Jeśli król padnie, gra się kończy. Za ocalenie króla każdy dostaje +50 punktów.

## Obrona zamku (fala 12, 28, 44…)

Raz na wyprawę zamiast bossa jest szturm na **Zamek Jeleniowo**. Przez cały ekran biegnie mur: bohaterowie stoją na górze, na dziedzińcu przy **fladze**, a wrogowie nadchodzą z dołu.

- Wrogowie chcą dojść do flagi. Każdy, kto przy niej stoi, zrywa ją po kawałku (pasek **FLAGA ZAMKU** na górze). Jak flaga spadnie do zera, zamek jest zdobyty i gra się kończy.
- **Brama** w środku muru: siłacze (czerwone hieny, pelikany) i część wojowników ją rąbią. Rozbitą bramą może przejść każdy.
- **Drabiny** (4) oparte o mur: szare hieny, niebieskie hieny i flamingi się po nich wspinają (powoli). Trzy uderzenia w drabinę ją przewracają, a wspinający się spadają na ziemię. Po 7 s wrogowie stawiają drabinę z powrotem (kółko nad murem pokazuje, ile zostało).
- Strzelcy (żółte hieny, błękitne mewy) strzelają zza muru, a szare mewy przelatują nad nim.
- Bohaterowie też mogą zejść po drabinie albo przez rozbitą bramę. Za obronę zamku każdy dostaje +100 punktów.

## Krainy

Po każdej fali pojawia się **mapa wyprawy**: drużyna sama wybiera krainę (gałka w lewo / prawo) i rusza krzyżykiem. Zwykle idzie się do następnej, ale można przeskoczyć dalej albo wrócić.
Wyprawa ma 16 fal:

1. krainy hien: **Królewskie Łąki**, **Rzeczka Jeleniówka**, **Hienowy Las** (obrona króla), **Obóz Hien** (Sęp Czarnoksiężnik),
2. krainy mew: **Mewie Skały**, **Statek**, **Złota Dolina** (obrona króla), **Krecie Wybrzeże** (Arcymewa),
3. znów hieny i mewy razem: Łąki, Rzeczka, Obóz, a potem **Zamek Jeleniowo** (obrona zamku),
4. krainy owadów: **Żabie Bagna**, **Czarne Moczary**, Hienowy Las (obrona króla) i **Ruiny Bazyliszka**,
5. świnie: Obóz, **Pole Bitwy**, **Białe Drzewo** i **Ruiny Zamku** (Guziec Dwa Kły),
6. pustynia: **Pustynne Piaski**, **Oaza**, **Kamienny Wąwóz** i znów Pustynne Piaski (Sęp Czarnoksiężnik).

Potem od nowa, coraz trudniej i za każdym razem z innym ułożeniem terenu.

- **drzewa, kamienie, beczki i maszty** blokują ruch i zatrzymują strzały oraz oszczepy,
- **rzeka** mocno spowalnia (po moście idzie się normalnie),
- **krzaki** i **kamyki** (w Mewich Skałach) spowalniają, ale nie blokują,
- **barykady i skrzynie** blokują ruch i strzały bohaterów, ale wrogowie strzelają zza nich; bronią albo strzałami można je rozwalić (w skrzyniach są monety albo kołczany),
- **Mewie Skały**: ściany z głazów, przejść można tylko wąskimi ścieżkami (przy brzegach i jedną w środku każdej ściany),
- **Złota Dolina**: spokojniejsza (mniej wrogów); uderzenie w drzewo owocowe strąca owoc, który leczy jak serduszko,
- **Krecie Wybrzeże**: co kilka sekund fala wlewa się na plażę; woda spowalnia, wpływając spycha w górę, a cofając się, wciąga w stronę morza. Kretowiska nie blokują strzałów.
- **Żabie Bagna**: wierzby płaczące i wielkie grzyby blokują drogę; sadzawki spowalniają, a **zielona, bulgocząca sadzawka jest jadowita** i parzy (co chwilę zabiera serce),
- **Czarne Moczary**: prawie wszędzie grzęzawisko, które spowalnia; normalnie chodzi się tylko po kilku suchych wyspach z drzewami i krzakami (owady latają i nic sobie z błota nie robią),
- **Ruiny Bazyliszka**: podziemia z kolumnami i porozrzucanymi skarbami. Jest ciemno: widać tylko to, co oświetlają pochodnie bohaterów, a w ciemności świecą oczy bazyliszka. Skrzynie ze skarbem można rozbić (monety i serce albo kołczan).
- **Białe Drzewo**: jest noc. Na łące płoną **płomienie, które parzą** (zabierają serce i odpychają): trzeba je omijać. Płomienie i płonące domy świecą w ciemności. Wrogów płomienie też parzą.
- **Pustynne Piaski**: **wydmy** spowalniają, ale nie blokują,
- **Oaza**: jeziorko na środku spowalnia jak rzeka; dookoła piaszczysty brzeg i palmy, które blokują ruch i strzały,
- **Kamienny Wąwóz**: u góry i u dołu skalne ściany; strzelcy chowają się za **kamiennymi murkami**, które blokują ruch i strzały bohaterów, ale da się je rozbić (są twardsze niż barykady).

## Muzyka

Muzyka gra w tle (osobna w menu, w walce i przy bossie). **Kwadrat** w menu albo w pauzie (klawisz K) włącza/wyłącza muzykę.

Powalony gracz może się powoli czołgać. Kolega podnosi go, stojąc obok przez chwilę.
Po każdej pokonanej fali wszyscy wracają do gry. Co 4. fala jest wielka bitwa: Sęp, Arcymewa, obrona zamku albo Bazyliszek.

## Zmiany w grze

Cała gra jest w `game.js` (celowo w starym JavaScripcie ES5, bo przeglądarka PS4 ma stary silnik).
Po zmianie podbij numer w `index.html` (`game.js?v=18` itd.), żeby PS4 nie wzięło starej wersji z pamięci.

## Nowe plansze i boss (wersja 18)

- **Droga na Zagórzu** (fala 11): wóz z dwoma końmi jedzie przez gęsty las tylko wtedy, gdy ktoś na nim stoi. Trzeba dojechać do mety przed końcem czasu. Kto stoi na wozie, ma strzały bez końca (∞ przy sercach). Świnie z włóczniami i dzidami, knury z pałami i odyńce z morgenszternami atakują wóz i konie.
- **Bitwa!** (fala 18): bohaterowie walczą razem z Lisim Legionem przeciw ogromnej hordzie świń (dwa razy więcej wrogów niż kiedyś). Rannego legionistę podnosi się, stojąc przy nim.
- **Białe Drzewo** (fala 19): domy myszek płoną. Trzeba stanąć w drzwiach, wynieść myszkę i zanieść ją na bezpieczną łąkę. Trzeba uratować co najmniej połowę myszek.
- **Guziec Dwa Kły** (boss, fala 20, Ruiny Zamku): bije olbrzymią maczugą (zamach i uderzenie w ziemię), rzuca kamieniami i woła świnie. Przed kamieniami można schować się za murami.
- Na mapie wyprawy zamiast kryształu widać twarz bossa.
