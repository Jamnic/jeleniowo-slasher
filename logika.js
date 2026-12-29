/*
 * Jeleniowo Slash — logika gry: bohaterowie, wrogowie, fale, krainy, zderzenia.
 * Ten plik nie używa przeglądarki (żadnego canvas, window, document, dźwięku ani localStorage),
 * więc może działać także bez niej: w testach albo kiedyś na serwerze. Wszystko, co widać i słychać,
 * logika tylko zgłasza przez FX (dźwięki, cząsteczki, napisy, wstrząsy, tło krainy) — obsługuje to game.js.
 * Sterowanie przychodzi w `sources` (game.js wypełnia je z padów, klawiatury, dotyku i sieci).
 *
 * ES5, jak cała gra. Zmienne są globalne: game.js (ładowany po tym pliku) z nich korzysta.
 */
'use strict';

// ---------------------------------------------------------------------------
// Ustawienia
// ---------------------------------------------------------------------------
var W = 960, H = 540;

var ARENA = { x0: 34, y0: 80, x1: W - 34, y1: H - 22 };
var MAXHP = 5; // serca bez bohatera (np. domyślne); bohaterowie mają swoje w SIZES
var MAXAMMO = 5, AMMO_PICK = 3; // strzały/rzuty bohatera; kołczan od hien-strzelców daje +3
var IAI_TIME = 0.5; // katana: tak długo po uniku cios jest podwójny
var DASH_TIME = 0.16; // skok konia w pościgu; uniki bohaterów są w SIZES
var REVIVE_TIME = 1.5;

var COLORS = [
  { main: '#e74c3c', dark: '#8e2a20', light: '#f5a097' },
  { main: '#3498db', dark: '#1c5a85', light: '#9fd0f2' },
  { main: '#2ecc71', dark: '#1a7a43', light: '#a3ecc2' },
  { main: '#f1c40f', dark: '#9a7c06', light: '#f9e48a' },
  // te cztery można wybrać u krawca
  { main: '#9b59b6', dark: '#5b2d70', light: '#d9b3e8' },
  { main: '#e67e22', dark: '#8f4a0c', light: '#f7c08a' },
  { main: '#ff7eb6', dark: '#a83e70', light: '#ffc9e0' },
  { main: '#1fc7c1', dark: '#0f6f6c', light: '#a4f0ec' }
];
var COLOR_NAMES = ['czerwony', 'niebieski', 'zielony', 'żółty', 'fioletowy', 'pomarańczowy', 'różowy', 'turkusowy'];

// Wielkość bohatera (size w HEROES). hp = serca; dash = czas uniku, dashSpd = jego szybkość, dashCd = przerwa; safe = w uniku nic go nie trafi,
// slip = chwila bezpieczeństwa tuż po uniku; ram = obrażenia, które zadaje rozpędem; shot = celne oko: mocniejsze, szybsze i częstsze strzały
var SIZES = [
  { name: 'mała', hp: 4, dash: 0.2, dashSpd: 560, dashCd: 0.5, safe: true, slip: 0.15, ram: 0, shot: 1 },
  { name: 'średnia', hp: 5, dash: 0.16, dashSpd: 520, dashCd: 0.7, safe: true, slip: 0, ram: 0, shot: 1.25 },
  { name: 'duża', hp: 6, dash: 0.15, dashSpd: 400, dashCd: 0.9, safe: false, slip: 0, ram: 2, shot: 1 }
];
// Postacie graczy. reach = zasięg broni, arc = szerokość cięcia (w radianach),
// atkTime/atkCd = czas trwania ciosu i przerwa między ciosami, top = wysokość postaci nad środkiem.
var HEROES = [
  { name: 'Kotek Witek', short: 'Witek', desc: 'miecz, tarcza i kusza', kind: 'cat', fit: 0, r: 15, top: 30, size: 1, speed: 180,
    atkTime: 0.2, atkCd: 0.32, reach: 54, arc: 2.1, dmg: 1, kb: 190, style: 'swing', shield: true, shot: { charge: 1.1, kind: 'bolt', spd: 560, dmg: 2, cd: 0.9, kb: 200 },
    fur: '#f0a04b', dark: '#9a5718', light: '#fde3c0', whisk: 'rgba(60,30,10,0.7)' },
  { name: 'Myszoskoczek Leon', short: 'Leon', desc: 'dwie szable i łuk', kind: 'gerbil', fit: 0, r: 13, top: 25, size: 0, speed: 212,
    atkTime: 0.15, atkCd: 0.21, reach: 48, arc: 2.0, dmg: 1, kb: 150, style: 'dual', shot: { charge: 0.75, kind: 'arrow', spd: 480, dmg: 1, cd: 0.45, kb: 90 },
    fur: '#d9a066', dark: '#8a5a2b', light: '#fbecd4', whisk: 'rgba(60,35,15,0.7)' },
  { name: 'Jeleń', short: 'Jeleń', desc: 'wielki miecz i oszczepy', kind: 'deer', fit: 0, r: 19, top: 46, size: 2, speed: 158,
    atkTime: 0.3, atkCd: 0.5, reach: 74, arc: 2.5, dmg: 2, kb: 300, style: 'big', shot: { charge: 1.0, kind: 'javelin', spd: 400, dmg: 2, cd: 0.9, kb: 260, pierce: 3 },
    fur: '#a8693a', dark: '#5e3518', light: '#f1dcc0', whisk: '#2b1a10' },
  { name: 'Żabka Rzekotka', short: 'Rzekotka', desc: 'szpada i shurikeny', kind: 'frog', fit: 0, r: 12, top: 26, size: 0, speed: 208,
    atkTime: 0.17, atkCd: 0.26, reach: 76, arc: 0.6, dmg: 1, kb: 170, style: 'thrust', shot: { charge: 0.65, kind: 'shuriken', spd: 430, dmg: 1, cd: 0.38, kb: 80 },
    fur: '#5cc84a', dark: '#2e7a24', light: '#c9f29a', whisk: '#1d4d17' },
  { name: 'Kotka Łatka', short: 'Łatka', desc: 'dwa sztylety i noże', kind: 'cat', rogue: true, fit: 1, r: 14, top: 28, size: 0, speed: 216,
    atkTime: 0.2, atkCd: 0.24, reach: 54, arc: 1.2, dmg: 1, kb: 120, style: 'dual', shot: { charge: 0.8, kind: 'dagger', spd: 450, dmg: 1, cd: 0.55, kb: 100, n: 2, spread: 0.16 },
    fur: '#2a2a31', dark: '#0b0b0f', light: '#eeeef2', whisk: 'rgba(235,235,240,0.85)', eye: '#ffd23a' },
  // w0 = własna broń spoza listy bohaterów (tu: różdżka ognia); splash = kula ognia parzy też wrogów obok
  { name: 'Królik Archibald', short: 'Archibald', desc: 'czarodziej z ognistą różdżką', w0: 13, kind: 'rabbit', fit: 2, r: 14, top: 40, size: 1, speed: 178,
    atkTime: 0.22, atkCd: 0.42, reach: 46, arc: 1.6, dmg: 1, kb: 110, style: 'swing', shot: { charge: 0.8, kind: 'fire', spd: 360, dmg: 1, cd: 0.42, kb: 140, splash: 34 },
    fur: '#e8e2da', dark: '#8a7e72', light: '#ffffff', whisk: 'rgba(80,60,60,0.7)' },
  { name: 'Wiewiór Piotrek', short: 'Piotrek', desc: 'toporek i mocny łuk', kind: 'squirrel', fit: 1, r: 13, top: 34, size: 0, speed: 214,
    atkTime: 0.18, atkCd: 0.36, reach: 44, arc: 1.5, dmg: 1, kb: 100, style: 'swing', shot: { charge: 0.9, kind: 'arrow', spd: 640, dmg: 3, cd: 0.6, kb: 260, pierce: 2 },
    fur: '#c0601e', dark: '#6e3208', light: '#f6dcb8', whisk: '#3a1a08' },
  { name: 'Maltańczyk Ferbi', short: 'Ferbi', desc: 'długa halabarda i kusza', kind: 'maltese', fit: 0, r: 14, top: 34, size: 0, speed: 204,
    atkTime: 0.28, atkCd: 0.56, reach: 88, arc: 1.7, dmg: 2, kb: 240, style: 'swing', shot: { charge: 1.0, kind: 'bolt', spd: 520, dmg: 1, cd: 0.7, kb: 160 },
    fur: '#fbf8f2', dark: '#8f8678', light: '#ffffff', whisk: '#2b2622' },
  // Bohater nr 8 i następni nie dopisują się do WEAPONS (numery broni są w zapisach graczy), więc każdy musi mieć w0
  { name: 'Skunks Dawid', short: 'Dawid', desc: 'maczuga i śmierdzące bomby', w0: 8, kind: 'skunk', fit: 1, r: 14, top: 40, size: 1, speed: 182,
    shot: { charge: 0.8, kind: 'stink', spd: 340, dmg: 1, cd: 0.6, kb: 110, splash: 52 },
    fur: '#2b2930', dark: '#09090c', light: '#f6f3ec', whisk: '#f6f3ec' },
  { name: 'Kurka Dorotka', short: 'Dorotka', desc: 'magia wody i jajka', w0: 14, kind: 'hen', fit: 2, r: 14, top: 36, size: 0, speed: 206,
    shot: { charge: 0.7, kind: 'egg', spd: 420, dmg: 1, cd: 0.4, kb: 120 },
    fur: '#fbf3e4', dark: '#a5763e', light: '#ffffff', whisk: '#7a4a1e' },
  { name: 'Wilczur Jurek', short: 'Jurek', desc: 'wielki miecz i oszczepy', w0: 2, kind: 'shepherd', fit: 1, r: 17, top: 42, size: 2, speed: 154,
    shot: { charge: 1.0, kind: 'javelin', spd: 400, dmg: 2, cd: 0.9, kb: 260, pierce: 2 },
    fur: '#b9834a', dark: '#4a2e18', light: '#ecd2a6', whisk: '#2b1a10' },
  { name: 'Czapla Ela', short: 'Ela', desc: 'szpada i łuk', w0: 3, kind: 'heron', fit: 0, r: 13, top: 54, size: 1, speed: 184,
    shot: { charge: 0.75, kind: 'arrow', spd: 500, dmg: 1, cd: 0.45, kb: 90 },
    fur: '#c3cfda', dark: '#4e5f70', light: '#f7fafc', whisk: '#26323e' },
  { name: 'Kret Michał', short: 'Michał', desc: 'kusza i dobry węch', w0: 12, kind: 'mole', fit: 1, r: 14, top: 32, size: 0, speed: 202,
    shot: { charge: 1.0, kind: 'bolt', spd: 540, dmg: 2, cd: 0.9, kb: 180 },
    fur: '#4d4856', dark: '#211e28', light: '#f0a8a0', whisk: '#d8d4de' },
  { name: 'Biała Puma Ala', short: 'Ala', desc: 'magia powietrza i noże', w0: 15, kind: 'puma', fit: 2, r: 15, top: 32, size: 1, speed: 188,
    shot: { charge: 0.8, kind: 'dagger', spd: 470, dmg: 1, cd: 0.5, kb: 100, n: 2, spread: 0.16 },
    fur: '#f7f7fa', dark: '#8b93a6', light: '#ffffff', whisk: 'rgba(90,100,120,0.8)' },
  { name: 'Ocelot Darek', short: 'Darek', desc: 'katana i shurikeny', w0: 21, kind: 'ocelot', fit: 1, r: 14, top: 32, size: 1, speed: 188,
    shot: { charge: 0.65, kind: 'shuriken', spd: 450, dmg: 1, cd: 0.38, kb: 80 },
    fur: '#e2ab5a', dark: '#5a3512', light: '#fdf0d8', whisk: 'rgba(60,35,15,0.8)' },
  { name: 'Kobra Justyna', short: 'Justyna', desc: 'szabla i łuk', w0: 22, kind: 'cobra', fit: 3, r: 14, top: 38, size: 1, speed: 186,
    shot: { charge: 0.75, kind: 'arrow', spd: 520, dmg: 1, cd: 0.42, kb: 100 },
    fur: '#cfa957', dark: '#6b4a18', light: '#f6e6b4', whisk: '#3a2408' },
  { name: 'Czarna Pantera Punia', short: 'Punia', desc: 'czarna szabla i biała tarcza', w0: 23, kind: 'panther', fit: 8, r: 15, top: 36, size: 1, speed: 184,
    shot: { charge: 0.9, kind: 'javelin', spd: 430, dmg: 1, cd: 0.7, kb: 200, pierce: 2 },
    fur: '#2c2b35', dark: '#0b0b10', light: '#4a4858', whisk: 'rgba(235,235,240,0.85)' },
  { name: 'Niedźwiedź Piter', short: 'Piter', desc: 'młot bojowy i toporki', w0: 10, kind: 'bear', fit: 5, r: 19, top: 44, size: 2, speed: 152,
    shot: { charge: 0.9, kind: 'axe', spd: 400, dmg: 2, cd: 0.8, kb: 240 },
    fur: '#8a5a34', dark: '#3e2412', light: '#d9b184', whisk: '#2a170a' },
  { name: 'Chomiczka Agata', short: 'Agata', desc: 'magia ziemi i noże', w0: 16, kind: 'hamster', fit: 2, r: 13, top: 32, size: 0, speed: 206,
    shot: { charge: 0.8, kind: 'dagger', spd: 460, dmg: 1, cd: 0.5, kb: 100, n: 2, spread: 0.16 },
    fur: '#e2a95e', dark: '#80501f', light: '#fff4df', whisk: 'rgba(80,50,25,0.7)' },
  { name: 'Pies Antek', short: 'Antek', desc: 'trójząb i kusza', w0: 24, kind: 'dog', fit: 1, r: 15, top: 34, size: 1, speed: 186,
    shot: { charge: 1.0, kind: 'bolt', spd: 540, dmg: 1, cd: 0.7, kb: 170 },
    fur: '#d29a5c', dark: '#5e3a1a', light: '#fff6e6', whisk: '#2a1a0e' }
];

var ETYPES = {
  grey:   { hp: 1,  speed: 140, r: 13, mass: 0.7, dmg: 1, score: 10,  col: '#a3a7ad', contact: true },  // szara grzywa: słaba, szybka, w stadzie
  blue:   { hp: 3,  speed: 75,  r: 15, mass: 1,   dmg: 1, score: 20,  col: '#2f7fe0', contact: false }, // niebieska grzywa: szabla i tarcza, skórzana zbroja
  yellow: { hp: 3,  speed: 70,  r: 14, mass: 1,   dmg: 1, score: 25,  col: '#f2c230', contact: false },  // żółta grzywa: łuk, a z bliska toporek
  red:    { hp: 12, speed: 52,  r: 20, mass: 3,   dmg: 2, score: 70,  col: '#e03030', contact: false }, // czerwona grzywa: pełna zbroja, młot
  rook:   { hp: 4,  speed: 76,  r: 14, mass: 1,   dmg: 1, score: 35,  col: '#3a3c4a', contact: false }, // gawron w czarnym płaszczu: ogień, berserk i płomienna tarcza dla swoich
  boss:   { hp: 40, speed: 92,  r: 19, mass: 6,  dmg: 2, score: 500, col: '#c0392b', contact: true, name: 'SĘP CZARNOKSIĘŻNIK' },
  // Mewy (po pokonaniu Sępa). fly = lata: nie zatrzymują jej kamienie ani woda.
  gull:     { hp: 1,  speed: 120, r: 13, mass: 0.6, dmg: 1, score: 15,  col: '#b9bfc6', contact: false, fly: true }, // szara mewa: nurkuje ze sztyletem
  xbow:     { hp: 3,  speed: 72,  r: 14, mass: 1,   dmg: 1, score: 25,  col: '#8fd0f5', contact: false }, // błękitno-biała mewa: kusza z daleka
  flamingo: { hp: 4,  speed: 78,  r: 15, mass: 1.1, dmg: 1, score: 25,  col: '#f27aa0', contact: false }, // flaming: topór
  pelican:  { hp: 13, speed: 50,  r: 20, mass: 3,   dmg: 2, score: 80,  col: '#f0ece2', contact: false }, // pelikan: halabarda, tnie daleko
  archgull: { hp: 40, speed: 50,  r: 34, mass: 12,  dmg: 2, score: 600, col: '#3fa9f5', contact: true, name: 'ARCYMEWA' }, // boss: magia wody
  // Owady (od drugiej wyprawy, fala 9+, w krainach hien)
  mosquito:  { hp: 1,  speed: 125, r: 12,  mass: 0.4, dmg: 1, score: 10,  col: '#6b5a48', contact: false, fly: true }, // komar: brzęczy i kąsa w doskoku
  dragonfly: { hp: 3,  speed: 100, r: 13, mass: 0.8, dmg: 1, score: 25,  col: '#ff7a1a', contact: false, fly: true }, // ognista ważka: kule ognia
  spider:    { hp: 5,  speed: 88,  r: 15, mass: 1.2, dmg: 1, score: 30,  col: '#3d2a4f', contact: false },             // pająk: seria ciosów
  basilisk:  { hp: 40, speed: 48,  r: 38, mass: 14,  dmg: 2, score: 700, col: '#4f8f3a', contact: true, name: 'BAZYLISZEK' }, // boss: wzrok-kamień
  // Świnie i dziki (Zagórski Las, Bitwa, Białe Drzewo); ai = zachowanie której hieny przejmują
  pig:      { hp: 1,  speed: 132, r: 13, mass: 0.7, dmg: 1, score: 10,  col: '#f2a7b3', contact: true, ai: 'grey' },  // świnia z włóczniami: stado, rzuca
  spearpig: { hp: 3,  speed: 80,  r: 15, mass: 1,   dmg: 1, score: 20,  col: '#eb9aa8', contact: false, ai: 'blue' }, // świnia z dzidą: długie pchnięcie
  boar:     { hp: 4,  speed: 76,  r: 15, mass: 1.3, dmg: 1, score: 25,  col: '#6e5040', contact: false, ai: 'blue' }, // knur z pałą
  tusker:   { hp: 14, speed: 52,  r: 21, mass: 3.2, dmg: 2, score: 80,  col: '#4b3b31', contact: false, ai: 'red' },  // odyniec z morgenszternem
  warthog:  { hp: 40, speed: 50,  r: 40, mass: 16,  dmg: 2, score: 800, col: '#8c7c6a', contact: true, name: 'GUZIEC DWA KŁY' }, // boss: maczuga i kamienie
  // Pustynia (Czerwone Piaski, Oaza, Orla Przełęcz)
  gecko:    { hp: 1,  speed: 135, r: 13, mass: 0.6, dmg: 1, score: 12,  col: '#8ccf4a', contact: true, ai: 'grey' },     // gekon: stado, rzuca siatką, potem gryzie
  snake:    { hp: 4,  speed: 72,  r: 15, mass: 1.1, dmg: 1, score: 25,  col: '#d9a520', contact: false, ai: 'blue' },    // wąż w złotej zbroi: szabla i tarcza
  snakebow: { hp: 3,  speed: 70,  r: 14, mass: 1,   dmg: 1, score: 25,  col: '#c99a1e', contact: false, ai: 'yellow' },  // wąż-łucznik: strzela zza murków
  croc:     { hp: 14, speed: 50,  r: 20, mass: 3.2, dmg: 2, score: 80,  col: '#4f7a3a', contact: false, ai: 'pelican' }, // krokodyl z partyzaną: tnie daleko
  catapult: { hp: 10, speed: 30,  r: 22, mass: 8,   dmg: 1, score: 60,  col: '#6f9a52', contact: false },              // żółw z katapultą: kamienie z daleka
  // Bandyci z Jeleniowa
  wolf:     { hp: 4,  speed: 84,  r: 15, mass: 1.2, dmg: 1, score: 25,  col: '#5c626e', contact: false, ai: 'blue' },    // wilk w czarnym płaszczu: miecz
  opossum:  { hp: 2,  speed: 112, r: 13, mass: 0.8, dmg: 1, score: 20,  col: '#b9a99a', contact: false, ai: 'spider' },  // opos w brązowym kapturze: dwa sztylety, seria ciosów
  toad:     { hp: 3,  speed: 66,  r: 14, mass: 1.2, dmg: 1, score: 25,  col: '#5f8f3a', contact: false, ai: 'xbow' },    // ropucha w zielonym kapturze: kusza
  serpent:  { hp: 40, speed: 62,  r: 34, mass: 18,  dmg: 2, score: 900, col: '#2f8f6a', contact: true, name: 'PRADAWNY WĄŻ' }, // boss: ogon z bliska, jad z daleka
  // Zima na dalekiej północy
  penguin:   { hp: 3,  speed: 82, r: 15, mass: 1,   dmg: 1, score: 25,  col: '#2b3a55', contact: false, ai: 'blue' },    // pingwin: biały miecz i tarcza
  lemming:   { hp: 2,  speed: 72, r: 14, mass: 0.7, dmg: 1, score: 30,  col: '#c98a4a', contact: false, ai: 'xbow' },    // leming: czary lodu z daleka
  reindeer:  { hp: 8,  speed: 60, r: 18, mass: 2.2, dmg: 2, score: 60,  col: '#8a6244', contact: false, ai: 'pelican' }, // renifer: wielki miecz dwuręczny, tnie daleko
  polarbear: { hp: 15, speed: 52, r: 22, mass: 3.6, dmg: 2, score: 90,  col: '#eef3f6', contact: false, ai: 'red' },     // niedźwiedź polarny w zbroi: młot bojowy
  icedragon: { hp: 40, speed: 58, r: 40, mass: 16,  dmg: 2, score: 1000, col: '#8fdcff', contact: true, fly: true, name: 'LODOWY SMOK' }, // boss: zamraża, zostawia ślizgawkę, przelatuje
  wyvern:    { hp: 40, speed: 60, r: 38, mass: 16,  dmg: 1, score: 1000, col: '#c2553c', contact: false, fly: true, name: 'WIWERNA' }, // boss Pościgu: lata, a co chwilę ląduje, żeby odpocząć
  // Kopalnie Złotoryi
  kobold:    { hp: 3,  speed: 94, r: 13, mass: 0.9, dmg: 1, score: 20,  col: '#b0623a', contact: false, ai: 'blue' },    // kobold z krótkim mieczem
  titan:     { hp: 40, speed: 40, r: 44, mass: 20, dmg: 2, score: 1000, col: '#7a6f92', contact: true, name: 'MAGICZNY GOLEM' }, // boss Podziemi Uldahar: pięści i kamienie z sufitu
  golem:     { hp: 8,  speed: 48, r: 20, mass: 4,   dmg: 2, score: 70,  col: '#8d8474', contact: false, ai: 'red' },     // głazak: stwór z głazów, wali pięściami w ziemię
  // Ruiny Uldahar: Żelazna Straż, mało ich, ale każdy jest silny
  ironbadger: { hp: 8, speed: 72, r: 18, mass: 2.6, dmg: 1, score: 90, col: '#8c95a5', contact: false, ai: 'iron' },       // borsuk rycerz: tarcza i miecz
  ironpriest: { hp: 6,  speed: 78, r: 16, mass: 1.6, dmg: 1, score: 90, col: '#a35ad0', contact: false, ai: 'iron' },       // łasica kapłan: włócznia i spowalniający urok
  ironratel:  { hp: 7,  speed: 92, r: 17, mass: 2,   dmg: 1, score: 90, col: '#dcdad4', contact: false, ai: 'iron' },       // ratel: miecz, a zaraz potem topór
  // Na Morzu: Morskie Szczury
  culprit:   { hp: 9,  speed: 150, r: 13, mass: 1.5, dmg: 1, score: 150, col: '#3a3050', contact: false }, // złodziej korony z Wielkiego Balu: tylko ucieka
  ratsword:  { hp: 3,  speed: 92, r: 12, mass: 0.9, dmg: 1, score: 20,  col: '#8a7a70', contact: false },                // pirat z szablą: rąbie maszt
  ratcaptain: { hp: 13, speed: 72, r: 17, mass: 2.4, dmg: 2, score: 60, col: '#6a5a50', contact: false },              // kapitan z brodą: wielki kordelas, bije za 2 serca
  ratgun:    { hp: 2,  speed: 0,  r: 12, mass: 0.9, dmg: 1, score: 25,  col: '#77685f', contact: false },                // muszkieter: strzela z łodzi
  ratcannon: { hp: 5,  speed: 0,  r: 15, mass: 3,   dmg: 1, score: 40,  col: '#5c524c', contact: false },                // armata na łodzi
  // Jagódkowy Las: Szczurzy Bandyci
  ratthief:  { hp: 1,  speed: 142, r: 13, mass: 0.7, dmg: 1, score: 12, col: '#8f8078', contact: true, ai: 'grey' },   // złodziejaszek: stado, rzuca oszczepem, potem gryzie
  ratblade:  { hp: 3,  speed: 82,  r: 15, mass: 1,   dmg: 1, score: 22, col: '#7a6a60', contact: false, ai: 'blue' },  // zbój z szablą
  ratarcher: { hp: 3,  speed: 74,  r: 14, mass: 0.9, dmg: 1, score: 27, col: '#8a7866', contact: false, ai: 'yellow' }, // łucznik w zielonym kapturze
  ratbrute:  { hp: 13, speed: 54,  r: 20, mass: 3,   dmg: 2, score: 78, col: '#64564e', contact: false, ai: 'red' },   // herszt z wielkim młotem
  // Dolina Kurhanów: szkielety i zombie
  skeleton:   { hp: 3,  speed: 80, r: 15, mass: 0.8, dmg: 1, score: 25,  col: '#e8e2cc', contact: false, ai: 'blue' },   // szkielet z zardzewiałym mieczem
  bonebow:    { hp: 2,  speed: 70, r: 14, mass: 0.7, dmg: 1, score: 27,  col: '#d8d0b4', contact: false, ai: 'yellow' }, // szkielet-łucznik
  zombie:     { hp: 7,  speed: 40, r: 16, mass: 1.9, dmg: 1, score: 35,  col: '#7f9a68', contact: true },                // zombie: powolny, wyciąga ręce i idzie prosto na bohatera
  bonedragon: { hp: 40, speed: 52, r: 40, mass: 15,  dmg: 2, score: 1000, col: '#e6dfc6', contact: true, name: 'KOŚCIANY SMOK' }, // boss Krypty Smoka: kości, ogon, zielony ogień
  // Głębina
  kraken:    { hp: 40, speed: 0,  r: 46, mass: 99,  dmg: 1, score: 1200, col: '#8a3a6a', contact: false, name: 'KRAKEN' }, // boss: pod wodą, bije mackami, czasem wystawia głowę
  tentacle:  { hp: 7,  speed: 0,  r: 19, mass: 99,  dmg: 1, score: 40,  col: '#a04a7a', contact: false },                // macka Krakena
  lich:     { hp: 40, speed: 54, r: 28, mass: 12,  dmg: 1, score: 1000, col: '#7dff9a', contact: false, name: 'LISZ' }, // boss Cmentarzyska: dusze spod ziemi, czary, wskrzeszanie, znikanie
  pampa:    { hp: 40, speed: 104, r: 40, mass: 13, dmg: 1, score: 1000, col: '#8a6a48', contact: true, name: 'PAMPA' }, // boss Pajęczej Sieci: wielki pająk, sieci, tupanie i skoki
  waspqueen: { hp: 40, speed: 215, r: 26, mass: 11, dmg: 1, score: 1000, col: '#f0b020', contact: false, fly: true, name: 'KRÓLOWA OS' }, // boss Ruin Roju: lata szybko, żądli w locie, pluje jadem i woła osy
  wasp:     { hp: 1,  speed: 140, r: 12,  mass: 0.4, dmg: 1, score: 15,  col: '#ffc928', contact: false, fly: true }, // osa: lata i żądli jak komar, tylko szybciej
  witch:    { hp: 40, speed: 124, r: 15, mass: 6.5, dmg: 1, score: 1000, col: '#7a5ab0', contact: false, name: 'WIEDŹMA KACZKA' }, // boss Chatki Wiedźmy: teleportacja, żabki, korzenie, pszczoły i kij
  // Jezioro Szczupaka: ryby w srebrnych łuskowych zbrojach
  perch:    { hp: 4,  speed: 88,  r: 15, mass: 1.2, dmg: 1, score: 25,  col: '#6f8f3a', contact: false, ai: 'blue' },   // okoń, rybi rycerz: szeroki bułat
  bream:    { hp: 3,  speed: 78,  r: 15, mass: 1.1, dmg: 1, score: 25,  col: '#b8a878', contact: false, ai: 'blue' },   // leszcz: długa włócznia
  // Chatka Wiedźmy: grzyboludki
  capling:  { hp: 2,  speed: 112, r: 13, mass: 0.7, dmg: 1, score: 10,  col: '#c8402e', contact: false, ai: 'grey' },   // muchomorek: chodzi gromadą, z patykiem
  capknight: { hp: 5, speed: 78,  r: 15, mass: 1.3, dmg: 1, score: 25,  col: '#9a6234', contact: false, ai: 'blue' },   // borowik: miecz
  sporer:   { hp: 3,  speed: 66,  r: 14, mass: 1,   dmg: 1, score: 30,  col: '#7a4a9a', contact: false, ai: 'xbow' },   // purchawka: z daleka pluje zarodnikami
  bigcap:   { hp: 10, speed: 52,  r: 22, mass: 3.4, dmg: 2, score: 60,  col: '#2f8a86', contact: false, ai: 'red' },    // wielki grzyb: maczuga
  // boss Oazy: magia ognia i wody
  djinn:    { hp: 38, speed: 82, r: 27, mass: 9,  dmg: 1, score: 1000, col: '#5fc8c0', contact: false, name: 'DŻINN' },
  // Mubia: strażnicy grobowców
  mummy:    { hp: 8,  speed: 42, r: 16, mass: 2,   dmg: 1, score: 40,  col: '#e6dcc0', contact: true, ai: 'zombie' },    // mumia: powolna, wyciąga ręce i idzie prosto na bohatera
  jackal:   { hp: 3,  speed: 76, r: 14, mass: 0.9, dmg: 1, score: 27,  col: '#2e2a34', contact: false, ai: 'yellow' },   // szakal: łucznik
  scarab:   { hp: 1,  speed: 158, r: 11, mass: 0.6, dmg: 1, score: 12, col: '#1f8f8a', contact: true, ai: 'grey' },      // skarabeusz: mały i szybki, w stadzie
  hippo:    { hp: 15, speed: 48, r: 22, mass: 4,   dmg: 2, score: 90,  col: '#8a7f98', contact: false, ai: 'pelican' },  // hipopotam: wielki miecz, tnie daleko
  irbis:    { hp: 4,  speed: 86, r: 14, mass: 1,   dmg: 1, score: 45,  col: '#dfe4ea', contact: false },                 // irbis: magia powietrza, przyspiesza swoich i odpycha bohaterów
  pharaoh:  { hp: 40, speed: 58, r: 28, mass: 12,  dmg: 1, score: 1200, col: '#f2c230', contact: false, name: 'FARAON' }, // boss Piramidy: słońce, mumie i piasek
  goldgolem: { hp: 40, speed: 46, r: 42, mass: 22, dmg: 2, score: 1200, col: '#f2b82a', contact: true, name: 'ZŁOTY GOLEM' }, // boss Mastaby: toczy się jak kula, rzuca monetami
  // Orla Perć: skrzydlaci rycerze, walczy się z nimi w powietrzu
  falcon:   { hp: 3,  speed: 112, r: 14, mass: 0.9, dmg: 1, score: 25, col: '#8a6a48', contact: false, fly: true, ai: 'gull' }, // sokół: nurkuje z włócznią
  owl:      { hp: 5,  speed: 84,  r: 15, mass: 1.2, dmg: 1, score: 28, col: '#a87a4a', contact: false, fly: true, ai: 'blue' }, // sowa: toporek
  cormorant: { hp: 3, speed: 72,  r: 14, mass: 1,   dmg: 1, score: 30, col: '#2c3a44', contact: false, fly: true, ai: 'xbow' }, // kormoran: kusza
  greendragon: { hp: 40, speed: 150, r: 36, mass: 16, dmg: 1, score: 1200, col: '#4fae4a', contact: false, fly: true, name: 'ZIELONY SMOK' }, // boss Orlej Perci: zawsze w powietrzu
  // Kamienna Świątynia
  stonegolem: { hp: 14, speed: 46, r: 22, mass: 4,  dmg: 2, score: 75, col: '#9a9c9e', contact: false, ai: 'red' },              // kamienny golem: powolny, wali pięściami
  gargoyle: { hp: 5,  speed: 108, r: 16, mass: 1.4, dmg: 1, score: 45, col: '#8b8f96', contact: false, fly: true, ai: 'gull' },  // gargulec: udaje posąg (wtedy jest twardy), potem lata i drapie
  skorpena: { hp: 40, speed: 66,  r: 48, mass: 20,  dmg: 1, score: 1300, col: '#5f9a6a', contact: false, name: 'SKORPENA' },     // boss: pół kobieta, pół wąż, cztery miecze
  dummy:    { hp: 3,  speed: 0,   r: 14, mass: 50,  dmg: 0, score: 5,   col: '#d9b45a', contact: false }               // strach na wróble (szkolenie)
};
function isBossType(t) { return t === 'boss' || t === 'archgull' || t === 'basilisk' || t === 'warthog' || t === 'serpent' || t === 'icedragon' || t === 'wyvern' || t === 'kraken' || t === 'titan' || t === 'bonedragon' || t === 'lich' || t === 'pampa' || t === 'witch' || t === 'waspqueen' || t === 'djinn' || t === 'pharaoh' || t === 'goldgolem' || t === 'greendragon' || t === 'skorpena'; }
function aiOf(e) { var d = ETYPES[e.type]; return (d && d.ai) || e.type; } // świnie walczą jak hieny
var BOSS_NAMES = { boss: 'Sęp Czarnoksiężnik', archgull: 'Arcymewa', castle: 'Obrona Zamku', basilisk: 'Bazyliszek', warthog: 'Guziec Dwa Kły', serpent: 'Pradawny Wąż', icedragon: 'Lodowy Smok', wyvern: 'Wiwerna', kraken: 'Kraken', titan: 'Magiczny Golem', bonedragon: 'Kościany Smok', lich: 'Lisz', pampa: 'Pampa', waspqueen: 'Królowa Os', witch: 'Wiedźma Kaczka', djinn: 'Dżinn', pharaoh: 'Faraon', goldgolem: 'Złoty Golem', greendragon: 'Zielony Smok', skorpena: 'Skorpena' };
var RATS_OF = { grey: 'ratthief', blue: 'ratblade', yellow: 'ratarcher', red: 'ratbrute' }; // Szczurzy Bandyci zamiast hien
var WATER_SLOW = 0.35, BUSH_SLOW = 0.55, RUBBLE_SLOW = 0.6; // spowolnienie w rzece, krzakach i na kamieniach
var WIND_SLOW = 0.42, WIND_SHOT = 0.5; // śnieżyca: o ile zwalnia ten, kto idzie prosto pod wiatr, i strzała lecąca pod wiatr
var BOAT_GRIP = 2.3; // łódka na jeziorze: rozpędza się i hamuje powoli, ale lepiej niż buty na lodzie
var ICE_GRIP = 1.7, CHILL_SLOW = 0.55, CHILL_TIME = 1.8; // lód: jak szybko buty łapią przyczepność; czar leminga spowalnia
var DUNE_SLOW = 0.6, NET_SLOW = 0.4, NET_TIME = 2.2; // wydmy na pustyni; siatka gekona spowalnia na chwilę

// ---------------------------------------------------------------------------
// Narzędzia
// ---------------------------------------------------------------------------
function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function angDiff(a, b) {
  var d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---------------------------------------------------------------------------
// Efekty: logika gry ich nie pokazuje, tylko je zgłasza. Przeglądarka (game.js) podstawia pod FX
// prawdziwe dźwięki, cząsteczki i napisy; gospodarz gry przez internet wysyła je też gościom.
// Dzięki temu logika działa bez przeglądarki (np. w testach albo kiedyś na serwerze).
// ---------------------------------------------------------------------------
function fxNoop() {}
var FX = { land: fxNoop, snd: fxNoop, burst: fxNoop, particle: fxNoop, text: fxNoop, shake: fxNoop, scroll: fxNoop, clear: fxNoop, tick: fxNoop, save: fxNoop };
// Nazwy dźwięków: muszą się zgadzać z SOUND w game.js (sprawdza to test)
var SND_NAMES = [
  'swing', 'spin', 'dash', 'hit', 'kill', 'hurt', 'coin', 'heart', 'join', 'down',
  'revive', 'wave', 'clear', 'block', 'enemySwing', 'slam', 'select', 'bow', 'wood', 'shoot',
  'empty', 'ammo', 'toss', 'magic', 'splash', 'screech', 'surf', 'spell', 'roar', 'over',
  'fireShot', 'neigh', 'creak', 'pickMouse', 'rescue', 'buzz', 'grunt', 'gaze', 'ping', 'drip'
];
var SND = makeSnd(SND_NAMES); // SND.swing() itd. — dźwięk zgłoszony przez logikę
function makeSnd(list) {
  var o = {};
  for (var i = 0; i < list.length; i++) o[list[i]] = sndFn(list[i]);
  return o;
  function sndFn(n) { return function () { FX.snd(n); }; }
}
function burst(x, y, n, col, spd, size) { FX.burst(x, y, n, col, spd, size); }
function addParticle(q) { FX.particle(q); } // q: {x, y, vx, vy, life, max, col, size}
function addText(x, y, text, col, size) { FX.text(x, y, text, col, size); }
function fxShake(n) { FX.shake(n); }
function saveSetting(k, v) { FX.save(k, v); }
var BTN_KEYS = ['atk', 'sp', 'dash', 'opt', 'tri', 'shot', 'test', 'left', 'right', 'any', 'l2', 'r2', 'inet'];
var sources = {};
var NULL_SRC = { mx: 0, my: 0, ax: 0, ay: 0, connected: false, prev: {} };
function getSource(id, isPad) {
  var s = sources[id];
  if (!s) {
    s = sources[id] = { id: id, isPad: isPad, prev: {}, mx: 0, my: 0, ax: 0, ay: 0, connected: true };
    for (var i = 0; i < BTN_KEYS.length; i++) s[BTN_KEYS[i]] = false;
  }
  return s;
}
// Odczyt sterowania w każdej klatce: inputBegin, potem każde źródło ustawia przyciski i seen = true, potem inputEnd.
// Źródło, którego nikt nie odczytał (pad odłączony), przestaje być connected.
function inputBegin() {
  for (var k in sources) {
    if (!sources.hasOwnProperty(k)) continue;
    var s = sources[k];
    for (var i = 0; i < BTN_KEYS.length; i++) s.prev[BTN_KEYS[i]] = s[BTN_KEYS[i]];
    s.seen = false;
  }
}
function inputEnd() { for (var k in sources) if (sources.hasOwnProperty(k)) sources[k].connected = sources[k].seen; }

// Jeden krok gry o dt sekund (sterowanie już odczytane do sources)
function gameStep(dt) {
  if (banner.t > 0) banner.t -= dt;
  if (diffToast > 0) diffToast -= dt;
  eachSource(function (s) { if (pressed(s, 'r2')) changeDiff(1); else if (pressed(s, 'l2')) changeDiff(-1); });
  updateIdle(dt);
  if (state === 'lobby') updateLobby(dt);
  else if (state === 'title') updateTitle(dt);
  else if (state === 'pick') updatePick(dt);
  else if (state === 'test') updateTest();
  else if (state === 'play') updatePlay(dt);
  else if (state === 'pause') updatePause();
  else if (state === 'gameover') updateGameOver(dt);
}

// Kto przez minutę niczego nie nacisnął, odchodzi z gry (wraca, gdy znów naciśnie X). Ostatniego gracza na wyprawie nie wyrzucamy: gra staje na pauzie
var IDLE_MAX = 60, IDLE_WARN = 10;
function sourceBusy(s) { // czy na tym sterowaniu ktoś coś teraz robi
  if (!s || !s.connected) return false;
  var aim = Math.abs(s.ax - (s.oax || 0)) + Math.abs(s.ay - (s.oay || 0)) > 0.05; s.oax = s.ax; s.oay = s.ay;
  if (aim || s.mx * s.mx + s.my * s.my > 0.04) return true;
  for (var i = 0; i < BTN_KEYS.length; i++) if (s[BTN_KEYS[i]]) return true;
  return false;
}
function updateIdle(dt) {
  var i, p, n = 0;
  if (state !== 'lobby' && state !== 'play') return;
  for (i = 0; i < players.length; i++) if (!players[i].auto && !players[i].cpu) n++;
  for (i = players.length - 1; i >= 0; i--) {
    p = players[i]; if (p.auto || p.cpu) continue;
    if (sourceBusy(sources[p.src]) || p.down) { p.idleT = 0; continue; } // leżący czeka na pomoc
    p.idleT = (p.idleT || 0) + dt;
    if (p.idleT < IDLE_MAX) continue;
    if (state === 'play' && n < 2) { p.idleT = 0; state = 'pause'; return; }
    addText(p.x, p.y - 50, p.hero.short + ' odchodzi', p.col.light); dropPlayer(p); n--;
  }
}
function pressed(s, k) { return !!(s && s.connected && s[k] && !s.prev[k]); }
function eachSource(fn) { for (var k in sources) if (sources.hasOwnProperty(k) && sources[k].connected) fn(sources[k]); }

// ---------------------------------------------------------------------------
// Stan gry
// ---------------------------------------------------------------------------
var state = 'lobby'; // title i pick (menu na początku) | lobby (Jeleniowo, kraina 0) | test | play | pause | gameover
var players = [];
var enemies = [], projectiles = [], pickups = [], marks = [];
var nextId = 1; // numery wrogów i legionistów (gość gry przez internet płynnie ich przesuwa)
var hazards = []; // gejzery Arcymewy: najpierw ostrzeżenie, potem wybuch wody
var wave = 0, waveState = '', waveTimer = 0, spawnQueue = [], spawnTimer = 0;
var banner = { text: '', sub: '', t: 0 };
var swingCounter = 0, overTimer = 0;
var done = {}; // ukończone krainy: klucz krainy -> najwyższy poziom trudności, na którym ją ukończono

function playerBySrc(id) { for (var i = 0; i < players.length; i++) if (players[i].src === id) return players[i]; return null; }
function playerBySlot(slot) { for (var i = 0; i < players.length; i++) if (players[i].slot === slot) return players[i]; return null; }
function freeSlot() { for (var i = 0; i < 4; i++) if (!playerBySlot(i)) return i; return -1; }

// Wyposażenie: broń i broń dystansowa mają numer bohatera, do którego należą (0 = Witek, 1 = Leon...), a każdy bohater
// może wziąć dowolną. p.gear = { h: postać, w: broń, s: broń dystansowa, f: strój, c: kolor }; -1 = to, co postać ma sama z siebie.
var WEAPON_NAMES = ['Miecz i tarcza', 'Dwie szable', 'Wielki miecz', 'Szpada', 'Dwa sztylety', 'Kostur', 'Toporek', 'Halabarda',
  'Maczuga', 'Włócznia', 'Młot bojowy', 'Długi łuk', 'Kusza', 'Różdżka ognia', 'Różdżka wody', 'Różdżka powietrza', 'Różdżka ziemi',
  'Topór wahadłowy', 'Kilof', 'Świder', 'Latarnia na łańcuchu', 'Katana', 'Szabla', 'Czarna szabla i tarcza', 'Trójząb',
  'Szable z kłów Pampy', 'Młot z Kamiennego Golema', 'Szpada Królowej Os', 'Maczuga Guźca', 'Lodowe Ostrze', 'Różdżka Sępa', 'Różdżka Lisza', 'Różdżka Kaczki', 'Różdżka Arcymewy', 'Trójząb Krakena', 'Chepesz Faraona']; // od 25: nagrody od sołtysów (Warsztat Bobra Benjamina)
var WEAPON_NOTES = { 17: 'tnie dwa razy: tam i z powrotem', 18: 'głazaki i skrzynie: potrójna siła', 19: 'wierci bez przerwy', 20: 'trafia wszystkich dookoła', 21: 'cios zaraz po uniku: podwójny', 22: 'szybkie i szerokie cięcia', 23: 'biała tarcza zasłania przód', 25: 'każdy kieł tnie o połowę mocniej', 26: 'głazaki i skrzynie: potrójna siła', 27: 'żądli mocno i szybko', 28: 'zmiata wrogów z drogi', 29: 'wielki miecz z lodu', 30: 'magia ognia', 31: 'magia powietrza', 32: 'magia ziemi', 33: 'magia wody', 34: 'najdłuższe zęby na morzu', 35: 'szybki jak szabla, a tnie o wiele mocniej' }; // co broń ma wyjątkowego
var RANGED_NAMES = ['Kusza', 'Łuk', 'Oszczepy', 'Shurikeny', 'Noże', 'Czary ognia', 'Długi łuk', 'Lekka kusza', 'Śmierdzące bomby',
  'Jajka', 'Oszczepy Jurka', 'Łuk Eli', 'Kusza Michała', 'Noże Ali', 'Shurikeny Darka', 'Łuk Justyny', 'Oszczepy Puni', 'Toporki Pitera', 'Noże Agaty', 'Kusza Antka'];
var FIRE_RNG = 5; // ogniste pociski to magia: tylko z różdżki, łuczarz ich nie ma
var RANGED_SHOP = 9; // tyle pierwszych broni ma łuczarz; późniejsi bohaterowie wyjmują swoją ze skrzyni
var FIT_NAMES = ['Zbroja', 'Zbroja skórzana', 'Szata czarodzieja', 'Pustynne szaty', 'Złota zbroja łuskowa', 'Skóra barbarzyńcy', 'Futro z yeti', 'Ozdobna szata', 'Kolczuga', 'Fartuch hutnika',
  'Dworski kaftan', 'Strój muszkietera', 'Strój ogrodnika', 'Szata faraona', 'Strój dżinna', 'Płaszcz Żmii', 'Lisi płaszcz', 'Żeliwna zbroja z żarem', 'Jesienny sweter',
  'Ciepły kożuch', 'Sweter w renifery', 'Lodowa zbroja', 'Strój górnika', 'Kryształowa zbroja', 'Płaszcz Feniksa', 'Aztecka szata z lilii', 'Strój jaguara', 'Płaszcz z piór kecala', 'Szata Kapłana Słońca',
  'Płaszcz kapitana', 'Strój księcia', 'Sztormiak', 'Sweter rybaka', 'Zbroja z Łusek Pradawnego Węża', 'Kościana Zbroja', 'Wiwernia Zbroja', 'Złota Zbroja Golema',
  'Przeszywanica', 'Sępi Płaszcz', 'Płaszcz Bazyliszka', 'Strój Łowcy']; // 10-24: po trzy na miasto, 25-28: Kumaki, 33-36: warsztat, 37 i 38: Podgrodzie, 39 i 40: Kumaki
var FIT_HP = { 33: 2, 34: 1, 35: 1, 36: 2 }, BONE_FIT = 34, WYVERN_FIT = 35, GOLEM_FIT = 36; // zbroje z warsztatu: dodatkowe serca; kościana odbija co czwarty cios, a w wiwerniej unik wraca szybciej
var FIT_NOTES = { 33: '+2 serca', 34: '+1 serce, co czwarty cios się odbija', 35: '+1 serce, unik wraca o jedną trzecią szybciej', 36: '+2 serca, nic cię nie przewróci' };
// Klasa każdego pancerza (kolejność jak w FIT_NAMES): L lekki, C ciężki, M magiczny, A łuczniczy. Działa też własny strój bohatera
var FIT_CLASS = 'CLMLCLCMCC' + 'LALMMLACAC' + 'ACCMMMLAMA' + 'LLACCLCAMCA';
var FIT_CLASSES = { L: { n: 'lekki', note: 'biegasz trochę szybciej' }, C: { n: 'ciężki', note: 'łatwiej blokujesz ciosy' }, M: { n: 'magiczny', note: 'ult i czary wracają szybciej' }, A: { n: 'łuczniczy', note: 'strzelasz trochę szybciej' } };
var LIGHT_SPEED = 1.06, HEAVY_BLOCK = 0.08, HEAVY_ARC = 0.25, MAGIC_CD = 0.92, ARCHER_CD = 0.9; // ile daje klasa
function fitClass(f) { return FIT_CLASS.charAt(f) || 'L'; }
function wears(p, c) { return p.fit !== undefined && fitClass(p.fit) === c; }
// Pancerze, które krawiec szyje dopiero po pokonaniu bossów (na dowolnym poziomie): numer stroju -> klucze lokacji
var FIT_NEED = { 38: ['czerwonyzamek'], 28: ['grzybowylas'], 39: ['bazyliszek'], 26: ['roj'], 40: ['grzybowylas', 'bazyliszek', 'roj'] };
function fitMissing(f) { // klucze lokacji, w których boss jeszcze czeka
  return (FIT_NEED[f] || []).filter(function (k) { var s = STAGES[stageNo(k)]; return done[k] === undefined && !(s.was && done[s.was] !== undefined); });
}
function fitTown(f) { for (var i = 1; i < STAGES.length; i++) if (STAGES[i].L.home && STAGES[i].L.map.fits.indexOf(f) >= 0) return i; return 0; } // miasto, w którym krawiec go szyje
function fitBosses(f) { return fitMissing(f).map(function (k) { return BOSS_NAMES[STAGES[stageNo(k)].boss]; }); }
var WEAPON_KEYS = ['atkTime', 'atkCd', 'reach', 'arc', 'dmg', 'kb', 'style', 'shield', 'back', 'crush', 'iai'];
// ---------------------------------------------------------------------------
// Bronie. Numery 0–7 to bronie, z którymi bohaterowie zaczynają; dalej bronie z kuźni i różdżki ze świątyń. Co gdzie
// można dostać, mówią pola wpns, mags i fits miasteczek (HOME, SANDS, FOXTOWN, BARBAR, MOLETOWN, KUMAKI, CEZAREA, GOLCOWKA).
// back: topór wraca i tnie drugi raz; crush: tyle razy mocniej w kamiennych wrogów, skrzynie i barykady.
// main: 'bow' / 'xbow' = X strzela bez końca, a trójkąt to słaby sztylet; 'wand' = X pocisk, kwadrat i trójkąt to czary żywiołu elem.
// Kto walczy bronią białą, strzela trójkątem i ma na to tylko kilka strzał.
// ---------------------------------------------------------------------------
var WEAPONS = [];
(function () { for (var i = 0; i < 8; i++) { var w = {}; for (var k = 0; k < WEAPON_KEYS.length; k++) w[WEAPON_KEYS[k]] = HEROES[i][WEAPON_KEYS[k]]; WEAPONS.push(w); } })();
WEAPONS.push(
  { atkTime: 0.24, atkCd: 0.5, reach: 50, arc: 1.7, dmg: 2, kb: 320, style: 'swing' },   // 8 maczuga
  { atkTime: 0.2, atkCd: 0.36, reach: 90, arc: 0.55, dmg: 1, kb: 190, style: 'thrust' }, // 9 włócznia
  { atkTime: 0.34, atkCd: 0.8, reach: 66, arc: 2.2, dmg: 3, kb: 420, style: 'swing' },   // 10 młot bojowy
  { main: 'bow', atkTime: 0.16, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'arrow', spd: 640, dmg: 1, cd: 0.4, kb: 110, pierce: 2 } },
  { main: 'xbow', atkTime: 0.16, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'bolt', spd: 560, dmg: 2, cd: 0.8, kb: 240 } },
  { main: 'wand', elem: 'fire', atkTime: 0.2, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'fire', spd: 400, dmg: 1, cd: 0.4, kb: 110 } },
  { main: 'wand', elem: 'water', atkTime: 0.2, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'waterball', spd: 380, dmg: 1, cd: 0.4, kb: 190 } },
  { main: 'wand', elem: 'wind', atkTime: 0.2, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'windball', spd: 500, dmg: 1, cd: 0.38, kb: 280, pierce: 2 } },
  { main: 'wand', elem: 'earth', atkTime: 0.2, atkCd: 0.5, reach: 42, arc: 1.3, dmg: 1, kb: 80, style: 'swing', shot: { kind: 'stoneball', spd: 340, dmg: 2, cd: 0.72, kb: 260 } },
  { atkTime: 0.5, atkCd: 0.95, reach: 78, arc: 2.6, dmg: 2, kb: 260, style: 'swing', back: true }, // 17 topór wahadłowy
  { atkTime: 0.24, atkCd: 0.46, reach: 58, arc: 1.2, dmg: 2, kb: 170, style: 'swing', crush: 3 },  // 18 kilof
  { atkTime: 0.15, atkCd: 0.2, reach: 64, arc: 0.6, dmg: 1, kb: 50, style: 'thrust' },             // 19 świder
  { atkTime: 0.3, atkCd: 0.48, reach: 62, arc: 6.2, dmg: 1, kb: 170, style: 'swing' },             // 20 latarnia na łańcuchu
  { atkTime: 0.15, atkCd: 0.3, reach: 68, arc: 1.9, dmg: 1.5, kb: 150, style: 'swing', iai: 2 }, // 21 katana: cios zaraz po uniku jest dwa razy mocniejszy
  { atkTime: 0.18, atkCd: 0.25, reach: 60, arc: 2.5, dmg: 1, kb: 170, style: 'swing' }, // 22 szabla: szybka i szeroka
  { atkTime: 0.2, atkCd: 0.32, reach: 56, arc: 2.2, dmg: 1, kb: 180, style: 'swing', shield: true }, // 23 czarna szabla i biała tarcza
  { atkTime: 0.2, atkCd: 0.38, reach: 84, arc: 0.7, dmg: 1.5, kb: 220, style: 'thrust' }); // 24 trójząb
// Nagrody od sołtysów (od 25): lepsze wersje zwykłych broni. WPN_BASE: jak która walczy, wygląda i jaki ma ult
var WPN_BASE = { 25: 1, 26: 10, 27: 3, 28: 8, 29: 2, 30: 13, 31: 15, 32: 16, 33: 14, 34: 24, 35: 22 };
function wpnBase(w) { return WPN_BASE[w] === undefined ? w : WPN_BASE[w]; }
(function () {
  var UP = { 25: { dmg: 1.5 }, 26: { dmg: 4, crush: 3 }, 27: { dmg: 1.6, atkCd: 0.8 }, 28: { dmg: 3, kb: 460 }, 29: { dmg: 1.5, reach: 6 }, 34: { dmg: 2.2, reach: 6 }, 35: { dmg: 1.7, reach: 6 } }, n, k, B, W;
  for (n = 25; n < 36; n++) {
    B = WEAPONS[WPN_BASE[n]]; W = {}; for (k in B) W[k] = B[k];
    if (B.shot) { W.shot = {}; for (k in B.shot) W.shot[k] = B.shot[k]; W.shot.dmg += 0.6; W.shot.cd *= 0.9; W.shot.spd *= 1.1; }
    else { k = UP[n]; W.dmg = n === 25 || n === 27 || n === 29 ? B.dmg * k.dmg : k.dmg; W.kb = k.kb || B.kb; if (k.crush) W.crush = k.crush; if (k.reach) W.reach += k.reach; if (k.atkCd) W.atkCd *= k.atkCd; }
    WEAPONS.push(W);
  }
})();
// ---------------------------------------------------------------------------
// Ulty: kwadrat, każda broń (poza różdżkami) ma swój. n: nazwa w kuźni, k: rodzaj, t: czas, cd: przerwa, r: zasięg.
// spin = kręci się (hits: ile razy trafia), dash = szarża w stronę p.spA (spd; tick: co ile trafia znowu), stab = seria pchnięć (arc: szerokość),
// guard = mocna obrona przez t sekund, shoot = hits salw po num strzałów (spread: kąt między nimi), slam = uderzenie w połowie czasu (fn: co robi).
// ---------------------------------------------------------------------------
var ULTS = {
  0: { n: 'mur tarczy', k: 'guard', t: 4, cd: 9 },
  1: { n: 'szarża dwóch szabli', k: 'dash', t: 0.34, cd: 3.5, spd: 620, r: 58, dmg: 2, kb: 200 },
  2: { n: 'młynek', k: 'spin', t: 0.45, cd: 3, r: 80, dmg: 3, kb: 300, hits: 1 },
  3: { n: 'grad pchnięć', k: 'stab', t: 0.6, cd: 4, r: 92, dmg: 1, kb: 60, hits: 5, arc: 0.9 },
  4: { n: 'krąg sztyletów', k: 'shoot', t: 0.35, cd: 4, hits: 1, num: 10, spread: Math.PI / 5, shot: { kind: 'dagger', spd: 430, dmg: 1.5, kb: 140, life: 0.5 } },
  5: { n: 'fala mocy', k: 'slam', t: 0.4, cd: 4, fn: function (p) { quake(p, 0, 135, 1, 560, '#c8b0ff'); sweepShots(p.x, p.y, 135); } },
  6: { n: 'wracający topór', k: 'shoot', t: 0.25, cd: 4, hits: 1, num: 1, spread: 0, shot: { kind: 'axe', spd: 470, dmg: 2, kb: 160, pierce: 99, r: 14, life: 1.6, back: 0.55 } },
  7: { n: 'szarża szpicem', k: 'dash', t: 0.42, cd: 4, spd: 580, r: 78, dmg: 3, kb: 420, arc: 1.2, point: true },
  8: { n: 'miażdżący cios', k: 'slam', t: 0.4, cd: 4, fn: function (p) { quake(p, 46, 72, 4, 420, '#d8c8a8'); } },
  9: { n: 'rzut włócznią', k: 'shoot', t: 0.25, cd: 4, hits: 1, num: 1, spread: 0, shot: { kind: 'javelin', spd: 760, dmg: 4, kb: 260, pierce: 9, r: 10 } },
  10: { n: 'trzęsienie ziemi', k: 'slam', t: 0.55, cd: 5, fn: function (p) { quake(p, 24, 125, 4, 460, '#e8b060'); } },
  11: { n: 'wachlarz strzał', k: 'shoot', t: 0.3, cd: 4, hits: 1, num: 9, spread: 0.13, shot: { kind: 'arrow', spd: 620, dmg: 1.5, kb: 120, pierce: 2 } },
  12: { n: 'seria bełtów', k: 'shoot', t: 0.6, cd: 4.5, hits: 6, num: 1, spread: 0, shot: { kind: 'bolt', spd: 620, dmg: 1.5, kb: 140 } },
  17: { n: 'wielkie wahadło', k: 'spin', t: 0.9, cd: 5, r: 96, dmg: 2, kb: 220, hits: 3 },
  18: { n: 'pęknięcie skały', k: 'slam', t: 0.4, cd: 4.5, fn: function (p) { for (var i = 0; i < 4; i++) quake(p, 40 + i * 48, 40, 3, 200, '#c8a878'); } },
  19: { n: 'szarża świdrem', k: 'dash', t: 0.6, cd: 4.5, spd: 420, r: 62, dmg: 1, kb: 40, arc: 1.4, point: true, tick: 0.1 },
  20: { n: 'ognisty krąg', k: 'spin', t: 0.5, cd: 5, r: 84, dmg: 3, kb: 260, hits: 1, fire: true },
  21: { n: 'błyskawiczne cięcie', k: 'dash', t: 0.16, cd: 4, spd: 1250, r: 60, dmg: 4, kb: 120 },
  22: { n: 'lecący półksiężyc', k: 'shoot', t: 0.25, cd: 3.5, hits: 1, num: 1, spread: 0, shot: { kind: 'crescent', spd: 440, dmg: 3, kb: 240, pierce: 99, r: 26, life: 0.75 } },
  23: { n: 'lustrzana tarcza', k: 'guard', t: 3, cd: 8, mirror: true },
  24: { n: 'wir wodny', k: 'slam', t: 0.4, cd: 5, fn: function (p) { for (var i = -1; i <= 1; i++) addSpell('wave', p, 0.45, { a: p.spA + i * 2.1 }); spellHits(p.x, p.y, WAVE_R, 2, 420, p); sweepShots(p.x, p.y, WAVE_R); SND.splash(); } }
};
for (var ultN in WPN_BASE) if (ULTS[WPN_BASE[ultN]]) ULTS[ultN] = ULTS[WPN_BASE[ultN]];
var CAST_TIME = 0.9; // jak długo widać żywioł na bohaterze, który rzucił czar
function quake(p, d, r, dmg, kb, col) { // uderzenie w ziemię d jednostek przed bohaterem
  var x = p.x + Math.cos(p.spA) * d, y = p.y + Math.sin(p.spA) * d, i, b;
  addSpell('quake', p, 0.5, { x: x, y: y, r: r, col: col }); spellHits(x, y, r, dmg, kb, p); burst(x, y, 12, col, 200, 5); SND.slam(); fxShake(5);
  for (i = obstacles.length - 1; i >= 0; i--) { // skrzynie, barykady i murki
    b = obstacles[i]; if (!b.breakable) continue;
    if (dist2(x, y, clamp(x, b.x - b.w / 2, b.x + b.w / 2), clamp(y, b.y - b.h / 2, b.y + b.h / 2)) < r * r) damageBarricade(i, dmg * (p.hero.crush || 1), p, b.x, b.y);
  }
}
function startUlt(p, aiming) {
  var U = ULTS[p.hero.wpn];
  if (!aiming) autoAim(p, U.k === 'shoot' ? 420 : 200, 0.8);
  p.spK = U.k; p.spA = p.face; p.spN = 0; p.spCd = p.spMax = U.cd * (wears(p, 'M') ? MAGIC_CD : 1); p.swing = ++swingCounter;
  if (U.k === 'guard') { p.guardT = U.t; burst(p.x, p.y, 18, '#ffe9a0', 170, 4); SND.block(); return; }
  p.spT = p.spDur = U.t; p.atkT = 0;
  if (U.k === 'dash') SND.dash();
  if (U.fire) { addSpell('flames', p, 0.6); SND.fireShot(); }
  if (U.k !== 'shoot') SND.spin();
}
function ultStep(p, dt) { // jedna klatka trwającego ulta
  var U = ULTS[p.hero.wpn], k = 1 - p.spT / p.spDur, i, a, H;
  if (!U || U.k !== p.spK) { p.spT = 0; return; }
  if (U.k !== 'shoot' && U.k !== 'spin') p.face = p.spA;
  if (U.k === 'dash') {
    p.x += Math.cos(p.spA) * U.spd * dt; p.y += Math.sin(p.spA) * U.spd * dt;
    addParticle({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.3, max: 0.3, col: p.col.light, size: 7 });
    if (U.tick && Math.floor((U.t - p.spT) / U.tick) > p.spN) { p.spN++; p.swing = ++swingCounter; }
  } else if (U.k === 'spin' || U.k === 'stab') {
    if (Math.floor(k * U.hits) > p.spN) { p.spN++; p.swing = ++swingCounter; if (U.k === 'stab') SND.swing(); }
  } else if (U.k === 'slam') { if (k >= 0.5 && !p.spN) { p.spN = 1; U.fn(p); } }
  else while (p.spN < U.hits && k * U.hits >= p.spN) { // salwy
    p.spN++; H = U.shot;
    for (i = 0; i < U.num; i++) {
      a = p.face + (i - (U.num - 1) / 2) * U.spread;
      heroShots.push({ x: p.x + Math.cos(a) * (p.r + 4), y: p.y - 4 + Math.sin(a) * (p.r + 4), vx: Math.cos(a) * H.spd, vy: Math.sin(a) * H.spd, r: H.r || 6, kind: H.kind, dmg: H.dmg, kb: H.kb, pierce: H.pierce || 1, splash: 0, life: H.life || 1.5, back: H.back || 0, p: p, hit: [], rot: a });
    }
    SND.toss();
  }
}
function ownWpn(p) { return HEROES[p.gear.h].w0 || p.gear.h; }
var SPELLS = { // nazwy na szyldzie i czas odnowienia: a = kwadrat, b = trójkąt
  fire: { col: '#ff7a2a', x: 'ognisty pocisk', a: 'wielka kula ognia', b: 'płomienie dookoła', acd: 3.5, bcd: 3 },
  water: { col: '#4aa8ff', x: 'kula wody', a: 'leczenie najbliższego', b: 'krótka fala', acd: 8, bcd: 2.5 },
  wind: { col: '#c8f0ea', x: 'kula wiatru', a: 'tornado', b: 'odepchnięcie', acd: 6, bcd: 2.5 },
  earth: { col: '#b07a42', x: 'kamień', a: 'ściana na 5 sekund', b: 'kamienie dookoła', acd: 5, bcd: 3 }
};
var spells = []; // działające czary: { kind, x, y, a: kierunek, t, max, p, tick }
var HEAL_RANGE = 260, BOOM_R = 84, FLAME_R = 82, STONE_R = 78, WAVE_R = 135, PUSH_R = 135, TORNADO_R = 48, WALL_TIME = 5;
function addSpell(kind, p, max, o) { var s = { kind: kind, x: p.x, y: p.y, a: p.face, t: max, max: max, p: p, tick: 0 }, k; for (k in o) if (o.hasOwnProperty(k)) s[k] = o[k]; spells.push(s); return s; }
function spellHits(x, y, r, dmg, kb, p, a, arc) { // rani (albo tylko odpycha) wszystkich wrogów w kole lub wycinku koła
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.air || e.spawnT > 0) continue;
    var q = e.body ? nearPart(e, x, y) : e, rr = r + q.r, ang = Math.atan2(q.y - y, q.x - x);
    if (dist2(x, y, q.x, q.y) > rr * rr || (arc && Math.abs(angDiff(ang, a)) > arc / 2 + 0.2)) continue;
    if (dmg) damageEnemy(e, dmg, x, y, kb, p); else { e.kx += Math.cos(ang) * kb / e.mass; e.ky += Math.sin(ang) * kb / e.mass; e.flash = 0.08; }
  }
}
function sweepShots(x, y, r, a, arc) { // fala i podmuch zdmuchują pociski wrogów
  for (var i = projectiles.length - 1; i >= 0; i--) { var q = projectiles[i]; if (dist2(x, y, q.x, q.y) < r * r && (!arc || Math.abs(angDiff(Math.atan2(q.y - y, q.x - x), a)) < arc / 2 + 0.2)) { burst(q.x, q.y, 5, '#fff', 110); projectiles.splice(i, 1); } }
}
function healTarget(p) { // najbliższa ranna postać: bohater, żołnierz albo król; gdy wszyscy zdrowi, to sam mag
  var best = null, bd = HEAL_RANGE * HEAL_RANGE, L = players.concat(allies);
  if (king) L.push(king);
  for (var i = 0; i < L.length; i++) {
    var q = L[i], d = dist2(p.x, p.y, q.x, q.y);
    if (q === p || q.auto || duelOn() && (q.down || duelTeam(q) !== duelTeam(p)) || (!q.down && q.hp >= q.maxhp) || d > bd || (q.king && q.down)) continue;
    bd = d; best = q;
  }
  return best || (p.hp < p.maxhp ? p : null);
}
function castA(p) { // kwadrat; zwraca, czy czar się udał
  var c = Math.cos(p.face), s = Math.sin(p.face), el = p.hero.elem, q, i, w;
  if (el === 'fire') {
    heroShots.push({ x: p.x + c * (p.r + 8), y: p.y - 4 + s * (p.r + 8), vx: c * 380, vy: s * 380, r: 11, kind: 'bigfire', dmg: 1, kb: 200, pierce: 1, splash: 0, boom: BOOM_R, life: 0.65, p: p, hit: [], rot: 0 });
    SND.fireShot();
  } else if (el === 'water') {
    q = healTarget(p);
    if (!q) { addText(p.x, p.y - p.hero.top - 14, 'wszyscy zdrowi', '#bfe8ff', 13); return false; }
    if (q.down) { q.down = false; q.hp = 2; q.inv = 1.5; q.revive = 0; } else q.hp = Math.min(q.maxhp, q.hp + 2);
    addSpell('heal', p, 0.7, { x: q.x, y: q.y, fx: p.x, fy: p.y });
    addText(q.x, q.y - 40, '+2', '#7dffb0', 18); burst(q.x, q.y, 14, '#8fe8ff', 140); SND.heart();
  } else if (el === 'wind') { addSpell('tornado', p, 3.6, { x: p.x + c * 40, y: p.y + s * 40 }); SND.spin(); }
  else {
    for (i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].kind === 'spellwall' && obstacles[i].slot === p.slot) obstacles.splice(i, 1);
    w = Math.abs(c) > Math.abs(s);
    obstacles.push({ kind: 'spellwall', x: clamp(p.x + c * 50, ARENA.x0 + 12, ARENA.x1 - 12), y: clamp(p.y + s * 50, ARENA.y0 + 12, ARENA.y1 - 12), w: w ? 24 : 96, h: w ? 96 : 24, life: WALL_TIME, slot: p.slot });
    burst(p.x + c * 50, p.y + s * 50, 20, '#b07a42', 170, 5); SND.slam(); fxShake(3);
  }
  return true;
}
function castB(p) { // trójkąt
  var el = p.hero.elem, x = p.x, y = p.y;
  if (el === 'fire') { addSpell('flames', p, 0.6); spellHits(x, y, FLAME_R, 2, 190, p); SND.fireShot(); }
  else if (el === 'water') { addSpell('wave', p, 0.45); spellHits(x, y, WAVE_R, 1, 430, p, p.face, 1.5); sweepShots(x, y, WAVE_R, p.face, 1.5); SND.splash(); }
  else if (el === 'wind') { addSpell('push', p, 0.4); spellHits(x, y, PUSH_R, 0, 640, p); sweepShots(x, y, PUSH_R); SND.dash(); }
  else { addSpell('stones', p, 0.6); spellHits(x, y, STONE_R, 2, 230, p); SND.spin(); }
}
function updateSpells(dt) {
  var i, j, s, e;
  for (i = spells.length - 1; i >= 0; i--) {
    s = spells[i]; s.t -= dt; if (duelOn()) duelAs(s.p);
    if (s.kind === 'flames' || s.kind === 'stones') { s.x = s.p.x; s.y = s.p.y; }
    if (s.kind === 'tornado') {
      s.x = clamp(s.x + Math.cos(s.a) * 75 * dt, ARENA.x0 + 20, ARENA.x1 - 20); s.y = clamp(s.y + Math.sin(s.a) * 75 * dt, ARENA.y0 + 20, ARENA.y1 - 20);
      for (j = 0; j < enemies.length; j++) { e = enemies[j]; if (!e.dead && !e.air && e.spawnT <= 0 && e.mass < 6 && dist2(e.x, e.y, s.x, s.y) < 85 * 85) { e.x += (s.x - e.x) * dt * 1.6; e.y += (s.y - e.y) * dt * 1.6; } } // wciąga lżejszych
      s.tick -= dt;
      if (s.tick <= 0) { s.tick = 0.45; spellHits(s.x, s.y, TORNADO_R, 1, 30, s.p); }
    }
    if (s.t <= 0) spells.splice(i, 1);
  }
  if (duelOn()) duelAs(null);
  for (i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].kind === 'spellwall') { obstacles[i].life -= dt; if (obstacles[i].life <= 0) { burst(obstacles[i].x, obstacles[i].y, 16, '#b07a42', 120, 4); obstacles.splice(i, 1); } }
}
function boomShot(hs) { // wielka kula ognia wybucha
  addSpell('boom', hs.p, 0.4, { x: hs.x, y: hs.y }); spellHits(hs.x, hs.y, hs.boom, 2, 260, hs.p);
  burst(hs.x, hs.y, 26, '#ff8a1a', 260, 5); fxShake(5); SND.slam();
}
var HERO_MIX = {}; // gotowe mieszanki "postać,broń,dystansowa"; goście dostają samą nazwę mieszanki (encodeState)
function steadyAim(S, k) { // średni bohaterowie strzelają najlepiej
  if (k === 1) return S;
  var o = {}, i;
  for (i in S) if (S.hasOwnProperty(i)) o[i] = S[i];
  o.dmg = S.dmg * k; o.cd = S.cd / k; o.spd = S.spd * 1.1;
  return o;
}
function mixHero(h, w, s) {
  var key = h + ',' + w + ',' + s, m = HERO_MIX[key], k, i;
  if (m) return m;
  m = {};
  for (k in HEROES[h]) if (HEROES[h].hasOwnProperty(k)) m[k] = HEROES[h][k];
  for (i = 0; i < WEAPON_KEYS.length; i++) m[WEAPON_KEYS[i]] = WEAPONS[w][WEAPON_KEYS[i]];
  m.main = WEAPONS[w].main || ''; m.elem = WEAPONS[w].elem || '';
  m.shot = steadyAim(WEAPONS[w].shot || HEROES[s].shot, SIZES[m.size].shot); m.wpn = w; m.rng = s; m.mix = key;
  HERO_MIX[key] = m;
  return m;
}
var gearBook = {}; // zapamiętane wyposażenie: 'm0'..'m3' = miejsca na tym komputerze, 'neti...' = goście (tylko u gospodarza)
function gearKey(p) { return /^net/.test(String(p.src)) ? String(p.src) : 'm' + p.slot; }
function goodGear(g) { // null, gdy zapis jest zepsuty
  var lim = { h: [0, HEROES.length], w: [-1, WEAPONS.length], s: [-1, HEROES.length], f: [-1, FIT_NAMES.length], c: [0, COLORS.length] }, o = {}, k;
  if (!g || typeof g !== 'object') return null;
  for (k in lim) { if (typeof g[k] !== 'number' || g[k] % 1 !== 0 || g[k] < lim[k][0] || g[k] >= lim[k][1]) return null; o[k] = g[k]; }
  if (o.s === FIRE_RNG) o.s = -1; // stary zapis
  return o;
}
function loadGear(str) { // z localStorage
  var o = null, i, g;
  try { o = JSON.parse(str); } catch (e) {}
  for (i = 0; o && i < 4; i++) { g = goodGear(o['m' + i]); if (g) gearBook['m' + i] = g; }
}
function saveGear(p) {
  var o = {}, i;
  gearBook[gearKey(p)] = goodGear(p.gear);
  for (i = 0; i < 4; i++) if (gearBook['m' + i]) o['m' + i] = gearBook['m' + i];
  saveSetting('jeleniowo_stroj', JSON.stringify(o));
}
function colorTaken(c, me) { for (var i = 0; i < players.length; i++) if (players[i] !== me && players[i].gear.c === c) return true; return false; }
function nextColor(c, d, me) { // dwoje graczy nie może mieć tego samego koloru
  for (var i = 0; i < COLORS.length; i++) { c = (c + d + COLORS.length) % COLORS.length; if (!colorTaken(c, me)) break; }
  return c;
}
function applyGear(p) {
  var g = p.gear;
  p.heroIdx = g.h;
  p.hero = mixHero(g.h, g.w < 0 ? ownWpn(p) : g.w, g.s < 0 ? g.h : g.s);
  p.fit = g.f < 0 ? HEROES[g.h].fit : g.f;
  p.col = COLORS[g.c];
  p.r = p.hero.r;
}

function newPlayer(srcId, slot) {
  var p = { src: srcId, slot: slot, swingSide: 1, shop: '' };
  p.gear = goodGear(gearBook[gearKey(p)]) || { h: slot, w: -1, s: -1, f: -1, c: slot };
  if (colorTaken(p.gear.c, p)) p.gear.c = nextColor(p.gear.c, 1, p);
  applyGear(p);
  resetPlayer(p);
  return p;
}
function setHero(p, idx) {
  p.gear.h = (idx + HEROES.length) % HEROES.length;
  applyGear(p);
}
function resetPlayer(p) {
  placeAtEntry(p);
  p.maxhp = heroMaxHp(p); p.hp = p.maxhp; p.down = false; p.revive = 0;
  p.atkT = 0; p.atkCd = 0; p.spT = 0; p.spCd = 0; p.dashT = 0; p.dashCd = 0;
  p.dx = 0; p.dy = 0; p.kx = 0; p.ky = 0; p.inv = 0; p.walk = 0; p.swing = 0;
  p.score = 0; p.kills = 0; p.shotCd = 0; p.shotT = 0; p.charge = 0; p.ammo = MAXAMMO;
  p.fallT = 0; p.fallImm = 0; p.flameCd = 0; p.frogT = 0; p.frogImm = 0; p.rootT = 0; p.frozenT = 0; p.frostImm = 0; p.chillT = 0; p.hexT = 0; p.ix = 0; p.iy = 0; p.toss = null; p.twN = 0; p.crashT = 0; p.magT = 0; p.water = 0; p.fillT = 0; p.pourT = 0;
  p.spK = ''; p.spA = 0; p.spN = 0; p.spDur = 1; p.guardT = 0; p.castT = 0; p.castK = '';
}
function addPlayer(srcId) {
  var slot = freeSlot();
  if (slot < 0) return null;
  var p = newPlayer(srcId, slot);
  players.push(p);
  players.sort(function (a, b) { return a.slot - b.slot; });
  if (state === 'play' && waveState !== 'travel' && spawnQueue.length && humans() > 1) spawnQueue = scaleQueue(spawnQueue, teamSize() / Math.max(1, teamSize() - 1)); // więcej graczy = więcej wrogów
  if (state === 'play' && bigLand(land) && players.length > 1) { // w mieście i w wiosce dochodzi do kolegi, a nie na skraj mapy
    var pal = players[0] === p ? players[1] : players[0];
    p.x = pal.x + 20; p.y = pal.y + 20; pushOut(p);
    if (town) for (var tg = 0; tg < town.gangs.length; tg++) if (!town.gangs[tg].out) town.gangs[tg].q = scaleQueue(town.gangs[tg].q, players.length / (players.length - 1));
  }
  if (state === 'play' && land.battle && (waveState !== 'travel' || travelBuilt)) makeSquad(p);
  SND.join();
  return p;
}

// Poziomy trudności: hp = życie wrogów, n = liczba wrogów, spd = szybkość wrogów,
// soft = szansa, że cios wroga tylko odepchnie (bez utraty serca), hard = szansa na cios za 2 serca
var DIFF = [
  { name: 'BARDZO ŁATWY', col: '#7fe0ff', hp: 0.5, n: 0.6, spd: 0.8, soft: 0.5, hard: 0 },
  { name: 'ŁATWY', col: '#8fe388', hp: 0.75, n: 0.8, spd: 0.9, soft: 0.25, hard: 0 },
  { name: 'NORMALNY', col: '#ffffff', hp: 1, n: 1, spd: 1, soft: 0, hard: 0 },
  { name: 'TRUDNY', col: '#ffb347', hp: 1.4, n: 1.25, spd: 1.1, soft: 0, hard: 0 },
  { name: 'BARDZO TRUDNY', col: '#ff5d5d', hp: 1.9, n: 1.5, spd: 1.2, soft: 0, hard: 0.3 }
];
var diff = 2, diffToast = 0;
function scaleQueue(q, k) { // mniej / więcej wrogów w kolejce (bossowie zostają)
  var i, rest = [], out = [];
  for (i = 0; i < q.length; i++) if (!isBossType(q[i])) rest.push(i);
  if (k < 1) {
    var drop = {}, nd = Math.round(rest.length * (1 - k));
    while (nd-- > 0 && rest.length) drop[rest.splice(Math.floor(Math.random() * rest.length), 1)[0]] = true;
    for (i = 0; i < q.length; i++) if (!drop[i]) out.push(q[i]);
    return out;
  }
  out = q.slice();
  var na = Math.round(rest.length * (k - 1));
  for (i = 0; i < na; i++) out.splice(1 + Math.floor(Math.random() * out.length), 0, q[rest[Math.floor(Math.random() * rest.length)]]);
  return out;
}
// Trudność zmienia się tylko w Jeleniowie (lobby) i na mapie wyprawy, nigdy w trakcie krainy
function canChangeDiff() { return state === 'lobby' || (state === 'play' && (waveState === 'travel' && !travelGo || duelOn() && quest.ph === 'pick')); } // w oknie drużyn na arenie zmienia zręczność bohaterów komputera
function changeDiff(d) {
  if (!canChangeDiff()) return;
  var nd = clamp(diff + d, 0, DIFF.length - 1);
  diffToast = 2;
  if (nd === diff) { SND.select(); return; }
  diff = nd;
  saveSetting('jeleniowo_diff', String(diff));
  SND.select();
}
// W czasie najazdu trudność narzuca kolor pinezki; po powrocie na mapę wraca ta wybrana przez graczy
var mapDiff = -1; // wybrany poziom, odłożony na czas najazdu (-1: nic nie odłożono)
function restoreDiff() { if (mapDiff >= 0) diff = mapDiff; mapDiff = -1; }
function showBanner(text, sub, tip) { banner.text = text; banner.sub = sub || ''; banner.tip = tip || ''; banner.xp = ''; banner.t = 2.6; }

function clearField() {
  dropBots(); // bohaterowie komputera są tylko na arenie (towarzysze zostają)
  enemies = []; projectiles = []; pickups = []; marks = []; heroShots = []; hazards = []; spawnQueue = []; spells = []; FX.clear();
  scene = null; castleLost = false; kingLost = false; king = null; cartLost = ''; villageLost = false; tut = null;
}
function startGame() { // z bramy miasta: drużyna staje na mapie wyprawy przy tym mieście
  var at = land.home && landNo ? landNo : HOME_NO;
  for (var a = players.length - 1; a >= 0; a--) { if (players[a].auto) players.splice(a, 1); else players[a].shop = ''; }
  folk = []; gateT = 0;
  clearField();
  wave = at;
  setLand(1);
  for (var i = 0; i < players.length; i++) resetPlayer(players[i]);
  state = 'play';
  goToMap(at, true);
  travelT = 0.5; // od razu ciemno: pod spodem jest już inna kraina
}
function goToMap(n, center) { // center: na środku krainy, przy zabudowaniach
  restoreDiff();
  if (STAGES[n].at) n = STAGES[n].at; // Port w Cezarei leży w samym mieście
  if (STAGES[n].talk) { if (n === KITCHEN_NO) backToTavern(); else backToHost(HOSTS.filter(function (k) { return hostNo(k) === n; })[0]); return; }
  if (STAGES[n].off) n = HOME_NO;
  waveState = 'travel'; travelT = 0; travelBuilt = false; travelHold = 0; travelWalk = false;
  if (STAGES[n].wide) { if (travelLand() !== n) { var ws = wideSpot(n); travelFrom = ws[0]; travelSel = ws[1]; travelPos = ws[2]; } }
  else if (center || travelLand() !== n) { travelSel = travelFrom = n; travelPos = 0; } // po walce drużyna stoi tam, gdzie weszła do krainy
  travelGo = false; travelWant = false; travelOutT = 0; travelDir = Math.PI / 2; storyNews();
}
function leaveStage() { // przerwanie krainy albo przegrana: z powrotem na mapę
  clearField();
  for (var i = 0; i < players.length; i++) healPlayer(players[i]);
  state = 'play';
  goToMap(wave);
}
function healPlayer(p) { p.maxhp = heroMaxHp(p); p.hp = p.maxhp; p.ammo = MAXAMMO; p.down = false; p.revive = 0; p.stoneT = 0; p.netT = 0; p.poisonT = 0; p.fallT = 0; p.fallImm = 0; p.frogT = 0; p.frogImm = 0; p.rootT = 0; p.frozenT = 0; p.frostImm = 0; p.chillT = 0; p.hexT = 0; p.ix = 0; p.iy = 0; p.toss = null; p.crashT = 0; p.twN = 0; }
// Część krainy (stagePart): 0 = sama kraina albo lokacja, 1, 2, 3 = polany po drodze do niej (glades w STAGES), -1 = nocny najazd na wioskę, -2 = pożar we wiosce
var stagePart = 0, gladeOut = 0; // gladeOut: 0 = polana jeszcze nie oczyszczona, od 1 w górę = droga dalej otwarta (rośnie, gdy ktoś przy niej stoi)
function gladesOf(n) { return STAGES[n].glades ? STAGES[n].glades[1] : 0; }
function atOf(n) { return STAGES[n].at || n; } // miejsce na mapie, z którego wchodzi się do n
function lastOf(n) { return STAGES[n].next || n; } // ostatnia część połączonych lochów: po niej miejsce jest ukończone
function missionAt(n) {
  if (story && n === KING_AT) { var KG = storyGoal(); if (KG.at !== 'zamek') return TRON_NO; } // w opowieści Królewski Zamek to Sala Tronowa, a bitwa o mury jest tylko w swoim rozdziale
  // co zaczyna X w miejscu n: Cezarea to najpierw walka w porcie, a po zebraniu kryształów w Uldaharze zaczyna się już od podziemi
  if (STAGES[n].next && done[STAGES[n].key] !== undefined && done[STAGES[lastOf(n)].key] === undefined) return lastOf(n);
  if (n === TOWN_NO) return done.jeleniowo === undefined || raidOn(n) ? n : DAY_NO; // po odparciu nocnego napadu Jeleniowo to spokojne miasto z warsztatem
  if (n === EYRIE_NO) return raidOn(n) ? SIEGE_NO : n;
  return n === CEZAREA_NO && (done.port === undefined || raidOn(n)) ? PORT_NO : n;
}
// Bossa i wioskę można robić najwyżej na takim poziomie, na jakim pokonano krainę, w której leżą
function gateOf(n) { // numer tej krainy; 0 = bez ograniczeń
  var S = STAGES[n], L = S.L; if (!S.in || L.home || S.talk || S.off) return 0;
  if (story && !S.boss && !STAGES[lastOf(n)].boss) return 0; // w opowieści o wioskach i porcie decyduje król
  return S.boss || STAGES[lastOf(n)].boss || L.settle || L.village || L === TOWN_LAND || n === PORT_NO || n === SIEGE_NO ? S.in : 0;
}
function gateLevel(n) { var g = gateOf(n), v = g ? done[STAGES[g].key] : DIFF.length - 1; return v === undefined ? -1 : v; } // najwyższy dostępny poziom; -1 = najpierw kraina
function gateShut(n) { return !(STAGES[n].L.settle && !raided(n)) && (raidOn(atOf(n)) ? raidOn(atOf(n)).lv : diff) > gateLevel(n); } // spokojną wioskę wolno odwiedzić zawsze
function isDungeon(L) { return !!(L.under || L.ruins); }
function gladeWord() { return land.flight ? 'etap' : land.redcastle || land.temple ? 'część' : isDungeon(land) ? 'podziemia' : 'polana'; }
function gladeExit() { if (land.stairs) return { x: ARENA.x1 - 128, y: (ARENA.y0 + ARENA.y1) / 2 }; return { x: ARENA.x1, y: (ARENA.y0 + ARENA.y1) / 2 }; }
function openGlade() { // polana czysta: ranni wstają, a drogą w prawo idzie się dalej
  gladeOut = 1;
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (p.down) { p.down = false; p.hp = 2; p.inv = 2; p.revive = 0; } else p.hp = Math.min(p.maxhp, p.hp + 1);
  }
  showBanner(land.redcastle ? { wall: 'MUR ZDOBYTY!', yard: 'PLAC ZDOBYTY!', keep: 'DONŻON ZDOBYTY!' }[land.redcastle] : land.flight ? 'DROGA WOLNA!' : land.temple ? 'DROGA NA SZCZYT WOLNA!' : isDungeon(land) ? 'PODZIEMIA OCZYSZCZONE!' : 'POLANA OCZYSZCZONA!', stagePart < gladesOf(wave) ? (land.stairs ? 'Krata nad schodami się otworzyła' : land.redcastle ? { wall: 'Dalej: plac zamkowy', yard: 'Dalej: zrujnowany donżon' }[land.redcastle] : land.flight || land.temple ? 'Dalej: ' + gladeLand(wave, stagePart + 1).name : 'Przed wami następna') : 'Dalej: ' + (land.redcastle ? 'sala tronowa' : STAGES[wave].L.name), land.stairs ? 'Zejdźcie po schodach do lochu!' : isDungeon(land) ? 'Idźcie przejściem w prawo!' : 'Idźcie drogą w prawo!');
  SND.clear();
}
function atGladeExit(p) { var E = gladeExit(); return !p.down && !p.cpu && dist2(p.x, p.y, E.x, E.y) < (land.stairs ? 55 * 55 : 75 * 75); }
function updateGladeExit(dt) {
  gladeOut = players.some(atGladeExit) || flight ? gladeOut + dt : 1; // w powietrzu wiatr sam niesie dalej
  if (gladeOut >= (flight ? 3 : 1.35)) nextGlade();
}
function skipGlade(dt) { // wersja lokalna (DEBUG): polanę można pominąć bez walki, stając na chwilę przy wyjściu
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    p.exitT = atGladeExit(p) ? (p.exitT || 0) + dt : 0;
    if (p.exitT >= 0.5) { p.exitT = 0; nextGlade(); return; }
  }
}
function nextGlade() { // następna polana albo cel drogi
  collectPickups();
  var hp = players.map(function (p) { return p.hp; }), last = stagePart >= gladesOf(wave);
  enterStage(wave, last ? 0 : stagePart + 1);
  if (!last) for (var i = 0; i < players.length; i++) players[i].hp = Math.min(players[i].maxhp, hp[i] + 1); // między polanami wraca jedno serce, a przed celem wszystkie
  beginStage();
}
function collectPickups() { // niepodniesione znajdźki trafiają do drużyny
  for (var i = 0; i < pickups.length; i++) {
    var lucky = players[i % players.length];
    if (pickups[i].type === 'ammo') {
      for (var j = 0; j < players.length; j++) if (players[j].ammo < lucky.ammo) lucky = players[j];
      lucky.ammo = Math.min(MAXAMMO, lucky.ammo + AMMO_PICK);
    } else if ((pickups[i].type === 'heart' || pickups[i].type === 'fruit')) lucky.hp = Math.min(lucky.maxhp || MAXHP, lucky.hp + 1); else lucky.score += 10;
  }
}
function enterStage(n, part) { // buduje krainę n (albo jej część) i ustawia w niej drużynę
  var R = raidOn(atOf(n));
  clearField();
  restoreDiff();
  if (R) { mapDiff = diff; diff = R.lv; }
  wave = n;
  setLand(n, R && STAGES[n].L.settle ? (R.kind === 'fire' ? -2 : -1) : part);
  for (var i = 0; i < players.length; i++) { healPlayer(players[i]); placeAtEntry(players[i]); players[i].inv = 1.5; }
  if (land.battle) for (i = 0; i < players.length; i++) makeSquad(players[i]);
  if (castle) makeGuards();
}
function beginStage() { // wrogowie ruszają
  tut = land.tutorial && done[STAGES[wave].key] === undefined ? makeTut() : null; // po szkoleniu na Łąkach są zwykłe walki
  spawnQueue = tut ? [] : buildWave(wave);
  waveState = visiting() ? 'fight' : 'intro';
  waveTimer = 2.0;
  spawnTimer = 0;
  bossT = rand(8, 11);
  king = (land.king && !isBoss(wave) && !stagePart) || chase ? makeKing() : land.siege ? makeNest() : null;
  if (chase) { king.x = ARENA.x1 - 190; king.y = (ARENA.y0 + ARENA.y1) / 2; } // król jedzie na czele
  ship = land.ship ? makeShip() : null;
  town = land.town && !castle ? makeTown(spawnQueue) : null;
  if (town) spawnQueue = [];
  if (land.quest === 'throne') { waveState = 'fight'; banner.t = 0; return; }
  if (tut) showBanner('SZKOLENIE', land.name, land.tip);
  else if (land.uldahar) showBanner('ŻELAZNA STRAŻ!', land.name, 'Znajdźcie w ciemnym zamku 5 kryształów!');
  else if (flight && stagePart > 0) showBanner('ETAP ' + stagePart + ' z ' + gladesOf(wave), land.name, land.tip);
  else if (stagePart > 0) showBanner(gladeWord().toUpperCase() + ' ' + stagePart + ' z ' + gladesOf(wave), 'Droga do celu: ' + STAGES[wave].L.name, 'Pokonajcie wszystkich, a otworzy się droga dalej!');
  else if (land.night) showBanner('NOCNY NAJAZD!', land.name + ', poziom: ' + DIFF[diff].name, SETTLERS[land.settle].by + ' na ulicach! Mieszkańcy schowali się w domach.');
  else if (town) showBanner(land.mine ? 'KOBOLDY W KOPALNI!' : land.port ? 'BANDYCI W PORCIE!' : 'BANDYCI W MIEŚCIE!', land.name, land.mine ? 'Przeszukajcie korytarze i pokonajcie wszystkie bandy!' : 'Chodźcie po uliczkach i pokonajcie wszystkie bandy!');
  else if (ship && !ship.deep) showBanner('MORSKIE SZCZURY!', land.name, 'Brońcie masztu! Do łodzi strzelajcie albo bijcie przez burtę.');
  else if (chase) showBanner('POŚCIG!', 'Wiwerna goni króla!', 'Omijajcie przeszkody i atakujcie, gdy wyląduje!');
  else if (visiting()) showBanner('WITAJCIE!', land.name, 'Dziś jest tu spokojnie. Każda droga prowadzi tam, dokąd na mapie wyprawy.');
  else if (land.siege) showBanner('OBLĘŻENIE!', land.name, 'Hieny i knury szturmują zamek na skale! Brońcie go razem z orlimi strażnikami.');
  else if (king) showBanner('OBRONA KRÓLA!', land.name, 'Król nie ma broni — chrońcie go przed potworami!');
  else if (cart) showBanner('W DROGĘ!', land.name, 'Wsiadajcie na wóz — wtedy jedzie szybciej!');
  else if (land.battle) showBanner('BITWA!', land.name, 'Każdy prowadzi 3 legionistów. Swoich rannych podnosicie sami!');
  else if (land.bucket) showBanner(land.name.toUpperCase() + ' PŁONIE!', 'Zamiast broni macie wiadra. Poziom: ' + DIFF[diff].name, 'Woda jest w balii na placu. X wylewa ją na płomienie. Mieszkańców zanieście na plac!');
  else if (village) showBanner('POŻAR!', land.name, 'Wejdźcie do płonących domów i wynieście myszki na łąkę!');
  else if (isCastle(wave)) showBanner('OBRONA ZAMKU!', land.name, 'Zbierzcie żołnierzy z dziedzińca (kwadrat) i ustawcie ich na murach!');
  else if (quest) showBanner(QK().start[0], land.name, QK().start[1]);
  else if (hamlet) showBanner('NAJAZD!', land.name, SETTLERS[land.settle].by + ' porywają mieszkańców! Uderzcie porywacza, a wypuści jeńca.');
  else if (isBoss(wave)) showBanner('BOSS!', land.name, BOSS_NAMES[bossTypeFor(wave)] + ' nadchodzi!');
  else showBanner(land.name.toUpperCase(), DIFF[diff].name, land.tip);
  SND.wave();
}
// Doświadczenie drużyny: za krainę tyle punktów, na jakim najwyższym poziomie ją ukończono (bardzo łatwy 1 … bardzo trudny 5).
// Liczy się wprost z zapisu 'done', więc za ten sam poziom nie da się dostać punktów drugi raz.
var XP_LEVEL = 40, LEVEL_POWER = 0.03;
function stageXp(n) { var v = done[STAGES[n].key]; return STAGES[n].L.home || n === TRON_NO || v === undefined ? 0 : v + 1; }
function xpGainFor(n) { return STAGES[n].L.home ? 0 : Math.max(0, diff + 1 - stageXp(n)); } // ile jeszcze da ta kraina na wybranym poziomie
function teamXp() { var n = 0; for (var i = 1; i < STAGES.length; i++) n += stageXp(i); return n; }
function teamLevel() { return Math.min(10, Math.floor(teamXp() / XP_LEVEL)); } // najwyższy jest poziom 10
function heroMaxHp(p) { return (p && p.hero ? SIZES[p.hero.size].hp : MAXHP) + Math.ceil(teamLevel() / 3) + (p && FIT_HP[p.fit] || 0); } // poziomy 1, 4, 7 i 10 dają po jednym sercu
function heroPower() { return 1 + LEVEL_POWER * teamLevel(); } // każdy poziom: ciosy, strzały i czary mocniejsze o 3%
// Miasteczka na szlaku otwierają się dopiero po przejściu okolicy (need w STAGES): numery krain, których jeszcze brakuje
var DEBUG = false; // włącza game.js, gdy gra działa z dysku albo z komputera w domu
function townMissing(n) {
  var need = STAGES[n].need || [], out = [], i;
  if (DEBUG || story) return out; // wersja lokalna: wszystkie miasteczka otwarte; w opowieści krainy otwiera król (storyOpen)
  for (i = 1; i < STAGES.length; i++) if (need.indexOf(STAGES[i].key) >= 0 && done[STAGES[i].key] === undefined && !(STAGES[i].was && done[STAGES[i].was] !== undefined)) out.push(i);
  return out;
}
function markDone() { // zapamiętuje najwyższy poziom trudności, na którym ukończono krainę; zwraca napis o doświadczeniu
  var k = STAGES[wave].key, gain = xpGainFor(wave), lvl = teamLevel(), hp = heroMaxHp(), i, shut = [], fresh;
  for (i in FIT_NEED) if (fitMissing(i).length) shut.push(+i);
  if (done[k] === undefined || done[k] < diff) done[k] = diff;
  var PC = chiefHint(wave), prizeFree = !!PC && PC.free, prize = chiefPrize();
  fresh = shut.filter(function (f) { return !fitMissing(f).length; }).map(function (f) { return FIT_NAMES[f] + ' (' + STAGES[fitTown(f)].L.name + ')'; });
  storyWin(); saveProgress();
  hp = heroMaxHp() - hp;
  for (i = 0; i < players.length; i++) { players[i].maxhp = heroMaxHp(players[i]); if (hp && !players[i].down) players[i].hp += hp; }
  if (prize) { addText(players[0] ? players[0].x : W / 2, players[0] ? players[0].y - 60 : H / 2, prizeFree ? 'Skarb zdobyty!' : 'Zadanie sołtysa wykonane!', '#ffe066', 18); return prize; }
  if (fresh.length) { if (players[0]) addText(players[0].x, players[0].y - 60, 'Nowy pancerz u krawca!', '#ffe066', 18); return (gain ? '+' + gain + ' dośw.   ' : '') + 'U krawca: ' + fresh.join(', '); }
  if (!gain) return '';
  return '+' + gain + ' dośw.' + (teamLevel() > lvl ? '   POZIOM ' + teamLevel() + '! Mocniejsze ciosy' + (hp ? ' i +1 serce!' : '!') : '');
}
function loadDone(s) { // z localStorage; złe dane pomija
  var o = null, k;
  try { o = JSON.parse(s); } catch (e) {}
  o = cleanDone(o); for (k in o) done[k] = o[k];
}
function cleanDone(o) {
  var done = {}, i;
  if (!o || typeof o !== 'object') return done;
  for (i = 1; i < STAGES.length; i++) ['', 'raid_', 'fire_', 'sol_', 'was'].forEach(function (pre) { var k = pre === 'was' ? STAGES[i].was : pre + STAGES[i].key, v = o[k]; if (k && typeof v === 'number' && v % 1 === 0 && v >= 0 && v < DIFF.length) done[k] = v; }); // was: dawny klucz lokacji
  if (done.orlegniazdo !== undefined) { if (done.oblezenie === undefined) done.oblezenie = done.orlegniazdo; delete done.orlegniazdo; } // Skalne Gniazdo jest teraz miastem, a dawna obrona zamku to najazd
  return done;
}
function stageCount() { var n = 0; for (var i = 1; i < STAGES.length; i++) if (!STAGES[i].L.home && !STAGES[i].off && i !== SIEGE_NO && i !== TRON_NO) n++; return n; } // ile krain da się ukończyć
function doneCount() { var n = 0; for (var i = 1; i < STAGES.length; i++) if (done[STAGES[i].key] !== undefined && !STAGES[i].L.home && !STAGES[i].off && i !== SIEGE_NO && i !== TRON_NO) n++; return n; }

// --- szkolenie na Królewskich Łąkach: każdy bohater po kolei ćwiczy ruch, cios, strzał, unik i ult, potem kilka hien
var tut = null; // { step, t, ok: { slot: true } }
var TUT = ['move', 'atk', 'shot', 'dash', 'sp', 'fight'];
function makeTut() { return { step: 0, t: 0, ok: {} }; }
function tutDone(p, k, dt) {
  if (k === 'move') { p.tutMove = (tut.t < 0.05 ? 0 : (p.tutMove || 0)) + (p.moving ? dt : 0); return p.tutMove > 0.8; }
  if (k === 'atk') return p.kills > (p.tutKills || 0) || (tut.t > 4 && (p.atkT > 0 || p.shotT > 0));
  if (k === 'shot') return p.hero.main === 'wand' ? p.magT > 0 : p.hero.main ? p.atkT > 0 : p.shotT > 0;
  if (k === 'dash') return p.dashT > 0;
  return p.spCd > 0;
}
function updateTut(dt) {
  var k = TUT[tut.step], i, n = 0;
  if (k === 'fight') return;
  if (k === 'atk' || k === 'shot') { // strachy na wróble do ćwiczeń
    if (tut.t === 0) for (i = 0; i < players.length; i++) players[i].tutKills = players[i].kills;
    if (enemies.length + marks.length < players.length) {
      var a = rand(0, Math.PI * 2), d = rand(20, 130);
      var x = clamp(ARENA.x0 + 480 + Math.cos(a) * d, ARENA.x0 + 40, ARENA.x1 - 40), y = clamp((ARENA.y0 + ARENA.y1) / 2 + Math.sin(a) * d, ARENA.y0 + 40, ARENA.y1 - 40);
      if (!blockedAt(x, y, 16) && !tooClose(x, y, 50)) marks.push({ x: x, y: y, type: 'dummy', t: 0.4, max: 0.4 });
    }
  }
  for (i = 0; i < players.length; i++) {
    var p = players[i];
    p.ammo = MAXAMMO;
    if (!tut.ok[p.slot] && tutDone(p, k, dt)) { tut.ok[p.slot] = true; addText(p.x, p.y - p.hero.top - 14, 'Dobrze!', '#7dffb0', 18); SND.heart(); }
    if (tut.ok[p.slot]) n++;
  }
  tut.t += dt;
  if (n && (n === players.length || tut.t > 20)) { // ktoś odszedł od pada: po 20 s idziemy dalej bez niego
    tut.step++; tut.t = 0; tut.ok = {};
    if (TUT[tut.step] === 'dash') { for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 10, '#d9b45a', 140); enemies = []; marks = []; }
    if (TUT[tut.step] === 'fight') { spawnQueue = scaleQueue(['grey', 'grey', 'grey', 'blue'], players.length); spawnTimer = 1.5; }
    SND.select();
  }
}
// Mapa wyprawy: miejscowości i krainy łączą drogi. Drużyna stoi albo przy miejscu travelFrom (wtedy travelSel === travelFrom),
// albo na drodze z travelFrom do travelSel, travelPos jednostek mapy od początku. Idzie tylko, gdy ktoś trzyma kierunek.
var MAP_SPEED = 95, TOWN_R = 40; // TOWN_R: tak blisko lokacji X zaczyna jej misję (albo otwiera bramę miasta), dalej jest już kraina dookoła
function mapNeighbor(n, mx, my) { // numer miejsca połączonego drogą z n, najbliżej kierunku (mx, my), albo 0
  var bestN = 0, bd = 0.55, m = Math.sqrt(mx * mx + my * my) || 1, L = stageLinks(n);
  for (var i = 0; i < L.length; i++) {
    if (!storyOpen(L[i])) continue; // tam król jeszcze nie wysłał drużyny
    var c = roadDot(n, L[i], mx / m, my / m);
    if (c > bd) { bd = c; bestN = L[i]; }
  }
  return bestN;
}
function roadLen(a, b) { return Math.sqrt(dist2(STAGES[a].x, STAGES[a].y, STAGES[b].x, STAGES[b].y)); }
function roadDot(a, b, mx, my) { return ((STAGES[b].x - STAGES[a].x) * mx + (STAGES[b].y - STAGES[a].y) * my) / roadLen(a, b); } // 1 = prosto drogą, -1 = z powrotem
// Porty: szlak morski zaczyna się na końcu pomostu ([dx, dy] od miasta), a nie od drogi
var PIERS = { 54: [-46, 8], 56: [-44, 8], 71: [-45, 9], 78: [0, 34], 80: [47, 9] };
function seaLink(a, b) { return !!(PIERS[a] && PIERS[b]); } // szlak między dwoma portami
var ROAD_BOW = { '54-56': 98, '56-71': 45, '71-78': 185, '56-80': 25, '54-80': 180, '71-80': 6, '78-80': -430 }; // droga (niższy numer pierwszy) wygięta o tyle w bok zamiast zwykłych zakrętów: szlaki morskie z Golcówki trzymają się z dala od brzegu
var ROAD_T = {}; // kierunek, w którym droga wychodzi z miejsca: 'skąd-dokąd': [x, y]
function roadTangent(n, m) { // naprzeciwległe drogi przechodzą przez miejsce jedną gładką linią, bez załamania
  var k = n + '-' + m;
  if (ROAD_T[k]) return ROAD_T[k];
  var L = stageLinks(n).filter(function (o) { return !ROAD_BOW[Math.min(n, o) + '-' + Math.max(n, o)]; }), U = {}, pairs = [], used = {};
  function dir(o) { var l = roadLen(n, o); return [(STAGES[o].x - STAGES[n].x) / l, (STAGES[o].y - STAGES[n].y) / l]; }
  L.forEach(function (o) { U[o] = dir(o); });
  L.forEach(function (p, i) { L.forEach(function (q, j) { var c = U[p][0] * U[q][0] + U[p][1] * U[q][1]; if (j > i && c < (L.length === 2 ? 0.5 : -0.25)) pairs.push([c, p, q]); }); });
  pairs.sort(function (p, q) { return p[0] - q[0]; });
  pairs.forEach(function (Q) {
    if (used[Q[1]] || used[Q[2]]) return;
    var x = U[Q[1]][0] - U[Q[2]][0], y = U[Q[1]][1] - U[Q[2]][1], l = Math.sqrt(x * x + y * y);
    used[Q[1]] = used[Q[2]] = 1; ROAD_T[n + '-' + Q[1]] = [x / l, y / l]; ROAD_T[n + '-' + Q[2]] = [-x / l, -y / l];
  });
  L.forEach(function (o) { if (!used[o]) ROAD_T[n + '-' + o] = U[o]; });
  return ROAD_T[k] || (ROAD_T[k] = dir(m));
}
function roadPoint(a, b, d) { // miejsce d jednostek od a na krętej drodze do b (z b do a wychodzi ta sama droga)
  if (a === b) return { x: STAGES[a].x, y: STAGES[a].y };
  var len = roadLen(a, b);
  if (a > b) { var c = a; a = b; b = c; d = len - d; }
  var A = STAGES[a], B = STAGES[b], t = d / len, bend = Math.sin(a * 5.1 + b * 2.3);
  var s = Math.sin(t * Math.PI), bow = ROAD_BOW[a + '-' + b], off = bow ? s * bow : s * s * len * 0.05 * bend, nx = -(B.y - A.y) / len * off, ny = (B.x - A.x) / len * off;
  if (seaLink(a, b)) { // najpierw pomostem, potem łukiem przez morze i znowu pomostem
    var PA = PIERS[a], PB = PIERS[b], la = Math.sqrt(PA[0] * PA[0] + PA[1] * PA[1]), lb = Math.sqrt(PB[0] * PB[0] + PB[1] * PB[1]);
    if (d < la) return { x: A.x + PA[0] * d / la, y: A.y + PA[1] * d / la };
    if (d > len - lb) return { x: B.x + PB[0] * (len - d) / lb, y: B.y + PB[1] * (len - d) / lb };
    t = (d - la) / (len - la - lb); off = Math.sin(t * Math.PI) * (bow || 0); var ax = A.x + PA[0], ay = A.y + PA[1], bx = B.x + PB[0], by = B.y + PB[1];
    return { x: ax + (bx - ax) * t - (by - ay) / len * off, y: ay + (by - ay) * t + (bx - ax) / len * off };
  }
  if (bow) return { x: A.x + (B.x - A.x) * t + nx, y: A.y + (B.y - A.y) * t + ny };
  var p = roadTangent(a, b), q = roadTangent(b, a), h = t * t * (3 - 2 * t), h0 = t * (1 - t) * (1 - t) * len, h1 = t * t * (1 - t) * len; // krzywa Hermite'a: styczna do sąsiednich dróg na obu końcach
  return { x: A.x + (B.x - A.x) * h + p[0] * h0 + q[0] * h1 + nx, y: A.y + (B.y - A.y) * h + p[1] * h0 + q[1] * h1 + ny };
}
function travelPoint() { return roadPoint(travelFrom, travelSel, travelPos); }
// Podział mapy: przy zabudowaniach lokacji (koło TOWN_R) jest ta lokacja, wszędzie indziej kraina. Każdy punkt należy do krainy najbliższego miejsca.
var MAP_SEEDS = null; // [x, y, kraina, czy lokacja, numer]: punkty, od których liczy się teren krain (raz, bo mapa pyta o setki tysięcy miejsc)
function mapSeeds() {
  var out = [];
  STAGES.forEach(function (s, i) { if (!s || offMap(i)) return; out.push([s.x, s.y, rootOf(i), isPlace(i), i]); (s.area || []).forEach(function (a) { out.push([a[0], a[1], rootOf(i), false, i]); }); });
  return out;
}
// Południowy brzeg: niżej jest Morze Gwiazd. Mewie Skały kończą się wysoko, Czerwone Piaski sięgają najdalej na południe
function southShore(x) { function s(a, b) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); } return 420 + 350 * s(-770, 20) - 55 * s(200, 700) + Math.sin(x * 0.021 + 1) * 6 + Math.sin(x * 0.055) * 4; }
function isIsle(x, y) { var a = Math.atan2(y - 300, x + 1015), k = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7), dx = (x + 1015) / 98, dy = (y - 300) / 60; return dx * dx + dy * dy < k * k; } // Majorka
function mapSea(x, y) { // morze na wschodzie (Słoneczne Wybrzeże), na zachodzie i na południu
  if (isIsle(x, y)) return false;
  if (y > southShore(x)) return true;
  if (x > 800) return x > 1004 + Math.sin(y * 0.012 + 1) * 16 + Math.sin(y * 0.047) * 7;
  var k = clamp((y + 135) / 60, 0, 1) * clamp((250 - y) / 60, 0, 1); // k: tu leży Kretonia, brzeg jest prawie prosty
  var bay = -822 + Math.sin(y * 0.013) * 30 + Math.sin(y * 0.05) * 7 + 22 * Math.exp(-(y + 215) * (y + 215) / 2500) + 46 * Math.exp(-(y - 262) * (y - 262) / 5200) + 56 * Math.exp(-(y + 156) * (y + 156) / 1000);
  return x < bay + (-817 + Math.sin(y * 0.06) * 4 - bay) * k;
}
// Rzeczka Jeleniówka: krzywe Béziera od źródła w Śnieżnych Szczytach do morza. Oddziela Jagódkowy Las od Żabich Bagien, płynie przez Jezioro Szczupaka i Jeleniowy Las,
// między Królewskim Zamkiem a Jeleniowem i między Świniarami a Szpakowem (Zarzecze | Królewskie Łąki), a potem oddziela Zarzecze, Góry Borsucze i Kretonię od Złotej Doliny i Mewich Skał
var RIVER = [[-42, -548], [-62, -500, -62, -470, -68, -440], [-76, -400, -100, -360, -88, -310], [-80, -275, -62, -240, -58, -194], [-54, -150, -122, -120, -118, -60], [-115, -20, -116, 10, -122, 40], [-132, 85, -140, 110, -158, 140],
  [-185, 180, -300, 112, -372, 147], [-424, 172, -508, 181, -648, 160], [-710, 150, -770, 182, -840, 172]];
function riverFlow(R) { // punkty na rzece
  var out = [], i, k;
  for (i = 1; i < R.length; i++) for (k = 0; k < 60; k++) { var t = k / 60, u = 1 - t, p = R[i - 1], c = R[i], n = p.length; out.push([u * u * u * p[n - 2] + 3 * u * u * t * c[0] + 3 * u * t * t * c[2] + t * t * t * c[4], u * u * u * p[n - 1] + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5]]); }
  return out;
}
var RIVER_FLOW = riverFlow(RIVER);
// Rzeka jest granicą: na zachód i na północ od niej nie ma krain z EAST_BANK, a na wschód i na południe krain z WEST_BANK
var RIVER_X = -165, WEST_BANK = { 16: 1, 17: 1, 51: 1, 55: 1, 74: 1 }, EAST_BANK = { 1: 1, 7: 1, 8: 1, 13: 1, 70: 1 };
function riverLine(from, dir, k) { // od współrzędnej from co jednostkę mapy w stronę dir: k = 1 daje y rzeki dla x, k = 0 daje x rzeki dla y
  var out = [], F = RIVER_FLOW, i, v = from, a = 1 - k;
  for (i = 1; i < F.length; i++) if (k ? F[i][1] > 100 : true) while (dir * (F[i][a] - v) >= 0 && dir * (F[i - 1][a] - v) <= 0) { out.push(F[i - 1][k] + (F[i][k] - F[i - 1][k]) * (F[i - 1][a] - v) / (F[i - 1][a] - F[i][a] || 1)); v += dir; }
  return out;
}
var RIVER_YS = riverLine(RIVER_X, -1, 1), RIVER_Y0 = Math.ceil(RIVER[0][1]), RIVER_XS = riverLine(RIVER_Y0, 1, 0);
function riverY(x) { return RIVER_YS[clamp(Math.round(RIVER_X - x), 0, RIVER_YS.length - 1)]; } // dolny bieg, na zachód od RIVER_X
function riverX(y) { return RIVER_XS[clamp(Math.round(y - RIVER_Y0), 0, RIVER_XS.length - 1)]; } // górny bieg, od źródła do zakrętu za Świniarami
function westBank(x, y) { return x < RIVER_X ? y < riverY(x) : y < RIVER_YS[0] && x < riverX(y); }
// Rzeka Mil: od gór między Hienowym Lasem a Doliną Kurhanów na południe i na zachód, a potem prosto do Morza Gwiazd, gdzie rozlewa się w zieloną deltę.
// Na wschód od niej leżą Dolina Kurhanów i Czerwone Piaski, na zachód Sawanny Burz i Mubia
var MIL = [[212, 262], [196, 290, 158, 300, 160, 340], [162, 385, 150, 412, 112, 424], [70, 436, 28, 446, 18, 486], [8, 526, 32, 560, 24, 610], [18, 650, 4, 670, 6, 706]];
var MIL_FLOW = riverFlow(MIL), MIL_WEST = { 27: 1, 85: 1 }, MIL_EAST = { 10: 1, 61: 1 }, MIL_ARMS = [-46, -20, 8, 36, 62]; // MIL_ARMS: ujścia odnóg delty
function milXs() { // x rzeki dla każdego y od źródła do delty
  var out = [], i = 1;
  for (var y = MIL[0][1]; y < 706; y++) { while (i < MIL_FLOW.length - 1 && MIL_FLOW[i][1] < y) i++; out.push(MIL_FLOW[i][0]); }
  return out;
}
var MIL_XS = milXs();
function milX(y) { return MIL_XS[clamp(Math.round(y - MIL[0][1]), 0, MIL_XS.length - 1)]; }
function inDelta(x, y) { return y > 690 && y < southShore(x) + 2 && Math.abs(x - 8) < 14 + (y - 690) * 0.95; } // zielona ziemia między odnogami
var SEA_NO = 33; // cała woda na zachodzie to Morze Księżycowe, a na lądzie nie ma go nigdzie
var STAR_NO = 81, ISLE_NO = 79; // Morze Gwiazd na południu i wyspa Majorka
function regionAt(x, y) {
  var S = MAP_SEEDS || (MAP_SEEDS = mapSeeds()), i, q, d, best = 0, bd = TOWN_R * TOWN_R;
  for (i = 0; i < S.length; i++) { q = S[i]; if (q[3]) { d = (x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]); if (d < bd) { bd = d; best = q[4]; } } }
  if (best) return best;
  if (isIsle(x, y)) return ISLE_NO;
  if (y > southShore(x)) return STAR_NO;
  if (x < 0 && mapSea(x, y)) return SEA_NO;
  var wx = x + Math.sin(y * 0.045) * 9 + Math.sin(y * 0.11 + 2) * 4, wy = y + Math.sin(x * 0.05 + 1) * 9 + Math.sin(x * 0.12) * 4; // faliste granice
  var ban = y < RIVER_Y0 ? {} : westBank(x, y) ? EAST_BANK : WEST_BANK, mil = y < MIL[0][1] || x < -420 ? {} : x < milX(y) ? MIL_EAST : MIL_WEST;
  for (i = 0, bd = 1e9; i < S.length; i++) { q = S[i]; if (q[2] === SEA_NO || q[2] === STAR_NO || q[2] === ISLE_NO || ban[q[2]] || mil[q[2]]) continue; d = (wx - q[0]) * (wx - q[0]) + (wy - q[1]) * (wy - q[1]); if (d < bd) { bd = d; best = q[2]; } }
  return best;
}
function travelLand() { var p = travelPoint(); return regionAt(p.x, p.y); } // kraina, w której stoi drużyna
var CROSS_R = 45; // tak daleko od skrzyżowania można już skręcić (albo jeszcze, gdy się je minęło)
function crossTurn(len, c, mx, my) { // drużyna sama dochodzi do bliskiego skrzyżowania, jeśli inna droga pasuje do kierunku lepiej: 1 = do przodu, -1 = z powrotem, 0 = nie ma po co
  var near = travelPos > len / 2 ? 1 : -1, k, e, at, nb, v, best = 0, bv = 0;
  for (k = 0; k < 2; k++) { // na krótkiej drodze w zasięgu są oba końce: wygrywa ten z lepiej pasującą drogą, a przy podobnych bliższy
    e = k ? -near : near; at = e > 0 ? travelSel : travelFrom;
    if ((e > 0 ? len - travelPos : travelPos) > CROSS_R) continue;
    nb = mapNeighbor(at, mx, my);
    if (nb && nb !== (e > 0 ? travelFrom : travelSel) && (v = roadDot(at, nb, mx, my)) > c && (!best || v > bv + 0.1)) { best = e; bv = v; }
  }
  return best;
}
function walkMap(d, mx, my) { // przejście o d jednostek w stronę (mx, my); false = nie ma tam drogi
  if (travelFrom === travelSel) {
    var nb = mapNeighbor(travelFrom, mx, my);
    if (!nb) return false;
    travelSel = nb; travelPos = 0;
  }
  var c = roadDot(travelFrom, travelSel, mx, my), len = roadLen(travelFrom, travelSel), turn = crossTurn(len, Math.abs(c), mx, my);
  if (!turn && Math.abs(c) < 0.2) return false; // w poprzek drogi
  travelPos += (turn || c) > 0 ? d : -d;
  if (travelPos >= len) { travelFrom = travelSel; travelPos = 0; } // doszli; w następnej klatce idą dalej
  else if (travelPos <= 0) { travelSel = travelFrom; travelPos = 0; }
  return true;
}
function updateMap(dt, fresh) {
  var mx = 0, my = 0, m, p, q;
  eachSource(function (s) {
    if (!playerBySrc(s.id)) return; // pad bez bohatera tylko dołącza
    if (s.mx * s.mx + s.my * s.my > 0.36) { mx += s.mx; my += s.my; } // kilku graczy: wspólny kierunek
    if (pressed(s, 'atk') && fresh.indexOf(s.id) < 0) travelWant = true; // X, którym ktoś dołączył, jeszcze nie rusza
  });
  m = Math.sqrt(mx * mx + my * my);
  travelWalk = false;
  if (m > 0.3) {
    travelHold += dt;
    if (travelFrom !== travelSel || travelHold >= 0.08) { // ruszając z miejsca chwila zwłoki, żeby dało się wcisnąć dwa klawisze naraz (na ukos)
      p = travelPoint();
      travelWalk = walkMap(MAP_SPEED * dt, mx / m, my / m);
      q = travelPoint();
      if (travelWalk && dist2(p.x, p.y, q.x, q.y) > 0.01) travelDir = Math.atan2(q.y - p.y, q.x - p.x);
    }
  } else travelHold = 0;
  if (!travelWant) return;
  travelWant = false;
  var n = missionAt(travelLand());
  if (!storyOpen(n) || townMissing(n).length || gateShut(n)) { SND.block(); return; } // miasteczko jeszcze zamknięte
  travelWalk = false;
  if (STAGES[n].L.home) { goHome(n === HOME_NO ? 0 : n); SND.select(); return; } // miasto: sklepy zamiast walki
  travelWant = travelGo = true; travelOutT = 0; SND.wave();
}
function pickWeighted(pool) {
  var sum = 0, i;
  for (i = 0; i < pool.length; i++) sum += pool[i][1];
  var r = Math.random() * sum;
  for (i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) return pool[i][0]; }
  return pool[0][0];
}
// W krainach mew walczą mewy: te same role co u hien (szybkie stado, wojownik, strzelec, siłacz)
var GULL_OF = { grey: 'gull', blue: 'flamingo', yellow: 'xbow', red: 'pelican' };
// W krainach owadów (Żabie Bagna, Czarne Moczary) zamiast hien walczą owady
var INSECT_OF = { grey: 'mosquito', blue: 'spider', yellow: 'dragonfly', red: 'spider' };
// Na pustyni: gekony z siatkami, węże w złotych zbrojach (szabla i tarcza albo łuk), krokodyle z partyzanami
var DESERT_OF = { grey: 'gecko', blue: 'snake', yellow: 'snakebow', red: 'croc' };
// Na dalekiej północy: pingwiny, lemingi, renifery i niedźwiedzie polarne
var ICE_POOL = [['penguin', 4.2], ['lemming', 2], ['reindeer', 1.4], ['polarbear', 1]];
// Wrogów jest tyle razy więcej, ilu jest graczy (boss zawsze jeden)
function buildWave(n) {
  var q = buildWaveBase(n);
  if (stagePart > 0) { q = q.filter(function (t) { return t !== 'catapult'; }); q.length = Math.min(q.length, Math.max(4, Math.ceil(q.length * GLADE_SHARE))); } // polana: tylko część zwykłej fali
  return scaleQueue(q, DIFF[diff].n * teamSize());
}
var GLADE_SHARE = 0.42;
// Żołnierze bossów: kilku na początku walki, a potem co jakiś czas przychodzą posiłki
var BOSS_SOLDIERS = { greendragon: ['falcon', 'owl', 'cormorant'], skorpena: ['gargoyle', 'stonegolem', 'gargoyle'], pharaoh: ['mummy', 'scarab', 'jackal'], goldgolem: ['scarab', 'mummy', 'irbis'], djinn: ['gecko', 'snake', 'snakebow'], boss: ['grey', 'blue', 'yellow', 'rook'], archgull: ['gull', 'xbow', 'flamingo'], basilisk: ['mosquito', 'spider', 'dragonfly'], warthog: ['pig', 'boar', 'spearpig'], serpent: ['gecko', 'snake', 'snakebow'], icedragon: ['penguin', 'lemming', 'reindeer'], wyvern: ['grey', 'blue'], titan: ['kobold', 'golem', 'kobold'], bonedragon: ['skeleton', 'bonebow', 'zombie'], lich: ['zombie', 'skeleton', 'bonebow'], pampa: ['spider', 'mosquito', 'dragonfly'], waspqueen: ['wasp', 'wasp', 'dragonfly'], witch: ['capling', 'capknight', 'sporer'], kraken: [] }; // żołnierzami Krakena są jego macki
var bossT = 0; // za ile sekund następne posiłki
function updateBossSoldiers(dt) {
  var b = null, n = 0, i;
  for (i = 0; i < enemies.length; i++) { if (isBossType(enemies[i].type)) { if (!enemies[i].dead) b = enemies[i]; } else n++; }
  if (!b || !BOSS_SOLDIERS[b.type].length) return;
  bossT -= dt;
  if (bossT > 0) return;
  if (n + marks.length + spawnQueue.length >= 2 * players.length) { bossT = 2; return; } // najpierw pokonajcie poprzednich
  var k = Math.max(1, Math.round(2 * DIFF[diff].n)) * players.length, S = BOSS_SOLDIERS[b.type];
  for (i = 0; i < k; i++) spawnQueue.push(S[Math.floor(Math.random() * S.length)]);
  bossT = rand(14, 20);
  addText(b.x, b.y - b.r - 40, 'DO MNIE, ŻOŁNIERZE!', '#ffb09a', 18); SND.spell();
}
function buildWaveBase(n) {
  var q = [], i, k, L = landNow(n), pw = STAGES[n].lvl; // pw = siła krainy: rośnie z odległością od Podgrodzia
  if (L.bucket || L.quest) return q; // pożar i przygody: walczy się tylko z ogniem
  if (isCastle(n)) { // szturm na zamek: dużo wrogów, hieny i mewy razem
    var cc = 24 + Math.floor(pw * 1.5);
    for (i = 0; i < cc; i++) {
      var ct = pickWeighted([['blue', 3], ['grey', 2.5], ['yellow', 1.4], ['red', 1.5]]);
      var cg = Math.random() < 0.5;
      for (k = 0; k < (ct === 'grey' ? 2 : 1); k++) q.push(cg ? GULL_OF[ct] : ct);
    }
    return q;
  }
  if (L.home) return q;
  if (L.night) { // nocny najazd: bandy na ulicach wioski
    for (i = 0; i < 14 + pw * 1.6; i++) { k = pickWeighted([['blue', 3], ['grey', 2.4], ['yellow', 1.2], ['red', 0.5]]); if (k === 'yellow' && Math.random() < 0.45) k = 'rook'; q.push(k === 'rook' && SETTLERS[L.settle].foes ? SETTLERS[L.settle].foes.yellow : (SETTLERS[L.settle].foes || {})[k] || k); }
    return q;
  }
  if (isBoss(n) && !stagePart) {
    var bt = bossTypeFor(n);
    q.push(bt);
    for (i = 0; i < 3 && BOSS_SOLDIERS[bt].length; i++) {
      q.push(BOSS_SOLDIERS[bt][i % 2]);
    }
    return q;
  }
  if (L.ship) { // załogi łodzi, po trzech
    for (i = 0; i < 12 + pw * 1.3; i++) q.push(pickWeighted([['ratsword', 5], ['ratgun', 1.8], ['ratcannon', 0.8]]));
    for (i = 0; i < 2 + Math.floor(pw / 4); i++) q.splice(Math.min(q.length, 4 + i * 5), 0, 'ratcaptain'); // co kilka łodzi płynie kapitan
    return q;
  }
  if (L.mine) { // koboldy i głazaki w korytarzach
    for (i = 0; i < 14 + pw * 1.4; i++) q.push(pickWeighted([['kobold', 5], ['golem', 1]]));
    return q;
  }
  if (L.uldahar) { // pojedynczy strażnicy: jeden na posterunek, przy większej drużynie dwóch albo trzech
    var IR = ['ironbadger', 'ironpriest', 'ironratel'], i0 = Math.floor(Math.random() * 3);
    for (i = 0; i < 6 + pw * 0.4; i++) q.push(IR[(i + i0) % 3]);
    return q;
  }
  if (L.iron) { // Stary Las: patrole Żelaznej Straży, niewielu, ale silni
    for (i = 0; i < 5 + pw * 0.6; i++) q.push(pickWeighted([['ironratel', 1.2], ['ironbadger', 1], ['ironpriest', 0.8]]));
    return q;
  }
  if (L.port) {
    for (i = 0; i < 18 + pw * 1.5; i++) q.push(pickWeighted([['wolf', 3], ['opossum', 2.6], ['toad', 2]]));
    return q;
  }
  if (L.town) { // Jeleniowo: bandy na ulicach, podwórkach i w parku
    for (i = 0; i < 18 + pw * 3; i++) q.push(pickWeighted([['wolf', 3], ['opossum', 2.6], ['toad', 2]]));
    return q;
  }
  if (L.undead) { // Dolina Kurhanów i Cmentarzysko
    for (i = 0; i < (L.horde ? 14 : 6) + pw * 1.5; i++) q.push(pickWeighted(L.horde ? [['zombie', 4], ['skeleton', 3], ['bonebow', 1]] : [['skeleton', 4], ['bonebow', 1.6], ['zombie', 1.8]]));
    return q;
  }
  if (L.tomb) { // Mubia: w grobowcu przede wszystkim mumie, na piasku skarabeusze
    for (i = 0; i < (L.crypt ? 13 : 7) + pw * 1.2; i++) { k = pickWeighted(L.crypt ? [['mummy', 4], ['scarab', 1.6], ['jackal', 1.2], ['hippo', 0.6], ['irbis', 0.8]] : [['scarab', 2.2], ['jackal', 2], ['hippo', 1], ['irbis', 1.1], ['mummy', 1]]); q.push(k); if (k === 'scarab') q.push(k, k); }
    return q;
  }
  if (L.flight) { // Orla Perć: same ptaki
    for (i = 0; i < 6 + pw * 1.1; i++) q.push(pickWeighted([['falcon', 2.6], ['owl', 2.2], ['cormorant', 1.4]]));
    return q;
  }
  if (L.temple) { // Kamienna Świątynia: golemy i gargulce
    for (i = 0; i < 6 + pw * 0.9; i++) q.push(pickWeighted([['stonegolem', 2], ['gargoyle', 3]]));
    return q;
  }
  if (L.fish) { // Jezioro Szczupaka: okonie i leszcze
    for (i = 0; i < 7 + pw * 1.4; i++) q.push(pickWeighted([['perch', 3], ['bream', 2.2]]));
    return q;
  }
  if (L.shroomfolk) { // grzybowa polana: grzyboludki
    for (i = 0; i < 7 + pw * 1.5; i++) { k = pickWeighted([['capling', 2.4], ['capknight', 2.6], ['sporer', 1.3], ['bigcap', 0.7]]); q.push(k); if (k === 'capling') q.push(k, k); }
    return q;
  }
  if (L.besiegers) { // Egalia: hieny i knury razem
    for (i = 0; i < (L.siege ? 24 : 5) + pw * 1.6; i++) { k = pickWeighted([['grey', 2.2], ['blue', 2.6], ['yellow', 1], ['rook', 0.5], ['red', 0.5], ['boar', 3], ['spearpig', 1.2], ['tusker', 0.5]]); q.push(k); if (k === 'grey') q.push(k); }
    return q;
  }
  if (L.settle && !raided(n)) return q; // spokojna wioska
  if (L.raiders) { // bandyci na Książęcym Wybrzeżu
    for (i = 0; i < 5 + pw * 1.2; i++) q.push(pickWeighted([['wolf', 2], ['opossum', 3], ['toad', 2]]));
    return q;
  }
  if (L.kobolds) { // Kretonia: koboldy i głazaki
    for (i = 0; i < 6 + pw * 1.6; i++) q.push(pickWeighted([['kobold', 5], ['golem', 1]]));
    return q;
  }
  var count = 2 + pw * 2;
  if (L.battle) count = (20 + pw) * 2; // bitwa: bardzo dużo wrogów
  if (L.calm) count = Math.ceil(count * 0.7); // Złota Dolina: spokojniej
  for (i = 0; i < count; i++) {
    var pool = [['blue', 3], ['grey', 2]];
    if (pw >= 2) pool.push(['yellow', 1.5]);
    if (pw >= 5) pool.push(['red', 0.6 + pw * 0.05]);
    var t = pickWeighted(pool);
    if (L.settle && SETTLERS[L.settle].foes) { for (k = 0; k < (t === 'grey' ? 2 : 1); k++) q.push(SETTLERS[L.settle].foes[t]); continue; }
    if (L.ice) { q.push(pickWeighted(ICE_POOL)); continue; }
    if (L.webs && Math.random() < 0.45) { q.push('spider'); continue; } // polana z pajęczynami: szczury i pająki razem
    if (L.ratband) { for (k = 0; k < (t === 'grey' ? 3 : 1); k++) q.push(RATS_OF[t]); continue; } // złodziejaszki w stadach
    if (L.shooters && Math.random() < 0.15) { q.push('snakebow'); continue; } // w wąwozie: kilku strzelców za murkami
    if (L.pigs) { var pg = randomPig(); q.push(pg); if (pg === 'pig') q.push('pig'); continue; } // świnie chodzą parami
    if (L.desert) { for (k = 0; k < (t === 'grey' ? 3 : 1); k++) q.push(DESERT_OF[t]); continue; } // gekony w stadach
    if (L.bugs && t === 'yellow' && !L.dragons) t = 'blue'; // Żabie Bagna: same pająki i komary
    if (!L.gulls && !L.bugs && (L.rooks ? Math.random() < 0.22 : t === 'yellow' && pw >= 4 && Math.random() < 0.4)) { q.push('rook'); continue; } // gawrony z hienami
    var pack = t === 'grey' ? (pw >= 3 ? 3 : 2) : 1; // szare chodzą (i latają) stadami
    for (k = 0; k < pack; k++) q.push(L.gulls ? GULL_OF[t] : (L.bugs ? INSECT_OF[t] : t));
  }
  var nc = L.catapults ? L.catapults : 0; // katapulty z żółwiami: rozłożone na całą falę
  for (i = 0; i < nc; i++) q.splice(Math.floor(q.length * (i + 0.5) / nc), 0, 'catapult');
  return q;
}

// Bandyci w miastach (Jeleniowo i Port w Cezarei) są groźniejsi niż ci z pociągu: wilk bije za 2 serca, opos biega i rzuca nożami, ropucha z bliska walczy szpadą
var TOUGH = { wolf: { hp: 8, dmg: 2, speed: 94 }, opossum: { hp: 3, dmg: 1, speed: 165 }, toad: { hp: 5, dmg: 1, speed: 78 } };
function banditStep(e, tgt, d, ux, uy, ta, dt) { // noże oposa i szpada ropuchy; null: zwykłe zachowanie
  var opos = e.type === 'opossum';
  if (e.mode === 'kwind') { // zamach nożem
    turnTo(e, ta, dt, 8); e.modeT -= dt;
    if (e.modeT <= 0) { shoot(e.x + Math.cos(e.face) * (e.r + 6), e.y - 2 + Math.sin(e.face) * (e.r + 6), Math.cos(e.face), Math.sin(e.face), 330, 'knife', 1); SND.toss(); e.mode = 'walk'; e.trickT = rand(1.5, 2.6); }
    return [0, 0];
  }
  if (e.mode === 'fwind' || e.mode === 'fence') { // szpada: dwa szybkie pchnięcia
    turnTo(e, ta, dt, 5); e.modeT -= dt;
    if (e.modeT <= 0) {
      if (e.mode === 'fwind') { e.mode = 'fence'; e.modeT = 0.2; enemyStrike(e, e.r + 40, 0.9); SND.enemySwing(); }
      else if (--e.combo > 0) { e.mode = 'fwind'; e.modeT = 0.22; } else { e.mode = 'walk'; e.trickT = rand(0.7, 1.2); }
    }
    return e.mode === 'fence' ? [Math.cos(e.face) * 70, Math.sin(e.face) * 70] : [0, 0];
  }
  if (e.mode !== 'walk') return null;
  e.trickT = (e.trickT === undefined ? rand(0.1, 0.6) : e.trickT) - dt;
  if (opos) {
    if (e.trickT > 0) return null;
    if (d > 135) { e.fleeT = 0; if (d > 330) return null; e.mode = 'kwind'; e.modeT = 0.35; return [0, 0]; }
    e.fleeT = (e.fleeT || 0) + dt; // za blisko na rzut: odbiega bokiem, a gdy nie ma dokąd, wraca do sztyletów
    if (e.fleeT > 1.1) { e.fleeT = 0; e.trickT = rand(1.5, 2.6); return null; }
    var fa = ta + Math.PI + e.orbit * 0.5; turnTo(e, fa, dt, 12); return [Math.cos(fa) * e.speed, Math.sin(fa) * e.speed];
  }
  if (e.type !== 'toad' || d > e.r + tgt.r + 34) return null; // szpada tylko dla tego, kto sam do niej podszedł
  turnTo(e, ta, dt, 9);
  if (e.trickT <= 0 && d < e.r + tgt.r + 34) { e.mode = 'fwind'; e.modeT = 0.38; e.combo = 2; return [0, 0]; }
  return [0, 0];
}
function makeEnemy(type, x, y) {
  var d = ETYPES[type], tough = land.town && TOUGH[type];
  var hp = Math.ceil((tough || d).hp * (1 + (lvl() - 1) * 0.07));
  if (isBossType(type)) hp = 30 + teamSize() * 15 + lvl() * 3;
  if (type === 'kraken') hp *= 0.6; // głowę widać tylko przez chwilę
  if (type === 'dummy') hp = 3;
  hp = Math.max(1, Math.round(hp * DIFF[diff].hp));
  var en = {
    id: nextId++, type: type, x: x, y: y, r: d.r, hp: hp, maxhp: hp, mass: d.mass, dmg: (tough || d).dmg, score: d.score, tough: !!tough,
    speed: (tough || d).speed * (1 + Math.min(0.4, (lvl() - 1) * 0.02)) * DIFF[diff].spd,
    kx: 0, ky: 0, flash: 0, t: rand(0, 10), cd: rand(1, 3), mode: 'walk', modeT: 0, cx: 0, cy: 0,
    hits: {}, spawnT: 0.3, atkN: 0, dead: false, contact: d.contact, face: rand(0, Math.PI * 2),
    hasSpear: (d.ai || type) === 'grey' && type !== 'scarab', cover: null, blockT: 0, slideDir: 1, fly: !!d.fly, diveHit: [], orbit: Math.random() < 0.5 ? -1 : 1, awake: true
  };
  if (type === 'yellow' || type === 'xbow' || type === 'snakebow' || type === 'bonebow' || type === 'ratarcher' || type === 'jackal') en.cover = pickCover();
  if (type === 'gargoyle') { en.mode = 'statue'; en.modeT = rand(1, 2.4); en.face = Math.PI / 2; }
  en.huntKing = !!king && !chase && Math.random() < (king.nest ? 0.5 : 0.3); // część potworów poluje na króla
  en.huntCart = !!cart && Math.random() < 0.35; // część napada na wóz i konie
  return en;
}
function tooClose(x, y, d) {
  for (var i = 0; i < players.length; i++) if (!players[i].down && dist2(x, y, players[i].x, players[i].y) < d * d) return true;
  return false;
}
function spawnPoint() {
  var x = 0, y = 0, tries = 0;
  do {
    var side = Math.floor(Math.random() * 4);
    if (land.hamlet && townMap(land).shore && side === (townMap(land).shore.side === 'east' ? 3 : 1)) side = side === 1 ? 0 : 2;
    if (side === 1 && sea) side = 0; // na wybrzeżu nie wychodzą z morza
    if (chase) { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); } // w pościgu dobiegają z tyłu
    else if (flight) { // w powietrzu: z przodu, a rzadziej z tyłu
      x = Math.random() < 0.75 ? ARENA.x1 - 18 : ARENA.x0 + 18; y = rand(ARENA.y0 + 40, ARENA.y1 - 130);
    }
    else if (cart || (land.battle && !land.siege) || village) { // z przodu (z prawej), z góry i z dołu; na drodze rzadko z tyłu
      var cr = Math.random();
      if (cr < 0.5) { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
      else if (cr < (cart ? 0.85 : 1)) { x = rand(W / 2, ARENA.x1 - 30); y = Math.random() < 0.5 ? ARENA.y0 + 18 : ARENA.y1 - 18; }
      else { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
    } else if (land.boarding) { // większość wychodzi na pokład wrogiego statku, część wskakuje na koniec naszego
      if (Math.random() < 0.8) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = rand(SHIPS.y1 + 40, ARENA.y1 - 18); }
      else { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 20, SHIPS.y0 - 30); }
    } else if (castle) { // ze wszystkich stron, zawsze przed murem, najczęściej od bramy
      side = Math.random() < 0.4 ? 1 : side;
      if (side < 2) { x = rand(CASTLE.x0 - 100, CASTLE.x1 + 100); y = side ? ARENA.y1 - 24 : ARENA.y0 + 24; }
      else { x = side === 2 ? ARENA.x0 + 24 : ARENA.x1 - 24; y = rand(CASTLE.y0, CASTLE.y1); }
    }
    else if (land.graves && tries < 18) { var gr = pick(obstacles.filter(function (o) { return o.kind === 'grave'; })); x = gr.x; y = gr.y + 40; } // spod nagrobka
    else if (side === 0) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y0 + 18; }
    else if (side === 1) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y1 - 18; }
    else if (side === 2) { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
    else { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
    tries++;
  } while (tries < 25 && (tooClose(x, y, 170) || blockedAt(x, y, 22)));
  return [x, y];
}
function spawnFromQueue() {
  var type = spawnQueue.shift();
  var bossy = isBossType(type);
  var pt = bossy ? (chase ? [ARENA.x0 + 70, (ARENA.y0 + ARENA.y1) / 2] : flight ? [ARENA.x1 - 150, (ARENA.y0 + ARENA.y1) / 2] : [W / 2, ARENA.y0 + 70]) : spawnPoint();
  marks.push({ x: pt[0], y: pt[1], type: type, t: bossy ? 1.5 : 0.9, max: bossy ? 1.5 : 0.9 });
  if (bossy) SND.roar();
}
function nearestNeedy(x, y) { // najbliższy gracz, któremu brakuje strzał
  var bestP = null, bd = 1e12;
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (p.down || p.ammo >= MAXAMMO) continue;
    var d = dist2(x, y, p.x, p.y);
    if (d < bd) { bd = d; bestP = p; }
  }
  return bestP;
}
function nearestPlayer(x, y) {
  var bestP = null, bd = 1e12;
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (p.down) continue;
    var d = dist2(x, y, p.x, p.y);
    if (d < bd) { bd = d; bestP = p; }
  }
  return bestP;
}
function shoot(x, y, ux, uy, spd, kind, dmg) {
  projectiles.push({ x: x, y: y, vx: ux * spd, vy: uy * spd, r: kind === 'rock' ? 9 : ((kind === 'arrow' || kind === 'bolt') ? 4 : ((kind === 'magic' || kind === 'water') ? 7 : 6)), kind: kind, dmg: dmg, life: 5 });
}

function webPrey(e) { var p = nearestPlayer(e.x, e.y), d = p ? dist2(e.x, e.y, p.x, p.y) : 0; return d > 110 * 110 && d < 290 * 290 && !(p.netT > 0); } // w sam raz na rzut i jeszcze niezłapany
function webShot(e, a, spd) { shoot(e.x + Math.cos(a) * e.r, e.y - 6 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), spd, 'net', 1); projectiles[projectiles.length - 1].web = true; } // sieć pająka: jak siatka gekona, tylko biała

// ---------------------------------------------------------------------------
// Gracze
// ---------------------------------------------------------------------------
function hurtPlayer(p, dmg, fx, fy) {
  if (p.king) { hurtKing(p, dmg, fx, fy); return; }
  if (p.cartPart) { hurtCart(p, dmg, fx, fy); return; }
  if (p.ally) { hurtAlly(p, dmg, fx, fy); return; }
  if (p.down || p.inv > 0 || dodging(p)) return;
  if (p.guardT > 0) { if (dmg < 2) { showBlock(p, (p.x + fx) / 2, (p.y + fy) / 2); p.inv = 0.25; return; } dmg = 1; } // mur tarczy: zwykłe ciosy odbija, ciężkie osłabia
  var luck = (p.fit === BONE_FIT ? 0.25 : 0) + (wears(p, 'C') ? HEAVY_BLOCK : 0);
  if (luck && Math.random() < luck) { showBlock(p, (p.x + fx) / 2, (p.y + fy) / 2); p.inv = 0.4; return; } // kościana zbroja i każdy ciężki pancerz
  var D = DIFF[diff];
  if (D.soft && Math.random() < D.soft) { // łatwiej: tylko odepchnięcie
    p.inv = 0.8;
    var sa = Math.atan2(p.y - fy, p.x - fx);
    p.kx = Math.cos(sa) * 220; p.ky = Math.sin(sa) * 220;
    addText(p.x, p.y - 30, 'UFF!', '#bfe8ff', 14); SND.block();
    return;
  }
  if (D.hard && !(p.guardT > 0) && Math.random() < D.hard) dmg++;
  p.hp -= dmg; p.regT = 0;
  if (quest) questHurt(p);
  p.inv = 1.0;
  var a = Math.atan2(p.y - fy, p.x - fx);
  p.kx = Math.cos(a) * 260; p.ky = Math.sin(a) * 260;
  fxShake(6);
  burst(p.x, p.y, 8, p.col.main, 160);
  SND.hurt();
  if (p.hp <= 0) {
    p.hp = 0; p.down = true; p.revive = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; p.frozenT = 0; p.chillT = 0; p.frogT = 0; p.rootT = 0; p.fallT = 0;
    addText(p.x, p.y - 30, 'POMOCY!', '#ff6b6b', 18);
    SND.down();
  }
}

// Lodowy czar: rani, a potem zamraża (freeze > 0: na tyle sekund) albo tylko spowalnia
function iceHit(p, dmg, fx, fy, freeze) {
  if (p.king || p.cartPart || p.ally || p.npc) { hurtPlayer(p, dmg, fx, fy); return; }
  if (p.down || p.inv > 0 || dodging(p)) return;
  hurtPlayer(p, dmg, fx, fy);
  if (p.down) return;
  if (!freeze) { p.chillT = CHILL_TIME; addText(p.x, p.y - 46, 'ZIMNO!', '#bfeaff', 14); return; }
  if (p.frostImm > 0) return; // dopiero co odmarzł
  p.frozenT = freeze; p.frostImm = freeze + 3; p.atkT = 0; p.spT = 0;
  addText(p.x, p.y - 46, 'ZAMROŻONY!', '#bfeaff', 16); SND.ping();
}
// Śnieżyca (land.wind): pod wiatr idzie się i strzela wolniej, z wiatrem i w bok normalnie
function windSlow(dx, dy, k) {
  if (!land.wind) return 1;
  var m = Math.sqrt(dx * dx + dy * dy);
  if (m < 0.01) return 1;
  var c = -(dx * land.wind[0] + dy * land.wind[1]) / m;
  return c > 0 ? 1 - k * c : 1;
}
function iceFloor(x, y, rx) { // ślizgawka po Lodowym Smoku
  for (var i = 0; i < pools.length; i++) if (pools[i].ice && pools[i].life && dist2(x, y, pools[i].x, pools[i].y) < 34 * 34) { pools[i].life = Math.max(pools[i].life, ICE_LIFE - 1); pools[i].rx = Math.max(pools[i].rx, rx); pools[i].ry = pools[i].rx * 0.62; return; }
  pools.push({ x: x, y: y, rx: rx, ry: rx * 0.62, ice: true, life: ICE_LIFE, max: ICE_LIFE });
  if (pools.length > 24) pools.shift();
}
function spikeBetween(ax, ay, bx, by) { // za lodowym kolcem można się schować przed oddechem smoka
  var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  for (var i = 0; i < obstacles.length; i++) {
    var o = obstacles[i];
    if (o.kind !== 'icespike') continue;
    var q = ((o.x - ax) * dx + (o.y - ay) * dy) / l2;
    if (q > 0.1 && q < 1 && dist2(o.x, o.y, ax + dx * q, ay + dy * q) < o.r * o.r) return true;
  }
  return false;
}

function autoAim(p, range, cone) {
  range = range || 120; cone = cone || 1.2;
  var bestA = null, bd = range * range;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.air) continue; // w locie i tak nie da się trafić
    var d = dist2(p.x, p.y, e.x, e.y);
    if (d < bd) {
      if (land.town && !seeInTown(p.x, p.y, e.x, e.y)) continue; // za domem
      var a = Math.atan2(e.y - p.y, e.x - p.x);
      if (!e.dead && e.spawnT <= 0 && Math.abs(angDiff(a, p.face)) < cone) { bd = d; bestA = a; }
    }
  }
  if (bestA !== null) p.face = bestA;
}

function useWeapons(p, inp, aiming, moving) { // cios, strzał, czar i ult
  // Kto ma łuk, kuszę albo różdżkę, przyciskiem ataku strzela (bez końca); trójkąt to wtedy sztylet albo czar
  var main = p.hero.main, cutBtn = main ? main !== 'wand' && inp.shot : inp.atk, shotBtn = main ? inp.atk : inp.shot;
  // Atak (można trzymać przycisk)
  if (cutBtn && p.atkCd <= 0 && p.spT <= 0 && p.dashT <= 0) {
    if (!aiming) autoAim(p);
    p.atkT = p.hero.atkTime; p.atkCd = p.hero.atkCd; p.swing = ++swingCounter; p.backed = false;
    p.swingSide = -p.swingSide; // Leon tnie na zmianę lewą i prawą szablą
    SND.swing();
  }
  // Strzał albo rzut (trójkąt / L1): od razu, bez ładowania, ale każdy zabiera jedną strzałę
  p.charge = 0;
  var infAmmo = !!main || (cart && p.onCart); // na wozie strzały się nie kończą
  if (shotBtn && (p.ammo > 0 || infAmmo) && p.shotCd <= 0 && p.atkT <= 0 && p.spT <= 0 && p.dashT <= 0) {
    if (!aiming) autoAim(p, 420, 0.6);
    p.shotCd = p.hero.shot.cd * (main === 'wand' ? wears(p, 'M') ? MAGIC_CD : 1 : wears(p, 'A') ? ARCHER_CD : 1); p.shotT = 0.25;
    if (!infAmmo) p.ammo--;
    heroShoot(p);
    if (p.hero.shot.kind === 'fire') SND.fireShot(); else if (main && main !== 'wand') SND.bow(); else SND.toss();
  } else {
    if (!main && inp.shot && p.ammo <= 0 && pressed(inp, 'shot')) { // pusto: trzeba zebrać kołczan od hien-strzelców
      addText(p.x, p.y - p.hero.top - 14, 'brak strzał!', '#ffb0b0', 14);
      SND.empty();
    }
  }
  if (main === 'wand' && pressed(inp, 'shot') && p.magT <= 0 && p.dashT <= 0) { castB(p); p.castT = CAST_TIME; p.castK = p.hero.elem; p.magT = p.magMax = SPELLS[p.hero.elem].bcd * (wears(p, 'M') ? MAGIC_CD : 1); p.shotT = 0.25; }
  // Kwadrat: w zamku rozkaz dla żołnierzy, z różdżką czar, a z każdą inną bronią jej ult
  if (pressed(inp, 'sp') && castle && giveOrder(p)) p.moving = moving;
  else if (pressed(inp, 'sp') && p.spCd <= 0 && p.dashT <= 0 && main === 'wand') {
    if (!aiming) autoAim(p, 300, 0.7);
    if (castA(p)) { p.castT = CAST_TIME; p.castK = p.hero.elem; p.spCd = p.spMax = SPELLS[p.hero.elem].acd * (wears(p, 'M') ? MAGIC_CD : 1); p.shotT = 0.25; }
  } else if (pressed(inp, 'sp') && p.spCd <= 0 && p.dashT <= 0) {
    startUlt(p, aiming);
  }
}
var REGEN_T = 40; // co ile sekund bez obrażeń wraca jedno serce
function regen(p, dt) { // bardzo powolne leczenie; każde trafienie zaczyna odliczanie od nowa, a na arenie bohater przeciw bohaterowi go nie ma
  if (p.down || p.hp >= p.maxhp || duelOn()) { p.regT = 0; return; }
  p.regT = (p.regT || 0) + dt;
  if (p.regT >= REGEN_T) { p.regT = 0; p.hp = Math.min(p.maxhp, p.hp + 1); addText(p.x, p.y - 34, '♥', '#ff7a90', 18); }
}
function updatePlayer(p, dt) {
  regen(p, dt);
  var s = p.mate ? mateInput(p, dt) : p.cpu ? botInput(p, dt) : sources[p.src];
  var inp = (s && s.connected) ? s : NULL_SRC;
  p.atkT = Math.max(0, p.atkT - dt); p.atkCd = Math.max(0, p.atkCd - dt);
  if (p.hero.back && p.atkT > 0 && !p.backed && p.atkT <= p.hero.atkTime / 2) { p.backed = true; p.swing = ++swingCounter; SND.swing(); } // topór wahadłowy wraca i trafia jeszcze raz
  p.spT = Math.max(0, p.spT - dt); p.spCd = Math.max(0, p.spCd - dt);
  p.dashCd = Math.max(0, p.dashCd - dt); p.inv = Math.max(0, p.inv - dt); p.guardT = Math.max(0, (p.guardT || 0) - dt); p.castT = Math.max(0, (p.castT || 0) - dt);
  p.shotCd = Math.max(0, (p.shotCd || 0) - dt); p.shotT = Math.max(0, (p.shotT || 0) - dt); p.stoneT = Math.max(0, (p.stoneT || 0) - dt);
  p.netT = Math.max(0, (p.netT || 0) - dt); p.magT = Math.max(0, (p.magT || 0) - dt);
  p.hexT = Math.max(0, (p.hexT || 0) - dt); p.frogImm = Math.max(0, (p.frogImm || 0) - dt);
  if (p.frogT > 0) { p.frogT -= dt; if (p.frogT <= 0) { p.frogT = 0; p.inv = Math.max(p.inv, 0.6); burst(p.x, p.y - 8, 20, '#d8b0ff', 180, 5); SND.join(); } } // czar pryska
  if (p.rootT > 0) { if (pressed(inp, 'atk') || pressed(inp, 'sp') || pressed(inp, 'dash') || pressed(inp, 'shot')) { p.rootT -= 0.2; burst(p.x, p.y + p.r * 0.6, 3, '#8a6236', 110, 3); } p.rootT = Math.max(0, p.rootT - dt); }
  p.fallImm = Math.max(0, (p.fallImm || 0) - dt); p.flameCd = Math.max(0, (p.flameCd || 0) - dt);
  if (p.fallT > 0) { p.fallT = Math.max(0, p.fallT - dt); inp = NULL_SRC; } // leży na plecach i się podnosi
  p.chillT = Math.max(0, (p.chillT || 0) - dt); p.frostImm = Math.max(0, (p.frostImm || 0) - dt);
  if (p.frozenT > 0) { // zamrożony: nic nie może, ale wciskając przyciski szybciej kruszy lód
    if (pressed(inp, 'atk') || pressed(inp, 'sp') || pressed(inp, 'dash') || pressed(inp, 'shot')) { p.frozenT -= 0.18; burst(p.x, p.y - 10, 4, '#d8f4ff', 110, 3); }
    p.frozenT = Math.max(0, p.frozenT - dt);
    if (p.frozenT <= 0) { burst(p.x, p.y - 8, 18, '#bfeaff', 200, 5); SND.block(); }
    inp = NULL_SRC;
  }
  if (p.toss) { // porwany przez tornado: leci i nic nie może
    p.atkT = p.spT = p.dashT = 0; p.moving = false; p.face += dt * 13;
    p.inv = Math.max(p.inv, 0.7);
    moveToss(p, dt);
    return;
  }

  var mx = p.rootT > 0 ? 0 : inp.mx, my = p.rootT > 0 ? 0 : inp.my;
  var moving = (mx * mx + my * my) > 0.04;

  var ter = terrainAt(p.x, p.y), slow = TERRAIN_SLOW[ter] || 1;
  if (ter !== 'web') p.webOn = false; // klejące miejsce na sieci Pampy: łapie raz, potem można z niego powoli wyjść; unikiem da się je przeskoczyć
  else if (!p.webOn && !p.down && !(p.dashT > 0)) { p.webOn = true; p.rootT = STICK_TIME; p.rootK = 'web'; p.kx = p.ky = 0; addText(p.x, p.y - 38, 'PRZYKLEJONY!', '#fff6c8', 15); SND.splash(); }
  if (p.down && flight) { // powalony wisi na latawcu i powoli wraca na środek, żeby koledzy mogli do niego dolecieć
    p.x += (mx * 45 + clamp(ARENA.x0 + 300 - p.x, -30, 30)) * dt; p.y += (my * 45 + clamp((ARENA.y0 + ARENA.y1) / 2 - 50 - p.y, -45, 45)) * dt; p.vz = 0;
    clampToArena(p);
    return;
  }
  if (p.down) {
    // Powalony gracz może się powoli czołgać w stronę przyjaciół
    p.x += mx * 45 * dt; p.y += (my * 45 + seaDrift(p.x, p.y)) * dt;
    clampToArena(p);
    pushOut(p);
    return;
  }

  if (p.dashT > 0) {
    p.dashT -= dt;
    var Z0 = SIZES[p.hero.size], dsp = Z0.dashSpd * Math.min(1, slow + 0.2);
    p.x += p.dx * dsp * dt; p.y += p.dy * dsp * dt;
    if (Z0.ram && !chase) ramHits(p);
    if (p.dashT <= 0 && Z0.slip) p.inv = Math.max(p.inv, Z0.slip);
    p.ix = p.dx * dsp * 0.6; p.iy = p.dy * dsp * 0.6; // po uniku na lodzie jedzie się dalej
    addParticle({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col.light, size: 6 });
  } else {
    var sp = p.hero.speed * (wears(p, 'L') ? LIGHT_SPEED : 1) * (quest && QK().pace ? QK().pace(p) : 1) * (p.atkT > 0 ? 0.6 : 1) * (p.spT > 0 ? 0.75 : 1) * (p.stoneT > 0 ? 0.25 : 1) * (p.netT > 0 ? NET_SLOW : 1) * (p.chillT > 0 ? CHILL_SLOW : 1) * (p.hexT > 0 ? HEX_SLOW : 1) * slow * windSlow(mx, my, WIND_SLOW);
    if (moving && ter && Math.random() < dt * 10) terrainPuff(ter, p.x, p.y + p.r * 0.6);
    if (ter === 'ice' || ter === 'float') { // ślizgawka albo łódka: rozpędza się i hamuje powoli
      var gk = Math.min(1, dt * (ter === 'ice' ? ICE_GRIP : BOAT_GRIP));
      p.ix += (mx * sp * 1.2 - p.ix) * gk; p.iy += (my * sp * 1.2 - p.iy) * gk;
    } else { p.ix = mx * sp; p.iy = my * sp; }
    if (flight) flyKite(p, inp, my, slow, dt); else { p.x += (p.ix + p.kx) * dt; p.y += (p.iy + p.ky) * dt; }
  }
  p.y += seaDrift(p.x, p.y) * dt; // fale na wybrzeżu spychają i wciągają
  var pkd = Math.min(1, dt * (ter === 'ice' ? 4 : 10));
  p.kx -= p.kx * pkd; p.ky -= p.ky * pkd;
  p.moving = moving;
  if (moving) p.walk += dt * 14;

  // Kierunek patrzenia: prawa gałka, a jak nie — kierunek ruchu
  var aiming = (inp.ax * inp.ax + inp.ay * inp.ay) > 0.25;
  if (aiming) p.face = Math.atan2(inp.ay, inp.ax);
  else if (moving && p.atkT <= 0) p.face = Math.atan2(my, mx);

  if (p.frogT > 0) p.atkT = p.spT = 0; else if (land.bucket) useBucket(p, inp, aiming, dt); else if (!(quest && QK().hands(p, inp, aiming, dt))) useWeapons(p, inp, aiming, moving);
  // Unik
  if (!flight && pressed(inp, 'dash') && p.dashCd <= 0 && !(p.rootT > 0) && !(quest && (p.hold && QK().noDash || QK().pace && !QK().pace(p)))) {
    var ddx = moving ? mx : Math.cos(p.face), ddy = moving ? my : Math.sin(p.face);
    var dm = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
    p.dx = ddx / dm; p.dy = ddy / dm;
    var Z = SIZES[p.hero.size];
    p.dashT = chase ? DASH_TIME : Z.dash; p.dashCd = Z.dashCd * (p.fit === WYVERN_FIT ? 0.67 : 1); p.ramN = ++swingCounter;
    SND.dash(); if (land.boats) { SND.splash(); burst(p.x - p.dx * 20, p.y + p.r, 10, '#d8f2ff', 170, 4); } // mocne pociągnięcie wiosłem
  }
  if (p.spT > 0) ultStep(p, dt);
  clampToArena(p);
  pushOut(p);
  if (ter === 'fire') { // płomień parzy i odpycha
    var fz = fireAt(p.x, p.y);
    if (fz && p.inv <= 0 && !dodging(p)) { addText(p.x, p.y - 34, 'PARZY!', '#ffb050', 15); hurtPlayer(p, 1, fz.x, fz.y); }
  }
  playerHits(p);
}

function dodging(p) { return (p.spT > 0 && p.spK === 'dash') || p.dashT > 0 && (!!chase || !p.hero || SIZES[p.hero.size].safe); } // duzi bohaterowie nie robią uników, tylko taranują (na koniu skacze każdy); szarża ulta chroni wszystkich
function ramHits(p) { // duży bohater w rozpędzie potrąca wrogów, każdego raz
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i], k = 'r' + p.slot;
    if (e.dead || e.air || e.spawnT > 0 || e.hits[k] === p.ramN) continue;
    var q = e.body ? nearPart(e, p.x, p.y) : e, rr = p.r + q.r + 8;
    if (dist2(p.x, p.y, q.x, q.y) > rr * rr) continue;
    e.hits[k] = p.ramN;
    damageEnemy(e, SIZES[p.hero.size].ram, p.x - p.dx * 10, p.y - p.dy * 10, 340, p); SND.block(); fxShake(3);
  }
}
var heroShots = [];
function heroShoot(p) {
  var sh = p.hero.shot, n = sh.n || 1;
  for (var k = 0; k < n; k++) {
    var a = p.face + (n > 1 ? (k - (n - 1) / 2) * (sh.spread || 0.15) : 0), c = Math.cos(a), sn = Math.sin(a);
    heroShots.push({ x: p.x + c * (p.r + 4), y: p.y - 4 + sn * (p.r + 4), vx: c * sh.spd, vy: sn * sh.spd, r: sh.kind === 'javelin' ? 6 : 5,
      kind: sh.kind, dmg: sh.dmg, kb: sh.kb || 120, pierce: sh.pierce || 1, splash: sh.splash || 0, life: 1.5, p: p, hit: [], rot: 0 });
  }
}
function damageBarricade(idx, dmg, p, x, y) {
  var bb = obstacles[idx];
  bb.hp -= dmg;
  var stone = bb.kind === 'stonewall', bcol = stone ? '#a89a86' : '#a3703c';
  burst(x, y, 6, bcol, 120);
  if (stone) SND.block(); else SND.wood();
  if (bb.hp <= 0) {
    burst(bb.x, bb.y, 24, bcol, 200, 5);
    obstacles.splice(idx, 1);
    if (p) { p.score += 15; addText(bb.x, bb.y - 20, '+15', p.col.light); }
    fxShake(4);
    if (bb.kind === 'crate') dropPickup(bb.x, bb.y, Math.random() < 0.45 ? 'ammo' : 'coin'); // w skrzyniach są łupy
    if (bb.kind === 'chest') { for (var ci = 0; ci < 4; ci++) dropPickup(bb.x, bb.y, 'coin'); dropPickup(bb.x, bb.y, Math.random() < 0.5 ? 'heart' : 'ammo'); } // skarb!
  }
}
function shakeFruit(t) { // owoc spada z drzewa i leczy jak serce
  t.fruit--;
  var a = Math.random() * Math.PI * 2;
  pickups.push({ x: t.x + Math.cos(a) * 6, y: t.y + t.r + 10, r: 8, type: 'fruit', vx: Math.cos(a) * 60, vy: 50, t: 0, life: 14, v: t.v });
  burst(t.x, t.y - 30, 10, '#5aa64a', 120, 4);
  SND.coin();
}
function updateHeroShots(dt) {
  for (var i = heroShots.length - 1; i >= 0; i--) {
    var hs = heroShots[i], j; if (duelOn()) duelAs(hs.p);
    var hw = windSlow(hs.vx, hs.vy, WIND_SHOT);
    hs.x += hs.vx * dt * hw; hs.y += hs.vy * dt * hw; hs.life -= dt; hs.rot += dt * 22;
    if (hs.back) { // topór wraca do właściciela i po drodze trafia jeszcze raz
      if (!hs.home && hs.life < 1.6 - hs.back) { hs.home = true; hs.hit = []; }
      if (hs.home) { var hx = hs.p.x - hs.x, hy = hs.p.y - hs.y, hd = Math.sqrt(hx * hx + hy * hy) || 1; hs.vx = hx / hd * 520; hs.vy = hy / hd * 520; if (hd < hs.p.r + 10) hs.life = 0; }
    }
    var gone = hs.life <= 0 || hs.x < ARENA.x0 || hs.x > ARENA.x1 || hs.y < ARENA.y0 || hs.y > ARENA.y1;
    var blk = gone ? null : projectileBlocked(hs);
    if (blk && blk.kind === 'spellwall') blk = null; // własna ściana przepuszcza strzały bohaterów
    if (blk) {
      gone = true; burst(hs.x, hs.y, 4, '#9b6b3a', 80);
      if (blk.kind === 'fruittree' && blk.fruit > 0) shakeFruit(blk);
    }
    if (!gone) {
      for (j = obstacles.length - 1; j >= 0; j--) {
        var bb = obstacles[j];
        if (!bb.breakable) continue;
        if (Math.abs(hs.x - bb.x) < bb.w / 2 + hs.r && Math.abs(hs.y - bb.y) < bb.h / 2 + hs.r) { damageBarricade(j, hs.dmg, hs.p, hs.x, hs.y); gone = true; break; }
      }
    }
    if (!gone) {
      for (j = 0; j < enemies.length; j++) {
        var e = enemies[j];
        if (e.dead || e.air || e.spawnT > 0 || hs.hit.indexOf(e) >= 0) continue; // air: smok w locie
        var hp0 = e.body ? nearPart(e, hs.x, hs.y) : e, rr = hs.r + hp0.r;
        if (dist2(hs.x, hs.y, hp0.x, hp0.y) < rr * rr) {
          hs.hit.push(e);
          damageEnemy(e, hs.dmg, hs.x - hs.vx * 0.05, hs.y - hs.vy * 0.05, hs.kb, hs.p);
          if (hs.splash) fireSplash(hs, e);
          hs.pierce--;
          if (hs.pierce <= 0) { gone = true; break; }
        }
      }
    }
    if (gone && hs.splash && !hs.hit.length) burst(hs.x, hs.y, 8, hs.kind === 'stink' ? '#9acb3a' : '#ff8a1a', 120, 3); // kula ognia gaśnie
    if (gone && hs.boom) boomShot(hs);
    if (gone) heroShots.splice(i, 1);
  }
  if (duelOn()) duelAs(null);
}

function clampToArena(o) {
  if (ship) { o.x = clamp(o.x, DECK.x0 + o.r, DECK.x1 - o.r); o.y = clamp(o.y, DECK.y0 + o.r, DECK.y1 - o.r); return; } // z pokładu nikt nie wypada
  if (quest && QK().clamp && waveState !== 'travel') QK().clamp(o);
  o.x = clamp(o.x, ARENA.x0 + o.r, ARENA.x1 - o.r);
  o.y = clamp(o.y, ARENA.y0 + o.r + ((chase || flight) && o.hero ? 48 : 0), ARENA.y1 - o.r); // jeździec jest wysoki: nie wjeżdża pod paski u góry
}

function playerHits(p) {
  var reach, full, U = p.spT > 0 ? ULTS[p.hero.wpn] : null; // full: trafia dookoła
  if (U) { if (U.k === 'slam' || U.k === 'shoot') return; reach = U.r; full = !U.arc; }
  else if (p.atkT > 0) { reach = p.hero.reach; full = false; }
  else return;
  var arc = U ? U.arc : p.hero.arc;
  var dmg = U ? U.dmg : p.hero.dmg, kb = U ? U.kb : p.hero.kb;
  if (!U && p.hero.iai && p.dashCd > SIZES[p.hero.size].dashCd - IAI_TIME) dmg *= p.hero.iai; // dobycie miecza po uniku
  var i;
  for (i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || e.air || e.spawnT > 0 || e.hits[p.slot] === p.swing) continue;
    var part = e.body ? nearPart(e, p.x, p.y) : e;
    var dx = part.x - p.x, dy = part.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > reach + part.r) continue;
    if (!full && d > p.r + part.r + 2 && Math.abs(angDiff(Math.atan2(dy, dx), p.face)) > arc / 2 + 0.25) continue;
    e.hits[p.slot] = p.swing;
    damageEnemy(e, !full && p.hero.crush && (e.type === 'golem' || e.type === 'stonegolem' || e.type === 'gargoyle' || e.type === 'titan' || e.type === 'goldgolem') ? dmg * p.hero.crush : dmg, p.x, p.y, kb, p);
  }
  // Barykady da się rozwalić
  for (i = obstacles.length - 1; i >= 0; i--) {
    var bb = obstacles[i];
    if (!bb.breakable || bb.hits[p.slot] === p.swing) continue;
    var qx = clamp(p.x, bb.x - bb.w / 2, bb.x + bb.w / 2), qy = clamp(p.y, bb.y - bb.h / 2, bb.y + bb.h / 2);
    var bdx = qx - p.x, bdy = qy - p.y, bd = Math.sqrt(bdx * bdx + bdy * bdy);
    if (bd > reach) continue;
    if (!full && bd > p.r + 4 && Math.abs(angDiff(Math.atan2(bdy, bdx), p.face)) > arc / 2 + 0.25) continue;
    bb.hits[p.slot] = p.swing;
    damageBarricade(i, !full && p.hero.crush ? dmg * p.hero.crush : dmg, p, qx, qy);
  }
  // Uderzenie w drzewo owocowe strąca owoc
  for (i = 0; i < obstacles.length; i++) {
    var ft = obstacles[i];
    if (ft.kind !== 'fruittree' || ft.fruit <= 0 || ft.hits[p.slot] === p.swing) continue;
    var fdx = ft.x - p.x, fdy = ft.y - p.y, fd = Math.sqrt(fdx * fdx + fdy * fdy);
    if (fd > reach + ft.r) continue;
    if (!full && fd > p.r + ft.r + 4 && Math.abs(angDiff(Math.atan2(fdy, fdx), p.face)) > arc / 2 + 0.25) continue;
    ft.hits[p.slot] = p.swing;
    shakeFruit(ft);
  }
  // Obrona zamku: uderzenia w drabinę ją przewracają
  if (castle) {
    for (i = 0; i < castle.ladders.length; i++) {
      var ld = castle.ladders[i];
      if (!ld.open || ld.hits[p.slot] === p.swing) continue;
      var lqx = clamp(p.x, ld.x - ld.w / 2, ld.x + ld.w / 2), lqy = clamp(p.y, ld.y - ld.h / 2, ld.y + ld.h / 2);
      var ldx = lqx - p.x, ldy = lqy - p.y, ldd = Math.sqrt(ldx * ldx + ldy * ldy);
      if (ldd > reach) continue;
      if (!full && ldd > p.r + 4 && Math.abs(angDiff(Math.atan2(ldy, ldx), p.face)) > arc / 2 + 0.25) continue;
      ld.hits[p.slot] = p.swing;
      ld.hp -= dmg;
      burst(lqx, lqy, 5, '#a3703c', 110);
      SND.wood();
      if (ld.hp <= 0) knockLadder(ld, p);
    }
  }
  // Broń niszczy pociski wrogów
  for (i = projectiles.length - 1; i >= 0; i--) {
    var pr = projectiles[i];
    var pdx = pr.x - p.x, pdy = pr.y - p.y, pd = Math.sqrt(pdx * pdx + pdy * pdy);
    if (pd > reach + pr.r) continue;
    if (!full && Math.abs(angDiff(Math.atan2(pdy, pdx), p.face)) > arc / 2 + 0.25) continue;
    burst(pr.x, pr.y, 6, '#fff', 120);
    projectiles.splice(i, 1);
    p.score += 5;
  }
}

function damageEnemy(e, dmg, fx, fy, kb, p) {
  if (e.duel) { duelHurt(e.duel, dmg, fx, fy, kb, p); return; } // na arenie wrogiem jest inny bohater
  // wąż w złotej zbroi zasłania się tarczą przed ciosami z przodu (ale nie w trakcie własnego cięcia)
  if (SHIELDED[e.type] && e.mode !== 'strike' && p && Math.abs(angDiff(Math.atan2(fy - e.y, fx - e.x), e.face)) < 1.1 && Math.random() < SHIELDED[e.type]) {
    var ba = Math.atan2(e.y - fy, e.x - fx);
    e.kx += Math.cos(ba) * kb * 0.4 / e.mass; e.ky += Math.sin(ba) * kb * 0.4 / e.mass;
    e.blockFx = 0.25; burst((e.x + fx) / 2, (e.y + fy) / 2, 6, '#ffe58a', 130); addText(e.x, e.y - e.r - 14, 'BLOK', '#ffe066', 13); SND.block();
    return;
  }
  if (e.type === 'witch' && p && witchDodge(e, p)) return; // Wiedźma odskakuje od ciosu
  if (p && p.hero && dist2(fx, fy, p.x, p.y) < 30 * 30) { // cios z bliska, nie strzał
    if (e.type !== 'witch' && enemyDodge(e, p)) return;
    if (e.flameT > 0) flameBite(e, p);
  }
  if (e.type === 'goldgolem') dmg *= e.mode === 'roll' ? 0.35 : e.mode === 'dizzy' ? 1.5 : 1; // zwinięty w kulę jest twardy, a oszołomiony miękki
  if (e.mode === 'statue') { dmg *= 0.35; SND.block(); } // gargulec udaje posąg
  if (e.bersT > 0) dmg *= 0.6; // berserk: twardsza skóra
  if (e.mode === 'heap') { burst((e.x + fx) / 2, (e.y + fy) / 2, 5, '#efe8d0', 130); SND.block(); return; } // rozsypany Kościany Smok
  if (p && p.gear) dmg *= heroPower(); // doświadczenie drużyny
  e.hp -= dmg; if (e.hp < 0.001) e.hp = Math.min(0, e.hp);
  e.flash = 0.12;
  var a = Math.atan2(e.y - fy, e.x - fx);
  e.kx += Math.cos(a) * kb / e.mass; e.ky += Math.sin(a) * kb / e.mass;
  burst(e.x, e.y, 5, '#ffffff', 130);
  SND.hit();
  if (e.hp <= 0) killEnemy(e, p);
}

function dropPickup(x, y, type) {
  var a = Math.random() * Math.PI * 2, v = rand(40, 120);
  pickups.push({ x: x, y: y, r: 8, type: type, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 12 });
}

function killEnemy(e, p) {
  if (e.dead) return;
  e.dead = true;
  if (e.type === 'tentacle' && p) armCut(e);
  var bossy = isBossType(e.type);
  burst(e.x, e.y, bossy ? 60 : 14, ETYPES[e.type].col, bossy ? 320 : 200);
  if (e.fly || bossy) burst(e.x, e.y - e.r, bossy ? 20 : 6, '#ffffff', 150, 4); // pióra
  if (p) { p.score += e.score; p.kills++; addText(e.x, e.y - e.r, '+' + e.score, p.col.light); }
  fxShake(bossy ? 14 : 3);
  SND.kill();
  var i;
  if (bossy) {
    for (i = 0; i < 10; i++) dropPickup(e.x, e.y, 'coin');
    for (i = 0; i < players.length + 1; i++) dropPickup(e.x, e.y, 'heart');
    // boss znika razem ze swoimi sługami
    for (i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i] !== e) killEnemy(enemies[i], null);
    marks = [];
    projectiles = [];
    hazards = [];
  } else {
    if (e.type === 'yellow' || e.type === 'xbow' || e.type === 'cormorant' || e.type === 'ratarcher' || e.type === 'ratgun' || e.type === 'ratcannon' || e.type === 'ratcaptain' || e.type === 'toad' || e.type === 'sporer' || e.type === 'dragonfly' || e.type === 'snakebow' || e.type === 'jackal' || e.type === 'lemming' || ((e.type === 'grey' || e.type === 'ratthief' || e.type === 'pig' || e.type === 'gull' || e.type === 'falcon' || e.type === 'owl' || e.type === 'gargoyle' || e.type === 'mosquito' || e.type === 'gecko' || e.type === 'opossum' || e.type === 'kobold' || e.type === 'perch' || e.type === 'bream' || e.type === 'capling' || e.type === 'ironbadger' || e.type === 'ironpriest' || e.type === 'ironratel' || e.type === 'ratsword' || e.type === 'tentacle') && Math.random() < 0.35)) dropPickup(e.x, e.y, 'ammo');
    var r = Math.random();
    if (r < 0.10 || e.type === 'ratcaptain') dropPickup(e.x, e.y, 'heart');
    else if (r < 0.45) dropPickup(e.x, e.y, 'coin');
  }
}

// ---------------------------------------------------------------------------
// Wrogowie
// ---------------------------------------------------------------------------
var SLAM_OFF = 30, SLAM_R = 50; // uderzenie młotem czerwonej hieny: punkt przed nią i promień
var SPEAR_REACH = 105, SPEAR_ARC = 0.8; // pchnięcie włócznią Arcymewy: daleko, ale wąsko
var HALB_REACH = 98, HALB_ARC = 2.3; // cięcie halabardą pelikana (i partyzaną krokodyla): zasięg i szerokość
var CLAW_REACH = 40; // Sęp z bliska: uderzenie skrzydłami dookoła
var SHIELD_SNAKE = 0.55; // jak często tarcza węża zatrzymuje cios z przodu

function turnTo(e, a, dt, spd) { e.face += angDiff(a, e.face) * Math.min(1, dt * spd); }

// Cios bronią w kierunku, w który patrzy hiena
// Tarcza Witka: czy cios albo pocisk z punktu (fx, fy) trafia w tarczę (z przodu)
var SHIELD_ARC = 1.45; // pół szerokości osłony w radianach (prawie cały przód)
function shieldBlocks(p, fx, fy) {
  if (p.frogT > 0) return false; // żabka nie ma tarczy
  if (p.guardT > 0) return true; // mur tarczy zasłania ze wszystkich stron
  return !!p.hero.shield && p.spT <= 0 && Math.abs(angDiff(Math.atan2(fy - p.y, fx - p.x), p.face)) < SHIELD_ARC + (wears(p, 'C') ? HEAVY_ARC : 0);
}
function showBlock(p, x, y) {
  burst(x, y, 8, '#ffe9a0', 140);
  addText(p.x, p.y - 30, 'BLOK!', '#ffe066', 15);
  SND.block();
  p.score += 5;
}

function enemyStrike(e, reach, arc) {
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (p.down) continue;
    var dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > reach + p.r) continue;
    if (d > e.r + p.r && Math.abs(angDiff(Math.atan2(dy, dx), e.face)) > arc / 2) continue;
    // tarcza Witka zatrzymuje zwykłe cięcia z przodu (ale nie ciężką halabardę)
    if ((e.dmg < 2 || e.type === 'wolf') && p.inv <= 0 && !dodging(p) && shieldBlocks(p, e.x, e.y)) {
      showBlock(p, (p.x + e.x) / 2, (p.y + e.y) / 2);
      e.kx -= dx / (d || 1) * 160 / e.mass; e.ky -= dy / (d || 1) * 160 / e.mass;
      continue;
    }
    if (ROLES[e.type] === 'big') heavyHit(e, p, e.x, e.y); else hurtPlayer(p, hitDmg(e), e.x, e.y);
  }
}

// Uderzenie młotem w ziemię
function enemySlam(e) {
  var sx = e.x + Math.cos(e.face) * SLAM_OFF, sy = e.y + Math.sin(e.face) * SLAM_OFF;
  for (var i = 0; i < players.length; i++) {
    var p = players[i];
    if (p.down) continue;
    var rr = SLAM_R + p.r;
    if (dist2(sx, sy, p.x, p.y) < rr * rr) heavyHit(e, p, sx, sy);
  }
  burst(sx, sy, 18, '#a08060', 230, 5);
  fxShake(8);
  SND.slam();
}

function pickCover() {
  var bestB = null;
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.breakable && (!bestB || b.archers < bestB.archers)) bestB = b;
  }
  if (bestB) bestB.archers++;
  return bestB;
}
// Miejsce za barykadą, po drugiej stronie niż gracz
function archerSpot(e, tgt) {
  var b = e.cover;
  if (!b || b.hp <= 0) { e.cover = null; return null; }
  if (land.boarding && (b.y < SHIPS.y0) !== (e.y < SHIPS.y0)) return null; // osłona na drugim statku
  if (b.h > b.w) {
    var side = tgt.x < b.x ? 1 : -1;
    return [b.x + side * (b.w / 2 + e.r + 6), clamp(tgt.y, b.y - b.h / 2 + e.r, b.y + b.h / 2 - e.r)];
  }
  var sideY = tgt.y < b.y ? 1 : -1;
  return [clamp(tgt.x, b.x - b.w / 2 + e.r, b.x + b.w / 2 - e.r), b.y + sideY * (b.h / 2 + e.r + 6)];
}

function navPoint(x, y) { return { x: x, y: y, r: -200, nav: true, fake: true }; } // punkt drogi (nie da się go zaatakować)
// ---------------------------------------------------------------------------
// Obrona zamku: duża plansza. Mur dookoła, po którym się chodzi (wchodzi się schodami z dziedzińca), jedna brama od południa.
// Wrogowie nadchodzą ze wszystkich stron: rozbijają bramę albo stawiają drabiny, a potem biegną po flagę.
// Na dziedzińcu czekają żołnierze (allies): kwadrat zabiera grupkę ze sobą, drugi raz kwadrat zostawia ją na posterunku.
// ---------------------------------------------------------------------------
var CASTLE = {
  w: 1800, h: 1370, entry: { x: 900, y: 740 }, flag: { x: 900, y: 640 }, x0: 360, y0: 290, x1: 1440, y1: 1090, par: 14, band: 66, edge: 12, gate: { x: 900, w: 104 },
  ladders: [[620, 0, -1], [1180, 0, -1], [580, 0, 1], [1220, 0, 1], [540, -1, 0], [880, -1, 0], [540, 1, 0], [880, 1, 0]], // miejsce wzdłuż muru i w którą stronę jest pole
  stairs: { n: [660, 1140], s: [700, 1100], w: [700], e: [700] },
  groups: [[560, 540], [1240, 540], [540, 900], [1260, 900], [730, 600], [1070, 600], [760, 880], [1040, 880]],
  houses: [{ kind: 'townhouse', keep: true, x: 900, y: 465, w: 230, h: 130, v: 0.3 }, { kind: 'townhouse', x: 545, y: 440, w: 130, h: 90, v: 0.7 }, { kind: 'townhouse', x: 1255, y: 440, w: 130, h: 90, v: 0.1 }],
  props: [{ kind: 'well', x: 640, y: 780, r: 20 }, { kind: 'barrel', x: 625, y: 470, r: 12, v: 0.2 }, { kind: 'barrel', x: 1175, y: 465, r: 12, v: 0.6 }, { kind: 'barrel', x: 1200, y: 760, r: 12, v: 0.4 }, { kind: 'barrel', x: 1224, y: 772, r: 12, v: 0.9 },
    { kind: 'tree', x: 120, y: 200, r: 13, v: 0.2 }, { kind: 'tree', x: 1660, y: 180, r: 13, v: 0.5 }, { kind: 'tree', x: 150, y: 1180, r: 13, v: 0.8 }, { kind: 'tree', x: 1640, y: 1230, r: 13, v: 0.3 }, { kind: 'tree', x: 1640, y: 700, r: 13, v: 0.6 }, { kind: 'tree', x: 170, y: 720, r: 13, v: 0.1 }]
};
var LADDER_W = 58, STAIR_W = 68;
CASTLE.walls = (function () {
  var C = CASTLE, obs = [], IN = C.par + C.band; // IN: od krawędzi muru do wewnętrznego brzegu
  function rect(x0, y0, x1, y1) { obs.push({ kind: 'parapet', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }); }
  function run(a, b, cuts, w, put) { // odcinek muru z przerwami
    cuts = cuts.slice().sort(function (p, q) { return p - q; });
    for (var k = 0; k <= cuts.length; k++) { var e = k < cuts.length ? cuts[k] - w / 2 : b; if (e > a) put(a, e); if (k < cuts.length) a = cuts[k] + w / 2; }
  }
  function side(dx, dy) { return C.ladders.filter(function (q) { return q[1] === dx && q[2] === dy; }).map(function (q) { return q[0]; }); }
  var gx0 = C.gate.x - C.gate.w / 2, gx1 = C.gate.x + C.gate.w / 2;
  // zewnętrzny brzeg z blankami: przerwy na drabiny i bramę
  run(C.x0, C.x1, side(0, -1), LADDER_W, function (a, b) { rect(a, C.y0, b, C.y0 + C.par); });
  run(C.x0, gx0, side(0, 1).filter(function (x) { return x < C.gate.x; }), LADDER_W, function (a, b) { rect(a, C.y1 - C.par, b, C.y1); });
  run(gx1, C.x1, side(0, 1).filter(function (x) { return x > C.gate.x; }), LADDER_W, function (a, b) { rect(a, C.y1 - C.par, b, C.y1); });
  run(C.y0, C.y1, side(-1, 0), LADDER_W, function (a, b) { rect(C.x0, a, C.x0 + C.par, b); });
  run(C.y0, C.y1, side(1, 0), LADDER_W, function (a, b) { rect(C.x1 - C.par, a, C.x1, b); });
  // wewnętrzny brzeg: przerwy na schody
  var X0 = C.x0 + IN, X1 = C.x1 - IN, Y0 = C.y0 + IN, Y1 = C.y1 - IN;
  run(X0, X1, C.stairs.n, STAIR_W, function (a, b) { rect(a, Y0, b, Y0 + C.edge); });
  run(X0, gx0 - 14, [C.stairs.s[0]], STAIR_W, function (a, b) { rect(a, Y1 - C.edge, b, Y1); });
  run(gx1 + 14, X1, [C.stairs.s[1]], STAIR_W, function (a, b) { rect(a, Y1 - C.edge, b, Y1); });
  run(Y0, Y1, C.stairs.w, STAIR_W, function (a, b) { rect(X0, a, X0 + C.edge, b); });
  run(Y0, Y1, C.stairs.e, STAIR_W, function (a, b) { rect(X1 - C.edge, a, X1, b); });
  rect(gx0 - 14, Y1 - C.edge, gx0, C.y1); rect(gx1, Y1 - C.edge, gx1 + 14, C.y1); // boki przejścia przez bramę
  return obs;
})();
function buildCastle(L, seed) {
  var C = CASTLE, obs = C.houses.concat(C.props, C.walls), n = Math.max(1, players.length), i, l;
  var cs = { gate: { kind: 'gate', x: C.gate.x, y: C.y1 - 14, w: C.gate.w, h: 28, hp: 20 + n * 6, maxhp: 20 + n * 6, open: false, cd: 0 }, ladders: [], flag: { kind: 'flag', x: C.flag.x, y: C.flag.y, r: 9, hp: 12, maxhp: 12, hurtT: 0 } };
  for (i = 0; i < C.ladders.length; i++) {
    l = C.ladders[i];
    cs.ladders.push({ kind: 'ladder', x: l[1] ? (l[1] < 0 ? C.x0 + 7 : C.x1 - 7) : l[0], y: l[1] ? l[0] : (l[2] < 0 ? C.y0 + 7 : C.y1 - 7), w: l[1] ? 14 : LADDER_W, h: l[1] ? LADDER_W : 14, ox: l[1], oy: l[2], hp: 3, maxhp: 3, open: false, raise: 0, hits: {} });
  }
  obs.push(cs.gate, cs.flag); obs = obs.concat(cs.ladders);
  return { obstacles: obs, stream: null, land: L, slows: [], castle: cs, pools: [], islands: [], seed: seed };
}
function inBox(o, x, y, m) { return Math.abs(x - o.x) < o.w / 2 + m && Math.abs(y - o.y) < o.h / 2 + m; }
function onWall(x, y) { var C = CASTLE; return x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1 && !(x > C.x0 + 92 && x < C.x1 - 92 && y > C.y0 + 92 && y < C.y1 - 92); }
function softList() { return [castle.gate].concat(castle.ladders); } // zamknięta brama i miejsca na drabiny: wrogowie idą tamtędy, ale muszą się natrudzić
function castleFlood() { // odległość od flagi; zamknięta brama i brak drabiny liczą się jak dłuższa droga
  var c = NAV.cell, C = NAV.cols, n = NAV.block.length, D = [], cost = [], B = [[]], i, k, d, S = softList(), x, y;
  for (i = 0; i < n; i++) { D.push(-1); cost.push(1); }
  S.forEach(function (o) {
    if (o.open) return;
    for (y = Math.floor((o.y - o.h / 2) / c); y <= (o.y + o.h / 2) / c; y++) for (x = Math.floor((o.x - o.w / 2) / c); x <= (o.x + o.w / 2) / c; x++) cost[y * C + x] = o.kind === 'gate' ? 14 : 9;
  });
  for (y = Math.floor(castle.flag.y / c) - 2; y <= castle.flag.y / c + 2; y++) for (x = Math.floor(castle.flag.x / c) - 2; x <= castle.flag.x / c + 2; x++) { i = y * C + x; if (!NAV.block[i]) { D[i] = 0; B[0].push(i); } }
  for (d = 0; d < B.length; d++) for (k = 0; B[d] && k < B[d].length; k++) {
    i = B[d][k];
    if (D[i] !== d) continue;
    [i - 1, i + 1, i - C, i + C].forEach(function (j) { var q = d + cost[j]; if (NAV.block[j] || (D[j] >= 0 && D[j] <= q)) return; D[j] = q; (B[q] = B[q] || []).push(j); });
  }
  NAV.flag = D;
}
function castleTarget(e, near) {
  var F = castle.flag, ai = aiOf(e), far = ai === 'yellow' || ai === 'xbow' || (ai === 'grey' && e.hasSpear), d2 = near ? dist2(e.x, e.y, near.x, near.y) : 1e12;
  if (e.fly && near) return near;
  if (near && d2 < (far ? 290 * 290 : 170 * 170) && seeInTown(e.x, e.y, near.x, near.y, !far)) return near;
  return { x: F.x, y: F.y + 12, r: 8, flag: true, fake: true };
}
function damageGate(dmg, x, y) {
  var g = castle.gate;
  if (g.open) return;
  g.hp -= dmg;
  burst(x, y, 6, '#a3703c', 120); SND.wood();
  if (g.hp <= 0) {
    g.hp = 0; g.open = true;
    burst(g.x, g.y, 30, '#7a5532', 230, 6); addText(g.x, g.y - 50, 'BRAMA ROZBITA!', '#ff6b6b', 22);
    fxShake(10); SND.slam();
  }
}
function knockLadder(ld, p) {
  ld.open = false; ld.raise = -5; ld.hp = ld.maxhp;
  for (var i = 0, fell = 0; i < enemies.length; i++) { // wspinający się spadają na ziemię
    var e = enemies[i];
    if (e.fly || e.dead || !inBox(ld, e.x, e.y, e.r + 6)) continue;
    if (ld.ox) e.x = ld.x + ld.ox * (e.r + 40); else e.y = ld.y + ld.oy * (e.r + 40);
    damageEnemy(e, 1, ld.x, ld.y, 120, p); fell++;
  }
  if (p && p.hero && !p.ally) { p.score += 20 + fell * 10; addText(ld.x, ld.y - 26, 'DRABINA ZRZUCONA!', p.col.light, 16); }
  burst(ld.x, ld.y, 14, '#a3703c', 180, 4); fxShake(4); SND.slam();
}
function flagStep(e) { // droga do flagi: siatką, a na końcu prosto
  var c = NAV.cell, F = NAV.flag, q = F && F[Math.floor(e.y / c) * NAV.cols + Math.floor(e.x / c)] !== 0 ? townStep(e, F) : null, dx = castle.flag.x - e.x, dy = castle.flag.y + 12 - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  return q || [dx / d, dy / d];
}
var LADDER_TIME = 1.8; // tyle trwa postawienie drabiny
var castleLost = false;
function updateCastle(dt) {
  var C = castle, i, j, e, ld, g = C.gate;
  NAV.t -= dt;
  if (NAV.t <= 0) { NAV.t = 0.4; castleFlood(); navFlood(); }
  C.flag.hurtT = Math.max(0, C.flag.hurtT - dt);
  for (i = 0; i < C.ladders.length; i++) if (!C.ladders[i].open && C.ladders[i].raise < 0) C.ladders[i].raise = Math.min(0, C.ladders[i].raise + dt);
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.dead || e.fly || e.spawnT > 0) continue;
    if (!g.open && inBox(g, e.x, e.y, e.r + 9)) { // rąbie bramę
      e.gateCd = (e.gateCd === undefined ? 0.5 : e.gateCd) - dt;
      if (e.gateCd <= 0) { e.gateCd = 1; damageGate(e.mass >= 3 ? 3 : 1, clamp(e.x, g.x - 40, g.x + 40), g.y); e.ky += e.y > g.y ? 90 : -90; }
    }
    for (j = 0; j < C.ladders.length; j++) { // stawia drabinę
      ld = C.ladders[j];
      if (ld.open || ld.raise < 0 || waveState !== 'fight' || !inBox(ld, e.x, e.y, e.r + 14) || (ld.ox ? (e.x - ld.x) * ld.ox : (e.y - ld.y) * ld.oy) < 0) continue;
      ld.raise += dt;
      if (ld.raise >= LADDER_TIME) { ld.open = true; ld.raise = 0; ld.hits = {}; ld.hp = ld.maxhp; addText(ld.x, ld.y - 20, 'DRABINA!', '#ffb0b0', 16); SND.wood(); }
    }
    var rr = e.r + 24; // przy fladze ją zrywa
    if (dist2(e.x, e.y, C.flag.x, C.flag.y) > rr * rr) { e.flagCd = 0.6; continue; }
    e.flagCd = (e.flagCd === undefined ? 0.6 : e.flagCd) - dt;
    if (e.flagCd > 0) continue;
    e.flagCd = 1.0;
    var fd = e.mass >= 3 ? 2 : 1;
    C.flag.hp = Math.max(0, C.flag.hp - fd); C.flag.hurtT = 0.4;
    addText(C.flag.x, C.flag.y - 80, '-' + fd, '#ff5050', 18); SND.hurt(); fxShake(4);
  }
  if (C.flag.hp <= 0 && state === 'play') { castleLost = true; for (i = 0; i < players.length; i++) { players[i].down = true; players[i].hp = 0; } } // zamek zdobyty: koniec gry
}
// --- żołnierze na dziedzińcu: st = 'idle' (czekają), 'follow' (idą za bohaterem owner), 'post' (pilnują miejsca hx, hy)
var TRAIL = {}; // slot -> ostatnie kroki bohatera; tą drogą idą za nim żołnierze, także po schodach
function makeGuards() {
  var G = CASTLE.groups, i, k, n, a;
  TRAIL = {};
  for (i = 0; i < G.length; i++) {
    n = players.length > 2 ? 2 : 1 + i % 2;
    for (k = 0; k < n; k++) {
      a = makeLegionary(G[i][0] + k * 34, G[i][1] + k * 6, { slot: -1 }, k);
      a.st = 'idle'; a.grp = i; a.arch = (i + k) % 2 === 1; a.face = Math.PI / 2; allies.push(a);
    }
  }
}
function foeNear(x, y, r) { for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead && dist2(x, y, enemies[i].x, enemies[i].y) < r * r) return true; return false; }
function guardOrder(p) { // co teraz zrobi kwadrat: 'take' = zabierz, 'leave' = zostaw, '' = zwykły kwadrat
  if (!castle || p.down || waveState === 'travel' || foeNear(p.x, p.y, 110)) return '';
  var i, a, mine = false;
  for (i = 0; i < allies.length; i++) {
    a = allies[i];
    if (a.down) continue;
    if (a.st !== 'follow' && dist2(a.x, a.y, p.x, p.y) < 62 * 62) return 'take';
    if (a.st === 'follow' && a.owner === p.slot) mine = true;
  }
  return mine ? 'leave' : '';
}
function giveOrder(p) {
  var o = guardOrder(p), i, a, k, near = null, bd = 1e12, spots = [];
  if (!o) return false;
  if (o === 'take') {
    for (i = 0; i < allies.length; i++) { a = allies[i]; if (!a.down && a.st !== 'follow' && dist2(a.x, a.y, p.x, p.y) < bd) { bd = dist2(a.x, a.y, p.x, p.y); near = a; } }
    for (i = 0; i < allies.length; i++) { a = allies[i]; if (!a.down && a.st !== 'follow' && a.grp === near.grp && dist2(a.x, a.y, near.x, near.y) < 130 * 130) { a.st = 'follow'; a.owner = p.slot; } }
    addText(near.x, near.y - 40, 'IDZIEMY Z TOBĄ!', p.col.light, 15); SND.join();
    return true;
  }
  for (k = 0; k < 24; k++) { // wolne miejsca dookoła bohatera, na murze tylko wzdłuż muru
    var q = k * Math.PI / 6 + (k > 11 ? 0.26 : 0), x = p.x + Math.cos(q) * (k < 12 ? 32 : 62), y = p.y + Math.sin(q) * (k < 12 ? 32 : 62);
    if (!blockedAt(x, y, 11) && seeInTown(p.x, p.y, x, y, true) && spots.every(function (s) { return dist2(s[0], s[1], x, y) > 30 * 30; })) spots.push([x, y]);
  }
  for (i = 0, k = 0; i < allies.length; i++) {
    a = allies[i];
    if (a.st !== 'follow' || a.owner !== p.slot || a.down) continue;
    var s = spots.length ? spots[k++ % spots.length] : [p.x, p.y];
    a.st = 'post'; a.owner = -1; a.hx = s[0]; a.hy = s[1];
  }
  addText(p.x, p.y - p.hero.top - 14, 'PILNUJCIE TU!', p.col.light, 15); SND.select();
  return true;
}
function updateGuards(dt) {
  var i, j, a, e, p;
  for (i = 0; i < players.length; i++) { // ślad bohatera
    p = players[i]; var T = TRAIL[p.slot] = TRAIL[p.slot] || [], L = T[T.length - 1];
    if (!L || dist2(L[0], L[1], p.x, p.y) > 22 * 22) { T.push([p.x, p.y]); if (T.length > 70) T.shift(); }
  }
  for (i = 0; i < allies.length; i++) {
    a = allies[i];
    a.t += dt; a.inv = Math.max(0, a.inv - dt); a.hurtT = Math.max(0, a.hurtT - dt); a.atkT = Math.max(0, a.atkT - dt); a.cd -= dt;
    if (a.down) { // rannego może podnieść każdy bohater
      var helper = null;
      for (j = 0; j < players.length; j++) if (!players[j].down && dist2(a.x, a.y, players[j].x, players[j].y) < 52 * 52) helper = players[j];
      a.revive = helper ? a.revive + dt : Math.max(0, a.revive - dt);
      if (a.revive >= REVIVE_TIME) { a.down = false; a.hp = 5; a.inv = 1.5; a.revive = 0; helper.score += 30; addText(a.x, a.y - 34, 'DO BOJU!', '#7dffb0', 16); burst(a.x, a.y, 14, '#ffb36b', 160); SND.revive(); }
      continue;
    }
    var own = a.st === 'follow' ? playerBySlot(a.owner) : null;
    if (a.st === 'follow' && !own) { a.st = 'post'; a.owner = -1; a.hx = a.x; a.hy = a.y; } // jego bohater wyszedł z gry
    var best = null, bd = a.arch ? 330 * 330 : 150 * 150;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.dead || e.air || e.spawnT > 0) continue;
      var d2 = dist2(a.x, a.y, e.x, e.y);
      if (d2 >= bd || (!a.arch && a.st !== 'follow' && dist2(a.hx, a.hy, e.x, e.y) > 170 * 170)) continue;
      if (!seeInTown(a.x, a.y, e.x, e.y, !a.arch)) continue;
      bd = d2; best = e;
    }
    var gx = a.hx, gy = a.hy, mvx = 0, mvy = 0, dx, dy, d, far = own && dist2(a.x, a.y, own.x, own.y) > 200 * 200;
    if (own) {
      var S = SQUAD[a.id % 3];
      if (seeInTown(a.x, a.y, own.x, own.y, true)) { gx = own.x + S.x; gy = own.y + S.y; if (blockedAt(gx, gy, 10)) { gx = own.x; gy = own.y; } }
      else { var R = TRAIL[own.slot]; for (j = R.length - 1; j >= 0; j--) if (seeInTown(a.x, a.y, R[j][0], R[j][1], true)) break; if (j >= 0) { gx = R[j][0]; gy = R[j][1]; } else { var ts = townStep(a); if (ts) { gx = a.x + ts[0] * 60; gy = a.y + ts[1] * 60; } } }
    }
    if (best && !far) {
      dx = best.x - a.x; dy = best.y - a.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 9);
      if (a.arch) {
        if (a.cd <= 0) { a.cd = rand(1.1, 1.5); a.atkT = 0.22; heroShots.push({ x: a.x + dx / d * 18, y: a.y - 6 + dy / d * 18, vx: dx / d * 520, vy: dy / d * 520, r: 5, kind: 'bolt', dmg: 1, kb: 120, pierce: 1, splash: 0, life: 0.8, p: null, hit: [], rot: 0 }); SND.bow(); }
      } else {
        if (d > a.r + best.r + 10) { mvx = dx / d * 110; mvy = dy / d * 110; }
        if (a.cd <= 0 && d < a.r + best.r + 28) { a.atkT = 0.22; a.cd = rand(0.5, 0.8); damageEnemy(best, 1, a.x, a.y, 130, null); }
      }
    } else if (!own) for (j = 0; j < castle.ladders.length; j++) { // na posterunku przy drabinie: zrzuca ją
      var ld = castle.ladders[j];
      if (!ld.open || a.cd > 0 || !inBox(ld, a.x, a.y, 54)) continue;
      a.cd = 0.9; a.atkT = 0.22; a.face = Math.atan2(ld.y - a.y, ld.x - a.x); ld.hp--; burst(ld.x, ld.y, 5, '#a3703c', 110); SND.wood();
      if (ld.hp <= 0) knockLadder(ld, null);
    }
    if (!mvx && !mvy && (!best || own)) {
      dx = gx - a.x; dy = gy - a.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > (own ? 16 : 6) && !(best && d < 120)) { var sp = own ? Math.min(230, 90 + d * 2) : 120; mvx = dx / d * sp; mvy = dy / d * sp; if (!best) a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 7); }
      else if (!best && a.st === 'idle') a.face += angDiff(Math.PI / 2, a.face) * Math.min(1, dt * 3);
    }
    for (j = 0; j < allies.length; j++) { var o = allies[j]; if (o === a || o.down) continue; dx = a.x - o.x; dy = a.y - o.y; d = dx * dx + dy * dy; if (d < 780 && d > 0.01) { d = Math.sqrt(d); mvx += dx / d * 50; mvy += dy / d * 50; } }
    if (Math.abs(mvx) + Math.abs(mvy) > 20) a.walk += dt * 10;
    a.x += (mvx + a.kx) * dt; a.y += (mvy + a.ky) * dt;
    a.kx -= a.kx * Math.min(1, dt * 8); a.ky -= a.ky * Math.min(1, dt * 8);
    clampToArena(a); pushOut(a);
  }
}

// --- obrona króla (Hienowy Las, Złota Dolina): król bez broni ucieka przed potworami
var king = null, kingLost = false, KING_HP = 10;
function makeKing() {
  var n = 0, sx = 0, sy = 0, i;
  for (i = 0; i < players.length; i++) { sx += players[i].x; sy += players[i].y; n++; }
  return { king: true, x: clamp(n ? sx / n : W / 2, ARENA.x0 + 40, ARENA.x1 - 40), y: clamp(n ? sy / n + 40 : H / 2, ARENA.y0 + 40, ARENA.y1 - 40), r: 13, hp: KING_HP, maxhp: KING_HP, inv: 1, dashT: 0, spT: 0, down: false,
    kx: 0, ky: 0, face: Math.PI / 2, walk: 0, hurtT: 0, panic: 0, cryT: 0, ammo: 99, score: 0, kills: 0, revive: 0,
    col: { main: '#c0392b', light: '#ffd34d' }, hero: { shield: false, top: 30 } };
}
var NEST_HP = 40;
function makeNest() { // zamek Skalne Gniazdo: stoi w miejscu; reszta jak u króla (wrogowie na nie polują, a gdy padnie, koniec gry)
  var k = makeKing(); k.nest = true; k.x = (ARENA.x0 + ARENA.x1) / 2; k.y = (ARENA.y0 + ARENA.y1) / 2 + 20; k.r = 46; k.hp = k.maxhp = NEST_HP; return k;
}
function hurtKing(k, dmg, fx, fy) {
  if (k.down || k.inv > 0) return;
  k.hp -= 1; // król traci najwyżej jedno serce na raz
  k.inv = 1.3; k.hurtT = 0.5;
  var a = Math.atan2(k.y - fy, k.x - fx);
  k.kx = Math.cos(a) * 240; k.ky = Math.sin(a) * 240;
  burst(k.x, k.y, 10, '#f7c948', 160);
  if (k.nest) { k.kx = k.ky = 0; k.inv = 1; }
  addText(k.x, k.y - 44, k.nest ? 'MUR PĘKA!' : 'AUĆ!', '#ffd34d', 16);
  fxShake(5);
  SND.hurt();
  if (k.hp <= 0) {
    k.hp = 0; k.down = true; kingLost = true;
    addText(k.x, k.y - 44, k.nest ? 'ZAMEK ZDOBYTY!' : 'KRÓL POKONANY!', '#ff6b6b', 22);
    for (var i = 0; i < players.length; i++) { players[i].down = true; players[i].hp = 0; }
  }
}
function updateKing(dt) {
  var k = king, i;
  k.inv = Math.max(0, k.inv - dt); k.hurtT = Math.max(0, k.hurtT - dt);
  if (k.down) return;
  if (k.nest) { // przez mury zamku nikt nie przejdzie
    for (i = 0; i < players.length + allies.length; i++) { var np = i < players.length ? players[i] : allies[i - players.length], nx = np.x - k.x, ny = np.y - k.y, nd = Math.sqrt(nx * nx + ny * ny) || 1; if (nd < k.r + np.r - 4) { np.x = k.x + nx / nd * (k.r + np.r - 4); np.y = k.y + ny / nd * (k.r + np.r - 4); } }
    k.walk += dt; return;
  }
  var vx = 0, vy = 0, danger = 0;
  for (i = 0; i < enemies.length; i++) { // ucieka od potworów (najmocniej od najbliższych)
    var e = enemies[i];
    if (e.dead || e.spawnT > 0) continue;
    var dx = k.x - e.x, dy = k.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, reach = isBossType(e.type) ? 320 : 230;
    if (d > reach) continue;
    var w = (reach - d) / reach * (isBossType(e.type) ? 2 : 1);
    vx += dx / d * w; vy += dy / d * w; danger = Math.max(danger, w);
  }
  for (i = 0; i < projectiles.length; i++) { // i od lecących pocisków
    var pr = projectiles[i], pdx = k.x - pr.x, pdy = k.y - pr.y, pd = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
    if (pd < 90) { vx += -pr.vy / 300 * (pdx * pr.vy - pdy * pr.vx > 0 ? -1 : 1); vy += pr.vx / 300 * (pdx * pr.vy - pdy * pr.vx > 0 ? -1 : 1); }
  }
  var hx = 0, hy = 0, hn = 0; // trzyma się blisko bohaterów
  for (i = 0; i < players.length; i++) if (!players[i].down) { hx += players[i].x; hy += players[i].y; hn++; }
  if (hn) {
    hx /= hn; hy /= hn;
    var hd = Math.sqrt(dist2(k.x, k.y, hx, hy)) || 1;
    if (hd > 70) { var hw = Math.min(1, (hd - 70) / 150) * (danger > 0.5 ? 0.35 : 0.8); vx += (hx - k.x) / hd * hw; vy += (hy - k.y) / hd * hw; }
  }
  var m = 110; // nie wpada w kąt: od ścian odpycha coraz mocniej
  if (k.x < ARENA.x0 + m) vx += Math.pow((ARENA.x0 + m - k.x) / m, 2) * 3;
  if (k.x > ARENA.x1 - m) vx -= Math.pow((k.x - ARENA.x1 + m) / m, 2) * 3;
  if (k.y < ARENA.y0 + m) vy += Math.pow((ARENA.y0 + m - k.y) / m, 2) * 3;
  if (k.y > ARENA.y1 - m) vy -= Math.pow((k.y - ARENA.y1 + m) / m, 2) * 3;
  k.panic += ((danger > 0.35 ? 1 : 0) - k.panic) * Math.min(1, dt * 4);
  var vl = Math.sqrt(vx * vx + vy * vy), mvx = 0, mvy = 0;
  if (vl > 0.15) {
    var sp = (danger > 0.35 ? 112 : 80) * Math.min(1, vl);
    mvx = vx / vl * sp; mvy = vy / vl * sp;
    var ter = terrainAt(k.x, k.y), tsl = TERRAIN_SLOW[ter] || 1; mvx *= tsl; mvy *= tsl;
    k.face = Math.atan2(mvy, mvx); k.walk += dt * 12;
  }
  k.x += (mvx + k.kx) * dt; k.y += (mvy + k.ky) * dt;
  k.kx -= k.kx * Math.min(1, dt * 8); k.ky -= k.ky * Math.min(1, dt * 8);
  clampToArena(k); pushOut(k);
  k.cryT -= dt;
  if (k.panic > 0.6 && k.cryT <= 0) { k.cryT = rand(2.5, 4); addText(k.x, k.y - 50, Math.random() < 0.5 ? 'RATUNKU!' : 'STRAŻ!', '#ffe9a0', 15); }
}
// --- Zagórski Las: wóz zaprzężony w dwa konie. Jedzie, gdy ktoś na nim stoi.
// Wóz zostaje na środku ekranu, a las, wrogowie i wszystko na ziemi przesuwa się w lewo.
var cart = null, cartLost = '';
var ROAD_Y = 300, ROAD_HW = 52, CART_SPEED = 72, CART_SLOW = 24, CART_GOAL = 4300;
// ---------------------------------------------------------------------------
// Wioska: napastnicy łapią mieszkańców i wynoszą ich poza planszę. Uderzony porywacz wypuszcza jeńca.
// ---------------------------------------------------------------------------
var hamlet = null; // { folk: [mieszkańcy], total, lost, max: przy ilu porwanych przegrywamy }
var HAMSTERS = 10, THIEF_SLOW = 0.42;
function hamsterSpot() { // wolne miejsce w środku wioski
  var x = 0, y = 0, V = townMap(land), k = Math.random() < 0.25 ? 1.5 : 1; // czasem ktoś idzie aż na pole
  for (var t = 0; t < 30; t++) { x = V.cx + rand(-420, 420) * k; y = V.cy + rand(-250, 250) * k; if (!blockedAt(x, y, 14)) break; }
  return [x, y];
}
// Małe wioski: k = gatunek w drawFolk (ks: kilka gatunków, bez k: chomiki, drawHamster), who/whom = napisy, foes = kto napada (bez foes: hieny), by = nazwa napastników
var SETTLERS = {
  hamsters: { who: 'CHOMIKI', whom: 'chomików', by: 'Hieny', say: ['Dzień dobry!', 'Mam pełne policzki!', 'Pyszne ziarenka!', 'Młyn miele od świtu!', 'Zboże już złote!', 'Niech Baranek was błogosławi!'] },
  rabbits: { k: 8, who: 'KRÓLIKI', whom: 'królików', by: 'Hieny', say: ['Kic! Witajcie!', 'Marcheweczkę na drogę?', 'Pietruszka zdrowa na oczy!', 'Uwaga na grządki!', 'Kto podgryzł moją marchew?'] },
  mice: { k: 27, ks: [27, 27, 22, 27, 5], who: 'GRYZONIE', whom: 'gryzoni', by: 'Szczurzy Bandyci', foes: RATS_OF, say: ['Pii! Witajcie w Wielkich Mysiarach!', 'Z lnu utkamy wam koszule!', 'Olej lniany, świeżo tłoczony!', 'Słoneczniki patrzą na słońce.', 'Mała mysz, wielkie pole!'] },
  pigs: { k: 21, who: 'ŚWINKI', whom: 'świnek', by: 'Hieny', say: ['Ziemniaki obrodziły!', 'Barszcz z naszych buraków!', 'Chrum! Witajcie!', 'My jesteśmy te dobre świnki!', 'Upiekłam szarlotkę!', 'Błoto dziś pierwsza klasa!', 'Rzeczka szumi, chrum.'] },
  starlings: { k: 14, who: 'SZPAKI', whom: 'szpaków', by: 'Szczurzy Bandyci', foes: RATS_OF, say: ['Fiu, fiu, fiu!', 'Dżem czereśniowy, jeszcze ciepły!', 'Sok prosto z tłoczni!', 'Feniks czuwa nad naszym sadem.', 'Posłuchajcie, jak śpiewam!', 'Kto zjadł moje czereśnie?', 'Witajcie w Szpakowie!', 'Próba chóru o ósmej!'] },
  goodrats: { k: 22, who: 'DOBRE SZCZURY', whom: 'szczurów', by: 'Świnie i knury', foes: { grey: 'pig', blue: 'spearpig', yellow: 'boar', red: 'tusker' }, say: ['Ser dla gości!', 'Nie każdy szczur to bandyta!', 'Szafa dębowa, na wieki!', 'Krzesło? Zrobimy na jutro.', 'Mierz dwa razy, tnij raz.', 'Witajcie w Leśnowie!', 'Cicho tu i spokojnie.'] },
  hyenas: { k: 33, who: 'DOBRE HIENY', whom: 'hien', by: 'Pustynna banda', foes: DESERT_OF, say: ['Hi, hi! Dzień dobry!', 'Nie każda hiena to rozbójnik!', 'Śmiejemy się, bo lubimy gości!', 'Jabłka już dojrzały! Hi, hi!', 'Kuzyni z lasu? Nie gadamy z nimi.', 'Dynia w tym roku jak beczka!'] },
  cats: { k: 24, who: 'KOTY', whom: 'kotów', by: 'Hieny', say: ['Miau! Zapraszamy!', 'Mrrr, jak tu ciepło.', 'Burza? Prześpimy ją.', 'Witajcie w Mruczkach!', 'Nie głaskać pod włos!'] },
  gophers: { k: 29, who: 'GOFERY', whom: 'goferów', by: 'Koboldy i głazaki', foes: { grey: 'kobold', blue: 'kobold', yellow: 'kobold', red: 'golem' }, say: ['Fiiiu! Witajcie w Grabnie!', 'Łyżeczkę miodu lipowego?', 'Pszczoły dziś w dobrym humorze.', 'Deski pachną żywicą!', 'Ścinamy jedno, sadzimy dwa.', 'Zawijamy w sreberka!'] },
  sheep: { k: 0, who: 'OWCE', whom: 'owiec', by: 'Szczurzy Bandyci', foes: RATS_OF, say: ['Beee! Witajcie!', 'Jagodzianki prosto z pieca!', 'Sweterek na drogę?', 'Jagódki już dojrzały!', 'Nie depczcie krzaczków!', 'Wełna w tym roku pierwsza klasa.'] },
  lizards: { k: 2, who: 'JASZCZURKI', whom: 'jaszczurek', by: 'Pustynna banda', foes: DESERT_OF, say: ['Witajcie w Selinunte!', 'Te kolumny stoją tu od zawsze.', 'Słońce, morze i ciepły kamień!', 'Pomarańcze prosto z drzewa!', 'Statek do Białej Przystani zaraz odpływa.'] },
  koalas: { k: 32, who: 'KOALE', whom: 'koali', by: 'Mewy', foes: GULL_OF, say: ['Arrr! Witajcie w Can Picafort!', 'Bon dia, szczury lądowe!', 'Najpierw drzemka, potem abordaż.', 'Skarb? Jaki skarb? Ziew…', 'Mewy znowu ukradły mi kapelusz!', 'Stąd popłyniecie do każdego portu.', 'Kto ruszał mój eukaliptus?'] },
  badgers: { k: 25, who: 'BORSUKI', whom: 'borsuków', by: 'Koboldy i głazaki', foes: { grey: 'kobold', blue: 'kobold', yellow: 'kobold', red: 'golem' }, say: ['Witajcie w uzdrowisku!', 'Woda ciepła, prosto ze źródła!', 'Po kąpieli proszę odpocząć.', 'Szklankę wody zdrojowej?', 'Cisza nocna od ósmej!'] }
};
// ---------------------------------------------------------------------------
// Sołtysi: w każdej wiosce jeden. Prosi o pokonanie bossa z okolicy na poziomie trudnym (albo wyższym), a nagrodą jest broń albo zbroja,
// która czeka w Warsztacie Bobra Benjamina w Jeleniowie. Zapis w done: 'sol_' + klucz wioski: 0 = zadanie przyjęte, 1 = nagroda zdobyta.
// ---------------------------------------------------------------------------
var CHIEF_DIFF = 3, CHIEFS = [ // at: wioska, boss: lokacja z bossem, k i v: nagroda (przedmiot w warsztacie), ask: o co prosi
  { at: 'jagodkowo', boss: 'pajeczyna', k: 'wpn', v: 25, ask: 'Pampa oplotła siecią nasze jagodowe krzaki!' },
  { at: 'borsukowo', boss: 'uldahar', k: 'wpn', v: 26, ask: 'Kroki Magicznego Golema mącą nam wodę w źródłach!' },
  { at: 'wioska', boss: 'roj', k: 'wpn', v: 27, ask: 'Osy Królowej żądlą nas przy marchewkach!' },
  { at: 'swiniary', boss: 'ruinyzamku', k: 'wpn', v: 28, ask: 'Guziec Dwa Kły psuje dobre imię wszystkich świnek!' },
  { at: 'mysiary', boss: 'kolce', k: 'wpn', v: 29, ask: 'Mroźny oddech Lodowego Smoka zmroził nam len!' },
  { at: 'szpakowo', boss: 'czerwonyzamek', k: 'wpn', v: 30, ask: 'Sęp Czarnoksiężnik straszy nas z Czerwonego Zamku!' },
  { at: 'chomiczowka', boss: 'cmentarzysko', k: 'wpn', v: 31, ask: 'Lisz budzi umarłych, a oni depczą nam zboże!' },
  { at: 'lesnowo', boss: 'grzybowylas', k: 'wpn', v: 32, ask: 'Wiedźma Kaczka zamieniła naszego drwala w żabkę!' },
  { at: 'grabno', boss: 'wybrzeze', k: 'wpn', v: 33, ask: 'Arcymewa porywa wiatrem nasze ule!' },
  { at: 'canpicafort', boss: 'glebina', k: 'wpn', v: 34, ask: 'Kraken topi łodzie płynące na Majorkę!' },
  { at: 'selinunte', boss: 'jaskinia', k: 'fit', v: 33, ask: 'Pradawny Wąż obudził się i trzęsie naszymi kolumnami!' },
  { at: 'mruczki', boss: 'krypta', k: 'fit', v: 34, ask: 'Kościany Smok klekocze całą noc i nie daje nam drzemać!' },
  { at: 'zlotkowo', boss: 'poscig', k: 'fit', v: 35, ask: 'Wiwerna krąży nad sadem i zrzuca nam jabłka!' },
  { at: 'piramida', boss: 'piramida', free: true, k: 'wpn', v: 35, ask: '' }, // free: bez sołtysa, nagroda od razu za wygraną na dowolnym poziomie
  { at: 'mastaba', boss: 'mastaba', free: true, k: 'fit', v: 36, ask: '' }
];
function chiefOf(key) { for (var i = 0; i < CHIEFS.length; i++) if (CHIEFS[i].at === key) return CHIEFS[i]; return null; }
function chiefFor(it) { for (var i = 0; i < CHIEFS.length; i++) if (CHIEFS[i].k === it.k && CHIEFS[i].v === it.v) return CHIEFS[i]; return null; } // kto daje ten przedmiot
function stageNo(key) { for (var i = 1; i < STAGES.length; i++) if (STAGES[i].key === key) return i; return 0; }
function chiefBoss(C) { return BOSS_NAMES[STAGES[lastOf(stageNo(C.boss))].boss]; }
function rewardName(C) { return (C.k === 'fit' ? FIT_NAMES : WEAPON_NAMES)[C.v]; }
function rewardWon(C) { return done['sol_' + C.at] === 1; }
function chiefHint(n) { // przy lokacji z bossem: czyje zadanie tu czeka (n: miejsce na mapie)
  for (var i = 0; i < CHIEFS.length; i++) if (CHIEFS[i].boss === STAGES[atOf(n)].key && (done['sol_' + CHIEFS[i].at] === 0 || CHIEFS[i].free && !rewardWon(CHIEFS[i]))) return CHIEFS[i];
  return null;
}
function chiefPrize() { // po wygranej z bossem: przyjęte zadanie sołtysa zostaje wykonane
  var C = chiefHint(wave); if (!C || lastOf(wave) !== wave || diff < CHIEF_DIFF && !C.free) return '';
  done['sol_' + C.at] = 1; return 'NAGRODA: ' + rewardName(C) + '! Czeka u Bobra Benjamina w Jeleniowie';
}
function nearChief(p) { var c = townMap(land).chief; return !p.down && dist2(p.x, p.y, c.x, c.y) < 70 * 70; }
function talkChiefs(dt) { // odwiedziny we wiosce: przy sołtysie X to rozmowa, a nie cios
  var C = chiefOf(STAGES[landNo].key), c = townMap(land).chief, i, p, v, B;
  if (!C) return;
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (!nearChief(p)) { p.askT = 0; continue; }
    p.askT = Math.max(0, (p.askT || 0) - dt);
    if (pressed(sources[p.src], 'atk') && mayorGoal()) { p.face = Math.atan2(c.y - p.y, c.x - p.x); p.askT = 0; mayorTalk(); return; } // w opowieści sołtys najpierw mówi o zadaniu od króla
    if (pressed(sources[p.src], 'atk')) {
      p.askT = 9; p.face = Math.atan2(c.y - p.y, c.x - p.x); v = done['sol_' + C.at]; B = done[STAGES[lastOf(stageNo(C.boss))].key];
      if (v !== 1) { // kto już wcześniej wygrał na trudnym, dostaje nagrodę od razu
        done['sol_' + C.at] = B !== undefined && B >= CHIEF_DIFF ? 1 : 0; saveProgress();
        if (done['sol_' + C.at] === 1) { burst(p.x, p.y - 8, 24, '#ffe066', 190, 5); SND.clear(); } else SND.select();
      } else SND.select();
    }
    p.atkCd = Math.max(p.atkCd, 0.15);
  }
}
// Najazdy: co jakiś czas na małą wioskę ktoś napada. Trwa to kilka minut i widać to na mapie (pinezka). raids: [{ n: numer wioski, t: ile jeszcze trwa, max, lv: poziom trudności, kind: '' = najazd, 'fire' = pożar }]
// Każda wioska zaczyna od bardzo łatwego najazdu. Obroniona, następnym razem dostaje trudniejszy (zapis w done pod 'raid_' + klucz wioski, a pożary pod 'fire_')
var raids = [], raidT = 12, RAID_TIME = 260, RAID_MAX = 2;
function raidOn(n) { for (var i = 0; i < raids.length; i++) if (raids[i].n === n) return raids[i]; return null; }
function raidNews() { for (var i = 0; i < raids.length; i++) if (raids[i].max - raids[i].t < 7) return raids[i]; return null; } // świeży najazd: napis na mapie
function raided(n) { return !!raidOn(n) || !!STAGES[n].first && done[STAGES[n].key] === undefined; } // first: porywacze są tam od początku, dopóki drużyna nie uratuje wioski
function raidLevel(n, kind) { return done[(kind === 'fire' ? 'fire_' : 'raid_') + STAGES[n].key] || 0; }
function startRaid(n, kind) { if (!raidOn(n)) raids.push({ n: n, t: RAID_TIME, max: RAID_TIME, lv: Math.max(0, Math.min(raidLevel(n, kind), gateLevel(n))), kind: kind || '' }); }
function winRaid(R) { // najazd odparty: następny w tym miejscu będzie o poziom trudniejszy
  raids.splice(raids.indexOf(R), 1);
  done[(R.kind === 'fire' ? 'fire_' : 'raid_') + STAGES[R.n].key] = Math.max(raidLevel(R.n, R.kind), Math.min(DIFF.length - 1, R.lv + 1));
}
function raidBy(n) { return n === EYRIE_NO ? 'Hieny i knury' : n === CEZAREA_NO || n === TOWN_NO ? 'Bandyci' : SETTLERS[STAGES[n].L.settle].by; } // kto napada
function updateRaids(dt) {
  var i, busy = waveState !== 'travel' ? atOf(wave) : 0, free = [];
  for (i = raids.length - 1; i >= 0; i--) if (raids[i].n !== busy) { raids[i].t -= dt; if (raids[i].t <= 0) raids.splice(i, 1); } // broniona wioska poczeka
  raidT -= dt;
  if (raidT > 0 || waveState !== 'travel' || travelGo) return; // nowy najazd ogłasza się na mapie
  raidT = rand(70, 130);
  if (raids.length >= RAID_MAX || story && story.ch < 2) return; // na początku opowieści nikt nie przeszkadza
  for (i = 1; i < STAGES.length; i++) if ((STAGES[i].L.settle || i === CEZAREA_NO && done.port !== undefined || i === TOWN_NO && done.jeleniowo !== undefined || i === EYRIE_NO && !townMissing(i).length) && storyOpen(i) && i !== goalNo() && !raided(i) && gateLevel(i === CEZAREA_NO ? PORT_NO : i === EYRIE_NO ? SIEGE_NO : i) >= 0) free.push(i); // na port w Cezarei też, gdy już raz go obroniono
  if (!free.length) return;
  i = pick(free); startRaid(i, STAGES[i].L.settle && Math.random() < 0.4 ? 'fire' : ''); SND.screech();
}
function visiting() { return !!hamlet && hamlet.calm; } // wioska bez najazdu: same rozmowy
function makeHamlet() {
  var v = { folk: [], total: HAMSTERS, lost: 0, max: HAMSTERS / 2, calm: !raided(landNo), outT: 0 };
  for (var i = 0; i < HAMSTERS; i++) {
    var s = hamsterSpot();
    v.folk.push({ id: i + 1, x: s[0], y: s[1], r: i % 4 === 3 ? 7 : 9, kid: i % 4 === 3, v: i, face: 1, walk: 0, tx: s[0], ty: s[1], wait: rand(0, 2), by: 0, byHp: 0, safeT: 0, say: '', sayT: 0 });
  }
  return v;
}
function isThief(e) { var a = aiOf(e); return a === 'grey' || a === 'blue'; }
function hamsterBy(id) { for (var i = 0; i < hamlet.folk.length; i++) if (hamlet.folk[i].id === id) return hamlet.folk[i]; return null; }
function exitFor(e) { // najbliższy brzeg planszy
  var d = [e.x - ARENA.x0, ARENA.x1 - e.x, e.y - ARENA.y0, ARENA.y1 - e.y], b = 0, SH = land.hamlet && townMap(land).shore; if (SH) d[SH.side === 'east' ? 1 : 3] = 1e9; // przez morze nikt nie ucieka
  for (var i = 1; i < 4; i++) if (d[i] < d[b]) b = i;
  return [[-1, 0], [1, 0], [0, -1], [0, 1]][b];
}
function cutsBox(x0, y0, x1, y1, b, m) { // czy odcinek przechodzi przez chatkę (powiększoną o m)
  var t0 = 0, t1 = 1, D = [[x0, x1 - x0, b.x, b.w / 2 + m], [y0, y1 - y0, b.y, b.h / 2 + m]];
  for (var i = 0; i < 2; i++) {
    var q = D[i], lo = q[2] - q[3] - q[0], hi = q[2] + q[3] - q[0];
    if (Math.abs(q[1]) < 0.001) { if (lo >= 0 || hi <= 0) return false; continue; }
    var a = lo / q[1], c = hi / q[1];
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 < t1;
}
function aroundCottages(e, tx, ty) { // kierunek do celu, a gdy zasłania go chatka: do jej rogu
  var gx = tx, gy = ty;
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i], best = 1e9;
    if (!b.hut) continue;
    var room = Math.max(Math.abs(tx - b.x) - b.w / 2, Math.abs(ty - b.y) - b.h / 2); // cel stoi tuż przy ścianie: mniejszy margines
    if (!cutsBox(e.x, e.y, tx, ty, b, Math.min(e.r, room - 1))) continue;
    for (var k = 0; k < 4; k++) {
      var cx = b.x + (k % 2 ? 1 : -1) * (b.w / 2 + e.r + 7), cy = clamp(b.y + (k < 2 ? -1 : 1) * (b.h / 2 + e.r + 7), ARENA.y0 + e.r, ARENA.y1 - e.r);
      if (dist2(e.x, e.y, cx, cy) < 64 || cutsBox(e.x, e.y, cx, cy, b, e.r - 1)) continue; // już tu stoi albo nie ma przejścia
      var c = Math.sqrt(dist2(e.x, e.y, cx, cy)) + Math.sqrt(dist2(cx, cy, tx, ty)) + (cutsBox(cx, cy, tx, ty, b, 1) ? 120 : 0);
      if (c < best) { best = c; gx = cx; gy = cy; }
    }
    if (best < 1e9) break;
  }
  var dx = gx - e.x, dy = gy - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  return [dx / d, dy / d];
}
function hutBetween(e, tgt) { // czy między wrogiem a bohaterem stoi dom
  for (var i = 0; i < obstacles.length; i++) if (obstacles[i].hut && cutsBox(e.x, e.y, tgt.x, tgt.y, obstacles[i], 4)) return true;
  return false;
}
function thiefStep(e, tgt) { // kierunek marszu porywacza albo null (wtedy walczy jak zwykle)
  var go;
  if (e.carry) { go = aroundCottages(e, e.ex ? (e.ex < 0 ? ARENA.x0 : ARENA.x1) : e.x, e.ey ? (e.ey < 0 ? ARENA.y0 : ARENA.y1) : e.y); return [go[0] * THIEF_SLOW, go[1] * THIEF_SLOW]; }
  if (!isThief(e) || e.mode !== 'walk') return null;
  if (aiOf(e) === 'blue' && dist2(e.x, e.y, tgt.x, tgt.y) < 85 * 85) return null;
  var h = e.prey ? hamsterBy(e.prey) : null;
  if (!h || h.by || h.safeT > 0) {
    var free = hamlet.folk.filter(function (q) { return !q.by && q.safeT <= 0; });
    if (!free.length) { e.prey = 0; return null; }
    h = free[Math.floor(Math.random() * free.length)]; e.prey = h.id;
  }
  go = aroundCottages(e, h.x, h.y);
  return [go[0] * 0.8, go[1] * 0.8];
}
function freeHamster(h, e) {
  var who = nearestPlayer(h.x, h.y);
  h.by = 0; h.safeT = 2.5; h.say = 'Dziękuję!'; h.sayT = 1.6; h.wait = 0;
  if (e) { e.carry = 0; e.prey = 0; e.grabT = e.t + 1.5; // przez chwilę nikogo nie złapie
    h.x = e.x; h.y = e.y + 4; }
  clampToArena(h); pushOut(h);
  if (who) { who.score += 20; addText(h.x, h.y - 40, '+20', '#7dffb0', 15); }
  SND.rescue();
}
function updateHamlet(dt) {
  var v = hamlet, i, j, h, e, dx, dy, d;
  if (v.calm && waveState === 'fight') { // odwiedziny: na mapę wychodzi się każdą drogą
    for (i = 0, h = null; i < players.length; i++) if (!players[i].cpu) h = h || exitAt(players[i]);
    v.outT = h ? v.outT + dt : 0;
    if (v.outT > 0.35) { leaveByRoad(h); return; }
  }
  for (i = v.folk.length - 1; i >= 0; i--) {
    h = v.folk[i];
    h.safeT = Math.max(0, h.safeT - dt); h.sayT = Math.max(0, h.sayT - dt);
    if (h.sayT <= 0) h.say = '';
    if (h.by) {
      e = null;
      for (j = 0; j < enemies.length; j++) if (enemies[j].id === h.by) e = enemies[j];
      if (!e || e.dead || e.hp < h.byHp) { freeHamster(h, e); continue; }
      h.x = e.x; h.y = e.y + 1; h.walk += dt * 14;
      if (e.x <= ARENA.x0 + e.r + 3 || e.x >= ARENA.x1 - e.r - 3 || e.y <= ARENA.y0 + e.r + 3 || e.y >= ARENA.y1 - e.r - 3) { // wywleczony poza planszę
        e.dead = true; v.folk.splice(i, 1); v.lost++;
        addText(clamp(e.x, 90, ARENA.x1 - 56), clamp(e.y, 110, ARENA.y1 - 8), 'PORWANY!', '#ff6b6b', 20); SND.down(); fxShake(4);
        if (v.lost >= v.max && state === 'play' && waveState === 'fight') { villageLost = true; allHeroesDown(); }
      }
      continue;
    }
    var scare = null, sd = 80 * 80;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.dead || e.spawnT > 0 || e.carry || !isThief(e)) continue;
      d = dist2(e.x, e.y, h.x, h.y);
      if (waveState === 'fight' && h.safeT <= 0 && e.mode === 'walk' && e.t > (e.grabT || 0) && d < (e.r + h.r + 3) * (e.r + h.r + 3)) { // złapany
        var ex = exitFor(e);
        h.by = e.id; h.byHp = e.hp; h.say = 'RATUNKU!'; h.sayT = 9; e.carry = h.id; e.ex = ex[0]; e.ey = ex[1]; e.blockT = 0;
        SND.pickMouse(); break;
      }
      if (d < sd) { sd = d; scare = e; }
    }
    if (h.by) continue;
    if (scare) { // ucieka przed hieną, ale wolniej od niej
      dx = h.x - scare.x; dy = h.y - scare.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      dx = dx / d + ((ARENA.x0 + ARENA.x1) / 2 - h.x) / 600; dy = dy / d + ((ARENA.y0 + ARENA.y1) / 2 - h.y) / 300; h.wait = 0; h.tx = h.x; h.ty = h.y;
    } else if (h.wait > 0) { h.wait -= dt; if (!h.say && Math.random() < dt * 0.09) { h.say = pick(SETTLERS[land.settle].say); h.sayT = 2.2; } continue; }
    else {
      dx = h.tx - h.x; dy = h.ty - h.y; h.goT = (h.goT || 0) - dt;
      if (dx * dx + dy * dy < 100 || h.goT <= 0) { var sp = hamsterSpot(); h.tx = sp[0]; h.ty = sp[1]; h.goT = 6; h.wait = rand(0.5, 2.5); continue; }
    }
    d = Math.sqrt(dx * dx + dy * dy) || 1;
    var vel = scare ? 48 : 34;
    h.x += dx / d * vel * dt; h.y += dy / d * vel * dt; h.walk += dt * (scare ? 16 : 9); h.face = dx >= 0 ? 1 : -1;
    clampToArena(h); pushOut(h);
  }
}

// ---------------------------------------------------------------------------
// Na Morzu i Głębina: walka na pokładzie statku na środku ekranu.
// Na Morzu podpływają łodzie Morskich Szczurów (szable, muszkiety, armaty), które chcą ściąć maszt.
// W Głębinie macki Krakena biją w pokład, a co jakiś czas wynurza się jego głowa.
// ---------------------------------------------------------------------------
var ship = null; // { deep, mast: { x, y, hp, maxhp, hurtT } | null, boats: [], t: za ile następna łódź / macka, cut, need, upT }
var DECK = { x0: 170, y0: 200, x1: 790, y1: 425 };
var BOAT_SLOTS = [[270, 157, 0, -1], [480, 157, 0, -1], [690, 157, 0, -1], [270, 471, 0, 1], [480, 471, 0, 1], [690, 471, 0, 1], [90, 312, -1, 0]]; // x, y i z której strony (dx, dy)
var ARM_SLOTS = [[245, 186], [385, 186], [575, 186], [715, 186], [245, 442], [385, 442], [575, 442], [715, 442], [152, 312]]; // skąd wychodzą macki
var HEAD_SLOTS = [[310, 158], [480, 158], [650, 158]];
var ARM_LEN = 190, ARM_W = 24, ARM_SEGS = 8, HEAD_TIME = 10, KRAKEN_BITE = 112;
var RATS = { ratcaptain: 1, ratsword: 1, ratgun: 1, ratcannon: 1 };
function onShip(e) { return !!(ship && (RATS[e.type] || e.type === 'tentacle' || e.type === 'kraken')); }
function makeShip() {
  var n = Math.max(1, players.length), hp = 40 + n * 12;
  return { deep: !!land.deep, mast: land.deep ? null : { x: 480, y: 306, hp: hp, maxhp: hp, hurtT: 0 }, boats: [], t: 0.5, cut: 0, need: 3 + n, upT: 0 };
}
function hurtMast(dmg, x, y) {
  var m = ship.mast;
  if (!m || m.hp <= 0 || waveState !== 'fight') return;
  m.hp = Math.max(0, m.hp - dmg); m.hurtT = 0.15;
  burst(x, y, 7, '#a3703c', 130, 4); SND.wood();
  if (m.hp <= 0) { SND.slam(); fxShake(14); addText(m.x, m.y - 90, 'MASZT RUNĄŁ!', '#ff6b6b', 22); if (state === 'play') { villageLost = true; allHeroesDown(); } }
}
function boatById(id) { for (var i = 0; i < ship.boats.length; i++) if (ship.boats[i].id === id) return ship.boats[i]; return null; }
function updateShip(dt) {
  if (ship.mast) ship.mast.hurtT = Math.max(0, ship.mast.hurtT - dt);
  if (waveState !== 'fight' && waveState !== 'clear') return;
  if (ship.deep) return; // macki i głowa: updateKraken
  var i, j, b, e;
  ship.t -= dt;
  if (spawnQueue.length && ship.t <= 0 && ship.boats.length < Math.min(BOAT_SLOTS.length, 2 + players.length)) launchBoat();
  for (i = ship.boats.length - 1; i >= 0; i--) {
    b = ship.boats[i]; b.bob += dt;
    var S = BOAT_SLOTS[b.slot], crew = 0;
    if (b.st === 'in') {
      var dx = S[0] - b.x, dy = S[1] - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1, m = Math.min(d, 95 * dt);
      b.x += dx / d * m; b.y += dy / d * m;
      if (d < 2) { b.st = 'dock'; b.jumpT = 0.6; SND.splash(); }
    } else if (b.st === 'out') {
      b.x += S[2] * 60 * dt; b.y += S[3] * 60 * dt;
      if (b.x < -80 || b.x > W + 80 || b.y < 30 || b.y > H + 60) { ship.boats.splice(i, 1); continue; }
    }
    b.jumpT -= dt;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.boat !== b.id || e.dead) continue;
      crew++;
      e.x = b.x + e.seat; e.y = b.y - 5 + Math.sin(b.bob * 2.2) * 2; e.kx = e.ky = 0;
      if (b.st === 'dock' && (e.type === 'ratsword' || e.type === 'ratcaptain') && b.jumpT <= 0) { // skok na pokład
        b.jumpT = 0.7; e.boat = 0; e.air = true; e.mode = 'jump'; e.modeT = 0.55;
        e.jump = { x0: e.x, y0: e.y, x1: clamp(e.x, DECK.x0 + 26, DECK.x1 - 26), y1: S[3] < 0 ? DECK.y0 + 24 : (S[3] > 0 ? DECK.y1 - 24 : clamp(e.y, DECK.y0 + 30, DECK.y1 - 30)) };
      }
    }
    if (!crew && b.st !== 'out') b.st = 'out'; // pusta łódź odpływa
  }
}
function launchBoat() {
  var used = {}, free = [], i, S, n, e, b;
  for (i = 0; i < ship.boats.length; i++) used[ship.boats[i].slot] = 1;
  for (i = 0; i < BOAT_SLOTS.length; i++) if (!used[i]) free.push(i);
  if (!free.length) return;
  b = { id: nextId++, slot: pick(free), st: 'in', bob: rand(0, 6), jumpT: 1, x: 0, y: 0 };
  S = BOAT_SLOTS[b.slot];
  b.x = S[0] + S[2] * 150; b.y = S[1] + S[3] * 90;
  n = Math.min(spawnQueue.length, 3);
  for (i = 0; i < n; i++) { e = makeEnemy(spawnQueue.shift(), b.x, b.y); e.boat = b.id; e.seat = (i - (n - 1) / 2) * 30; e.cd = rand(1.5, 3); enemies.push(e); }
  ship.boats.push(b);
  ship.t = Math.max(2.2, 5 - lvl() * 0.08) / Math.sqrt(Math.max(1, players.length));
  SND.surf();
}
function updateSailor(e, dt) { // zastępuje zwykły ruch wroga: szczury, macki i Kraken
  e.modeT -= dt;
  if (e.type === 'kraken') updateKraken(e, dt);
  else if (e.type === 'tentacle') updateArm(e, dt);
  else updateRat(e, dt);
}
function updateRat(e, dt) {
  var tgt = nearestPlayer(e.x, e.y), M = ship.mast, dx, dy, d, mx = 0, my = 0;
  if (e.mode === 'jump') {
    var J = e.jump, q = clamp(1 - e.modeT / 0.55, 0, 1);
    e.x = J.x0 + (J.x1 - J.x0) * q; e.y = J.y0 + (J.y1 - J.y0) * q; e.z = Math.sin(q * Math.PI) * 46;
    if (q >= 1) { e.mode = 'walk'; e.air = false; e.z = 0; e.jump = null; e.cd = rand(0.2, 0.7); SND.wood(); }
    return;
  }
  if (e.type !== 'ratsword' && e.type !== 'ratcaptain') { // muszkieter i armata strzelają z łodzi
    if (!tgt || !e.boat) return;
    var aimMast = e.type === 'ratcannon' && e.onMast, ax = aimMast ? M.x : tgt.x, ay = aimMast ? M.y : tgt.y;
    if (e.mode === 'walk') {
      turnTo(e, Math.atan2(ay - e.y, ax - e.x), dt, 6);
      var bt = boatById(e.boat);
      if (bt && bt.st === 'dock') e.cd -= dt;
      if (e.cd <= 0) { e.mode = 'wind'; e.modeT = e.type === 'ratgun' ? 0.85 : 1.0; e.onMast = Math.random() < 0.45; }
    } else if (e.mode === 'wind') {
      if (e.modeT > 0.25) turnTo(e, Math.atan2(ay - e.y, ax - e.x), dt, 5);
      if (e.modeT <= 0) {
        var c = Math.cos(e.face), s = Math.sin(e.face);
        if (e.type === 'ratgun') { shoot(e.x + c * 24, e.y - 4 + s * 24, c, s, 330, 'bullet', 1); SND.shoot(); e.cd = rand(2.4, 3.6); }
        else { hazards.push({ kind: 'boulder', ball: true, x: clamp(ax, DECK.x0 + 10, DECK.x1 - 10), y: clamp(ay, DECK.y0 + 10, DECK.y1 - 10), r: 34, t: 1.2, max: 1.2, done: false, sx: e.x + c * 20, sy: e.y - 16 + s * 10 }); SND.slam(); fxShake(3); e.cd = rand(3.8, 5.4); }
        burst(e.x + c * 28, e.y - 4 + s * 28, 9, '#d8d4c8', 110, 5);
        e.mode = 'throw'; e.modeT = 0.4;
      }
    } else if (e.modeT <= 0) e.mode = 'walk';
    return;
  }
  if (e.boat) return; // jeszcze płynie: miejsce w łodzi ustawia updateShip
  // z szablą: rąbie maszt, chyba że bohater stoi mu na drodze; kapitan woli bohaterów
  var big = e.type === 'ratcaptain', chop = M && M.hp > 0 && (!tgt || !big && (e.id % 4 !== 0 && dist2(e.x, e.y, tgt.x, tgt.y) > 80 * 80)), T = chop ? M : tgt;
  if (T) {
    dx = T.x - e.x; dy = T.y - e.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
    var ta = Math.atan2(dy, dx), near = e.r + (T.r || 14) + 14;
    if (e.mode === 'walk') {
      turnTo(e, ta, dt, 8); e.cd -= dt;
      if (d > near) { mx = dx / d * e.speed; my = dy / d * e.speed; }
      if (e.cd <= 0 && d < near + 14) { e.mode = 'wind'; e.modeT = big ? 0.6 : 0.45; e.chop = !!chop; }
    } else if (e.mode === 'wind') {
      turnTo(e, ta, dt, 4);
      if (e.modeT <= 0) {
        e.mode = 'strike'; e.modeT = 0.18; SND.enemySwing();
        enemyStrike(e, e.r + (big ? 42 : 32), big ? 2.3 : 1.9); if (big) { SND.slam(); fxShake(3); }
        if (e.chop && M && dist2(e.x, e.y, M.x, M.y) < 62 * 62) hurtMast(1, M.x + (e.x - M.x) * 0.3, M.y - 8);
      }
    } else if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.5); }
  }
  if (e.blockT > 0) { e.blockT -= dt; var t0 = mx; mx = -my * e.slideDir; my = t0 * e.slideDir; }
  e.x += (mx + e.kx) * dt; e.y += (my + e.ky) * dt;
  var kd = Math.min(1, dt * 8); e.kx -= e.kx * kd; e.ky -= e.ky * kd;
  clampToArena(e);
  if (pushOut(e) && (mx || my) && d > near + 6 && e.blockT <= 0) { e.blockT = 0.3; e.slideDir = -e.slideDir; }
}
// --- Kraken
function armCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (enemies[i].type === 'tentacle' && !enemies[i].dead) n++; return n; }
function raiseArm() {
  var free = ARM_SLOTS.filter(function (s) { return !enemies.some(function (q) { return q.type === 'tentacle' && !q.dead && q.x === s[0] && q.y === s[1]; }); });
  if (!free.length) return;
  var s = pick(free), e = makeEnemy('tentacle', s[0], s[1]);
  e.fixed = true; e.air = true; e.mode = 'rise'; e.modeT = 0.8; e.spawnT = 0; e.cd = rand(0.8, 2); e.face = Math.atan2(312 - s[1], 480 - s[0]);
  enemies.push(e);
  burst(s[0], s[1], 16, '#d8f2ff', 200, 5); SND.splash();
}
function updateKraken(e, dt) { // pod wodą macha mackami, na górze: atrament i paszcza
  var i, p, n = players.length;
  e.fixed = true; e.kx = e.ky = 0;
  if (e.mode === 'walk') { e.mode = 'under'; e.modeT = 28; e.air = true; ship.t = 0.2; ship.cut = 0; SND.roar(); fxShake(8); }
  if (e.mode === 'under') {
    ship.t -= dt;
    if (ship.t <= 0 && armCount() < Math.min(6, 2 + n) + (diff >= 3 ? 1 : 0)) { raiseArm(); ship.t = rand(0.9, 1.7); }
    if (ship.cut >= ship.need || e.modeT <= 0) { // głowa wypływa, macki się chowają
      var h = pick(HEAD_SLOTS); e.x = h[0]; e.y = h[1]; e.mode = 'emerge'; e.modeT = 1.1; e.face = Math.PI / 2;
      for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'tentacle') { enemies[i].mode = 'sink'; enemies[i].modeT = 0.6; enemies[i].air = true; enemies[i].body = null; }
      SND.roar(); SND.splash(); fxShake(10); burst(e.x, e.y + 10, 30, '#d8f2ff', 280, 6);
      addText(480, 250, 'GŁOWA KRAKENA! ATAKUJCIE!', '#ffe066', 22);
    }
  } else if (e.mode === 'emerge') {
    if (e.modeT <= 0) { e.mode = 'up'; e.air = false; ship.upT = HEAD_TIME; ship.upHp = e.hp; e.cd = 1.2; e.atk = ''; }
  } else if (e.mode === 'sink') {
    if (e.modeT <= 0) { e.mode = 'under'; e.modeT = 28; ship.cut = 0; ship.t = 0.5; }
  } else { // up | wind | strike
    ship.upT -= dt;
    if (e.mode === 'up') {
      e.cd -= dt; p = nearestPlayer(e.x, e.y);
      if (ship.upT <= 0 || ship.upHp - e.hp > e.maxhp * 0.4) { e.mode = 'sink'; e.modeT = 0.8; e.air = true; SND.splash(); burst(e.x, e.y + 16, 26, '#d8f2ff', 260, 6); return; }
      if (p) turnTo(e, Math.atan2(p.y - e.y, p.x - e.x), dt, 3);
      if (e.cd <= 0 && p) { e.atkN++; e.atk = e.atkN % 2 && dist2(p.x, p.y, e.x, e.y) < 150 * 150 ? 'bite' : 'ink'; e.mode = 'wind'; e.modeT = e.atk === 'bite' ? 0.95 : 0.7; SND.magic(); }
    } else if (e.mode === 'wind') {
      if (e.modeT <= 0) {
        e.mode = 'strike'; e.modeT = 0.35; e.cd = rand(1.3, 2.1);
        if (e.atk === 'bite') {
          SND.slam(); fxShake(6);
          for (i = 0; i < players.length; i++) { p = players[i]; if (!p.down && dist2(p.x, p.y, e.x, e.y) < (KRAKEN_BITE + p.r * 0.5) * (KRAKEN_BITE + p.r * 0.5)) hurtPlayer(p, e.dmg, e.x, e.y); }
        } else {
          SND.spell();
          for (i = 0; i < n + 2 + (diff >= 3 ? 1 : 0); i++) { // atrament: po jednym w bohaterów i kilka obok
            p = i < n ? players[i] : null;
            if (p && p.down) continue;
            var t = 1.05 + i * 0.12;
            hazards.push({ kind: 'ink', x: p ? p.x : rand(DECK.x0 + 40, DECK.x1 - 40), y: p ? p.y : rand(DECK.y0 + 30, DECK.y1 - 30), r: 32, t: t, max: t, done: false, sx: e.x, sy: e.y - 20 });
          }
        }
      }
    } else if (e.modeT <= 0) e.mode = 'up';
  }
}
function armPoint(e, k) { return [e.x + Math.cos(e.face) * ARM_LEN * k, e.y + Math.sin(e.face) * ARM_LEN * k]; }
function updateArm(e, dt) {
  var i, p, q;
  e.kx = e.ky = 0;
  if (e.mode === 'rise') { if (e.modeT <= 0) { e.mode = 'walk'; e.air = false; } }
  else if (e.mode === 'sink') { if (e.modeT <= 0) e.dead = true; }
  else if (e.mode === 'walk') { // kołysze się i wybiera, w kogo uderzyć
    p = nearestPlayer(e.x, e.y); e.cd -= dt;
    if (p) turnTo(e, Math.atan2(p.y - e.y, p.x - e.x), dt, 2.5);
    if (e.cd <= 0 && p && dist2(p.x, p.y, e.x, e.y) < (ARM_LEN + 90) * (ARM_LEN + 90)) { e.mode = 'wind'; e.modeT = 0.95; }
  } else if (e.mode === 'wind') { // czerwony pas pokazuje, gdzie spadnie
    if (e.modeT > 0.45) { p = nearestPlayer(e.x, e.y); if (p) turnTo(e, Math.atan2(p.y - e.y, p.x - e.x), dt, 3); }
    if (e.modeT <= 0) {
      e.mode = 'lie'; e.modeT = 2.1; e.body = [];
      for (i = 1; i <= ARM_SEGS; i++) { q = armPoint(e, i / ARM_SEGS); e.body.push({ x: q[0], y: q[1], r: 17 - i }); }
      for (i = 0; i < players.length; i++) {
        p = players[i];
        if (p.down) continue;
        var c = Math.cos(e.face), s = Math.sin(e.face), al = (p.x - e.x) * c + (p.y - e.y) * s, ac = Math.abs(-(p.x - e.x) * s + (p.y - e.y) * c);
        if (al > -10 && al < ARM_LEN + 14 && ac < ARM_W + p.r * 0.5) hurtPlayer(p, e.dmg, p.x - (-(p.x - e.x) * s + (p.y - e.y) * c >= 0 ? -s : s) * 10, p.y - (-(p.x - e.x) * s + (p.y - e.y) * c >= 0 ? c : -c) * 10);
      }
      q = armPoint(e, 0.7); burst(q[0], q[1], 16, '#a3703c', 200, 5); fxShake(6); SND.slam();
    }
  } else if (e.modeT <= 0) { e.mode = 'walk'; e.body = null; e.cd = rand(1.4, 2.6); }
}
function armCut(e) { // odcięta macka boli Krakena, ale go nie dobije
  var i, k;
  if (!ship) return;
  ship.cut++;
  for (i = 0; i < enemies.length; i++) { k = enemies[i]; if (k.type === 'kraken' && !k.dead && k.mode === 'under') { k.hp = Math.max(1, k.hp - Math.max(1, Math.round(k.maxhp * 0.03))); k.flash = 0.12; } }
}

// ---------------------------------------------------------------------------
// Sawanny Burz: tornado przechodzi przez planszę, rani i rozrzuca wszystkich (hieny też)
// ---------------------------------------------------------------------------
var storm = null; // { t: za ile następne, n: numer tornada, tw: samo tornado albo null }
var TORNADO_R = 42, TORNADO_SPEED = 150, TORNADO_WARN = 2, TOSS_TIME = 0.95;
function updateStorm(dt) {
  var s = storm, w = s.tw, i, o, rr;
  if (!w) {
    if (waveState !== 'fight') return;
    s.t -= dt;
    if (s.t > 0) return;
    var d = Math.random() < 0.5 ? 1 : -1;
    s.n++;
    s.tw = { x: d > 0 ? ARENA.x0 + 6 : ARENA.x1 - 6, y0: rand(ARENA.y0 + 120, ARENA.y1 - 110), y: 0, dir: d, ph: rand(0, 6), wait: TORNADO_WARN };
    s.tw.y = tornadoY(s.tw);
    SND.surf(); SND.roar();
    return;
  }
  if (waveState !== 'fight') { s.tw = null; s.t = rand(6, 9); return; } // po walce burza cichnie
  if (w.wait > 0) { w.wait -= dt; return; } // najpierw ostrzeżenie przy brzegu
  w.x += w.dir * TORNADO_SPEED * dt; w.y = tornadoY(w);
  w.hum = (w.hum || 0) - dt; if (w.hum <= 0) { w.hum = 0.8; SND.surf(); }
  if (w.x < ARENA.x0 - 50 || w.x > ARENA.x1 + 50) { s.tw = null; s.t = rand(10, 16); return; }
  for (i = 0; i < players.length; i++) {
    o = players[i]; rr = TORNADO_R + o.r * 0.4;
    if (o.down || o.toss || dodging(o) || o.twN === s.n || dist2(o.x, o.y, w.x, w.y) > rr * rr) continue; // unikiem da się przez nie przeskoczyć
    o.twN = s.n;
    hurtPlayer(o, 1, w.x, w.y);
    if (!o.down) { tossAway(o, w); addText(o.x, o.y - 40, 'AAAA!', '#ffe9a0', 18); }
  }
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i]; rr = TORNADO_R + o.r * 0.4;
    if (o.dead || o.air || o.spawnT > 0 || o.twN === s.n || dist2(o.x, o.y, w.x, w.y) > rr * rr) continue;
    o.twN = s.n; o.air = true; o.mode = 'walk'; o.modeT = 0;
    tossAway(o, w);
  }
}
function tornadoY(w) { return clamp(w.y0 + Math.sin(w.x * 0.011 + w.ph) * 85, ARENA.y0 + 50, ARENA.y1 - 30); }
function tossAway(o, w) { // wyrzuca w losowe wolne miejsce
  var x = o.x, y = o.y;
  for (var t = 0; t < 20; t++) {
    var a = rand(0, Math.PI * 2), d = rand(190, 400);
    x = clamp(w.x + Math.cos(a) * d, ARENA.x0 + 40, ARENA.x1 - 40); y = clamp(w.y + Math.sin(a) * d, ARENA.y0 + 40, ARENA.y1 - 40);
    if (dist2(x, y, o.x, o.y) > 150 * 150 && !blockedAt(x, y, 24)) break;
  }
  o.toss = { x0: o.x, y0: o.y, x1: x, y1: y, k: 0 };
  o.kx = o.ky = 0; SND.dash();
}
function moveToss(o, dt) { // zwraca false, gdy już spadł
  var q = o.toss;
  q.k = Math.min(1, q.k + dt / TOSS_TIME);
  o.x = q.x0 + (q.x1 - q.x0) * q.k; o.y = q.y0 + (q.y1 - q.y0) * q.k;
  if (q.k < 1) return true;
  o.toss = null; o.kx = o.ky = 0;
  clampToArena(o); pushOut(o);
  burst(o.x, o.y + 8, 10, '#d9c38a', 150, 4); SND.wood();
  return false;
}

// ---------------------------------------------------------------------------
// Pościg: plansza przesuwa się sama, bohaterowie i król jadą na koniach, a goni ich Wiwerna.
// W locie nie da się jej trafić; co chwilę ląduje, żeby odpocząć, i wtedy wszyscy jadą wolniej.
// ---------------------------------------------------------------------------
var chase = null; // { dist, speed }
var CHASE_SPEED = 175, CHASE_SLOW = 80, CHASE_SPAN = 1050, CRASH_TIME = 0.7;
var WYV_FLY = 6.5, WYV_REST = 6.5, WYV_LAND = 1.1, WYV_LAND_R = 78, WYV_DIVE = 0.8, WYV_LANE = 40, WYV_BITE = 100, WYV_ARC = 1.5;
function rollItems() { return chase ? chaseItems() : flight ? flight.items.concat(slows) : []; } // co jedzie w lewo razem z tłem
function chaseItems() { return obstacles.concat(slows, pools); }
function updateChase(dt) {
  var c = chase, i, j, p, o, b = null, X0 = ARENA.x0;
  for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'wyvern') b = enemies[i];
  var want = waveState === 'clear' ? 0 : (b && !b.air && b.mode !== 'walk' ? CHASE_SLOW : CHASE_SPEED);
  c.speed += (want - c.speed) * Math.min(1, dt * 1.6);
  if (!want && c.speed < 2) c.speed = 0;
  var dx = c.speed * dt;
  c.dist += dx;
  for (i = 0; i < players.length; i++) {
    p = players[i];
    p.crashT = Math.max(0, (p.crashT || 0) - dt);
    if (p.dashT <= 0) { // w krzaku i w wodzie koń zwalnia, więc zostaje w tyle; po zderzeniu też
      p.x -= dx * (1 - (TERRAIN_SLOW[terrainAt(p.x, p.y)] || 1));
      if (p.crashT > 0) p.x -= dx * 0.9;
      if (p.x < X0 + p.r) p.x = X0 + p.r;
      if (!p.down && p.inv <= 0) for (j = 0; j < obstacles.length; j++) {
        o = obstacles[j];
        var rr = o.r + p.r * 0.7;
        if (o.scroll && dist2(p.x, p.y, o.x, o.y) < rr * rr) { crashInto(p, o); break; }
      }
    }
    if (c.speed > 40 && Math.random() < dt * 7) addParticle({ x: p.x - 22, y: p.y + 13, vx: -30, vy: -25, life: 0.45, max: 0.45, col: '#d9c38a', size: 5 }); // kurz spod kopyt
  }
  if (dx <= 0) return;
  FX.scroll(dx);
  for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
  var items = chaseItems();
  for (i = 0; i < items.length; i++) {
    o = items[i];
    if (!o.scroll) continue;
    o.x -= dx;
    if (o.x > X0 - 95) continue;
    for (var t = 0; t < 12; t++) { // wraca z prawej w nowym miejscu, z odstępem na przejazd
      var nx = o.x + CHASE_SPAN + rand(0, 40), ny = rand(ARENA.y0 + 36, ARENA.y1 - 22), ok = true;
      for (j = 0; j < items.length; j++) if (items[j] !== o && dist2(nx, ny, items[j].x, items[j].y) < 112 * 112) { ok = false; break; }
      if (ok || t === 11) { o.x = nx; o.y = ny; o.v = Math.random(); break; }
    }
  }
}
// ---------------------------------------------------------------------------
// Orla Perć: walka w powietrzu, widok z boku. Bohaterowie wiszą na latawcach, które ciągle opadają; kółko wznosi.
// Góry i drzewa (flight.items) jadą w lewo i wracają z prawej: x to środek, h wysokość od dołu planszy, w pół szerokości podstawy.
// ---------------------------------------------------------------------------
var flight = null; // { dist, speed, hi, items }
var FLY_SPEED = 125, FLY_SPAN = 1190, FLY_GRAV = 330, FLY_FALL = 115, FLY_UP = 230, FLY_TIME_UP = 0.35;
function flySize(o, hi) { // nowa góra albo drzewo
  o.v = Math.random();
  if (o.kind === 'fir') { o.h = rand(62, 118); o.w = o.h * 0.27; } else { o.h = rand(110, hi); o.w = o.h * rand(0.4, 0.56); }
  return o;
}
function makeFlight(L) {
  var F = L.flight, n = F.peaks + F.firs, items = [], i;
  for (i = 0; i < n; i++) items.push(flySize({ kind: Math.floor((i + 1) * F.peaks / n) > Math.floor(i * F.peaks / n) ? 'peak' : 'fir', x: ARENA.x0 + 560 + i * FLY_SPAN / n + rand(-20, 20), scroll: true }, F.hi));
  return { dist: 0, speed: FLY_SPEED * 0.5, hi: F.hi, items: items };
}
function flightHit(x, y, r) { // góra albo drzewo w tym miejscu (albo null)
  for (var i = 0; i < flight.items.length; i++) {
    var o = flight.items[i], top = ARENA.y1 - o.h, k = (y + r * 0.6 - top) / o.h;
    if (k > 0 && Math.abs(x - o.x) < o.w * Math.min(1, k) + r * 0.5) return o;
  }
  return null;
}
function flyCalm() { return waveState !== 'fight' || gladeOut > 0; } // przed walką i po niej latawce same trzymają wysokość
function flyKite(p, inp, my, slow, dt) {
  var low = ARENA.y1 - p.r, mid = (ARENA.y0 + ARENA.y1) / 2 - 30, o, fog = slow < 1;
  p.vz = p.vz || 0; p.flapT = Math.max(0, (p.flapT || 0) - dt); p.crashT = Math.max(0, (p.crashT || 0) - dt);
  if (pressed(inp, 'dash')) { p.vz = -FLY_UP; p.flapT = FLY_TIME_UP; SND.dash(); burst(p.x, p.y + p.r, 5, '#ffffff', 90, 3); }
  if ((flyCalm() || p.auto) && p.flapT <= 0) p.vz += (clamp((mid - p.y) * 1.4, -70, 70) - p.vz) * Math.min(1, dt * 4);
  else p.vz = Math.min(p.vz + FLY_GRAV * dt, FLY_FALL * (my > 0.3 ? 2 : my < -0.3 ? 0.7 : 1)); // gałka w dół: nurkowanie, w górę: wolniejsze opadanie
  p.x += (p.ix + p.kx - (fog ? flight.speed * 0.5 : 0)) * dt; // w chmurze zostaje w tyle
  p.y += (p.vz * (fog ? 0.6 : 1) + p.ky) * dt;
  if (p.y < ARENA.y0 + p.r + 48) p.vz = Math.max(p.vz, 0);
  if (p.y > low) { p.y = low; p.vz = -FLY_UP * 0.8; burst(p.x, p.y + p.r, 8, '#5f9a4a', 130, 4); } // dolina: latawiec odbija się od koron drzew
  if (flyCalm() || !(o = flightHit(p.x, p.y, p.r))) return;
  if (p.crashT <= 0) {
    p.crashT = CRASH_TIME; addText(p.x, p.y - 54, 'BUM!', '#ffd0a0', 18); hurtPlayer(p, 1, o.x, p.y + 20);
    p.kx = p.x < o.x ? -240 : 160; burst(p.x, p.y + p.r, 10, o.kind === 'fir' ? '#4f7f3a' : '#9a9690', 150, 4); SND.wood();
  }
  p.vz = Math.min(p.vz, -FLY_UP * 0.9);
}
function updateFlight(dt) {
  var F = flight, i, o, dx, X0 = ARENA.x0, items = rollItems();
  F.speed += ((waveState === 'clear' ? FLY_SPEED * 0.35 : FLY_SPEED) - F.speed) * Math.min(1, dt * 1.5);
  dx = F.speed * dt; F.dist += dx;
  FX.scroll(dx);
  for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
  for (i = 0; i < items.length; i++) {
    o = items[i]; if (!o.scroll) continue;
    o.x -= dx;
    if (o.x > X0 - 170) continue;
    o.x += FLY_SPAN;
    if (o.kind === 'cloud') { o.y = rand(ARENA.y0 + 60, ARENA.y1 - 120); o.v = Math.random(); } else flySize(o, F.hi);
  }
}
function crashInto(p, o) { // koń wpada na drzewo albo kamień
  addText(p.x, p.y - 54, 'BUM!', '#ffd0a0', 18);
  hurtPlayer(p, 1, o.x, o.y);
  p.kx = -330; p.crashT = CRASH_TIME;
  burst(p.x + 16, p.y, 8, '#9b6b3a', 150); SND.wood(); SND.neigh();
}
function updateChaseKing(dt) { // król jedzie z przodu, omija przeszkody, kule ognia i nurkującą Wiwernę
  var k = king, i, o, vy = 0, items = chaseItems();
  k.inv = Math.max(0, k.inv - dt); k.hurtT = Math.max(0, k.hurtT - dt); k.hopT = Math.max(0, (k.hopT || 0) - dt);
  if (k.down) return;
  function dodge(x, y, reach, wide, w) { // im bliżej, tym mocniej skręca
    var ax = x - k.x, ay = k.y - y;
    if (ax < -40 || ax > reach || Math.abs(ay) > wide) return;
    var side = ay >= 0 ? 1 : -1;
    if (y - ARENA.y0 < wide) side = 1; else if (ARENA.y1 - y < wide) side = -1; // przy brzegu objeżdża od środka
    vy += side * w * (1.2 - Math.max(0, ax) / reach);
  }
  for (i = 0; i < items.length; i++) {
    o = items[i];
    if (!o.scroll) continue;
    dodge(o.x, o.y, 230, (o.ry || o.r) + 34, 1.4);
    if (o.r && o.kind !== 'bush' && k.hopT <= 0 && o.x - k.x < 46 && o.x > k.x && Math.abs(o.y - k.y) < o.r + 14) { k.hopT = 0.45; SND.dash(); } // nie zdążył: przeskakuje
  }
  for (i = 0; i < hazards.length; i++) if (!hazards[i].done) dodge(hazards[i].x + 30, hazards[i].y, 90, 62, 1.3);
  k.panic = 0.2;
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i];
    if (o.type === 'wyvern' && !o.dead && (o.mode === 'wind' || o.mode === 'dive')) { k.panic = 1; if (Math.abs(o.ly - k.y) < 80) vy += (k.y >= o.ly ? 1 : -1) * 0.8; }
  }
  vy += ((ARENA.y0 + ARENA.y1) / 2 - k.y) / 420;
  k.vy = (k.vy || 0) + (clamp(vy, -1, 1) * 150 - (k.vy || 0)) * Math.min(1, dt * 6);
  var gx = ARENA.x1 - 170 + Math.sin(chase.dist * 0.004) * 45;
  k.x += (clamp(gx - k.x, -70, 70) + k.kx) * dt; k.y += (k.vy + k.ky) * dt;
  k.kx -= k.kx * Math.min(1, dt * 8); k.ky -= k.ky * Math.min(1, dt * 8);
  k.face = 0.35;
  clampToArena(k);
  k.cryT -= dt;
  if (k.cryT <= 0 && waveState === 'fight') { k.cryT = rand(4, 7); addText(k.x, k.y - 80, ['RATUNKU!', 'SZYBCIEJ, KONIKU!', 'ONA MNIE GONI!'][Math.floor(Math.random() * 3)], '#ffe9a0', 15); }
}
function wyvernPrey() { // połowa ataków leci w króla, połowa w bohaterów
  var up = [], i;
  for (i = 0; i < players.length; i++) if (!players[i].down && !players[i].king) up.push(players[i]);
  if (king && !king.down && (!up.length || Math.random() < 0.5)) return king;
  return up.length ? up[Math.floor(Math.random() * up.length)] : null;
}
function updateWyvern(e, dt) {
  var i, p, k = king, lead = k && !k.down ? k : wyvernPrey(), prey;
  function glide(x, y, sp) { // leci w stronę punktu
    var dx = x - e.x, dy = y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, m = Math.min(d, sp * dt);
    e.x += dx / d * m; e.y += dy / d * m;
  }
  var high = { fly: 95, wind: 95, dive: 34, land: 0 }[e.mode] || 0;
  e.z = (e.z || 0) + (high - (e.z || 0)) * Math.min(1, dt * (e.mode === 'land' ? 3.5 : 5));
  e.modeT -= dt;
  if (e.air) e.kx = e.ky = 0;
  if (e.mode === 'walk') { // wzbija się na początku walki
    e.mode = 'fly'; e.air = true; e.flyT = WYV_FLY; e.cd = 1.5; e.face = 0; SND.screech();
  } else if (e.mode === 'fly') { // krąży za królem
    e.flyT -= dt; e.cd -= dt; e.face = 0;
    if (lead) glide(lead.x - 230 + Math.sin(e.t * 0.9) * 120, clamp(lead.y + Math.sin(e.t * 1.4) * 130, ARENA.y0 + 125, ARENA.y1 - 40), 230);
    if (e.flyT <= 0) { // opada z sił
      e.mode = 'land'; e.modeT = WYV_LAND; e.sx = e.x; e.sy = e.y;
      e.lx = clamp(lead ? lead.x - rand(170, 300) : W / 2, ARENA.x0 + 200, ARENA.x1 - 220); e.ly = rand(ARENA.y0 + 130, ARENA.y1 - 120);
      SND.screech();
    } else if (e.cd <= 0) {
      e.atkN++; prey = wyvernPrey();
      if (!prey) return;
      if (e.atkN % 2) { e.mode = 'wind'; e.modeT = 0.95; e.lx = prey.x; e.ly = prey.y; SND.roar(); } // zaraz zanurkuje
      else { // kule ognia: jedna w króla, po jednej w bohaterów i kilka obok
        var n = players.length + (diff >= 3 ? 3 : 1);
        for (i = 0; i < n; i++) {
          p = i < players.length ? players[i] : null;
          if (p && p.down) continue;
          var ft = 1 + i * 0.14;
          hazards.push({ kind: 'flame', x: p ? p.x : clamp(prey.x + rand(-170, 170), ARENA.x0 + 30, ARENA.x1 - 30), y: p ? p.y : clamp(prey.y + rand(-140, 140), ARENA.y0 + 30, ARENA.y1 - 20), r: 32, t: ft, max: ft, done: false });
        }
        SND.spell(); e.cd = rand(1.7, 2.4);
      }
    }
  } else if (e.mode === 'wind') { // czerwony pas pokazuje, którędy przeleci
    e.face = e.lx >= e.x ? 0 : Math.PI;
    if (e.modeT <= 0) {
      var ang = Math.atan2(e.ly - e.y, e.lx - e.x);
      e.mode = 'dive'; e.modeT = WYV_DIVE; e.sx = e.x; e.sy = e.y;
      e.lx = clamp(e.lx + Math.cos(ang) * 110, ARENA.x0 + e.r, ARENA.x1 - e.r); e.ly = clamp(e.ly + Math.sin(ang) * 110, ARENA.y0 + e.r, ARENA.y1 - e.r);
      SND.screech();
    }
  } else if (e.mode === 'dive') {
    var q = clamp(1 - e.modeT / WYV_DIVE, 0, 1);
    e.x = e.sx + (e.lx - e.sx) * q; e.y = e.sy + (e.ly - e.sy) * q;
    if (q > 0.15) for (i = 0; i < players.length; i++) {
      p = players[i];
      if (!p.down && dist2(p.x, p.y, e.x, e.y) < (WYV_LANE + p.r * 0.5) * (WYV_LANE + p.r * 0.5)) hurtPlayer(p, e.dmg, e.x, e.y);
    }
    if (e.modeT <= 0) { e.mode = 'fly'; e.cd = rand(1.4, 2.1); }
  } else if (e.mode === 'land') {
    var g = clamp(1 - e.modeT / WYV_LAND, 0, 1), gg = g * g * (3 - 2 * g);
    e.x = e.sx + (e.lx - e.sx) * gg; e.y = e.sy + (e.ly - e.sy) * gg;
    if (e.modeT <= 0) {
      e.air = false; e.z = 0; e.mode = 'rest'; e.modeT = WYV_REST; e.cd = 1.8; e.biteT = 0; e.face = 0;
      fxShake(9); SND.slam(); burst(e.x, e.y + 14, 28, '#d9c38a', 280, 6);
      addText(e.x, e.y - 74, 'ZMĘCZYŁA SIĘ! ATAKUJCIE!', '#ffe066', 18);
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < WYV_LAND_R * WYV_LAND_R) hurtPlayer(players[i], e.dmg, e.x, e.y);
    }
  } else if (e.mode === 'rest') { // biegnie po ziemi i nabiera sił: teraz można ją bić
    if (lead && lead.x - e.x > 150) e.x += 26 * dt;
    if (e.biteT > 0) {
      e.biteT -= dt;
      if (e.biteT <= 0) { // kłapie paszczą
        SND.enemySwing(); e.cd = rand(1.5, 2.3); e.snapT = 0.25;
        for (i = 0; i < players.length; i++) {
          p = players[i];
          if (p.down || dist2(p.x, p.y, e.x, e.y) > (WYV_BITE + p.r * 0.5) * (WYV_BITE + p.r * 0.5) || Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.biteA)) > WYV_ARC / 2) continue;
          if (shieldBlocks(p, e.x, e.y)) showBlock(p, (p.x + e.x) / 2, (p.y + e.y) / 2); else hurtPlayer(p, e.dmg, e.x, e.y);
        }
      }
    } else {
      e.snapT = Math.max(0, (e.snapT || 0) - dt); e.cd -= dt;
      prey = nearestPlayer(e.x, e.y);
      if (e.cd <= 0 && e.modeT > 1 && prey && dist2(prey.x, prey.y, e.x, e.y) < 115 * 115) { e.biteA = Math.atan2(prey.y - e.y, prey.x - e.x); e.face = prey.x >= e.x ? 0 : Math.PI; e.biteT = 0.8; }
    }
    if (e.modeT <= 0) { // odpoczęła: podmuch skrzydeł odpycha i leci dalej
      e.mode = 'fly'; e.air = true; e.flyT = WYV_FLY + rand(-0.8, 1); e.cd = 1.6; e.biteT = 0;
      SND.screech(); burst(e.x, e.y + 10, 24, '#efe0b0', 300, 5);
      for (i = 0; i < players.length; i++) {
        p = players[i];
        if (p.king || p.down || dist2(p.x, p.y, e.x, e.y) > 130 * 130) continue;
        var wa = Math.atan2(p.y - e.y, p.x - e.x); p.kx = Math.cos(wa) * 330; p.ky = Math.sin(wa) * 330;
      }
    }
  }
}
function forestY(u, v) { // miejsce w lesie nad albo pod drogą
  if (u < 0.5) return ARENA.y0 + 26 + v * (ROAD_Y - ROAD_HW - 36 - ARENA.y0 - 26);
  return ROAD_Y + ROAD_HW + 38 + v * (ARENA.y1 - 16 - ROAD_Y - ROAD_HW - 38);
}
function cartTarget(x, y, r, kind) { // część zaprzęgu, którą wrogowie mogą atakować jak bohatera
  return { cartPart: true, npc: true, kind: kind, x: x, y: y, r: r, hp: 1, down: false, inv: 0, dashT: 0, spT: 0, kx: 0, ky: 0, face: 0, walk: 0,
    ammo: 99, score: 0, kills: 0, revive: 0, stoneT: 0, col: { main: '#8b5a2b', light: '#ffd34d' }, hero: { shield: false, top: 20 } };
}
function makeCart() {
  var c = { x: W / 2 - 110, y: ROAD_Y, dist: 0, goal: CART_GOAL, speed: 0, time: 0, wheel: 0, gait: 0, inv: 0, hurtT: 0,
    done: false, aboard: 0, rolling: false, neighT: 0, parts: [], horses: [] };
  c.hp = c.maxhp = 20 + Math.max(1, players.length) * 5;
  c.limit = Math.round(c.goal / CART_SPEED * [2.3, 2.0, 1.75, 1.6, 1.45][diff]);
  var hx = c.x + 160, k;
  c.horses.push({ horse: true, x: hx - 6, y: c.y - 12, col: '#8a5530', dark: '#4a2a14', mane: '#2e1a0c', blaze: false, ph: 0, hurtT: 0 });
  c.horses.push({ horse: true, x: hx + 6, y: c.y + 26, col: '#5e3a22', dark: '#2e1a0c', mane: '#1a0f08', blaze: true, ph: 1.7, hurtT: 0 });
  for (k = -1; k <= 1; k++) c.parts.push(cartTarget(c.x + k * 44, c.y, 26, 'wagon'));
  for (k = 0; k < 2; k++) {
    var hh = c.horses[k], tp = cartTarget(hh.x, hh.y - 6, 22, 'horse');
    tp.horseRef = hh; c.parts.push(tp);
    obstacles.push({ kind: 'horseob', cartOb: true, x: hh.x - 18, y: hh.y - 4, r: 14 });
    obstacles.push({ kind: 'horseob', cartOb: true, x: hh.x + 20, y: hh.y - 4, r: 14 });
  }
  obstacles.push({ kind: 'wagon', cartOb: true, wagon: true, x: c.x, y: c.y - 2, w: 128, h: 50 }); // bohaterowie mogą wejść, wrogowie nie
  return c;
}
function nearestCartPart(x, y) {
  var best = null, bd = 1e12;
  for (var i = 0; i < cart.parts.length; i++) { var d = dist2(x, y, cart.parts[i].x, cart.parts[i].y); if (d < bd) { bd = d; best = cart.parts[i]; } }
  return best;
}
function allHeroesDown() { for (var i = 0; i < players.length; i++) if (!players[i].npc && !players[i].king) { players[i].down = true; players[i].hp = 0; } }
function hurtCart(part, dmg, fx, fy) {
  var c = cart;
  if (!c || c.done || c.inv > 0) return;
  var d = dmg >= 2 ? 2 : 1;
  c.hp = Math.max(0, c.hp - d); c.inv = 0.8; c.hurtT = 0.35;
  if (part.horseRef) { // koń rży
    part.horseRef.hurtT = 0.35;
    if (c.neighT <= 0) { c.neighT = 1.2; SND.neigh(); }
  }
  burst(part.x, part.y - 10, 8, part.horseRef ? '#c08050' : '#9b6b3a', 150);
  addText(part.x, part.y - 44, '-' + d, '#ff5050', 18);
  SND.wood(); fxShake(4);
  if (c.hp <= 0 && state === 'play') { cartLost = 'broken'; allHeroesDown(); }
}
function updateCart(dt) {
  var c = cart, i, p, X0 = ARENA.x0, SPAN = ARENA.x1 - ARENA.x0 + 110;
  function freeSpot(o) {
    for (var q = 0; q < obstacles.length; q++) { var b = obstacles[q]; if (b !== o && b.scroll && dist2(o.x, o.y, b.x, b.y) < 50 * 50) return false; }
    return true;
  }
  function recycle(o) { // drzewo, które wyjechało z lewej, wraca z prawej w nowym miejscu
    if (o.x >= X0 - 50) return;
    o.x += SPAN;
    for (var t = 0; t < 8; t++) { o.y = forestY(Math.random(), Math.random()); if (freeSpot(o)) break; }
    o.v = Math.random();
  }
  c.inv = Math.max(0, c.inv - dt); c.hurtT = Math.max(0, c.hurtT - dt); c.neighT -= dt;
  for (i = 0; i < c.horses.length; i++) c.horses[i].hurtT = Math.max(0, c.horses[i].hurtT - dt);
  for (i = 0; i < c.parts.length; i++) c.parts[i].inv = c.inv;
  c.aboard = 0;
  for (i = 0; i < players.length; i++) {
    p = players[i];
    p.onCart = !p.down && Math.abs(p.x - c.x) < 60 && p.y > c.y - 27 && p.y < c.y + 24;
    if (p.onCart) c.aboard++;
  }
  var go = waveState === 'fight' && !c.done; // sam jedzie powolutku, a gdy ktoś na nim siedzi, przyspiesza
  c.speed += ((go ? (c.aboard ? CART_SPEED : CART_SLOW) : 0) - c.speed) * Math.min(1, dt * (go ? 1.5 : 3));
  if (!go && c.speed < 0.5) c.speed = 0;
  var fast = go && c.aboard > 0;
  if (fast && !c.rolling) { SND.wood(); SND.creak(); } // wóz przyspiesza, koła skrzypią
  c.rolling = fast;
  if (waveState === 'fight' && !c.done) {
    c.time += dt;
    if (c.time >= c.limit && state === 'play') { cartLost = 'late'; allHeroesDown(); }
  }
  var dx = c.speed * dt;
  if (dx <= 0) return;
  c.dist += dx; c.wheel += dx; c.gait += dx;
  if (c.dist >= c.goal) { c.dist = c.goal; c.done = true; c.speed = 0; }
  for (i = 0; i < players.length; i++) { // kto nie jest na wozie, zostaje w tyle
    p = players[i];
    if (!p.onCart) { p.x -= dx; if (p.x < X0 + p.r) p.x = X0 + p.r; }
  }
  for (i = enemies.length - 1; i >= 0; i--) {
    var e = enemies[i];
    e.x -= dx;
    if (e.x < X0 + e.r + 2 && !isBossType(e.type)) { // zostali w tyle: wrócą później z przodu
      if (!e.dead) spawnQueue.push(e.type);
      enemies.splice(i, 1);
    }
  }
  for (i = 0; i < marks.length; i++) marks[i].x -= dx;
  for (i = 0; i < projectiles.length; i++) projectiles[i].x -= dx;
  for (i = 0; i < heroShots.length; i++) heroShots[i].x -= dx;
  FX.scroll(dx); // cząsteczki i napisy jadą razem z lasem
  for (i = 0; i < hazards.length; i++) hazards[i].x -= dx;
  for (i = 0; i < spells.length; i++) spells[i].x -= dx;
  for (i = 0; i < obstacles.length; i++) if (obstacles[i].kind === 'spellwall') obstacles[i].x -= dx;
  for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
  for (i = 0; i < obstacles.length; i++) if (obstacles[i].scroll) { obstacles[i].x -= dx; recycle(obstacles[i]); }
  for (i = 0; i < slows.length; i++) if (slows[i].scroll) { slows[i].x -= dx; recycle(slows[i]); }
}
function randomPig() {
  return pickWeighted([['pig', 3], ['boar', 2.4], ['spearpig', 1.6], ['tusker', 0.25 + lvl() * 0.02]]);
}

// --- Bitwa!: Lisi Legion (lisy jak rzymscy legioniści) walczy razem z bohaterami przeciw świniom
// Każdy bohater ma swoich trzech (owner = slot gracza): idą za nim i tylko on może ich podnieść.
var allies = [], ALLY_HP = 10, SQUAD = [{ x: -40, y: -34 }, { x: -40, y: 34 }, { x: 44, y: 0 }], SQUAD_GUARD = 210, SQUAD_LEASH = 260;
function makeLegionary(x, y, p, k) {
  return { id: nextId++, eagle: !!land.siege, owner: p.slot, k: k, ally: true, npc: true, x: x, y: y, hx: x, hy: y, r: 14, hp: ALLY_HP, maxhp: ALLY_HP, inv: 0.5, dashT: 0, spT: 0, down: false,
    kx: 0, ky: 0, face: 0, walk: 0, atkT: 0, cd: rand(0.3, 1.2), hurtT: 0, revive: 0, ammo: 99, score: 0, kills: 0, stoneT: 0, t: rand(0, 5),
    col: { main: '#c0392b', light: '#ffb36b' }, hero: { shield: true, top: 30 } };
}
function makeSquad(p) {
  for (var k = 0; k < SQUAD.length; k++) { var a = makeLegionary(p.x + SQUAD[k].x, p.y + SQUAD[k].y, p, k); clampToArena(a); pushOut(a); allies.push(a); }
}
function hurtAlly(a, dmg, fx, fy) {
  if (a.down || a.inv > 0) return;
  a.hp -= dmg; a.inv = 0.6; a.hurtT = 0.3;
  var ang = Math.atan2(a.y - fy, a.x - fx);
  a.kx = Math.cos(ang) * 200; a.ky = Math.sin(ang) * 200;
  burst(a.x, a.y, 6, '#e07b2e', 140);
  if (a.hp <= 0) { a.hp = 0; a.down = true; a.revive = 0; addText(a.x, a.y - 34, castle ? 'RANNY ŻOŁNIERZ!' : 'RANNY LEGIONISTA!', playerBySlot(a.owner) ? playerBySlot(a.owner).col.light : '#ffb36b', 14); SND.down(); }
}
function updateAllies(dt) {
  var i, j, a, e;
  for (i = 0; i < allies.length; i++) {
    a = allies[i];
    a.t += dt; a.inv = Math.max(0, a.inv - dt); a.hurtT = Math.max(0, a.hurtT - dt); a.atkT = Math.max(0, a.atkT - dt);
    var own = playerBySlot(a.owner);
    if (a.down) { // ranny: na nogi stawia go tylko jego bohater, stojąc obok
      var helper = own && !own.down && dist2(a.x, a.y, own.x, own.y) < (a.r + own.r + 24) * (a.r + own.r + 24) ? own : null;
      if (helper) {
        a.revive += dt;
        if (a.revive >= REVIVE_TIME) {
          a.down = false; a.hp = 4; a.inv = 1.5; a.revive = 0; helper.score += 30;
          addText(a.x, a.y - 34, 'DO BOJU!', '#7dffb0', 16); burst(a.x, a.y, 14, '#ffb36b', 160); SND.revive();
        }
      } else a.revive = Math.max(0, a.revive - dt);
      continue;
    }
    // szyk przy bohaterze; atakują tylko wrogów blisko niego, a kto się oddalił, najpierw wraca
    if (own) { a.hx = clamp(own.x + SQUAD[a.k].x, ARENA.x0 + a.r, ARENA.x1 - a.r); a.hy = clamp(own.y + SQUAD[a.k].y, ARENA.y0 + a.r, ARENA.y1 - a.r); }
    var best = null, bd = 1e12, away = own && dist2(a.x, a.y, own.x, own.y) > SQUAD_LEASH * SQUAD_LEASH;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.dead || e.spawnT > 0) continue;
      var d2 = dist2(a.x, a.y, e.x, e.y), rch = a.r + e.r + 26;
      if (own && d2 > rch * rch && (away || dist2(own.x, own.y, e.x, e.y) > SQUAD_GUARD * SQUAD_GUARD)) continue;
      if (d2 < bd) { bd = d2; best = e; }
    }
    var mvx = 0, mvy = 0, tx, ty, d;
    if (best) { tx = best.x; ty = best.y; } else { tx = a.hx; ty = a.hy; }
    var dx = tx - a.x, dy = ty - a.y;
    d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (best) {
      a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 8);
      if (d > a.r + best.r + 10) { mvx = dx / d * 95; mvy = dy / d * 95; }
      a.cd -= dt;
      if (a.cd <= 0 && d < a.r + best.r + 26) { // pchnięcie gladiusem
        a.atkT = 0.22; a.cd = rand(0.5, 0.8);
        damageEnemy(best, 1, a.x, a.y, 130, null);
      }
    } else if (d > 10) {
      var fs = Math.min(230, 60 + d * 2.2); // im dalej od szyku, tym szybciej dogania
      mvx = dx / d * fs; mvy = dy / d * fs;
      a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 6);
    } else a.face += angDiff(0, a.face) * Math.min(1, dt * 3); // w szyku: twarzą do wroga
    for (j = 0; j < allies.length; j++) { // nie wchodzą na siebie
      var o = allies[j];
      if (o === a || o.down) continue;
      var sx = a.x - o.x, sy = a.y - o.y, sd = sx * sx + sy * sy;
      if (sd < 900 && sd > 0.01) { var s = Math.sqrt(sd); mvx += sx / s * 60; mvy += sy / s * 60; }
    }
    if (mvx || mvy) a.walk += dt * 10;
    a.x += (mvx + a.kx) * dt; a.y += (mvy + a.ky) * dt;
    a.kx -= a.kx * Math.min(1, dt * 8); a.ky -= a.ky * Math.min(1, dt * 8);
    clampToArena(a); pushOut(a);
  }
}
function squadUp(slot) { var n = 0; for (var i = 0; i < allies.length; i++) if (allies[i].owner === slot && !allies[i].down) n++; return n; }

// ---------------------------------------------------------------------------
// Jeleniowo: miasto większe niż ekran. Dwie ulice krzyżują się na środku, wzdłuż nich stoją kamieniczki,
// za nimi są podwórka (wchodzi się bramami między domami), a prawa dolna ćwiartka to park otoczony domami.
// ---------------------------------------------------------------------------
var TOWN = {
  w: 1960, h: 1420, cx: 980, cy: 739, hw: 80, // środek skrzyżowania i połowa szerokości ulic
  park: { x0: 1160, y0: 919, x1: 1826, y1: 1308 },
  houses: [], props: [],
  loot: [[450, 260], [150, 480], [740, 300], [1300, 420], [1700, 480], [1500, 250], [500, 1010], [180, 1120], [700, 1130], [860, 240], [1250, 1270], [1760, 960]], // skrzynie z monetami i kołczanami
  // miejsca band: na ulicach, podwórkach i w parku
  gangs: [[640, 739], [980, 520], [980, 200], [600, 350], [180, 300], [1440, 380], [1330, 739], [1780, 739], [980, 1010], [560, 1130], [200, 1180], [980, 1320], [1330, 1110], [1650, 1130]]
};
(function () {
  var H0 = [ // x0, y0, x1, y1
    // lewa górna ćwiartka: wzdłuż ulicy poziomej, wzdłuż pionowej, tył podwórka, dom na podwórku
    [34, 549, 190, 659], [194, 549, 340, 659], [410, 549, 560, 659], [564, 549, 720, 659], [724, 549, 900, 659],
    [790, 80, 900, 200], [790, 268, 900, 400], [790, 404, 900, 545],
    [120, 80, 280, 180], [284, 80, 430, 180], [560, 80, 700, 180], [330, 300, 480, 405],
    // prawa górna
    [1060, 549, 1220, 659], [1224, 549, 1370, 659], [1374, 549, 1520, 659], [1590, 549, 1750, 659], [1754, 549, 1926, 659],
    [1060, 80, 1170, 215], [1060, 219, 1170, 350], [1060, 420, 1170, 545],
    [1260, 80, 1420, 180], [1500, 80, 1650, 180], [1654, 80, 1800, 180], [1580, 300, 1740, 405],
    // lewa dolna
    [34, 819, 180, 929], [184, 819, 330, 929], [400, 819, 550, 929], [554, 819, 720, 929], [724, 819, 900, 929],
    [790, 933, 900, 1070], [790, 1140, 900, 1270], [790, 1274, 900, 1398],
    [90, 1298, 250, 1398], [254, 1298, 400, 1398], [500, 1298, 660, 1398], [300, 1050, 460, 1155],
    // prawa dolna: domy dookoła parku
    [1060, 819, 1200, 919], [1290, 819, 1430, 919], [1434, 819, 1580, 919], [1584, 819, 1740, 919], [1744, 819, 1926, 919],
    [1060, 923, 1160, 1040], [1060, 1130, 1160, 1260], [1060, 1264, 1160, 1398],
    [1826, 923, 1926, 1060], [1826, 1064, 1926, 1200], [1826, 1204, 1926, 1398],
    [1164, 1308, 1320, 1398], [1324, 1308, 1480, 1398], [1484, 1308, 1650, 1398], [1654, 1308, 1822, 1398]
  ], i, h;
  for (i = 0; i < H0.length; i++) { h = H0[i]; TOWN.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618) % 1 }); }
  // drzewa w parku i na podwórkach, beczki, studnie; stoją zawsze w tym samym miejscu
  var T0 = [[1215, 975], [1330, 965], [1450, 985], [1570, 965], [1700, 975], [1780, 1050], [1220, 1090], [1210, 1230], [1330, 1255], [1440, 1200], [1580, 1250], [1700, 1260], [1785, 1180], [1390, 1060], [1625, 1055],
    [90, 250], [230, 430], [560, 270], [700, 330], [690, 480], [1250, 300], [1350, 480], [1840, 260], [1850, 450], [90, 1040], [230, 990], [640, 1040], [690, 1230], [90, 1240]];
  for (i = 0; i < T0.length; i++) TOWN.props.push({ kind: 'tree', x: T0[i][0], y: T0[i][1], r: 13, v: (i * 0.37) % 1 });
  var B0 = [[366, 245], [500, 480], [1230, 210], [1560, 470], [760, 960], [420, 1010], [770, 230], [1900, 640 + 40], [60, 800], [920, 1385]];
  for (i = 0; i < B0.length; i++) TOWN.props.push({ kind: 'barrel', x: B0[i][0], y: B0[i][1], r: 12, v: (i * 0.29) % 1 });
  TOWN.props.push({ kind: 'fountain', x: 1505, y: 1115, r: 36 }, { kind: 'well', x: 620, y: 420, r: 20 }, { kind: 'well', x: 1420, y: 260, r: 20 }, { kind: 'well', x: 560, y: 1200, r: 20 });
})();
// Budynki, do których się wchodzi, stoją na ulicy w prawdziwej wielkości. ROOM_DIM: szerokość i głębokość podłogi; do tego dochodzą ściany
// (tylna z ozdobami, boczne i niski próg od ulicy z przejściem szerokim na 2 * ROOM_DOOR).
var ROOM_DIM = { hero: [330, 214], wpn: [270, 165], rng: [290, 165], fit: [300, 200], mag: [240, 130], bob: [440, 306] }, ROOM_WALL = 90, ROOM_SIDE = 11, ROOM_FRONT = 12, ROOM_DOOR = 28;
// Układy miast są zapisane dla małych sklepów (172 x 140). roomy() rozsuwa je: rząd sklepów robi się szerszy, a wszystko od sklepów w dół
// zjeżdża o ROOMY_Y. M.at(x, y) = gdzie jest teraz punkt z zapisanego układu.
var ROOMY_Y = 176, ROOMY_TOP = 285;
function roomy(M) {
  var S = M.shops, sy = S[0].y, ow = M.w, seg = [], x = 0, last = 0, i, k;
  for (i = 0; i < S.length; i++) {
    var a = S[i].x - 86, gap = i ? Math.max(48, a - last) : a, w = ROOM_DIM[S[i].id][0] + ROOM_SIDE * 2;
    seg.push([last, a, x, x + gap], [a, a + 172, x + gap, x + gap + w]);
    last = a + 172; x += gap + w; S[i].w = w; S[i].h = ROOM_DIM[S[i].id][1] + ROOM_WALL + ROOM_FRONT;
  }
  seg.push([last, ow, x, x + ow - last]);
  M.w = x + ow - last; k = M.w / ow;
  M.at = function (px, py) {
    if (py <= ROOMY_TOP) return { x: px * k, y: py };
    if (py > sy + 30) return { x: px * k, y: py + ROOMY_Y };
    for (var j = 0; j < seg.length - 1 && px > seg[j][1]; j++);
    var g = seg[j]; return { x: g[2] + (px - g[0]) / (g[1] - g[0]) * (g[3] - g[2]), y: py + ROOMY_Y };
  };
  function move(o) { var q = M.at(o.x, o.y); o.x = q.x; o.y = q.y; }
  function box(b) { var c = M.at((b[0] + b[2]) / 2, b[3]), hw = (b[2] - b[0]) / 2; return [c.x - hw, b[1] + c.y - b[3], c.x + hw, c.y]; }
  M.boxes = M.boxes.map(box); if (M.big) M.big = box(M.big);
  M.trees = M.trees.map(function (t) { var q = M.at(t[0], t[1]); return [q.x, q.y]; });
  M.props.forEach(move); S.forEach(move); move(M.plaza); move(M.pond);
  M.spawn = { x: M.plaza.x, y: M.spawn.y + ROOMY_Y };
  M.h += ROOMY_Y; M.cy += ROOMY_Y;
}
function shopHouse(S, i) { return { kind: 'townhouse', shop: S.id, x: S.x, y: S.y - S.h / 2, w: S.w, h: S.h, v: (i * 0.29 + 0.1) % 1 }; }
// Jeleniowo w dzień: lobby. Cztery sklepy przy rynku, domy mieszkańców, ogródki, staw i brama na wyprawę po prawej.
var HOME = {
  w: 1500, h: 1060, cy: 540, hw: 80, plaza: { x: 680, y: 665, r: 150 }, spawn: { x: 680, y: 520 },
  shops: [ // x, y = próg; id: co się tam zmienia
    { id: 'hero', name: 'KARCZMA', x: 300, y: 440 }, { id: 'wpn', name: 'KUŹNIA', x: 540, y: 440 },
    { id: 'rng', name: 'ŁUCZARZ', x: 800, y: 440 }, { id: 'fit', name: 'KRAWIEC', x: 1060, y: 440 }, { id: 'mag', name: 'KOŚCIÓŁ', x: 1290, y: 440 }],
  pond: { x: 1170, y: 745, rx: 118, ry: 52 }, garden: { x0: 90, y0: 665, x1: 400, y1: 800 },
  heroes: [0, 1, 2, 3, 18, 19], wpns: [0, 4, 12], mags: [16], fits: [0, 2, 1, 37, 38], folk: [[0, 4, 3], [1, 3, 2], [2, 3, 2], [3, 3, 2], [4, 3, 2], [5, 5, 0]], // co mają kowal, mag i krawiec; mieszkańcy: gatunek, dorośli, dzieci
  houses: [], props: [],
  boxes: [[60, 84, 200, 184], [240, 84, 380, 184], [440, 84, 600, 184], [680, 84, 820, 184], [880, 84, 1040, 184], [1100, 84, 1240, 184], [1290, 84, 1430, 184],
    [44, 306, 170, 440], [70, 850, 220, 955], [280, 850, 430, 955], [900, 850, 1060, 955], [1110, 850, 1250, 955], [1300, 850, 1440, 955]],
  trees: [[420, 330], [670, 330], [930, 330], [1404, 390], [420, 235], [1000, 240], [60, 250], [1440, 260], [480, 830], [860, 800], [560, 985], [780, 985], [1010, 690], [1330, 762], [1400, 790], [1060, 820], [50, 830], [470, 690], [1290, 810]]
};
(function () {
  var i, h, S = HOME.shops, H0, T0, G = HOME.garden, g;
  HOME.props.push({ kind: 'well', x: 250, y: 245, r: 20 }, { kind: 'barrel', x: 646, y: 428, r: 12, v: 0.2 }, { kind: 'barrel', x: 910, y: 430, r: 12, v: 0.6 });
  roomy(HOME); H0 = HOME.boxes; T0 = HOME.trees; HOME.gate = { x: HOME.w - 34, y: HOME.cy };
  g = HOME.at((G.x0 + G.x1) / 2, G.y0); h = (G.x1 - G.x0) / 2; HOME.garden = { x0: g.x - h, x1: g.x + h, y0: g.y, y1: G.y1 + ROOMY_Y };
  for (i = 0; i < S.length; i++) HOME.houses.push(shopHouse(S[i], i));
  for (i = 0; i < H0.length; i++) { h = H0[i]; HOME.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618 + 0.2) % 1 }); }
  for (i = 0; i < T0.length; i++) HOME.props.push({ kind: 'tree', x: T0[i][0], y: T0[i][1], r: 13, v: (i * 0.37) % 1 });
  HOME.marshal = { kind: 'marshal', x: HOME.plaza.x + 215, y: HOME.plaza.y - 14, r: 15 }; HOME.props.push(HOME.marshal); // Marszałek Nosorożec zaprasza na turniej
  HOME.lion = { kind: 'lion', x: HOME.plaza.x - 215, y: HOME.plaza.y - 14, r: 15 }; HOME.bull = { kind: 'bull', x: HOME.plaza.x + 120, y: HOME.plaza.y + 190, r: 15 }; HOME.props.push(HOME.lion, HOME.bull); // Lew prowadzi arenę, Byk szranki
  HOME.props.push({ kind: 'fountain', x: HOME.plaza.x, y: HOME.plaza.y, r: 36 },
    { kind: 'pond', x: HOME.pond.x, y: HOME.pond.y, w: 200, h: 78 });
})();
// Miasteczka na szlaku: takie same zasady jak w Podgrodziu (sklepy, mieszkańcy, brama po prawej), ale każde ma swój towar.
// boxes: domy [x0, y0, x1, y1]; big: wielka budowla na skraju; props: ozdoby, które blokują drogę; theme wybiera rysunek (paintCity)
function makeCity(M) {
  var i, h;
  roomy(M);
  M.houses = []; M.gate = { x: M.w - 34, y: M.cy };
  for (i = 0; i < M.shops.length; i++) M.houses.push(shopHouse(M.shops[i], i));
  for (i = 0; i < M.boxes.length; i++) { h = M.boxes[i]; M.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618 + 0.2) % 1 }); }
  h = M.big; if (h) M.houses.push({ kind: 'townhouse', big: true, x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: 0.5 });
  for (i = 0; i < M.trees.length; i++) M.props.push({ kind: M.tree, x: M.trees[i][0], y: M.trees[i][1], r: 13, v: (i * 0.37) % 1 });
  M.props.push({ kind: 'pond', x: M.pond.x, y: M.pond.y, w: M.pond.rx * 1.7, h: M.pond.ry * 1.5 });
  return M;
}
var SANDS = makeCity({ // Castelvetrano: domy z pustynnej cegły, piramida, obelisk i sadzawka
  theme: 'sand', w: 1440, h: 1000, cy: 500, hw: 76, plaza: { x: 720, y: 640, r: 150 }, spawn: { x: 720, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 380, y: 400 }, { id: 'mag', name: 'MINARET', x: 720, y: 400 }, { id: 'fit', name: 'KRAWIEC', x: 1060, y: 400 }, { id: 'hero', name: 'KARCZMA', x: 1300, y: 400 }],
  heroes: [5, 11, 14, 15], wpns: [7, 9, 1, 3, 21, 22], mags: [13], fits: [3, 4, 13, 14, 15], folk: [[9, 5, 3], [2, 4, 3], [4, 3, 2], [1, 2, 1]],
  say: ['Uff, ale dziś grzeje!', 'Piramida stoi tu od zawsze.', 'Daktyle! Słodkie daktyle!', 'W cieniu palmy najlepiej.', 'Nasze cegły suszy samo słońce.', 'Halabardy z Castelvetrano są najostrzejsze!', 'Woda w sadzawce jest dla wszystkich.'],
  pond: { x: 1150, y: 730, rx: 130, ry: 56 }, big: [980, 90, 1240, 250], tree: 'palm',
  boxes: [[60, 90, 190, 185], [230, 90, 370, 185], [420, 90, 560, 185], [610, 90, 760, 185], [60, 300, 200, 410], [60, 640, 220, 740], [270, 660, 410, 755], [60, 840, 210, 940], [270, 850, 430, 945], [560, 860, 720, 955], [950, 860, 1100, 955], [1190, 860, 1340, 955]],
  trees: [[500, 330], [550, 390], [880, 340], [930, 390], [1190, 390], [820, 200], [250, 400], [980, 690], [1010, 780], [1310, 690], [1300, 790], [480, 640], [480, 900], [850, 900]],
  props: [{ kind: 'obelisk', x: 720, y: 640, r: 22 }, { kind: 'sphinx', x: 900, y: 640, r: 24 }, { kind: 'jar', x: 480, y: 412, r: 10, v: 0 }, { kind: 'jar', x: 822, y: 412, r: 10, v: 1 }, { kind: 'jar', x: 1160, y: 412, r: 10, v: 2 }, { kind: 'well', x: 300, y: 250, r: 20 }]
});
var FOXTOWN = makeCity({ // Lisia Huta: ceglane domy z kominami, wielki piec i jesienny las
  theme: 'fox', w: 1400, h: 960, cy: 560, hw: 74, plaza: { x: 980, y: 690, r: 130 }, spawn: { x: 740, y: 540 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 440, y: 466 }, { id: 'mag', name: 'KOŚCIÓŁ', x: 760, y: 466 }, { id: 'fit', name: 'KRAWIEC', x: 1060, y: 466 }, { id: 'hero', name: 'KARCZMA', x: 1262, y: 466 }],
  heroes: [6, 8, 10, 9], wpns: [6, 10, 8, 11], mags: [15], fits: [1, 9, 16, 17, 18], folk: [[6, 11, 8]],
  say: ['W hucie robota wre!', 'Uwaga, gorące!', 'Nasz piec nigdy nie gaśnie.', 'Lisie topory rąbią najlepiej.', 'Dobry młot to podstawa.', 'Słychać, jak kują?', 'Jesień w lesie jest ruda jak my.'],
  pond: { x: 1240, y: 730, rx: 90, ry: 42 }, big: [70, 290, 300, 460], tree: 'tree',
  boxes: [[60, 90, 200, 190], [250, 90, 400, 190], [460, 90, 600, 190], [660, 90, 820, 190], [880, 90, 1030, 190], [1090, 90, 1230, 190], [70, 690, 230, 790], [290, 700, 440, 800], [520, 690, 680, 790], [80, 835, 230, 925], [310, 850, 460, 935], [560, 845, 710, 930], [1150, 835, 1310, 925]],
  trees: [[590, 330], [600, 430], [905, 340], [915, 430], [1300, 230], [1340, 90], [430, 230], [840, 230], [480, 730], [750, 730], [780, 850], [860, 880], [1050, 880], [1110, 780], [500, 890], [260, 740]],
  props: [{ kind: 'anvil', x: 980, y: 690, r: 26 }, { kind: 'coal', x: 330, y: 446, r: 16 }, { kind: 'barrel', x: 545, y: 474, r: 12, v: 0.2 }, { kind: 'barrel', x: 866, y: 474, r: 12, v: 0.6 }, { kind: 'well', x: 640, y: 250, r: 20 }]
});
var BARBAR = makeCity({ // Wioska Barbarzyńców: domy z bali pod śniegiem, ognisko, totemy i zamarznięty staw
  theme: 'snow', w: 1360, h: 960, cy: 520, hw: 78, plaza: { x: 600, y: 660, r: 140 }, spawn: { x: 600, y: 500 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 280, y: 422 }, { id: 'mag', name: 'OGNISKO', x: 600, y: 422 }, { id: 'fit', name: 'KRAWIEC', x: 920, y: 422 }, { id: 'hero', name: 'KARCZMA', x: 1180, y: 422 }],
  heroes: [7, 13, 17], wpns: [17, 2, 5, 23], mags: [14], fits: [5, 6, 19, 20, 21], folk: [[7, 4, 2], [8, 3, 3], [0, 3, 1], [5, 3, 0], [6, 2, 1], [3, 2, 1]],
  say: ['Brrr! Dobrze, że mam czapkę.', 'Chodź, ogrzej się przy ognisku!', 'Zupa z rzepy stawia na nogi.', 'Widziałem ślady yeti!', 'Topór wahadłowy? Tam i z powrotem!', 'U nas lato trwa jeden dzień.', 'Kto lepi bałwana?'],
  pond: { x: 990, y: 740, rx: 130, ry: 56 }, tree: 'pine',
  boxes: [[60, 90, 240, 190], [300, 90, 460, 190], [520, 90, 700, 190], [760, 90, 920, 190], [980, 90, 1160, 190], [60, 680, 230, 780], [280, 690, 420, 790], [80, 845, 240, 935], [330, 850, 490, 935], [780, 850, 940, 935], [1070, 850, 1230, 935]],
  trees: [[440, 330], [445, 420], [765, 340], [760, 425], [1050, 390], [1290, 240], [1240, 100], [100, 330], [120, 420], [560, 890], [690, 900], [1010, 890], [1290, 690], [1270, 800], [830, 660]],
  props: [{ kind: 'campfire', x: 600, y: 660, r: 24, v: 0.4 }, { kind: 'totem', x: 500, y: 832, r: 13, v: 0 }, { kind: 'totem', x: 700, y: 832, r: 13, v: 1 }, { kind: 'snowman', x: 1160, y: 650, r: 15 }, { kind: 'barrel', x: 386, y: 432, r: 12, v: 0.3 }]
});
var MOLETOWN = makeCity({ // Kretowisko: wbrew nazwie nie kopce, tylko eleganckie kamienice przy bulwarze z latarniami
  theme: 'mole', w: 1300, h: 920, cy: 500, hw: 78, plaza: { x: 850, y: 645, r: 130 }, spawn: { x: 620, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 270, y: 400 }, { id: 'mag', name: 'CERKIEW', x: 620, y: 400 }, { id: 'fit', name: 'KRAWIEC', x: 960, y: 400 }, { id: 'hero', name: 'KARCZMA', x: 1160, y: 400 }],
  heroes: [4, 12, 16], wpns: [18, 19, 20], mags: [16], fits: [7, 8, 22, 23, 24], folk: [[3, 13, 8]],
  say: ['Kopce? Phi! My mieszkamy w kamienicach.', 'Moja kamienica ma trzy piętra!', 'Podziwiam gzymsy. Kto je wykuł? My!', 'Kilof w dłoń i do roboty!', 'Świder sam nie wywierci. A nie, wywierci!', 'Wieczorem spacer po bulwarze.', 'Dżdżownice w cieście, palce lizać!'],
  pond: { x: 1110, y: 690, rx: 92, ry: 42 }, tree: 'tree',
  boxes: [[60, 90, 200, 185], [260, 90, 410, 185], [470, 90, 620, 185], [700, 90, 840, 185], [910, 90, 1060, 185], [1110, 90, 1240, 185], [60, 650, 220, 750], [290, 660, 440, 760], [510, 670, 660, 765], [80, 805, 230, 895], [350, 810, 500, 895], [610, 810, 760, 895], [1040, 800, 1190, 890]],
  trees: [[440, 330], [452, 410], [800, 330], [1230, 225], [80, 330], [100, 400], [880, 850], [940, 870], [560, 850], [1240, 780]],
  props: [{ kind: 'fountain', x: 850, y: 645, r: 36 }, { kind: 'lamp', x: 440, y: 590, r: 7 }, { kind: 'lamp', x: 1060, y: 590, r: 7 }, { kind: 'lamp', x: 110, y: 590, r: 7 }, { kind: 'lamp', x: 780, y: 590, r: 7 }, { kind: 'lamp', x: 720, y: 230, r: 7 }]
});
var KUMAKI = makeCity({ // Kumaki: azteckie miasteczko żab, traszek, aksolotli i salamander na ciemnym bagnie; świątynia wody to piramida
  theme: 'pond', w: 1320, h: 920, cy: 500, hw: 76, plaza: { x: 700, y: 640, r: 130 }, spawn: { x: 620, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 270, y: 404 }, { id: 'mag', name: 'PIRAMIDA', x: 620, y: 404 }, { id: 'fit', name: 'KRAWIEC', x: 960, y: 404 }, { id: 'hero', name: 'KARCZMA', x: 1170, y: 404 }],
  heroes: [3, 9], wpns: [24, 3, 9, 22], mags: [14], fits: [40, 26, 39, 28], folk: [[15, 5, 4], [16, 4, 2], [17, 4, 3], [18, 3, 2]],
  say: ['Kum, kum! Witajcie w Kumakach!', 'Deszcz? Cudowna pogoda!', 'Nasza piramida ma sto schodków!', 'Plusk! I od razu lepiej.', 'Słyszeliście grzmoty? To znad Roju.', 'Trójząb najlepiej ostrzyć w wodzie.', 'Kto skacze dalej: żaba czy zając?'],
  pond: { x: 1010, y: 690, rx: 150, ry: 62 }, tree: 'willow',
  boxes: [[60, 90, 200, 185], [260, 90, 410, 185], [470, 90, 620, 185], [700, 90, 840, 185], [910, 90, 1060, 185], [1110, 90, 1250, 185], [60, 650, 220, 750], [300, 660, 450, 760], [80, 800, 230, 890], [350, 805, 500, 890], [600, 805, 760, 890], [1060, 800, 1220, 890]],
  trees: [[440, 330], [455, 410], [800, 330], [1255, 250], [80, 340], [560, 840], [840, 850], [960, 850], [1230, 700], [1260, 780], [255, 690]],
  props: [{ kind: 'fountain', x: 700, y: 640, r: 36 }, { kind: 'mushroom', x: 440, y: 240, r: 14, v: 0.3 }, { kind: 'mushroom', x: 860, y: 260, r: 16, v: 0.7 }, { kind: 'mushroom', x: 500, y: 700, r: 14, v: 0.5 }, { kind: 'lamp', x: 440, y: 590, r: 7 }, { kind: 'lamp', x: 880, y: 590, r: 7 }, { kind: 'lamp', x: 110, y: 590, r: 7 }, { kind: 'barrel', x: 376, y: 414, r: 12, v: 0.4 }]
});
var CEZAREA = makeCity({ // Cezarea: książęce miasto nad zimnym morzem, białe kamienice pod łupkowymi dachami, sosny i książęcy staw
  theme: 'coast', w: 1400, h: 960, cy: 500, hw: 78, plaza: { x: 640, y: 650, r: 138 }, spawn: { x: 640, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 260, y: 402 }, { id: 'mag', name: 'LATARNIA', x: 600, y: 402 }, { id: 'fit', name: 'KRAWIEC', x: 930, y: 402 }, { id: 'hero', name: 'KARCZMA', x: 1190, y: 402 }],
  heroes: [2, 7], wpns: [1, 2, 9, 21], mags: [14, 15], fits: [10, 29, 30], folk: [[19, 8, 6], [0, 2, 1], [8, 2, 1]],
  say: ['Witajcie w Cezarei!', 'Zimne morze, gorąca zupa rybna!', 'Książę płynie dziś na połów.', 'Czuć sosny i sól, prawda?', 'Wydra pływa szybciej niż łódka.', 'Latarnia świeci nawet w burzę.', 'Uwaga na oposy z portu!'],
  pond: { x: 1090, y: 745, rx: 180, ry: 72 }, tree: 'pine',
  boxes: [[60, 90, 200, 185], [260, 90, 410, 185], [470, 90, 620, 185], [700, 90, 850, 185], [920, 90, 1070, 185], [1150, 90, 1300, 185], [60, 640, 210, 740], [280, 660, 430, 760], [70, 800, 220, 895], [300, 815, 450, 905], [540, 830, 700, 920]],
  trees: [[430, 320], [445, 405], [770, 320], [1065, 330], [1320, 260], [90, 330], [100, 405], [480, 690], [500, 790], [790, 850], [1330, 610], [1340, 880], [250, 700]],
  props: [{ kind: 'fountain', x: 640, y: 650, r: 36 }, { kind: 'lamp', x: 420, y: 592, r: 7 }, { kind: 'lamp', x: 840, y: 592, r: 7 }, { kind: 'lamp', x: 110, y: 592, r: 7 }, { kind: 'barrel', x: 1290, y: 415, r: 12, v: 0.4 }, { kind: 'barrel', x: 830, y: 660, r: 12, v: 0.7 }]
});
var GOLCOWKA = makeCity({ // Golcówka: port golców w Kretonii, kolorowe domki z desek na palach, sieci i kutry
  theme: 'golc', w: 1360, h: 940, cy: 500, hw: 76, plaza: { x: 580, y: 645, r: 132 }, spawn: { x: 600, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 260, y: 402 }, { id: 'mag', name: 'KAPLICA', x: 590, y: 402 }, { id: 'fit', name: 'KRAWIEC', x: 910, y: 402 }, { id: 'hero', name: 'KARCZMA', x: 1150, y: 402 }],
  heroes: [6, 13], wpns: [24, 20, 6, 5], mags: [16, 13], fits: [1, 31, 32], folk: [[20, 9, 7], [3, 2, 1]],
  say: ['Golce górą!', 'Futro? A po co mi futro?', 'Dziś same śledzie. Pycha!', 'Uważaj na sieci, bo się zaplączesz.', 'Zimno? Zakładam drugi szalik.', 'Mój kuter nazywa się Ząbek.', 'Kret książę, a morze nasze!'],
  pond: { x: 1040, y: 740, rx: 240, ry: 92 }, tree: 'pine', harbor: true,
  boxes: [[60, 90, 200, 185], [260, 90, 400, 185], [460, 90, 600, 185], [670, 90, 810, 185], [880, 90, 1020, 185], [1100, 90, 1240, 185], [60, 640, 200, 740], [260, 655, 400, 755], [70, 800, 210, 890], [290, 810, 430, 895], [500, 815, 650, 900]],
  trees: [[425, 320], [435, 405], [750, 320], [760, 405], [1290, 260], [90, 330], [720, 850], [1300, 620], [1310, 860]],
  props: [{ kind: 'nets', x: 580, y: 645, r: 26 }, { kind: 'lamp', x: 390, y: 588, r: 7 }, { kind: 'lamp', x: 780, y: 588, r: 7 }, { kind: 'lamp', x: 110, y: 588, r: 7 }, { kind: 'barrel', x: 770, y: 660, r: 12, v: 0.2 }, { kind: 'barrel', x: 1255, y: 415, r: 12, v: 0.7 }, { kind: 'nets', x: 470, y: 760, r: 20 }]
});
var BIALA = makeCity({ // Biała Przystań: miasteczko mew nad morzem, białe domy pod niebieskimi dachami; own: własny karczmarz i kapłan mimo wspólnego wystroju
  theme: 'coast', own: 'gull', w: 1380, h: 940, cy: 500, hw: 76, plaza: { x: 600, y: 645, r: 132 }, spawn: { x: 620, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 290, y: 402 }, { id: 'mag', name: 'LATARNIA', x: 620, y: 402 }, { id: 'fit', name: 'KRAWIEC', x: 930, y: 402 }, { id: 'hero', name: 'KARCZMA', x: 1180, y: 402 }],
  heroes: [1, 16], wpns: [1, 3, 22, 24], mags: [15], fits: [11, 29], folk: [[26, 10, 7], [19, 2, 1]],
  say: ['Kriii! Witajcie w Białej Przystani!', 'My jesteśmy te uczciwe mewy.', 'Kto widział moją rybę?', 'Statek z Golcówki już płynie!', 'Wiatr dziś dobry, polatamy.', 'Bielimy domy każdej wiosny.', 'Te łobuzy ze skał? Nie znamy ich!'],
  pond: { x: 1060, y: 740, rx: 240, ry: 92 }, tree: 'pine', harbor: true,
  boxes: [[60, 90, 210, 185], [270, 90, 410, 185], [480, 90, 630, 185], [690, 90, 830, 185], [890, 90, 1040, 185], [1120, 90, 1260, 185], [60, 645, 210, 745], [275, 655, 415, 755], [80, 805, 220, 895], [300, 815, 450, 900], [520, 820, 670, 905]],
  trees: [[440, 320], [450, 405], [775, 320], [1310, 260], [90, 330], [100, 405], [740, 850], [1325, 620], [1330, 860]],
  props: [{ kind: 'fountain', x: 600, y: 645, r: 36 }, { kind: 'lamp', x: 400, y: 588, r: 7 }, { kind: 'lamp', x: 800, y: 588, r: 7 }, { kind: 'lamp', x: 110, y: 588, r: 7 }, { kind: 'barrel', x: 785, y: 660, r: 12, v: 0.3 }, { kind: 'nets', x: 480, y: 765, r: 20 }]
});
var JELENIOWO = makeCity({ // Jeleniowo w dzień: otwarte po odparciu nocnego napadu. Kamienice stolicy i Warsztat Bobra Benjamina
  theme: 'mole', own: 'deer', w: 1000, h: 900, cy: 500, hw: 80, plaza: { x: 500, y: 645, r: 140 }, spawn: { x: 500, y: 480 },
  shops: [{ id: 'bob', name: 'WARSZTAT BOBRA', x: 500, y: 402 }],
  heroes: [], wpns: [], mags: [], fits: [], folk: [[0, 3, 2], [5, 3, 2], [6, 2, 1], [8, 3, 2], [3, 2, 1]],
  say: ['Witajcie w Jeleniowie!', 'Bandyci uciekli, można spać spokojnie.', 'Benjamin struga i kuje od świtu.', 'Bóbr Benjamin naprawił mi zegar. Zębami!', 'Sołtysi przysyłają tu same skarby.', 'Niech żyje Król Jeleń!'],
  pond: { x: 800, y: 700, rx: 100, ry: 44 }, tree: 'tree',
  boxes: [[60, 90, 200, 185], [260, 90, 410, 185], [470, 90, 620, 185], [690, 90, 840, 185], [60, 300, 210, 402], [770, 300, 910, 402], [60, 650, 210, 750], [70, 800, 220, 890], [300, 810, 450, 890], [560, 810, 710, 890]],
  trees: [[250, 330], [330, 400], [690, 330], [940, 240], [250, 700], [250, 860], [500, 860], [780, 840], [930, 830]],
  props: [{ kind: 'fountain', x: 500, y: 645, r: 36 }, { kind: 'lamp', x: 280, y: 590, r: 7 }, { kind: 'lamp', x: 720, y: 590, r: 7 }, { kind: 'lamp', x: 110, y: 590, r: 7 }]
});
var EYRIETOWN = makeCity({ // Skalne Gniazdo: miasto orłów na wysokiej skale, szare kamienice pod niebieskimi dachami, a nad nimi zamek
  theme: 'mole', own: 'eagle', w: 1320, h: 940, cy: 500, hw: 78, plaza: { x: 860, y: 645, r: 132 }, spawn: { x: 620, y: 480 },
  shops: [{ id: 'wpn', name: 'KUŹNIA', x: 270, y: 400 }, { id: 'mag', name: 'CERKIEW', x: 620, y: 400 }, { id: 'fit', name: 'KRAWIEC', x: 960, y: 400 }, { id: 'hero', name: 'KARCZMA', x: 1170, y: 400 }],
  heroes: [1, 5], wpns: [7, 2, 9, 11], mags: [15], fits: [0, 8, 10], folk: [[34, 11, 7], [1, 2, 1], [7, 2, 1]],
  say: ['Witajcie w Skalnym Gnieździe!', 'Z naszej skały widać całą Egalię.', 'Kto ma skrzydła, nie boi się wysokości.', 'Mury stoją od pięciuset lat!', 'Hieny? Niech tylko spróbują!', 'Wiatr od gór, będzie pogoda.', 'Biały orzeł czuwa nad księstwem.'],
  pond: { x: 1120, y: 720, rx: 92, ry: 42 }, tree: 'pine', big: [70, 640, 330, 800],
  boxes: [[60, 90, 200, 185], [260, 90, 410, 185], [470, 90, 620, 185], [700, 90, 840, 185], [910, 90, 1060, 185], [1110, 90, 1250, 185], [450, 660, 600, 760], [420, 810, 570, 900], [640, 815, 790, 900], [1020, 810, 1170, 900]],
  trees: [[440, 330], [452, 410], [800, 330], [1240, 230], [80, 330], [100, 400], [360, 700], [370, 860], [890, 850], [1260, 640], [1250, 800], [80, 860], [220, 880]],
  props: [{ kind: 'fountain', x: 860, y: 645, r: 36 }, { kind: 'lamp', x: 440, y: 590, r: 7 }, { kind: 'lamp', x: 1070, y: 590, r: 7 }, { kind: 'lamp', x: 110, y: 590, r: 7 }, { kind: 'barrel', x: 376, y: 412, r: 12, v: 0.4 }]
});
var CITY = HOME; // miasto, w którym stoi drużyna: ustawia je setLand (u gościa setSyncState)
// ---------------------------------------------------------------------------
// Kopalnie Złotoryi: podziemne korytarze. Plan z pól po 100 pikseli: # skała, s wejście, g banda, l latarnia, z złoto (skrzynia)
// ---------------------------------------------------------------------------
var MINE = {
  w: 2000, h: 1400, cell: 100, entry: { x: 150, y: 650 },
  grid: [
    '####################',
    '#z.g###l.g..####.gz#',
    '#..l#....##....l...#',
    '##.###.####.###.####',
    '##...l..g##...#...l#',
    '####.##..###g.###g.#',
    '#s...##l......l..#.#',
    '#l..###.##.##.##.#.#',
    '##.####g##.##g.#..z#',
    '#g.l.##.l..###..##.#',
    '#..#....##..g##.l..#',
    '#z.##g.####...##.g.#',
    '####z..##z.l.g......',
    '####################'],
  houses: [], props: [], gangs: [], lamps: [], loot: []
};
function readGrid(M) { // plan z liter -> bryły murów, bandy, latarnie, skrzynie i ozdoby
  var C = M.cell, G = M.grid, x, y, x1, c, up = {}, now;
  for (y = 0; y < G.length; y++) {
    now = {};
    for (x = 0; x < G[y].length; x++) {
      c = G[y].charAt(x);
      if (c === 'g') M.gangs.push([(x + 0.5) * C, (y + 0.5) * C]);
      if (c === 'l') M.lamps.push([(x + 0.5) * C, y * C + 16]);
      if (c === 'z') M.loot.push([(x + 0.5) * C, (y + 0.45) * C, 'chest']);
      if (c === 'C') { M.props.push({ kind: 'pedestal', x: (x + 0.5) * C, y: (y + 0.5) * C, r: 16, n: M.gems.length }); M.gems.push([(x + 0.5) * C, (y + 0.5) * C]); }
      if (c === 'a') M.props.push({ kind: 'armorstand', x: (x + 0.5) * C, y: y * C + 34, r: 11, v: ((x * 5 + y * 11) * 0.618) % 1 });
      if (c === 'b') M.props.push({ kind: 'bookcase', x: (x + 0.5) * C, y: y * C + 15, w: 72, h: 26, v: ((x * 3 + y * 7) * 0.618) % 1 });
      if (c !== '#') continue;
      for (x1 = x; x1 < G[y].length && G[y].charAt(x1) === '#'; x1++);
      var k = x + '-' + x1, b = up[k]; // taki sam kawałek skały w rzędzie wyżej: jedna większa bryła
      if (b) { b.h += C; b.y += C / 2; } else { b = { kind: 'townhouse', rock: true, x: (x + x1) / 2 * C, y: (y + 0.5) * C, w: (x1 - x) * C, h: C, v: ((x * 7 + y * 13) * 0.618) % 1 }; M.houses.push(b); }
      now[k] = b; x = x1 - 1;
    }
    up = now;
  }
  if (M.gems) M.gangs.sort(function (p, q) { return gemDist(M, p) - gemDist(M, q); }); // najpierw obsadzone są posterunki przy kryształach
}
function gemDist(M, p) { var d = 1e12; for (var i = 0; i < M.gems.length; i++) d = Math.min(d, dist2(p[0], p[1], M.gems[i][0], M.gems[i][1])); return d; }
readGrid(MINE);
// ---------------------------------------------------------------------------
// Port w Cezarei: za dnia. Po lewej morze i dwa pomosty, wzdłuż wody nabrzeże, dalej uliczki i rynek z fontanną
// ---------------------------------------------------------------------------
var PORT = {
  w: 1960, h: 1300, entry: { x: 1850, y: 690 }, shore: 430, cy: 700, hw: 80, cx: 1230, cw: 70,
  piers: [[130, 430, 430, 520], [130, 880, 430, 970]],
  market: { x0: 1310, y0: 800, x1: 1810, y1: 1165 },
  houses: [], props: [],
  gangs: [[520, 330], [520, 1120], [230, 475], [240, 925], [850, 300], [960, 430], [1230, 250], [1230, 1080], [1500, 280], [1800, 420], [880, 700], [1390, 1060], [1600, 1080], [820, 1130]],
  loot: [[170, 450, 'crate'], [170, 950, 'chest'], [460, 170, 'crate'], [470, 640, 'crate'], [470, 1230, 'crate'], [760, 440, 'crate'], [980, 130, 'crate'], [1460, 440, 'crate'], [1870, 250, 'chest'], [760, 1060, 'crate'], [1020, 1160, 'crate'], [1330, 1130, 'crate']]
};
(function () {
  var i, h, H0 = [
    [600, 510, 750, 620], [754, 510, 900, 620], [970, 510, 1160, 620], [600, 84, 710, 220], [600, 290, 710, 400], [600, 404, 710, 506], [1050, 84, 1160, 230], [1050, 300, 1160, 440], [780, 84, 930, 184],
    [1300, 510, 1440, 620], [1444, 510, 1590, 620], [1660, 510, 1800, 620], [1804, 510, 1926, 620], [1300, 84, 1410, 230], [1300, 300, 1410, 420], [1560, 84, 1700, 184], [1760, 84, 1900, 184], [1560, 300, 1720, 400],
    [600, 780, 740, 890], [810, 780, 950, 890], [954, 780, 1160, 890], [600, 960, 710, 1090], [600, 1094, 710, 1278], [850, 980, 1000, 1080], [1050, 960, 1160, 1090], [1050, 1190, 1160, 1278], [770, 1190, 920, 1278],
    [1826, 790, 1926, 920], [1826, 990, 1926, 1130], [1300, 1180, 1450, 1278], [1454, 1180, 1600, 1278], [1670, 1180, 1820, 1278]];
  for (i = 0; i < H0.length; i++) { h = H0[i]; PORT.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618 + 0.1) % 1 }); }
  var S = [[0, 0, 430, 430], [0, 520, 430, 880], [0, 970, 430, 1300], [0, 430, 130, 520], [0, 880, 130, 970]]; // woda
  for (i = 0; i < S.length; i++) { h = S[i]; PORT.props.push({ kind: 'gap', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1] }); }
  var P = [[575, 170], [575, 640], [575, 925], [1185, 100], [1185, 480], [1270, 920], [1330, 830], [1800, 830], [1330, 1000], [1800, 1140], [870, 230], [1480, 200], [1760, 300], [740, 950], [1100, 1140]];
  for (i = 0; i < P.length; i++) PORT.props.push({ kind: 'pine', x: P[i][0], y: P[i][1], r: 11, v: (i * 0.37) % 1 });
  var B = [[576, 545], [576, 572], [576, 850], [576, 1010], [575, 1150], [360, 446], [300, 954], [1130, 640], [1010, 940], [1430, 250]];
  for (i = 0; i < B.length; i++) PORT.props.push({ kind: 'barrel', x: B[i][0], y: B[i][1], r: 12, v: (i * 0.29) % 1 });
  var T = [[1420, 880], [1540, 860], [1690, 870], [1450, 1110], [1720, 1070]];
  for (i = 0; i < T.length; i++) PORT.props.push({ kind: 'stall', x: T[i][0], y: T[i][1], w: 84, h: 30, v: i });
  PORT.props.push({ kind: 'fountain', x: 1570, y: 980, r: 36 }, { kind: 'lighthouse', x: 500, y: 130, r: 30 });
})();
// ---------------------------------------------------------------------------
// Ruiny Uldahar: ciemny zamek za górami. Pojedynczy, silni żołnierze Żelaznej Straży pilnują pięciu kryształów.
// Pola po 90 pikseli: # mur, g posterunek, l pochodnia na murze, C kryształ, a stojak ze zbroją, b biblioteczka, z skrzynia
// ---------------------------------------------------------------------------
var ULDAHAR = {
  w: 2430, h: 1530, cell: 90, entry: { x: 1125, y: 1385 },
  grid: [
    '###########################',
    '#a.C.a##bb.lb.bb##a..C..a##',
    '#..g...#....g...#....g...##',
    '#.l..b.#b.......#.l....b..#',
    '#....g.#b..##..b#..g......#',
    '###.####...##...####..#####',
    '#a...l...g......l....g...a#',
    '#..g......g......g......g.#',
    '#.g..##..####.###..##.....#',
    '#b...#a...#l.g.l#...#b..b.#',
    '#b.C.#..g.#..C..#.g.#..C.g#',
    '#..g.#.a..#.....#..a#.....#',
    '####.###.#########.####.###',
    '#l.g................g..l..#',
    '#.g..a....a.....a....a..g.#',
    '#z.......l......l.......z.#',
    '###########################'],
  houses: [], props: [], gangs: [], lamps: [], loot: [], gems: []
};
var GEMS = [{ name: 'CZERWONY', col: '#ff4a4a' }, { name: 'NIEBIESKI', col: '#4aa8ff' }, { name: 'ZIELONY', col: '#4be06a' }, { name: 'ŻÓŁTY', col: '#ffd83a' }, { name: 'FIOLETOWY', col: '#c66bff' }];
readGrid(ULDAHAR);
var HEX_TIME = 3, HEX_SLOW = 0.45;
function updateGems() { // kto podejdzie do postumentu, zabiera kryształ dla całej drużyny
  var i, k, g, n = gemsLeft();
  for (i = 0; i < town.gems.length; i++) {
    g = town.gems[i];
    if (g.got) continue;
    if (!g.seen && nearView(g.x, g.y, -60)) g.seen = true; // od teraz widać go na planie
    for (k = 0; k < players.length; k++) if (!players[k].down && dist2(players[k].x, players[k].y, g.x, g.y) < 46 * 46) {
      g.got = true; players[k].score += 50; n--;
      addText(g.x, g.y - 60, GEMS[i].name + ' KRYSZTAŁ! ' + (town.gems.length - n) + ' z ' + town.gems.length, GEMS[i].col, 20);
      burst(g.x, g.y - 30, 26, GEMS[i].col, 240, 5); SND.rescue();
      break;
    }
  }
}
function gemsLeft() { var n = 0; if (town && town.gems) for (var i = 0; i < town.gems.length; i++) if (!town.gems[i].got) n++; return n; }
function hexHit(p) { // urok kapłana nie rani, tylko spowalnia
  if (p.npc || p.inv > 0 || dodging(p)) return;
  p.hexT = HEX_TIME; addText(p.x, p.y - 34, 'SPOWOLNIENIE!', '#d9a0ff', 15);
}
function ironStep(e, tgt, d, ux, uy, ta, dt) { // Żelazna Straż: borsuk, łasica kapłan, ratel; zwraca prędkość
  var t = e.type, near = e.r + tgt.r, reach = t === 'ironpriest' ? e.r + 58 : e.r + 36;
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 7); e.cd -= dt; e.hexCd = (e.hexCd === undefined ? 1 : e.hexCd) - dt;
    if (t === 'ironpriest' && e.hexCd <= 0 && d < 330 && d > 70 && seeInTown(e.x, e.y, tgt.x, tgt.y)) { e.mode = 'cast'; e.modeT = 0.7; SND.magic(); return [0, 0]; }
    if (e.cd <= 0 && d < reach + tgt.r - 6) { e.mode = 'wind'; e.combo = 0; e.modeT = t === 'ironratel' ? 0.42 : 0.55; return [0, 0]; }
    if (t === 'ironpriest' && e.cd > 0.3 && d < 105) return [-ux * e.speed * 0.8, -uy * e.speed * 0.8]; // trzyma na długość włóczni
    return d > near + (t === 'ironpriest' ? 34 : 14) ? [ux * e.speed, uy * e.speed] : [0, 0];
  }
  e.modeT -= dt;
  if (e.mode === 'cast') {
    turnTo(e, ta, dt, 6);
    if (e.modeT <= 0) { hazards.push({ kind: 'hex', x: tgt.x, y: tgt.y, r: 44, t: 0.85, max: 0.85, done: false }); SND.spell(); e.mode = 'walk'; e.hexCd = rand(4.5, 6.5); e.cd = Math.max(e.cd, 0.5); }
  } else if (e.mode === 'wind') {
    turnTo(e, ta, dt, 3.5);
    if (e.modeT <= 0) {
      var dmg = e.dmg;
      if (e.combo === 1) e.dmg = 2; // drugi cios ratela: ciężki topór
      e.mode = 'strike'; e.modeT = 0.18; SND.enemySwing();
      if (t !== 'ironpriest') { e.kx += Math.cos(e.face) * 150; e.ky += Math.sin(e.face) * 150; }
      enemyStrike(e, reach, t === 'ironpriest' ? 0.75 : 1.8);
      e.dmg = dmg;
    }
  } else if (e.modeT <= 0) {
    if (t === 'ironratel' && e.combo === 0) { e.combo = 1; e.mode = 'wind'; e.modeT = 0.6; } // miecz, a zaraz potem topór
    else { e.mode = 'walk'; e.cd = t === 'ironratel' ? rand(1.2, 1.8) : rand(0.9, 1.5); }
  }
  return [0, 0];
}
function bigLand(L) { return !!(L.town || L.hamlet); } // plansza większa niż ekran: kamera idzie za bohaterami
function townMap(L) { return L.hamlet ? VILLAGES[L.settle] : L.home ? L.map : L.castle ? CASTLE : L.mine ? MINE : L.uldahar ? ULDAHAR : L.port ? PORT : TOWN; }
var town = null; // { left, gangs: [{ x, y, q: [typy], out, live }] }: q = kto czeka, out = już stoją na ulicy, live = jeszcze nie pokonani
var cam = { x: 0, y: 0 }; // lewy górny róg rysowanego widoku na dużej planszy; ustawia go game.js (każda przeglądarka ma swoje widoki)
var NAV = { cell: 20, cols: 0, rows: 0, block: [], dist: [], t: 0 }; // siatka do szukania drogi (tylko u gospodarza)
function buildTown(L, seed) {
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var M = townMap(L), obs = M.houses.concat(M.props), C = M.loot, i;
  for (i = 0; i < C.length; i++) {
    if (C[i][2] === 'chest') { obs.push({ kind: 'chest', x: C[i][0], y: C[i][1], w: 30, h: 24, hp: 4, maxhp: 4, hits: {}, archers: 0, v: sr(), breakable: true }); continue; }
    var rr = 18 + sr() * 4; obs.push({ kind: 'crate', x: C[i][0], y: C[i][1], w: rr * 1.8, h: rr * 1.5, hp: 5, maxhp: 5, hits: {}, archers: 0, v: sr(), breakable: true }); }
  return { obstacles: obs, stream: null, land: L, slows: [], castle: null, pools: [], islands: [], seed: seed };
}
function makeTown(q) { // rozdziela wrogów na bandy
  var g = [], i, G0 = townMap(land).gangs;
  if (land.night) { G0 = G0.filter(function (a) { return !tooClose(a[0], a[1], 400); }); } // przy wjeździe, którym przyszła drużyna, jest pusto
  for (i = 0; i < G0.length; i++) g.push({ x: G0[i][0], y: G0[i][1], q: [], out: false, live: true });
  for (i = 0; i < q.length; i++) g[i % g.length].q.push(q[i]);
  var D = townMap(land).gems, M = null;
  if (D) { M = []; for (i = 0; i < D.length; i++) M.push({ x: D[i][0], y: D[i][1], got: false, seen: false }); }
  return { gangs: g, left: g.length, gems: M };
}
function gangsLeft() { // ile band jeszcze zostało (także te, które już walczą); przy okazji odświeża ich miejsce na planie
  var n = 0, i, g;
  if (!town) return 0;
  for (i = 0; i < town.gangs.length; i++) { g = town.gangs[i]; g.live = !g.out && g.q.length > 0; }
  for (i = 0; i < enemies.length; i++) if (!enemies[i].dead) { g = town.gangs[enemies[i].gang]; if (!g.live) { g.live = true; g.x = Math.round(enemies[i].x); g.y = Math.round(enemies[i].y); } }
  for (i = 0; i < town.gangs.length; i++) if (town.gangs[i].live) n++;
  town.left = n;
  return n;
}
function wakeGang(e) {
  if (!e.awake) addText(e.x, e.y - 40, land.mine ? 'NASZE ZŁOTO!' : land.uldahar ? 'NIKT NIE PRZEJDZIE!' : 'BRAĆ ICH!', '#ffb09a', 15);
  for (var i = 0; i < enemies.length; i++) if (enemies[i].gang === e.gang) enemies[i].awake = true;
}
function updateTown(dt) {
  var i, k, g;
  for (i = 0; i < town.gangs.length; i++) { // banda pojawia się tuż poza ekranem, zanim drużyna do niej dojdzie
    g = town.gangs[i];
    if (g.out || !nearView(g.x, g.y, 110)) continue;
    g.out = true;
    for (k = 0; k < g.q.length; k++) {
      var x = g.x, y = g.y;
      for (var tr = 0; tr < 40; tr++) { x = g.x + rand(-95, 95); y = g.y + rand(-62, 62); if (!blockedAt(x, y, 16) && !tooClose(x, y, 120)) break; }
      var e = makeEnemy(g.q[k], x, y);
      e.gang = i; e.awake = false; pushOut(e); enemies.push(e);
    }
    g.q = [];
  }
  if (town.gems) updateGems();
  gangsLeft(); // plan i strzałka od razu wiedzą o pokonanej bandzie
  NAV.t -= dt;
  if (NAV.t <= 0) { NAV.t = 0.25; navFlood(); }
}
// Czy punkt widać (z zapasem m) na ekranie, na którego środku stoi któryś z bohaterów. Na dużej planszy każdy może iść w swoją stronę
var ZOOM_OUT = 0.72; // o tyle najwyżej oddala się wspólna kamera kilku graczy, zanim ekran się podzieli (game.js: updateViews)
function nearView(x, y, m) {
  var M = townMap(land), k = players.length > 1 ? 1 / ZOOM_OUT : 1, vw = Math.min(M.w, W * k), vh = Math.min(M.h, H * k);
  for (var i = 0; i < players.length; i++) {
    var p = players[i], px = Math.round(p.x * 100) / 100, py = Math.round(p.y * 100) / 100, vx = clamp(px - vw / 2, 0, M.w - vw), vy = clamp(py - (vh + 56) / 2, 0, M.h - vh);
    if (x > vx - m && x < vx + vw + m && y > vy - m && y < vy + vh + m) return true;
  }
  return false;
}
// --- szukanie drogi: od bohaterów rozlewa się fala odległości po siatce, a wrogowie idą tam, gdzie jest mniejsza
function buildNav() {
  var c = NAV.cell, x, y, S = castle ? softList() : [];
  S.forEach(function (o) { o.open = true; });
  NAV.cols = Math.ceil(townMap(land).w / c); NAV.rows = Math.ceil(townMap(land).h / c); NAV.block = []; NAV.dist = []; NAV.t = 0;
  for (y = 0; y < NAV.rows; y++) for (x = 0; x < NAV.cols; x++) {
    var px = (x + 0.5) * c, py = (y + 0.5) * c;
    NAV.block.push(px < ARENA.x0 + 10 || px > ARENA.x1 - 10 || py < ARENA.y0 + 10 || py > ARENA.y1 - 10 || blockedAt(px, py, 12));
  }
  S.forEach(function (o) { o.open = false; });
}
function navFlood() {
  var c = NAV.cell, C = NAV.cols, n = NAV.block.length, D = [], q = [], i, p, x, y, h = 0;
  for (i = 0; i < n; i++) D.push(-1);
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.down) continue;
    for (y = Math.floor(p.y / c) - 2; y <= p.y / c + 2; y++) for (x = Math.floor(p.x / c) - 2; x <= p.x / c + 2; x++) {
      var s = y * C + x;
      if (x < 0 || y < 0 || x >= C || y >= NAV.rows || NAV.block[s] || D[s] === 0 || dist2((x + 0.5) * c, (y + 0.5) * c, p.x, p.y) > 34 * 34) continue;
      D[s] = 0; q.push(s);
    }
  }
  while (h < q.length) {
    i = q[h++]; // brzeg siatki jest zawsze zablokowany, więc sąsiad nie wypadnie poza nią
    var N = [i - 1, i + 1, i - C, i + C];
    for (var k = 0; k < 4; k++) if (D[N[k]] === -1 && !NAV.block[N[k]]) { D[N[k]] = D[i] + 1; q.push(N[k]); }
  }
  NAV.dist = D;
}
function townStep(e, F) { // kierunek do następnego pola bliżej bohaterów albo null
  var c = NAV.cell, C = NAV.cols, D = F || NAV.dist, x = Math.floor(e.x / c), y = Math.floor(e.y / c), step, i, j;
  if (!D.length) return null;
  for (step = 0; step < 2; step++) {
    var here = D[y * C + x], bd = here >= 0 ? here : 1e9, bx = x, by = y;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
      var k = (y + j) * C + x + i;
      if (!(D[k] >= 0) || D[k] >= bd) continue;
      if (i && j && here >= 0 && (NAV.block[y * C + x + i] || NAV.block[(y + j) * C + x])) continue; // nie ścina rogów domów
      bd = D[k]; bx = x + i; by = y + j;
    }
    if (bx === x && by === y) break;
    x = bx; y = by;
  }
  var dx = (x + 0.5) * c - e.x, dy = (y + 0.5) * c - e.y, d = Math.sqrt(dx * dx + dy * dy);
  return d > 1 ? [dx / d, dy / d] : null;
}
function seeInTown(ax, ay, bx, by, walk) { // czy między punktami nie stoi dom; walk: także czy nie ma wody
  var d = Math.sqrt(dist2(ax, ay, bx, by));
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.kind !== 'townhouse' && !b.hut && !(walk && (b.kind === 'gap' || b.kind === 'parapet' || (castle && !b.open && (b.kind === 'gate' || b.kind === 'ladder'))))) continue;
    var pad = b.kind === 'parapet' ? 8 : 6, hw = b.w / 2 + pad, hh = b.h / 2 + pad, t0 = 0, t1 = 1, dx = bx - ax, dy = by - ay;
    // przecięcie odcinka z prostokątem
    if (Math.abs(dx) < 0.001) { if (Math.abs(ax - b.x) > hw) continue; } else { var u = (b.x - hw - ax) / dx, v = (b.x + hw - ax) / dx; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (Math.abs(dy) < 0.001) { if (Math.abs(ay - b.y) > hh) continue; } else { var u2 = (b.y - hh - ay) / dy, v2 = (b.y + hh - ay) / dy; t0 = Math.max(t0, Math.min(u2, v2)); t1 = Math.min(t1, Math.max(u2, v2)); }
    if ((t1 - t0) * d > 4) return false; // samo otarcie o ścianę się nie liczy
  }
  return true;
}

// --- Białe Drzewo: domy myszek płoną. Bohater staje w drzwiach, wynosi myszkę i zanosi ją na bezpieczną łąkę.
var village = null, villageLost = false, RESCUE_T = 0.7;
function makeVillage() {
  var v = { houses: [], ground: [], saved: 0, lost: 0, total: 0, done: false, safe: { x: ARENA.x0 + 100, y: (ARENA.y0 + ARENA.y1) / 2, r: 78 } };
  var mult = [1.5, 1.25, 1, 0.9, 0.8][diff];
  if (land.bucket) v.safe = { x: townMap(land).cx, y: townMap(land).cy, r: 98 }; // plac z balią
  for (var i = 0; i < obstacles.length; i++) if (obstacles[i].kind === 'house' || obstacles[i].burns) {
    var h = obstacles[i];
    h.mice = 2 + (v.houses.length % 2); h.burnT = 0; h.maxT = (55 + v.houses.length * 14) * mult; h.gone = false;
    if (land.bucket) { // pożar we wiosce: fire = ile chlupnięć wodą trzeba, żeby ugasić dom
      h.mice = 2; h.maxT = (90 + v.houses.length * 18) * mult;
      h.fire = h.fireMax = Math.round([4, 5, 5, 6, 7][diff] * (1 + 0.25 * Math.max(0, players.length - 1)));
      h.sparkT = 8 + v.houses.length * 3;
    }
    v.total += h.mice; v.houses.push(h);
  }
  if (land.bucket) v.lake = { x: townMap(land).cx, y: townMap(land).cy, rx: 36, ry: 30 }; // balia
  return v;
}
// --- Pożar we wiosce: zamiast broni wiadra. Wody nabiera się przy balii na placu, X wylewa jedną z trzech porcji.
var WATER_MAX = 3, FILL_T = 0.22, POUR_REACH = 82, POUR_ARC = 0.8, SPARK_MAX = 12;
function nearLake(x, y, m) { var l = village.lake, ex = (x - l.x) / (l.rx + m), ey = (y - l.y) / (l.ry + m); return ex * ex + ey * ey < 1; }
function onHouse(h, x, y) { return { x: Math.max(h.x - h.w / 2, Math.min(h.x + h.w / 2, x)), y: Math.max(h.y - h.h / 2, Math.min(h.y + h.h / 2, y)) }; }
function aimAtFire(p) { // obraca bohatera do najbliższego ognia
  var bd = 110 * 110, best = null, i, d, q;
  function look(x, y) { d = dist2(p.x, p.y, x, y); if (d < bd && Math.abs(angDiff(Math.atan2(y - p.y, x - p.x), p.face)) < 1.7) { bd = d; best = Math.atan2(y - p.y, x - p.x); } }
  for (i = 0; i < slows.length; i++) if (slows[i].kind === 'fire') look(slows[i].x, slows[i].y);
  for (i = 0; i < village.houses.length; i++) if (village.houses[i].fire > 0) { q = onHouse(village.houses[i], p.x, p.y); look(q.x, q.y); }
  if (best !== null) p.face = best;
}
function pourWater(p) { // chlupnięcie przed siebie: gasi płomienie na ziemi i przygasza dom
  var i, k, q, z, h, a, sp;
  function hits(x, y, r) { return dist2(p.x, p.y, x, y) < (p.r + 12) * (p.r + 12) || (dist2(p.x, p.y, x, y) < (POUR_REACH + r) * (POUR_REACH + r) && Math.abs(angDiff(Math.atan2(y - p.y, x - p.x), p.face)) < POUR_ARC); }
  for (k = 0; k < 16; k++) {
    a = p.face + rand(-0.55, 0.55); sp = rand(120, 300);
    addParticle({ x: p.x + Math.cos(a) * 20, y: p.y - 6 + Math.sin(a) * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.32, max: 0.32, col: k % 3 ? '#5ab4f0' : '#d8f2ff', size: rand(3, 6) });
  }
  for (i = slows.length - 1; i >= 0; i--) {
    z = slows[i];
    if (z.kind !== 'fire' || !hits(z.x, z.y, z.r)) continue;
    slows.splice(i, 1); p.score += 10; steam(z.x, z.y, 10); addText(z.x, z.y - 26, 'PSSST! +10', '#bfe8ff', 14);
  }
  for (i = 0; i < village.houses.length; i++) {
    h = village.houses[i]; q = onHouse(h, p.x, p.y);
    if (!(h.fire > 0) || !hits(q.x, q.y, -8)) continue;
    h.fire--; h.burnT = Math.max(0, h.burnT - 3); steam(q.x, q.y - 14, 8);
    if (h.fire <= 0) { p.score += 30; addText(h.x, h.y - 64, 'DOM UGASZONY! +30', '#7dffb0', 17); steam(h.x, h.y - 30, 24); SND.heart(); }
  }
}
function steam(x, y, n) { for (var i = 0; i < n; i++) addParticle({ x: x + rand(-14, 14), y: y + rand(-6, 6), vx: rand(-20, 20), vy: -rand(30, 80), life: 0.9, max: 0.9, col: 'rgba(235,245,250,0.75)', size: rand(4, 9) }); }
function useBucket(p, inp, aiming, dt) {
  p.charge = 0; p.pourT = Math.max(0, (p.pourT || 0) - dt);
  if (p.water < WATER_MAX && !p.carry && p.dashT <= 0 && nearLake(p.x, p.y, 26)) { // przy balii wiadro samo się napełnia
    p.fillT += dt;
    if (p.fillT >= FILL_T) {
      p.fillT = 0; p.water++;
      if (p.water === WATER_MAX) { if (p.hp < p.maxhp) p.hp++; SND.splash(); // zimna woda goi oparzenia
        addText(p.x, p.y - p.hero.top - 14, 'PEŁNE WIADRO!', '#bfe8ff', 14); } else SND.drip();
    }
  } else p.fillT = 0;
  if (!inp.atk || p.atkCd > 0 || p.dashT > 0) return;
  if (p.carry || p.water <= 0) {
    if (pressed(inp, 'atk')) { addText(p.x, p.y - p.hero.top - 14, p.carry ? 'mam zajęte ręce!' : 'puste wiadro!', '#ffe9a0', 14); SND.empty(); }
    return;
  }
  if (!aiming) aimAtFire(p);
  p.water--; p.atkCd = 0.42; p.pourT = 0.3; SND.splash();
  pourWater(p);
}
function spark(h) { // z płonącego domu spada iskra i zapala trawę obok
  var n = 0, i, k, a, d, x, y, ok, o;
  for (i = 0; i < slows.length; i++) if (slows[i].kind === 'fire') n++;
  if (n >= SPARK_MAX) return;
  for (k = 0; k < 14; k++) {
    a = rand(0, Math.PI * 2); d = rand(74, 130); x = h.x + Math.cos(a) * d; y = h.y + Math.sin(a) * d * 0.8;
    ok = x > ARENA.x0 + 30 && x < ARENA.x1 - 30 && y > ARENA.y0 + 36 && y < ARENA.y1 - 24 && !nearLake(x, y, 50) && dist2(x, y, village.safe.x, village.safe.y) > 110 * 110;
    for (i = 0; ok && i < obstacles.length; i++) { o = obstacles[i]; if (o.w ? Math.abs(x - o.x) < o.w / 2 + 24 && Math.abs(y - o.y) < o.h / 2 + 24 : dist2(x, y, o.x, o.y) < (o.r + 24) * (o.r + 24)) ok = false; }
    for (i = 0; ok && i < slows.length; i++) if (dist2(x, y, slows[i].x, slows[i].y) < (slows[i].r + 26) * (slows[i].r + 26)) ok = false;
    for (i = 0; ok && i < village.houses.length; i++) { o = doorOf(village.houses[i]); if (dist2(x, y, o.x, o.y) < 48 * 48) ok = false; }
    for (i = 0; ok && i < players.length; i++) if (dist2(x, y, players[i].x, players[i].y) < 50 * 50) ok = false; // nie pod nogami
    if (!ok) continue;
    slows.push({ kind: 'fire', x: x, y: y, r: 5, full: rand(15, 21), v: Math.random() });
    burst(x, y, 8, '#ffb050', 90, 3); SND.fireShot();
    return;
  }
}
function updateFires(dt) { // zwraca, ile jeszcze ognisk zostało
  var n = 0, i, h, z;
  for (i = 0; i < slows.length; i++) { z = slows[i]; if (z.kind !== 'fire') continue; n++; if (z.full && z.r < z.full) z.r = Math.min(z.full, z.r + dt * 6); }
  for (i = 0; i < village.houses.length; i++) {
    h = village.houses[i];
    if (!(h.fire > 0)) continue;
    n++;
    if (waveState !== 'fight') continue;
    h.sparkT -= dt;
    if (h.sparkT <= 0) { h.sparkT = rand(11, 16) / DIFF[diff].n; spark(h); }
  }
  return n;
}
function doorOf(h) { return { x: h.x, y: h.y + h.h / 2 + 12 }; }
function updateVillage(dt) {
  var v = village, i, j, p, h, B = land.bucket, fires = B ? updateFires(dt) : 0;
  for (i = 0; i < v.houses.length; i++) {
    h = v.houses[i];
    if (h.gone || B && h.fire <= 0) continue;
    if (waveState === 'fight' && !v.done) h.burnT += dt;
    if (Math.random() < dt * (4 + 10 * h.burnT / h.maxT)) // dym i iskry
      addParticle({ x: h.x + rand(-h.w * 0.4, h.w * 0.4), y: h.y - h.h / 2 - 40 - rand(0, 20), vx: rand(-10, 10), vy: -rand(30, 60), life: 1.2, max: 1.2, col: Math.random() < 0.6 ? 'rgba(70,70,70,0.6)' : 'rgba(255,150,40,0.85)', size: rand(4, 8) });
    if (h.burnT >= h.maxT) { // dom się zawalił; myszki, które w nim zostały, uciekły do lasu
      h.gone = true; if (B) h.fire = 0;
      if (h.mice > 0) { v.lost += h.mice; addText(h.x, h.y - 70, (B ? 'Mieszkańcy uciekli' : h.mice === 1 ? 'Myszka uciekła' : h.mice + ' myszki uciekły') + ' do lasu!', '#ffb0b0', 15); }
      h.mice = 0; burst(h.x, h.y - 20, 30, '#3a3a3a', 220, 6); fxShake(6); SND.slam();
    }
  }
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.carry && p.down) { v.ground.push({ x: p.x, y: p.y + 10, t: 0 }); p.carry = false; addText(p.x, p.y - 40, B ? 'Upadł!' : 'Myszka spadła!', '#ffe9a0', 14); }
    if (p.down) { p.rescueT = 0; continue; }
    if (p.carry && dist2(p.x, p.y, v.safe.x, v.safe.y) < v.safe.r * v.safe.r) { // na bezpiecznej łące
      p.carry = false; v.saved++; p.score += 40;
      if (B && p.hp < p.maxhp) p.hp++; // owca częstuje jagodami
      addText(p.x, p.y - 48, B ? 'BEZPIECZNIE! +40' : 'URATOWANA! +40', '#7dffb0', 16); SND.heart();
      continue;
    }
    if (p.carry) continue;
    for (j = v.ground.length - 1; j >= 0; j--) { // myszka na ziemi: wystarczy podejść
      if (dist2(p.x, p.y, v.ground[j].x, v.ground[j].y) < 28 * 28) { v.ground.splice(j, 1); p.carry = true; SND.pickMouse(); break; }
    }
    if (p.carry) continue;
    var nearH = null;
    for (j = 0; j < v.houses.length; j++) {
      h = v.houses[j];
      if (h.gone || h.mice <= 0) continue;
      var dr = doorOf(h);
      if (dist2(p.x, p.y, dr.x, dr.y) < 32 * 32) { nearH = h; break; }
    }
    if (nearH) { // wchodzi do środka po myszkę
      p.rescueT = (p.rescueT || 0) + dt;
      if (p.rescueT >= RESCUE_T) {
        p.rescueT = 0; nearH.mice--; p.carry = true;
        addText(p.x, p.y - 48, 'MAM CIĘ!', '#ffe066', 15);
        SND.rescue();
      }
    } else p.rescueT = 0;
  }
  for (i = 0; i < v.ground.length; i++) v.ground[i].t += dt;
  var left = v.ground.length;
  for (i = 0; i < v.houses.length; i++) left += v.houses[i].mice;
  for (i = 0; i < players.length; i++) if (players[i].carry) left++;
  v.fires = fires;
  if (B && v.lost * 2 > v.total && !villageLost && state === 'play') { villageLost = true; allHeroesDown(); return; }
  if (left === 0 && !fires && !v.done && !villageLost) {
    if (v.saved * 2 >= v.total) v.done = true;
    else if (state === 'play') { villageLost = true; allHeroesDown(); }
  }
}

// --- Guziec Dwa Kły (boss w Ruinach Zamku): olbrzymia maczuga, uderzenie w ziemię i rzut kamieniami
var TITAN_REACH = 132, TITAN_ARC = 1.5, TITAN_SLAM = 128;
function roofRocks(n) { // kamienie spadają z sufitu: po jednym na każdego bohatera, reszta gdzie popadnie
  for (var i = 0; i < n; i++) {
    var p = players[i], onP = p && !p.down, x = onP ? p.x + rand(-14, 14) : rand(ARENA.x0 + 40, ARENA.x1 - 40), y = onP ? p.y + rand(-14, 14) : rand(ARENA.y0 + 40, ARENA.y1 - 30), t = 1.15 + (onP ? 0 : rand(0, 1));
    hazards.push({ kind: 'boulder', roof: true, x: x, y: y, r: 38, t: t, max: t, done: false, v: Math.random() });
  }
}
var WH_REACH = 122, WH_ARC = 2.6, WH_SMASH_OFF = 58, WH_SMASH_R = 72;


// Ciało Pradawnego Węża: kółka ciągnięte za głową. W każde można trafić.
var SERPENT_TAIL = 105, SERPENT_SEGS = 15, VENOM_LIFE = 8;
function segR(i) { return i < 3 ? 25 + i : 28 - (i - 2) * 1.75; }
function updateBody(e) {
  var i, px = e.x, py = e.y, gap = 19;
  if (!e.body) { e.body = []; for (i = 0; i < SERPENT_SEGS; i++) e.body.push({ x: e.x - Math.cos(e.face) * gap * (i + 1), y: e.y - Math.sin(e.face) * gap * (i + 1) }); }
  for (i = 0; i < e.body.length; i++) {
    var b = e.body[i], dx = b.x - px, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > gap) { b.x = px + dx / d * gap; b.y = py + dy / d * gap; }
    b.x = clamp(b.x, ARENA.x0 + 10, ARENA.x1 - 10); b.y = clamp(b.y, ARENA.y0 + 10, ARENA.y1 - 10);
    px = b.x; py = b.y;
  }
}
// Część wroga najbliżej punktu (zwykły wróg ma tylko jedną)
function nearPart(e, x, y) {
  var bestB = e, br = e.r, bd = Math.sqrt(dist2(x, y, e.x, e.y)) - e.r;
  if (e.body) for (var i = 0; i < e.body.length; i++) {
    var sg = e.body[i].r || segR(i), d = Math.sqrt(dist2(x, y, e.body[i].x, e.body[i].y)) - sg;
    if (d < bd) { bd = d; bestB = e.body[i]; br = sg; }
  }
  return { x: bestB.x, y: bestB.y, r: br };
}
// --- Lodowy Smok (boss w Lodowych Kolcach): lodowy oddech, sople z nieba, przelot na drugi koniec; gdzie stąpa, zostaje ślizgawka
var BREATH_REACH = 240, BREATH_ARC = 0.95, FLY_TIME = 1.8, ICE_LIFE = 15;
function dragonLanding(e) { // miejsce lądowania: drugi koniec planszy, nie na kolcu
  var x = 0, y = 0, tr = 0;
  do {
    x = e.x < W / 2 ? rand(ARENA.x1 - 230, ARENA.x1 - 70) : rand(ARENA.x0 + 70, ARENA.x0 + 230);
    y = rand(ARENA.y0 + 80, ARENA.y1 - 60);
  } while (++tr < 30 && blockedAt(x, y, 26));
  e.lx = x; e.ly = y; e.sx = e.x; e.sy = e.y;
}
// Kościany Smok: wachlarz kości, ogon dookoła, zielony ogień spod nóg; w połowie życia rozsypuje się i składa na nowo
var BONE_TAIL = 92;
function updateBoneDragon(e, tgt, d, ux, uy, ta, dt) { // zwraca prędkość chodzenia
  var out = [0, 0], i, n, a;
  if (e.mode === 'heap') { // sterta kości: nie bije i nie można jej zranić
    e.kx = e.ky = 0; e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.6; e.cd = 0.8; SND.roar(); fxShake(8); burst(e.x, e.y, 30, '#efe8d0', 260, 5); }
    return out;
  }
  if (!e.broke && e.hp < e.maxhp / 2) {
    e.broke = true; e.mode = 'heap'; e.modeT = 3.2; SND.slam(); fxShake(12); burst(e.x, e.y, 40, '#efe8d0', 320, 6); shout(e, 1);
    for (i = 0; i < 2 + players.length; i++) { a = i / (2 + players.length) * Math.PI * 2; questSpawn('skeleton', e.x + Math.cos(a) * 95, e.y + Math.sin(a) * 75); }
    return out;
  }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 3.5);
    if (d > 110) out = [ux * e.speed, uy * e.speed];
    e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++; e.atk = d < BONE_TAIL + 45 ? 'tail' : e.atkN % 2 ? 'bones' : 'fire';
      e.mode = 'wind'; e.modeT = e.atk === 'tail' ? 0.75 : 0.65; SND.roar();
    }
  } else if (e.mode === 'wind') {
    if (e.modeT > 0.2) turnTo(e, ta, dt, 5);
    e.modeT -= dt;
    if (e.modeT <= 0) {
      if (e.atk === 'tail') { // obrót: ogon trafia wszystkich dookoła
        e.tailT = 0.35; SND.slam(); fxShake(6);
        for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < (e.r + BONE_TAIL) * (e.r + BONE_TAIL)) hurtPlayer(players[i], 1, e.x, e.y);
      } else if (e.atk === 'bones') { // wachlarz kości
        n = diff >= 3 ? 9 : 7;
        for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.2; shoot(e.x + Math.cos(a) * e.r, e.y - 10 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 215, 'bone', 1); }
        SND.shoot();
      } else { // zielony ogień: pod każdym bohaterem i kilka obok
        n = 2 + players.length + (diff >= 3 ? 2 : 0);
        for (i = 0; i < n; i++) {
          var hp = i < players.length ? players[i] : null;
          if (hp && hp.down) continue;
          hazards.push({ kind: 'soul', x: hp ? hp.x : clamp(tgt.x + rand(-180, 180), ARENA.x0 + 30, ARENA.x1 - 30), y: hp ? hp.y : clamp(tgt.y + rand(-120, 120), ARENA.y0 + 30, ARENA.y1 - 20), r: 32, t: 0.95 + i * 0.1, max: 0.95 + i * 0.1, done: false });
        }
        SND.spell();
      }
      e.mode = 'rest'; e.modeT = 0.5; e.cd = rand(1.2, 2);
    }
  } else {
    e.modeT -= dt;
    if (e.modeT <= 0) e.mode = 'walk';
  }
  if (e.tailT > 0) e.tailT -= dt;
  return out;
}
function updateIceDragon(e, tgt, d, ux, uy, ta, dt) { // zwraca prędkość chodzenia
  var out = [0, 0], i, n;
  if (e.mode !== 'fly') { e.iceT = (e.iceT || 0) - dt; if (e.iceT <= 0) { e.iceT = 0.7; iceFloor(e.x, e.y + e.r * 0.5, 50); } }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 3.5);
    if (d > 150) out = [ux * e.speed, uy * e.speed];
    else out = [-uy * e.orbit * e.speed * 0.6, ux * e.orbit * e.speed * 0.6];
    e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++;
      e.atk = e.atkN % 4 === 3 ? 'fly' : (d < BREATH_REACH && e.atkN % 2 ? 'breath' : 'icicles');
      e.mode = 'wind'; e.modeT = e.atk === 'fly' ? 0.6 : 0.85; SND.roar();
    }
  } else if (e.mode === 'wind') {
    if (e.modeT > 0.25) turnTo(e, ta, dt, 5);
    e.modeT -= dt;
    if (e.modeT <= 0) {
      if (e.atk === 'fly') { dragonLanding(e); e.mode = 'fly'; e.modeT = FLY_TIME; e.air = true; e.face = Math.atan2(e.ly - e.y, e.lx - e.x); SND.screech(); burst(e.x, e.y, 22, '#e6f8ff', 240, 5); }
      else if (e.atk === 'breath') { e.mode = 'breath'; e.modeT = 1.1; SND.magic(); }
      else { // sople: po jednym na każdego bohatera i kilka obok
        n = (diff >= 3 ? 5 : 3) + players.length;
        for (i = 0; i < n; i++) {
          var hp = i < players.length ? players[i] : null;
          if (hp && hp.down) continue;
          var hx = hp ? hp.x : clamp(tgt.x + rand(-190, 190), ARENA.x0 + 30, ARENA.x1 - 30), hy = hp ? hp.y : clamp(tgt.y + rand(-130, 130), ARENA.y0 + 30, ARENA.y1 - 20);
          hazards.push({ kind: 'icicle', x: hx, y: hy, r: 30, t: 0.95 + i * 0.1, max: 0.95 + i * 0.1, done: false });
        }
        SND.spell(); e.mode = 'rest'; e.modeT = 0.5; e.cd = rand(1.3, 2.1);
      }
    }
  } else if (e.mode === 'breath') {
    turnTo(e, ta, dt, 0.9);
    e.modeT -= dt;
    var mx = e.x + Math.cos(e.face) * e.r * 0.8, my = e.y - 14 + Math.sin(e.face) * e.r * 0.8;
    if (Math.random() < dt * 60) { var pa = e.face + rand(-0.45, 0.45), pv = rand(220, 380); addParticle({ x: mx, y: my, vx: Math.cos(pa) * pv, vy: Math.sin(pa) * pv, life: 0.6, max: 0.6, col: Math.random() < 0.5 ? '#ffffff' : '#a8e4ff', size: rand(3, 7) }); }
    for (i = 0; i < players.length; i++) {
      var p = players[i], pd = Math.sqrt(dist2(e.x, e.y, p.x, p.y));
      if (p.down || pd > BREATH_REACH + p.r * 0.5 || Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.face)) > BREATH_ARC / 2 || spikeBetween(e.x, e.y, p.x, p.y)) continue;
      iceHit(p, 1, e.x, e.y, 1.7);
    }
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.45; e.cd = rand(1.3, 2.1); }
  } else if (e.mode === 'fly') { // leci nad planszą: nie można go trafić
    e.modeT -= dt;
    var k = clamp(1 - e.modeT / FLY_TIME, 0, 1), kk = k * k * (3 - 2 * k);
    e.x = e.sx + (e.lx - e.sx) * kk; e.y = e.sy + (e.ly - e.sy) * kk; e.kx = e.ky = 0;
    if (e.modeT <= 0) {
      e.air = false; e.mode = 'rest'; e.modeT = 0.7; e.cd = rand(1, 1.7);
      iceFloor(e.x, e.y, 95); fxShake(10); SND.slam(); burst(e.x, e.y + 10, 30, '#d8f4ff', 300, 6);
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < 88 * 88) iceHit(players[i], 1, e.x, e.y, 0);
    }
  } else {
    e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'walk'; if (Math.random() < 0.4) e.orbit = -e.orbit; }
  }
  return out;
}
// Lisz: trzyma się z daleka; zielone dusze spod nóg, wachlarz czarów, wskrzeszanie umarłych, a zaskoczony z bliska znika
function clearSpot(tgt, d0, d1, r) { // wolne miejsce w odległości d0..d1 od celu
  var x, y, n = 0;
  do { var a = rand(0, Math.PI * 2), d = rand(d0, d1); x = clamp(tgt.x + Math.cos(a) * d, ARENA.x0 + r, ARENA.x1 - r); y = clamp(tgt.y + Math.sin(a) * d, ARENA.y0 + r, ARENA.y1 - r); } while (++n < 40 && (blockedAt(x, y, r) || dist2(x, y, tgt.x, tgt.y) < d0 * d0 * 0.8));
  return [x, y];
}
function underHeroes(kind, tgt, extra, r, t0) { // ostrzeżenia pod każdym bohaterem i kilka obok
  for (var i = 0; i < players.length + extra; i++) {
    var hp = i < players.length ? players[i] : null;
    if (hp && hp.down) continue;
    hazards.push({ kind: kind, x: hp ? hp.x : clamp(tgt.x + rand(-190, 190), ARENA.x0 + 30, ARENA.x1 - 30), y: hp ? hp.y : clamp(tgt.y + rand(-130, 130), ARENA.y0 + 30, ARENA.y1 - 20), r: r, t: t0 + i * 0.1, max: t0 + i * 0.1, done: false });
  }
}
function bossHelp(e, types, n) { // sługi dookoła bossa, ale nigdy za dużo naraz
  n = Math.min(n, 3 + players.length * 3 - (enemies.length - 1) - marks.length);
  for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 + 0.4; questSpawn(types[i % types.length], e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 80); }
}
// Dżinn z Oazy: na górze krokodyl, na dole wir dymu. Na zmianę magia ognia i wody, z bliska kłapie paszczą, a przyciśnięty znika w dymie
function updateDjinn(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, S, p, rage = e.hp < e.maxhp / 2;
  e.blinkCd = (e.blinkCd === undefined ? 3 : e.blinkCd) - dt; e.biteCd = (e.biteCd || 0) - dt;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['snake', 'gecko'], 1 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 6); e.cd -= dt;
    if (e.biteCd <= 0 && d < e.r + tgt.r + 30 && !tgt.nav) { e.mode = 'bite'; e.modeT = 0.5; e.biteCd = 2.2; return [0, 0]; }
    if (d < 110 && e.blinkCd <= 0) {
      burst(e.x, e.y, 26, '#9fe8e0', 230, 6); S = clearSpot(tgt, 200, 320, e.r + 6); e.x = S[0]; e.y = S[1]; e.kx = e.ky = 0; burst(e.x, e.y, 26, '#9fe8e0', 230, 6);
      e.blinkCd = rage ? 4 : 6; e.cd = Math.max(e.cd, 0.6); SND.magic(); return [0, 0];
    }
    if (e.cd <= 0) { e.atkN++; e.atk = ['fire', 'geysers', 'flames', 'wave'][e.atkN % 4]; e.mode = 'wind'; e.modeT = 0.75; SND.magic(); return [0, 0]; }
    return d > 250 ? [ux * e.speed, uy * e.speed] : d < 160 ? [-ux * e.speed, -uy * e.speed] : [-uy * e.speed * 0.7 * e.orbit, ux * e.speed * 0.7 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'bite') {
    if (e.modeT <= 0) {
      for (i = 0; i < players.length; i++) { p = players[i]; n = e.r + p.r + DJINN_BITE; if (!p.down && dist2(p.x, p.y, e.x, e.y) < n * n) { a = p.hp; hurtPlayer(p, 1, e.x, e.y); if (p.hp < a) knockDown(p, e.x, e.y); } }
      burst(e.x, e.y, 16, '#6fbf6a', 230, 5); fxShake(5); SND.slam(); e.mode = 'rest'; e.modeT = 0.45;
    }
  } else if (e.mode === 'wind') {
    turnTo(e, ta, dt, 6);
    if (e.modeT <= 0) {
      if (e.atk === 'fire') { fireBolts(e, rage ? 7 : 5, 0.2, 240); SND.fireShot(); }
      else if (e.atk === 'geysers') { underHeroes('geyser', tgt, 2 + (rage ? 2 : 0), 40, 0.95); SND.splash(); }
      else if (e.atk === 'flames') { underHeroes('flame', tgt, 3 + (rage ? 2 : 0), 36, 0.9); SND.spell(); }
      else { n = 12 + (rage ? 4 : 0); for (i = 0; i < n; i++) { a = i / n * Math.PI * 2 + e.t; shoot(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 165, 'water', 1); } SND.splash(); } // pierścień wody
      e.mode = 'rest'; e.modeT = 0.4; e.cd = rage ? rand(0.9, 1.5) : rand(1.4, 2.2); if (Math.random() < 0.4) e.orbit = -e.orbit;
    }
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
var DJINN_BITE = 30;
// Irbis: trzyma się z daleka, na zmianę przyspiesza swoich i zdmuchuje bohaterów, którzy podejdą za blisko
var GUST_R = 185, GUST_ARC = 0.75, HASTE_R = 280, HASTE_TIME = 5;
function updateIrbis(e, tgt, d, ux, uy, ta, dt) {
  var i, o, p, a, n = 0;
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 8); e.cd -= dt;
    if (e.cd <= 0) {
      for (i = 0; i < enemies.length; i++) { o = enemies[i]; if (o !== e && alive(o) && !(o.hasteT > 1) && dist2(o.x, o.y, e.x, e.y) < HASTE_R * HASTE_R) n++; }
      e.atk = d < GUST_R - 15 && !tgt.fake ? 'gust' : n ? 'haste' : ''; if (e.atk) { e.mode = 'wind'; e.modeT = 0.6; SND.magic(); return [0, 0]; }
    }
    return d > 270 ? [ux * e.speed, uy * e.speed] : d < 150 ? [-ux * e.speed, -uy * e.speed] : [-uy * e.speed * 0.6 * e.orbit, ux * e.speed * 0.6 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.atk === 'gust') turnTo(e, ta, dt, 4);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'gust') { // podmuch odpycha, ale nie rani
      for (i = 0; i < players.length; i++) {
        p = players[i]; a = Math.atan2(p.y - e.y, p.x - e.x);
        if (p.down || dodging(p) || p.fit === GOLEM_FIT || dist2(p.x, p.y, e.x, e.y) > (GUST_R + p.r) * (GUST_R + p.r) || Math.abs(angDiff(a, e.face)) > GUST_ARC) continue;
        p.kx = Math.cos(a) * 760; p.ky = Math.sin(a) * 760; addText(p.x, p.y - 34, 'FIUUU!', '#d8fff4', 15);
      }
      for (i = 0; i < 16; i++) { a = e.face + rand(-GUST_ARC, GUST_ARC); addParticle({ x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: 0.4, max: 0.4, col: i % 2 ? '#ffffff' : '#bff2e4', size: 5 }); }
      SND.dash();
    } else {
      for (i = 0; i < enemies.length; i++) { o = enemies[i]; if (o !== e && alive(o) && dist2(o.x, o.y, e.x, e.y) < HASTE_R * HASTE_R) { o.hasteT = HASTE_TIME; burst(o.x, o.y, 8, '#d8fff4', 120, 4); } }
      addText(e.x, e.y - e.r - 24, 'SZYBCIEJ!', '#d8fff4', 14); SND.spell();
    }
    e.mode = 'rest'; e.modeT = 0.4; e.cd = rand(2, 3);
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Faraon: promienie słońca pod nogami bohaterów, budzenie mumii i wachlarz albo pierścień słonecznych kul; przyciśnięty rozsypuje się w piasek
function updatePharaoh(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, S, rage = e.hp < e.maxhp / 2;
  e.blinkCd = (e.blinkCd === undefined ? 2.5 : e.blinkCd) - dt;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['hippo', 'scarab', 'scarab'], 2 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 5);
    if (d < 100 && e.blinkCd <= 0) {
      burst(e.x, e.y, 30, '#e8c67a', 220, 6); S = clearSpot(tgt, 210, 330, e.r + 6); e.x = S[0]; e.y = S[1]; e.kx = e.ky = 0; burst(e.x, e.y, 30, '#e8c67a', 220, 6);
      e.blinkCd = rage ? 4.5 : 6.5; e.cd = Math.max(e.cd, 0.6); SND.magic(); return [0, 0];
    }
    e.cd -= dt;
    if (e.cd <= 0) { e.atkN++; e.atk = ['sun', 'bolts', 'raise', 'ring'][e.atkN % 4]; e.mode = 'wind'; e.modeT = e.atk === 'raise' ? 1 : 0.75; if (e.atk === 'raise') { shout(e, 1); SND.spell(); } else SND.magic(); return [0, 0]; }
    return d > 250 ? [ux * e.speed, uy * e.speed] : d < 160 ? [-ux * e.speed, -uy * e.speed] : [-uy * e.speed * 0.6 * e.orbit, ux * e.speed * 0.6 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    turnTo(e, ta, dt, 6);
    if (e.modeT <= 0) {
      if (e.atk === 'sun') { underHeroes('sun', tgt, 3 + (rage ? 2 : 0) + (diff >= 3 ? 1 : 0), 38, 0.95); SND.spell(); }
      else if (e.atk === 'raise') bossHelp(e, ['mummy', 'scarab'], 2 + players.length);
      else { n = e.atk === 'ring' ? 12 + (rage ? 4 : 0) : rage ? 7 : 5; for (i = 0; i < n; i++) { a = e.atk === 'ring' ? i / n * Math.PI * 2 + e.t : e.face + (i - (n - 1) / 2) * 0.22; shoot(e.x + Math.cos(a) * e.r, e.y - 6 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), e.atk === 'ring' ? 165 : 225, 'sunball', 1); } SND.fireShot(); }
      e.mode = 'rest'; e.modeT = 0.5; e.cd = rage ? rand(0.9, 1.5) : rand(1.4, 2.2); if (Math.random() < 0.4) e.orbit = -e.orbit;
    }
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Złoty Golem: z bliska wali w ziemię, z daleka sypie monetami albo zwija się w kulę i toczy, odbijając od ścian; potem kręci mu się w głowie
var GOLD_SLAM = 84, ROLL_SPEED = 345, ROLL_TIME = 2.7, DIZZY_TIME = 2;
function updateGoldGolem(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, p, h, r, rage = e.hp < e.maxhp / 2;
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 4); e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++; e.atk = d < e.r + 70 && e.atkN % 3 ? 'slam' : ['roll', 'coins', rage ? 'roll' : 'coins'][e.atkN % 3];
      e.mode = 'wind'; e.modeT = e.atk === 'coins' ? 0.6 : 0.8; if (e.atk === 'roll') shout(e, 1); SND.roar();
    }
    return d > e.r + tgt.r + 12 ? [ux * e.speed, uy * e.speed] : [0, 0];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.modeT > 0.2) turnTo(e, ta, dt, 5);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'roll') { e.mode = 'roll'; e.modeT = ROLL_TIME + (rage ? 0.8 : 0); e.vx = Math.cos(e.face); e.vy = Math.sin(e.face); e.blockT = 0; SND.dash(); return [0, 0]; }
    if (e.atk === 'slam') {
      r = e.r + GOLD_SLAM; for (i = 0; i < players.length; i++) { p = players[i]; if (!p.down && dist2(e.x, e.y, p.x, p.y) < r * r) { h = p.hp; hurtPlayer(p, 1, e.x, e.y); if (p.hp < h) knockDown(p, e.x, e.y); } }
      burst(e.x, e.y + 12, 30, '#ffd84a', 280, 6); fxShake(10); SND.slam();
    } else { n = rage ? 9 : 7; for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.2; shoot(e.x + Math.cos(a) * e.r, e.y - 8 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 235, 'coin', 1); } SND.toss(); }
    e.mode = 'rest'; e.modeT = 0.5; e.cd = rage ? rand(0.8, 1.3) : rand(1.2, 2);
  } else if (e.mode === 'roll') {
    e.kx = e.ky = 0; n = ROLL_SPEED * (rage ? 1.15 : 1) * dt;
    if (e.x + e.vx * n < ARENA.x0 + e.r && e.vx < 0 || e.x + e.vx * n > ARENA.x1 - e.r && e.vx > 0) { e.vx = -e.vx; fxShake(5); SND.block(); burst(e.x, e.y, 10, '#ffd84a', 200, 4); }
    if (e.y + e.vy * n < ARENA.y0 + e.r && e.vy < 0 || e.y + e.vy * n > ARENA.y1 - e.r && e.vy > 0) { e.vy = -e.vy; fxShake(5); SND.block(); burst(e.x, e.y, 10, '#ffd84a', 200, 4); }
    e.bump = (e.bump || 0) - dt;
    if (e.bump <= 0 && blockedAt(e.x + e.vx * n * 2, e.y + e.vy * n * 2, e.r)) { if (blockedAt(e.x + e.vx * n * 2, e.y, e.r)) e.vx = -e.vx; else e.vy = -e.vy; e.bump = 0.25; fxShake(4); SND.block(); } // odbija się od kolumn i skrzyń
    for (i = 0; i < players.length; i++) { p = players[i]; r = e.r + p.r + 2; if (!p.down && dist2(e.x, e.y, p.x, p.y) < r * r) { h = p.hp; hurtPlayer(p, 1, e.x, e.y); if (p.hp < h) knockDown(p, e.x, e.y, 1.5); } }
    if (e.modeT <= 0) { e.mode = 'dizzy'; e.modeT = DIZZY_TIME; addText(e.x, e.y - e.r - 26, 'KRĘCI MU SIĘ W GŁOWIE!', '#ffe066', 15); return [0, 0]; }
    a = ROLL_SPEED * (rage ? 1.15 : 1); return [e.vx * a, e.vy * a];
  } else if (e.modeT <= 0) { if (e.mode === 'dizzy') e.cd = rand(0.6, 1.2); e.mode = 'walk'; }
  return [0, 0];
}
// Zielony Smok z Orlej Perci: trzyma się prawej strony, pluje jadem, zieje zielonym ogniem i szarżuje przez całą planszę
var GDR_REACH = 330, GDR_ARC = 0.7, GDR_LANE = 46;
function updateGreenDragon(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, p, r, rage = e.hp < e.maxhp / 2, hx = ARENA.x1 - 140, hy;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['falcon', 'owl'], 1 + players.length); }
  function glide(x, y, v) { var gx = x - e.x, gy = y - e.y, g = Math.sqrt(gx * gx + gy * gy) || 1, m = Math.min(1, g / 60) * v; return [gx / g * m, gy / g * m]; }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 5); e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++; e.atk = ['balls', 'charge', 'balls', 'breath'][e.atkN % 4]; e.mode = 'wind'; e.modeT = e.atk === 'charge' ? 1 : 0.75; e.ly = clamp(tgt.y, ARENA.y0 + e.r + 20, ARENA.y1 - e.r - 20);
      SND.roar(); return [0, 0];
    }
    return glide(hx, clamp(tgt.y + Math.sin(e.t * 1.1) * 80, ARENA.y0 + e.r + 30, ARENA.y1 - 120), e.speed);
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.atk === 'charge') { e.face = Math.PI; if (e.modeT > 0) return [0, clamp((e.ly - e.y) * 6, -260, 260)]; e.mode = 'charge'; e.modeT = 3; e.diveHit = []; SND.screech(); return [0, 0]; }
    turnTo(e, ta, dt, 6);
    if (e.modeT > 0) return e.atk === 'breath' ? glide(Math.max(tgt.x + 210, ARENA.x0 + 260), tgt.y, 190) : [0, 0];
    if (e.atk === 'breath') { e.mode = 'breath'; e.modeT = rage ? 1.9 : 1.5; e.tickT = 0; SND.fireShot(); return [0, 0]; }
    n = (rage ? 5 : 3) + (diff >= 3 ? 2 : 0);
    for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.2; shoot(e.x + Math.cos(a) * (e.r + 10), e.y - 10 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 235, 'poison', 1); }
    SND.spell(); e.mode = 'rest'; e.modeT = 0.45; e.cd = rage ? rand(0.8, 1.3) : rand(1.2, 1.9);
  } else if (e.mode === 'charge') { // leci prosto w lewo pasem, który było widać wcześniej
    e.kx = e.ky = 0; e.face = Math.PI;
    for (i = 0; i < players.length; i++) { p = players[i]; r = GDR_LANE + p.r * 0.4; if (!p.down && e.diveHit.indexOf(p) < 0 && Math.abs(p.x - e.x) < e.r + p.r && Math.abs(p.y - e.y) < r) { e.diveHit.push(p); hurtPlayer(p, 2, e.x + 10, e.y); } }
    if (e.x < ARENA.x0 + e.r + 12 || e.modeT <= 0) { e.mode = 'back'; e.modeT = 4; return [0, 0]; }
    return [-560, 0];
  } else if (e.mode === 'back') { // wraca górą na swoje miejsce
    e.face = 0; hy = ARENA.y0 + e.r + 14;
    if (e.x > hx - 40 || e.modeT <= 0) { e.mode = 'walk'; e.cd = rage ? rand(0.6, 1.1) : rand(1, 1.6); return [0, 0]; }
    return [330, clamp((hy - e.y) * 3, -240, 240)];
  } else if (e.mode === 'breath') {
    turnTo(e, ta, dt, 1.1); e.tickT -= dt;
    a = e.face + rand(-GDR_ARC / 2, GDR_ARC / 2); addParticle({ x: e.x + Math.cos(a) * e.r, y: e.y - 8 + Math.sin(a) * e.r, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, life: 0.5, max: 0.5, col: Math.random() < 0.5 ? '#a8ff5a' : '#4fd04a', size: 8 });
    if (e.tickT <= 0) {
      e.tickT = 0.25;
      for (i = 0; i < players.length; i++) { p = players[i]; r = GDR_REACH + p.r * 0.5; if (!p.down && dist2(p.x, p.y, e.x, e.y) < r * r && Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.face)) < GDR_ARC / 2 + 0.06) hurtPlayer(p, 1, e.x, e.y); }
    }
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.8; e.cd = rage ? rand(0.9, 1.4) : rand(1.4, 2.1); }
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Skorpena: pół kobieta, pół wąż. Z bliska tnie czterema mieczami po kolei albo wiruje, z daleka rzuca ostrzami i sunie do ataku
var SKO_CUT = 66, SKO_ARC = 1.7, SKO_WHIRL = 74, SKO_DASH = 300;
function updateSkorpena(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, p, r, h, w, rage = e.hp < e.maxhp / 2;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['gargoyle'], 1 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 5); e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++; e.atk = d < e.r + tgt.r + 62 ? (e.atkN % 3 ? 'cuts' : 'whirl') : (e.farN = (e.farN || 0) + 1) % 2 ? 'blades' : 'dash'; // z daleka na zmianę
      e.mode = 'wind'; e.modeT = e.atk === 'cuts' ? 0.55 : 0.8; if (e.atk === 'whirl') shout(e, 2); SND.roar(); return [0, 0];
    }
    w = Math.sin(e.t * 3) * 0.6; // pełznie zygzakiem
    return d > e.r + tgt.r + 30 ? [(ux - uy * w) * e.speed, (uy + ux * w) * e.speed] : [0, 0];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.modeT > 0.2 || e.atk === 'whirl') turnTo(e, ta, dt, 6);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'cuts') { e.mode = 'cuts'; e.modeT = 0; e.combo = rage ? 6 : 4; return [0, 0]; }
    if (e.atk === 'whirl') { e.mode = 'whirl'; e.modeT = rage ? 2.2 : 1.6; e.tickT = 0; SND.spin(); return [0, 0]; }
    if (e.atk === 'dash') { e.mode = 'dash'; e.modeT = 0.62; e.vx = Math.cos(e.face); e.vy = Math.sin(e.face); e.diveHit = []; SND.dash(); return [0, 0]; }
    n = rage ? 8 : 4; for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * (rage ? 0.2 : 0.24); shoot(e.x + Math.cos(a) * e.r, e.y - 10 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 265, 'sabre', 1); }
    SND.toss(); e.mode = 'rest'; e.modeT = 0.5; e.cd = rage ? rand(0.7, 1.2) : rand(1.1, 1.8);
  } else if (e.mode === 'cuts') { // miecz za mieczem, krok za krokiem
    turnTo(e, ta, dt, 3);
    if (e.modeT <= 0) {
      if (e.combo-- <= 0) { e.mode = 'rest'; e.modeT = 0.8; e.cd = rage ? rand(0.6, 1) : rand(1, 1.6); return [0, 0]; }
      e.modeT = 0.26; enemyStrike(e, e.r + SKO_CUT, SKO_ARC); SND.enemySwing();
    }
    return d > e.r + tgt.r + 8 ? [Math.cos(e.face) * 95, Math.sin(e.face) * 95] : [0, 0];
  } else if (e.mode === 'whirl') {
    e.face += dt * 13; e.tickT -= dt;
    if (e.tickT <= 0) { e.tickT = 0.3; SND.enemySwing(); r = e.r + SKO_WHIRL; for (i = 0; i < players.length; i++) { p = players[i]; if (!p.down && dist2(p.x, p.y, e.x, e.y) < (r + p.r * 0.4) * (r + p.r * 0.4)) hurtPlayer(p, 1, e.x, e.y); } }
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 1.2; e.cd = rand(0.5, 1); addText(e.x, e.y - e.r - 40, 'ZMĘCZYŁA SIĘ!', '#ffe066', 15); }
    return [ux * 125, uy * 125];
  } else if (e.mode === 'dash') {
    e.kx = e.ky = 0;
    for (i = 0; i < players.length; i++) { p = players[i]; r = e.r + p.r + 6; if (!p.down && e.diveHit.indexOf(p) < 0 && dist2(e.x, e.y, p.x, p.y) < r * r) { e.diveHit.push(p); h = p.hp; hurtPlayer(p, 1, e.x, e.y); if (p.hp < h) knockDown(p, e.x, e.y, 1.5); } }
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.5; e.cd = rand(0.4, 0.9); return [0, 0]; }
    return [e.vx * SKO_DASH / 0.62, e.vy * SKO_DASH / 0.62];
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
function updateLich(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, S, rage = e.hp < e.maxhp / 2;
  e.blinkCd = (e.blinkCd === undefined ? 2 : e.blinkCd) - dt;
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 5);
    if (d < 105 && e.blinkCd <= 0) { // za blisko: znika i pojawia się gdzie indziej
      burst(e.x, e.y - 10, 26, '#7dff9a', 230, 5); S = clearSpot(tgt, 210, 330, e.r + 6); e.x = S[0]; e.y = S[1]; e.kx = e.ky = 0; burst(e.x, e.y - 10, 26, '#7dff9a', 230, 5);
      e.blinkCd = rage ? 4 : 6; e.cd = Math.max(e.cd, 0.6); SND.magic(); return [0, 0];
    }
    e.cd -= dt;
    if (e.cd <= 0) { e.atkN++; e.atk = ['raise', 'souls', 'bolts'][e.atkN % 3]; e.mode = 'wind'; e.modeT = e.atk === 'raise' ? 1 : 0.7; if (e.atk === 'raise') { shout(e, 1); SND.spell(); } }
    return d > 260 ? [ux * e.speed, uy * e.speed] : d < 170 ? [-ux * e.speed, -uy * e.speed] : [-uy * e.speed * 0.6 * e.orbit, ux * e.speed * 0.6 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    turnTo(e, ta, dt, 6);
    if (e.modeT <= 0) {
      if (e.atk === 'souls') { underHeroes('soul', tgt, 2 + (rage ? 2 : 0) + (diff >= 3 ? 2 : 0), 32, 0.95); SND.spell(); }
      else if (e.atk === 'bolts') { n = rage ? 7 : 5; for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.24; shoot(e.x + Math.cos(a) * e.r, e.y - 12 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 205, 'ghost', 1); } SND.magic(); }
      else bossHelp(e, ['zombie', 'skeleton'], 2 + players.length);
      e.mode = 'rest'; e.modeT = 0.5; e.cd = rage ? rand(0.9, 1.5) : rand(1.4, 2.2);
    }
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Kątnik Domowy „Pampa”: rozrzuca sieci, tupie odnóżami dookoła i skacze na bohatera
var PAMPA_STOMP = 82, PAMPA_LAND = 88, PAMPA_FLY = 0.62;
function updatePampa(e, tgt, d, ux, uy, ta, dt) {
  var i, n, a, k, sw;
  if (!e.broke && e.hp < e.maxhp / 2) { e.broke = true; shout(e, 1); bossHelp(e, ['spider'], 2 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 5); e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++; e.atk = d < e.r + 75 ? 'stomp' : e.atkN % 2 ? 'web' : 'jump';
      e.mode = 'wind'; e.modeT = { stomp: 0.6, web: 0.55, jump: 0.75 }[e.atk]; SND.screech();
      if (e.atk === 'jump') { e.lx = clamp(tgt.x, ARENA.x0 + e.r, ARENA.x1 - e.r); e.ly = clamp(tgt.y, ARENA.y0 + e.r, ARENA.y1 - e.r); }
    }
    sw = Math.sin(e.t * 5) * 0.35;
    return d > e.r + tgt.r + 14 ? [(ux - uy * sw) * e.speed, (uy + ux * sw) * e.speed] : [0, 0];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.atk === 'web') turnTo(e, ta, dt, 5);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'jump') { e.mode = 'leap'; e.modeT = PAMPA_FLY; e.air = true; e.sx = e.x; e.sy = e.y; SND.dash(); return [0, 0]; }
    if (e.atk === 'stomp') {
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < (e.r + PAMPA_STOMP) * (e.r + PAMPA_STOMP)) hurtPlayer(players[i], 1, e.x, e.y);
      burst(e.x, e.y + 10, 26, '#8a7a5a', 260, 5); fxShake(8); SND.slam();
    } else {
      n = e.broke ? 5 : 3; for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.3; webShot(e, a, 270); } SND.toss();
    }
    e.mode = 'rest'; e.modeT = 0.4; e.cd = e.broke ? rand(0.7, 1.2) : rand(1.1, 1.8);
  } else if (e.mode === 'leap') { // w powietrzu nie można go trafić
    k = clamp(1 - e.modeT / PAMPA_FLY, 0, 1); e.x = e.sx + (e.lx - e.sx) * k; e.y = e.sy + (e.ly - e.sy) * k; e.kx = e.ky = 0;
    if (e.modeT <= 0) {
      e.air = false; e.mode = 'rest'; e.modeT = 0.75; e.cd = rand(0.8, 1.5);
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < PAMPA_LAND * PAMPA_LAND) hurtPlayer(players[i], 2, e.x, e.y);
      burst(e.x, e.y + 10, 34, '#8a7a5a', 300, 6); fxShake(12); SND.slam();
    }
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Wiedźma Kaczka: znika i pojawia się gdzie indziej, odskakuje od ciosów, zamienia w żabki, oplata korzeniami, wysyła pszczoły, a z bliska bije kijem
var FROG_TIME = 4, ROOT_TIME = 2.2, STICK_TIME = 1.8, STICK_REACH = 46, HOP_TIME = 0.3;
function witchDodge(e, p) { // cios z bliska: odskok, ale nie w trakcie czaru ani zamachu i nie za często
  if (e.mode === 'hop' || e.mode === 'gone') return true;
  if (e.mode === 'wind' || e.mode === 'strike' || e.hopCd > 0 || dist2(e.x, e.y, p.x, p.y) > 130 * 130) return false;
  var a0 = Math.atan2(e.y - p.y, e.x - p.x), T = [0, 0.8, -0.8, 1.6, -1.6], i, x, y, best = null, bd = -1;
  for (i = 0; i < T.length; i++) { // tam, gdzie jest najwięcej miejsca
    x = clamp(e.x + Math.cos(a0 + T[i]) * 125, ARENA.x0 + 24, ARENA.x1 - 24); y = clamp(e.y + Math.sin(a0 + T[i]) * 125, ARENA.y0 + 30, ARENA.y1 - 24);
    if (blockedAt(x, y, e.r + 4)) continue;
    var q = dist2(x, y, p.x, p.y); if (q > bd * 1.15) { bd = q; best = [x, y]; }
  }
  if (!best || bd < 80 * 80) return false;
  e.mode = 'hop'; e.modeT = HOP_TIME; e.air = true; e.sx = e.x; e.sy = e.y; e.lx = best[0]; e.ly = best[1]; e.kx = e.ky = 0; e.hopCd = diff >= 3 ? 1.7 : 2.4;
  addText(e.x, e.y - 46, 'KWA!', '#ffe066', 15); SND.dash();
  return true;
}
function frogHit(p) { // zamiana w żabkę: skacze, ale nie walczy
  if (p.npc || p.down || p.inv > 0 || dodging(p) || p.frogT > 0 || p.frogImm > 0) return;
  p.frogT = FROG_TIME; p.frogImm = FROG_TIME + 3; p.atkT = p.spT = p.guardT = p.castT = 0; p.rootT = 0;
  burst(p.x, p.y - 8, 26, '#8aff6a', 200, 5); addText(p.x, p.y - 40, 'KUM!', '#a8ff7a', 18); SND.magic();
}
function rootHit(p) { // korzenie trzymają w miejscu; przyciski szybciej je zrywają
  if (p.npc || p.down || p.inv > 0 || dodging(p)) return;
  p.rootT = ROOT_TIME; p.rootK = ''; p.kx = p.ky = 0; addText(p.x, p.y - 38, 'KORZENIE!', '#c8a060', 15); SND.wood();
}
function witchVanish(e) { e.mode = 'gone'; e.modeT = 0.45; e.air = true; e.casts = 0; e.kx = e.ky = 0; burst(e.x, e.y - 10, 24, '#b98aff', 200, 5); SND.magic(); }
function updateWitch(e, tgt, d, ux, uy, ta, dt) {
  var i, a, k, S, rage = e.hp < e.maxhp / 2;
  e.hopCd = (e.hopCd || 0) - dt; e.stickCd = (e.stickCd || 0) - dt; e.goneCd = (e.goneCd === undefined ? 4 : e.goneCd) - dt;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['capling', 'capknight'], 1 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 8); e.cd -= dt;
    if (e.stickCd <= 0 && d < e.r + tgt.r + 32) { e.atk = 'stick'; e.mode = 'wind'; e.modeT = 0.38; return [0, 0]; }
    if (e.goneCd <= 0 || e.casts >= 2) { e.goneCd = rage ? rand(3, 4.5) : rand(4.5, 6.5); witchVanish(e); return [0, 0]; }
    if (e.cd <= 0) { e.atk = ['bees', 'frog', 'roots'][e.atkN % 3]; e.atkN++; e.mode = 'wind'; e.modeT = 0.65; SND.spell(); return [0, 0]; }
    return d > 230 ? [ux * e.speed, uy * e.speed] : d < 120 && e.stickCd > 0 ? [-ux * e.speed * 0.8, -uy * e.speed * 0.8] : [-uy * e.speed * 0.6 * e.orbit, ux * e.speed * 0.6 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    turnTo(e, ta, dt, e.atk === 'stick' ? 4 : 8);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'stick') { e.mode = 'strike'; e.modeT = 0.2; e.stickCd = rand(1, 1.6); enemyStrike(e, e.r + STICK_REACH, 2.1); SND.enemySwing(); return [0, 0]; }
    if (e.atk === 'frog') { for (i = 0; i < players.length; i++) if (!players[i].down && !players[i].npc && !players[i].ally && !players[i].king) { a = Math.atan2(players[i].y - e.y, players[i].x - e.x); shoot(e.x + Math.cos(a) * 24, e.y - 6 + Math.sin(a) * 24, Math.cos(a), Math.sin(a), rage ? 260 : 220, 'frog', 0); } SND.magic(); }
    else if (e.atk === 'roots') { underHeroes('roots', tgt, 2 + (rage ? 2 : 0), 38, 0.95); SND.wood(); }
    else { k = Math.min(4, (rage ? 2 : 1) + Math.floor(players.length / 2)); for (i = 0; i < k; i++) { a = e.face + (i - (k - 1) / 2) * 0.9; shoot(e.x + Math.cos(a) * 24, e.y - 6 + Math.sin(a) * 24, Math.cos(a), Math.sin(a), 150, 'bees', 1); projectiles[projectiles.length - 1].r = 12; } SND.buzz(); }
    e.casts = (e.casts || 0) + 1; e.mode = 'rest'; e.modeT = 0.55; e.cd = rage ? rand(0.8, 1.3) : rand(1.3, 2);
  } else if (e.mode === 'strike') { if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.35; } }
  else if (e.mode === 'hop') { // odskok: w powietrzu nie można jej trafić
    k = clamp(1 - e.modeT / HOP_TIME, 0, 1); e.x = e.sx + (e.lx - e.sx) * k; e.y = e.sy + (e.ly - e.sy) * k; e.kx = e.ky = 0;
    if (e.modeT <= 0) { e.air = false; e.mode = 'walk'; e.cd = Math.min(e.cd, 0.35); }
  } else if (e.mode === 'gone') { // chwilę jej nie ma, potem staje daleko albo tuż przy bohaterze, z kijem w górze
    if (e.modeT <= 0) {
      k = Math.random() < 0.35; S = clearSpot(tgt, k ? 48 : 170, k ? 60 : 320, e.r + 6); e.x = S[0]; e.y = S[1]; e.kx = e.ky = 0; e.air = false; e.face = Math.atan2(tgt.y - e.y, tgt.x - e.x);
      e.mode = 'walk'; e.stickCd = 0.25; e.cd = Math.max(e.cd, k ? 1 : 0.4); burst(e.x, e.y - 10, 24, '#b98aff', 200, 5); SND.magic();
    }
  } else if (e.modeT <= 0) { e.mode = 'walk'; if (Math.random() < 0.4) e.orbit = -e.orbit; }
  return [0, 0];
}
// Królowa Os: krąży bardzo szybko, żądli w locie (potem chwilę odpoczywa nisko nad ziemią), pluje jadem i wysyła roje os
var QUEEN_DIVE = 640, QUEEN_DIVE_T = 0.5;
function updateWaspQueen(e, tgt, d, ux, uy, ta, dt) {
  var i, a, n, p, k, rage = e.hp < e.maxhp / 2;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); bossHelp(e, ['wasp'], 2 + players.length * 2); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 9); e.cd -= dt;
    if (e.cd <= 0) { e.atk = ['sting', 'spit', 'sting', 'swarm'][e.atkN % 4]; e.atkN++; e.dives = rage ? 2 : 1; e.mode = 'wind'; e.modeT = e.atk === 'sting' ? 0.6 : 0.5; SND.buzz(); return [0, 0]; }
    k = d > 230 ? 0.9 : d < 140 ? -0.8 : 0; a = Math.sin(e.t * 4) * 0.5;
    return [(ux * (k + a) - uy * e.orbit) * e.speed, (uy * (k + a) + ux * e.orbit) * e.speed];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.atk !== 'sting' || e.modeT > 0.15) turnTo(e, ta, dt, 10);
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'sting') { e.mode = 'dive'; e.modeT = QUEEN_DIVE_T; e.cx = Math.cos(e.face); e.cy = Math.sin(e.face); e.diveHit = []; SND.dash(); return [0, 0]; }
    if (e.atk === 'spit') { // wachlarz kul jadu, a pod bohaterami trujące kałuże
      n = rage ? 5 : 3; for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.26; shoot(e.x + Math.cos(a) * e.r, e.y - 6 + Math.sin(a) * e.r, Math.cos(a), Math.sin(a), 250, 'poison', 1); }
      for (i = 0; i < players.length; i++) { p = players[i]; if (!p.down) hazards.push({ kind: 'venom', x: clamp(p.x, ARENA.x0 + 40, ARENA.x1 - 40), y: clamp(p.y, ARENA.y0 + 30, ARENA.y1 - 30), r: 30, t: 1 + i * 0.1, max: 1 + i * 0.1, done: false, sx: e.x, sy: e.y - 24 }); }
      SND.shoot(); SND.spell();
    } else { // roje os, jak pszczoły Wiedźmy
      n = Math.min(4, (rage ? 2 : 1) + Math.floor(players.length / 2)); for (i = 0; i < n; i++) { a = e.face + (i - (n - 1) / 2) * 0.9; shoot(e.x + Math.cos(a) * 30, e.y - 6 + Math.sin(a) * 30, Math.cos(a), Math.sin(a), 160, 'wasps', 1); projectiles[projectiles.length - 1].r = 12; }
      SND.buzz();
    }
    e.mode = 'rest'; e.modeT = 0.45; e.cd = rage ? rand(0.7, 1.1) : rand(1.1, 1.7);
  } else if (e.mode === 'dive') {
    for (i = 0; i < players.length; i++) {
      p = players[i]; if (p.down || e.diveHit.indexOf(p) >= 0 || dist2(e.x, e.y, p.x, p.y) > (e.r + p.r + 4) * (e.r + p.r + 4)) continue;
      e.diveHit.push(p);
      if (p.inv <= 0 && shieldBlocks(p, e.x - e.cx * 20, e.y - e.cy * 20)) { showBlock(p, (e.x + p.x) / 2, (e.y + p.y) / 2); e.modeT = 0; break; } // tarcza zatrzymuje ją w miejscu
      hurtPlayer(p, 1, e.x - e.cx * 20, e.y - e.cy * 20);
    }
    if (e.modeT <= 0) { if (--e.dives > 0) { e.mode = 'wind'; e.modeT = 0.4; } else { e.mode = 'rest'; e.modeT = 1.3; e.cd = rand(0.6, 1.2); e.orbit = -e.orbit; } return [0, 0]; }
    return [e.cx * QUEEN_DIVE, e.cy * QUEEN_DIVE];
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
function isSwarm(pr) { return pr.kind === 'bees' || pr.kind === 'wasps'; }
function steerBees(pr, dt) { // rój leci za najbliższym bohaterem; można go odpędzić ciosem
  var best = null, bd = 1e12, i, p, q;
  for (i = 0; i < players.length; i++) {
    p = players[i]; if (p.down) continue; q = dist2(pr.x, pr.y, p.x, p.y); if (q < bd) { bd = q; best = p; }
    if (p.hero && p.atkT > 0 && q < (p.hero.reach + pr.r) * (p.hero.reach + pr.r) && Math.abs(angDiff(Math.atan2(pr.y - p.y, pr.x - p.x), p.face)) < p.hero.arc / 2 + 0.25) { burst(pr.x, pr.y, 14, '#ffd23a', 200, 3); SND.hit(); return true; }
  }
  if (best) { var a = Math.atan2(best.y - pr.y, best.x - pr.x), k = Math.min(1, dt * 2.6); pr.vx += (Math.cos(a) * 150 - pr.vx) * k; pr.vy += (Math.sin(a) * 150 - pr.vy) * k; }
  return false;
}
// ---------------------------------------------------------------------------
// Taktyka wrogów. Rola zależy od rodzaju: mali zachodzą od tyłu i odskakują, zbrojni zasłaniają łuczników,
// łucznicy trzymają się z daleka, a duzi podchodzą po kolei i idą szeroko.
// ---------------------------------------------------------------------------
var ROLES = {};
'grey pig gecko ratthief capling opossum kobold scarab'.split(' ').forEach(function (t) { ROLES[t] = 'small'; });
'gull mosquito wasp falcon gargoyle'.split(' ').forEach(function (t) { ROLES[t] = 'flyer'; });
'blue spearpig boar snake wolf penguin ratblade skeleton perch bream capknight flamingo owl'.split(' ').forEach(function (t) { ROLES[t] = 'melee'; });
'yellow xbow snakebow toad lemming ratarcher bonebow sporer rook jackal cormorant'.split(' ').forEach(function (t) { ROLES[t] = 'archer'; });
'red pelican tusker croc reindeer polarbear golem ratbrute bigcap hippo stonegolem'.split(' ').forEach(function (t) { ROLES[t] = 'big'; });
var SHIELDED = { snake: SHIELD_SNAKE, penguin: SHIELD_SNAKE, ironbadger: SHIELD_SNAKE, blue: 0.35 }; // jak często tarcza zatrzymuje cios z przodu
var FLANK_R = 105, FLANK_WAIT = 3.8, BIG_RING = 172; // z jakiej odległości mali krążą i jak długo; gdzie duzi czekają na swoją kolej
var HOP_LEN = 105, HOP_CHANCE = [0.15, 0.25, 0.35, 0.42, 0.5];
var FALL_TIME = 0.95, FALL_IMM = 4.5, FALL_CHANCE = [0.2, 0.35, 0.5, 0.55, 0.6]; // przewrócenie: ile leży, jak długo potem nic go nie przewróci
var BERSERK_TIME = 9, FLAME_TIME = 9, FLAME_REACH = 105;
function hitDmg(e) { return e.dmg + (e.bersT > 0 && e.dmg < 2 ? 1 : 0); } // berserk: zwykły cios boli bardziej
function behindOf(e, tgt) { return Math.abs(angDiff(Math.atan2(e.y - tgt.y, e.x - tgt.x), tgt.face || 0)) > 1.9; }
function alive(o) { return !o.dead && !(o.spawnT > 0) && !o.toss; }
function hopAway(e, fx, fy, len) { // odskok od punktu (fx, fy) tam, gdzie jest najwięcej miejsca
  if (e.air || e.fixed || e.boat || e.carry || castle || chase || flight || ship || land.boarding) return false;
  var a0 = Math.atan2(e.y - fy, e.x - fx), T = [0, 0.8, -0.8, 1.6, -1.6], i, x, y, q, best = null, bd = -1;
  for (i = 0; i < T.length; i++) {
    x = clamp(e.x + Math.cos(a0 + T[i]) * len, ARENA.x0 + 24, ARENA.x1 - 24); y = clamp(e.y + Math.sin(a0 + T[i]) * len, ARENA.y0 + 30, ARENA.y1 - 24);
    if (blockedAt(x, y, e.r + 4) || land.town && !seeInTown(e.x, e.y, x, y)) continue;
    q = dist2(x, y, fx, fy); if (q > bd * 1.15) { bd = q; best = [x, y]; }
  }
  if (!best || dist2(best[0], best[1], e.x, e.y) < 50 * 50) return false;
  e.mode = 'hop'; e.modeT = HOP_TIME; e.air = true; e.sx = e.x; e.sy = e.y; e.lx = best[0]; e.ly = best[1]; e.kx = e.ky = 0;
  SND.dash();
  return true;
}
function hopStep(e, dt) { // w powietrzu nie można go trafić
  e.modeT -= dt;
  var k = clamp(1 - e.modeT / HOP_TIME, 0, 1);
  e.x = e.sx + (e.lx - e.sx) * k; e.y = e.sy + (e.ly - e.sy) * k; e.kx = e.ky = 0;
  if (e.modeT <= 0) { e.air = false; e.mode = 'walk'; e.cd = Math.max(e.cd, 0.3); e.flankT = 0; burst(e.x, e.y + e.r * 0.7, 4, '#cbbf9a', 70, 3); }
}
function enemyDodge(e, p) { // mały wróg (i Sęp) czasem odskakuje od ciosu z bliska
  var boss = e.type === 'boss';
  if (e.mode === 'hop') return true;
  if (!boss && ROLES[e.type] !== 'small' || e.mode !== 'walk' || e.spawnT > 0 || e.hopCd > 0 || dist2(e.x, e.y, p.x, p.y) > 130 * 130) return false;
  if (Math.random() > (boss ? 0.75 : HOP_CHANCE[diff])) { e.hopCd = boss ? 0.5 : 0.8; return false; }
  if (!hopAway(e, p.x, p.y, boss ? 165 : HOP_LEN)) return false;
  e.hopCd = boss ? rand(1.8, 2.6) : rand(2.6, 4);
  if (boss) addText(e.x, e.y - 50, 'KRAA!', '#ffb09a', 15); else addText(e.x, e.y - e.r - 14, 'HOP!', '#d8f0b0', 12);
  return true;
}
function knockDown(p, fx, fy, k) { // duży wróg trafił: bohater może się przewrócić
  if (p.npc || p.ally || p.king || p.cartPart || !p.hero || p.down || p.fallT > 0 || p.fallImm > 0 || p.toss || p.onCart || p.seat || land.boats || chase || flight || p.fit === GOLEM_FIT) return false;
  if (Math.random() > FALL_CHANCE[diff] * (k || 1) * (p.hero.size === 2 ? 0.6 : 1)) return false; // dużych trudniej przewrócić
  var a = Math.atan2(p.y - fy, p.x - fx);
  p.fallT = FALL_TIME; p.fallImm = FALL_TIME + FALL_IMM; p.fallS = Math.cos(a) >= 0 ? 1 : -1; p.inv = Math.max(p.inv, FALL_TIME + 0.6);
  p.kx = Math.cos(a) * 380; p.ky = Math.sin(a) * 380;
  p.atkT = p.spT = p.dashT = p.guardT = p.castT = p.charge = 0;
  addText(p.x, p.y - 44, 'BĘC!', '#ffb060', 18); burst(p.x, p.y + p.r * 0.7, 10, '#cbbf9a', 150, 4); SND.slam();
  return true;
}
function heavyHit(e, p, fx, fy) { // cios dużego wroga: rany, a czasem przewrócenie
  var hp = p.hp; hurtPlayer(p, hitDmg(e), fx, fy);
  if (p.hp < hp) knockDown(p, fx, fy);
}
function flameBite(e, p) { // płomienna tarcza parzy tego, kto bije z bliska
  if (p.flameCd > 0 || dist2(e.x, e.y, p.x, p.y) > FLAME_REACH * FLAME_REACH) return;
  p.flameCd = 1.6; burst((e.x + p.x) / 2, (e.y + p.y) / 2, 14, '#ff8a2a', 200, 5); addText(p.x, p.y - 40, 'PARZY!', '#ff9a4a', 14);
  hurtPlayer(p, 1, e.x, e.y);
}

function flankStep(e, tgt, d, ux, uy, dt, mx, my) { // mały: krąży bokiem, aż stanie za plecami bohatera, i dopiero wtedy doskakuje
  if (e.rushT > 0) { e.rushT -= dt; return [mx, my]; }
  if (d > 330 || Math.abs(angDiff(Math.atan2(e.y - tgt.y, e.x - tgt.x), tgt.face || 0)) > 2.4 && d < 200) { if (d < 200) e.rushT = 1.1; return [mx, my]; }
  e.flankT = (e.flankT || 0) + (d < 210 ? dt : 0);
  if (e.flankT > FLANK_WAIT) { e.flankT = 0; e.rushT = 1.4; return [mx, my]; } // nie udało się zajść: atakuje i tak
  var a = Math.atan2(e.y - tgt.y, e.x - tgt.x), rel = angDiff(a, tgt.face || 0), s = Math.abs(rel) < 0.35 ? e.orbit : rel > 0 ? 1 : -1;
  var R = FLANK_R + (d > 190 ? 35 : 0), g = a + s * 0.75, px = tgt.x + Math.cos(g) * R - e.x, py = tgt.y + Math.sin(g) * R - e.y, q = Math.sqrt(px * px + py * py) || 1;
  return [px / q * e.speed, py / q * e.speed];
}
function guardStep(e, tgt, d, mx, my) { // zbrojny: staje między bohaterem a łucznikiem, którego nikt jeszcze nie osłania
  var A = null, bd = 380 * 380, i, j, o, q, free;
  e.ward = 0;
  if (d < 140) return [mx, my];
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i]; if (ROLES[o.type] !== 'archer' || !alive(o)) continue;
    q = dist2(o.x, o.y, e.x, e.y); if (q >= bd) continue;
    for (free = true, j = 0; j < enemies.length; j++) if (enemies[j] !== e && enemies[j].ward === o.id && alive(enemies[j])) { free = false; break; }
    if (free) { bd = q; A = o; }
  }
  if (!A) return [mx, my];
  var ax = tgt.x - A.x, ay = tgt.y - A.y, al = Math.sqrt(ax * ax + ay * ay) || 1;
  if (al < 130) return [mx, my]; // bohater już przy łuczniku: do ataku
  e.ward = A.id;
  var px = A.x + ax / al * 50 - e.x, py = A.y + ay / al * 50 - e.y, l = Math.sqrt(px * px + py * py);
  return l < 8 ? [0, 0] : [px / l * e.speed, py / l * e.speed];
}
var ARCHER_SAFE = 260, ARCHER_FAR = 400; // strzelec i mag: bliżej ucieka, dalej podchodzi
function heroGap(x, y) { // jak daleko stąd jest najbliższy bohater
  for (var i = 0, b = 1e12; i < players.length; i++) if (!players[i].down) b = Math.min(b, dist2(x, y, players[i].x, players[i].y));
  return Math.sqrt(b);
}
function archerStep(e, tgt, d, ux, uy) { // strzelec albo mag: daleko od bohaterów, za barykadą albo za plecami swoich; nigdy sam nie podchodzi blisko
  var i, o, q, p, px = 0, py = 0, l, B = null, bd = 330 * 330, S = e.speed, spot, k;
  if (e.type === 'yellow' && d < e.r + tgt.r + 24) return [0, 0]; // dopadnięta hiena broni się toporkiem w miejscu
  if (d < ARCHER_SAFE) { // ucieka od wszystkich bliskich bohaterów, a od brzegu planszy odbija w stronę środka
    for (i = 0; i < players.length; i++) {
      p = players[i]; if (p.down) continue;
      q = Math.sqrt(dist2(e.x, e.y, p.x, p.y)) || 1; if (q < ARCHER_SAFE + 40) { px += (e.x - p.x) / q * (ARCHER_SAFE + 60 - q); py += (e.y - p.y) / q * (ARCHER_SAFE + 60 - q); }
    }
    l = Math.sqrt(px * px + py * py) || 1; px /= l; py /= l;
    if (e.x < ARENA.x0 + 60 && px < 0 || e.x > ARENA.x1 - 60 && px > 0 || e.y < ARENA.y0 + 60 && py < 0 || e.y > ARENA.y1 - 60 && py > 0) {
      if (!e.edgeS) e.edgeS = -uy * ((ARENA.x0 + ARENA.x1) / 2 - e.x) + ux * ((ARENA.y0 + ARENA.y1) / 2 - e.y) >= 0 ? 1 : -1; // raz wybrana strona, żeby nie drgał w rogu
      px = -uy * e.edgeS - ux * 0.25; py = ux * e.edgeS - uy * 0.25;
    } else e.edgeS = 0;
    k = d < 170 ? 1.3 : 1; return [px * S * k, py * S * k];
  }
  e.edgeS = 0;
  if (d > ARCHER_FAR) return [ux * S, uy * S];
  spot = archerSpot(e, tgt);
  if (spot && heroGap(spot[0], spot[1]) < ARCHER_SAFE) spot = null; // ta barykada jest za blisko bohatera
  if (!spot) {
    for (i = 0; i < enemies.length; i++) {
      o = enemies[i]; if (o === e || !alive(o) || o.fly || o.ward === e.id || ROLES[o.type] !== 'melee' && ROLES[o.type] !== 'big') continue;
      q = dist2(o.x, o.y, e.x, e.y); if (q >= bd) continue;
      px = o.x - tgt.x; py = o.y - tgt.y; l = Math.sqrt(px * px + py * py) || 1; px = o.x + px / l * 58; py = o.y + py / l * 58;
      if (heroGap(px, py) >= ARCHER_SAFE) { bd = q; spot = [px, py]; } // za plecami (zbrojny, który go osłania, sam ustawia się z przodu)
    }
  }
  if (!spot) return [-uy * S * 0.35 * e.orbit, ux * S * 0.35 * e.orbit];
  px = spot[0] - e.x; py = spot[1] - e.y; l = Math.sqrt(px * px + py * py); if (l < 10) return [0, 0];
  px /= l; py /= l; k = px * ux + py * uy;
  if (k > 0 && d < ARCHER_SAFE + 50) { px -= ux * k; py -= uy * k; } // obchodzi bohatera łukiem, a nie obok niego
  return [px * S, py * S];
}
function bigStep(e, tgt, d, ux, uy, mx, my) { // duży: bije się jeden naraz, reszta czeka szerokim kołem
  var lim = diff >= 3 ? 2 : 1, near = 0, i, o, q, od, w, rx = 0, ry = 0, me = d + (e.yieldT > 0 ? 160 : 0);
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i]; if (o === e || !alive(o) || ROLES[o.type] !== 'big') continue;
    q = Math.sqrt(dist2(o.x, o.y, e.x, e.y)); if (q < 160 && q > 0) { w = (160 - q) / 160; rx += (e.x - o.x) / q * w; ry += (e.y - o.y) / q * w; }
    if (nearestPlayer(o.x, o.y) !== tgt) continue;
    od = Math.sqrt(dist2(o.x, o.y, tgt.x, tgt.y)) + (o.yieldT > 0 ? 160 : 0);
    if (od < me || od === me && o.id < e.id) near++;
  }
  if (near >= lim && d < 270) {
    w = d < BIG_RING - 15 ? -1 : d > BIG_RING + 25 ? 1 : 0;
    mx = (w ? ux * w : -uy * 0.45 * e.orbit) * e.speed; my = (w ? uy * w : ux * 0.45 * e.orbit) * e.speed;
  } else if (d < 130) return [mx, my]; // jego kolej
  return [mx + rx * e.speed * 1.2, my + ry * e.speed * 1.2];
}
function tactics(e, tgt, d, ux, uy, dt, mx, my) {
  var R = ROLES[e.type];
  return R === 'small' ? flankStep(e, tgt, d, ux, uy, dt, mx, my) : R === 'melee' ? guardStep(e, tgt, d, mx, my) : R === 'archer' ? archerStep(e, tgt, d, ux, uy) : R === 'big' ? bigStep(e, tgt, d, ux, uy, mx, my) : [mx, my];
}

// Sęp Czarnoksiężnik: rozmiar dużego bohatera, czarny płaszcz. Odskakuje, rzuca czary gawronów, przywołuje hieny i nurkuje w locie
function updateVulture(e, tgt, d, ux, uy, ta, dt) {
  var i, k, n, o, p, a, rage = e.hp < e.maxhp / 2;
  e.clawCd = (e.clawCd || 0) - dt;
  if (!e.broke && rage) { e.broke = true; shout(e, 1); enchant(e, 'bersT'); enchant(e, 'flameT'); bossHelp(e, ['rook', 'blue'], 1 + players.length); }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 7); e.cd -= dt;
    if (e.clawCd <= 0 && d < e.r + tgt.r + 32 && !tgt.nav) { e.mode = 'claw'; e.modeT = 0.45; e.clawCd = 1.6; return [0, 0]; }
    if (d < 90 && e.clawCd > 0.4 && !(e.hopCd > 0) && hopAway(e, tgt.x, tgt.y, 165)) { e.hopCd = rand(1.8, 2.6); return [0, 0]; }
    if (e.cd <= 0) {
      e.atkN++; k = e.atkN % 6;
      if (k === 0) { e.mode = 'wind'; e.modeT = 0.75; } else { e.mode = 'cast'; e.modeT = 0.75; e.spell = k; SND.magic(); }
      return [0, 0];
    }
    return d > 260 ? [ux * e.speed, uy * e.speed] : d < 165 ? [-ux * e.speed, -uy * e.speed] : [-uy * e.speed * 0.6 * e.orbit, ux * e.speed * 0.6 * e.orbit];
  }
  e.modeT -= dt;
  if (e.mode === 'claw') { // skrzydła w górę (ostrzeżenie), potem uderzenie dookoła
    if (e.modeT <= 0) {
      for (i = 0; i < players.length; i++) { p = players[i]; k = e.r + p.r + CLAW_REACH; if (!p.down && dist2(p.x, p.y, e.x, e.y) < k * k) { n = p.hp; hurtPlayer(p, 1, e.x, e.y); if (p.hp < n) knockDown(p, e.x, e.y); } }
      burst(e.x, e.y, 18, '#3b2a22', 260, 5); fxShake(6); SND.slam(); SND.enemySwing();
      e.mode = 'clawEnd'; e.modeT = 0.3;
    }
  } else if (e.mode === 'clawEnd') { if (e.modeT <= 0) { e.mode = 'walk'; e.cd = Math.max(e.cd, 0.4); } }
  else if (e.mode === 'cast') {
    turnTo(e, ta, dt, 6);
    if (Math.random() < dt * 40) addParticle({ x: e.x + Math.cos(e.face) * 24 + rand(-10, 10), y: e.y - 38 + rand(-10, 10), vx: 0, vy: -30, life: 0.4, max: 0.4, col: e.spell === 2 || e.spell === 4 ? '#ffb04a' : '#ff5a5a', size: 4 });
    if (e.modeT > 0) return [0, 0];
    if (e.spell === 1) fireBolts(e, 3 + Math.floor(lvl() / 8) * 2, 0.22, 235); // seria kul ognia w bohatera
    else if (e.spell === 2) { enchant(e, 'flameT'); o = pickFriend(e, 'flameT'); if (o) enchant(o, 'flameT'); } // płomienna tarcza
    else if (e.spell === 3) { n = 10 + Math.floor(lvl() / 4) * 2; for (i = 0; i < n; i++) { a = i / n * Math.PI * 2 + e.t; shoot(e.x, e.y, Math.cos(a), Math.sin(a), 140, 'magic', 1); } } // pierścień czerwonych kul
    else if (e.spell === 4) { for (i = 0; i < 2; i++) { o = pickFriend(e, 'bersT'); if (o) enchant(o, 'bersT'); else if (!i) fireBolts(e, 3, 0.3, 235); } } // berserk dla swoich
    else bossHelp(e, ['grey', 'grey', 'blue'], 2 + Math.floor(players.length / 2)); // hieny
    SND.spell(); e.mode = 'walk'; e.cd = rage ? rand(1, 1.7) : rand(1.5, 2.4); if (Math.random() < 0.4) e.orbit = -e.orbit;
  } else if (e.mode === 'wind') {
    turnTo(e, ta, dt, 6); e.cx = ux; e.cy = uy;
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.65; SND.roar(); }
  } else if (e.mode === 'charge') { // nurkuje w locie
    e.face = Math.atan2(e.cy, e.cx);
    if (Math.random() < dt * 25) addParticle({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, 0), vx: rand(-30, 30), vy: 40, life: 0.6, max: 0.6, col: '#3b2a22', size: 5 });
    if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.2, 2); }
    return [e.cx * 390, e.cy * 390];
  } else if (e.modeT <= 0) e.mode = 'walk';
  return [0, 0];
}
// Mury Czerwonego Zamku: droga prowadzi przez najbliższą wyrwę
function holeStep(e, tgt) {
  var W = land.walls, i, k, w, dir, best = null, bd = 1e9, h, q;
  for (i = 0; i < W.length; i++) { w = W[i]; q = Math.abs(e.x - w.x); if (((e.x - w.x) * (tgt.x - w.x) < 0 || q < 30 && Math.abs(tgt.x - w.x) > 30) && q < bd) { bd = q; best = w; } }
  if (!best) return null;
  dir = tgt.x > best.x ? 1 : -1;
  for (h = best.holes[0], bd = 1e9, k = 0; k < best.holes.length; k++) { q = Math.abs(e.y - best.holes[k]) + Math.abs(tgt.y - best.holes[k]); if (q < bd) { bd = q; h = best.holes[k]; } }
  if (Math.abs(e.x - best.x) < 30) for (k = 0; k < best.holes.length; k++) if (Math.abs(e.y - best.holes[k]) < 50) h = best.holes[k]; // już w wyrwie
  var gx = Math.abs(e.y - h) < 24 || Math.abs(e.x - best.x) < 30 ? best.x + dir * 60 : best.x - dir * 52, dx = gx - e.x, dy = h - e.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
  return [dx / l, dy / l];
}

// --- Gawrony w czarnych płaszczach (i Sęp): kula ognia, berserk i płomienna tarcza dla swoich
function pickFriend(e, f) { // najbliższy sojusznik, na którym nie ma jeszcze czaru f
  var b = null, bd = 340 * 340, i, o, q;
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i]; if (o === e || !alive(o) || o[f] > 0 || o.type === 'rook' || isBossType(o.type) || !ROLES[o.type]) continue;
    q = dist2(o.x, o.y, e.x, e.y); if (q < bd) { bd = q; b = o; }
  }
  return b;
}
function enchant(o, f) { // bersT: atak, szybkość i wytrzymałość; flameT: kto bije z bliska, ten się parzy
  if (f === 'bersT') { o.bersT = BERSERK_TIME; o.rushT = 2; addText(o.x, o.y - o.r - 22, 'BERSERK!', '#ff6a5a', 14); burst(o.x, o.y - 6, 18, '#ff4a3a', 170, 5); }
  else { o.flameT = FLAME_TIME; addText(o.x, o.y - o.r - 22, 'PŁOMIENNA TARCZA!', '#ffb04a', 13); burst(o.x, o.y - 6, 18, '#ff9a2a', 170, 5); }
}
function fireBolts(e, n, spread, spd) {
  for (var i = 0; i < n; i++) { var a = e.face + (i - (n - 1) / 2) * spread; shoot(e.x + Math.cos(a) * (e.r + 4), e.y - 6 + Math.sin(a) * (e.r + 4), Math.cos(a), Math.sin(a), spd, 'fire', 1); }
}
function updateRook(e, tgt, d, ux, uy, ta, dt) {
  var o;
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 8); e.cd -= dt; e.buffCd = (e.buffCd === undefined ? rand(0.5, 2) : e.buffCd) - dt;
    if (e.cd <= 0 && d < 430) {
      e.atk = 'fire'; o = null;
      if (e.buffCd <= 0) { e.atk = e.atkN++ % 2 ? 'flameT' : 'bersT'; o = pickFriend(e, e.atk); if (!o) { e.atk = 'fire'; e.buffCd = 1.5; } }
      e.aim = o ? o.id : 0; e.mode = 'wind'; e.modeT = o ? 0.75 : 0.65; if (o) SND.magic();
    }
    return [0, 0];
  }
  e.modeT -= dt;
  if (e.mode === 'wind') {
    if (e.atk === 'fire') turnTo(e, ta, dt, 6);
    if (Math.random() < dt * 30) addParticle({ x: e.x + Math.cos(e.face) * e.r + rand(-6, 6), y: e.y - 22 + rand(-6, 6), vx: rand(-20, 20), vy: -40, life: 0.35, max: 0.35, col: e.atk === 'bersT' ? '#ff4a3a' : '#ffa030', size: 4 });
    if (e.modeT > 0) return [0, 0];
    if (e.atk === 'fire') fireBolts(e, diff >= 3 ? 3 : 1, 0.24, 235);
    else { for (var i = 0; i < enemies.length; i++) if (enemies[i].id === e.aim && alive(enemies[i])) enchant(enemies[i], e.atk); e.buffCd = rand(4.5, 6.5); }
    SND.spell(); e.mode = 'rest'; e.modeT = 0.5;
  } else if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.7, 2.7); }
  return [0, 0];
}

function updateEnemy(e, dt) {
  if (e.type === 'serpent') updateBody(e);
  e.t += dt;
  e.flash -= dt;
  if (e.blockFx > 0) e.blockFx -= dt; // tarcza węża po bloku
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  if (e.toss) { // leci porwany przez tornado, a upadek boli
    e.face += dt * 13;
    if (!moveToss(e, dt)) { e.air = false; damageEnemy(e, 1, e.x, e.y + 1, 0, null); }
    return;
  }
  if (e.type === 'culprit') { updateCulprit(e, dt); return; }
  if (onShip(e)) { updateSailor(e, dt); return; }
  if (e.bersT > 0) { e.bersT -= dt; e.cd -= dt * 0.6; if (Math.random() < dt * 9) addParticle({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, e.r * 0.4), vx: 0, vy: -40, life: 0.5, max: 0.5, col: '#ff4a3a', size: 3.5 }); }
  if (e.flameT > 0) e.flameT -= dt;
  if (e.hopCd > 0 && e.type !== 'witch') e.hopCd -= dt;
  if (e.mode === 'hop' && e.type !== 'witch') { hopStep(e, dt); return; }
  var tgt = nearestPlayer(e.x, e.y);
  if (king && !king.down && e.huntKing) tgt = king;
  if (chase && tgt && tgt.king && e.type !== 'wyvern') { // w pościgu króla goni tylko Wiwerna, hieny gonią bohaterów
    tgt = null;
    for (var hi = 0; hi < players.length; hi++) if (!players[hi].king && !players[hi].down && (!tgt || dist2(e.x, e.y, players[hi].x, players[hi].y) < dist2(e.x, e.y, tgt.x, tgt.y))) tgt = players[hi];
  }
  if (cart && !cart.done && e.huntCart) tgt = nearestCartPart(e.x, e.y) || tgt;
  if (castle) tgt = castleTarget(e, tgt); // szturm: po flagę
  if (tgt && land.boarding && !e.fly && e.mode === 'walk') { // abordaż: strzelcy i oszczepnicy strzelają ponad wodą, reszta idzie po kładkach
    var bai = aiOf(e);
    if (bai !== 'yellow' && bai !== 'xbow' && !(bai === 'grey' && e.hasSpear && dist2(e.x, e.y, tgt.x, tgt.y) < 290 * 290)) tgt = boardTarget(e, tgt);
  }
  if (land.town && !castle && !e.awake) { // banda stoi, dopóki nikt nie podejdzie
    if (e.hp < e.maxhp || (tgt && dist2(e.x, e.y, tgt.x, tgt.y) < 330 * 330 && seeInTown(e.x, e.y, tgt.x, tgt.y)) || (tgt && dist2(e.x, e.y, tgt.x, tgt.y) < 150 * 150)) wakeGang(e);
    tgt = null;
  }
  var mvx = 0, mvy = 0, nav = null;
  if (quest && tgt && QK().nav) nav = QK().nav(e);
  if (hamlet && tgt) { // porywacz idzie po mieszkańca albo z nim za planszę, a pozostali obchodzą domy
    nav = thiefStep(e, tgt);
    if (!nav && e.mode === 'walk' && hutBetween(e, tgt)) nav = aroundCottages(e, tgt.x, tgt.y);
  }
  if (castle && tgt && tgt.flag) { if (e.mode === 'walk') nav = flagStep(e); }
  else if (tgt && land.town && !castle && e.mode === 'walk' && !seeInTown(e.x, e.y, tgt.x, tgt.y, land.port && !(aiOf(e) === 'xbow' && dist2(e.x, e.y, tgt.x, tgt.y) < 240 * 240))) nav = townStep(e);
  if (tgt && land.walls && !nav && e.mode === 'walk') nav = holeStep(e, tgt);
  if (tgt) {
    var dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / d, uy = dy / d, ta = Math.atan2(dy, dx);
    var free = !nav && tgt.hero && !tgt.fake && !castle && !chase && !land.boarding, was = e.mode;
    if (free && was === 'walk' && ROLES[e.type] === 'flyer' && e.cd <= dt && d < 260) { // latający też wolą nadlecieć od tyłu
      if (!behindOf(e, tgt) && (e.flankT = (e.flankT || 0) + dt) < 1.6) e.cd = dt * 1.5; else e.flankT = 0;
    }
    var bst = e.tough && !nav ? banditStep(e, tgt, d, ux, uy, ta, dt) : null;
    if (bst) { mvx = bst[0]; mvy = bst[1]; }
    else switch (nav ? 'nav' : aiOf(e)) {
      case 'nav': // nie widzi bohatera: idzie uliczkami w jego stronę
        mvx = nav[0] * e.speed; mvy = nav[1] * e.speed;
        turnTo(e, Math.atan2(nav[1], nav[0]), dt, 8);
        break;

      case 'grey': // szybka, w stadzie: najpierw rzuca oszczepem, potem gryzie
        if (e.mode === 'wind') {
          turnTo(e, ta, dt, 8);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            shoot(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, Math.cos(e.face), Math.sin(e.face), 200, e.type === 'gecko' ? 'net' : 'spear', 1);
            SND.shoot(); e.hasSpear = false; e.mode = 'walk';
          }
        } else {
          var w = Math.sin(e.t * 5) * 0.5;
          mvx = (ux - uy * w) * e.speed; mvy = (uy + ux * w) * e.speed;
          turnTo(e, Math.atan2(mvy, mvx), dt, 10);
          e.cd -= dt;
          if (e.hasSpear && !tgt.fake && e.cd <= 0 && d > 110 && d < 300) { e.mode = 'wind'; e.modeT = 0.4; }
        }
        break;

      case 'iron':
        var iv = ironStep(e, tgt, d, ux, uy, ta, dt); mvx = iv[0]; mvy = iv[1];
        break;

      case 'blue': // szabla: zamach, potem cięcie (świnia z dzidą: dalej i wąsko)
        var pike = e.type === 'spearpig' || e.type === 'bream' ? 22 : 0;
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 8);
          if (d > e.r + tgt.r + 14 + pike) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < e.r + tgt.r + 30 + pike) { e.mode = 'wind'; e.modeT = 0.45; }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 4);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.18; enemyStrike(e, e.r + 32 + pike, pike ? 1.0 : 1.9); SND.enemySwing(); }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.5); }
        }
        break;

      case 'rook': // gawron: czary
        updateRook(e, tgt, d, ux, uy, ta, dt);
        break;

      case 'yellow': // łucznik: chowa się za barykadą (jeśli jest) i strzela
        if (e.type === 'yellow' && !tgt.nav) { // hiena: z bliska walczy toporkiem
          if (e.mode === 'chopw') { turnTo(e, ta, dt, 6); e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'chop'; e.modeT = 0.2; enemyStrike(e, e.r + 30, 1.7); SND.enemySwing(); } break; }
          e.axe = d < e.r + tgt.r + (e.axe ? 40 : 28) && e.mode !== 'wind';
        }
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 8);
          var spot = archerSpot(e, tgt);
          if (e.axe) { e.cd -= dt; if (e.cd <= 0 || d < e.r + tgt.r + 26 && e.cd < 0.9) { if (d < e.r + tgt.r + 26) { e.mode = 'chopw'; e.modeT = 0.42; } } break; }
          if (d < 90) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
          else if (spot) {
            var sdx = spot[0] - e.x, sdy = spot[1] - e.y, sdd = Math.sqrt(sdx * sdx + sdy * sdy);
            if (sdd > 6) { mvx = sdx / sdd * e.speed; mvy = sdy / sdd * e.speed; }
          }
          else if (d > 250) { mvx = ux * e.speed; mvy = uy * e.speed; }
          else if (d < 160) { mvx = -ux * e.speed * 0.7; mvy = -uy * e.speed * 0.7; }
          else { mvx = -uy * e.speed * 0.4; mvy = ux * e.speed * 0.4; }
          e.cd -= dt;
          if (e.cd <= 0 && d < 460) { e.mode = 'wind'; e.modeT = 0.6; }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 6);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            shoot(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, Math.cos(e.face), Math.sin(e.face), 270, 'arrow', 1);
            SND.bow();
            e.mode = 'throw'; e.modeT = 0.4;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.cd = e.mode === 'chop' ? rand(1.7, 2.2) : rand(1.6, 2.6); e.mode = 'walk'; }
        }
        break;

      case 'catapult': // żółw z katapultą: trzyma się z daleka, nakręca ramię i ciska kamieniem w miejsce bohatera
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 2);
          if (d > 380) { mvx = ux * e.speed; mvy = uy * e.speed; }
          else if (d < 230) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < 600 && !tgt.fake) { e.mode = 'wind'; e.modeT = 1.2; }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 3);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            var lx = clamp(tgt.x + (tgt.kx || 0) * 0.1, ARENA.x0 + 20, ARENA.x1 - 20), ly = clamp(tgt.y, ARENA.y0 + 20, ARENA.y1 - 20);
            hazards.push({ kind: 'boulder', x: lx, y: ly, r: 34, t: 1.25, max: 1.25, done: false, sx: e.x + Math.cos(e.face) * 10, sy: e.y - 26 });
            SND.toss(); SND.wood();
            e.mode = 'throw'; e.modeT = 0.5;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(2.6, 3.8); }
        }
        break;

      case 'red': // pełna zbroja i młot: zamach, potem uderzenie w ziemię
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 5);
          if (d > e.r + tgt.r + 10) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < 85 && !tgt.nav) { e.mode = 'wind'; e.modeT = 0.8; }
        } else if (e.mode === 'wind') {
          if (e.modeT > 0.3) turnTo(e, ta, dt, 3);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'slam'; e.modeT = 0.35; enemySlam(e); }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
        }
        break;

      case 'gull': // szara mewa: krąży, szykuje się (!), potem nurkuje w locie ze sztyletem
      case 'wasp':
      case 'mosquito': // komar: to samo, ale bliżej, szybciej i krócej (ukąszenie)
        if (e.mode === 'statue') { // gargulec stoi jak posąg, aż ktoś podejdzie albo go uderzy
          e.modeT -= dt;
          if (e.modeT <= 0 || d < 130 || e.hp < e.maxhp) { e.mode = 'walk'; e.cd = rand(0.6, 1.4); burst(e.x, e.y, 16, '#b8bcc2', 170, 5); SND.block(); }
          break;
        }
        var mq = aiOf(e) !== 'gull';
        if (e.mode === 'walk') {
          var orb = d > (mq ? 110 : 190) ? 0.9 : (d < (mq ? 55 : 120) ? -0.7 : 0);
          mvx = (ux * orb - uy * 0.8 * e.orbit) * e.speed; mvy = (uy * orb + ux * 0.8 * e.orbit) * e.speed;
          if (mq) { mvx += Math.sin(e.t * 13) * 45; mvy += Math.cos(e.t * 11) * 45; } // brzęczy zygzakiem
          turnTo(e, Math.atan2(mvy, mvx), dt, 8);
          e.cd -= dt;
          if (e.cd <= 0 && d < (mq ? 150 : 250)) { e.mode = 'wind'; e.modeT = mq ? 0.45 : 0.65; if (mq) SND.buzz(); else SND.screech(); }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 10);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'dive'; e.modeT = mq ? 0.28 : 0.42; e.cx = Math.cos(e.face); e.cy = Math.sin(e.face); e.diveHit = []; SND.dash(); }
        } else if (e.mode === 'dive') {
          mvx = e.cx * (mq ? 400 : 470); mvy = e.cy * (mq ? 400 : 470);
          e.modeT -= dt;
          for (var gi = 0; gi < players.length; gi++) {
            var gp = players[gi];
            if (gp.down || e.diveHit.indexOf(gp) >= 0) continue;
            var grr = e.r + gp.r + (e.type === 'falcon' ? 16 : 8); // włócznia sokoła sięga dalej
            if (dist2(e.x, e.y, gp.x, gp.y) > grr * grr) continue;
            e.diveHit.push(gp);
            if (gp.inv <= 0 && shieldBlocks(gp, e.x - e.cx * 20, e.y - e.cy * 20)) {
              // tarcza Witka odbija mewę
              showBlock(gp, e.x, e.y);
              e.kx = -e.cx * 320; e.ky = -e.cy * 320; e.mode = 'rest'; e.modeT = 0.9;
              break;
            }
            hurtPlayer(gp, e.dmg, e.x - e.cx * 20, e.y - e.cy * 20);
          }
          if (e.mode === 'dive' && e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.7; }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.6); }
        }
        break;

      case 'dragonfly': // ognista ważka: lata w bezpiecznej odległości i pluje kulami ognia
        if (e.mode === 'walk') {
          var dor = d > 260 ? 0.9 : (d < 130 ? -0.45 : 0);
          mvx = (ux * dor - uy * 0.7 * e.orbit) * e.speed; mvy = (uy * dor + ux * 0.7 * e.orbit) * e.speed;
          mvx += Math.sin(e.t * 3.1) * 25; mvy += Math.cos(e.t * 2.3) * 25;
          turnTo(e, ta, dt, 6);
          e.cd -= dt;
          if (e.cd <= 0 && d < 430) { e.mode = 'wind'; e.modeT = 0.6; }
        } else if (e.mode === 'wind') { // nabiera ognia (świeci)
          turnTo(e, ta, dt, 8);
          e.modeT -= dt;
          if (Math.random() < dt * 30) addParticle({ x: e.x + Math.cos(e.face) * e.r, y: e.y - 18 + Math.sin(e.face) * e.r, vx: rand(-20, 20), vy: -30, life: 0.3, max: 0.3, col: '#ffb020', size: 3 });
          if (e.modeT <= 0) {
            var nf = lvl() >= 7 && diff >= 2 ? 3 : 1;
            for (var fk = 0; fk < nf; fk++) {
              var fa = e.face + (fk - (nf - 1) / 2) * 0.28;
              shoot(e.x + Math.cos(fa) * e.r, e.y + Math.sin(fa) * e.r, Math.cos(fa), Math.sin(fa), 250, 'fire', 1);
            }
            SND.grunt();
            e.mode = 'rest'; e.modeT = 1.1; // po strzale wisi w miejscu: można ją dopaść
          }
        } else {
          turnTo(e, ta, dt, 4);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
        }
        break;

      case 'spider': // pająk: podbiega i zadaje serię szybkich ciosów
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 9);
          var sw = Math.sin(e.t * 7) * 0.4; // biegnie zygzakiem
          if (d > e.r + tgt.r + 12) { mvx = (ux - uy * sw) * e.speed; mvy = (uy + ux * sw) * e.speed; }
          e.cd -= dt;
          if (e.type === 'spider') e.webCd = (e.webCd === undefined ? rand(1.5, 5) : e.webCd) - dt;
          if (e.cd <= 0 && d < e.r + tgt.r + 28) { e.mode = 'wind'; e.modeT = 0.4; }
          else if (e.webCd <= 0 && webPrey(e)) { e.mode = 'web'; e.modeT = 0.5; mvx = mvy = 0; }
        } else if (e.mode === 'web') { // staje, unosi odwłok i rzuca sieć
          var wp = nearestPlayer(e.x, e.y); if (wp) turnTo(e, Math.atan2(wp.y - e.y, wp.x - e.x), dt, 6);
          e.modeT -= dt;
          if (e.modeT <= 0) { webShot(e, e.face, 235); SND.toss(); e.mode = 'walk'; e.webCd = rand(5, 9); }
        } else if (e.mode === 'wind') { // unosi przednie odnóża
          turnTo(e, ta, dt, 5);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            e.combo = lvl() >= 10 ? 4 : 3;
            e.mode = 'strike'; e.modeT = 0.2;
            enemyStrike(e, e.r + 26, 1.7); SND.enemySwing();
          }
        } else {
          e.modeT -= dt;
          mvx = Math.cos(e.face) * 40; mvy = Math.sin(e.face) * 40;
          if (e.modeT <= 0) {
            e.combo--;
            if (e.combo > 0) { turnTo(e, ta, 1, 1); e.modeT = 0.2; enemyStrike(e, e.r + 26, 1.7); SND.enemySwing(); }
            else { e.mode = 'walk'; e.cd = rand(1.2, 1.9); }
          }
        }
        break;

      case 'basilisk': // Bazyliszek: wzrok zamienia w kamień, ogon zmiata, pluje jadem, woła pająki
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 4);
          if (d > 170) { mvx = ux * e.speed; mvy = uy * e.speed; }
          else if (d < 90) { mvx = -ux * e.speed * 0.6; mvy = -uy * e.speed * 0.6; }
          else { mvx = -uy * e.speed * 0.6 * e.orbit; mvy = ux * e.speed * 0.6 * e.orbit; }
          e.cd -= dt;
          if (e.cd <= 0) {
            if (d < e.r + 70) { e.atk = 'tail'; e.modeT = 0.55; }
            else {
              e.spellN = (e.spellN || 0) + 1;
              var bs = e.spellN % 4;
              e.atk = bs === 1 || bs === 3 ? 'gaze' : (bs === 2 ? 'spit' : 'summon');
              e.modeT = e.atk === 'gaze' ? 1.0 : (e.atk === 'spit' ? 0.6 : 0.8);
            }
            e.mode = 'wind';
            if (e.atk === 'gaze') SND.gaze(); else SND.roar();
          }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, e.atk === 'gaze' ? 1.6 : 5); // przy spojrzeniu obraca się powoli: można uciec z pola widzenia
          e.modeT -= dt;
          if (e.modeT <= 0) {
            var bi;
            if (e.atk === 'gaze') { // spojrzenie bazyliszka: kto stoi w stożku, kamienieje
              for (bi = 0; bi < players.length; bi++) {
                var gp2 = players[bi];
                if (gp2.down || dodging(gp2)) continue;
                var gdx2 = gp2.x - e.x, gdy2 = gp2.y - e.y, gd2 = Math.sqrt(gdx2 * gdx2 + gdy2 * gdy2);
                if (gd2 > GAZE_REACH || Math.abs(angDiff(Math.atan2(gdy2, gdx2), e.face)) > GAZE_ARC / 2) continue;
                var wasInv = gp2.inv > 0;
                hurtPlayer(gp2, 1, e.x, e.y);
                if (!wasInv && !gp2.king && !gp2.npc) { gp2.stoneT = 1.6; addText(gp2.x, gp2.y - 34, 'KAMIEŃ!', '#d0d0d0', 16); }
              }
              e.gazeT = 0.35;
              fxShake(5);
              SND.ping();
            } else if (e.atk === 'tail') { // ogon zmiata wszystko dookoła
              for (bi = 0; bi < players.length; bi++) {
                var tp2 = players[bi], trr = e.r + 70 + tp2.r;
                if (!tp2.down && dist2(e.x, e.y, tp2.x, tp2.y) < trr * trr) hurtPlayer(tp2, e.dmg, e.x, e.y);
              }
              burst(e.x, e.y + e.r * 0.5, 24, '#7a9a5a', 260, 5);
              fxShake(9);
              SND.slam();
              e.tailT = 0.4;
            } else if (e.atk === 'spit') { // wachlarz kul jadu
              for (bi = 0; bi < 5; bi++) {
                var pa2 = e.face + (bi - 2) * 0.22;
                shoot(e.x + Math.cos(pa2) * e.r, e.y + Math.sin(pa2) * e.r, Math.cos(pa2), Math.sin(pa2), 230, 'poison', 1);
              }
              SND.shoot();
            } else { // woła pająki i komary
              var bc = 2 + Math.floor(players.length / 2);
              for (bi = 0; bi < bc; bi++) {
                var bsa = Math.random() * Math.PI * 2;
                marks.push({ x: clamp(e.x + Math.cos(bsa) * 100, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(bsa) * 100, ARENA.y0 + 20, ARENA.y1 - 20), type: bi % 2 ? 'mosquito' : 'spider', t: 0.8, max: 0.8 });
              }
              SND.spell();
            }
            e.mode = 'rest'; e.modeT = 0.6;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
        }
        if (e.gazeT > 0) e.gazeT -= dt;
        if (e.tailT > 0) e.tailT -= dt;
        break;

      case 'bonedragon':
        var bdm = updateBoneDragon(e, tgt, d, ux, uy, ta, dt); mvx = bdm[0]; mvy = bdm[1];
        break;

      case 'irbis':
        var irm = updateIrbis(e, tgt, d, ux, uy, ta, dt); mvx = irm[0]; mvy = irm[1];
        break;

      case 'lich': case 'pampa': case 'witch': case 'waspqueen': case 'djinn': case 'pharaoh': case 'goldgolem': case 'greendragon': case 'skorpena':
        var nbm = (e.type === 'greendragon' ? updateGreenDragon : e.type === 'skorpena' ? updateSkorpena : e.type === 'pharaoh' ? updatePharaoh : e.type === 'goldgolem' ? updateGoldGolem : e.type === 'djinn' ? updateDjinn : e.type === 'lich' ? updateLich : e.type === 'pampa' ? updatePampa : e.type === 'witch' ? updateWitch : updateWaspQueen)(e, tgt, d, ux, uy, ta, dt); mvx = nbm[0]; mvy = nbm[1];
        break;

      case 'zombie': // powoli, prosto na bohatera; co chwilę przystaje i chwiejnie skręca
        turnTo(e, ta, dt, 4);
        if (d > e.r + tgt.r - 4) { var zs = 0.55 + 0.45 * Math.max(0, Math.sin(e.t * 2.2)); mvx = (ux - uy * Math.sin(e.t * 1.3) * 0.3) * e.speed * zs * 1.4; mvy = (uy + ux * Math.sin(e.t * 1.3) * 0.3) * e.speed * zs * 1.4; }
        break;

      case 'icedragon':
        var dm = updateIceDragon(e, tgt, d, ux, uy, ta, dt);
        mvx = dm[0]; mvy = dm[1];
        break;

      case 'wyvern':
        updateWyvern(e, dt);
        break;

      case 'serpent': // Pradawny Wąż: z daleka pluje jadem (zostają kałuże), z bliska zmiata ogonem
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 3);
          var wv = Math.sin(e.t * 2.2) * 0.7; // pełznie zygzakiem
          if (d > 210) { mvx = (ux - uy * wv) * e.speed; mvy = (uy + ux * wv) * e.speed; }
          else { mvx = (-uy * e.orbit + ux * 0.25) * e.speed; mvy = (ux * e.orbit + uy * 0.25) * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0) {
            e.atk = d < e.r + SERPENT_TAIL ? 'tail' : 'spit';
            e.mode = 'wind'; e.modeT = e.atk === 'tail' ? 0.75 : 0.7;
            SND.roar();
          }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 4);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            var vi;
            if (e.atk === 'tail') {
              for (vi = 0; vi < players.length; vi++) {
                var vp = players[vi], vr = e.r + SERPENT_TAIL + vp.r * 0.5;
                if (!vp.down && dist2(e.x, e.y, vp.x, vp.y) < vr * vr) hurtPlayer(vp, e.dmg, e.x, e.y);
              }
              e.tailT = 0.45;
              burst(e.x, e.y, 26, '#b9a07a', 300, 5); fxShake(10); SND.slam();
              e.cd = rand(1.2, 1.9);
            } else { // trzy (na trudnych pięć) kule jadu: jedna w bohatera, reszta obok
              var vn = diff >= 3 ? 5 : 3;
              for (vi = 0; vi < vn; vi++) {
                var va = vi * Math.PI * 2 / (vn - 1) + e.t, vd = vi ? rand(60, 120) : 0;
                hazards.push({ kind: 'venom', x: clamp(tgt.x + Math.cos(va) * vd, ARENA.x0 + 40, ARENA.x1 - 40), y: clamp(tgt.y + Math.sin(va) * vd, ARENA.y0 + 30, ARENA.y1 - 30), r: 30, t: 0.95 + vi * 0.12, max: 0.95 + vi * 0.12, done: false, sx: e.x + Math.cos(e.face) * e.r, sy: e.y - 20 + Math.sin(e.face) * e.r });
              }
              SND.shoot(); SND.spell();
              e.cd = rand(1.4, 2.3);
            }
            e.mode = 'rest'; e.modeT = 0.45;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; if (Math.random() < 0.3) e.orbit = -e.orbit; }
        }
        if (e.tailT > 0) e.tailT -= dt;
        break;

      case 'xbow': // błękitno-biała mewa: strzela z kuszy z daleka, chowa się za skrzyniami
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 8);
          var xspot = archerSpot(e, tgt);
          if (d < 110) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
          else if (xspot) {
            var xdx = xspot[0] - e.x, xdy = xspot[1] - e.y, xdd = Math.sqrt(xdx * xdx + xdy * xdy);
            if (xdd > 6) { mvx = xdx / xdd * e.speed; mvy = xdy / xdd * e.speed; }
          }
          else if (d > 330) { mvx = ux * e.speed; mvy = uy * e.speed; }
          else if (d < 220) { mvx = -ux * e.speed * 0.8; mvy = -uy * e.speed * 0.8; }
          else { mvx = -uy * e.speed * 0.4 * e.orbit; mvy = ux * e.speed * 0.4 * e.orbit; }
          e.cd -= dt;
          if (e.cd <= 0 && d < 520) { e.mode = 'wind'; e.modeT = 0.75; }
        } else if (e.mode === 'wind') { // celuje
          turnTo(e, ta, dt, 6);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            shoot(e.x + Math.cos(e.face) * (e.r + 8), e.y - 4 + Math.sin(e.face) * (e.r + 8), Math.cos(e.face), Math.sin(e.face), e.type === 'lemming' || e.type === 'sporer' ? 235 : 380, e.type === 'lemming' ? 'ice' : e.type === 'sporer' ? 'spore' : 'bolt', 1);
            if (e.type === 'lemming' || e.type === 'sporer') SND.spell(); else SND.bow();
            e.mode = 'throw'; e.modeT = 1.0; // ładuje kuszę
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
        }
        break;

      case 'flamingo': // flaming z toporem: zamach, potem cięcie (jak hiena z szablą)
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 8);
          if (d > e.r + tgt.r + 16) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < e.r + tgt.r + 34) { e.mode = 'wind'; e.modeT = 0.5; }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 4);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.2; enemyStrike(e, e.r + 36, 2.0); SND.enemySwing(); }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
        }
        break;

      case 'pelican': // pelikan z halabardą: długi zamach, potem szerokie cięcie daleko przed sobą
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 5);
          if (d > e.r + tgt.r + 30) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < HALB_REACH + 10 && !tgt.nav) { e.mode = 'wind'; e.modeT = 0.85; }
        } else if (e.mode === 'wind') {
          if (e.modeT > 0.3) turnTo(e, ta, dt, 3);
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, HALB_REACH, HALB_ARC); SND.enemySwing(); SND.slam(); fxShake(4); }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
        }
        break;

      case 'archgull': // Arcymewa: walczy włócznią z muszlą (serie pchnięć), wzywa deszcz kropel, gejzery i mewy
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 5);
          if (d > 120) { mvx = ux * e.speed; mvy = uy * e.speed; }       // podchodzi na długość włóczni
          else if (d < 70) { mvx = -ux * e.speed * 0.7; mvy = -uy * e.speed * 0.7; }
          else { mvx = -uy * e.speed * 0.5 * e.orbit; mvy = ux * e.speed * 0.5 * e.orbit; }
          e.cd -= dt;
          if (e.cd <= 0) {
            if (d < 150 && e.atkN % 3 !== 2) { // seria 2–3 pchnięć włócznią
              e.combo = 1 + Math.floor(Math.random() * 2) + (lvl() >= 13 ? 1 : 0);
              e.mode = 'wind'; e.modeT = 0.6;
            } else {
              e.spellN = (e.spellN || 0) + 1;
              var sp = e.spellN % 4; // po kolei: deszcz, gejzery, deszcz, mewy
              e.spell = sp === 1 || sp === 3 ? 1 : (sp === 2 ? 2 : 3);
              e.mode = 'cast'; e.modeT = 0.8; SND.magic();
            }
            e.atkN++;
          }
        } else if (e.mode === 'wind') { // cofa włócznię do pchnięcia (czerwony pas na ziemi)
          turnTo(e, ta, dt, 7);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            e.mode = 'thrust'; e.modeT = 0.3; e.cx = Math.cos(e.face); e.cy = Math.sin(e.face);
            enemyStrike(e, SPEAR_REACH, SPEAR_ARC); SND.enemySwing(); SND.splash();
          }
        } else if (e.mode === 'thrust') { // doskok z pchnięciem
          if (e.modeT > 0.12) { mvx = e.cx * 260; mvy = e.cy * 260; }
          if (e.modeT > 0.15 && e.modeT - dt <= 0.15) enemyStrike(e, SPEAR_REACH, SPEAR_ARC); // drugie trafienie na końcu doskoku
          e.modeT -= dt;
          if (e.modeT <= 0) {
            e.combo--;
            if (e.combo > 0) { e.mode = 'wind'; e.modeT = 0.35; } // kolejne pchnięcie szybciej
            else { e.mode = 'walk'; e.cd = rand(1.2, 2.0); }
          }
        } else if (e.mode === 'cast') { // unosi włócznię, muszla świeci
          turnTo(e, ta, dt, 6);
          e.modeT -= dt;
          var acx = e.x + Math.cos(e.face + 1.9) * e.r * 0.85, acy = e.y - e.r * 2.1;
          if (Math.random() < dt * 40) addParticle({ x: acx + rand(-12, 12), y: acy + rand(-12, 12), vx: 0, vy: -40, life: 0.4, max: 0.4, col: '#9fdcff', size: 4 });
          if (e.modeT <= 0) {
            var ak;
            if (e.spell === 1) { // deszcz: krople spadają z nieba w losowe miejsca (i trochę na bohaterów)
              var nd = 12 + players.length * 3 + Math.floor(lvl() / 8) * 2;
              for (ak = 0; ak < nd; ak++) {
                var rx, ry, tp = ak % 3 === 0 && players.length ? players[ak % players.length] : null;
                if (tp && !tp.down) { rx = tp.x + rand(-30, 30); ry = tp.y + rand(-30, 30); }
                else { rx = rand(ARENA.x0 + 30, ARENA.x1 - 30); ry = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
                hazards.push({ kind: 'drop', x: clamp(rx, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(ry, ARENA.y0 + 20, ARENA.y1 - 20), r: 24, t: 0.9 + ak * 0.12 + rand(0, 0.3), max: 0.9, done: false });
              }
            } else if (e.spell === 2) { // gejzery pod bohaterami
              for (ak = 0; ak < players.length; ak++) {
                var hp2 = players[ak];
                if (!hp2.down) hazards.push({ x: hp2.x, y: hp2.y, r: 42, t: 1.1, max: 1.1, done: false });
              }
            } else { // przywołanie szarych mew
              var gcnt = 2 + Math.floor(players.length / 2);
              for (ak = 0; ak < gcnt; ak++) {
                var gsa = Math.random() * Math.PI * 2;
                marks.push({ x: clamp(e.x + Math.cos(gsa) * 90, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(gsa) * 90, ARENA.y0 + 20, ARENA.y1 - 20), type: 'gull', t: 0.8, max: 0.8 });
              }
              SND.screech();
            }
            burst(acx, acy, 18, '#9fdcff', 200);
            SND.spell();
            e.mode = 'walk'; e.cd = rand(1.0, 1.8);
          }
        }
        break;

      case 'warthog': // Guziec Dwa Kły: olbrzymia maczuga, uderzenie w ziemię, rzut kamieniami, woła świnie
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 4);
          if (d > e.r + tgt.r + 24) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0) {
            e.atkN++;
            if (d < 165) { e.atk = e.atkN % 3 === 0 ? 'smash' : 'sweep'; e.mode = 'wind'; e.modeT = e.atk === 'smash' ? 1.0 : 0.8; }
            else if (e.atkN % 4 === 0 && enemies.length < 9) {
              for (var wk = 0; wk < 2 + Math.floor(players.length / 2); wk++) {
                var wsa = Math.random() * Math.PI * 2;
                marks.push({ x: clamp(e.x + Math.cos(wsa) * 110, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(wsa) * 110, ARENA.y0 + 20, ARENA.y1 - 20), type: wk % 2 ? 'boar' : 'pig', t: 0.9, max: 0.9 });
              }
              SND.roar(); addText(e.x, e.y - e.r * 2.2, 'DO MNIE, ŚWINIE!', '#ffb0b0', 16); e.cd = 1.2;
            } else { e.atk = 'rock'; e.mode = 'wind'; e.modeT = 0.75; }
          }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, e.atk === 'rock' ? 6 : 2.2);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            if (e.atk === 'sweep') { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, WH_REACH, WH_ARC); fxShake(6); SND.slam(); }
            else if (e.atk === 'smash') {
              e.mode = 'strike'; e.modeT = 0.5;
              var smx = e.x + Math.cos(e.face) * WH_SMASH_OFF, smy = e.y + Math.sin(e.face) * WH_SMASH_OFF;
              for (var wi = 0; wi < players.length; wi++) {
                var wp = players[wi], wrr = WH_SMASH_R + wp.r;
                if (!wp.down && dist2(wp.x, wp.y, smx, smy) < wrr * wrr) { var whp = wp.hp; hurtPlayer(wp, 2, smx, smy); if (wp.hp < whp) knockDown(wp, smx, smy); }
              }
              burst(smx, smy, 30, '#8a7a60', 260, 5); fxShake(14); SND.slam();
            } else {
              e.mode = 'throw'; e.modeT = 0.45;
              var rn = diff >= 3 ? 5 : 3;
              for (var rk = 0; rk < rn; rk++) { var rka = e.face + (rk - (rn - 1) / 2) * 0.2; shoot(e.x + Math.cos(e.face) * e.r, e.y - e.r * 0.6, Math.cos(rka), Math.sin(rka), 240, 'rock', 1); }
              SND.toss();
            }
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
        }
        break;

      case 'titan': // Magiczny Golem: seria pięści, uderzenie w ziemię dookoła, kamienie z sufitu, a poniżej połowy życia magiczne odłamki
        var tRage = e.hp < e.maxhp * 0.5;
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 3.5);
          if (d > e.r + tgt.r + 22) { mvx = ux * e.speed; mvy = uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0) {
            e.atkN++; e.fist = 0;
            e.atk = tRage && e.atkN % 4 === 1 ? 'bolt' : e.atkN % 3 === 0 || d > TITAN_REACH + 20 ? 'roof' : (e.atkN % 3 === 1 ? 'punch' : 'slam');
            e.mode = 'wind'; e.modeT = { punch: 0.7, slam: 1.05, roof: 0.9, bolt: 0.75 }[e.atk];
            if (e.atk === 'roof') { SND.roar(); addText(e.x, e.y - e.r * 2.3, 'UWAGA NA SUFIT!', '#e0b0ff', 16); }
          }
        } else if (e.mode === 'wind') {
          if (e.atk !== 'slam' && e.modeT > 0.2) turnTo(e, ta, dt, e.atk === 'bolt' ? 6 : 2.6);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            e.mode = 'strike'; e.modeT = 0.3;
            if (e.atk === 'punch') { enemyStrike(e, TITAN_REACH, TITAN_ARC); burst(e.x + Math.cos(e.face) * 90, e.y + Math.sin(e.face) * 90, 14, '#8a7f9c', 200, 5); fxShake(6); SND.slam(); }
            else if (e.atk === 'slam') {
              e.modeT = 0.5;
              for (var tj = 0; tj < players.length; tj++) { var tp = players[tj], trr = TITAN_SLAM + tp.r * 0.5; if (!tp.down && dist2(tp.x, tp.y, e.x, e.y) < trr * trr) hurtPlayer(tp, 2, e.x, e.y); }
              burst(e.x, e.y + 20, 34, '#8a7f9c', 300, 6); fxShake(14); SND.slam(); roofRocks(players.length);
            } else if (e.atk === 'roof') { e.modeT = 0.6; fxShake(12); SND.slam(); roofRocks(3 + players.length * 2 + (tRage ? 3 : 0) + (diff > 2 ? 2 : 0)); }
            else { var tn = diff > 2 ? 5 : 3; for (var tb = 0; tb < tn; tb++) { var tba = e.face + (tb - (tn - 1) / 2) * 0.26; shoot(e.x + Math.cos(tba) * e.r, e.y - e.r * 0.4 + Math.sin(tba) * e.r, Math.cos(tba), Math.sin(tba), 210, 'magic', 1); } SND.magic(); }
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) {
            if (e.atk === 'punch' && e.fist < (tRage ? 2 : 1)) { e.fist++; e.mode = 'wind'; e.modeT = 0.42; } // druga (i trzecia) pięść
            else { e.mode = 'walk'; e.cd = tRage ? rand(0.8, 1.3) : rand(1.2, 1.9); }
          }
        }
        break;

      case 'boss':
        var vlm = updateVulture(e, tgt, d, ux, uy, ta, dt); mvx = vlm[0]; mvy = vlm[1];
        break;
    }
  }
  if (free && was === 'walk' && e.mode === 'walk' && !bst) { var tac = tactics(e, tgt, d, ux, uy, dt, mvx, mvy); mvx = tac[0]; mvy = tac[1]; }
  if (ROLES[e.type] === 'big') { if (e.mode !== 'walk') e.yieldT = 3; else if (e.yieldT > 0) e.yieldT -= dt; } // po ciosie ustępuje miejsca następnemu
  if (e.bersT > 0 && e.mode === 'walk') { mvx *= 1.35; mvy *= 1.35; }
  if (e.hasteT > 0) { e.hasteT -= dt; e.cd -= dt * 0.35; if (e.mode === 'walk') { mvx *= 1.55; mvy *= 1.55; } if (Math.random() < dt * 14) addParticle({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, e.r * 0.6), vx: -mvx * 0.3, vy: -mvy * 0.3 - 10, life: 0.4, max: 0.4, col: '#d8fff4', size: 3 }); } // wiatr irbisa
  if (nav && !hamlet) e.blockT = 0; // droga jest już wyznaczona, o róg domu wystarczy się otrzeć
  if (e.blockT > 0) { // obchodzenie przeszkody bokiem
    e.blockT -= dt;
    var rc = Math.cos(e.slideDir * 1.2), rs = Math.sin(e.slideDir * 1.2), nmx = mvx * rc - mvy * rs;
    mvy = mvx * rs + mvy * rc; mvx = nmx;
  }
  if (!e.fly) {
    var ewd = windSlow(mvx, mvy, WIND_SLOW); mvx *= ewd; mvy *= ewd; // śnieżyca zwalnia też wrogów
    var eter = terrainAt(e.x, e.y), esl = eter === 'venom' || eter === 'web' || e.type === 'pampa' ? 1 : (TERRAIN_SLOW[eter] || 1); // jad węża nie przeszkadza wrogom
    if (esl < 1 && e.mode !== 'charge') { mvx *= esl; mvy *= esl; if ((mvx || mvy) && Math.random() < dt * 6) terrainPuff(eter, e.x, e.y + e.r * 0.6); }
    if (eter === 'ice' && e.type !== 'penguin') { // wrogowie też się ślizgają (pingwiny są u siebie)
      var egk = Math.min(1, dt * 2.4);
      e.ix = (e.ix || 0) + (mvx - (e.ix || 0)) * egk; e.iy = (e.iy || 0) + (mvy - (e.iy || 0)) * egk; mvx = e.ix; mvy = e.iy;
    } else { e.ix = mvx; e.iy = mvy; }
    e.y += seaDrift(e.x, e.y) * dt;
    e.fireCd = (e.fireCd || 0) - dt;
    if (eter === 'fire' && e.fireCd <= 0 && !isBossType(e.type)) { // płomień parzy też wrogów
      var efz = fireAt(e.x, e.y); e.fireCd = 0.8;
      if (efz) damageEnemy(e, 1, efz.x, efz.y, 220, null);
    }
  }
  else if (flight && !isBossType(e.type)) { // w chmurach ptaki też zwalniają, a nad górami podlatują wyżej
    if (terrainAt(e.x, e.y) === 'cloud') { mvx *= 0.6; mvy *= 0.6; }
    if (flightHit(e.x, e.y, e.r)) mvy = -190;
  }
  e.x += (mvx + e.kx) * dt; e.y += (mvy + e.ky) * dt;
  var ekd = Math.min(1, dt * (eter === 'ice' ? 3.5 : 8));
  e.kx -= e.kx * ekd; e.ky -= e.ky * ekd;
  clampToArena(e);
  if (!e.fly && pushOut(e) && (mvx || mvy)) {
    if (e.blockT <= 0) { e.slideDir = Math.random() < 0.5 ? -1 : 1; e.stuckT = 0; }
    else if (land.boarding && (e.stuckT = (e.stuckT || 0) + dt) > 0.8) { e.slideDir = -e.slideDir; e.stuckT = 0; } // zaklinowany: próbuje w drugą stronę
    e.blockT = land.boarding ? 0.9 : 0.5; // na statkach więcej skrzyń i beczek do obejścia
  }

  if (e.contact && !e.air) {
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down) continue;
      var rr = e.r + p.r - 3;
      if (dist2(e.x, e.y, p.x, p.y) >= rr * rr) continue;
      var php = p.hp; hurtPlayer(p, hitDmg(e), e.x, e.y);
      if (p.hp < php && ROLES[e.type] === 'small' && e.mode === 'walk' && hopAway(e, p.x, p.y, HOP_LEN)) { e.hopCd = Math.max(e.hopCd || 0, 1.2); break; } // ugryzł i odskakuje
    }
  }
}

// Okrzyki: co jakiś czas ktoś z wrogów coś woła (dymek e.say); boss odzywa się na powitanie, a potem częściej niż inni
var SHOUTS = {
  hyena: ['Hi, hi, hi!', 'Oddawaj skarby!', 'Za Sępa!', 'Nas jest więcej!', 'To moja kość!', 'Hej, nie tak mocno!'], gull: ['Kraaa! Moje!', 'Oddaj rybkę!', 'Z góry na nich!', 'Mój! Mój! Mój!'],
  rook: ['Kraa! Ogień!', 'Szał bojowy, bracia!', 'Płoń, płoń!', 'Za Czarnoksiężnika!', 'Kra, kra, krach!'],
  bug: ['Bzzz!', 'Bzz… obiad!', 'Tylko raz ugryzę!'], pig: ['Chrum! Naprzód!', 'Kto nadepnął mi na ogon?', 'Za Guźca!', 'Kwiii!', 'W błoto z nimi!'],
  sand: ['Sssstój!', 'Ta pustynia jest nasza!', 'Gorąco ci?', 'Klap, klap!'], bandit: ['Ręce do góry!', 'Sakiewka albo guz!', 'Cicho, bo nas usłyszą!', 'To nasza ulica!'],
  ice: ['Brrr! Do ataku!', 'Zamienię cię w bałwana!', 'Zimno? Będzie zimniej!', 'Kto zabrał mi szalik?'], mine: ['To nasze złoto!', 'Kryształki! Moje!', 'Stuk, puk!'],
  iron: ['Stać! Kto idzie?', 'Za Żelazną Straż!', 'Tędy nie przejdziesz!', 'Honor i stal!'], rat: ['Abordaż!', 'Do masztu!', 'Arrr! Dajcie ser!', 'Zatopić ich!'],
  ratband: ['Jagódki są nasze!', 'Oddawaj sakiewkę!', 'Kto wszedł do naszego lasu?', 'Łapać ich, chłopaki!', 'Ser albo życie!'],
  captain: ['Tysiąc beczek sera!', 'Ja tu jestem kapitanem!', 'Do szabel, szczury!', 'Na moją brodę!'],
  djinn: ['Trzy życzenia? Zero życzeń!', 'Kto potarł moją lampę?', 'Ogień czy woda? Jedno i drugie!', 'KŁAP!'],
  boss: ['Zamienię was w żaby!', 'Moja magia jest potężna!', 'Kto śmie mi przeszkadzać?', 'Ha, ha, ha!'], archgull: ['Morze słucha tylko mnie!', 'Zmyję was z plaży!', 'KRAAA!'],
  tomb: ['Uuuu… bandaż mi się rozwiązał!', 'Kto obudził faraona?', 'Precz z grobowca!', 'Piasek wam w oczy!', 'Za faraona!'],
  pharaoh: ['Pokłońcie się słońcu!', 'Wstańcie, moi strażnicy!', 'Spałem trzy tysiące lat!', 'Kto depcze mój piasek?'], goldgolem: ['ZŁOTO… JEST… MOJE!', 'TOCZĘ SIĘ!', 'BRZĘK! BRZĘK!', 'NIE… ODDAM… ANI MONETY!'],
  sky: ['Niebo jest nasze!', 'Kto tu wypuścił latawce?', 'Hu, hu! Toporkiem go!', 'Z drogi, naziemni!', 'Trzymaj się sznurka!'], temple: ['Kamień… nie… śpi…', 'GRRRAAA!', 'Nikt nie wejdzie na szczyt!', 'Sto lat stałem bez ruchu!'],
  greendragon: ['Kto lata nad moimi górami?', 'Ptaki, do mnie!', 'Zdmuchnę wasze latawce!', 'ROAAAR!'], skorpena: ['Sssto lat czekałam na gości!', 'Obudźcie się, moje kamienie!', 'Cztery miecze, cztery cięcia!', 'Ta świątynia jessst moja!'],
  basilisk: ['Spójrz mi w oczy…', 'Ładny będzie z ciebie posąg!', 'Sssss!'], warthog: ['CHRUM! Zgniotę was!', 'Dwa kły, dwa guzy!', 'To moje góry!'],
  serpent: ['Śpię tu od tysiąca lat!', 'Kto mnie obudził?', 'Sssmaczne maluchy!'], icedragon: ['Zamarznijcie!', 'Zima nigdy się nie skończy!', 'ROAAAR!'],
  wyvern: ['Nie uciekniesz, królu!', 'Szybciej, bo was złapię!', 'SKRIII!'], kraken: ['BLUB! Mój statek!', 'Osiem macek, osiem guzów!', 'Na dno z wami!'], titan: ['KTO… BUDZI… KAMIEŃ?', 'ZGNIOTĘ!', 'JESTEM… GÓRĄ!'],
  lich: ['Umarli słuchają tylko mnie!', 'Wstawać, leniwe kości!', 'Cisza na moim cmentarzu!', 'Zostaniecie tu na zawsze!'], waspqueen: ['Bzzz! Na kolana przed królową!', 'Osy, do mnie!', 'Kto szturchał moje gniazdo?', 'Zaraz was użądlę!'], pampa: ['Kto zrywa moje pajęczyny?', 'Dzieci, do mnie!', 'Osiem nóg, osiem kopniaków!', 'Ja tu tylko mieszkam!'],
  witch: ['Kwa, kwa! Goście na obiad!', 'Do mnie, grzybki!', 'Będą z was śliczne żabki!', 'Kto mi zdeptał zioła?', 'Do kociołka z nimi!'], fish: ['Bul, bul! Do bułatów!', 'To nasze jezioro!', 'Za Szczupaka!', 'Wracajcie na brzeg!', 'Ani kropli dla was!'],
  shroom: ['Nie deptać ściółki!', 'Psik! Zarodniki!', 'Do koszyka z nimi!', 'My rośniemy w siłę!', 'Jestem niejadalny!'],
  bones: ['Klap, klap, klap!', 'Kto mnie obudził?', 'Gdzie moja druga ręka?', 'Zimno mi w kości!', 'Uuuuu…'], bonedragon: ['KTO WCHODZI DO MOJEJ KRYPTY?', 'Pozbieram się i wrócę!', 'KLEKOT, KLEKOT!']
};
var SHOUT_OF = { falcon: 'sky', owl: 'sky', cormorant: 'sky', gargoyle: 'temple', stonegolem: 'temple', mummy: 'tomb', jackal: 'tomb', scarab: 'tomb', hippo: 'tomb', irbis: 'tomb', rook: 'rook', perch: 'fish', bream: 'fish', capling: 'shroom', capknight: 'shroom', sporer: 'shroom', bigcap: 'shroom', skeleton: 'bones', bonebow: 'bones', zombie: 'bones', grey: 'hyena', blue: 'hyena', yellow: 'hyena', red: 'hyena', gull: 'gull', xbow: 'gull', flamingo: 'gull', pelican: 'gull', mosquito: 'bug', wasp: 'bug', dragonfly: 'bug', spider: 'bug',
  pig: 'pig', spearpig: 'pig', boar: 'pig', tusker: 'pig', gecko: 'sand', snake: 'sand', snakebow: 'sand', croc: 'sand', catapult: 'sand', wolf: 'bandit', opossum: 'bandit', toad: 'bandit',
  penguin: 'ice', lemming: 'ice', reindeer: 'ice', polarbear: 'ice', kobold: 'mine', golem: 'mine', ironbadger: 'iron', ironpriest: 'iron', ironratel: 'iron', ratsword: 'rat', ratgun: 'rat', ratcannon: 'rat', ratcaptain: 'captain', ratthief: 'ratband', ratblade: 'ratband', ratarcher: 'ratband', ratbrute: 'ratband' };
var shoutT = 5;
function shout(e, n) { var L = SHOUTS[SHOUT_OF[e.type] || e.type]; if (!L) return; e.say = L[n === undefined ? Math.floor(Math.random() * L.length) : n]; e.sayT = 2.4; }
function updateShouts(dt) {
  var i, e, L = [], B = null;
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (e.sayT > 0) { e.sayT -= dt; if (e.sayT <= 0) e.say = ''; }
    if (e.dead || e.spawnT > 0 || e.mode === 'under' || (e.type === 'kraken' && (e.air || e.mode === 'walk')) || !e.awake || (land.town && !nearView(e.x, e.y, 0))) continue;
    if (isBossType(e.type)) { B = e; if (!e.hello) { e.hello = true; shout(e, 0); shoutT = rand(8, 12); } } else if (SHOUT_OF[e.type]) L.push(e);
  }
  shoutT -= dt;
  if (shoutT > 0) return;
  shoutT = B ? rand(8, 13) : rand(15, 26);
  if (B && Math.random() < 0.75) shout(B); else if (L.length) shout(pick(L));
}
function separateEnemies() {
  for (var i = 0; i < enemies.length; i++) {
    var a = enemies[i];
    for (var j = i + 1; j < enemies.length; j++) {
      var b = enemies[j];
      if (a.air || b.air || a.boat || b.boat || a.fixed || b.fixed) continue;
      var dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
      var d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) continue;
      var d = Math.sqrt(d2), push = (rr - d) / d;
      var wa = b.mass / (a.mass + b.mass), wb = a.mass / (a.mass + b.mass);
      a.x -= dx * push * wa; a.y -= dy * push * wa;
      b.x += dx * push * wb; b.y += dy * push * wb;
    }
  }
}

// ---------------------------------------------------------------------------
// Aktualizacja stanów
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Jeleniowo = lobby. Kto otwiera grę, od razu stoi na rynku. W sklepach zmienia się postać, broń i strój,
// a gdy wszyscy gracze staną przy bramie po prawej, drużyna rusza na mapę wyprawy.
// ---------------------------------------------------------------------------
var roomT = 660; // zegar karczmy: według niego chodzi karczmarz (u gości ten sam co u gospodarza)
var gateT = 0, folk = [], folkT = 0; // gateT: jak długo wszyscy stoją przy bramie; folk: mieszkańcy
var GATE_WAIT = 1.6;
function goHome(n) { // n: numer miasteczka na mapie, bez niego Podgrodzie
  clearField(); restoreDiff();
  waveState = ''; gateT = 0; banner.t = 0;
  state = 'lobby';
  setLand(n || 0);
  for (var i = 0; i < players.length; i++) { resetPlayer(players[i]); players[i].shop = ''; }
  makeFolk();
  autoPlayer();
}
function autoPlayer() { // pusty rynek: czeka bohater, którego przejmie pierwszy pad, klawiatura albo telefon
  if (humans()) return;
  dropMates(); // sami towarzysze nie mają za kim chodzić
  var p = addPlayer('auto');
  p.auto = true;
}
function joinFrom(id, g) { // gracz ze wspólnego świata przyjął zaproszenie: staje obok gospodarza ze swoim bohaterem i wyposażeniem
  var i, p, pal = null; g = goodGear(g);
  if (playerBySrc(id)) return true;
  if (!g || state !== 'lobby' && state !== 'play') return false;
  if (players.length >= 4) { if (players.some(function (q) { return q.mate; })) mateGivesWay(); else if (state === 'play') botGivesWay(); }
  if (players.length >= 4) return false;
  gearBook[id] = g; for (i = 0; i < players.length; i++) if (!players[i].auto && !players[i].cpu && !pal) pal = players[i];
  p = addPlayer(id); if (!p) return false;
  if (pal && !pal.shop && waveState !== 'travel') { p.x = pal.x + 30; p.y = pal.y + 16; pushOut(p); }
  p.inv = 2; addText(p.x, p.y - 50, p.hero.short + ' dołącza!', p.col.light); return true;
}
function dropPlayer(p) { var i = players.indexOf(p); if (i >= 0) players.splice(i, 1); }
function humans() { var n = 0; for (var i = 0; i < players.length; i++) if (!players[i].cpu) n++; return n; } // żywi gracze (razem z bohaterem, który czeka na rynku)
function teamSize() { return Math.max(1, humans() + (players.length - humans()) * 0.5); } // do liczby i siły wrogów: towarzysz liczy się za pół gracza
function readyCount() { // ilu graczy stoi przy bramie i ilu jest wszystkich
  var o = { n: 0, all: 0 }, i, p;
  for (i = 0; i < players.length; i++) { p = players[i]; if (p.auto || p.cpu) continue; o.all++; if (atGate(p)) o.n++; }
  return o;
}
function atGate(p) { return !p.shop && p.x > CITY.gate.x - 118 && Math.abs(p.y - CITY.gate.y) < 105; }
function shopNear(p) { // numer sklepu, przed którego drzwiami stoi gracz, albo -1
  for (var i = 0; i < CITY.shops.length; i++) if (dist2(p.x, p.y, CITY.shops[i].x, CITY.shops[i].y + 24) < 44 * 44) return i;
  return -1;
}
function joinHome(s) { // przejęcie czekającego bohatera albo nowy gracz
  var id = String(s.id), guest = id.indexOf('neti') === 0, act = s.mx * s.mx + s.my * s.my > 0.2 || s.atk || s.sp || s.dash || s.shot, i, p;
  if (playerBySrc(s.id) || !act) return;
  if (!guest) for (i = 0; i < players.length; i++) if (players[i].auto) { p = players[i]; p.src = s.id; p.auto = false; return; }
  var want = pressed(s, 'atk');
  if (guest && !want) { // gość pojawia się już przy pierwszym ruchu; drugi gracz z tego samego komputera naciska atak
    want = true;
    for (i = 0; i < players.length; i++) if (String(players[i].src).split('_')[0] === id.split('_')[0]) want = false;
  }
  if (!want) return;
  if (players.length >= 4) { for (i = 0; i < players.length; i++) if (players[i].auto) { dropPlayer(players[i]); break; } }
  if (players.length >= 4) mateGivesWay();
  p = addPlayer(s.id);
  if (p) addText(p.x, p.y - 50, p.hero.short + ' dołącza!', p.col.light);
}
// ---------------------------------------------------------------------------
// Wnętrza: karczma, kuźnia, łuczarz, krawiec i świątynia. Pokój leży na planszy miasta, tam gdzie stoi budynek (dla reszty świata to jedna
// przeszkoda), a p.shop mówi, że gracz jest w środku. Goście liczą przedmioty sobie sami z CITY i p.shop.
// Przedmiot: { k: 'hero' | 'wpn' | 'rng' | 'fit' | 'col' | 'own', v: numer, x, y, r }; 'own' = skrzynia z własną bronią albo strojem
// ---------------------------------------------------------------------------
var ROOM_IDS = ['hero', 'wpn', 'rng', 'fit', 'mag', 'bob'], ROOMS = {};
function roomOf(M, id) { // x0, x1, y0, y1: podłoga; door: środek przejścia; out: próg od strony ulicy
  var key = (M.own || M.theme || 'home') + id, R0 = ROOMS[key], i, n, side, L = [], S, D = ROOM_DIM[id], hw = D[0] / 2;
  if (R0) return R0;
  for (i = 0; i < M.shops.length; i++) if (M.shops[i].id === id) S = M.shops[i];
  R0 = ROOMS[key] = { id: id, S: S, door: S.x, out: S.y, x0: S.x - hw, x1: S.x + hw, y0: S.y - ROOM_FRONT - D[1], y1: S.y - ROOM_FRONT, items: [], tables: [], seats: [], block: [] }; // block: wszystko, o co się wpada
  function item(k, v, x, y, r) { R0.items.push({ k: k, v: v, x: S.x + x, y: R0.y0 + y, r: r || 15 }); }
  if (id === 'hero') { // karczma: trzy stoły po dwa miejsca i lada; najpierw siadają bohaterowie, resztę zajmują mieszkańcy
    var SEAT = [[0, -1], [1, 1], [2, -1], [0, 1], [2, 1], [1, -1]];
    [[-92, 58], [92, 58], [-92, 158]].forEach(function (t) { R0.tables.push({ x: S.x + t[0], y: R0.y0 + t[1], r: 24 }); });
    for (i = 0; i < 6; i++) {
      var T = R0.tables[SEAT[i][0]], q = { t: SEAT[i][0], side: SEAT[i][1], x: T.x + SEAT[i][1] * 46, y: T.y, r: 15, hero: i < M.heroes.length ? M.heroes[i] : -1, k: M.folk[i % M.folk.length][0], v: (i * 3 + 1) % 10 };
      R0.seats.push(q);
      if (q.hero >= 0) { item('hero', q.hero, q.x - S.x, T.y - R0.y0); R0.items[R0.items.length - 1].side = q.side; }
    }
    R0.block = R0.tables.concat(R0.seats);
    for (i = 0; i < 4; i++) R0.block.push({ x: S.x + 66 + i * 28, y: R0.y0 + 160, r: 16 }); // lada
    return R0;
  }
  if (id === 'bob') { // Warsztat Bobra Benjamina: na stojakach to, co drużyna zdobyła u sołtysów (niezdobyte stoją zasłonięte)
    CHIEFS.forEach(function (C, n) { if (n < 7) item(C.k, C.v, (n - 3) * 60, 30); else item(C.k, C.v, (n % 2 ? -1 : 1) * 192, 88 + Math.floor((n - 7) / 2) * 56); });
    item('own', 0, 118, 176, 20); R0.keeper = { x: S.x, y: R0.y0 + 112, r: 22 }; R0.block = R0.items.concat([R0.keeper, { x: S.x + 44, y: R0.y0 + 114, r: 20 }, { x: S.x - 44, y: R0.y0 + 114, r: 20 }]); // bóbr między stołami
    return R0;
  }
  if (id === 'rng') for (i = 0; i < RANGED_SHOP; i++) { if (i !== FIRE_RNG) L.push(i); } else L = id === 'wpn' ? M.wpns : id === 'mag' ? M.mags : M.fits;
  n = Math.min(id === 'wpn' ? 4 : 5, L.length); side = hw - 28;
  for (i = 0; i < L.length; i++) { // pod górną ścianą, a gdy się nie mieszczą, to także po bokach
    if (id === 'mag') item('wpn', L[i], (i - (n - 1) / 2) * 92 + (n > 1 ? 20 : 0), 34);
    else if (i < n) item(id, L[i], (i - (n - 1) / 2) * (n > 4 ? 56 : 62) - (n > 4 && id === 'fit' ? 8 : 0), 30);
    else item(id, L[i], (i - n) % 2 ? side : -side, 94 + Math.floor((i - n) / 2) * 50);
  }
  if (id === 'wpn' || id === 'rng') item('own', 0, side, 143, 20);
  if (id === 'fit') { item('own', 0, 52, 174, 20); for (i = 0; i < COLORS.length; i++) item('col', i, i < COLORS.length / 2 ? 18 - hw : hw - 18, 84 + i % (COLORS.length / 2) * 33, 13); }
  R0.block = R0.items;
  return R0;
}
var VISIT = 11; // sekundy: jeden obchód karczmarza
function keeperPos(R0) { // gdzie jest karczmarz: chodzi od lady do stołu i z powrotem
  var T = roomT + ROOM_IDS.indexOf(R0.id) + (CITY.theme || 'home').length * 7, v = Math.floor(T / VISIT), ph = T / VISIT - v, k = v % 3, tb = R0.tables[k], F = { T: T, v: v, ph: ph };
  var rx = tb.x, ry = tb.y - 44, X = R0.door, Y = R0.y0 + 112, P = tb.y - R0.y0 > 100 ? [[X + 100, Y], [rx, ry]] : [[X + 100, Y], [X, Y], [X, ry], [rx, ry]]; // od lady przejściem między stołami
  var back = ph > 0.58, w = ph < 0.08 || ph > 0.92 ? 0 : ph < 0.42 ? (ph - 0.08) / 0.34 : back ? (0.92 - ph) / 0.34 : 1, len = [], d = 0, i, q;
  for (i = 1; i < P.length; i++) { len[i] = Math.sqrt(dist2(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1])); d += len[i]; }
  for (d *= w, i = 1; i < P.length - 1 && d > len[i]; i++) d -= len[i];
  q = Math.min(1, d / len[i]); F.x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * q; F.y = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * q;
  F.face = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) + (back ? Math.PI : 0);
  if (w === 0 || w === 1) F.face = Math.PI / 2; else F.face += 0.25 * (Math.cos(F.face) > 0.5 ? 1 : Math.cos(F.face) < -0.5 ? -1 : 0);
  F.wait = w === 0 || w === 1 ? 1 : 0;
  return F;
}
function nearKeeper(p) { // stoi przy Grubym Szopie
  if (p.shop !== 'hero' || CITY !== HOME) return false;
  var K = keeperPos(roomOf(CITY, 'hero')); return dist2(p.x, p.y, K.x, K.y) < 78 * 78;
}
function talkKeeper(p) { // pierwszy X: szop prosi o pomoc w kuchni, drugi: cała drużyna idzie gotować
  if (!(p.askT > 0)) { p.askT = 9; p.face = -Math.PI / 2; SND.select(); return; }
  leaveHomeFor(KITCHEN_NO);
}
// Kto na rynku w Podgrodziu zaprasza na zabawy: Marszałek na turniej, Lew na arenę, Byk w szranki
var HOSTS = ['marshal', 'lion', 'bull'];
function hostNo(k) { return k === 'lion' ? DUEL_NO : k === 'bull' ? JOUST_NO : FAIR_NO; }
function nearHost(p) { // przy kim stoi bohater ('' = przy nikim)
  if (CITY === HOME && !p.shop) for (var i = 0; i < HOSTS.length; i++) if (dist2(p.x, p.y, HOME[HOSTS[i]].x, HOME[HOSTS[i]].y) < 74 * 74) return HOSTS[i];
  return '';
}
function nearMarshal(p) { return nearHost(p) === 'marshal'; }
function talkHost(p, k) { // tak samo: pierwszy X to rozmowa, drugi zaczyna zabawę
  if (!(p.askT > 0)) { p.askT = 9; p.face = Math.atan2(HOME[k].y - p.y, HOME[k].x - p.x); SND.select(); return; }
  leaveHomeFor(hostNo(k));
}
function leaveHomeFor(n) { // cała drużyna idzie prosto z miasta na przygodę
  for (var i = players.length - 1; i >= 0; i--) { if (players[i].auto) players.splice(i, 1); else { players[i].shop = ''; players[i].askT = 0; } }
  folk = []; gateT = 0; state = 'play'; SND.wave();
  enterStage(n); beginStage();
}
function backToHost(k) { // po zabawie drużyna stoi znowu na rynku, przy tym, kto na nią zaprosił
  var M = HOME[k];
  goHome(); wave = HOME_NO;
  for (var j = 0; j < players.length; j++) if (!players[j].auto) { var p = players[j]; p.x = M.x + (p.slot - 1.5) * 26; p.y = M.y + 50; p.face = -Math.PI / 2; p.atkCd = 0.4; pushOut(p); }
}
function backToTavern() { // po gotowaniu drużyna stoi znowu w karczmie
  goHome(); wave = HOME_NO;
  for (var i = 0; i < CITY.shops.length; i++) if (CITY.shops[i].id === 'hero') for (var j = 0; j < players.length; j++) if (!players[j].auto && !players[j].cpu) { var p = players[j], R0 = roomOf(CITY, 'hero'); enterShop(p, i); p.x = R0.door + (p.slot - 1.5) * 16; p.y = R0.y1 - p.r - 2; p.atkCd = 0.4; }
}
function nearItem(p) { // przedmiot, który gracz może wziąć, albo null
  var L = p.shop ? roomOf(CITY, p.shop).items : [], best = null, bd = 1e9;
  for (var i = 0; i < L.length; i++) { var d = Math.sqrt(dist2(p.x, p.y, L[i].x, L[i].y)) - L[i].r - p.r; if (d < 24 && d < bd) { bd = d; best = L[i]; } }
  return best;
}
function hasItem(p, it) { // czy gracz ma właśnie to
  if (it.k === 'hero') return p.gear.h === it.v;
  if (it.k === 'wpn') return p.hero.wpn === it.v;
  if (it.k === 'rng') return p.hero.rng === it.v;
  if (it.k === 'fit') return p.fit === it.v;
  if (it.k === 'col') return p.gear.c === it.v;
  if (p.shop === 'bob') return p.fit === HEROES[p.gear.h].fit && p.hero.wpn === ownWpn(p);
  if (p.shop === 'rng') return p.hero.rng === p.gear.h;
  return p.shop === 'fit' ? p.fit === HEROES[p.gear.h].fit : p.hero.wpn === ownWpn(p);
}
function takeItem(p, it) {
  var g = p.gear;
  if (p.shop === 'bob' && it.k !== 'own' && !rewardWon(chiefFor(it))) { addText(p.x, p.y - 46, chiefFor(it).free ? 'Najpierw pokonajcie bossa' : 'Najpierw zadanie sołtysa', '#ffb0a0', 14); SND.block(); return; }
  if (it.k === 'fit' && fitMissing(it.v).length) { addText(p.x, p.y - 46, 'Najpierw pokonajcie: ' + fitBosses(it.v).join(', '), '#ffb0a0', 14); SND.block(); return; }
  if (it.k === 'col' && colorTaken(it.v, p)) { addText(p.x, p.y - 46, 'Ten kolor ma już kolega', '#ffb0a0', 14); SND.block(); return; }
  if (it.k === 'hero' && mateOf(it.v)) dropPlayer(mateOf(it.v)); // towarzysz oddaje swoje miejsce
  if (it.k === 'hero') { g.h = it.v; if (g.s === FIRE_RNG) g.s = -1; }
  else if (it.k === 'wpn') g.w = it.v;
  else if (it.k === 'rng') g.s = it.v;
  else if (it.k === 'fit') g.f = it.v;
  else if (it.k === 'col') g.c = it.v;
  else if (p.shop === 'bob') g.f = g.w = -1;
  else if (p.shop === 'fit') g.f = -1;
  else if (p.shop === 'rng') g.s = -1;
  else g.w = -1;
  applyGear(p); saveGear(p);
  if (it.k === 'hero' || it.k === 'fit' || it.k === 'own') healPlayer(p); // inna wielkość albo zbroja, inna liczba serc
  burst(p.x, p.y - 8, 16, p.col.light, 150);
  if (p.shop === 'wpn' && !p.hero.main) { p.swingSide = 1; p.atkT = p.hero.atkTime; } else if (p.hero.main && it.k !== 'hero' && it.k !== 'col' && it.k !== 'fit') p.shotT = 0.25; // na próbę
  SND.join();
}
function mateOf(h) { for (var i = 0; i < players.length; i++) if (players[i].mate && players[i].gear.h === h) return players[i]; return null; }
function recruit(p, h) { // kwadrat przy bohaterze w karczmie: zaprasza go do drużyny jako towarzysza; drugi raz: towarzysz wraca do stołu
  var m = mateOf(h), slot, i, D;
  if (m) { dropPlayer(m); addText(p.x, p.y - 46, m.hero.short + ' wraca do karczmy', '#ffe9b0', 14); SND.select(); return; }
  if (players.some(function (o) { return !o.auto && o.gear.h === h; })) { addText(p.x, p.y - 46, 'Ten bohater już gra', '#ffb0a0', 14); SND.block(); return; }
  slot = freeSlot(); if (slot < 0) { addText(p.x, p.y - 46, 'Drużyna jest pełna: cztery osoby', '#ffb0a0', 14); SND.block(); return; }
  m = makeMate(h, slot);
  for (i = 0; i < CITY.shops.length; i++) if (CITY.shops[i].id === p.shop) { D = CITY.shops[i]; m.x = D.x + (slot - 1.5) * 34; m.y = D.y + 44; pushOut(m); } // czeka już przed drzwiami
  addText(p.x, p.y - 46, m.hero.short + ' idzie z nami!', m.col.light, 15); SND.join();
}
function enterShop(p, i) { // przekracza próg: stoi dalej w tym samym miejscu
  p.shop = CITY.shops[i].id; p.y = Math.min(p.y, CITY.shops[i].y + p.r);
  p.atkT = 0; p.spT = 0; p.dashT = 0; p.kx = 0; p.ky = 0; p.moving = false;
  SND.creak();
}
function leaveShop(p) {
  p.shop = ''; p.atkT = 0; p.shotT = 0; p.atkCd = 0.4; p.dashCd = 0.4;
  saveGear(p); SND.creak();
}
function updateRoom(p, dt) { // chodzenie po pokoju: bez walki, atak bierze przedmiot, wyjście przez próg na dole
  var s = sources[p.src] || NULL_SRC, R0 = roomOf(CITY, p.shop), bottom = R0.y1 - p.r, deep = p.y > bottom + 1, half = ROOM_DOOR - p.r, i, it, d, a;
  p.atkT = Math.max(0, p.atkT - dt); p.shotT = Math.max(0, p.shotT - dt);
  p.moving = s.mx * s.mx + s.my * s.my > 0.04;
  if (p.moving) { p.x += s.mx * p.hero.speed * dt; p.y += s.my * p.hero.speed * dt; p.walk += dt * 14; if (p.atkT <= 0) p.face = Math.atan2(s.my, s.mx); }
  for (i = 0; i < R0.block.length; i++) {
    it = R0.block[i]; d = Math.sqrt(dist2(p.x, p.y, it.x, it.y));
    if (d < it.r + p.r) { a = d > 0.01 ? Math.atan2(p.y - it.y, p.x - it.x) : Math.PI / 2; p.x = it.x + Math.cos(a) * (it.r + p.r); p.y = it.y + Math.sin(a) * (it.r + p.r); }
  }
  if (p.y > bottom && (deep || Math.abs(p.x - R0.door) < half + 12)) { // w przejściu: framuga sama naprowadza na środek
    p.x = clamp(p.x, R0.door - half - 12, R0.door + half + 12);
    d = clamp(p.x, R0.door - half, R0.door + half) - p.x; p.x += clamp(d, -160 * dt, 160 * dt);
    if (p.y > R0.out + p.r + 1) { leaveShop(p); return; }
  } else { p.x = clamp(p.x, R0.x0 + p.r, R0.x1 - p.r); p.y = clamp(p.y, R0.y0 + p.r, bottom); }
  it = nearItem(p);
  p.askT = nearKeeper(p) ? Math.max(0, (p.askT || 0) - dt) : 0;
  if (!it && nearKeeper(p) && pressed(s, 'atk')) { talkKeeper(p); return; }
  if (it && it.k === 'hero' && pressed(s, 'sp')) { p.face = Math.atan2(it.y - p.y, it.x - p.x); recruit(p, it.v); return; }
  if (it && pressed(s, 'atk')) { takeItem(p, it); p.face = Math.atan2(it.y - p.y, it.x - p.x); }
}
function updateLobby(dt) {
  var i, p, s, r;
  FX.tick(dt); if (!players.some(function (q) { return q.askT > 0; })) roomT += dt; // w czasie rozmowy szop stoi i czeka
  for (i = players.length - 1; i >= 0; i--) { // gracz, którego pad się rozłączył, zwalnia miejsce
    s = sources[players[i].src];
    if (!players[i].auto && !players[i].cpu && (!s || !s.connected)) players.splice(i, 1);
  }
  eachSource(function (q) {
    if (state !== 'lobby') return;
    if (pressed(q, 'opt')) { state = 'pause'; return; }
    joinHome(q);
  });
  if (state !== 'lobby') return;
  autoPlayer();
  if (scene) { updateFolk(dt); updateScene(dt); return; }
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.auto) continue;
    if (p.cpu) { updatePlayer(p, dt); continue; } // towarzysz czeka przed sklepem i chodzi za graczami
    if (p.shop) { updateRoom(p, dt); if (state !== 'lobby') return; continue; }
    s = sources[p.src]; r = shopNear(p);
    if (r >= 0 && s && s.my < -0.5 && p.y < CITY.shops[r].y + p.r + 4 && Math.abs(p.x - CITY.shops[r].x) < 26) { enterShop(p, r); continue; } // idzie w drzwi
    var host = nearHost(p);
    p.askT = host ? Math.max(0, (p.askT || 0) - dt) : 0;
    if (s && host) { // przy Marszałku, Lwie i Byku X to rozmowa, a nie cios
      if (pressed(s, 'atk')) { talkHost(p, host); if (state !== 'lobby') return; }
      p.atkCd = Math.max(p.atkCd, 0.15);
    }
    if (s && nearMayor(p)) { if (pressed(s, 'atk')) { p.face = Math.atan2(mayorSpot().y - p.y, mayorSpot().x - p.x); mayorTalk(); return; } p.atkCd = Math.max(p.atkCd, 0.15); }
    updatePlayer(p, dt);
    p.ammo = MAXAMMO; // w domu strzał nie brakuje
  }
  updateHeroShots(dt);
  updateSpells(dt);
  updateFolk(dt);
  r = readyCount();
  if (r.all && r.n === r.all) { gateT += dt; if (gateT >= GATE_WAIT) startGame(); }
  else gateT = 0;
}

// --- mieszkańcy
var FOLK_KINDS = ['sheep', 'kangaroo', 'lizard', 'mole', 'turtle', 'squirrel', 'fox', 'bear', 'hare', 'fennec'];
var FOLK_SPEED = [44, 78, 62, 36, 22, 96, 70, 34, 86, 80, 0, 0, 74, 0, 0, 76, 52, 44, 58, 66, 48, 44, 60, 78, 82, 42, 60, 80, 0, 50, 0, 0, 40, 92, 62]; // 12: smoczek (10 i 11 to karczmarze, 13 i 14 kapłani); 15 żaba, 16 traszka, 17 aksolotl, 18 salamandra, 27 mysz, 28 nosorożec, 29 świstak, 32 koala, 33 hiena, 34 orzeł
var FOLK_SAY = ['Chwała Królowi!', 'Dobrze się tu mieszka.', 'Piękny dziś dzień!', 'Niech żyje Jeleniowo!', 'Świeże bułeczki pachną aż tutaj!', 'Król dba o nas wszystkich.', 'Słyszeliście? Bandyci uciekli!', 'Nie ma to jak w domu.', 'Dobrego dnia, sąsiedzie!'];
var FOLK_OWN = [ // to mówi tylko ten gatunek
  ['Beee! Znaczy: dzień dobry!', 'Zima niestraszna, mam wełnę.'], ['Hop, hop, na targ!', 'W kieszeni mam zakupy.'], ['Ach, słoneczko…', 'Ten kamień jest taki ciepły.'],
  ['Kto zgasił światło?', 'Wykopałem nową piwnicę!'], ['Powoli, powoli…', 'Po co się spieszyć?'], ['Kto widział moje orzeszki?', 'Jeden orzech, dwa orzechy…'],
  ['Chytry lis zawsze ma plan.', 'Moja kita, moja duma!'], ['Mrrr… zimą powinienem spać.', 'Ktoś mówił: miód?'], ['Kic, kic, ale śnieg!', 'Uszy mi marzną!'], ['Tymi uszami słyszę wszystko!', 'Piasek? Lubię piasek.'], , , , , ,
  ['Kum, kum, dzień dobry!', 'Kto pierwszy na liściu?'], ['Byle było mokro.', 'Plamki? Mam je od urodzenia!'], ['Moje skrzela są najmodniejsze.', 'Uśmiecham się zawsze.'], ['Ciepło mi nawet w deszczu.', 'Żółte plamy przynoszą szczęście.']];
var FOLK_KID = ['Goń mnie!', 'Berek!', 'Mamo, kupisz bułeczkę?', 'Też będę bohaterem!', 'Daleko jeszcze?'];
var FOLK_HERO = ['O! #!', 'Patrzcie, to #!', 'Dzień dobry! # we własnej osobie!', 'Hurra! # znów w mieście!', 'Z taką drużyną śpię spokojnie.', 'Powodzenia na wyprawie!'];
var FOLK_HERO_KID = ['O! #!', 'Mamo, mamo! To #!', 'Jak urosnę, będę jak #!', 'Pokażesz mi swoją broń?'];
var HERO_SHE = [3, 4]; // Rzekotka i Łatka
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
function folkSpot(x, y, d0, d1, r) { // wolne miejsce, do którego da się dojść w linii prostej (d0 = 0: gdziekolwiek w mieście)
  for (var tr = 0; tr < 14; tr++) {
    var a = Math.random() * Math.PI * 2, d = rand(d0, d1), tx = d0 ? x + Math.cos(a) * d : rand(60, CITY.w - 60), ty = d0 ? y + Math.sin(a) * d * 0.7 : rand(120, CITY.h - 50), ok = true;
    if (tx < 60 || tx > CITY.w - 60 || ty < ARENA.y0 + 24 || ty > ARENA.y1 - 20 || blockedAt(tx, ty, r)) continue;
    for (var q = 14; d0 && ok && q < d; q += 14) if (blockedAt(x + (tx - x) * q / d, y + (ty - y) * q / d, r - 3)) ok = false;
    if (ok) return { x: tx, y: ty };
  }
  return null;
}
function makeFolk() {
  var k, i, j, n = 0, f, mums;
  folk = []; folkT = 1.5;
  function add(k, kid, x, y, mum) {
    var q = folkSpot(x, y, kid ? 20 : 0, 60, 11) || (kid ? { x: x + 16, y: y + 10 } : CITY.spawn);
    f = { id: n++, k: k, kid: kid, v: Math.floor(Math.random() * 10), r: kid ? 8 : 12, x: q.x, y: q.y, face: Math.random() * 6, walk: 0, mum: mum, tx: q.x, ty: q.y, wait: rand(0, 3), say: '', sayT: 0, coolT: 0 };
    folk.push(f);
    return f;
  }
  for (j = 0; j < CITY.folk.length; j++) {
    k = CITY.folk[j][0]; mums = [];
    for (i = 0; i < CITY.folk[j][1]; i++) mums.push(add(k, 0, 0, 0, -1));
    for (i = 0; i < CITY.folk[j][2]; i++) add(k, 1, mums[i % mums.length].x, mums[i % mums.length].y, mums[i % mums.length].id);
  }
  if (CITY === HOME && done.jajo !== undefined) add(12, 0, CITY.spawn.x + 70, CITY.spawn.y - 40, -1); // wykluty w Smoczym Jaju
}
function folkSay(f, t) { if (f.k === 12) t = pick(['Pii! Ogień!', 'Grrr… hik!', 'Mama? Tata?', 'Lubię was!', 'Umiem już trochę latać!']); f.say = t; f.sayT = 2.2 + t.length * 0.05; f.coolT = f.sayT + rand(6, 11); }
function updateFolk(dt) {
  var i, j, f, p, near, best, d, q, sp, talk = 0, free = [];
  for (i = 0; i < folk.length; i++) {
    f = folk[i];
    if (f.sayT > 0) { f.sayT -= dt; if (f.sayT <= 0) f.say = ''; else talk++; }
    if (f.coolT > 0) f.coolT -= dt;
    near = null; best = 66 * 66;
    for (j = 0; j < players.length; j++) { p = players[j]; if (p.auto || p.shop) continue; d = dist2(p.x, p.y, f.x, f.y); if (d < best) { best = d; near = p; } }
    if (near && f.coolT <= 0 && talk < 5) { // bohater obok: zatrzymuje się, odwraca i wita
      var t = pick(f.kid ? FOLK_HERO_KID : FOLK_HERO).replace('#', near.hero.short);
      if (HERO_SHE.indexOf(near.heroIdx) >= 0) t = t.replace('wrócił ', 'wróciła ');
      folkSay(f, t); talk++;
      f.wait = Math.max(f.wait, 1.8); f.tx = f.x; f.ty = f.y;
    }
    if (near && f.sayT > 0) f.face = Math.atan2(near.y - f.y, near.x - f.x);
    if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) folkGoal(f); continue; }
    d = Math.sqrt(dist2(f.x, f.y, f.tx, f.ty)); sp = FOLK_SPEED[f.k] * (f.kid ? 1.25 : 1) * dt;
    if (d <= sp + 1) { f.wait = f.kid ? rand(0.2, 1.4) : rand(1, 4.5); continue; }
    f.face = Math.atan2(f.ty - f.y, f.tx - f.x);
    f.x += (f.tx - f.x) / d * sp; f.y += (f.ty - f.y) / d * sp; f.walk = (f.walk + dt * (4 + FOLK_SPEED[f.k] * 0.09)) % (Math.PI * 2);
    q = pushOut(f); clampToArena(f);
    if (q) f.wait = rand(0.3, 1);
  }
  folkT -= dt;
  if (folkT <= 0) { // co chwilę ktoś na ekranie coś mówi
    folkT = rand(1.3, 2.8);
    for (i = 0; i < folk.length; i++) { f = folk[i]; if (f.coolT <= 0 && !f.say && nearView(f.x, f.y, -70)) free.push(f); }
    if (free.length && talk < 4) { f = pick(free); folkSay(f, f.kid ? pick(FOLK_KID) : (Math.random() < 0.35 ? pick(FOLK_OWN[f.k] || FOLK_SAY) : pick(CITY.say || FOLK_SAY))); }
  }
}
function folkGoal(f) {
  var m = f.mum >= 0 ? folk[f.mum] : null, q;
  if (m && dist2(m.x, m.y, f.x, f.y) > 110 * 110) q = folkSpot(m.x, m.y, 18, 60, 9); // dziecko dogania rodzica
  q = q && lineFree(f, q) ? q : folkSpot(f.x, f.y, f.kid ? 30 : 60, f.kid ? 100 : 260, f.r);
  if (q) { f.tx = q.x; f.ty = q.y; } else f.wait = 0.8;
}
function lineFree(a, b) {
  var d = Math.sqrt(dist2(a.x, a.y, b.x, b.y));
  for (var q = 14; q < d; q += 14) if (blockedAt(a.x + (b.x - a.x) * q / d, a.y + (b.y - a.y) * q / d, 5)) return false;
  return true;
}
// Goście dostają mieszkańców w skrócie: same liczby i to, co mówią, i tylko tych z ekranu
function packFolk() {
  var o = [], i, f, x, y;
  for (i = 0; i < folk.length; i++) {
    f = folk[i]; x = Math.round(f.x * 10) / 10; y = Math.round(f.y * 10) / 10;
    if (!nearView(x, y, 60)) continue;
    o.push([f.id, f.k, f.kid, f.v, x, y, Math.round(f.face * 10) / 10, Math.round(f.walk * 10) / 10, f.wait > 0 ? 1 : 0, f.say]);
  }
  return o;
}
function unpackFolk(l) {
  var o = [], i, a;
  for (i = 0; l && i < l.length; i++) { a = l[i]; o.push({ id: a[0], k: a[1], kid: a[2], v: a[3], x: a[4], y: a[5], face: a[6], walk: a[7], wait: a[8], say: a[9], r: a[2] ? 8 : 12, mum: -1 }); }
  return o;
}

function updateTest() {
  eachSource(function (s) {
    if (state === 'test' && (pressed(s, 'test') || (!s.isPad && pressed(s, 'opt')))) state = 'pause';
  });
}

function updatePause() {
  eachSource(function (s) {
    if (state !== 'pause') return;
    if (pressed(s, 'test')) state = 'test';
    else if (pressed(s, 'opt') || pressed(s, 'atk')) state = land.home ? 'lobby' : 'play';
    else if (pressed(s, 'dash') && land.home && String(s.id).indexOf('neti') !== 0) openTitle(); // z miasta do menu głównego
    else if (pressed(s, 'tri')) {
      if (land.home) { // gracz, który to nacisnął, odchodzi z gry (ostatni zostaje)
        var me = playerBySrc(s.id);
        if (me && humans() > 1) { dropPlayer(me); state = 'lobby'; }
      } else if (waveState === 'travel') goHome(); else leaveStage(); // z krainy na mapę, z mapy do Jeleniowa
    }
  });
}

function updateGameOver(dt) {
  overTimer += dt;
  FX.tick(dt);
  if (overTimer < 1.2) return;
  eachSource(function (s) {
    if (state !== 'gameover') return;
    if (pressed(s, 'atk')) leaveStage();
    else if (pressed(s, 'opt') || pressed(s, 'tri')) goHome();
  });
}

function updatePlay(dt) {
  var i, j, fresh = []; // fresh: kto dołączył w tej klatce
  // Dołączanie w trakcie gry i pauza
  eachSource(function (s) {
    if (state !== 'play') return;
    if (pressed(s, 'atk') && !playerBySrc(s.id) && (players.length < 4 || botGivesWay())) {
      var np = addPlayer(s.id);
      if (np) { fresh.push(s.id); np.inv = 2; addText(np.x, np.y - 30, np.hero.short + ' dołącza!', np.col.light); }
    }
    if (pressed(s, 'opt') && (!s.isPad || playerBySrc(s.id))) state = 'pause';
  });
  if (state !== 'play') return;
  if (scene && (waveState !== 'travel' || travelT >= 0.8)) { FX.tick(dt); updateScene(dt, fresh); return; }

  updateRaids(dt);
  // Wyprawa: mapa, na której drużyna chodzi drogami, a X w każdej chwili zaczyna walkę w krainie, w której stoi
  if (waveState === 'travel') {
    travelT += dt;
    if (!travelGo) {
      if (travelT >= 0.8) updateMap(dt, fresh);
    } else {
      travelOutT += dt;
      if (!travelBuilt && travelOutT >= 0.3) {
        collectPickups();
        var goal = missionAt(travelLand());
        enterStage(goal, gladesOf(goal) ? 1 : 0);
        travelBuilt = true;
      }
      if (travelOutT >= 0.8) beginStage();
    }
    return;
  }

  if (visiting() && waveState === 'fight') talkChiefs(dt);
  for (i = 0; i < players.length; i++) { if (duelOn()) duelAs(players[i]); updatePlayer(players[i], dt); }
  if (duelOn()) duelAs(null);
  if (cart) updateCart(dt);
  if (chase) updateChase(dt);
  if (flight) updateFlight(dt);
  if (storm) updateStorm(dt);
  if (hamlet) updateHamlet(dt);
  if (quest) QK().step(quest, dt);
  if (ship) updateShip(dt);
  if (castle) updateGuards(dt); else if (allies.length) updateAllies(dt);
  if (village) updateVillage(dt);
  for (i = pools.length - 1; i >= 0; i--) if (pools[i].life) { pools[i].life -= dt; if (pools[i].life <= 0) pools.splice(i, 1); } // kałuże jadu wysychają
  if (pools.length) for (i = 0; i < players.length; i++) { // jadowita sadzawka parzy
    var pz = players[i];
    if (!pz.down && (terrainAt(pz.x, pz.y) === 'poison' || terrainAt(pz.x, pz.y) === 'venom')) {
      pz.poisonT = (pz.poisonT || 0) + dt;
      if (pz.poisonT > 0.9) { pz.poisonT = 0; if (pz.inv <= 0) addText(pz.x, pz.y - 34, 'JAD!', '#a8ff5a', 15); hurtPlayer(pz, 1, pz.x, pz.y + 1); }
    } else pz.poisonT = 0;
  }

  // Podnoszenie powalonych kolegów
  for (i = 0; i < players.length; i++) {
    var p = players[i];
    if (!p.down || duelOn()) continue; // na arenie powalony czeka na następną rundę
    var helper = null;
    for (j = 0; j < players.length; j++) {
      var q = players[j];
      if (q === p || q.down) continue;
      var rr = p.r + q.r + (flight ? 40 : 24);
      if (dist2(p.x, p.y, q.x, q.y) < rr * rr) { helper = q; break; }
    }
    if (helper) {
      p.revive += dt;
      if (p.revive >= REVIVE_TIME) {
        p.down = false; p.hp = 3; p.inv = 2; p.revive = 0;
        helper.score += 50;
        addText(p.x, p.y - 30, 'URATOWANY!', '#7dffb0', 18);
        burst(p.x, p.y, 20, p.col.light, 180);
        SND.revive();
      }
    } else p.revive = Math.max(0, p.revive - dt);
  }

  var realN = players.length; // na chwilę: wrogowie widzą króla, wóz z końmi i legionistów jak bohaterów
  if (king) { if (chase) updateChaseKing(dt); else updateKing(dt); if (!king.down) players.push(king); }
  if (cart && !cart.done) for (i = 0; i < cart.parts.length; i++) players.push(cart.parts[i]);
  for (i = 0; i < allies.length; i++) if (!allies[i].down) players.push(allies[i]);
  for (i = 0; i < enemies.length; i++) updateEnemy(enemies[i], dt);
  separateEnemies();
  updateShouts(dt);
  for (i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);

  // Znaczniki pojawiania się wrogów
  for (i = marks.length - 1; i >= 0; i--) {
    marks[i].t -= dt;
    if (marks[i].t <= 0) { enemies.push(makeEnemy(marks[i].type, marks[i].x, marks[i].y)); marks.splice(i, 1); }
  }

  // Pociski
  for (i = projectiles.length - 1; i >= 0; i--) {
    var pr = projectiles[i];
    var prw = windSlow(pr.vx, pr.vy, WIND_SHOT);
    pr.x += pr.vx * dt * prw; pr.y += pr.vy * dt * prw; pr.life -= dt;
    var gone = pr.life <= 0 || pr.x < ARENA.x0 || pr.x > ARENA.x1 || pr.y < ARENA.y0 || pr.y > ARENA.y1;
    if (!gone && isSwarm(pr)) gone = steerBees(pr, dt);
    if (!gone && !isSwarm(pr) && projectileBlocked(pr)) { gone = true; burst(pr.x, pr.y, 4, '#9b6b3a', 80); } // drzewa i kamienie zatrzymują pociski
    if (!gone) {
      for (j = 0; j < players.length; j++) {
        var pl = players[j];
        if (pl.down || pl.inv > 0 || dodging(pl)) continue;
        var r2 = pr.r + pl.r + (pl.hero.shield ? 8 : 0);
        if (dist2(pr.x, pr.y, pl.x, pl.y) < r2 * r2) {
          // Tarcza Witka blokuje pociski lecące z przodu
          if (shieldBlocks(pl, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05)) {
            showBlock(pl, pr.x, pr.y);
            if (pl.guardT > 0 && ULTS[pl.hero.wpn] && ULTS[pl.hero.wpn].mirror) heroShots.push({ x: pr.x, y: pr.y, vx: -pr.vx * 1.4, vy: -pr.vy * 1.4, r: 6, kind: 'bolt', dmg: 2, kb: 160, pierce: 1, splash: 0, life: 1.2, p: pl, hit: [], rot: 0 }); // lustrzana tarcza odsyła pocisk
          }
          else if (pr.kind === 'net') { // siatka gekona nie rani, tylko spowalnia
            if (!pl.npc) { pl.netT = NET_TIME; pl.netW = !!pr.web; addText(pl.x, pl.y - 34, pr.web ? 'SIEĆ!' : 'SIATKA!', pr.web ? '#ffffff' : '#e8d9a0', 15); SND.toss(); }
          }
          else if (pr.kind === 'ice') iceHit(pl, pr.dmg, pr.x, pr.y, 0);
          else if (pr.kind === 'frog') frogHit(pl);
          else hurtPlayer(pl, pr.dmg, pr.x, pr.y);
          if (isSwarm(pr) && !pr.n) { pr.n = 1; break; } // rój kąsa dwa razy
          gone = true; break;
        }
      }
    }
    if (gone) projectiles.splice(i, 1);
  }

  updateHeroShots(dt);
  updateSpells(dt);

  // Czary Arcymewy: gejzery i krople spadające z nieba; po ostrzeżeniu tryska woda
  for (i = hazards.length - 1; i >= 0; i--) {
    var hz = hazards[i];
    hz.t -= dt;
    if (hz.t <= 0 && !hz.done) {
      hz.done = true;
      var drop = hz.kind === 'drop';
      for (j = 0; j < players.length; j++) {
        var hp3 = players[j], hr3 = hz.r + hp3.r * (drop ? 0.2 : 0.5);
        if (!hp3.down && dist2(hz.x, hz.y, hp3.x, hp3.y) < hr3 * hr3) { if (hz.kind === 'hex') hexHit(hp3); else if (hz.kind === 'roots') rootHit(hp3); else if (hz.kind === 'icicle') iceHit(hp3, 1, hz.x, hz.y + 1, 1.3); else hurtPlayer(hp3, 1, hz.x, hz.y + 1); }
      }
      if (hz.kind === 'venom') { // kula jadu rozlewa się w trującą kałużę
        burst(hz.x, hz.y, 16, '#a8ff5a', 190, 5); SND.splash();
        pools.push({ x: hz.x, y: hz.y, rx: 44, ry: 27, poison: true, life: VENOM_LIFE, max: VENOM_LIFE });
        if (pools.length > 24) pools.shift();
      }
      else if (hz.kind === 'hex') burst(hz.x, hz.y, 14, '#c66bff', 150, 4);
      else if (hz.kind === 'ink') { burst(hz.x, hz.y, 16, '#2a2038', 190, 5); SND.splash(); pools.push({ x: hz.x, y: hz.y, rx: 42, ry: 26, ink: true, life: 6, max: 6 }); if (pools.length > 24) pools.shift(); }
      else if (hz.kind === 'icicle') { burst(hz.x, hz.y, 18, '#d8f4ff', 220, 5); fxShake(3); SND.block(); }
      else if (hz.kind === 'soul') { burst(hz.x, hz.y, 20, '#7dff9a', 210, 5); burst(hz.x, hz.y, 6, '#efe8d0', 150, 4); fxShake(3); SND.fireShot(); }
      else if (hz.kind === 'sun') { burst(hz.x, hz.y, 22, '#ffe14a', 230, 5); burst(hz.x, hz.y, 8, '#ffffff', 150, 4); fxShake(3); SND.fireShot(); }
      else if (hz.kind === 'roots') { burst(hz.x, hz.y, 16, '#8a6236', 170, 5); burst(hz.x, hz.y, 8, '#6f9e3a', 130, 4); SND.wood(); }
      else if (hz.kind === 'flame') { burst(hz.x, hz.y, 18, '#ff8a1a', 220, 5); burst(hz.x, hz.y, 8, '#ffe066', 150, 4); fxShake(3); SND.fireShot(); }
      else if (hz.kind === 'boulder') { burst(hz.x, hz.y, 24, '#b9a07a', 240, 5); burst(hz.x, hz.y, 8, '#6e6a62', 160, 6); fxShake(6); SND.slam(); if (ship && ship.mast && dist2(hz.x, hz.y, ship.mast.x, ship.mast.y) < (hz.r + 16) * (hz.r + 16)) hurtMast(3, hz.x, hz.y); }
      else if (drop) { burst(hz.x, hz.y, 10, '#d8f2ff', 160, 4); if (Math.random() < 0.4) SND.drip(); }
      else {
        burst(hz.x, hz.y, 22, '#d8f2ff', 230, 5); burst(hz.x, hz.y, 10, '#3d86c8', 150, 4);
        fxShake(4);
        SND.splash();
      }
    }
    if (hz.t < -0.4) hazards.splice(i, 1);
  }
  players.length = realN;
  updateSea(dt);
  if (castle) updateCastle(dt);

  // Znajdźki
  for (i = pickups.length - 1; i >= 0; i--) {
    var pk = pickups[i];
    pk.t += dt; pk.life -= dt;
    pk.x += pk.vx * dt; pk.y += pk.vy * dt;
    pk.vx *= 0.9; pk.vy *= 0.9;
    clampToArena(pk);
    pushOut(pk);
    if (pk.life <= 0) { pickups.splice(i, 1); continue; }
    var who = pk.type === 'ammo' ? nearestNeedy(pk.x, pk.y) : nearestPlayer(pk.x, pk.y);
    if (!who) continue;
    var dd = Math.sqrt(dist2(pk.x, pk.y, who.x, who.y));
    if (dd < 80 && dd > 0) { pk.x += (who.x - pk.x) / dd * 260 * dt; pk.y += (who.y - pk.y) / dd * 260 * dt; }
    if (dd < who.r + pk.r + 4) {
      if (pk.type === 'ammo') {
        who.ammo = Math.min(MAXAMMO, who.ammo + AMMO_PICK);
        addText(who.x, who.y - 28, '+' + AMMO_PICK + ' strzały', '#ffe9a8');
        SND.ammo();
      } else if ((pk.type === 'heart' || pk.type === 'fruit')) {
        if (who.hp < (who.maxhp || MAXHP)) { who.hp++; addText(who.x, who.y - 28, '+1 serce', '#ff7a8a'); }
        else { who.score += 20; addText(who.x, who.y - 28, '+20', '#ffd34d'); }
        SND.heart();
      } else {
        who.score += 10; addText(who.x, who.y - 28, '+10', '#ffd34d');
        SND.coin();
      }
      pickups.splice(i, 1);
    }
  }

  FX.tick(dt);

  // Fale
  if (waveState === 'intro') {
    waveTimer -= dt;
    if (waveTimer <= 0) waveState = 'fight';
  } else if (waveState === 'fight') {
    if (tut) updateTut(dt);
    if (town) updateTown(dt);
    if (isBoss(wave) && !castle && !stagePart) updateBossSoldiers(dt);
    spawnTimer -= dt;
    var cap = land.battle ? 14 + players.length * 8 : castle ? 14 + players.length * 6 : Math.min(36, 7 + players.length * 6);
    var endless = (cart && !cart.done) || (village && !village.done && !land.bucket); // wrogowie nadchodzą, dopóki trwa zadanie
    if (endless && spawnQueue.length < 1) spawnQueue.push(randomPig());
    if ((cart && cart.done) || (village && village.done)) spawnQueue.length = 0;
    if (spawnQueue.length && spawnTimer <= 0 && !(ship && !ship.deep) && enemies.length + marks.length < cap) {
      spawnFromQueue();
      spawnTimer = (endless ? Math.max(0.8, 1.7 - lvl() * 0.03) / DIFF[diff].n : (land.battle ? 0.28 : castle ? 1.05 : hamlet ? 1.7 : Math.max(0.3, 1.0 - lvl() * 0.04))) / Math.max(1, players.length);
    }
    var finished = visiting() ? false : quest ? quest.done : cart ? cart.done : (village ? village.done : ((!tut || TUT[tut.step] === 'fight') && !spawnQueue.length && !marks.length && !enemies.length && !gangsLeft()));
    if (town && town.gems) finished = !gemsLeft(); // liczą się tylko kryształy
    if (stagePart > 0) { if (gladeOut) updateGladeExit(dt); else if (finished) openGlade(); else if (DEBUG) skipGlade(dt); finished = false; }
    if (finished) {
      waveState = 'clear'; waveTimer = 2.5;
      var won = raidOn(atOf(wave)); if (won) winRaid(won);
      var xpText = markDone();
      if (quest || cart || village || (town && town.gems)) { // reszta wrogów ucieka
        for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 10, ETYPES[enemies[i].type].col, 150);
        enemies = []; marks = []; projectiles = [];
      }
      if (quest) {
        var qe = QK().end(quest); showBanner(qe[0], qe[1], '+' + qe[2] + ' dla każdego bohatera');
        for (i = 0; i < players.length; i++) { players[i].score += qe[2]; players[i].hold = ''; players[i].duck = false; }
      } else if (cart) {
        showBanner('DOJECHALIŚCIE!', 'Zagórze czeka na was!', '+60 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 60;
      } else if (land.bucket) {
        showBanner('POŻAR UGASZONY!', 'Uratowaliście ' + village.saved + ' z ' + village.total + ' ' + SETTLERS[land.settle].whom, land.name + ' dziękuje! +50 dla każdego strażaka');
        for (i = 0; i < players.length; i++) players[i].score += 50;
      } else if (village) {
        showBanner('MYSZKI URATOWANE!', 'Uratowaliście ' + village.saved + ' z ' + village.total + ' myszek', 'Białe Drzewo dziękuje!');
      } else if (hamlet) {
        showBanner('WIOSKA URATOWANA!', land.name + ' dziękuje! Zostało ' + SETTLERS[land.settle].whom + ': ' + hamlet.folk.length + ' z ' + hamlet.total, '+10 za każdego mieszkańca');
        for (i = 0; i < players.length; i++) players[i].score += hamlet.folk.length * 10;
        for (i = 0; i < hamlet.folk.length; i++) { hamlet.folk[i].by = 0; hamlet.folk[i].say = 'HURRA!'; hamlet.folk[i].sayT = 2.4; }
      } else if (ship && !ship.deep) {
        showBanner('MASZT OCALONY!', 'Morskie Szczury uciekają!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
      } else if (town && town.gems) {
        showBanner('WSZYSTKIE KRYSZTAŁY!', 'Kryształy otwierają przejście do podziemi!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
      } else if (land.night) {
        showBanner('WIOSKA URATOWANA!', land.name + ' dziękuje! Poziom: ' + DIFF[diff].name, won && won.lv < DIFF.length - 1 ? 'Następny najazd będzie trudniejszy. +100 dla każdego bohatera' : '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
      } else if (town) {
        showBanner(land.mine ? 'KOPALNIA WOLNA!' : land.port ? 'PORT URATOWANY!' : 'JELENIOWO URATOWANE!', land.mine ? 'Koboldy oddają złoto!' : 'Bandyci przepędzeni!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
      } else if (land.siege) {
        showBanner('ZAMEK OCALONY!', 'Księstwo Orła dziękuje!', '+50 dla każdego bohatera i +20 za każdego strażnika na nogach');
        for (i = 0; i < players.length; i++) players[i].score += 50 + squadUp(players[i].slot) * 20;
      } else if (land.battle) {
        showBanner('ZWYCIĘSTWO!', 'Lisi Legion dziękuje!', '+20 za każdego swojego legionistę na nogach');
        for (i = 0; i < players.length; i++) players[i].score += squadUp(players[i].slot) * 20;
      } else if (castle) { // nagroda za obronę zamku
        showBanner('ZAMEK OBRONIONY!', 'Flaga wciąż powiewa!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
        for (i = 0; i < 6; i++) dropPickup(castle.flag.x, castle.flag.y + 20, 'coin');
      } else if (king && !king.down) { // nagroda za ocalenie króla
        showBanner('KRÓL OCALONY!', 'Dziękuję, dzielni rycerze!', '+50 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 50;
        for (i = 0; i < 4; i++) dropPickup(king.x, king.y, i % 2 ? 'coin' : 'heart');
      } else if (tut) showBanner('SZKOLENIE UKOŃCZONE!', story ? 'Król Raul Ojro będzie zadowolony' : 'Teraz wybierzcie drogę na mapie', story ? 'Wróćcie do niego z dobrą nowiną!' : 'Im dalej od Podgrodzia, tym trudniej.');
      else if (isBoss(wave)) showBanner('BOSS POKONANY!', land.name, 'Poziom: ' + DIFF[diff].name);
      else showBanner('KRAINA UKOŃCZONA!', land.name, 'Poziom: ' + DIFF[diff].name);
      banner.xp = xpText;
      SND.clear();
      for (i = 0; i < players.length; i++) {
        var pp = players[i];
        if (pp.down) { pp.down = false; pp.hp = 2; pp.inv = 2; pp.revive = 0; }
        else pp.hp = Math.min(pp.maxhp, pp.hp + 1);
      }
    }
  } else if (waveState === 'clear') {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      tut = null; if (STAGES[wave].next) { collectPickups(); enterStage(STAGES[wave].next, 1); beginStage(); } else goToMap(wave); // Ruiny Uldahar prowadzą prosto do podziemi
    }
  }

  // Koniec gry, gdy wszyscy leżą
  var allDown = players.length > 0 && !duelOn();
  for (i = 0; i < players.length; i++) if (!players[i].down) allDown = false;
  if (allDown) {
    state = 'gameover'; overTimer = 0;
    SND.over();
  }
}

// ---------------------------------------------------------------------------
// Przygody: krainy z własnymi zasadami zamiast fal wrogów (pole quest w definicji krainy)
// ---------------------------------------------------------------------------
// quest to cały stan przygody (idzie do gości). Każdy rodzaj ma w QUESTS: make (stan), spot (gdzie staje bohater),
// step (co klatkę), hands (przyciski; true = w tej klatce bez broni) i niekiedy clamp, nav (dokąd idzie wróg), pace (tempo marszu).
// p.hold: co bohater niesie ('' = nic), p.duck: schylony albo skrada się (kwadrat).
var quest = null;
function QK() { return quest ? QUESTS[quest.kind] : null; }
function questOn() { return !!quest && waveState === 'fight' && state === 'play' && !quest.done && !quest.lost; }
function questLose(title, why) { if (!questOn()) return; quest.lost = title; quest.why = why; allHeroesDown(); }
function questSay(p, t, col) { addText(p.x, p.y - (p.hero ? p.hero.top : 30) - 16, t, col || '#ffe9a0', 14); }
function questSpawn(type, x, y) { marks.push({ x: clamp(x, ARENA.x0 + 16, ARENA.x1 - 16), y: clamp(y, ARENA.y0 + 16, ARENA.y1 - 16), type: type, t: 0.9, max: 0.9 }); }
function questHurt(p) { // bohater dostał cios: upuszcza to, co niesie
  if (!quest || !p.hold) return;
  if (quest.kind === 'egg') dropEgg(p, true);
  else if (quest.kind === 'giant') { if (p.down) dropKey(p); }
  else { p.hold = ''; questSay(p, 'Upuszczone!', '#ffb0b0'); }
}
function near(p, x, y, d) { return dist2(p.x, p.y, x, y) < d * d; }
function goTo(e, x, y, stop) { var dx = x - e.x, dy = y - e.y, d = Math.sqrt(dx * dx + dy * dy); return d < (stop || 3) ? [0, 0] : [dx / d, dy / d]; }
function questPlaces(x, y) { return function (p) { return [x + (p.slot % 2) * 46, y + (p.slot < 2 ? -34 : 34)]; }; }

// --- 1. Nocny Pociąg: wąskie wagony jadą krętym torem do Kretowiska. Węgiel do pieca, przejścia po złączach, schylanie się pod skałami.
// Tor to linia łamana TRACK.P (co ok. 4 piksele: x, y, kąt), która powtarza się co TRACK.len w tej samej postaci, przesunięta o TRACK.dx.
// Odcinki: [długość prostej, skręt o 90 stopni: -1 w lewo, 1 w prawo]. Wysokość toru to dokładnie CAR.rows, więc kamera przesuwa się tylko w poziomie.
var TRAIN_GOAL = 70, TRAIN_SPEED = 100, CAR = { n: 5, half: 56, wide: 36, step: 140, bend: 88, rows: 352 };
var TRACK_SEGS = [[260, -1], [0, -1], [110, 1], [0, 1], [620, 1], [0, 1], [110, -1], [0, -1], [260, -1], [120, 1], [110, 1], [120, -1]];
var TRACK = makeTrack();
function makeTrack() {
  var x = 0, y = 0, a = 0, s = 0, P = [], arches = [], starts = [];
  function run(len, turn) { // prosta albo łuk; ostatni punkt należy już do następnego odcinka
    var n = Math.round(len / 4), k, st = len / n;
    for (k = 0; k < n; k++) { P.push([x, y, a, s]); a += turn / n / 2; x += Math.cos(a) * st; y += Math.sin(a) * st; a += turn / n / 2; s += st; }
  }
  TRACK_SEGS.forEach(function (g, i) {
    starts.push(s);
    if (g[0]) run(g[0], 0);
    run(CAR.bend * Math.PI / 2, g[1] * Math.PI / 2);
    if (i === 0 || i === 4 || i === 8) arches.push(starts[i] + g[0] / 2); // skalne łuki stoją nad długimi prostymi
  });
  P.push([x, y, a, s]);
  return { P: P, len: s, dx: x, arches: arches, start: starts[4] + 30 };
}
function trackAt(s) { // punkt toru i kąt jazdy, s pikseli od początku
  var k = Math.floor(s / TRACK.len), u = s - k * TRACK.len, P = TRACK.P, i = Math.min(P.length - 2, Math.floor(u / TRACK.len * (P.length - 1)));
  while (i > 0 && P[i][3] > u) i--;
  while (i < P.length - 2 && P[i + 1][3] < u) i++;
  var A = P[i], B = P[i + 1], t = (u - A[3]) / (B[3] - A[3]);
  return { x: A[0] + (B[0] - A[0]) * t + k * TRACK.dx, y: A[1] + (B[1] - A[1]) * t, a: A[2] + (B[2] - A[2]) * t };
}
function trainCam(s) { // środek pociągu w poziomie, wygładzony, żeby obraz nie szarpał na zakrętach
  var sum = 0, k, j, x, lo, hi;
  for (k = -3; k <= 3; k++) {
    lo = 1e9; hi = -1e9;
    for (j = 0; j <= 14; j++) { x = trackAt(s + k * 34 + j * 40).x; if (x < lo) lo = x; if (x > hi) hi = x; }
    sum += (lo + hi) / 2;
  }
  return sum / 7 - W / 2;
}
function carPose(c, cam) { // środek i kąt wagonu na torze (oba wózki trzymają się szyn); y toru 0 to dolny rząd na ekranie
  var A = trackAt(c - 34), B = trackAt(c + 34), a = Math.atan2(B.y - A.y, B.x - A.x);
  return { x: (A.x + B.x) / 2 - cam, y: (A.y + B.y) / 2 + 300 + CAR.rows / 2, a: a, c: Math.cos(a), s: Math.sin(a) };
}
function trainPoses(s) { var cam = trainCam(s), out = [], i; for (i = 0; i < CAR.n; i++) out.push(carPose(s + i * CAR.step, cam)); return out; }
function carXY(P, lx, ly) { return [P.x + P.c * lx - P.s * ly, P.y + P.s * lx + P.c * ly]; } // z miejsca na wagonie na ekran
function carLocal(P, x, y) { x -= P.x; y -= P.y; return [P.c * x + P.s * y, P.c * y - P.s * x]; }
function carOf(Ps, x, y, first) { // na którym wagonie (0-4); .5 = na złączu za wagonem
  var i, l, d, best = first, bd = 1e9, ex, a, b, t, dx, dy;
  for (i = first; i < CAR.n; i++) {
    l = carLocal(Ps[i], x, y); ex = Math.max(0, Math.abs(l[0]) - CAR.half); d = ex * ex + Math.pow(Math.max(0, Math.abs(l[1]) - CAR.wide), 2);
    if (d < bd) { bd = d; best = i; }
    if (i === CAR.n - 1) continue;
    a = carXY(Ps[i], CAR.half, 0); b = carXY(Ps[i + 1], -CAR.half, 0); dx = b[0] - a[0]; dy = b[1] - a[1];
    t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); d = dist2(x, y, a[0] + dx * t, a[1] + dy * t);
    if (d < bd && t > 0 && t < 1) { bd = d; best = i + 0.5; }
  }
  return best;
}
function makeTrain() { return { first: 0, fire: 60, dist: 0, v: 0.6, s: TRACK.start, hook: 0, spawnT: 2.5, sab: 0, off: null, roll: 0, thr: [] }; }
function trainArc(o, Ps) { var c = Math.floor(carOf(Ps, o.x, o.y, quest.first)); return quest.s + c * CAR.step + carLocal(Ps[c], o.x, o.y)[0]; } // miejsce na torze
function nextArch(s) { // najbliższy skalny łuk przed miejscem s
  for (var k = Math.floor(s / TRACK.len), i; ; k++) for (i = 0; i < TRACK.arches.length; i++) if (k * TRACK.len + TRACK.arches[i] >= s) return k * TRACK.len + TRACK.arches[i];
}
function rideTrain(q, ds) { // pociąg rusza dalej, a wszystko, co na nim stoi, jedzie razem ze swoim wagonem
  var A = trainPoses(q.s), B, i, j, o, c, l, n, all = [players, enemies, marks, pickups, hazards];
  q.s += ds; B = trainPoses(q.s);
  for (j = 0; j < all.length; j++) for (i = 0; i < all[j].length; i++) {
    o = all[j][i]; c = carOf(A, o.x, o.y, q.first);
    l = carLocal(A[Math.floor(c)], o.x, o.y); n = carXY(B[Math.floor(c)], l[0], l[1]);
    if (c % 1) { l = carLocal(A[c + 0.5], o.x, o.y); l = carXY(B[c + 0.5], l[0], l[1]); n = [(n[0] + l[0]) / 2, (n[1] + l[1]) / 2]; }
    o.x = n[0]; o.y = n[1];
    if (o.r && (j < 2)) trainClamp(o);
  }
}
function trainStep(q, dt) {
  var i, p, e, on = questOn(), n = Math.max(1, players.length), Ps, l, at;
  q.v += ((q.done ? 0.15 : 0.35 + 0.65 * Math.min(1, q.fire / 45)) - q.v) * Math.min(1, dt); q.roll += dt * q.v * TRAIN_SPEED;
  rideTrain(q, dt * q.v * TRAIN_SPEED); Ps = trainPoses(q.s);
  if (q.off) { q.off.v = Math.max(0, q.off.v - dt * 45); q.off.c += q.off.v * dt; if (q.s - q.off.c > 1100) q.off = null; } // odczepiony wagon hamuje i zostaje w tyle
  for (i = q.thr.length - 1; i >= 0; i--) if ((q.thr[i].t -= dt) <= 0) { q.thr.splice(i, 1); q.fire = Math.min(100, q.fire + 24); SND.fireShot(); }
  if (!on) return;
  q.fire = Math.max(0, q.fire - dt * (2.1 + diff * 0.3)); q.dist += dt * q.v;
  if (q.dist >= TRAIN_GOAL) { q.done = true; return; }
  // skalny łuk nad torem: kto stoi pod nim wyprostowany, dostaje w głowę
  for (i = 0; i < players.length; i++) {
    p = players[i]; if (p.down) continue;
    at = trainArc(p, Ps); p.arch = nextArch(at - 12) - at;
    if (Math.abs(p.arch) < 10 && !p.duck && !dodging(p) && p.inv <= 0) { questSay(p, 'Schyl się!', '#ffb0b0'); at = trackAt(at + 30); hurtPlayer(p, 1, at.x - trainCam(q.s), at.y + 300 + CAR.rows / 2); }
  }
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i]; if (e.dead) continue; at = trainArc(e, Ps); l = nextArch(at - 12);
    if (l - at < 10 && e.archN !== l) { e.archN = l; at = trackAt(l + 30); damageEnemy(e, 2, at.x - trainCam(q.s), at.y + 300 + CAR.rows / 2, 120, null); }
  }
  // bandyci wskakują na ostatni wagon; co któryś odczepia go od pociągu
  var work = 0, H = carXY(Ps[q.first], CAR.half - 10, 0);
  for (i = 0; i < enemies.length; i++) {
    e = enemies[i];
    if (!e.job) { q.sab++; e.job = q.sab % 3 === 1 ? 'hook' : 'fight'; }
    if (e.job === 'hook' && !e.dead && e.spawnT <= 0 && dist2(e.x, e.y, H[0], H[1]) < 24 * 24) work++;
  }
  if (work) { if (Math.floor(q.hook * 9) !== Math.floor((q.hook + dt * 0.1) * 9)) SND.wood(); q.hook += dt * 0.1 * DIFF[diff].spd; } else q.hook = Math.max(0, q.hook - dt * 0.1);
  if (q.hook >= 1) {
    q.hook = 0; q.off = { i: q.first, c: q.s + q.first * CAR.step, v: q.v * TRAIN_SPEED }; SND.slam(); fxShake(8);
    [enemies, marks, pickups].forEach(function (A) { for (var k = A.length - 1; k >= 0; k--) if (carOf(Ps, A[k].x, A[k].y, q.first) < q.first + 1) A.splice(k, 1); });
    for (i = 0; i < players.length; i++) if (carOf(Ps, players[i].x, players[i].y, q.first) < q.first + 1) { l = carXY(Ps[q.first + 1], -30, i % 2 ? 12 : -12); players[i].x = l[0]; players[i].y = l[1]; players[i].kx = players[i].ky = 0; }
    q.first++;
    if (q.first >= 3) { questLose('WAGONY SKRADZIONE!', 'Bandyci odczepili wszystkie wagony. Pilnujcie łączenia z tyłu pociągu!'); return; }
    showBanner('WAGON ODCZEPIONY!', 'Zostało wagonów: ' + (3 - q.first), 'Bijcie najpierw tego, kto stuka przy łączeniu!');
  }
  q.spawnT -= dt;
  if (q.spawnT <= 0 && enemies.length + marks.length < 1 + n * 2) {
    q.spawnT = rand(3.4, 4.8) / Math.pow(n, 0.7) / DIFF[diff].n; l = carXY(Ps[q.first], rand(-44, 10), Math.random() < 0.5 ? -18 : 18);
    questSpawn(pickWeighted([['opossum', 3], ['kobold', 3], ['toad', 1.2], ['wolf', 1]]), l[0], l[1]);
  }
}
function trainHands(p, inp) {
  var Ps = trainPoses(quest.s), c = carOf(Ps, p.x, p.y, quest.first), l = carLocal(Ps[Math.floor(c)], p.x, p.y);
  p.duck = !!inp.sp && p.dashT <= 0;
  if (p.duck) return true;
  if (p.hold && c === 4 && l[0] > -34) { p.hold = ''; quest.thr.push({ s: p.slot, x: l[0], y: l[1], t: 0.4 }); p.face = Ps[4].a; p.score += 10; questSay(p, 'Więcej pary!', '#ffb050'); SND.toss(); return true; } // rzut do paleniska
  if (pressed(inp, 'atk')) {
    if (p.hold) { p.hold = ''; SND.toss(); return true; }
    if (c === 3 && Math.abs(l[0]) < 46) { p.hold = 'coal'; SND.pickMouse(); p.atkCd = 0.3; return true; }
  }
  return !!p.hold;
}
function trainClamp(o) { // nikt nie wypada z pociągu: stoi się na wagonie albo na wąskim złączu między wagonami
  var Ps = trainPoses(quest.s), first = Math.min(4, quest.first), i, l, lx, ly, d, best = 1e9, X = o.x, Y = o.y, side = CAR.wide - 12, a, b, t, dx, dy, m, w;
  for (i = first; i < CAR.n; i++) {
    l = carLocal(Ps[i], o.x, o.y); lx = clamp(l[0], i === first ? 12 - CAR.half : -CAR.half, i === 4 ? -6 : CAR.half); ly = clamp(l[1], -side, side);
    if (i === 3 && Math.abs(lx) < 38) ly = Math.max(ly, 0); // skrzynia z węglem zajmuje pół tendra
    d = Math.pow(l[0] - lx, 2) + Math.pow(l[1] - ly, 2);
    if (l[0] !== lx && ly && i !== 4) ly -= clamp(ly, -2.5, 2.5); // kto napiera na koniec wagonu, sam trafia na złącze
    if (d < best) { best = d; m = carXY(Ps[i], lx, ly); X = m[0]; Y = m[1]; }
    if (i === 4) continue;
    a = carXY(Ps[i], CAR.half - 6, 0); b = carXY(Ps[i + 1], 6 - CAR.half, 0); dx = b[0] - a[0]; dy = b[1] - a[1]; m = Math.sqrt(dx * dx + dy * dy);
    t = clamp(((o.x - a[0]) * dx + (o.y - a[1]) * dy) / (m * m), 0, 1); w = clamp((dx * (o.y - a[1]) - dy * (o.x - a[0])) / m, -7, 7);
    lx = a[0] + dx * t - dy / m * w; ly = a[1] + dy * t + dx / m * w; d = dist2(o.x, o.y, lx, ly);
    if (d < best) { best = d; X = lx; Y = ly; }
  }
  o.x = X; o.y = Y;
}
function trainWay(o, car, lx, ly) { // kierunek marszu do miejsca (lx, ly) na wagonie car: najpierw do złącza, potem na następny wagon
  var Ps = trainPoses(quest.s), c = carOf(Ps, o.x, o.y, quest.first), up = car > c, i = Math.floor(c), m;
  if (c === car) { m = carXY(Ps[car], lx, ly); return goTo(o, m[0], m[1], 8); }
  if (c % 1 === 0) {
    var l = carLocal(Ps[i], o.x, o.y), end = up ? CAR.half : -CAR.half;
    if (Math.abs(l[0] - end) > 9 || Math.abs(l[1]) > 8) { m = carXY(Ps[i], Math.abs(l[1]) > 8 ? end * 0.72 : end, i === 3 && Math.abs(l[0]) < 44 ? 6 : 0); if (dist2(o.x, o.y, m[0], m[1]) > 16) return goTo(o, m[0], m[1], 1); }
    i = up ? i + 1 : i - 1;
  } else if (up) i++;
  m = carXY(Ps[i], up ? -CAR.half * 0.7 : CAR.half * 0.7, 0); return goTo(o, m[0], m[1], 1);
}
function trainNav(e) {
  if (e.job === 'hook') return trainWay(e, quest.first, CAR.half - 14, 0);
  if (e.mode !== 'walk' || e.type === 'toad') return null; // ropucha strzela z daleka
  var Ps = trainPoses(quest.s), i, p, best = null, bd = 1e9, d, c, l;
  for (i = 0; i < players.length; i++) { p = players[i]; d = dist2(p.x, p.y, e.x, e.y); if (!p.down && d < bd) { bd = d; best = p; } }
  if (!best || bd < 44 * 44) return null;
  c = Math.round(carOf(Ps, best.x, best.y, quest.first)); l = carLocal(Ps[c], best.x, best.y);
  return carOf(Ps, e.x, e.y, quest.first) === c ? null : trainWay(e, c, l[0], l[1]);
}

// --- 2. Złoty Zamek: bal u Księżniczki Wioletki. Ktoś ukradł koronę. Goście mówią, co widzieli, jeden ślad leży w sali, a potem pościg po dachach.
var BALL_CAPE = ['czerwoną', 'niebieską', 'zieloną'], BALL_HAT = ['cylinder', 'kapelusz z piórem', 'kokardę'], BALL_MASK = ['srebrną maskę', 'złotą maskę'];
var BALL_NAMES = ['Owca', 'Kangur', 'Jaszczurka', 'Kret', 'Żółw', 'Wiewiórka', 'Lis', 'Niedźwiedź'];
var BALL_CHAT = ['Cudowna muzyka, prawda?', 'Ja tylko tańczę!', 'Korona zniknęła? Straszne!', 'Proszę nie deptać mi po ogonie.', 'Byłem wtedy przy cieście.', 'Zapytajcie innych gości.', 'Światło na chwilę zgasło…', 'Ten walc jest mój ulubiony!'];
var BALL_SPOTS = [[190, 230], [330, 200], [470, 250], [620, 205], [760, 235], [260, 400], [480, 410], [700, 400]];
var BALL_PLACES = [{ x: 90, y: 168, k: 'curtain' }, { x: 870, y: 168, k: 'curtain' }, { x: 98, y: 470, k: 'vase' }, { x: 862, y: 470, k: 'cake' }], ROOF_V = 105;
function makeBall() {
  var q = { phase: 'talk', guests: [], places: [], clues: [0, 0, 0], left: [260, 215, 180, 150, 130][diff], gaps: [], roll: 0, oops: 0 }, combos = [], i, j, k;
  for (i = 0; i < 18; i++) combos.push(i);
  for (i = 0; i < 8; i++) {
    k = combos.splice(Math.floor(Math.random() * combos.length), 1)[0];
    q.guests.push({ id: i, k: i, v: i, r: 12, x: BALL_SPOTS[i][0], y: BALL_SPOTS[i][1], face: rand(0, 6), walk: 0, wait: 1, say: '', sayT: 0, cape: k % 3, hat: Math.floor(k / 3) % 3, mask: k > 8 ? 1 : 0, clue: -1, no: false });
  }
  q.thief = Math.floor(Math.random() * 8);
  for (i = 0; i < 2; i++) { do j = Math.floor(Math.random() * 8); while (j === q.thief || q.guests[j].clue >= 0); q.guests[j].clue = i; } // dwóch świadków
  j = Math.floor(Math.random() * 4);
  for (i = 0; i < 4; i++) q.places.push({ x: BALL_PLACES[i].x, y: BALL_PLACES[i].y, k: BALL_PLACES[i].k, has: i === j, open: false });
  return q;
}
function ballClue(q, c, x, y) { if (!q.clues[c]) { q.clues[c] = 1; SND.clear(); addText(x, y - 60, 'NOWY ŚLAD!', '#7dffb0', 18); if (q.clues[0] && q.clues[1] && q.clues[2]) showBanner('MACIE WSZYSTKIE ŚLADY!', 'Znajdźcie gościa, który do nich pasuje', 'Podejdźcie i wciśnijcie X, żeby go wskazać.'); } }
function ballStep(q, dt) {
  var i, g, p, on = questOn();
  if (q.phase === 'talk') {
    for (i = 0; i < q.guests.length; i++) {
      g = q.guests[i]; g.sayT = Math.max(0, g.sayT - dt); if (g.sayT <= 0) g.say = '';
      p = nearestPlayer(g.x, g.y);
      if (p && near(p, g.x, g.y, 62) || g.say) { g.wait = 1; if (p) g.face = Math.atan2(p.y - g.y, p.x - g.x); continue; }
      g.wait = 0; g.walk = (g.walk + dt * 7) % (Math.PI * 2); g.turn = (g.turn || 0) + dt * (i % 2 ? 0.8 : -0.8); // tańczą w kółko, każdy na swoim miejscu
      g.x = BALL_SPOTS[i][0] + Math.cos(g.turn) * 26; g.y = BALL_SPOTS[i][1] + Math.sin(g.turn) * 15; g.face = g.turn + (i % 2 ? 1.57 : -1.57);
    }
    if (on && (q.left -= dt) <= 0) questLose('ZŁODZIEJ UCIEKŁ!', 'Wybiła północ i bal się skończył. Pytajcie wszystkich gości po kolei!');
    return;
  }
  // dachy: przesuwają się w lewo, trzeba biec w prawo i przeskakiwać przerwy
  var dx = ROOF_V * dt; q.roll += dx;
  for (i = q.gaps.length - 1; i >= 0; i--) { q.gaps[i].x -= dx; if (q.gaps[i].x < -120) q.gaps.splice(i, 1); }
  if (!q.gaps.length || q.gaps[q.gaps.length - 1].x < W - 330) q.gaps.push({ x: W + rand(10, 70), w: 44 });
  for (i = 0; i < pickups.length; i++) pickups[i].x -= dx;
  for (i = 0; i < hazards.length; i++) hazards[i].x -= dx;
  for (i = 0; i < players.length; i++) {
    p = players[i]; p.x = Math.max(ARENA.x0 + p.r, p.x - dx);
    if (p.dashT > 0) continue;
    for (var j = 0; j < q.gaps.length; j++) { g = q.gaps[j]; if (p.x > g.x && p.x < g.x + g.w) {
      var jumped = p.dashCd > SIZES[p.hero.size].dashCd - SIZES[p.hero.size].dash - 0.12 || p.down;
      p.x = g.x + g.w + p.r + 4;
      if (!jumped) { questSay(p, 'Przeskocz unikiem!', '#ffb0b0'); hurtPlayer(p, 1, p.x, p.y + 1); p.kx = p.ky = 0; p.inv = Math.max(p.inv, 1.4); }
    } }
  }
  if (!on) return;
  var there = marks.length; for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'culprit' && !enemies[i].dead) there++;
  if (!there) q.done = true;
}
function ballHands(p, inp) {
  var q = quest, i, g, best = null, bd = 58 * 58, d;
  if (q.phase !== 'talk') return false;
  if (!pressed(inp, 'atk') || waveState !== 'fight') return true;
  for (i = 0; i < q.places.length; i++) if (!q.places[i].open && near(p, q.places[i].x, q.places[i].y, 62)) {
    g = q.places[i]; g.open = true; SND.wood();
    if (g.has) { ballClue(q, 2, g.x, g.y); addText(g.x, g.y - 36, 'Złodziej zgubił ' + ['srebrny', 'złoty'][q.guests[q.thief].mask] + ' cekin z maski!', '#ffe9a0', 14); }
    else { addText(g.x, g.y - 36, pick(['Tylko kurz…', 'Mysz! Piii!', 'Ktoś schował tu ciastko.']), '#ffe9a0', 14); dropPickup(g.x, g.y + 24, 'coin'); }
    return true;
  }
  for (i = 0; i < q.guests.length; i++) { d = dist2(p.x, p.y, q.guests[i].x, q.guests[i].y); if (d < bd) { bd = d; best = q.guests[i]; } }
  if (!best) return true;
  var T = q.guests[q.thief];
  if (q.clues[0] && q.clues[1] && q.clues[2]) { // oskarżenie
    if (best !== T) { if (!best.no) { best.no = true; q.left -= 15; q.oops++; addText(best.x, best.y - 60, '-15 s', '#ff6b6b', 18); } best.say = 'Ja?! Co za obraza!'; best.sayT = 2.5; SND.block(); return true; }
    q.phase = 'roofs'; p.score += 100; SND.roar(); fxShake(6);
    showBanner('TO ON!', BALL_NAMES[T.k] + ' ucieka po dachach!', 'Biegnijcie w prawo i przeskakujcie przerwy unikiem.');
    for (i = 0; i < players.length; i++) { players[i].x = 150 + (i % 2) * 60; players[i].y = 240 + i * 50; players[i].inv = 2; }
    pickups = []; marks.push({ x: 700, y: 300, type: 'culprit', t: 0.8, max: 0.8 });
    return true;
  }
  if (best.clue >= 0) { best.say = best.clue === 0 ? 'Widziałam! Złodziej miał ' + BALL_CAPE[T.cape] + ' pelerynę!' : 'Ten, kto uciekał, nosił ' + BALL_HAT[T.hat] + '!'; best.sayT = 5; ballClue(q, best.clue, best.x, best.y); }
  else { best.say = pick(BALL_CHAT); best.sayT = 2.8; SND.select(); }
  return true;
}
function updateCulprit(e, dt) { // ucieka po dachach, rzuca doniczkami, a co kilka sekund łapie oddech
  var ph = e.t % 6.5, tired = ph > 4.3, tx = tired ? 430 : 650 + Math.sin(e.t * 0.8) * 200, ty = 300 + Math.sin(e.t * 1.3) * 150;
  e.mode = tired ? 'tired' : 'walk'; e.face = tired ? 0 : Math.sin(e.t * 2) > 0 ? 0 : 0.6;
  e.x += clamp(tx - e.x, -1, 1) * (tired ? 105 : 190) * dt + e.kx * dt; if (!tired) e.y += clamp(ty - e.y, -1, 1) * 150 * dt; e.y += e.ky * dt;
  e.kx -= e.kx * Math.min(1, dt * 8); e.ky -= e.ky * Math.min(1, dt * 8); clampToArena(e);
  e.cd -= dt;
  if (e.cd <= 0 && !tired) { var p = nearestPlayer(e.x, e.y); e.cd = 1.5 / DIFF[diff].spd; if (p) { hazards.push({ kind: 'boulder', pot: true, x: clamp(p.x + rand(20, 70), 60, 900), y: clamp(p.y + rand(-30, 30), 110, 490), r: 30, t: 0.95, max: 0.95, done: false, sx: e.x, sy: e.y - 20 }); SND.toss(); } }
}

// --- 3. Śpiący Olbrzym: trzy klucze do skrzyni. Gdy olbrzym chrapie, wolno hałasować; gdy cichnie, trzeba się skradać.
var GIANT_KEYS = [[742, 352], [505, 395], [852, 168]], GIANT_CHEST = [92, 300], GIANT_KNOBS = [[250, 236], [250, 368], [440, 300], [560, 300], [668, 236]], SNORE_T = 7.6, SNORE_ON = 4;
function makeGiant() { return { noise: 0, ph: 0, wakes: 0, woke: 0, opened: 0, keys: GIANT_KEYS.map(function (k) { return { x: k[0], y: k[1], by: -1, in: false }; }), tiltT: 13, warn: 0, tilt: 0, dir: 1, spawnT: 6, got: 0 }; }
function snoring(q) { return q.ph < SNORE_ON; }
function addNoise(n) { var q = quest; if (questOn() && !snoring(q) && q.woke <= 0) q.noise += n * [0.65, 0.82, 1, 1.15, 1.3][diff] / Math.sqrt(Math.max(1, players.length)); }
function dropKey(p) { for (var i = 0; i < 3; i++) { var k = quest.keys[i]; if (k.by === p.slot) { k.by = -1; k.x = p.x; k.y = p.y; } } p.hold = ''; }
function giantStep(q, dt) {
  var i, j, p, k, on = questOn();
  if (!on) { q.tilt = 0; return; }
  if (q.woke > 0) { // obudzony: rozgląda się, mruczy i zasypia z powrotem
    q.woke -= dt; q.ph = 0; if (q.woke <= 0) q.noise = 25; return;
  }
  var was = snoring(q); q.ph = (q.ph + dt) % SNORE_T;
  if (snoring(q) && !was) SND.grunt();
  q.noise = Math.max(0, q.noise - dt * 8);
  if (q.warn > 0) { q.warn -= dt; if (q.warn <= 0) { q.tilt = 2.2; SND.creak(); } }
  else if (q.tilt > 0) { q.tilt -= dt; if (q.tilt <= 0) q.tiltT = rand(11, 16); }
  else if ((q.tiltT -= dt) <= 0) { q.warn = 1.6; q.dir = Math.random() < 0.5 ? -1 : 1; SND.grunt(); }
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.down) { if (p.hold) dropKey(p); p.keyT = 0; continue; }
    var ground = p.x < 168;
    if (!ground) {
      if (p.moving && !p.duck) addNoise(27 * dt);
      if (p.dashT > 0 && !p.wasDash) addNoise(9);
      if (q.tilt > 0) {
        var held = false; for (j = 0; j < GIANT_KNOBS.length; j++) if (near(p, GIANT_KNOBS[j][0], GIANT_KNOBS[j][1], 46)) held = true;
        p.brace = held; if (!held) p.y += q.dir * 155 * dt; clampToArena(p); pushOut(p);
      } else p.brace = false;
      if (p.y < 122 || p.y > 488) { if (p.inv <= 0 && !dodging(p)) { questSay(p, 'Pokrzywy!', '#a8ff5a'); hurtPlayer(p, 1, p.x, p.y < 300 ? p.y - 5 : p.y + 5); } }
    }
    p.wasDash = p.dashT > 0;
    if (p.hold && near(p, GIANT_CHEST[0], GIANT_CHEST[1], 58)) {
      for (j = 0; j < 3; j++) if (q.keys[j].by === p.slot) { q.keys[j].by = -1; q.keys[j].in = true; }
      p.hold = ''; q.opened++; p.score += 60; addText(p.x, p.y - 50, 'KLUCZ ' + q.opened + ' z 3', '#ffe066', 18); SND.clear();
      if (q.opened >= 3) { q.done = true; for (j = 0; j < 8; j++) dropPickup(GIANT_CHEST[0] + 30, GIANT_CHEST[1], 'coin'); return; }
    }
  }
  q.spawnT -= dt;
  if (q.got && q.spawnT <= 0 && enemies.length + marks.length < 1 + players.length + (diff > 2 ? 1 : 0)) { q.spawnT = 6 / DIFF[diff].n; questSpawn('mosquito', rand(300, 900), Math.random() < 0.5 ? 100 : 500); }
  if (q.noise >= 100) { // pobudka: wielka ręka odgarnia wszystkich na łąkę
    q.wakes++; q.woke = 2.6; q.noise = 0; q.tilt = q.warn = 0; q.tiltT = 14; SND.roar(); fxShake(16); enemies = []; marks = []; projectiles = [];
    for (i = 0; i < players.length; i++) { p = players[i]; if (p.hold) dropKey(p); var sp = QUESTS.giant.spot(p); p.x = sp[0]; p.y = sp[1]; p.dashT = 0; }
    for (j = 0; j < 3; j++) { k = q.keys[j]; if (!k.in) { k.x = GIANT_KEYS[j][0]; k.y = GIANT_KEYS[j][1]; k.by = -1; } }
    if (q.wakes >= 3) { questLose('OLBRZYM WSTAŁ!', 'Obudził się trzeci raz i poszedł na śniadanie. Gdy nie chrapie, skradajcie się!'); return; }
    showBanner('KTO MNIE ŁASKOCZE?!', 'Olbrzym zdmuchnął was na łąkę', 'Jeszcze ' + (3 - q.wakes === 1 ? 'jedna pobudka' : '2 pobudki') + ' i pójdzie sobie razem ze skrzynią!');
  }
}
function giantHands(p, inp, dt) {
  var q = quest, i, k; p.duck = !!inp.sp && p.dashT <= 0;
  if (p.hold) return true;
  for (i = 0; i < 3; i++) { k = q.keys[i]; if (k.by >= 0 || k.in || !near(p, k.x, k.y, 44)) continue;
    if (inp.atk && waveState === 'fight' && q.woke <= 0) { p.keyT = (p.keyT || 0) + dt; if (p.keyT > 0.9) { p.keyT = 0; k.by = p.slot; p.hold = 'key' + i; q.got++; questSay(p, 'Mam klucz!', '#ffe066'); SND.rescue(); } } else p.keyT = 0;
    return true;
  }
  p.keyT = 0;
  if (p.duck) return true;
  if (inp.atk && p.atkCd <= 0 && p.shotCd <= 0 && p.x > 168) addNoise(9);
  return false;
}

// --- 4. Turniej w Podgrodziu: strzelanie do tarcz, wyścig z lisem, przeciąganie liny i bitwa na śnieżki.
var FAIR = [['STRZELANIE', 'Trafiajcie w tarcze! Złota daje 3 punkty.', 24], ['WYŚCIG', 'Dwa okrążenia przez wszystkie chorągiewki. Wyprzedźcie lisa!', 45], ['PRZECIĄGANIE LINY', 'Wciskajcie X tak szybko, jak umiecie!', 26], ['ŚNIEŻKI', 'X rzuca śnieżką. Trafiajcie lisy częściej niż one was!', 30]];
var FAIR_FLAGS = [[850, 150], [850, 450], [480, 300], [110, 450], [110, 160]], FAIR_LAPS = 2;
function makeFair() { return { ev: 0, ph: 'ready', t: 3.5, pts: [0, 0, 0, 0], ep: [0, 0, 0, 0], foe: 0, stars: 0, won: false, need: 0, targets: [], balls: [], foes: [], rope: 0, runs: [0, 0, 0, 0], order: [], fox: null }; }
function fairSpot(p) { var e = quest.ev, s = p.slot; return e === 1 ? [70, 220 + s * 46] : e === 2 ? [390 - s * 62, 320] : e === 3 ? [150 + (s % 2) * 90, 180 + s * 78] : [120 + (s % 2) * 60, 190 + s * 70]; }
function fairSetup(q) {
  var i, p, n = players.length; q.ph = 'ready'; q.t = 3.6; q.ep = [0, 0, 0, 0]; q.foe = 0; q.targets = []; q.balls = []; q.foes = []; q.rope = 0; q.runs = [0, 0, 0, 0]; q.order = []; q.fox = null; heroShots = []; obstacles = []; slows = [];
  if (q.ev === 1) {
    q.fox = { id: 1, k: 6, v: 0, r: 12, x: 70, y: 170, face: 0, walk: 0, wait: 1, say: '', run: 0 };
    obstacles = [[330, 200], [560, 150], [690, 260], [650, 400], [330, 380], [230, 470]].map(function (o) { return { kind: 'hay', x: o[0], y: o[1], r: 19 }; });
    slows = [[450, 160, 34], [700, 350, 32], [300, 300, 30]].map(function (o) { return { kind: 'swamp', x: o[0], y: o[1], r: o[2] }; });
  }
  if (q.ev === 3) for (i = 0; i < 2 + n; i++) q.foes.push({ id: 10 + i, k: 6, v: i, r: 13, kid: 0, x: 640 + (i % 2) * 130, y: 150 + i * 330 / (1 + n), face: Math.PI, walk: 0, wait: 0, say: '', cd: rand(0.5, 2), stun: 0, ty: 300 });
  for (i = 0; i < n; i++) { p = players[i]; var s = fairSpot(p); p.x = s[0]; p.y = s[1]; p.face = 0; p.dashT = 0; p.kx = p.ky = 0; p.stun = 0; if (p.down) { p.down = false; p.hp = 2; } }
  q.need = q.ev === 0 ? Math.round([5, 7, 10, 12, 15][diff] * (1 + 0.6 * (n - 1))) : 0;
}
function fairEnd(q, won) {
  var i; q.ph = 'end'; q.t = 3.4; q.won = won; if (won) q.stars++;
  for (i = 0; i < players.length; i++) { var s = players[i].slot; q.pts[s] += q.ep[s]; players[i].score += q.ep[s] * 5; }
  if (won) SND.clear(); else SND.down();
}
function fairSum(q) { return q.ep[0] + q.ep[1] + q.ep[2] + q.ep[3]; }
function fairStep(q, dt) {
  var i, j, p, b, f, t, n = players.length; if (!questOn()) return;
  q.t -= dt;
  for (i = 0; i < n; i++) players[i].stun = Math.max(0, (players[i].stun || 0) - dt);
  if (q.ph === 'ready') { if (!q.set) { q.set = true; fairSetup(q); } if (q.t <= 0) { q.ph = 'go'; q.t = FAIR[q.ev][2]; SND.wave(); } return; }
  if (q.ph === 'end') {
    if (q.t > 0) return;
    if (q.ev === 3) { if (q.stars >= 2) q.done = true; else questLose('TURNIEJ PRZEGRANY', 'Zdobyliście gwiazdek: ' + q.stars + ' z 4, a potrzeba dwóch. Spróbujcie jeszcze raz!'); obstacles = []; slows = []; return; }
    q.ev++; fairSetup(q); return;
  }
  if (q.ev === 0) {
    while (q.targets.length < 3 + n) { var gold = Math.random() < 0.2; q.targets.push({ x: rand(540, 880), y: rand(140, 480), vy: rand(-60, 60) * (gold ? 1.7 : 1), r: gold ? 17 : 24, gold: gold, t: rand(4, 7) }); }
    for (i = q.targets.length - 1; i >= 0; i--) {
      t = q.targets[i]; t.t -= dt; t.y += t.vy * dt; if (t.y < 130 && t.vy < 0 || t.y > 485 && t.vy > 0) t.vy = -t.vy;
      var hit = null; for (j = heroShots.length - 1; j >= 0; j--) if (dist2(heroShots[j].x, heroShots[j].y, t.x, t.y) < (t.r + 6) * (t.r + 6)) { hit = heroShots[j].p; heroShots.splice(j, 1); break; }
      if (hit) { q.ep[hit.slot] += t.gold ? 3 : 1; burst(t.x, t.y, 12, t.gold ? '#ffd34d' : '#e8c08a', 180); addText(t.x, t.y - 24, t.gold ? '+3' : '+1', hit.col.light, 18); SND.wood(); }
      if (hit || t.t <= 0) q.targets.splice(i, 1);
    }
    if (q.t <= 0) fairEnd(q, fairSum(q) >= q.need);
  } else if (q.ev === 1) {
    var F = FAIR_FLAGS, all = F.length * FAIR_LAPS, left = 0; f = q.fox;
    if (f.run < all) { t = F[f.run % F.length]; f.wait = 0; f.walk += dt * 13; b = goTo(f, t[0], t[1]); f.face = Math.atan2(b[1], b[0]); var ter = terrainAt(f.x, f.y), v = [138, 152, 166, 178, 190][diff] * (ter ? 0.75 : 1); f.x += b[0] * v * dt; f.y += b[1] * v * dt; pushOut(f); if (near(f, t[0], t[1], 26)) { f.run++; if (f.run >= all) q.order.push(-1); } } else f.wait = 1;
    for (i = 0; i < n; i++) { p = players[i]; j = q.runs[p.slot]; if (j >= all) continue; left++; t = F[j % F.length];
      if (near(p, t[0], t[1], 48)) { q.runs[p.slot]++; SND.coin(); addText(t[0], t[1] - 50, (j + 1) + '/' + all, p.col.light, 15); if (j + 1 >= all) { q.ep[p.slot] = [10, 7, 5, 3, 2][q.order.length]; q.order.push(p.slot); questSay(p, q.order.length + '. MIEJSCE!', '#ffe066'); SND.clear(); } } }
    if (f.run >= all && q.t > 5) q.t = 5; // lis dobiegł: reszta ma jeszcze 5 sekund
    if (!left || q.t <= 0) fairEnd(q, q.order.length > 0 && q.order[0] >= 0);
  } else if (q.ev === 2) {
    q.rope = clamp(q.rope - dt * [0.08, 0.11, 0.145, 0.18, 0.22][diff], -1, 1);
    if (q.t <= 0 || Math.abs(q.rope) >= 1) fairEnd(q, q.rope > 0);
  } else {
    for (i = 0; i < q.foes.length; i++) {
      f = q.foes[i]; f.stun = Math.max(0, f.stun - dt); f.wait = f.stun > 0 ? 1 : 0; if (f.stun > 0) continue;
      if (Math.abs(f.ty - f.y) < 6) f.ty = rand(130, 480); f.y += (f.ty > f.y ? 1 : -1) * 75 * dt; f.walk += dt * 8; f.cd -= dt;
      p = players[Math.floor(Math.random() * n)];
      if (f.cd <= 0) { f.cd = rand(1.5, 2.8) / DIFF[diff].spd; b = goTo(f, p.x, p.y + rand(-26, 26)); q.balls.push({ x: f.x, y: f.y - 8, vx: b[0] * 270, vy: b[1] * 270, s: -1 }); }
    }
    for (i = q.balls.length - 1; i >= 0; i--) {
      b = q.balls[i]; b.x += b.vx * dt; b.y += b.vy * dt; hit = b.x < 30 || b.x > 930 || b.y < 80 || b.y > 520;
      if (b.s < 0) { for (j = 0; j < n; j++) { p = players[j]; if (p.stun <= 0 && !dodging(p) && near(p, b.x, b.y, p.r + 8)) { hit = true; p.stun = 0.7; q.foe++; questSay(p, 'BACH!', '#d8f2ff'); SND.hit(); break; } } }
      else for (j = 0; j < q.foes.length; j++) { f = q.foes[j]; if (f.stun <= 0 && near(f, b.x, b.y, f.r + 9)) { hit = true; f.stun = 1; q.ep[b.s]++; addText(f.x, f.y - 40, '+1', '#ffffff', 16); SND.hit(); break; } }
      if (hit) { burst(b.x, b.y, 8, '#ffffff', 120); q.balls.splice(i, 1); }
    }
    if (q.t <= 0) fairEnd(q, fairSum(q) > q.foe);
  }
}
function fairHands(p, inp, aiming) {
  var q = quest, i, a, bd = 1e9, d;
  if (q.ph !== 'go' || p.stun > 0) return true;
  if (q.ev === 0) {
    if (!inp.atk && !inp.shot || p.shotCd > 0) return true;
    if (!aiming) { a = p.face; for (i = 0; i < q.targets.length; i++) { d = Math.abs(angDiff(Math.atan2(q.targets[i].y - p.y, q.targets[i].x - p.x), p.face)); if (d < 0.3 && d < bd) { bd = d; a = Math.atan2(q.targets[i].y - p.y + q.targets[i].vy * 0.5, q.targets[i].x - p.x); } } p.face = a; }
    p.shotCd = 0.42; p.shotT = 0.25; heroShoot(p); SND.toss();
  } else if (q.ev === 2) { if (pressed(inp, 'atk')) { q.rope += 0.042 / Math.pow(players.length, 0.85); q.ep[p.slot]++; p.pullT = 0.15; SND.creak(); } p.pullT = Math.max(0, (p.pullT || 0) - 1 / 60); }
  else if (q.ev === 3 && (inp.atk || inp.shot) && p.shotCd <= 0) {
    a = p.face; if (!aiming) for (i = 0; i < q.foes.length; i++) { d = Math.abs(angDiff(Math.atan2(q.foes[i].y - p.y, q.foes[i].x - p.x), p.face)); if (d < 0.35 && d < bd) { bd = d; a = Math.atan2(q.foes[i].y - p.y, q.foes[i].x - p.x); } }
    p.shotCd = 0.5; p.shotT = 0.2; q.balls.push({ x: p.x + Math.cos(a) * 16, y: p.y - 6, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, s: p.slot }); SND.toss();
  }
  return true;
}
function fairClamp(o) { if (!o.hero || quest.done) return; if (quest.ev === 0) o.x = Math.min(o.x, 380); else if (quest.ev === 3) o.x = Math.min(o.x, 440); }
function fairPace(p) { return quest.done ? 1 : p.stun > 0 || quest.ev === 2 || quest.ev === 1 && quest.ph !== 'go' ? 0 : 1; }

// --- 5. Kuchnia Grubego Szopa: dwa składniki do garnka, chwila gotowania i danie do gościa, który je zamówił.
var FOODS = ['marchewka', 'grzyb', 'ser', 'pomidor', 'jajko', 'jabłko'], DISHES = ['zupa', 'pizza', 'ciasto', 'breja'];
var KITCHEN_BOX = [[96, 122], [186, 122], [276, 122], [684, 122], [774, 122], [864, 122]], KITCHEN_POT = [[420, 122], [540, 122]], KITCHEN_BIN = [900, 486], KITCHEN_SEAT = [[200, 290], [480, 290], [760, 290], [200, 432], [480, 432], [760, 432]], COOK_T = 3;
function makeKitchen() { return { guests: [null, null, null, null, null, null], pots: [{ a: -1, b: -1, t: 0, dish: -1 }, { a: -1, b: -1, t: 0, dish: -1 }], served: 0, angry: 0, max: 4, goal: Math.round((5 + diff) * (1 + 0.45 * (Math.max(1, players.length) - 1))), nextT: 0.5, ratT: 14, n: 0, talk: '', talkT: 0 }; }
function kitchenStep(q, dt) {
  var i, g, pt, e, n = Math.max(1, players.length), act = 0;
  for (i = 0; i < 2; i++) { pt = q.pots[i]; if (pt.a >= 0 && pt.b >= 0 && pt.dish < 0) { pt.t += dt; if (pt.t >= COOK_T) { var lo = Math.min(pt.a, pt.b), hi = Math.max(pt.a, pt.b); pt.dish = lo % 2 === 0 && hi === lo + 1 ? lo / 2 : 3; pt.t = 0; SND.ping(); if (pt.dish === 3) { q.talk = 'Fuj, breja! Składniki muszą do siebie pasować.'; q.talkT = 3.5; } } } }
  q.talkT = Math.max(0, q.talkT - dt);
  if (!questOn()) return;
  for (i = 0; i < 6; i++) {
    g = q.guests[i]; if (!g) continue;
    if (g.end > 0) { g.end -= dt; if (g.end <= 0) q.guests[i] = null; continue; }
    act++; g.left -= dt;
    if (g.left <= 0) { g.end = 1.6; g.mad = true; q.angry++; SND.block(); addText(g.x, g.y - 60, 'WYCHODZĘ!', '#ff6b6b', 17); if (q.angry >= q.max) { questLose('GOŚCIE UCIEKLI!', 'Za dużo gości wyszło głodnych. Podzielcie się pracą: jedni gotują, drudzy roznoszą.'); return; } }
  }
  q.nextT -= dt;
  if (q.nextT <= 0 && act < 1 + Math.min(4, n + (diff > 2 ? 1 : 0)) && q.served + act < q.goal) {
    var free = []; for (i = 0; i < 6; i++) if (!q.guests[i]) free.push(i); i = pick(free); q.nextT = rand(4, 7);
    var T = [95, 82, 70, 60, 50][diff] * (n < 2 ? 1.35 : 1); // sam jeden kucharz ma więcej czasu
    q.guests[i] = { id: q.n++, x: KITCHEN_SEAT[i][0], y: KITCHEN_SEAT[i][1] - 26, k: Math.floor(Math.random() * 9), v: Math.floor(Math.random() * 10), dish: Math.floor(Math.random() * 3), left: T, max: T, end: 0, mad: false }; SND.select();
  }
  q.ratT -= dt;
  if (q.ratT <= 0) { q.ratT = rand(11, 16) * (n < 2 ? 1.5 : 1) / DIFF[diff].n; for (i = 0; i < 1 + Math.floor(n / 2) + (diff > 2 ? 1 : 0); i++) questSpawn('ratsword', Math.random() < 0.5 ? 60 : 900, rand(200, 380)); q.talk = 'Szczury w kuchni! Brońcie garnków!'; q.talkT = 3; }
  for (i = 0; i < enemies.length; i++) { // szczur przy garnku wyjada, co w nim jest
    e = enemies[i]; if (e.dead || e.food === undefined || e.food < 0) continue; pt = q.pots[e.food];
    if (near(e, KITCHEN_POT[e.food][0], 172, 34) && pt.a >= 0) { e.eatT = (e.eatT || 0) + dt; if (e.eatT > 1.6) { e.eatT = 0; pt.a = pt.b = pt.dish = -1; pt.t = 0; addText(KITCHEN_POT[e.food][0], 90, 'Zjadł wszystko!', '#ff9080', 15); SND.down(); } } else e.eatT = 0;
  }
  if (q.served >= q.goal) q.done = true;
}
function kitchenNav(e) {
  var q = quest, i, best = -1;
  if (e.mode !== 'walk') return null;
  for (i = 0; i < 2; i++) if (q.pots[i].a >= 0 && (best < 0 || Math.abs(e.x - KITCHEN_POT[i][0]) < Math.abs(e.x - KITCHEN_POT[best][0]))) best = i;
  e.food = best; if (best >= 0) return goTo(e, KITCHEN_POT[best][0], 172, 12);
  var p = nearestPlayer(e.x, e.y); if (!p) return null;
  e.cd -= 1 / 60; if (near(p, e.x, e.y, 34) && e.cd <= 0) { e.cd = 1.4; hurtPlayer(p, 1, e.x, e.y); SND.enemySwing(); }
  return near(p, e.x, e.y, 26) ? [0, 0] : goTo(e, p.x, p.y);
}
function kitchenHands(p, inp) {
  var q = quest, i, g, pt, c = p.hold;
  if (!pressed(inp, 'atk')) return !!c || inp.atk && p.busy > 0 && (p.busy -= 1 / 60) > 0;
  p.busy = 0.35;
  for (i = 0; i < 6; i++) if (near(p, KITCHEN_BOX[i][0], KITCHEN_BOX[i][1] + 34, 44)) { if (!c) { p.hold = 'i' + i; SND.pickMouse(); } else if (c === 'i' + i) p.hold = ''; else questSay(p, 'mam pełne łapki!'); return true; }
  for (i = 0; i < 2; i++) if (near(p, KITCHEN_POT[i][0], KITCHEN_POT[i][1] + 36, 50)) {
    pt = q.pots[i];
    if (!c && pt.dish >= 0) { p.hold = 'd' + pt.dish; pt.a = pt.b = pt.dish = -1; SND.rescue(); return true; }
    if (c.charAt(0) === 'i' && pt.b < 0) { if (pt.a < 0) pt.a = +c.charAt(1); else pt.b = +c.charAt(1); p.hold = ''; p.score += 5; SND.splash(); return true; }
    if (!c && !enemies.length) { questSay(p, pt.a >= 0 && pt.b >= 0 ? 'jeszcze się gotuje!' : 'potrzeba 2 składników'); return true; }
    if (c) { questSay(p, 'garnek zajęty!'); return true; }
  }
  if (!c) return false;
  if (near(p, KITCHEN_BIN[0], KITCHEN_BIN[1], 56)) { p.hold = ''; SND.toss(); return true; }
  for (i = 0; i < 6; i++) { g = q.guests[i]; if (!g || g.end > 0 || !near(p, KITCHEN_SEAT[i][0], KITCHEN_SEAT[i][1] - 4, 80)) continue;
    if (c !== 'd' + g.dish) { addText(g.x, g.y - 60, c === 'd3' ? 'Fuj!' : 'To nie moje!', '#ffb0b0', 15); SND.block(); return true; }
    p.hold = ''; q.served++; g.end = 2; var tip = 20 + Math.round(30 * g.left / g.max); p.score += tip; addText(g.x, g.y - 60, 'PYCHA! +' + tip, '#7dffb0', 16); SND.heart(); if (p.hp < p.maxhp && Math.random() < 0.4) p.hp++;
    return true; }
  questSay(p, c === 'd3' ? 'breja? do kosza!' : c.charAt(0) === 'd' ? 'komu to danie?' : 'to idzie do garnka');
  return true;
}

// --- 6. Smocze Jajo: niosący nie walczy, więc jajo trzeba sobie podawać. Przy ogniskach się grzeje, w gnieździe wykluwa.
var EGG_PARTS = [
  { rocks: [[300, 170, 26], [330, 420, 30], [520, 300, 28], [690, 160, 24], [700, 440, 28]], pines: [[210, 130], [430, 130], [240, 480], [560, 480], [800, 300]], fires: [[430, 250], [640, 330]] },
  { rocks: [[260, 300, 30], [450, 180, 26], [450, 420, 26], [640, 300, 30], [810, 170, 24], [810, 430, 24]], pines: [[350, 120], [560, 490]], fires: [[350, 200], [730, 400]] },
  { rocks: [[290, 140, 26], [290, 470, 26], [560, 130, 24], [560, 480, 24]], pines: [[430, 120], [420, 490], [890, 130], [890, 480]], fires: [[400, 310]] }
], EGG_NEST = [770, 300], EGG_THROW = 190;
function makeEgg() { var hp = [10, 8, 7, 6, 5][diff] + (players.length < 2 ? 5 : 0); return { part: 0, x: 190, y: 300, by: -1, fly: 0, fx: 0, fy: 0, tx: 0, ty: 0, hp: hp, maxhp: hp, warm: 100, nest: false, hatch: 0, hurtT: 0, spawnT: 4, rockT: 3, baby: 0 }; }
function eggLayout(q) { var P = EGG_PARTS[q.part]; obstacles = P.rocks.map(function (o, i) { return { kind: 'rock', x: o[0], y: o[1], r: o[2], v: i * 0.17 % 1 }; }).concat(P.pines.map(function (o, i) { return { kind: 'pine', x: o[0], y: o[1], r: 13, v: i * 0.23 % 1 }; })); }
function dropEgg(p, hurt) { var q = quest; if (q.by !== p.slot) { p.hold = ''; return; } q.by = -1; p.hold = ''; q.x = p.x; q.y = p.y + 8; clampEgg(q); if (hurt) hurtEgg(); }
function clampEgg(q) { q.x = clamp(q.x, ARENA.x0 + 20, ARENA.x1 - 20); q.y = clamp(q.y, ARENA.y0 + 20, ARENA.y1 - 20); }
function hurtEgg() { var q = quest; if (q.hurtT > 0 || !questOn()) return; q.hurtT = 2.2; q.hp--; addText(q.x, q.y - 40, 'JAJO!', '#ff6b6b', 18); burst(q.x, q.y - 10, 8, '#fff3d8', 140); SND.block(); fxShake(5); if (q.hp <= 0) questLose('JAJO PRZEPADŁO!', 'Potwory zabrały smocze jajo. Kto je niesie, niech trzyma się za plecami kolegów!'); }
function eggStep(q, dt) {
  var i, p, e, on = questOn(), n = Math.max(1, players.length), P = EGG_PARTS[q.part];
  if (!q.set) { q.set = true; eggLayout(q); }
  q.hurtT = Math.max(0, q.hurtT - dt);
  for (i = 0; i < players.length; i++) { p = players[i]; if (q.by === p.slot) { if (p.down) dropEgg(p, false); else { q.x = p.x; q.y = p.y - p.hero.top - 4; } } else if (p.hold) p.hold = ''; }
  if (q.by >= 0 && !playerBySlot(q.by)) { q.by = -1; clampEgg(q); }
  if (q.fly > 0) { // leci do kolegi
    q.fly -= dt; var k = 1 - Math.max(0, q.fly) / 0.55; q.x = q.fx + (q.tx - q.fx) * k; q.y = q.fy + (q.ty - q.fy) * k;
    if (q.fly <= 0) { q.fly = 0; for (i = 0; i < players.length; i++) { p = players[i]; if (!p.down && p.slot !== q.from && near(p, q.x, q.y, 52)) { eggTake(p); questSay(p, 'Mam!', '#7dffb0'); p.score += 5; break; } } if (q.by < 0) { pushOut({ x: q.x, y: q.y, r: 12 }); SND.wood(); } }
  }
  if (q.baby > 0 || !on) { if (q.baby > 0) q.baby += dt; if (!on) return; }
  if (!q.nest) {
    var hot = false; for (i = 0; i < P.fires.length; i++) if (dist2(q.x, q.by >= 0 ? playerBySlot(q.by).y : q.y, P.fires[i][0], P.fires[i][1]) < 85 * 85) hot = true;
    q.warm = clamp(q.warm + dt * (hot ? 24 : -(2 + diff * 0.45) * (q.by < 0 ? 1.4 : 1)), 0, 100);
    if (q.warm <= 0) { q.warm = 35; addText(q.x, q.y - 56, 'BRRR!', '#bfeaff', 18); hurtEgg(); if (!questOn()) return; }
    p = q.by >= 0 ? playerBySlot(q.by) : null;
    if (p && q.part < 2 && p.x > ARENA.x1 - 46) { // następna przełęcz
      q.part++; eggLayout(q); enemies = []; marks = []; projectiles = []; hazards = []; pickups = []; q.spawnT = 3;
      for (i = 0; i < players.length; i++) { var s = QUESTS.egg.spot(players[i]); players[i].x = s[0]; players[i].y = s[1]; players[i].inv = 1.5; if (players[i].down) { players[i].down = false; players[i].hp = 2; } }
      showBanner(q.part === 1 ? 'SPADAJĄCE SKAŁY!' : 'SMOCZE GNIAZDO!', q.part === 1 ? 'Druga przełęcz' : 'Zanieście jajo do gniazda', q.part === 1 ? 'Uciekajcie z czerwonych kół!' : 'A potem brońcie go, aż się wykluje.'); SND.wave(); return;
    }
    if (p && q.part === 2 && near(p, EGG_NEST[0], EGG_NEST[1], 60)) { p.hold = ''; q.by = -1; q.nest = true; q.hp = Math.min(q.maxhp, q.hp + 3); q.x = EGG_NEST[0]; q.y = EGG_NEST[1] - 6; p.score += 50; showBanner('JAJO W GNIEŹDZIE!', 'Zaraz się wykluje', 'Nie dopuśćcie do niego potworów!'); SND.rescue(); }
  } else if (!q.baby) {
    q.hatch += dt / (20 + diff * 2);
    if (Math.random() < dt * 2) burst(q.x, q.y - 14, 2, '#fff3d8', 80);
    if (q.hatch >= 1) { q.hatch = 1; q.baby = 0.01; q.done = true; for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 14, '#ff8a1a', 220, 5); SND.roar(); SND.fireShot(); burst(q.x, q.y - 10, 40, '#ffe066', 260, 5); return; }
  }
  if (q.part === 1 && (q.rockT -= dt) <= 0) { q.rockT = rand(2.4, 3.6); roofRocks(n + 1); }
  q.spawnT -= dt;
  if (q.spawnT <= 0 && enemies.length + marks.length < 1 + n * 2 + (q.nest ? 1 : 0)) { q.spawnT = rand(3.4, 4.8) * (q.nest ? 0.7 : 1) * (n < 2 ? 1.3 : 1) / Math.pow(n, 0.7) / DIFF[diff].n; var sd = Math.random(); questSpawn(pickWeighted([['gull', 3], ['penguin', 2.5], ['lemming', 1.5], ['reindeer', q.part ? 0.6 : 0]]), sd < 0.5 ? 910 : rand(400, 900), sd < 0.5 ? rand(120, 480) : sd < 0.75 ? 100 : 500); }
  if (q.by < 0 && q.fly <= 0) for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (!e.dead && !e.air && e.spawnT <= 0 && near(e, q.x, q.y, e.r + 24)) { hurtEgg(); if (!questOn()) return; } }
}
function eggTake(p) { quest.by = p.slot; quest.fly = 0; p.hold = 'egg'; p.atkT = p.spT = 0; }
function eggHands(p, inp) {
  var q = quest, i, m, a, d, bd = 1e9, t = null;
  if (q.by !== p.slot) {
    if (q.by < 0 && q.fly <= 0 && !q.nest && pressed(inp, 'atk') && near(p, q.x, q.y, 48)) { eggTake(p); SND.pickMouse(); p.atkCd = 0.3; return true; }
    return false;
  }
  if (pressed(inp, 'atk') && p.atkCd <= 0) { // podaje najbliższemu koledze przed sobą; sam: odkłada na ziemię
    for (i = 0; i < players.length; i++) { m = players[i]; if (m === p || m.down) continue; a = Math.abs(angDiff(Math.atan2(m.y - p.y, m.x - p.x), p.face)); d = Math.sqrt(dist2(m.x, m.y, p.x, p.y)); if (d < 340 && a < 1.2 && d + a * 80 < bd) { bd = d + a * 80; t = m; } }
    p.hold = ''; q.by = -1; q.from = p.slot; p.atkCd = 0.3;
    if (t) { q.fx = p.x; q.fy = p.y; q.tx = clamp(t.x + (t.ix || 0) * 0.4, ARENA.x0 + 20, ARENA.x1 - 20); q.ty = clamp(t.y + (t.iy || 0) * 0.4, ARENA.y0 + 20, ARENA.y1 - 20); q.fly = 0.55; SND.toss(); }
    else { q.x = p.x + Math.cos(p.face) * 24; q.y = p.y + Math.sin(p.face) * 24; clampEgg(q); }
  }
  return true;
}
function eggNav(e) { // część potworów idzie do jaja leżącego na ziemi albo w gnieździe
  var q = quest; if (q.by >= 0 || q.fly > 0 || e.mode !== 'walk' || e.id % 5 > (q.nest ? 2 : 1)) return null;
  return goTo(e, q.x, q.y, 10);
}

// --- 7. Miejska arena: walka między bohaterami. Najpierw okno drużyn, potem rundy: wygrywa drużyna, która ostatnia stoi na nogach.
// quest.pick[slot]: kolumna w oknie wyboru (2 = środek, czyli jeszcze bez drużyny); DUEL_TEAM: kolumna → numer drużyny
var DUEL_TEAMS = [{ name: 'CZERWONI', col: '#ff5a4a', dark: '#7a1610' }, { name: 'NIEBIESCY', col: '#4aa2ff', dark: '#123e7a' }, { name: 'ŻÓŁCI', col: '#ffd23a', dark: '#7a5a08' }, { name: 'ZIELONI', col: '#5ad86a', dark: '#145a20' }];
var DUEL_TEAM = [0, 1, -1, 2, 3], DUEL_WINS = 3, DUEL_TIME = 75;
var DUEL_SPOTS = [[120, 300, 0], [840, 300, Math.PI], [480, 140, Math.PI / 2], [480, 480, -Math.PI / 2]]; // gdzie zaczyna która drużyna
var DUEL_PILLARS = [[300, 200], [660, 200], [300, 400], [660, 400]];
function makeDuel() { return { ph: 'pick', t: 0, pick: [2, 2, 2, 2], ready: [false, false, false, false], held: [0, 0, 0, 0], heldY: [0, 0, 0, 0], edit: [-1, -1, -1, -1], wins: [0, 0, 0, 0], ko: [0, 0, 0, 0], round: 0, last: -1, msg: '' }; }
function duelTeam(p) { return DUEL_TEAM[quest.pick[p.slot]]; }
function duelOn() { return !!quest && quest.kind === 'duel'; }
function duelTeams(up) { // numery drużyn, które biorą udział (up: które mają kogoś na nogach)
  var out = [], i, t; for (i = 0; i < players.length; i++) { t = duelTeam(players[i]); if (t >= 0 && !(up && players[i].down) && out.indexOf(t) < 0) out.push(t); } return out;
}
function duelSpot(p) { var t = duelTeam(p), n = 0, i, S; if (t < 0) return [120 + p.slot * 240, 300]; for (i = 0; i < players.length; i++) if (players[i].slot < p.slot && duelTeam(players[i]) === t) n++; S = DUEL_SPOTS[t]; n = [0, 72, -72, 130][n]; return t < 2 ? [S[0], S[1] + n] : [S[0] + n, S[1]]; }
function duelRound(q) {
  var i, p, s; q.ph = 'ready'; q.t = 3; q.round++; heroShots = []; spells = []; pickups = []; duelBodies = {};
  for (i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].kind === 'spellwall') obstacles.splice(i, 1);
  for (i = 0; i < players.length; i++) { p = players[i]; s = p.score; resetPlayer(p); p.score = s; if (duelTeam(p) < 0) p.down = true; else p.face = DUEL_SPOTS[duelTeam(p)][2]; } // kto nie wybrał drużyny, ten kibicuje
}
function duelStep(q, dt) {
  var i, p, T, n, best, bt, tie; if (!questOn()) return;
  q.t -= dt;
  if (q.ph === 'pick') {
    n = 0; q.msg = '';
    for (i = 0; i < players.length; i++) { p = players[i]; if (p.cpu) { q.ready[p.slot] = true; continue; } if (!sources[p.src] || !sources[p.src].connected) { q.edit[p.slot] = -1; q.pick[p.slot] = 2; q.ready[p.slot] = false; } else if (!q.ready[p.slot] || q.edit[p.slot] >= 0) n++; if (q.edit[p.slot] >= 0) { best = playerBySlot(q.edit[p.slot]); if (best) q.msg = p.hero.short + ' ustawia: ' + best.hero.name + ' (' + best.hero.desc + ')'; } }
    T = duelTeams();
    if (q.msg) return;
    if (players.length < 2) q.msg = 'Dodajcie bohatera komputera albo niech drugi gracz wciśnie X na swoim padzie'; else if (n) q.msg = 'Wybierzcie drużyny. Może być nawet dwóch na jednego!'; else if (T.length < 2) q.msg = 'Potrzebne są przynajmniej dwie drużyny!';
    else { q.wins = [0, 0, 0, 0]; q.ko = [0, 0, 0, 0]; q.round = 0; q.last = -1; duelRound(q); SND.wave(); }
    return;
  }
  if (q.ph !== 'over') for (i = 0; i < players.length; i++) if (duelTeam(players[i]) < 0) players[i].down = true; // kto dołączył w trakcie, kibicuje do następnego wyboru drużyn
  if (q.ph === 'ready') { if (q.t <= 0) { q.ph = 'go'; q.t = DUEL_TIME; SND.roar(); } return; }
  if (q.ph === 'go') {
    for (i = 0; i < players.length; i++) if (players[i].ammo < MAXAMMO && !players[i].down) { p = players[i]; p.amT = (p.amT || 0) + dt; if (p.amT > 3) { p.amT = 0; p.ammo++; } } // strzały powoli wracają, bo nie ma skąd ich zbierać
    T = duelTeams(true);
    if (T.length > 1 && q.t > 0) return;
    q.last = T.length === 1 ? T[0] : -1;
    if (T.length > 1) for (best = 0, i = 0; i < 4; i++) { // koniec czasu: wygrywa drużyna, która ma więcej serc
      for (bt = 0, n = 0; n < players.length; n++) if (duelTeam(players[n]) === i && !players[n].down) bt += players[n].hp;
      if (bt > best) { best = bt; q.last = i; } else if (bt === best && bt) q.last = -1;
    }
    q.ph = 'end'; q.t = 3; if (q.last >= 0) q.wins[q.last]++; SND.clear(); fxShake(4); return;
  }
  if (q.ph === 'end' && q.t <= 0) {
    if (q.last >= 0 && q.wins[q.last] >= DUEL_WINS) { q.ph = 'over'; q.t = 1; for (i = 0; i < players.length; i++) { p = players[i]; if (p.down) { p.down = false; p.hp = 2; } if (duelTeam(p) === q.last) p.score += 50; } SND.clear(); }
    else if (duelTeams().length < 2) duelPick(q); else duelRound(q);
  }
}
function duelPick(q) { q.ph = 'pick'; q.ready = [false, false, false, false]; q.edit = [-1, -1, -1, -1]; for (var i = 0; i < players.length; i++) { players[i].down = false; players[i].hp = players[i].maxhp; } }
function duelHands(p, inp) { // w oknie: gałka przenosi do innej drużyny, X potwierdza, kółko cofa
  var q = quest, s = p.slot, d = inp.mx > 0.5 ? 1 : inp.mx < -0.5 ? -1 : 0, v = inp.my > 0.5 ? 1 : inp.my < -0.5 ? -1 : 0;
  if (q.ph === 'go') return false;
  if (p.cpu) return true;
  if (q.ph === 'pick' && q.edit[s] >= 0) { botEdit(p, inp, d, v); q.held[s] = d; q.heldY[s] = v; }
  else if (q.ph === 'pick') {
    if (pressed(inp, 'sp')) { q.held[s] = d; q.heldY[s] = v; if (!addBot(s)) SND.empty(); return true; }
    if (pressed(inp, 'shot')) { q.heldY[s] = v; botNext(s); return true; }
    if (d && d !== q.held[s] && !q.ready[s]) { q.pick[s] = clamp(q.pick[s] + d, 0, 4); SND.select(); }
    q.held[s] = d;
    if (pressed(inp, 'atk') && q.pick[s] !== 2 && !q.ready[s]) { q.ready[s] = true; SND.join(); }
    if (pressed(inp, 'dash')) q.ready[s] = false;
  } else if (q.ph === 'over' && q.t <= 0) { if (pressed(inp, 'atk')) duelPick(q); else if (pressed(inp, 'dash')) q.done = true; }
  return true;
}
// --- Bohaterowie komputera na arenie. To zwykli gracze z p.cpu = true, tylko zamiast pada steruje nimi botInput: wciska te same przyciski,
// więc uniki, ulty, czary i strzały działają u nich tak samo. W oknie drużyn kwadrat dodaje takiego bohatera, a trójkąt pozwala go zmienić.
// quest.edit[slot] = miejsce bohatera komputera, którego ten gracz właśnie ustawia (-1 = żadnego). Zręczność zależy od poziomu trudności.
var BOT_SKILL = [ // think: co ile sekund podejmuje decyzję, wait: przerwa po ciosie, dodge: szansa na unik, ult: szansa na ulta przy każdej okazji, miss: jak bardzo krzywo celuje
  { think: 0.5, wait: 0.95, dodge: 0.08, ult: 0.12, miss: 0.5 }, { think: 0.36, wait: 0.75, dodge: 0.2, ult: 0.25, miss: 0.32 }, { think: 0.25, wait: 0.5, dodge: 0.4, ult: 0.4, miss: 0.2 },
  { think: 0.16, wait: 0.22, dodge: 0.65, ult: 0.7, miss: 0.1 }, { think: 0.1, wait: 0.05, dodge: 0.85, ult: 0.95, miss: 0.04 }];
var duelMinds = {}; // co „myśli” bohater komputera: tylko u gospodarza, goście widzą gotowe ruchy
function addBot(by) { // dodaje bohatera komputera i oddaje go do ustawienia graczowi z miejsca by
  var slot = freeSlot(), q = quest, p, h, n = 0, i, t; if (slot < 0) return null;
  p = newPlayer('cpu' + slot, slot); p.cpu = true;
  do h = Math.floor(Math.random() * HEROES.length); while (++n < 60 && players.some(function (o) { return o.gear.h === h; }));
  p.gear = { h: h, w: -1, s: -1, f: -1, c: p.gear.c }; applyGear(p); resetPlayer(p); players.push(p); players.sort(function (a, b) { return a.slot - b.slot; });
  for (i = 0, t = 0; i < 5; i++) if (i !== 2 && !players.some(function (o) { return o !== p && q.pick[o.slot] === i; }) && i !== q.pick[by]) { t = i; break; } // najpierw wolna drużyna
  if (q.pick[by] === 2 && t === 0) t = 1; // lewa skrajna zostaje dla gracza
  q.pick[slot] = t; q.ready[slot] = true; q.edit[by] = slot; delete duelMinds[slot]; SND.join(); return p;
}
function dropBot(p) { if (quest && quest.edit) for (var i = 0; i < 4; i++) if (quest.edit[i] === p.slot) quest.edit[i] = -1; if (duelOn()) { quest.pick[p.slot] = 2; quest.ready[p.slot] = false; } dropPlayer(p); }
function dropBots() { for (var i = players.length - 1; i >= 0; i--) if (players[i] && players[i].cpu && !players[i].mate) players.splice(i, 1); }
function botGivesWay() { // komplet, a chce dołączyć żywy gracz: ustępuje mu towarzysz, a w oknie drużyn ostatni bohater komputera
  if (mateGivesWay()) return true;
  if (!duelOn() || quest.ph !== 'pick') return false;
  for (var i = players.length - 1; i >= 0; i--) if (players[i].cpu) { dropBot(players[i]); return true; }
  return false;
}
function botEdit(p, inp, d, v) { // gałka: drużyna i postać, X: gotowe, kółko: usuń
  var q = quest, s = p.slot, b = playerBySlot(q.edit[s]), c;
  if (!b || !b.cpu) { q.edit[s] = -1; return; }
  if (d && d !== q.held[s]) { c = q.pick[b.slot] + d; if (c === 2) c += d; q.pick[b.slot] = clamp(c, 0, 4); SND.select(); }
  if (v && v !== q.heldY[s]) { setHero(b, b.gear.h + v); b.maxhp = heroMaxHp(b); b.hp = b.maxhp; SND.select(); }
  if (pressed(inp, 'atk')) { q.edit[s] = -1; SND.join(); } else if (pressed(inp, 'dash')) { dropBot(b); SND.select(); }
}
function botNext(s) { // trójkąt: następny bohater komputera, którego nikt inny nie ustawia
  for (var i = 0; i < players.length; i++) if (players[i].cpu && quest.edit.indexOf(players[i].slot) < 0) { quest.edit[s] = players[i].slot; SND.select(); return; }
}
function botBlock(x0, y0, x1, y1) { // słup albo kamienna ściana między tymi punktami (najbliższa pierwszemu) albo null
  var hit = null, bd = 1e9, e;
  for (var i = 0; i < obstacles.length; i++) {
    var o = obstacles[i], L = dist2(x0, y0, x1, y1) || 1, k = clamp(((o.x - x0) * (x1 - x0) + (o.y - y0) * (y1 - y0)) / L, 0, 1), r = (o.r || 40) + 6;
    if (dist2(o.x, o.y, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k) < r * r && (e = dist2(o.x, o.y, x0, y0)) < bd) { bd = e; hit = o; }
  }
  return hit;
}
function botThreat(p) { // co zaraz trafi: { k: klucz zagrożenia, a: kąt, z którego nadchodzi, shot }
  var i, o, d, v, t, side;
  for (i = 0; i < heroShots.length; i++) {
    o = heroShots[i]; if (!o.p || duelTeam(o.p) === duelTeam(p)) continue;
    v = Math.sqrt(o.vx * o.vx + o.vy * o.vy) || 1; d = ((p.x - o.x) * o.vx + (p.y - o.y) * o.vy) / v; t = d / v; if (d < 0 || t > 0.34) continue;
    side = Math.abs((p.x - o.x) * o.vy - (p.y - o.y) * o.vx) / v; if (side < p.r + o.r + 8) return { k: o, a: Math.atan2(-o.vy, -o.vx), shot: true };
  }
  for (i = 0; i < players.length; i++) {
    o = players[i]; if (o.down || duelTeam(o) < 0 || duelTeam(o) === duelTeam(p)) continue; d = Math.sqrt(dist2(o.x, o.y, p.x, p.y)); t = Math.abs(angDiff(Math.atan2(p.y - o.y, p.x - o.x), o.face));
    if (o.spT > 0 && o.spK !== 'shoot' && d < 170 || o.atkT > 0 && d < o.hero.reach + p.r + 14 && t < 1.2) return { k: o.slot + ':' + o.swing, a: Math.atan2(o.y - p.y, o.x - p.x) };
  }
  for (i = 0; i < spells.length; i++) { o = spells[i]; if (/flames|tornado|stones/.test(o.kind) && o.p !== p && duelTeam(o.p) !== duelTeam(p) && dist2(o.x, o.y, p.x, p.y) < 110 * 110) return { k: o, a: Math.atan2(o.y - p.y, o.x - p.x) }; }
  return null;
}
function botUlt(p, f, d, sees) { // czy z tego miejsca kwadrat ma sens
  var U = ULTS[p.hero.wpn], E = p.hero.elem, w = WPN_BASE[p.hero.wpn] || p.hero.wpn;
  if (E) return E === 'water' ? players.some(function (o) { return !o.down && duelTeam(o) === duelTeam(p) && o.hp < o.maxhp && dist2(o.x, o.y, p.x, p.y) < HEAL_RANGE * HEAL_RANGE; }) : E === 'earth' ? p.hp <= 2 && d > 90 && d < 260 : sees && d < (E === 'fire' ? 330 : 240);
  if (!U || U.k === 'guard') return false; // tarcza czeka na cios: patrz botInput
  if (U.k === 'dash') return sees && d < U.spd * U.t + U.r * 0.6;
  if (U.k === 'slam') return d < ({ 5: 115, 8: 92, 10: 120, 18: 185, 24: 115 }[w] || 100);
  if (U.k === 'shoot') return sees && d < (U.num > 9 ? 170 : 360);
  return d < U.r + f.r - 6;
}
function botInput(p, dt) {
  var B = duelMinds[p.slot], K = BOT_SKILL[diff], H = p.hero, I, i, o, d, a, best, f, sees, mx = 0, my = 0, want, th, m, c, wand = H.main === 'wand', far = !!H.main, aim, spd;
  if (!B || B.p !== p) B = duelMinds[p.slot] = { p: p, i: { connected: true, prev: {}, mx: 0, my: 0, ax: 0, ay: 0 }, t: 0, w: 0, side: p.slot % 2 ? 1 : -1, foe: null, err: 0, seen: null, x: 0, y: 0, stuck: 0, go: 0 };
  I = B.i; ['atk', 'sp', 'dash', 'shot'].forEach(function (k) { I.prev[k] = !!I[k]; I[k] = false; }); I.mx = I.my = I.ax = I.ay = 0;
  if (!duelOn() || quest.ph !== 'go' || p.down) return I;
  if (p.frozenT > 0 || p.rootT > 0) { I.atk = !I.prev.atk; return I; } // kruszy lód
  B.t -= dt; B.w -= dt; B.go -= dt;
  var think = B.t <= 0; if (think) B.t = K.think * (0.7 + Math.random() * 0.6);
  if (think || !B.foe || B.foe.down) { // najbliższy i najsłabszy przeciwnik; bez powodu go nie zmienia
    for (best = 1e9, f = null, i = 0; i < players.length; i++) { o = players[i]; if (o.down || duelTeam(o) < 0 || duelTeam(o) === duelTeam(p)) continue; d = Math.sqrt(dist2(o.x, o.y, p.x, p.y)) + o.hp * 25 - (o === B.foe ? 70 : 0); if (d < best) { best = d; f = o; } }
    B.foe = f; B.err = (Math.random() - 0.5) * 2 * K.miss; if (Math.random() < 0.12) B.side = -B.side;
  }
  f = B.foe; if (!f) return I;
  d = Math.sqrt(dist2(f.x, f.y, p.x, p.y)); a = Math.atan2(f.y - p.y, f.x - p.x); o = botBlock(p.x, p.y, f.x, f.y); sees = !o; var wall = o;
  // ruch: strzelec trzyma się z daleka, a kto walczy z bliska, doskakuje, uderza i odchodzi, póki rywal mruga po trafieniu
  var shy = far && f.hero.shield && Math.abs(angDiff(f.face, a + Math.PI)) < 1.2 && (wand ? p.magT <= 0 && H.elem !== 'wind' : true), close = wand ? 74 : H.reach * 0.8; // tarcza zatrzymuje pociski: strzelec podchodzi i używa sztyletu albo czaru dookoła
  if (shy) want = d > close ? 1 : 0; else if (far) want = d < 170 ? -1 : d > 290 || !sees ? 1 : 0; else want = f.inv > 0.2 || B.w > 0.25 && d < H.reach + 40 ? (d < H.reach + 60 ? -0.8 : 0) : d > H.reach * 0.7 + f.r * 0.6 ? 1 : 0;
  m = Math.abs(want) > 0.9 && d > 120 ? 0.3 : 0.75; if (wand && H.elem === 'wind' && f.hero.shield) { want = d > 125 ? 1 : d < 90 ? -0.4 : 0; m = 1; } // powietrze nie ma czaru, który rani z bliska: obiega tarczę
  mx = Math.cos(a) * want - Math.sin(a) * B.side * m; my = Math.sin(a) * want + Math.cos(a) * B.side * m;
  if (wall) { // coś zasłania rywala: obchodzi to z tej strony, z której ma bliżej
    c = (wall.r || 50) + p.r + 20; o = (p.x - wall.x) * -Math.sin(a) + (p.y - wall.y) * Math.cos(a); if (Math.abs(o) > 6 || !B.way) B.way = o < 0 ? -1 : 1;
    th = Math.atan2(wall.y + Math.cos(a) * B.way * c - p.y, wall.x - Math.sin(a) * B.way * c - p.x); mx = Math.cos(th); my = Math.sin(th);
  } else if (sees && botBlock(p.x - Math.sin(a) * B.side * 34, p.y + Math.cos(a) * B.side * 34, f.x, f.y)) { B.side = -B.side; mx = Math.cos(a) * want - Math.sin(a) * B.side * m; my = Math.sin(a) * want + Math.cos(a) * B.side * m; } // nie chowa się sam za słup
  for (i = 0; i < obstacles.length && !wall; i++) { // omija słupy i ściany bokiem
    o = obstacles[i]; c = (o.r || 46) + p.r + 26; best = Math.sqrt(dist2(o.x, o.y, p.x, p.y)); if (best > c) continue;
    th = Math.atan2(p.y - o.y, p.x - o.x); if (Math.cos(th) * mx + Math.sin(th) * my > 0.2) continue; m = 1.2 * (1 - best / c) + 0.5; o = Math.cos(a) * -Math.sin(th) + Math.sin(a) * Math.cos(th) >= 0 ? 1 : -1;
    mx += Math.cos(th) * m - Math.sin(th) * o * 1.1; my += Math.sin(th) * m + Math.cos(th) * o * 1.1;
  }
  c = 46; if (p.x < ARENA.x0 + c) mx += 0.9; if (p.x > ARENA.x1 - c) mx -= 0.9; if (p.y < ARENA.y0 + c) my += 0.9; if (p.y > ARENA.y1 - c) my -= 0.9;
  if (dist2(p.x, p.y, B.x, B.y) < 0.36) B.stuck += dt; else B.stuck = 0; B.x = p.x; B.y = p.y; if (B.stuck > 0.4) { B.side = -B.side; B.stuck = 0; }
  // celowanie: strzela tam, gdzie rywal zaraz będzie
  aim = a; if (far || d > H.reach + 30) { spd = H.shot.spd || 450; aim = Math.atan2(f.y + (f.iy || 0) * d / spd - p.y, f.x + (f.ix || 0) * d / spd - p.x); }
  I.ax = Math.cos(aim + B.err); I.ay = Math.sin(aim + B.err);
  // obrona: przy każdym zagrożeniu raz decyduje, czy zdąży zareagować
  th = botThreat(p);
  if (th && th.k !== B.seen) {
    B.seen = th.k;
    if (Math.random() < K.dodge && !(p.inv > 0.1)) {
      o = ULTS[H.wpn];
      if (o && o.k === 'guard' && p.spCd <= 0 && !wand) { I.sp = true; mx = my = 0; }
      else if (p.dashCd <= 0 && p.spT <= 0) { c = th.shot ? th.a + Math.PI / 2 * B.side : th.a + Math.PI - 0.8 * B.side; if (p.x + Math.cos(c) * 90 < ARENA.x0 + 20 || p.x + Math.cos(c) * 90 > ARENA.x1 - 20 || p.y + Math.sin(c) * 90 < ARENA.y0 + 20 || p.y + Math.sin(c) * 90 > ARENA.y1 - 20) c = th.shot ? c + Math.PI : 2 * th.a - c; mx = Math.cos(c); my = Math.sin(c); I.dash = !I.prev.dash; }
    }
  }
  if (!I.dash && !I.sp && !dodging(f)) { // atak
    if (think && p.spCd <= 0 && p.spT <= 0 && p.dashT <= 0 && (f.inv <= 0.15 || wand) && botUlt(p, f, d, sees) && Math.random() < K.ult) { I.sp = !I.prev.sp; I.ax = Math.cos(aim + B.err * 0.5); I.ay = Math.sin(aim + B.err * 0.5); }
    else if (think && !far && sees && p.dashCd <= 0 && d > 110 && d < 230 && Math.random() < K.ult * 0.5) { mx = Math.cos(a); my = Math.sin(a); I.dash = !I.prev.dash; } // doskok
    else if (B.w <= 0 && p.spT <= 0 && !(f.inv > 0.2)) {
      if (wand && p.magT <= 0 && d < (H.elem === 'fire' || H.elem === 'earth' ? 88 : 125)) { I.shot = !I.prev.shot; B.w = K.wait; }
      else if (H.main && !wand && d < H.reach + f.r) { I.shot = true; B.w = K.wait; }
      else if (far && sees && d < 430 && p.shotCd <= 0) { I.atk = true; B.w = K.wait * 0.7; }
      else if (!far && d < H.reach + f.r * 0.7 && p.atkCd <= 0) { I.atk = true; B.w = K.wait; }
      else if (!far && sees && d > 150 && d < 400 && p.ammo > 0 && p.shotCd <= 0) { I.shot = true; B.w = K.wait + 0.45; }
    }
  }
  m = Math.sqrt(mx * mx + my * my) || 1; if (m > 1) { mx /= m; my /= m; } I.mx = mx; I.my = my;
  return I;
}
// --- Towarzysze: bohaterowie z karczmy, którzy idą z drużyną (p.cpu i p.mate). Pilnują najbliższego gracza, biją i strzelają do wrogów blisko niego,
// podnoszą rannych i schodzą z drogi czarom. W przygodach bez zwykłej walki (land.quest, pościg, lot, pożar) czekają na ławce.
var bench = []; // [{ h: bohater, c: kolor }]
function makeMate(h, slot, c) {
  var p = newPlayer('cpu' + slot, slot); p.cpu = p.mate = true;
  p.gear = { h: h, w: -1, s: -1, f: -1, c: c === undefined || colorTaken(c, p) ? p.gear.c : c };
  if (colorTaken(p.gear.c, p)) p.gear.c = nextColor(p.gear.c, 1, p);
  applyGear(p); resetPlayer(p); players.push(p); players.sort(function (a, b) { return a.slot - b.slot; }); delete duelMinds[slot];
  return p;
}
function dropMates() { bench = []; for (var i = players.length - 1; i >= 0; i--) if (players[i].mate) players.splice(i, 1); }
function mateGivesWay() { // komplet, a przychodzi żywy gracz: ostatni towarzysz wraca do karczmy
  for (var i = players.length - 1; i >= 0; i--) if (players[i].mate) { addText(players[i].x, players[i].y - 50, players[i].hero.short + ' wraca do karczmy', players[i].col.light); players.splice(i, 1); return true; }
  return false;
}
function noMates(L) { return !!(L.quest && L.quest !== 'throne' || L.chase || L.flight || L.bucket || L.tutorial && wave && STAGES[wave].L === L && done[STAGES[wave].key] === undefined); }
function benchMates() { // przy zmianie planszy: na ławkę albo z powrotem do drużyny
  var i, B;
  if (noMates(land)) { for (i = players.length - 1; i >= 0; i--) if (players[i].mate) { bench.push({ h: players[i].gear.h, c: players[i].gear.c }); players.splice(i, 1); } return; }
  B = bench; bench = [];
  for (i = B.length - 1; i >= 0; i--) if (freeSlot() >= 0 && !players.some(function (o) { return o.gear.h === B[i].h; })) makeMate(B[i].h, freeSlot(), B[i].c);
}
function mateLeader(p) { // najbliższy gracz, który stoi na nogach (a gdy wszyscy leżą, to najbliższy leżący)
  var best = null, bd = 1e12, i, o, d;
  for (i = 0; i < players.length; i++) { o = players[i]; if (o.cpu) continue; d = dist2(o.x, o.y, p.x, p.y) + (o.down ? 1e9 : 0); if (d < bd) { bd = d; best = o; } }
  return best;
}
function mateDanger(p) { // kąt ucieczki przed pociskiem, czarem albo zamachem, który zaraz trafi, albo null
  var i, o, v, d, t;
  for (i = 0; i < projectiles.length; i++) {
    o = projectiles[i]; v = Math.sqrt(o.vx * o.vx + o.vy * o.vy) || 1; d = ((p.x - o.x) * o.vx + (p.y - o.y) * o.vy) / v; t = d / v;
    if (d > 0 && t < 0.32 && Math.abs((p.x - o.x) * o.vy - (p.y - o.y) * o.vx) / v < p.r + o.r + 6) return { k: o, a: Math.atan2(o.vy, o.vx) + ((p.x - o.x) * o.vy - (p.y - o.y) * o.vx > 0 ? -1 : 1) * Math.PI / 2 };
  }
  for (i = 0; i < hazards.length; i++) { o = hazards[i]; if (!o.done && o.r && dist2(p.x, p.y, o.x, o.y) < (o.r + p.r) * (o.r + p.r)) return { k: o, a: Math.atan2(p.y - o.y, p.x - o.x), walk: o.t > 0.5 }; }
  for (i = 0; i < enemies.length; i++) { o = enemies[i]; if (!o.dead && o.mode === 'wind' && o.modeT < 0.25 && dist2(p.x, p.y, o.x, o.y) < (o.r + p.r + 34) * (o.r + p.r + 34)) return { k: o, a: Math.atan2(p.y - o.y, p.x - o.x) }; }
  return null;
}
function mateUlt(p, f, d) { // czy ult albo czar z tego miejsca ma sens
  var U = ULTS[p.hero.wpn], E = p.hero.elem;
  if (castle) return false; // w zamku kwadrat to rozkaz dla żołnierzy, a ten wydają gracze
  if (E === 'water') return players.some(function (o) { return (o.down || o.hp < o.maxhp - 1) && dist2(o.x, o.y, p.x, p.y) < HEAL_RANGE * HEAL_RANGE; });
  if (!f) return false;
  if (E) return E === 'earth' ? p.hp <= 2 && d < 220 : d < 280;
  if (U.k === 'guard') return d < 120 && p.hp < p.maxhp;
  if (U.k === 'dash') return d < U.spd * U.t + 30;
  if (U.k === 'shoot') return d < 260;
  return d < (U.r || 90) + f.r - 6;
}
function mateInput(p, dt) {
  var B = duelMinds[p.slot], H = p.hero, L = mateLeader(p), wand = H.main === 'wand', far = !!H.main, I, i, o, d, a, f = null, bd = 1e12, tx, ty, gap, mx = 0, my = 0, m, aim, hurt = null, D;
  if (!B || B.p !== p) B = duelMinds[p.slot] = { p: p, i: { connected: true, prev: {}, mx: 0, my: 0, ax: 0, ay: 0 }, w: 0, x: p.x, y: p.y, stuck: 0, side: p.slot % 2 ? 1 : -1, seen: null, think: 0 };
  I = B.i; ['atk', 'sp', 'dash', 'shot'].forEach(function (k) { I.prev[k] = !!I[k]; I[k] = false; }); I.mx = I.my = I.ax = I.ay = 0;
  if (!L || p.down) return I;
  if (p.frozenT > 0 || p.rootT > 0) { I.atk = !I.prev.atk; return I; } // kruszy lód, zrywa korzenie
  B.w -= dt; B.think -= dt;
  // za daleko od graczy albo utknął za rogiem: dogania drużynę
  d = Math.sqrt(dist2(L.x, L.y, p.x, p.y));
  if (!L.shop && !L.down && (d > 640 || B.stuck > 1.6 && d > 150)) { p.x = L.x - Math.cos(L.face) * 44 + B.side * 12; p.y = L.y - Math.sin(L.face) * 30; clampToArena(p); pushOut(p); burst(p.x, p.y, 10, p.col.light, 120, 3); B.stuck = 0; p.inv = Math.max(p.inv, 0.4); return I; }
  for (i = 0; i < players.length; i++) { o = players[i]; if (o.down && o !== p && (!hurt || !o.cpu)) hurt = o; }
  if (hurt && dist2(hurt.x, hurt.y, p.x, p.y) > 620 * 620) hurt = null;
  if (land.home || visiting()) hurt = null;
  else for (i = 0; i < enemies.length; i++) { // najbliższy wróg, byle nie za daleko od gracza
    o = enemies[i]; if (o.dead || o.air || o.spawnT > 0 || o.type === 'dummy' || town && o.awake === false && dist2(o.x, o.y, L.x, L.y) > 210 * 210) continue;
    a = o.body ? nearPart(o, p.x, p.y) : o; if (dist2(a.x, a.y, L.x, L.y) > 430 * 430) continue;
    m = dist2(a.x, a.y, p.x, p.y) * (o.id === B.foe ? 0.6 : 1); if (m < bd) { bd = m; f = a; B.next = o.id; }
  }
  B.foe = f ? B.next : 0;
  if (hurt && (!f || bd > 90 * 90 || !hurt.cpu)) { tx = hurt.x; ty = hurt.y + 6; gap = 20; } // najpierw pomoc rannemu
  else if (f) {
    a = Math.atan2(f.y - p.y, f.x - p.x); d = Math.sqrt(dist2(f.x, f.y, p.x, p.y));
    if (far) { m = d < 150 ? -1 : d > 280 ? 1 : 0; mx = Math.cos(a) * m - Math.sin(a) * B.side * 0.5; my = Math.sin(a) * m + Math.cos(a) * B.side * 0.5; }
    else if (d > H.reach * 0.75 + f.r * 0.7) { mx = Math.cos(a); my = Math.sin(a); }
    else if (B.w > 0.2) { mx = -Math.cos(a) * 0.6 - Math.sin(a) * B.side * 0.6; my = -Math.sin(a) * 0.6 + Math.cos(a) * B.side * 0.6; }
  } else { // idzie w szyku obok gracza
    a = L.face + Math.PI + (p.slot - 1.5) * 0.7; tx = L.x + Math.cos(a) * 62; ty = L.y + Math.sin(a) * 50; gap = 22;
    if (L.shop) for (i = 0; i < CITY.shops.length; i++) if (CITY.shops[i].id === L.shop) { tx = CITY.shops[i].x + (p.slot - 1.5) * 34; ty = CITY.shops[i].y + 48; }
  }
  if (tx !== undefined) { m = Math.sqrt(dist2(tx, ty, p.x, p.y)); if (m > gap) { mx = (tx - p.x) / m; my = (ty - p.y) / m; if (m < 60 && !hurt) { mx *= 0.6; my *= 0.6; } } }
  if (mx || my) for (i = 0; i < obstacles.length; i++) { // omija przeszkody bokiem
    o = obstacles[i]; if (o.kind === 'spellwall' || o.kind === 'gap') continue; var qx = o.w ? clamp(p.x, o.x - o.w / 2, o.x + o.w / 2) : o.x, qy = o.w ? clamp(p.y, o.y - o.h / 2, o.y + o.h / 2) : o.y, c = (o.w ? 0 : o.r) + p.r + 16;
    m = Math.sqrt(dist2(qx, qy, p.x, p.y)); if (m > c || m < 0.01) continue;
    var nx = (p.x - qx) / m, ny = (p.y - qy) / m; if (nx * mx + ny * my > -0.15) continue;
    var s = -ny * mx + nx * my; if (Math.abs(s) < 0.25) s = B.side; s = s >= 0 ? 1 : -1; mx = mx * 0.3 + nx * 0.35 - ny * s; my = my * 0.3 + ny * 0.35 + nx * s;
  }
  m = Math.sqrt(mx * mx + my * my); if (m > 1) { mx /= m; my /= m; }
  if (m > 0.3 && dist2(p.x, p.y, B.x, B.y) < 0.3) { B.stuck += dt; if (B.stuck > 0.5 && !B.turned) { B.side = -B.side; B.turned = true; } } else if (m <= 0.3 || dist2(p.x, p.y, B.x, B.y) > 1) { B.stuck = Math.max(0, B.stuck - dt * 2); B.turned = false; }
  B.x = p.x; B.y = p.y;
  D = land.home ? null : mateDanger(p); // unik: przy każdym zagrożeniu decyduje raz
  if (D && D.k !== B.seen) { B.seen = D.k; B.dodge = Math.random() < 0.55; }
  if (D && B.dodge) { mx = Math.cos(D.a); my = Math.sin(D.a); if (!D.walk && p.dashCd <= 0 && !(p.inv > 0.1)) I.dash = !I.prev.dash; }
  I.mx = mx; I.my = my;
  if (land.home || p.onCart && !far) return I;
  if (B.think <= 0) {
    B.think = 0.3;
    if (p.spCd <= 0 && p.spT <= 0 && Math.random() < 0.4 && mateUlt(p, f, d)) { I.sp = true; if (f) { I.ax = Math.cos(a); I.ay = Math.sin(a); } return I; }
  }
  if (!f || I.dash) return I;
  aim = Math.atan2(f.y - p.y, f.x - p.x) + Math.sin(roomT * 3 + p.slot + d) * 0.07; I.ax = Math.cos(aim); I.ay = Math.sin(aim);
  if (B.w > 0 || p.spT > 0) return I;
  if (wand && p.magT <= 0 && d < 95) { I.shot = !I.prev.shot; B.w = 0.35; }
  else if (far) { if (d < H.reach + f.r && !wand) { I.shot = true; B.w = 0.4; } else if (d < 400 && p.shotCd <= 0) { I.atk = true; B.w = 0.25; } }
  else if (d < H.reach + f.r * 0.7) { I.atk = true; B.w = 0.35 + Math.random() * 0.25; }
  else if (d > 150 && d < 380 && p.ammo > 0 && p.shotCd <= 0) { I.shot = true; B.w = 0.8; }
  return I;
}
// Każdy atak w grze szuka celu w tablicy enemies. Na arenie na czas ruchu bohatera (albo lotu jego strzały i działania czaru)
// wchodzą do niej „ciała” zawodników z innych drużyn, a damageEnemy oddaje cios prawdziwemu bohaterowi (duelHurt).
var duelBodies = {};
function duelAs(p) { // p: czyj jest teraz ruch; null: koniec, wrogów znów nie ma
  var i, v, b;
  for (i = 0; i < enemies.length; i++) { // odepchnięcia i wciąganie przez tornado
    b = enemies[i]; v = b.duel; if (!v || v.down) continue;
    v.kx += b.kx; v.ky += b.ky; b.kx = b.ky = 0;
    if (b.x !== b.x0 || b.y !== b.y0) { v.x += b.x - b.x0; v.y += b.y - b.y0; clampToArena(v); pushOut(v); }
  }
  enemies = [];
  if (!p || quest.ph !== 'go') return;
  for (i = 0; i < players.length; i++) {
    v = players[i]; if (v.down || v === p || duelTeam(v) === duelTeam(p)) continue;
    b = duelBodies[v.slot]; if (!b || b.duel !== v) b = duelBodies[v.slot] = { duel: v, type: 'duel', id: -1 - v.slot, hits: {}, kx: 0, ky: 0, mass: 1, hp: 9, maxhp: 9, spawnT: 0, dead: false, mode: '' };
    b.x = b.x0 = v.x; b.y = b.y0 = v.y; b.r = v.r; b.face = v.face; b.air = dodging(v);
    enemies.push(b);
  }
}
function duelHurt(v, dmg, fx, fy, kb, p) { // zwykły cios zabiera serce, ciężki dwa
  var n = dmg >= 2.5 ? 2 : 1, a = Math.atan2(v.y - fy, v.x - fx);
  if (quest.ph !== 'go' || v.down || v.inv > 0 || dodging(v)) return;
  if (v.guardT > 0 || p && dist2(fx, fy, p.x, p.y) > 30 * 30 && shieldBlocks(v, fx, fy)) { showBlock(v, (v.x + fx) / 2, (v.y + fy) / 2); v.inv = 0.25; return; }
  v.hp -= n; v.inv = 0.6; kb = clamp(kb, 120, 420); v.kx += Math.cos(a) * kb; v.ky += Math.sin(a) * kb;
  burst(v.x, v.y, 9, v.col.main, 170); addText(v.x, v.y - v.hero.top - 10, '-' + n, '#ff8a7a', 16); SND.hurt(); fxShake(n > 1 ? 5 : 3);
  if (v.hp > 0) return;
  v.hp = 0; v.down = true; v.revive = 0; v.atkT = v.spT = v.dashT = 0; v.frozenT = v.chillT = v.rootT = v.fallT = 0; v.toss = null;
  if (p) { quest.ko[p.slot]++; p.score += 10; } addText(v.x, v.y - 34, 'POKONANY!', '#ffe066', 18); SND.down();
}

// --- 8. Szranki: turniej na kopie. Dwaj jeźdźcy pędzą na siebie po obu stronach płotu; X w rytm kopyt rozpędza konia,
// gałka celuje kopią, która sama kołysze się na boki, a kwadrat ją naciąga (na chwilę, więc trzeba trafić w moment).
var TILT = 4800, TILT_GAP = 150, TILT_BULL = 4; // długość toru; z jakiej odległości sięga kopia; numer Byka w tabeli punktów
var TENSE_UP = 0.45, TENSE_HOLD = 0.8, TENSE_CD = 1.2;
function makeJoust() { return { ph: 'wait', t: 0, pairs: [], n: 0, pass: 0, passes: 3, pts: [0, 0, 0, 0, 0], k: [], mid: 0, who: [] }; }
function joustPairs(q) { // każdy z każdym; samotny gracz walczy z Bykiem
  var i, j, P = players.map(function (p) { return p.slot; }); q.pairs = []; q.who = P.slice(); q.pts = [0, 0, 0, 0, 0]; q.n = 0; q.pass = 0; q.passes = P.length > 2 ? 2 : 3;
  if (P.length < 2) { P.push(TILT_BULL); q.who.push(TILT_BULL); }
  if (P.length === 4) q.pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]].map(function (o) { return [P[o[0]], P[o[1]]]; });
  else for (i = 0; i < P.length; i++) for (j = i + 1; j < P.length; j++) q.pairs.push([P[i], P[j]]);
}
function joustSetup(q) { // jeźdźcy wracają na końce toru
  var i, bull, C = q.pairs[q.n]; q.ph = 'ready'; q.t = 3.4; q.k = [];
  for (i = 0; i < 2; i++) {
    bull = C[i] === TILT_BULL;
    q.k.push({ id: i, s: C[i], x: i ? TILT - 120 : 120, y: 0, sp: 0, ph: 0, bn: 0, lb: 0, fb: '', fbT: 0, ox: rand(-0.5, 0.5), oy: 0.5, ax: 0, ay: 0.5, sw: rand(0, 6), tt: -1, ten: 0, cd: 0, res: '', got: 0, broke: false, fell: false,
      star: [rand(-0.2, 0.2), rand(-0.2, 0.25)], err: bull ? (Math.random() + Math.random() - 1) * [0.9, 0.7, 0.54, 0.4, 0.3][diff] : 0 }); // star: czuły punkt na tarczy rywala
  }
}
function joustZone(x, y, star) { // w co trafia grot; środek tarczy to (0, 0), hełm jest nad nią
  if (dist2(x, y, star[0], star[1]) < 0.2 * 0.2) return 'star';
  if (dist2(x, y, 0, -0.68) < 0.23 * 0.23) return 'helm';
  return Math.abs(x) < 0.44 - Math.max(0, y) * 0.4 && y > -0.42 && y < 0.62 ? 'shield' : 'miss';
}
function joustHit(q) {
  var i, k, z, pow, o, tx; q.ph = 'hit'; q.t = 4; q.mid = (q.k[0].x + q.k[1].x) / 2;
  for (i = 0; i < 2; i++) {
    k = q.k[i]; o = q.k[1 - i]; z = joustZone(k.ax, k.ay, k.star); pow = k.sp * (0.55 + 0.45 * k.ten);
    k.res = z === 'star' ? (k.sp >= 0.7 && k.ten >= 0.7 ? 'off' : 'shield') : z; k.broke = z !== 'miss' && pow >= 0.72;
    k.got = { off: 3, helm: 2, shield: 1, miss: 0 }[k.res] + (k.broke ? 1 : 0); q.pts[k.s] += k.got;
    if (k.res === 'off') o.fell = true;
    tx = W / 2 + (i ? -26 : 26); if (z !== 'miss') burst(tx, 262, k.broke ? 26 : 10, k.broke ? '#e8c890' : '#ffe58a', 260, 4);
  }
  if (q.k[0].fell || q.k[1].fell) { SND.slam(); SND.neigh(); fxShake(9); } else if (q.k[0].got || q.k[1].got) { SND.block(); fxShake(5); } else SND.dash();
  if (q.k[0].broke || q.k[1].broke) SND.wood();
}
function joustStep(q, dt) {
  var i, k, P, v, g, p; if (!questOn()) return;
  q.t -= dt;
  if (q.ph === 'wait') { if (q.t <= 0) { joustPairs(q); joustSetup(q); } return; }
  if (q.ph === 'over') return;
  if (q.ph === 'ready') { if (q.t <= 0) { q.ph = 'go'; SND.wave(); SND.neigh(); } }
  var go = q.ph === 'go', slow = q.ph === 'hit' && q.t > 3.3 ? 0.3 : 1; // chwila uderzenia w zwolnionym tempie
  g = q.k[1].x - q.k[0].x - TILT_GAP;
  v = q.k.map(function (o) { return 120 + 330 * o.sp; }); var tti = g / (v[0] + v[1]); q.tti = go ? Math.max(0, tti) : 99;
  for (i = 0; i < 2; i++) {
    k = q.k[i]; k.fbT = Math.max(0, k.fbT - dt); k.sw += dt;
    if (go || q.ph === 'hit') k.x += (i ? -1 : 1) * v[i] * dt * slow;
    if (go) {
      P = 0.62 - 0.2 * k.sp; k.ph += dt / P;
      if (k.ph >= 1) { k.ph -= 1; k.bn++; if (k.s === TILT_BULL) { k.sp = Math.min([0.55, 0.66, 0.78, 0.88, 0.96][diff], k.sp + rand(0.05, 0.12)); k.lb = k.bn; } else if (k.lb < k.bn - 1) k.sp = Math.max(0, k.sp - 0.03); }
      if (k.s !== TILT_BULL) k.sp = Math.max(0, k.sp - dt * 0.05);
      else if (k.tt < 0 && k.cd <= 0 && tti < 0.9 + k.err * 0.8) k.tt = 0;
    }
    if (q.ph !== 'hit') {
      k.cd = Math.max(0, k.cd - dt);
      if (k.tt >= 0) { k.tt += dt; k.ten = k.tt < TENSE_UP ? k.tt / TENSE_UP : k.tt < TENSE_UP + TENSE_HOLD ? 1 : Math.max(0, 1 - (k.tt - TENSE_UP - TENSE_HOLD) / 0.4); if (k.tt > TENSE_UP && k.ten <= 0) { k.tt = -1; k.cd = TENSE_CD; } }
      if (k.s === TILT_BULL) { k.ox = k.star[0] + k.err; k.oy = k.star[1] + k.err * 0.6; }
      k.ax = k.ox + (k.s === TILT_BULL ? 0.08 : 0.52) * (1 - 0.5 * k.ten) * Math.sin(k.sw * 2.7); k.ay = k.oy + 0.07 * Math.sin(k.sw * 1.9);
    }
  }
  if (go && q.k[1].x - q.k[0].x <= TILT_GAP) joustHit(q);
  if (q.ph === 'hit' && q.t <= 0) {
    q.pass++; if (q.pass >= q.passes) { q.pass = 0; q.n++; }
    if (q.n < q.pairs.length) { joustSetup(q); return; }
    q.ph = 'over'; q.t = 1; g = joustBest(q); for (i = 0; i < players.length; i++) { p = players[i]; p.score += q.pts[p.slot] * 5; } SND.clear();
  }
}
function joustBest(q) { var m = 0, i; for (i = 0; i < q.who.length; i++) m = Math.max(m, q.pts[q.who[i]]); return q.who.filter(function (s) { return q.pts[s] === m; }); } // kto ma najwięcej punktów (może być remis)
function joustHands(p, inp, aiming, dt) {
  var q = quest, k = null, i, b, d;
  if (q.ph === 'over') { if (q.t <= 0) { if (pressed(inp, 'atk')) { q.ph = 'wait'; q.t = 0; } else if (pressed(inp, 'dash')) q.done = true; } return true; }
  for (i = 0; i < q.k.length; i++) if (q.k[i].s === p.slot) k = q.k[i];
  if (!k || q.ph !== 'go' && q.ph !== 'ready') return true;
  var ax = Math.abs(inp.mx) + Math.abs(inp.my) > 0.2 ? inp.mx : inp.ax || 0, ay = Math.abs(inp.mx) + Math.abs(inp.my) > 0.2 ? inp.my : inp.ay || 0;
  k.ox = clamp(k.ox + ax * 1.5 * dt, -0.9, 0.9); k.oy = clamp(k.oy + ay * 1.5 * dt, -0.9, 0.9);
  if (q.ph !== 'go') return true;
  if (pressed(inp, 'atk')) { // im bliżej uderzenia kopyt, tym lepiej; drugie wciśnięcie na to samo uderzenie tylko przeszkadza
    b = k.bn + (k.ph > 0.5 ? 1 : 0); d = Math.min(k.ph, 1 - k.ph) * (0.62 - 0.2 * k.sp); k.fbT = 0.3;
    if (b === k.lb || d > 0.16) { k.fb = 'bad'; k.sp = Math.max(0, k.sp - 0.07); SND.empty(); } else { k.lb = b; k.fb = d < 0.08 ? 'good' : 'ok'; k.sp = Math.min(1, k.sp + (d < 0.08 ? 0.12 : 0.07)); SND.wood(); }
  }
  if (pressed(inp, 'sp') && k.tt < 0 && k.cd <= 0) { k.tt = 0; SND.creak(); }
  return true;
}

var QUESTS = {
  duel: { make: makeDuel, step: duelStep, hands: duelHands, spot: duelSpot, pace: function () { return quest.ph === 'go' ? 1 : 0; }, start: ['MIEJSKA ARENA!', 'Wybierzcie drużyny i pokażcie, kto tu rządzi!'],
    end: function (q) { return ['KONIEC WALK!', q.last >= 0 ? 'Mistrzowie areny: ' + DUEL_TEAMS[q.last].name : 'Lew zaprasza ponownie', 25]; } },
  joust: { make: makeJoust, step: joustStep, hands: joustHands, spot: questPlaces(440, 300), pace: function () { return 0; }, start: ['TURNIEJ RYCERSKI!', 'X w rytm kopyt, gałka celuje, kwadrat naciąga kopię!'],
    end: function (q) { var B = joustBest(q); return ['KONIEC TURNIEJU!', B.length > 1 ? 'Remis!' : 'Mistrz kopii: ' + (B[0] === TILT_BULL ? 'Byk' : playerBySlot(B[0]) ? playerBySlot(B[0]).hero.name : '') + '!', 25]; } },
  train: { make: makeTrain, step: trainStep, hands: trainHands, clamp: trainClamp, nav: trainNav, spot: function (p) { return carXY(trainPoses(TRACK.start)[2], (p.slot % 2) * 44 - 22, p.slot < 2 ? -12 : 12); }, pace: function (p) { return p.duck ? 0.3 : p.hold ? 0.85 : 1; },
    start: ['ODJAZD!', 'X: weź węgiel z tendra i zanieś do pieca. Kwadrat: schyl się pod skałą!'], end: function (q) { return ['STACJA KRETOWISKO!', 'Dowieźliście wagonów: ' + (3 - q.first) + ' z 3', (3 - q.first) * 25]; } },
  ball: { make: makeBall, step: ballStep, hands: ballHands, clamp: function (o) { if (quest.phase === 'talk') o.y = clamp(o.y, 172, 456); else o.y = Math.max(o.y, 126); }, spot: questPlaces(440, 340), start: ['KTOŚ UKRADŁ KORONĘ!', 'Podejdźcie do gości i wciśnijcie X. Zajrzyjcie też za zasłony, do wazy i pod tort!'], end: function () { return ['KORONA ODZYSKANA!', 'Księżniczka Wioletka może dalej tańczyć', 100]; } },
  giant: { make: makeGiant, step: giantStep, hands: function (p, inp, aim, dt) { return giantHands(p, inp, dt); }, spot: questPlaces(75, 380), pace: function (p) { return p.duck ? 0.42 : 1; }, noDash: false,
    start: ['CIII… OLBRZYM ŚPI!', 'Gdy chrapie, można biegać. Gdy cichnie, trzymajcie kwadrat i skradajcie się po 3 klucze!'], end: function () { return ['SKRZYNIA OTWARTA!', 'A olbrzym dalej smacznie śpi', 100]; } },
  fair: { make: makeFair, step: fairStep, hands: fairHands, clamp: fairClamp, pace: fairPace, spot: fairSpot, start: ['TURNIEJ W PODGRODZIU!', 'Cztery konkurencje. Zdobądźcie przynajmniej dwie gwiazdki!'],
    end: function (q) { var b = -1, i; for (i = 0; i < players.length; i++) if (b < 0 || q.pts[players[i].slot] > q.pts[b]) b = players[i].slot; return ['KONIEC TURNIEJU!', 'Gwiazdki: ' + q.stars + ' z 4' + (players.length > 1 ? '.  Mistrz: ' + playerBySlot(b).hero.name + '!' : ''), q.stars * 25]; } },
  kitchen: { make: makeKitchen, clamp: function (o) { o.y = Math.max(o.y, 158); }, step: kitchenStep, hands: kitchenHands, nav: kitchenNav, spot: questPlaces(440, 215), start: ['GOŚCIE SĄ GŁODNI!', 'X: weź składnik, wrzuć 2 do garnka i zanieś danie temu, kto je zamówił.'], end: function (q) { return ['WSZYSCY NAJEDZENI!', 'Podane dania: ' + q.served + ', głodnych gości: ' + q.angry, 50 + (q.max - q.angry) * 15]; } },
  egg: { make: makeEgg, foe: true, step: eggStep, hands: eggHands, nav: eggNav, spot: questPlaces(80, 300), noDash: true, pace: function (p) { return p.hold ? 0.72 : 1; }, start: ['SMOCZE JAJO!', 'X: podnieś jajo albo podaj je koledze. Kto niesie, nie walczy! Grzejcie jajo przy ogniskach.'], end: function () { return ['WYKLUŁ SIĘ SMOCZEK!', 'Od dziś mieszka w Podgrodziu', 100]; } }
};

// ---------------------------------------------------------------------------
// Krainy: teren, przeszkody, tło i mapa wyprawy
// ---------------------------------------------------------------------------
// Krainy leżą na mapie wyprawy (STAGES niżej): gdzie są, co po czym, kto w nich czeka.
// border: las (domyślnie) | rocks | sea (statek na morzu) | coast; deco: rodzaj ozdób na ziemi
var LANDS = [
  { name: 'Królewskie Łąki', ground: [96, 165, 70], tutorial: true, rocks: 2, trees: 2, bushes: 2, icon: 'flower', tip: 'Poćwiczcie ruch, ciosy, strzały i uniki.' },
  { name: 'Zarzecze', ground: [92, 160, 72], stream: true, trees: 3, bushes: 2, icon: 'water', tip: 'Rzeka mocno spowalnia — szukajcie mostu!' },
  { name: 'Hienowy Las', king: true, maples: true, ground: [80, 145, 58], trees: 10, rocks: 1, bushes: 5, icon: 'tree', tip: 'Drzewa zatrzymują strzały — chowajcie się za nimi!' },
  { name: 'Obóz Hien', ground: [138, 150, 82], barricades: 4, camp: true, icon: 'camp', tip: 'Hieny strzelają zza barykad — rozwalcie je!' },
  { name: 'Góry Borsucze', ground: [128, 125, 116], cliffs: true, rubble: 6, bushes: 1, gulls: true, deco: 'stone', border: 'rocks', icon: 'rocks', tip: 'Wąskie ścieżki między skałami. Kamyki spowalniają!' },
  { name: 'Statek', ground: [158, 112, 66], crates: 8, barrels: 4, boarding: true, gulls: true, deco: 'deck', border: 'sea', icon: 'ship', tip: 'Abordaż! Wrogowie idą po wąskich kładkach — brońcie przejść!' },
  { name: 'Złota Dolina', king: true, ground: [168, 166, 70], fruitTrees: 7, bushes: 5, calm: true, deco: 'golden', icon: 'fruit', tip: 'Spokojna dolina. Uderzcie w drzewo, a spadnie owoc!' },
  { name: 'Krecie Wybrzeże', ground: [218, 196, 140], coast: true, molehills: 5, rocks: 2, bushes: 2, gulls: true, deco: 'sand', border: 'coast', icon: 'wave', tip: 'Uwaga na fale — woda spowalnia i spycha!' },
  // Krainy owadów: tu latają komary (w Moczarach też ogniste ważki), chodzą pająki
  { name: 'Żabie Bagna', bugs: true, ground: [84, 142, 122], willows: 5, mushrooms: 5, pools: 4, poisonPool: true, bushes: 3, deco: 'bog', icon: 'bog', tip: 'Woda spowalnia, a zielona sadzawka parzy jadem!' },
  { name: 'Czarne Moczary', bugs: true, dragons: true, ground: [44, 92, 88], marsh: true, deco: 'marsh', border: 'marsh', icon: 'marsh', tip: 'Wszędzie grzęzawisko — walczcie na suchych wyspach!' }
];
// Abordaż (kraina z flagą boarding): dwa statki burta w burtę, górny nasz, dolny wrogów. Między nimi morze (y0..y1),
// przez które przechodzi się tylko po kładkach (środki x w planks, szerokość pw).
var SHIPS = { y0: 271, y1: 327, pw: 48, planks: [264, 504, 764] };
// Dokąd idzie wróg, gdy cel jest na drugim statku: najpierw do kładki, potem prosto na drugą stronę
function boardTarget(e, tgt) {
  var mid = (SHIPS.y0 + SHIPS.y1) / 2, up = tgt.y < mid, i, px = 0, best = 1e9;
  var on = e.y > SHIPS.y0 - e.r && e.y < SHIPS.y1 + e.r; // między burtami
  for (i = 0; i < SHIPS.planks.length; i++) {
    var c = Math.abs(e.x - SHIPS.planks[i]) + (on ? 0 : Math.abs(tgt.x - SHIPS.planks[i]));
    if (c < best) { best = c; px = SHIPS.planks[i]; }
  }
  if (on && Math.abs(tgt.x - px) < SHIPS.pw / 2 && tgt.y > SHIPS.y0 && tgt.y < SHIPS.y1) { e.plank = 0; return tgt; } // walka na kładce
  e.plank = 0;
  if (!on && (e.y < mid) === up) return tgt; // ten sam statek
  e.plank = px;
  var top = SHIPS.y0 - e.r - 8, bot = SHIPS.y1 + e.r + 8, start = e.y < mid ? top : bot, end = up ? top : bot;
  var deep = e.y > SHIPS.y0 + 2 && e.y < SHIPS.y1 - 2; // już na kładce: idzie do końca
  if (on) e.blockT = 0; // na kładce nie ma czego obchodzić bokiem
  if (deep || (Math.abs(e.x - px) < Math.max(2.5, SHIPS.pw / 2 - e.r - 1) && (on || Math.abs(e.y - start) < 16))) return navPoint(px, end + (up ? -6 : 6));
  var my = dist2(e.x, e.y, px, start);
  if (my < 75 * 75) for (i = 0; i < enemies.length; i++) { // kolejka: przy wejściu na kładkę bliższy idzie pierwszy, reszta czeka
    var q = enemies[i];
    if (q === e || q.dead || q.plank !== px || (q.y < mid) !== (e.y < mid)) continue;
    var qd = dist2(q.x, q.y, px, start);
    if (qd < my || (qd === my && q.id < e.id)) return dist2(q.x, q.y, e.x, e.y) < (q.r + e.r + 12) * (q.r + e.r + 12) ? navPoint(e.x + (e.x - q.x), e.y + (e.y - q.y)) : navPoint(e.x, e.y);
  }
  return navPoint(px, start);
}
var ROAD_LAND = { name: 'Zagórski Las', ground: [70, 116, 50], road: true, pigs: true, icon: 'road', tip: 'Brońcie wozu! Sam jedzie powoli, a z bohaterem na pokładzie szybciej.' };
var BATTLE_LAND = { name: 'Pole Bitwy', ground: [112, 150, 72], battle: true, pigs: true, bushes: 2, rocks: 2, deco: 'battle', icon: 'battle', tip: 'Każdy bohater prowadzi 3 lisich legionistów. Podnosić można tylko swoich.' };
// Białe Drzewo: noc, płonące domy i płomienie na łące (parzą — trzeba je omijać, świecą w ciemności)
var VILLAGE_LAND = { name: 'Białe Drzewo', ground: [100, 158, 72], village: true, pigs: true, bushes: 2, dark: true, flames: 8, icon: 'village', tip: 'Noc i pożar! Omijajcie płomienie i wynoście myszki na łąkę!' };
// Guziec Dwa Kły czeka w ruinach starego zamku
var RUINCASTLE_LAND = { name: 'Ruiny Zamku', ground: [104, 132, 78], ruinCastle: true, pigs: true, rubble: 3, bushes: 3, icon: 'ruincastle', tip: 'Chowajcie się za murami przed kamieniami Guźca!' };
// Czerwony Zamek w Hienowym Lesie: mury z wyrwami, plac, zrujnowany donżon i zniszczona sala tronowa Sępa. redcastle: która to część
var REDWALL_LAND = { name: 'Czerwony Zamek: mury', redcastle: 'wall', rooks: true, ground: [128, 126, 72], trees: 3, bushes: 2, rubble: 3, walls: [{ x: 400, holes: [185, 440] }, { x: 660, holes: [299] }], icon: 'ruincastle', tip: 'Przejdźcie przez wyrwy w murze!' };
var REDYARD_LAND = { name: 'Czerwony Zamek: plac', redcastle: 'yard', rooks: true, ground: [142, 92, 76], barricades: 3, rubble: 2, crates: 2, deco: 'redcastle', border: 'ruins', icon: 'ruincastle', tip: 'Hieny bronią placu zza barykad.' };
var REDKEEP_LAND = { name: 'Czerwony Zamek: donżon', redcastle: 'keep', rooks: true, dark: true, ground: [94, 60, 54], rubble: 3, chests: 2, deco: 'redcastle', border: 'ruins', icon: 'ruincastle', tip: 'Ciemno! Światło dają tylko pochodnie.' };
var THRONE_LAND = { name: 'Czerwony Zamek', redcastle: 'throne', rooks: true, ground: [112, 66, 60], rubble: 2, deco: 'redcastle', border: 'ruins', icon: 'ruincastle', tip: 'Sęp siedzi w zniszczonej sali tronowej. Uwaga na płomienną tarczę: kto bije z bliska, ten się parzy!' };
// Bazyliszek czeka w podziemnych ruinach, gdzie jest ciemno (światło dają tylko pochodnie bohaterów)
var RUINS_LAND = { name: 'Ruiny Bazyliszka', ground: [62, 58, 52], ruins: true, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemno! Światło dają tylko wasze pochodnie.' };
// Pustynia: wydmy spowalniają, a wrogami są gekony, węże, krokodyle i żółwie z katapultami
var DESERT_LAND = { name: 'Czerwone Piaski', ground: [206, 132, 88], desert: true, red: true, dunes: 9, catapults: 1, rocks: 2, deco: 'desert', border: 'desert', icon: 'desert', tip: 'Wydmy spowalniają! Uważajcie na siatki gekonów i kamienie z katapult.' };
var OASIS_LAND = { name: 'Oaza', ground: [210, 146, 98], desert: true, red: true, oasis: true, palms: 11, catapults: 1, dunes: 3, deco: 'desert', border: 'desert', icon: 'oasis', tip: 'Pluje ogniem i wodą, a z bliska kłapie paszczą. Jeziorko spowalnia, trzymajcie się piasku!' };
var CANYON_LAND = { name: 'Orla Przełęcz', ground: [176, 128, 90], pigs: true, canyon: true, shooters: true, stonewalls: 6, rubble: 3, deco: 'canyon', border: 'canyon', icon: 'canyon', tip: 'Świnie i knury na przełęczy! Strzelcy chowają się za murkami — rozbijcie je!' };
var HOME_LAND = { name: 'Podgrodzie', ground: [96, 158, 70], town: true, home: true, map: HOME, icon: 'home', tip: 'Łuczarz jest tylko tu. Miecz i tarcza, sztylety, kusza, magia ziemi, zbroja, szata czarodzieja.' }; // kraina 0: lobby, a na mapie STAGES[HOME_NO]
var SANDS_LAND = { name: 'Castelvetrano', ground: [226, 196, 134], town: true, home: true, map: SANDS, icon: 'sands', tip: 'Halabardy, włócznie, szable i szpady, magia ognia, pustynne szaty i złote zbroje łuskowe.' };
var FOXTOWN_LAND = { name: 'Lisia Huta', ground: [150, 140, 80], town: true, home: true, map: FOXTOWN, icon: 'foxtown', tip: 'Topory, młoty, maczugi i długi łuk, magia powietrza, skórzany pancerz i fartuch hutnika.' };
var BARBAR_LAND = { name: 'Wioska Barbarzyńców', ground: [224, 232, 238], town: true, home: true, ice: true, map: BARBAR, icon: 'barbar', tip: 'Topory wahadłowe, miecze oburęczne i kostury, magia wody, skóra barbarzyńcy i futro z yeti.' };
var MOLETOWN_LAND = { name: 'Kretowisko', ground: [168, 160, 158], town: true, home: true, map: MOLETOWN, icon: 'moletown', tip: 'Kilof, świder i latarnia na łańcuchu, magia ziemi, ozdobna szata i kolczuga.' };
var KUMAKI_LAND = { name: 'Kumaki', ground: [62, 84, 66], town: true, home: true, map: KUMAKI, icon: 'kumaki', tip: 'Trójząb, szpada, włócznia i szabla, magia wody, azteckie stroje z piór i złota.' };
var CEZAREA_LAND = { name: 'Cezarea', ground: [128, 150, 110], town: true, home: true, map: CEZAREA, icon: 'cezarea', tip: 'Książęce miasto. Miecze i szpady, magia wody i powietrza, płaszcz kapitana i strój księcia.' };
var GOLC_LAND = { name: 'Golcówka', ground: [150, 150, 112], town: true, home: true, map: GOLCOWKA, icon: 'golcowka', tip: 'Port golców. Trójząb, topór i latarnia, magia ziemi i ognia, sztormiak i sweter rybaka.' };
// Ruiny Roju: w ulewie i burzy, na małej wyspie, stoją resztki ogromnego gniazda owadów
var ROJ_LAND = { name: 'Ruiny Roju', bugs: true, dragons: true, ground: [58, 66, 62], marsh: true, hive: true, rain: true, deco: 'hive', border: 'marsh', icon: 'hive', tip: 'Ulewa i pioruny! Trzymajcie się wyspy, bo woda spowalnia.' };
// Chatka Wiedźmy: polanka z chatą na kaczych nogach, kociołkiem i grządkami ziół; prowadzi do niej grzybowa polana
var WITCH_LAND = { name: 'Chatka Wiedźmy', witch: true, ground: [82, 116, 92], hollows: 3, mushrooms: 4, willows: 1, bushes: 3, deco: 'witch', icon: 'shroom', tip: 'Odskakuje od ciosów, więc bijcie, gdy czaruje albo zamachnie się kijem!' };
// Grzybowa polana: bagno pod wielkimi grzybami, z których sypią się świecące zarodniki
var SHROOM_LAND = { name: 'Grzybowa Polana', shroomfolk: true, ground: [74, 92, 84], mushrooms: 13, willows: 2, pools: 5, poisonPool: true, bushes: 2, spores: true, deco: 'shroom', border: 'shrooms', icon: 'shroom', tip: 'Królestwo grzyboludków. Woda spowalnia, a zielona sadzawka parzy!' };
// Stary Las (dawny Brzozowy): przed Ruinami Uldahar patroluje Żelazna Straż: rosomaki, borsuki i łasice
var BIRCH_LAND = { name: 'Stary Las', iron: true, ground: [116, 128, 92], hollows: 12, birches: 3, bushes: 3, rocks: 2, deco: 'birch', border: 'birches', icon: 'birch', tip: 'Rosomaki, borsuki i łasice z Żelaznej Straży. Jest ich mało, ale są silni!' };
// Jagódkowy Las: Szczurzy Bandyci w leśnych kapturach walczą jak hieny
var BERRYWOOD_LAND = { name: 'Jagódkowy Las', ratband: true, ground: [92, 142, 82], trees: 5, pines: 4, bushes: 9, rocks: 1, berries: true, deco: 'berrywood', icon: 'berrywood', tip: 'Szczurzy Bandyci! Kryjcie się w krzakach jagód, ale one spowalniają.' };
// Jeleniowy Las: tuż za miastem, zwykłe bandy hien
var DEERWOOD_LAND = { name: 'Jeleniowy Las', ground: [90, 152, 72], trees: 8, pines: 3, bushes: 5, rocks: 1, icon: 'tree', tip: 'Las króla pełen hien. Drzewa zatrzymują strzały!' };
// Książęce Wybrzeże: sosny nad zimnym morzem, bandyci z portu
var DUKE_LAND = { name: 'Książęce Wybrzeże', raiders: true, ground: [128, 150, 104], pines: 9, rocks: 4, bushes: 3, icon: 'pine', tip: 'Wilki, ropuchy i oposy napadają na podróżnych w sosnowym lesie!' };
// Kretonia, Księstwo Kreta: pagórki, kopce i koboldy
var KRET_LAND = { name: 'Kretonia', kobolds: true, ground: [138, 140, 84], molehills: 6, rocks: 4, trees: 3, bushes: 2, icon: 'hill', tip: 'Księstwo Kreta. Koboldy i głazaki wyszły z kopalni!' };
// Małe wioski (settle: kto w nich mieszka, patrz SETTLERS; drogi, domy i pola: VILLAGES). Bez najazdu można je spokojnie odwiedzić, a w czasie najazdu broni się mieszkańców
var HAMSTER_LAND = { name: 'Chomiczówka', ground: [122, 172, 84], hamlet: true, settle: 'hamsters', icon: 'hamlet', tip: 'Wioska chomików wśród łanów zboża. Młyn miele tu mąkę na cały kraj.' };
var RABBIT_LAND = { name: 'Króliczówka', ground: [112, 170, 82], hamlet: true, settle: 'rabbits', icon: 'hamlet', tip: 'Wioska królików. Rośnie tu najlepsza marchew i pietruszka.' };
var MICE_LAND = { name: 'Wielkie Mysiary', ground: [116, 174, 88], hamlet: true, settle: 'mice', icon: 'hamlet', tip: 'Wioska gryzoni na skrzyżowaniu dróg. Uprawiają len i słoneczniki.' };
var SWINIARY_LAND = { name: 'Świniary', ground: [118, 168, 84], hamlet: true, settle: 'pigs', icon: 'hamlet', tip: 'Wioska dobrych świnek na rozstaju dróg. Uprawiają ziemniaki i buraki.' };
var SZPAKOWO_LAND = { name: 'Szpakowo', ground: [104, 160, 88], hamlet: true, settle: 'starlings', icon: 'hamlet', tip: 'Wioska szpaków wśród sadów. Robią tu dżemy i soki.' };
var LESNOWO_LAND = { name: 'Leśnowo', ground: [90, 142, 80], hamlet: true, settle: 'goodrats', icon: 'hamlet', tip: 'Mieszkają tu dobre szczury. Robią deski i najlepsze meble w okolicy.' };
var ZLOTKOWO_LAND = { name: 'Złotkowo', ground: [174, 170, 78], hamlet: true, settle: 'hyenas', icon: 'hamlet', tip: 'Mieszkają tu dobre hieny. Hodują jabłka i dynie w sadach Złotej Doliny.' };
// Dolina Kurhanów: szkielety i zombie; graves: nagrobki, spod których wychodzą
var KURHAN_LAND = { name: 'Dolina Kurhanów', undead: true, ground: [122, 128, 98], graves: 7, barrows: 3, rocks: 3, bushes: 3, icon: 'hill', tip: 'Szkielety i zombie wychodzą spod nagrobków. Nie stójcie zbyt blisko!' };
var CEMETERY_LAND = { name: 'Cmentarzysko', undead: true, horde: true, dark: true, ground: [76, 86, 78], graves: 18, bushes: 2, icon: 'ruins', tip: 'Noc na cmentarzysku! Zombie są powolne, ale jest ich mnóstwo.' };
var CRYPT_LAND = { name: 'Krypta Smoka', ruins: true, dark: true, ground: [66, 64, 74], deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Smok rozsypie się w stertę kości i złoży na nowo. Uważajcie na zielony ogień!' };
// Egalia, Księstwo Orła: góry, a w nich zamek Skalne Gniazdo oblegany przez hieny i knury
var EGALIA_LAND = { name: 'Egalia', besiegers: true, valley: true, ground: [120, 140, 164], rubble: 4, rocks: 6, pines: 5, bushes: 1, deco: 'stone', border: 'rocks', icon: 'rocks', tip: 'Księstwo Orła. Hieny i knury razem ruszyły na górskie szlaki!' };
var EYRIETOWN_LAND = { name: 'Skalne Gniazdo', ground: [142, 140, 130], town: true, home: true, map: EYRIETOWN, icon: 'town', tip: 'Miasto orłów na wysokiej skale. Halabarda, wielki miecz, włócznia i długi łuk, magia powietrza i kolczuga.' };
var EYRIE_LAND = { name: 'Skalne Gniazdo', siege: true, battle: true, besiegers: true, ground: [142, 140, 130], rubble: 3, rocks: 3, pines: 3, deco: 'stone', border: 'rocks', icon: 'battle', tip: 'Oblężenie! Razem z orlimi strażnikami brońcie zamku na skale.' };
var TOWN_LAND = { name: 'Jeleniowo', ground: [104, 100, 104], town: true, dark: true, icon: 'town', tip: 'Nocny napad na miasto! Trzymajcie się razem i przepędźcie bandytów z uliczek!' };
// Pradawny Wąż pilnuje złota w jaskini za pustynią
var CAVE_LAND = { name: 'Jaskinia Skarbów', ground: [96, 78, 62], cave: true, rocks: 5, chests: 5, deco: 'cave', border: 'ruins', icon: 'cave', tip: 'Omijajcie kałuże jadu i uciekajcie przed ogonem!' };
// Daleka północ. wind: kierunek, w którym wieje śnieżyca (pod wiatr idzie się i strzela wolniej); ice: zimowi wrogowie i śnieg na wszystkim
var JAGODKOWO_LAND = { name: 'Jagódkowo', ground: [104, 166, 82], hamlet: true, settle: 'sheep', icon: 'hamlet', tip: 'Wioska owiec wśród jagodowych pól. Robią tu ciepłe swetry i jagodzianki.' };
var PEAKS_LAND = { name: 'Śnieżne Szczyty', ground: [214, 224, 234], ice: true, wind: [-0.95, 0.31], peaks: true, dunes: 3, deco: 'snow', border: 'snowrocks', icon: 'peaks', tip: 'Szukajcie przejść między skałami. Pod wiatr idzie się i strzela wolniej!' };
var WINTER_LAND = { name: 'Zimowy Las', ground: [220, 230, 236], ice: true, wind: [-0.95, 0.31], pines: 17, rocks: 1, dunes: 4, deco: 'snow', border: 'snowtrees', icon: 'snowtree', tip: 'Drzewa zatrzymują strzały, a śnieżyca spowalnia. Najłatwiej walczyć z wiatrem w plecy!' };
var NORTH_LAND = { name: 'Kraina Północy', ground: [222, 231, 238], ice: true, wind: [-0.95, 0.31], pines: 8, rocks: 4, dunes: 5, deco: 'snow', border: 'snowtrees', icon: 'snowtree', tip: 'Śnieżyca na szlaku! Pod wiatr idzie się i strzela wolniej, a zaspy spowalniają.' };
var LAKE_LAND = { name: 'Zamarznięte Jezioro', ground: [216, 227, 235], ice: true, iceLake: true, deco: 'snow', border: 'snowtrees', icon: 'icelake', tip: 'Na lodzie trudno się zatrzymać. Unik niesie daleko!' };
var SPIKES_LAND = { name: 'Lodowe Kolce', ground: [172, 200, 222], ice: true, spikes: 11, deco: 'icefield', border: 'snowrocks', icon: 'icicles', tip: 'Za lodowym kolcem schowacie się przed oddechem smoka. Zamrożeni? Wciskajcie przyciski!' };
// Z Hienowego Lasu w dół i na lewo. storm: co jakiś czas przechodzi tornado; chase: plansza sama się przesuwa, wszyscy jadą na koniach
var SAVANNA_LAND = { name: 'Sawanny Burz', ground: [196, 172, 92], savanna: true, storm: true, trees: 6, rocks: 4, bushes: 5, deco: 'savanna', icon: 'storm', tip: 'Uciekajcie przed tornadem! Porywa wszystkich, hieny też.' };
var CHASE_LAND = { name: 'Pościg', ground: [190, 164, 88], savanna: true, chase: true, icon: 'chase', tip: 'Omijajcie drzewa i kamienie. Unik to skok konia!' };
// Na zachód, za Rzeczką w górę: kopalnie, port i morze
var MINE_LAND = { name: 'Kopalnie Złotoryi', ground: [122, 98, 74], town: true, mine: true, dark: true, torch: true, icon: 'mine', tip: 'Ciemne korytarze pełne koboldów i głazaków. Szukajcie skrzyń ze złotem!' };
var ULDAHAR_LAND = { name: 'Ruiny Uldahar', ground: [92, 88, 102], town: true, uldahar: true, dark: true, torch: true, icon: 'uldahar', tip: 'Znajdźcie 5 kolorowych kryształów. Pilnuje ich Żelazna Straż!' };
var PORT_LAND = { name: 'Port w Cezarei', ground: [120, 140, 104], town: true, port: true, icon: 'port', tip: 'Wilki, ropuchy i oposy napadły na port w biały dzień!' };
var VOYAGE_LAND = { name: 'Morze Księżycowe', ground: [166, 118, 70], ship: true, border: 'ocean', icon: 'voyage', tip: 'Morskie Szczury chcą ściąć maszt. Nie pozwólcie im!' };
var STARSEA_LAND = { name: 'Morze Gwiazd', ground: [150, 108, 72], ship: true, border: 'ocean', icon: 'voyage', tip: 'Ciepłe morze na południu. Morskie Szczury i tu chcą ściąć maszt!' };
// Pod ruinami Uldaharu: grota z fioletowymi kryształami, w której śpi Magiczny Golem
var UNDER_LAND = { name: 'Podziemia Uldahar', ground: [80, 74, 94], under: true, dark: true, rocks: 6, chests: 2, deco: 'under', border: 'ruins', icon: 'under', tip: 'Uciekajcie z czerwonych kół: tam spadną kamienie z sufitu!',
  crystals: [[86, 66], [300, 60], [655, 60], [874, 66], [18, 250], [942, 270], [18, 440], [942, 455], [270, 530], [690, 530]] };
// Lochy pod Ruinami Bazyliszka: druga i trzecia część drogi do niego
var CELLAR_LAND = { name: 'Lochy Bazyliszka', bugs: true, dragons: true, ground: [62, 58, 52], ruins: true, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemne lochy pełne pająków. Światło dają tylko wasze pochodnie.' };
// Czarne Moczary ze schodami, które schodzą do lochów Bazyliszka
var STAIRS_LAND = { name: 'Czarne Moczary', stairs: true, bugs: true, dragons: true, ground: [44, 92, 88], marsh: true, deco: 'marsh', border: 'marsh', icon: 'marsh', tip: 'Gdzieś tu są schody do lochów.' };
// Polana tuż przed Pajęczą Siecią: szczury i pająki, a między krzakami porozwieszane sieci
var WEBWOOD_LAND = { name: 'Jagódkowy Las', ratband: true, webs: true, ground: [84, 128, 80], trees: 5, pines: 3, bushes: 4, sticky: 6, cocoons: 3, berries: true, deco: 'berrywood', icon: 'berrywood', tip: 'Pająki rozwiesiły tu sieci. Kto w nie wejdzie, ten się przyklei!' };
// Pajęcza Sieć: ogromna pajęczyna między drzewami Jagódkowego Lasu, na niej mieszka Pampa
var WEB_LAND = { name: 'Pajęcza Sieć', bugs: true, dragons: true, ground: [30, 46, 48], sticky: 8, cocoons: 4, deco: 'web', icon: 'web', tip: 'Białe plamy na sieci kleją! Przeskakujcie je unikiem, a przyklejeni wciskajcie przyciski.' };
// Jezioro Szczupaka: bohaterowie w łódkach, ryby w wodzie
var PIKE_LAND = { name: 'Jezioro Szczupaka', boats: true, fish: true, ground: [58, 134, 158], rocks: 4, willows: 3, reeds: 6, deco: 'lake', border: 'lake', icon: 'water', tip: 'Płyniecie w łódkach: rozpędzają się i hamują powoli. Unik to mocne pociągnięcie wiosłem!' };
var TUNNEL_LAND = { name: 'Tunele Uldahar', kobolds: true, ground: [80, 74, 94], under: true, dark: true, rocks: 7, chests: 1, deco: 'under', border: 'ruins', icon: 'under', tip: 'Droga w dół, do Magicznego Golema.', crystals: UNDER_LAND.crystals };
// Mubia, za rzeką Mil: piaski, piramidy i grobowce. tomb: mumie, szakale, skarabeusze, hipopotamy i irbisy
var MUBIA_LAND = { name: 'Mubia', tomb: true, desert: true, ground: [226, 196, 128], cacti: 2, stonewalls: 3, rocks: 2, obelisks: 3, deco: 'sand', border: 'desert', icon: 'desert', tip: 'Skarabeusze biegają stadami, a irbisy dmuchają wiatrem. Najpierw złapcie irbisa!' };
var PYRAMID_GATE_LAND = { name: 'Przed Piramidą', tomb: true, desert: true, ground: [222, 190, 120], tombGate: 'pyramid', obelisks: 2, stonewalls: 3, deco: 'sand', border: 'desert', icon: 'desert', tip: 'Wejście do piramidy jest po prawej. Pilnują go hipopotamy!' };
var PYRAMID_LAND = { name: 'Wnętrze Piramidy', tomb: true, crypt: true, ground: [112, 90, 58], ruins: true, sarcos: 4, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemno! Mumie są powolne, ale jest ich dużo. Światło dają tylko wasze pochodnie.' };
var PHARAOH_LAND = { name: 'Piramida', tomb: true, ground: [126, 100, 62], ruins: true, sarcos: 3, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Faraon budzi mumie i wzywa słońce. Uciekajcie ze świecących kół!' };
// Orla Perć: podniebna droga nad granią. flight: ile szczytów, drzew i chmur jedzie po planszy, hi: najwyższy szczyt
var FLY_VALE_LAND = { name: 'Nad Reglami', ground: [150, 204, 238], flight: { peaks: 2, firs: 7, clouds: 3, hi: 170 }, icon: 'peaks', tip: 'Latawce opadają. KÓŁKO wznosi! Omijajcie szczyty i drzewa.' };
var FLY_RIDGE_LAND = { name: 'Kamienne Turnie', ground: [168, 200, 228], flight: { peaks: 5, firs: 3, clouds: 3, hi: 235 }, icon: 'peaks', tip: 'Coraz wyższe szczyty. Gałka w dół: szybkie nurkowanie.' };
var FLY_CLOUD_LAND = { name: 'Morze Chmur', ground: [204, 196, 226], flight: { peaks: 3, firs: 2, clouds: 7, hi: 210 }, icon: 'peaks', tip: 'Chmury spowalniają i was, i ptaki!' };
var ORLA_LAND = { name: 'Orla Perć', ground: [244, 190, 150], flight: { peaks: 2, firs: 4, clouds: 4, hi: 160 }, icon: 'peaks', tip: 'Walka w powietrzu! Kółko wznosi latawiec. Uciekajcie z pasa, którym szarżuje smok.' };
// Kamienna Świątynia na szczycie góry
var TEMPLE_PATH_LAND = { name: 'Kamienne Schody', temple: true, ground: [138, 142, 146], rocks: 7, pines: 4, rubble: 4, statues: 1, deco: 'stone', border: 'rocks', icon: 'rocks', tip: 'Kamienne golemy są powolne, ale biją mocno. Młoty i maczugi je kruszą!' };
var TEMPLE_GATE_LAND = { name: 'Dziedziniec Gargulców', temple: true, ground: [146, 142, 136], stonewalls: 2, statues: 6, rubble: 2, deco: 'temple', border: 'rocks', icon: 'rocks', tip: 'Który posąg jest prawdziwy? Gargulce budzą się, gdy ktoś podejdzie.' };
var TEMPLE_HALL_LAND = { name: 'Sala Posągów', temple: true, ground: [122, 122, 132], halls: true, statues: 3, chests: 2, deco: 'temple', border: 'ruins', icon: 'ruins', tip: 'Kolumny zatrzymują pociski. Uważajcie, co siedzi między posągami!' };
var TEMPLE_LAND = { name: 'Kamienna Świątynia', temple: true, ground: [130, 124, 138], halls: true, chests: 1, deco: 'temple', border: 'ruins', icon: 'ruins', tip: 'Skorpena tnie czterema mieczami i wiruje. Gdy się zmęczy, atakujcie!' };
var STONES_LAND = { name: 'Kamienna Pustynia', tomb: true, desert: true, ground: [196, 172, 128], rocks: 9, rubble: 5, stonewalls: 2, deco: 'sand', border: 'desert', icon: 'rocks', tip: 'Kamienie zatrzymują strzały szakali. Chowajcie się za nimi!' };
var GORGE_LAND = { name: 'Kamienny Wąwóz', tomb: true, canyon: true, ground: [186, 150, 104], stonewalls: 5, rubble: 4, deco: 'canyon', border: 'canyon', icon: 'canyon', tip: 'Wąsko! Łatwo tu o tłok, więc uważajcie na wielkie miecze hipopotamów.' };
var MASTABA_GATE_LAND = { name: 'Przed Mastabą', tomb: true, desert: true, ground: [204, 176, 122], tombGate: 'mastaba', obelisks: 2, rocks: 3, stonewalls: 2, deco: 'sand', border: 'desert', icon: 'desert', tip: 'Niski grobowiec po prawej to Mastaba. W środku coś się świeci…' };
var GOLDEN_LAND = { name: 'Mastaba', tomb: true, ground: [120, 94, 54], ruins: true, sarcos: 2, chests: 2, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Złoty Golem toczy się jak kula i odbija od ścian. Bijcie go, gdy jest oszołomiony!' };
var DEEP_LAND = { name: 'Głębina', ground: [150, 108, 68], ship: true, deep: true, border: 'ocean', icon: 'deep', tip: 'Odcinajcie macki, a wynurzy się głowa!' };
// Przygody (quest): zamiast fal wrogów własne zasady, patrz QUESTS
var TRAIN_LAND = { name: 'Nocny Pociąg', ground: [52, 44, 58], quest: 'train', icon: 'train', tip: 'Kręty tor do Kretowiska! Dorzucajcie węgla i schylajcie się pod skałami.' };
var MRUCZKI_LAND = { name: 'Mruczki', ground: [186, 160, 82], hamlet: true, settle: 'cats', icon: 'hamlet', tip: 'Wioska kotów na skrzyżowaniu dróg przez Sawanny Burz.' };
var MOLEHILL_LAND = { name: 'Krecie Wzgórza', kobolds: true, ground: [138, 140, 84], molehills: 10, rocks: 3, trees: 2, bushes: 2, icon: 'hill', tip: 'Kopce, kopce, wszędzie kopce! Koboldy pilnują drogi do kopalni.' };
var GRABNO_LAND = { name: 'Grabno', ground: [112, 154, 82], hamlet: true, settle: 'gophers', icon: 'hamlet', tip: 'Leśna wioska goferów, czyli świstaków. Mają tu miód z pasiek i drewno z lasu.' };
var BORSUKOWO_LAND = { name: 'Borsukowo-Zdrój', ground: [128, 146, 104], hamlet: true, settle: 'badgers', icon: 'hamlet', tip: 'Uzdrowisko borsuków. Ciepłe źródła, czyste ręczniki i święty spokój.' };
var MAJORKA_LAND = { name: 'Majorka', ground: [222, 204, 142], coast: true, gulls: true, palms: 7, rocks: 3, bushes: 2, deco: 'sand', border: 'coast', icon: 'wave', tip: 'Wyspa pełna palm i mewich rozbójników. Fale spowalniają i spychają!' };
var PICAFORT_LAND = { name: 'Can Picafort', ground: [200, 184, 116], hamlet: true, settle: 'koalas', icon: 'hamlet', tip: 'Piracka wioska koali na Majorce. Stąd pływa się do wszystkich innych portów.' };
var SELINUNTE_LAND = { name: 'Selinunte', ground: [204, 176, 108], hamlet: true, settle: 'lizards', icon: 'hamlet', tip: 'Portowa wioska jaszczurek wśród starych kolumn. Statki płyną stąd do Białej Przystani.' };
var JELENIOWO_LAND = { name: 'Jeleniowo', ground: [150, 156, 140], town: true, home: true, map: JELENIOWO, icon: 'town', tip: 'Stolica jest bezpieczna. W Warsztacie Bobra Benjamina czekają nagrody od sołtysów.' };
var GULLROCK_LAND = { name: 'Mewie Skały', ground: [150, 156, 146], coast: true, gulls: true, rocks: 7, bushes: 2, deco: 'stone', border: 'coast', icon: 'rocks', tip: 'Mewi rozbójnicy na skalistym brzegu. Fale spowalniają i spychają!' };
var BIALA_LAND = { name: 'Biała Przystań', ground: [150, 164, 132], town: true, home: true, map: BIALA, icon: 'biala', tip: 'Miasteczko mew. Dwie szable, szpada, szabla i trójząb, magia powietrza, strój muszkietera i płaszcz kapitana.' };
var SUN_LAND = { name: 'Słoneczne Wybrzeże', pigs: true, coast: true, ground: [226, 206, 146], palms: 4, rocks: 2, bushes: 2, deco: 'sand', border: 'coast', icon: 'wave', tip: 'Plaża zamiast wakacji: świnie i knury! Fale spowalniają i spychają.' };
var THRONEROOM_LAND = { name: 'Sala Tronowa', ground: [150, 96, 70], quest: 'throne', icon: 'castle', tip: 'Tu mieszka Król Raul Ojro. Opowiedzcie mu o swoich przygodach i wysłuchajcie nowych rozkazów.' };
var BALL_LAND = { name: 'Złoty Zamek', ground: [150, 96, 70], quest: 'ball', icon: 'ball', tip: 'Bal u Księżniczki Wioletki! Ktoś z gości ukradł jej koronę. Znajdźcie ślady i wskażcie złodzieja!' };
var GIANT_LAND = { name: 'Śpiący Olbrzym', ground: [104, 160, 74], quest: 'giant', icon: 'giant', tip: 'Zabierzcie trzy klucze i nie obudźcie olbrzyma!' };
var FAIR_LAND = { name: 'Turniej', ground: [112, 172, 80], quest: 'fair', icon: 'fair', tip: 'Porozmawiajcie z Marszałkiem Nosorożcem na rynku w Podgrodziu!' };
var DUEL_LAND = { name: 'Miejska Arena', ground: [214, 184, 128], quest: 'duel', icon: 'fair', tip: 'Porozmawiajcie z Lwem na rynku w Podgrodziu!' };
var JOUST_LAND = { name: 'Szranki', ground: [112, 172, 80], quest: 'joust', icon: 'fair', tip: 'Porozmawiajcie z Bykiem na rynku w Podgrodziu!' };
var KITCHEN_LAND = { name: 'Kuchnia Szopa', ground: [176, 128, 84], quest: 'kitchen', icon: 'kitchen', tip: 'Porozmawiajcie z Grubym Szopem w karczmie w Podgrodziu!' };
var EGG_LAND = { name: 'Smocze Jajo', ground: [138, 146, 128], quest: 'egg', deco: 'stone', border: 'rocks', icon: 'egg', tip: 'Zanieście jajo do gniazda. Podawajcie je sobie, bo niosący nie walczy!' };
var CASTLE_LAND = { name: 'Królewski Zamek', ground: [96, 158, 70], town: true, castle: true, icon: 'castle', tip: 'Kwadrat przy żołnierzach: idą z wami. Drugi raz: zostają na straży. Zrzucajcie drabiny!' };
// Mapa wyprawy. x, y: miejsce na mapie; par: z której krainy prowadzi droga; boss: kto czeka na końcu ścieżki.
// d (odległość od Podgrodzia; własne d w wierszu = początek liczenia od nowa) i lvl (siła wrogów) liczą się same z par. Numer krainy (wave, landNo) = miejsce w tablicy.
// key: pod tą nazwą zapisuje się ukończenie — nie zmieniać. glades: [plansza, ile] = polany do oczyszczenia, zanim dojdzie się do lokacji.
// Kraina to cały obszar: X w dowolnym miejscu zaczyna w niej walkę. in: numer krainy, w której leży to miejsce; takie miejsce to LOKACJA
// (miasto, przygoda, boss albo misja), którą zaczyna się tylko przy jej zabudowaniach. Teren dookoła lokacji należy do krainy.
// wide: kraina bez własnego skrzyżowania: walczy się w niej przy drogach między jej lokacjami, a x, y to miejsce nazwy; area: dalsze punkty, wokół których leży jej teren.
var STAGES = [null,
  // w prawo, do Zagórza: szkolenie (d: 0, zawsze najłatwiejsze), potem świnie i knury
  { key: 'laki', L: LANDS[0], x: 85, y: 60, d: 0, wide: true, area: [[95, -45], [240, 60], [245, -60]] },
  { key: 'wawoz', L: CANYON_LAND, glades: [EGALIA_LAND, 2], x: 325, y: -12, par: 73, in: 64 },
  { key: 'droga', L: ROAD_LAND, x: 610, y: 120, d: 2, wide: true, area: [[480, 150], [760, 170], [600, -140], [760, -140], [560, 270], [720, 290]] },
  { key: 'bitwa', L: BATTLE_LAND, x: 645, y: -12, par: 38, in: 3 },
  { key: 'drzewo', L: VILLAGE_LAND, x: 805, y: 18, par: 4, in: 3 },
  { key: 'ruinyzamku', L: RUINCASTLE_LAND, glades: [SUN_LAND, 3], x: 945, y: 6, par: 5, in: 67, boss: 'warthog' },
  // w dół: hieny
  { key: 'las', L: LANDS[2], x: -26, y: 188, par: 58, d: 1, area: [[20, 165], [85, 172], [170, 196], [255, 188], [-100, 178], [-40, 190]] },
  { key: 'dolina', L: LANDS[6], x: -345, y: 420, d: 2, wide: true, area: [[-250, 250], [-240, 330]] },
  { key: 'czerwonyzamek', was: 'oboz', L: THRONE_LAND, glades: [[REDWALL_LAND, REDYARD_LAND, REDKEEP_LAND], 3], x: 74, y: 194, par: 7, d: 3, in: 7, boss: 'boss' }, // was: dawny klucz (Obóz Hien) też otwiera miasteczka
  // z Sawann Burz na prawo i w dół: pustynia
  { key: 'piaski', L: DESERT_LAND, x: 92, y: 508, par: 27, area: [[180, 640], [300, 640]] },
  { key: 'oaza', L: OASIS_LAND, glades: [DESERT_LAND, 2], x: 266, y: 446, par: 10, in: 10, boss: 'djinn' },
  { key: 'jaskinia', L: CAVE_LAND, glades: [DESERT_LAND, 3], x: 322, y: 622, par: 10, d: 5, in: 10, boss: 'serpent' },
  // w górę: owady
  { key: 'bagna', L: LANDS[8], x: 95, y: -320, par: 47, d: 1 },
  { key: 'moczary', L: LANDS[9], x: 270, y: -335, d: 2, wide: true, area: [[210, -270], [215, -430]] },
  { key: 'bazyliszek', L: RUINS_LAND, glades: [[STAIRS_LAND, CELLAR_LAND, CELLAR_LAND], 3], x: 312, y: -300, par: 48, d: 3, in: 14, boss: 'basilisk' },
  // w lewo: rzeka, a za nią mewy
  { key: 'rzeczka', L: LANDS[1], x: -285, y: -40, par: 57, d: 1, area: [[-335, 45]] },
  { key: 'skaly', L: LANDS[4], x: -482, y: 90, d: 2, wide: true, area: [[-470, 170]] },
  { key: 'statek', L: LANDS[5], x: -978, y: -62, par: 56, d: 3, in: 33 },
  { key: 'wybrzeze', L: LANDS[7], glades: [LANDS[4], 3], x: -782, y: -98, par: 40, d: 4, in: 55, boss: 'archgull' },
  { key: 'zamek', L: CASTLE_LAND, x: -158, y: -8, par: 21, in: 16, boss: 'castle' },
  { key: 'jeleniowo', L: TOWN_LAND, x: -78, y: -4, par: 29, in: 1 },
  // z Jeleniowa na północ, za góry: zima
  { key: 'jagodkowo', L: JAGODKOWO_LAND, x: -430, y: -262, par: 59, d: 2, in: 51 },
  { key: 'szczyty', L: PEAKS_LAND, x: -110, y: -562, par: 51, d: 3, area: [[-430, -480], [-330, -480], [-230, -480], [-130, -480], [-40, -480], [-390, -580], [-250, -580]] },
  { key: 'zimowylas', L: WINTER_LAND, x: 0, y: 0, d: 4, off: true },
  { key: 'jezioro', L: LAKE_LAND, glades: [NORTH_LAND, 2], x: -75, y: -810, par: 39, in: 66 },
  { key: 'kolce', L: SPIKES_LAND, glades: [NORTH_LAND, 3], x: -150, y: -935, par: 25, in: 66, boss: 'icedragon' },
  // z Hienowego Lasu w dół: sawanna, a z niej na lewo w dół Pościg
  { key: 'sawanny', L: SAVANNA_LAND, x: 24, y: 404, par: 68, d: 2, area: [[80, 262], [-90, 330], [-160, 440], [60, 300], [80, 372], [-60, 440]] },
  { key: 'poscig', L: CHASE_LAND, glades: [SAVANNA_LAND, 3], x: -152, y: 404, par: 27, in: 27, boss: 'wyvern' },
  { key: 'podgrodzie', L: HOME_LAND, x: 0, y: 0, in: 1 },
  { key: 'wioska', L: RABBIT_LAND, x: 172, y: -118, par: 73, in: 1, first: true },
  // od Rzeczki w lewo i do góry: kopalnie, port i morze
  { key: 'kopalnie', L: MINE_LAND, x: -440, y: -45, par: 16, d: 2, in: 74 },
  { key: 'port', L: PORT_LAND, x: 0, y: 0, d: 3, in: 53, at: 54 }, // at: nie ma go osobno na mapie, zaczyna się w tym miejscu
  { key: 'morze', L: VOYAGE_LAND, x: -900, y: -255, par: 54, d: 4 },
  { key: 'glebina', L: DEEP_LAND, x: -1035, y: -315, par: 33, in: 33, boss: 'kraken' },
  { key: 'uldahar', L: ULDAHAR_LAND, x: 110, y: -655, par: 50, d: 3, in: 50, next: 36 }, // next: po ukończeniu idzie się prosto dalej, bez wracania na mapę
  { key: 'podziemia', L: UNDER_LAND, glades: [TUNNEL_LAND, 3], x: 0, y: 0, d: 4, in: 50, at: 35, boss: 'titan' },
  // miasteczka ze sklepami; need: co trzeba ukończyć, żeby brama się otworzyła
  { key: 'castelvetrano', L: SANDS_LAND, x: 136, y: 638, par: 10, d: 5, in: 10, need: ['piaski', 'oaza', 'jaskinia'] },
  { key: 'lisiahuta', L: FOXTOWN_LAND, x: 485, y: 18, par: 2, in: 3, need: ['wawoz', 'droga', 'drzewo', 'ruinyzamku'] },
  { key: 'barbarzyncy', L: BARBAR_LAND, x: -165, y: -685, par: 23, in: 66, need: ['szczyty', 'polnoc', 'jezioro', 'kolce'] },
  { key: 'kretowisko', L: MOLETOWN_LAND, x: -615, y: -82, par: 31, also: 54, in: 55, need: ['skaly', 'statek', 'wybrzeze', 'dolina', 'czerwonyzamek'] },
  // przygody
  { key: 'pociag', L: TRAIN_LAND, x: -462, y: -156, par: 31, d: 3, in: 74 },
  { key: 'bal', L: BALL_LAND, x: -280, y: 240, par: 60, d: 3, in: 8 },
  { key: 'olbrzym', L: GIANT_LAND, x: 0, y: 0, d: 3, off: true }, // off: na razie nie ma jej na mapie (kod i testy zostają)
  { key: 'chomiczowka', L: HAMSTER_LAND, x: 165, y: 112, par: 73, in: 1, first: true },
  { key: 'kuchnia', L: KITCHEN_LAND, x: 0, y: 0, d: 4, talk: true }, // talk: nie ma jej na mapie, zaczyna się rozmową z Grubym Szopem w Podgrodziu
  { key: 'jajo', L: EGG_LAND, x: 0, y: 0, d: 6, off: true },
  { key: 'kumaki', L: KUMAKI_LAND, x: 30, y: -238, par: 52, also: 30, in: 13, need: ['bagna', 'moczary', 'wioska'] },
  { key: 'roj', L: ROJ_LAND, glades: [LANDS[9], 2], x: 208, y: -350, par: 13, d: 3, in: 14, boss: 'waspqueen' },
  { key: 'grzybowylas', L: WITCH_LAND, glades: [[LANDS[8], SHROOM_LAND], 2], x: -20, y: -335, par: 13, d: 3, in: 13, boss: 'witch' },
  { key: 'brzozowylas', L: BIRCH_LAND, x: 100, y: -512, par: 13, d: 3, area: [[110, -655], [278, -655], [215, -590]] },
  { key: 'jagodkowylas', L: BERRYWOOD_LAND, x: -135, y: -345, par: 59, d: 3, area: [[-430, -380], [-330, -380], [-230, -380], [-240, -270], [-330, -270]] },
  { key: 'jeleniowylas', L: DEERWOOD_LAND, x: -50, y: -118, par: 29, d: 1 }, // na północ od Podgrodzia i Jeleniowa
  { key: 'ksiazece', L: DUKE_LAND, x: -555, y: -262, par: 22, d: 2, area: [[-680, -238], [-545, -380], [-650, -380], [-760, -380]] },
  { key: 'cezarea', L: CEZAREA_LAND, x: -790, y: -225, par: 53, also: 56, in: 53, need: ['ksiazece', 'port'] },
  { key: 'kretonia', L: KRET_LAND, x: -700, y: -128, d: 2, wide: true },
  { key: 'golcowka', L: GOLC_LAND, x: -808, y: 92, par: 75, d: 4, in: 55, need: ['kretonia', 'wybrzeze'] },
  // małe wioski: spokojne, dopóki nie trwa w nich najazd (raids)
  { key: 'swiniary', L: SWINIARY_LAND, x: -200, y: 92, par: 58, in: 16 },
  { key: 'szpakowo', L: SZPAKOWO_LAND, x: -82, y: 106, par: 29, in: 1 },
  { key: 'lesnowo', L: LESNOWO_LAND, x: -150, y: -236, par: 52, also: 47, d: 3, in: 51 },
  { key: 'zlotkowo', L: ZLOTKOWO_LAND, x: -188, y: 236, par: 57, also: 68, in: 8 },
  // na prawo od Sawann Burz: szkielety i zombie
  { key: 'kurhany', L: KURHAN_LAND, x: 245, y: 318, par: 68, area: [[600, 520], [740, 560]] },
  { key: 'cmentarzysko', L: CEMETERY_LAND, glades: [[KURHAN_LAND, KURHAN_LAND, CEMETERY_LAND], 3], x: 352, y: 262, par: 61, in: 61, boss: 'lich' },
  { key: 'krypta', L: CRYPT_LAND, glades: [KURHAN_LAND, 3], x: 458, y: 372, par: 61, in: 61, boss: 'bonedragon' },
  // Księstwo Orła: długie pasmo gór na północ od Orlej Przełęczy
  { key: 'egalia', L: EGALIA_LAND, x: 455, y: -238, d: 2, wide: true, area: [[425, -480], [440, -620], [450, -780], [640, -330], [720, -480], [720, -700], [730, -920]] },
  { key: 'orlegniazdo', L: EYRIETOWN_LAND, x: 415, y: -122, par: 2, d: 3, in: 64, need: ['egalia'] },
  { key: 'polnoc', L: NORTH_LAND, x: -20, y: -900, d: 4, wide: true, area: [[-545, -480], [-650, -480], [-760, -480], [-560, -620], [-700, -640], [-400, -690], [-290, -700]] }, // Zamarznięte Jezioro, Lodowe Kolce i Wioska Barbarzyńców to jej lokacje
  { key: 'slonce', L: SUN_LAND, x: 1000, y: 190, d: 4, wide: true, area: [[1010, -150], [1010, -400], [1010, -650], [1010, -900], [1000, 400], [1000, 600]] }, // cała prawa krawędź mapy, nad morzem
  { key: 'mruczki', L: MRUCZKI_LAND, x: 0, y: 304, par: 7, d: 2, in: 27 },
  { key: 'borsukowo', L: BORSUKOWO_LAND, x: -415, y: 90, par: 75, d: 3, in: 17 },
  // za górami na zachód od Złotej Doliny: kraina mew i ich miasteczko nad morzem
  { key: 'mewieskaly', L: GULLROCK_LAND, x: -575, y: 345, par: 42, d: 4, area: [[-690, 310]] },
  { key: 'biala', L: BIALA_LAND, x: -838, y: 400, par: 70, also: [56, 78], in: 70, need: ['czerwonyzamek', 'mewieskaly'] },
  { key: 'turniej', L: FAIR_LAND, x: 0, y: 0, d: 1, talk: true }, // zaczyna się rozmową z Marszałkiem Nosorożcem na rynku w Podgrodziu
  { key: 'mysiary', L: MICE_LAND, x: 165, y: 18, par: 29, d: 0, in: 1 }, // na skrzyżowaniu dróg w Królewskich Łąkach
  { key: 'wzgorza', L: MOLEHILL_LAND, x: -445, y: -100, d: 2, wide: true }, // Kopalnie Złotoryi i Nocny Pociąg to jej lokacje
  { key: 'grabno', L: GRABNO_LAND, x: -600, y: 88, par: 40, d: 3, in: 55 }, // w połowie drogi z Golcówki do Borsukowa-Zdroju
  { key: 'szczupak', L: PIKE_LAND, x: -58, y: -194, par: 52, d: 2, in: 52 }, // jezioro między Jeleniowym Lasem, Leśnowem i Kumakami
  { key: 'pajeczyna', L: WEB_LAND, glades: [[BERRYWOOD_LAND, WEBWOOD_LAND], 2], x: -208, y: -318, par: 51, d: 3, in: 51, boss: 'pampa' }, // po drodze szczurzy bandyci, a na samej sieci tylko owady i pająki
  // na południu: port Selinunte, Morze Gwiazd i wyspa Majorka
  { key: 'selinunte', L: SELINUNTE_LAND, x: 165, y: 755, par: 37, d: 3, in: 10 },
  { key: 'majorka', L: MAJORKA_LAND, x: -1062, y: 312, par: 80, d: 4 },
  { key: 'canpicafort', L: PICAFORT_LAND, x: -955, y: 282, par: 56, also: [54, 71, 78], d: 4, in: 79 }, // szlaki do wszystkich portów
  { key: 'morzegwiazd', L: STARSEA_LAND, x: -380, y: 790, d: 4, wide: true },
  { key: 'jelenmiasto', L: JELENIOWO_LAND, x: 0, y: 0, d: 1, in: 1, at: 21 }, // Jeleniowo w dzień, wchodzi się tam z mapy w miejscu 21
  { key: 'arena', L: DUEL_LAND, x: 0, y: 0, d: 1, talk: true }, // zaczyna się rozmową z Lwem na rynku w Podgrodziu
  { key: 'szranki', L: JOUST_LAND, x: 0, y: 0, d: 1, talk: true }, // zaczyna się rozmową z Bykiem
  // za rzeką Mil: piaski Mubii i dwa starożytne grobowce
  { key: 'mubia', L: MUBIA_LAND, x: -82, y: 612, par: 37, d: 4, area: [[-20, 560], [-200, 590], [-130, 530], [-140, 690], [-30, 690], [-260, 570]] },
  { key: 'piramida', L: PHARAOH_LAND, glades: [[MUBIA_LAND, PYRAMID_GATE_LAND, PYRAMID_LAND], 3], x: -128, y: 692, par: 85, d: 5, in: 85, boss: 'pharaoh' },
  { key: 'mastaba', L: GOLDEN_LAND, glades: [[STONES_LAND, GORGE_LAND, MASTABA_GATE_LAND], 3], x: -138, y: 530, par: 85, d: 5, in: 85, boss: 'goldgolem' },
  { key: 'oblezenie', L: EYRIE_LAND, x: 0, y: 0, d: 3, in: 64, at: 65 }, // najazd na Skalne Gniazdo: walka przed murami miasta
  // na północ od Skalnego Gniazda: podniebny szlak i świątynia na szczycie
  { key: 'orlaperc', L: ORLA_LAND, glades: [[FLY_VALE_LAND, FLY_RIDGE_LAND, FLY_CLOUD_LAND], 3], x: 400, y: -345, par: 65, d: 4, in: 64, boss: 'greendragon' },
  { key: 'swiatynia', L: TEMPLE_LAND, glades: [[TEMPLE_PATH_LAND, TEMPLE_GATE_LAND, TEMPLE_HALL_LAND], 3], x: 428, y: -505, par: 89, d: 5, in: 64, boss: 'skorpena' },
  { key: 'tron', L: THRONEROOM_LAND, x: 0, y: 0, d: 0, in: 16, at: 20 }
];
(function () {
  function far(s) { return s.d !== undefined ? s.d : s.par ? far(STAGES[s.par]) + 1 : 0; }
  for (var i = 1; i < STAGES.length; i++) { var s = STAGES[i]; s.d = far(s); s.lvl = 1 + s.d * 3; }
})();
var TRON_NO = 91; // Sala Tronowa w Królewskim Zamku (opowieść)
var HOME_NO = 29; // numer Podgrodzia w STAGES
var KITCHEN_NO = 45; // numer Kuchni Szopa: zaczyna się rozmową w karczmie
var TOWN_NO = 21, DAY_NO = 82; // Jeleniowo: nocny napad i spokojne miasto z warsztatem
var EYRIE_NO = 65, SIEGE_NO = 88; // Skalne Gniazdo: miasto Księstwa Orła, a czasem oblężenie (najazd)
var CEZAREA_NO = 54, PORT_NO = 32; // Cezarea leży nad samym morzem, a jej port to walka, od której zaczyna się wejście do miasta
var FAIR_NO = 72; // numer Turnieju: zaczyna się rozmową z Marszałkiem
var DUEL_NO = 83, JOUST_NO = 84; // Miejska Arena (Lew) i Szranki (Byk)

// Małe wioski: duże plansze, które układają się same (zawsze tak samo dla danej wioski). Drogi wychodzą w te same strony, co na mapie wyprawy.
// crops: co rośnie na polach na obrzeżach ('orchard': rzędy drzew), chapel: czyja kapliczka, mill: młyn, saw: tartak, trees: rodzaj drzew, woods: ile ich prób (zwykle 16)
var VILLAGE_DEF = {
  hamsters: { crops: ['grain'], chapel: 'lamb', mill: true, trees: 'tree' },
  rabbits: { crops: ['carrot', 'parsley'], trees: 'tree' },
  mice: { crops: ['flax', 'sunflower'], trees: 'tree' },
  pigs: { crops: ['potato', 'beet'], chapel: 'lamb', trees: 'tree' },
  starlings: { crops: ['orchard', 'shrub'], chapel: 'phoenix', trees: 'tree' },
  goodrats: { crops: ['timber', 'planks'], saw: true, trees: 'pine', woods: 34 },
  hyenas: { crops: ['orchard', 'pumpkin'], trees: 'tree' },
  cats: { crops: ['melon', 'catnip'], trees: 'tree' },
  badgers: { crops: ['lavender', 'cabbage'], trees: 'pine' },
  sheep: { crops: ['blueberry', 'cabbage'], trees: 'tree' },
  gophers: { crops: ['hive', 'timber'], saw: true, trees: 'pine', woods: 34 },
  lizards: { crops: ['orchard', 'melon'], trees: 'tree', port: 'south' },
  koalas: { crops: ['orchard', 'shrub'], trees: 'tree', port: 'east' } // port: z której strony jest morze
};
// Nocny najazd: ta sama wioska, ale ciemna i z bandami na ulicach zamiast mieszkańców
var NIGHT_LANDS = {};
STAGES.forEach(function (s) { if (!s || !s.L.settle) return; var L = NIGHT_LANDS[s.L.settle] = {}; for (var k in s.L) L[k] = s.L[k]; L.town = L.dark = L.night = true; });
// Pożar we wiosce (raids: kind 'fire'): ta sama wioska, tylko pięć domów płonie, a na środku placu zamiast studni stoi balia z wodą (buildFire)
var FIRE_LANDS = {};
STAGES.forEach(function (s) { if (!s || !s.L.settle) return; var L = FIRE_LANDS[s.L.settle] = {}; for (var k in s.L) L[k] = s.L[k]; L.village = L.bucket = true; L.tip = 'Pożar! Nabierzcie wody z balii i gaście płomienie. Uratujcie mieszkańców!'; });
var PIER_HW = 36; // połowa szerokości pomostu w porcie
var VILLAGES = {}, VIL_OBS = {}, VIL_HOUSES = 9, VIL_FIELDS = 6; // VIL_OBS: same przeszkody, stałe w paczce dla gości
function layVillage(n, seed) {
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var S = STAGES[n], D = VILLAGE_DEF[S.L.settle], east = D.port === 'east', M = { n: n, w: east ? 1950 : 1720, h: D.port === 'south' ? 1370 : 1140, cx: 860, cy: 590, plaza: { rx: 130, ry: 82 }, exits: [], roads: [], houses: [], fields: [], obs: [] };
  var X0 = 34, X1 = 1686, Y0 = 80, Y1 = 1118, taken = [], line = [], i, k, q, best;
  stageLinks(n).forEach(function (m, j) {
    if (D.port && seaLink(n, m)) return;
    var p = roadPoint(n, m, TOWN_R + 8), a = Math.atan2(p.y - S.y, p.x - S.x), c = Math.cos(a), s = Math.sin(a), pts = [];
    var d = Math.min(Math.abs(c) < 0.01 ? 1e9 : (c > 0 ? X1 - M.cx : M.cx - X0) / Math.abs(c), Math.abs(s) < 0.01 ? 1e9 : (s > 0 ? Y1 - M.cy : M.cy - Y0) / Math.abs(s));
    for (var t = 0; t <= 24; t++) { var o = Math.sin(t / 24 * Math.PI * 2) * d * 0.045 * (j % 2 ? 1 : -1); pts.push([M.cx + c * d * t / 24 - s * o, M.cy + s * d * t / 24 + c * o]); }
    for (t = 0; t <= 24; t++) line.push(pts[t][0], pts[t][1]);
    M.exits.push({ n: m, x: M.cx + c * d, y: M.cy + s * d, a: a }); M.roads.push(pts);
  });
  if (D.port) { // na miejscu drogi do szlaku morskiego jest morze: do każdego szlaku osobny pomost, a przy nim statek
    var toSea = stageLinks(n).filter(function (m) { return seaLink(n, m); }), S0 = M.shore = { side: D.port, at: (east ? 1720 : 1140) + 8 }, cut = 0, all = east ? M.h : M.w;
    function sea(a, b) { if (b - a > 1) M.obs.push(east ? { kind: 'harbor', x: (S0.at + 14 + M.w) / 2, y: (a + b) / 2, w: M.w - S0.at - 14, h: b - a } : { kind: 'harbor', x: (a + b) / 2, y: (S0.at + 14 + M.h) / 2, w: b - a, h: M.h - S0.at - 14 }); }
    M.piers = [];
    toSea.forEach(function (m, j) {
      var at = (east ? M.cy : M.cx) + (j - (toSea.length - 1) / 2) * (east ? 236 : 440), ex = east ? S0.at : at, ey = east ? at : S0.at, end = (east ? M.w : M.h) - 74, pts = [], t, o;
      for (t = 0; t <= 24; t++) { o = Math.sin(t / 24 * Math.PI) * 16 * (j % 2 ? 1 : -1); pts.push([M.cx + (ex - M.cx) * t / 24 + (east ? 0 : o), M.cy + (ey - M.cy) * t / 24 + (east ? o : 0)]); line.push(pts[t][0], pts[t][1]); }
      sea(cut, at - PIER_HW); cut = at + PIER_HW;
      M.exits.push({ n: m, x: east ? end : at, y: east ? at : end, a: east ? 0 : Math.PI / 2, sea: true, sx: ex, sy: ey }); M.roads.push(pts); M.piers.push([ex, ey, m]);
    });
    sea(cut, all);
  }
  function gap(x0, y0, x1, y1) { // jak daleko od prostokąta jest najbliższa droga albo plac
    var dx = Math.max(x0 - M.cx, 0, M.cx - x1), dy = Math.max(y0 - M.cy, 0, M.cy - y1), g = Math.sqrt(dx * dx + dy * dy * 2.4) - M.plaza.rx;
    for (var z = 0, m2 = 1e12, x, y, ex, ey; z < line.length; z += 2) { x = line[z]; y = line[z + 1]; ex = x < x0 ? x0 - x : x > x1 ? x - x1 : 0; ey = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; if (ex * ex + ey * ey < m2) m2 = ex * ex + ey * ey; }
    return Math.min(g, Math.sqrt(m2) - 20);
  }
  function free(b) { return b[0] > X0 + 8 && b[1] > Y0 + 4 && b[2] < X1 - 8 && b[3] < Y1 - 8 && !taken.some(function (t) { return b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]; }); }
  function put(w, h, up, g0, g1, tries, spread, score) { // najlepsze z wylosowanych miejsc; up: o ile rysunek wystaje nad przeszkodę
    best = null;
    for (var t = 0; t < tries; t++) {
      var x = Math.round(M.cx + (sr() * 2 - 1) * spread[0]), y = Math.round(M.cy + (sr() * 2 - 1) * spread[1]), b = [x - w / 2 - 20, y - h / 2 - up - 12, x + w / 2 + 20, y + h / 2 + 24];
      if (!free(b)) continue;
      var v = score(x, y); if (best && v >= best.v) continue; // tylko lepsze niż dotąd
      var g = gap(x - w / 2, y - h / 2, x + w / 2, y + h / 2); if (g < g0 || g > g1 || gap(x - w / 2, y - h / 2 - up, x + w / 2, y + h / 2) < Math.min(g0, 6)) continue;
      best = { x: x, y: y, v: v, b: b };
    }
    if (best) taken.push(best.b);
    return best;
  }
  function near(x, y) { return dist2(x, y * 1.3, M.cx, M.cy * 1.3); }
  function far(x, y) { return -Math.max(Math.abs(x - M.cx) / 1720, Math.abs(y - M.cy) / 1140) + sr() * 0.12; }
  M.obs.push({ kind: 'well', x: M.cx, y: M.cy, r: 24 }); M.chief = { x: M.cx - 66, y: M.cy + 34 }; // sołtys przy studni
  for (i = 0, best = null; i < 16; i++) { // stragan na brzegu placu, jak najdalej od dróg
    var sa = i / 16 * Math.PI * 2, qx = Math.round(M.cx + Math.cos(sa) * 128), qy = Math.round(M.cy + Math.sin(sa) * 84), qd = 1e12;
    if (dist2(qx, qy, M.chief.x, M.chief.y + 20) < 95 * 95) continue; // nie zasłania sołtysa
    for (k = 0; k < line.length; k += 2) if (dist2(line[k], line[k + 1], M.cx, M.cy) > 70 * 70) qd = Math.min(qd, dist2(line[k], line[k + 1], qx, qy));
    if (!best || qd > best.v) best = { x: qx, y: qy, v: qd };
  }
  q = best; taken.push([q.x - 60, q.y - 84, q.x + 60, q.y + 36]); M.obs.push({ kind: 'vstand', hut: true, x: q.x, y: q.y, w: 80, h: 24, goods: D.crops[0] });
  if (D.chapel) { q = put(76, 44, 96, 14, 90, 300, [430, 300], near); if (!q) return null; M.obs.push({ kind: 'chapel', hut: true, x: q.x, y: q.y, w: 76, h: 44, faith: D.chapel }); }
  if (D.mill) { q = put(64, 40, 120, 20, 130, 300, [560, 330], function (x, y) { return -near(x, y); }); if (!q) return null; M.obs.push({ kind: 'windmill', hut: true, x: q.x, y: q.y, w: 64, h: 40 }); }
  if (D.saw) { q = put(96, 40, 50, 20, 130, 300, [560, 330], function (x, y) { return -near(x, y); }); if (!q) return null; M.obs.push({ kind: 'sawmill', hut: true, x: q.x, y: q.y, w: 96, h: 40 }); }
  for (i = 0; i < VIL_HOUSES; i++) { q = put(88, 46, 46, 16, 150, 160, [560, 330], near); if (!q) return null; M.obs.push({ kind: 'cottage', hut: true, x: q.x, y: q.y, w: 88, h: 46, v: sr() }); M.houses.push([q.x, q.y]); }
  for (i = 0; i < VIL_FIELDS - (D.port ? 1 : 0); i++) { // pola na obrzeżach, na zmianę różne uprawy
    var c = D.crops[i % D.crops.length], fw = 290 + Math.floor(sr() * 4) * 20, fh = c === 'orchard' ? 192 : 180 + Math.floor(sr() * 2) * 30;
    q = put(fw, fh, 8, 16, 900, 260, [820, 520], far); if (!q) return null;
    M.fields.push({ c: c, x0: q.x - fw / 2, y0: q.y - fh / 2, x1: q.x + fw / 2, y1: q.y + fh / 2 });
    if (c === 'timber') for (k = 0; k < 15; k++) if (k % 4 !== 2) M.obs.push({ kind: 'pine', x: q.x + (k % 5 - 2) * (fw - 60) / 4 + (sr() - 0.5) * 14, y: q.y + (Math.floor(k / 5) - 1) * 58 + 14, r: 12, v: sr() }); // las: co czwarte drzewo ścięte
    if (c === 'orchard') for (k = 0; k < 12; k++) M.obs.push({ kind: 'orchtree', x: q.x + (k % 4 - 1.5) * (fw - 66) / 3, y: q.y + (Math.floor(k / 4) - 1) * 62 + 12, r: 11, v: (k * 0.37 + i * 0.2) % 1 });
  }
  for (i = 0; i < (D.woods || 16); i++) { q = put(26, 26, 40, 14, 900, 40, [820, 510], far); if (q) M.obs.push({ kind: D.trees, x: q.x, y: q.y, r: 13, v: sr() }); }
  // bandy na czas nocnego najazdu: na drogach i przed domami, jak najdalej od siebie
  var spots = M.houses.map(function (h) { return [h[0], h[1] + 62]; }); for (k = 0; k < line.length; k += 6) spots.push([Math.round(line[k]), Math.round(line[k + 1])]);
  spots = spots.filter(function (a) { return a[0] > 130 && a[0] < M.w - 130 && a[1] > 190 && a[1] < M.h - 110 && !M.obs.some(function (o) { return Math.abs(a[0] - o.x) < (o.w / 2 || o.r) + 24 && Math.abs(a[1] - o.y) < (o.h / 2 || o.r) + 24; }); });
  spots.sort(function (a, b) { return near(a[0], a[1]) - near(b[0], b[1]); }); M.gangs = [spots[0]]; // pierwsza na placu
  while (M.gangs.length < 12) {
    for (best = null, i = 0; i < spots.length; i++) { for (q = 1e12, k = 0; k < M.gangs.length; k++) q = Math.min(q, dist2(spots[i][0], spots[i][1], M.gangs[k][0], M.gangs[k][1])); if (!best || q > best.v) best = { v: q, s: spots[i] }; }
    M.gangs.push(best.s);
  }
  return M;
}
for (var vilN = 1; vilN < STAGES.length; vilN++) if (STAGES[vilN].L.hamlet) {
  var vilK = STAGES[vilN].L.settle;
  for (var vilS = 1; !VILLAGES[vilK] && vilS < 400; vilS++) VILLAGES[vilK] = layVillage(vilN, vilN * 7919 + vilS * 104729); // pierwszy układ, w którym wszystko się mieści
  VIL_OBS[vilK] = VILLAGES[vilK].obs;
}
function exitAt(p) { // droga, którą gracz właśnie wychodzi z wioski, albo null
  var E = townMap(land).exits;
  for (var i = 0; i < E.length; i++) if (dist2(p.x, p.y, E[i].x, E[i].y) < 58 * 58) return E[i];
  return null;
}
function leaveByRoad(ex) { // drużyna staje na mapie tuż za wioską, na tej samej drodze
  goToMap(wave);
  travelFrom = wave; travelSel = ex.n; travelPos = TOWN_R + 8; travelDir = ex.a;
}
function villageEntry(V) { // wyjście po tej stronie, z której drużyna przyszła
  var o = travelFrom === V.n ? travelSel : travelSel === V.n ? travelFrom : 0, best = V.exits[0], bd = 9, i, d;
  for (i = 0; i < V.exits.length; i++) {
    if (o !== V.n && V.exits[i].n === o) return V.exits[i];
    d = Math.abs(angDiff(V.exits[i].a, travelDir + Math.PI)); if (d < bd) { bd = d; best = V.exits[i]; }
  }
  return best;
}
function wideSpot(n) { // miejsce na drodze w krainie bez skrzyżowania, najbliżej jej środka: [skąd, dokąd, ile jednostek]
  var i, d, len, p, L, best = null, bd = 1e9, e;
  for (i = 1; i < STAGES.length; i++) for (L = stageLinks(i), p = 0; p < L.length; p++) {
    if (L[p] < i) continue;
    for (d = 10, len = roadLen(i, L[p]); d < len; d += 6) { var q = roadPoint(i, L[p], d); e = dist2(q.x, q.y, STAGES[n].x, STAGES[n].y); if (e < bd && regionAt(q.x, q.y) === n) { bd = e; best = [i, L[p], d]; } }
  }
  return best;
}
function offMap(n) { return !!(STAGES[n].talk || STAGES[n].off || STAGES[n].at); } // nie ma tego miejsca na mapie
function rootOf(n) { return STAGES[n].in || n; } // kraina, do której należy miejsce
function isPlace(n) { return !!STAGES[n].in; } // lokacja, a nie cała kraina
function placesIn(n) { var out = []; for (var i = 1; i < STAGES.length; i++) if (STAGES[i].in === n) out.push(i); return out; }
function alsoOf(n) { return [].concat(STAGES[n].also || []); } // dodatkowe drogi: numer krainy albo kilka
function stageLinks(n) { // sąsiednie krainy
  var out = [];
  for (var i = 1; i < STAGES.length; i++) if (STAGES[i].par === n || alsoOf(i).indexOf(n) >= 0 || STAGES[n].par === i || alsoOf(n).indexOf(i) >= 0) out.push(i);
  return out;
}
function landDef(n) { return n ? STAGES[n].L : HOME_LAND; } // 0 = Podgrodzie (lobby)
function gladeLand(n, k) { var G = STAGES[n].glades[0]; return Array.isArray(G) ? G[Math.min(k, G.length) - 1] : G; } // plansza k-tej polany: jedna dla wszystkich albo lista
function landNow(n) { return n && stagePart > 0 ? gladeLand(n, stagePart) : n && stagePart < 0 ? (stagePart === -2 ? FIRE_LANDS : NIGHT_LANDS)[STAGES[n].L.settle] : landDef(n); } // plansza obecnej części krainy
function lvl() { return STAGES[wave] ? STAGES[wave].lvl : 1; } // siła wrogów w obecnej krainie
function isBoss(n) { return !!(STAGES[n] && STAGES[n].boss); }
function bossTypeFor(n) { return STAGES[n].boss; }
function isCastle(n) { return isBoss(n) && STAGES[n].boss === 'castle'; }
var landNo = 1; // numer obecnej krainy (gość buduje u siebie tę samą: buildLand(landNo))
var obstacles = [], stream = null, land = LANDS[0], slows = [], sea = null, seaT = 0, castle = null, pools = [], islands = [];
// na mapie: droga z travelFrom do travelSel, travelPos jednostek od jej początku; travelHold: jak długo trzymają kierunek; travelWalk: właśnie idą
var travelT = 0, travelBuilt = false, travelSel = 1, travelFrom = 1, travelPos = 0, travelHold = 0, travelWalk = false, travelGo = false, travelWant = false, travelOutT = 0, travelDir = 0;
var TERRAIN_SLOW = { water: WATER_SLOW, bush: BUSH_SLOW, rubble: RUBBLE_SLOW, ladder: 0.5, poison: WATER_SLOW, swamp: 0.6, venom: 0.7, ink: 0.5, dune: DUNE_SLOW, reeds: 0.6, web: 0.55, cloud: 0.45 }; // na drabinie wspina się wolno

function streamX(y) { return stream.cx + stream.amp * Math.sin((y - ARENA.y0) * stream.freq + stream.ph); }
// Linia brzegu na Krecim Wybrzeżu: im większa fala (surge), tym wyżej sięga woda
var SEA_REACH = 135;
function shoreY(x) { return ARENA.y1 - 28 - sea.surge * SEA_REACH + Math.sin(x * 0.018 + seaT * 1.3) * 7; }
function inWater(x, y) {
  if (sea && y > shoreY(x)) return true;
  if (!stream) return false;
  if (Math.abs(y - stream.by) < stream.bh / 2) return false; // most
  return Math.abs(x - streamX(y)) < stream.w / 2;
}
// Podłoże pod stopami: '' (zwykłe), 'water', 'bush' albo 'rubble'
function terrainAt(x, y) {
  if (inWater(x, y)) return 'water';
  if (castle) for (var j = 0; j < castle.ladders.length; j++) if (castle.ladders[j].open && inBox(castle.ladders[j], x, y, 4)) return 'ladder';
  for (var i = 0; i < slows.length; i++) {
    var z = slows[i];
    if (dist2(x, y, z.x, z.y) < z.r * z.r) return z.kind;
  }
  for (i = 0; i < pools.length; i++) { // sadzawki na Żabich Bagnach
    var pl = pools[i], ex = (x - pl.x) / pl.rx, ey = (y - pl.y) / pl.ry;
    if (ex * ex + ey * ey < 1) return pl.ice ? 'ice' : pl.ink ? 'ink' : pl.life ? 'venom' : (pl.poison ? 'poison' : 'water');
  }
  if (land.marsh) { // Czarne Moczary: grzęzawisko wszędzie poza wyspami
    for (i = 0; i < islands.length; i++) if (dist2(x, y, islands[i].x, islands[i].y) < islands[i].r * islands[i].r) return '';
    return 'swamp';
  }
  return land.boats ? 'float' : '';
}
// Płomień (strefa 'fire' w slows) pod punktem albo null
function fireAt(x, y) {
  for (var i = 0; i < slows.length; i++) { var z = slows[i]; if (z.kind === 'fire' && dist2(x, y, z.x, z.y) < z.r * z.r) return z; }
  return null;
}
function terrainPuff(ter, x, y) {
  if (ter === 'fire') return;
  if (ter === 'float') { if (Math.random() < 0.5) burst(x, y, 1, '#d8f2ff', 60, 3); return; }
  if (ter === 'web') { burst(x, y, 1, '#ffffff', 50, 2.5); return; }
  if (ter === 'cloud') { burst(x, y, 1, '#ffffff', 60, 5); return; }
  if (ter === 'reeds') { burst(x, y - 8, 2, '#8a9a4c', 60, 3); return; }
  if (ter === 'dune') { burst(x, y, 2, land.ice ? '#ffffff' : '#e8c98a', 60, 3); return; }
  if (ter === 'ice') { if (Math.random() < 0.4) burst(x, y, 1, '#ffffff', 50, 2.5); return; }
  if (ter === 'water') burst(x, y, 2, '#bfe3ff', 60, 3);
  else if (ter === 'bush') burst(x, y - 8, 2, '#4f9a3c', 70, 3);
  else if (ter === 'rubble') burst(x, y, 2, '#9a958a', 50, 2.5);
  else if (ter === 'swamp') burst(x, y, 2, '#5a6a42', 50, 3);
  else if (ter === 'poison' || ter === 'venom') burst(x, y, 2, '#a8ff5a', 60, 3);
}
function seaDrift(x, y) { return (sea && y > shoreY(x) - 4) ? sea.drift : 0; }

// Fale: co SEA_PERIOD sekund woda wpływa na plażę, chwilę stoi i się cofa
var SEA_PERIOD = 7;
function surgeAt(t) {
  var ph = (t % SEA_PERIOD) / SEA_PERIOD;
  if (ph < 0.22) return Math.sin(ph / 0.22 * Math.PI / 2);
  if (ph < 0.36) return 1;
  if (ph < 0.7) return 0.5 + 0.5 * Math.cos((ph - 0.36) / 0.34 * Math.PI);
  return 0;
}
function updateSea(dt) {
  if (!sea || dt <= 0) return;
  var before = sea.surge;
  if (Math.floor(seaT / SEA_PERIOD) !== Math.floor((seaT + dt) / SEA_PERIOD)) SND.surf();
  seaT += dt;
  sea.surge = surgeAt(seaT);
  var v = (sea.surge - before) / dt * SEA_REACH; // jak szybko brzeg idzie w górę ekranu
  sea.drift = v > 0 ? -v * 0.75 : -v * 0.45;     // fala spycha w górę, a cofając się, wciąga
  if (v > 30) {
    for (var k = 0; k < 2; k++) {
      var fx = rand(ARENA.x0, ARENA.x1);
      addParticle({ x: fx, y: shoreY(fx), vx: rand(-20, 20), vy: -60, life: 0.5, max: 0.5, col: '#ffffff', size: 4 });
    }
  }
}

// Wypycha postać (o.x, o.y, o.r) z przeszkód. Zwraca true, gdy było zderzenie.
// Przeszkody z polem w (barykady, skrzynie) są prostokątne, pozostałe okrągłe.
function pushOut(o) {
  var hit = false;
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.wagon && o.hero) continue; // bohater może wejść na wóz
    if (chase && b.scroll && o.hero) continue; // w pościgu na przeszkody się wpada (crashInto)
    if (b.scroll && b.x < ARENA.x0 + 30) continue; // drzewo wyjeżdżające z lewej nie przyciska do krawędzi
    if (b.w) {
      if (b.open) continue; // rozbita brama, stojąca drabina
      var hw = b.w / 2, hh = b.h / 2;
      var cx = clamp(o.x, b.x - hw, b.x + hw), cy = clamp(o.y, b.y - hh, b.y + hh);
      var dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= o.r * o.r) continue;
      hit = true;
      if (d2 > 0.0001) { var d = Math.sqrt(d2); o.x += dx / d * (o.r - d); o.y += dy / d * (o.r - d); }
      else {
        var px = hw - Math.abs(o.x - b.x), py = hh - Math.abs(o.y - b.y);
        if (px < py) o.x += (o.x < b.x ? -1 : 1) * (px + o.r); else o.y += (o.y < b.y ? -1 : 1) * (py + o.r);
      }
    } else {
      var ex = o.x - b.x, ey = o.y - b.y, rr = b.r + o.r, e2 = ex * ex + ey * ey;
      if (e2 >= rr * rr) continue;
      hit = true;
      var ed = Math.sqrt(e2);
      if (ed < 0.01) { ex = 1; ey = 0; ed = 1; }
      o.x = b.x + ex / ed * rr; o.y = b.y + ey / ed * rr;
    }
  }
  return hit;
}
function blockedAt(x, y, r) {
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.w) {
      if (b.open) continue;
      var cx = clamp(x, b.x - b.w / 2, b.x + b.w / 2), cy = clamp(y, b.y - b.h / 2, b.y + b.h / 2);
      if (dist2(x, y, cx, cy) < (r + 4) * (r + 4)) return true;
    } else if (dist2(x, y, b.x, b.y) < (b.r + r + 4) * (b.r + r + 4)) return true;
  }
  return false;
}
// Drzewa, kamienie, beczki i maszty zatrzymują pociski (barykady, skrzynie i kretowiska nie — strzela się nad nimi).
// Zwraca przeszkodę, w którą trafił pocisk.
function projectileBlocked(pr) {
  if (flight) return flightHit(pr.x, pr.y, pr.r); // góry zatrzymują strzały
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.kind === 'ruinwall') { // za murem ruin można się schować przed kamieniami
      var qx = clamp(pr.x, b.x - b.w / 2, b.x + b.w / 2), qy = clamp(pr.y, b.y - b.h / 2 - 10, b.y + b.h / 2);
      if (dist2(pr.x, pr.y, qx, qy) < pr.r * pr.r) return b;
      continue;
    }
    if (b.kind === 'townhouse') { // za domem można się schować
      if (Math.abs(pr.x - b.x) < b.w / 2 && Math.abs(pr.y - b.y) < b.h / 2) return b;
      continue;
    }
    if (b.kind === 'spellwall') { if (Math.abs(pr.x - b.x) < b.w / 2 + pr.r && Math.abs(pr.y - b.y) < b.h / 2 + pr.r) return b; continue; }
    if (b.w || b.cartOb || b.kind === 'molehill' || b.kind === 'flag') continue;
    if (dist2(pr.x, pr.y, b.x, b.y) < (b.r + pr.r) * (b.r + pr.r)) return b;
  }
  return null;
}

// Kraina n: przeszkody, teren i woda. Zawsze taka sama dla tego samego n (własne ziarno losowania),
// więc gość gry przez internet buduje u siebie tę samą krainę. Tło rysuje paintLand (game.js).
var FIRE_HOUSES = 5, FIRE_FLAMES = 7, TUB_R = 24;
function buildFire(L, seed) { // pożar: te same domy, drogi i pola co w spokojnej wiosce
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var V = VILLAGES[L.settle], hot = V.houses.slice(0, FIRE_HOUSES), H = [], sl = [], i, k, h, a, d, x, y, ok;
  var obs = V.obs.map(function (o) {
    if (o.kind === 'well') return { kind: 'tub', x: o.x, y: o.y, r: TUB_R };
    if (o.kind !== 'cottage' || !hot.some(function (q) { return q[0] === o.x && q[1] === o.y; })) return o;
    h = { kind: 'cottage', hut: true, x: o.x, y: o.y, w: o.w, h: o.h, v: o.v, burns: true }; H.push(h); return h;
  });
  for (i = 0; i < 400 && sl.length < FIRE_FLAMES; i++) { // płomienie na trawie: blisko płonących domów, ale nie w drzwiach i nie na placu
    h = H[i % H.length]; a = sr() * Math.PI * 2; d = 78 + sr() * 62; x = h.x + Math.cos(a) * d; y = h.y + Math.sin(a) * d * 0.8; ok = x > 90 && x < V.w - 90 && y > 150 && y < V.h - 80 && dist2(x, y, V.cx, V.cy) > 150 * 150;
    for (k = 0; ok && k < obs.length; k++) ok = obs[k].w ? Math.abs(x - obs[k].x) > obs[k].w / 2 + 26 || Math.abs(y - obs[k].y) > obs[k].h / 2 + 26 : dist2(x, y, obs[k].x, obs[k].y) > (obs[k].r + 26) * (obs[k].r + 26);
    for (k = 0; ok && k < sl.length; k++) ok = dist2(x, y, sl[k].x, sl[k].y) > 60 * 60;
    for (k = 0; ok && k < V.houses.length; k++) ok = dist2(x, y, V.houses[k][0], V.houses[k][1] + 35) > 48 * 48;
    if (ok) sl.push({ kind: 'fire', x: x, y: y, r: 15 + sr() * 7, v: sr() });
  }
  return { obstacles: obs, stream: null, land: L, slows: sl, castle: null, pools: [], islands: [], seed: seed };
}
function buildLand(n) {
  var L = landNow(n), glade = stagePart > 0, seed = 1000 + n * 7919 + stagePart * 331;
  // zwykła kraina mieści się na ekranie, Jeleniowo jest większe (kamera: cam)
  ARENA.x1 = (bigLand(L) ? townMap(L).w : W) - 34; ARENA.y1 = (bigLand(L) ? townMap(L).h : H) - 22;
  if (L.home) return { obstacles: L.map.houses.concat(L.map.props), stream: null, land: L, slows: [], castle: null, pools: [], islands: [], seed: seed };
  if (L.castle) return buildCastle(L, seed);
  if (L.bucket) return buildFire(L, seed);
  if (L.hamlet) return { obstacles: VILLAGES[L.settle].obs.slice(), stream: null, land: L, slows: [], castle: null, pools: [], islands: [], seed: seed };
  if (L.town) return buildTown(L, seed);
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var obs = [], sl = [], st = null, i, k, x, y, tries;
  var X0 = ARENA.x0, X1 = ARENA.x1, Y0 = ARENA.y0, Y1 = ARENA.y1, ENTRY = X0 + 170;
  var YMAX = L.coast ? Y1 - 28 - SEA_REACH - 24 : Y1; // na plaży zalewanej przez fale nic nie stoi
  if (L.stream) {
    st = { cx: 430 + sr() * 200, amp: 25 + sr() * 30, freq: 0.012 + sr() * 0.01, ph: sr() * 6, w: 58, bh: 46, by: 0 };
    st.by = Y0 + 80 + sr() * (Y1 - Y0 - 160);
  }
  function sx(yy) { return st.cx + st.amp * Math.sin((yy - Y0) * st.freq + st.ph); }
  function free(px, py, rad) {
    if (px - rad < ENTRY || py + rad > YMAX) return false;
    if (glade && px + rad > X1 - 130 && Math.abs(py - (Y0 + Y1) / 2) < rad + 50) return false; // polana: wolne wyjście po prawej
    if (L.siege && dist2(px, py, (X0 + X1) / 2, (Y0 + Y1) / 2 + 20) < (rad + 100) * (rad + 100)) return false; // miejsce na zamek
    for (var qp = 0; qp < pl.length; qp++) if (Math.abs(px - pl[qp].x) < pl[qp].rx + rad + 12 && Math.abs(py - pl[qp].y) < pl[qp].ry + rad + 12) return false;
    if (st && Math.abs(px - sx(py)) < st.w / 2 + rad + 14) return false;
    if (st && Math.abs(py - st.by) < st.bh / 2 + rad + 20 && Math.abs(px - sx(st.by)) < 120) return false; // dojście do mostu
    if (L.boarding) { // przejście wzdłuż burt i dojścia do kładek zostają wolne
      var gd = Math.max(SHIPS.y0 - py, py - SHIPS.y1) - rad;
      if (gd < 44) return false;
      for (var qk = 0; qk < SHIPS.planks.length; qk++) if (gd < 80 && Math.abs(px - SHIPS.planks[qk]) < SHIPS.pw / 2 + rad + 20) return false;
    }
    for (var q = 0; q < obs.length; q++) {
      if (obs[q].kind === 'gap') continue;
      var o = obs[q], m = (o.w ? Math.max(o.w, o.h) / 2 : o.r) + rad + 40;
      if (dist2(px, py, o.x, o.y) < m * m) return false;
    }
    return true;
  }
  function freeSlow(px, py, rad) { // krzaki i kamyki nie nachodzą na siebie
    if (!free(px, py, rad * 0.6)) return false;
    for (var q = 0; q < sl.length; q++) if (dist2(px, py, sl[q].x, sl[q].y) < (sl[q].r + rad + 10) * (sl[q].r + rad + 10)) return false;
    return true;
  }
  function place(count, rad, make) { // losuje miejsce dla 'count' przeszkód
    for (var c = 0; c < count; c++) {
      for (var tr = 0; tr < 60; tr++) {
        var rr = typeof rad === 'function' ? rad() : rad;
        var px = ENTRY + 20 + sr() * (X1 - ENTRY - 50), py = Y0 + 35 + sr() * (Y1 - Y0 - 60);
        if (free(px, py, rr)) { obs.push(make(px, py, rr)); break; }
      }
    }
  }
  var pl = [], isl = [];
  for (i = 0; i < (L.pools || 0); i++) { // sadzawki (ostatnia może być jadowita)
    for (tries = 0; tries < 80; tries++) {
      var prx = 50 + sr() * 30, pry = 30 + sr() * 18, ppx = ENTRY + 40 + sr() * (X1 - ENTRY - 130), ppy = Y0 + 55 + sr() * (Y1 - Y0 - 110), okp = true;
      for (k = 0; k < pl.length; k++) if (Math.abs(ppx - pl[k].x) < prx + pl[k].rx + 40 && Math.abs(ppy - pl[k].y) < pry + pl[k].ry + 40) okp = false;
      if (okp) { pl.push({ x: ppx, y: ppy, rx: prx, ry: pry, poison: false }); break; }
    }
  }
  if (L.poisonPool && pl.length) pl[pl.length - 1].poison = true;
  if (L.oasis) { // jeziorko na środku, wokół niego palmy
    var lk = { x: (X0 + X1) / 2 + 40, y: (Y0 + Y1) / 2 + 6, rx: 150, ry: 80, poison: false, lake: true };
    pl.push(lk);
    for (k = 0; k < (L.palms || 0); k++) {
      var pa = k / L.palms * Math.PI * 2 + sr() * 0.35, pd = 1.32 + sr() * 0.25;
      x = lk.x + Math.cos(pa) * lk.rx * pd; y = lk.y + Math.sin(pa) * lk.ry * pd * 1.15;
      if (x > ENTRY + 10 && x < X1 - 24 && y > Y0 + 30 && y < Y1 - 24) obs.push({ kind: 'palm', x: x, y: y, r: 12, v: sr() });
    }
  }
  if (L.hive) { // jedna mała wyspa z groblą od wejścia; na niej połamany wieniec plastrów i serce gniazda
    var hvx = X0 + 520, hvy = (Y0 + Y1) / 2;
    [[X0 + 80, hvy, 95], [X0 + 205, hvy + 6, 46], [X0 + 275, hvy - 4, 48], [hvx - 120, hvy + 22, 100], [hvx, hvy, 158], [hvx + 125, hvy - 22, 108]].forEach(function (q) { isl.push({ x: q[0], y: q[1], r: q[2] }); });
    obs.push({ kind: 'hive', x: hvx + 24, y: hvy - 10, r: 34, v: 0.5, core: true });
    [0.35, 0.8, 1.9, 2.35, 3.75, 4.2, 4.65, 5.6].forEach(function (a) { obs.push({ kind: 'hive', x: hvx + 24 + Math.cos(a) * 150, y: hvy - 10 + Math.sin(a) * 112, r: 17 + sr() * 5, v: sr() }); });
  }
  else if (L.marsh) { // wyspy: duża przy wejściu i kilka małych
    isl.push({ x: X0 + 80, y: (Y0 + Y1) / 2, r: 100 });
    if (L.stairs) isl.push({ x: X1 - 128, y: (Y0 + Y1) / 2, r: 104 }); // wyspa ze schodami do lochu
    for (i = 0; i < 7; i++) {
      for (tries = 0; tries < 80; tries++) {
        var ir = 42 + sr() * 26, ix = ENTRY + 60 + sr() * (X1 - ENTRY - 110), iy = Y0 + 50 + sr() * (Y1 - Y0 - 100), oki = true;
        for (k = 0; k < isl.length; k++) if (dist2(ix, iy, isl[k].x, isl[k].y) < (ir + isl[k].r + 45) * (ir + isl[k].r + 45)) oki = false;
        if (oki) { isl.push({ x: ix, y: iy, r: ir }); break; }
      }
    }
    for (i = L.stairs ? 2 : 1; i < isl.length; i++) { // na wyspach drzewa i krzaki
      var I = isl[i], ta = sr() * 6;
      if (I.r > 52 || i % 2) obs.push({ kind: sr() < 0.5 ? 'willow' : 'tree', x: I.x + Math.cos(ta) * I.r * 0.3, y: I.y + Math.sin(ta) * I.r * 0.3, r: 14, v: sr() });
      sl.push({ kind: 'bush', x: I.x + Math.cos(ta + 3) * I.r * 0.5, y: I.y + Math.sin(ta + 3) * I.r * 0.5, r: 18 + sr() * 6, v: sr() });
    }
  }
  if (L.iceLake) { // zamarznięte jezioro prawie na całą planszę, świerki i kamienie tylko na brzegu
    var il = { x: (X0 + X1) / 2 + 50, y: (Y0 + Y1) / 2, rx: 330, ry: 172, poison: false, lake: true, ice: true };
    pl.push(il);
    for (k = 0; k < 14; k++) for (tries = 0; tries < 40; tries++) {
      x = ENTRY + sr() * (X1 - ENTRY - 20); y = Y0 + 26 + sr() * (Y1 - Y0 - 44);
      var iex = (x - il.x) / (il.rx + 24), iey = (y - il.y) / (il.ry + 24), oki2 = iex * iex + iey * iey > 1;
      for (i = 0; i < obs.length; i++) if (dist2(x, y, obs[i].x, obs[i].y) < 58 * 58) oki2 = false;
      if (oki2) { obs.push(k % 4 === 3 ? { kind: 'rock', x: x, y: y, r: 13, v: sr() } : { kind: 'pine', x: x, y: y, r: 13, v: sr() }); break; }
    }
  }
  if (L.peaks) { // Śnieżne Szczyty: skośne ściany z głazów zagradzają drogę; w każdej dwa przejścia
    for (k = 0; k < 3; k++) {
      var pwx = X0 + 285 + k * 215, lean = k % 2 ? -0.22 : 0.22, g1 = Y0 + 65 + sr() * 70, g2 = Y1 - 65 - sr() * 70;
      for (y = Y0 + 14; y <= Y1 - 10; y += 28) {
        if (Math.abs(y - g1) < 48 || Math.abs(y - g2) < 48) continue;
        obs.push({ kind: 'rock', x: pwx + (y - (Y0 + Y1) / 2) * lean + (sr() - 0.5) * 14, y: y, r: 17 + sr() * 6, v: sr(), big: true });
      }
    }
  }
  if (L.canyon) { // strome ściany wąwozu u góry i u dołu (z przerwami)
    for (k = 0; k < 2; k++) for (x = ENTRY - 40; x < X1 + 10; x += 34) {
      if (sr() < 0.18) continue;
      obs.push({ kind: 'rock', x: x + (sr() - 0.5) * 10, y: k ? Y1 - 16 - sr() * 12 : Y0 + 16 + sr() * 12, r: 19 + sr() * 6, v: sr(), big: true });
    }
  }
  if (L.halls) for (k = 0; k < 2; k++) for (x = X0 + 250; x < X1 - 60; x += 165) obs.push({ kind: 'column', x: x + (k ? 40 : 0), y: k ? Y1 - 80 : Y0 + 95, r: 15, broken: sr() < 0.25 }); // świątynia: dwa rzędy kolumn
  if (L.ruins) { // podziemne ruiny: dwa rzędy kolumn (część ułamana) i skrzynie ze skarbami
    for (k = 0; k < 2; k++) for (x = X0 + 250; x < X1 - 60; x += 150) {
      if (sr() < 0.2) continue;
      obs.push({ kind: 'column', x: x + (k ? 70 : 0), y: k ? Y1 - 95 : Y0 + 115, r: 15, broken: sr() < 0.35 });
    }
  }
  if (L.road) { // gęsty las nad i pod drogą: drzewa i krzaki przesuwają się, gdy wóz jedzie
    for (i = 0; i < 24; i++) for (tries = 0; tries < 40; tries++) {
      x = X0 - 40 + sr() * (X1 - X0 + 100); y = forestY(sr(), sr());
      var okr = true;
      for (k = 0; k < obs.length; k++) if (dist2(x, y, obs[k].x, obs[k].y) < 52 * 52) okr = false;
      if (okr) { obs.push({ kind: sr() < 0.55 ? 'pine' : 'tree', x: x, y: y, r: 13, v: sr(), scroll: true }); break; }
    }
    for (i = 0; i < 9; i++) sl.push({ kind: 'bush', x: X0 + sr() * (X1 - X0 + 60), y: forestY(sr(), sr()), r: 22 + sr() * 8, v: sr(), scroll: true });
  }
  if (L.flight) for (i = 0; i < L.flight.clouds; i++) sl.push({ kind: 'cloud', x: X0 + 480 + (i + sr() * 0.5) * 1190 / L.flight.clouds, y: Y0 + 60 + sr() * (Y1 - Y0 - 190), r: 40 + sr() * 18, v: sr(), scroll: true });
  if (L.chase) { // sawanna, przez którą pędzą konie: przeszkody jadą w lewo i wracają z prawej
    var CK = ['tree', 'rock', 'bush', 'tree', 'pool', 'rock', 'tree', 'bush', 'pool', 'rock', 'tree', 'bush', 'pool', 'rock', 'tree'];
    for (i = 0; i < CK.length; i++) {
      var ci = { kind: CK[i], x: X0 + 430 + i * (CHASE_SPAN - 330) / CK.length, y: Y0 + 40 + sr() * (Y1 - Y0 - 60), v: sr(), scroll: true };
      if (CK[i] === 'pool') { ci.rx = 50 + sr() * 18; ci.ry = 28 + sr() * 10; ci.poison = false; pl.push(ci); }
      else if (CK[i] === 'bush') { ci.r = 24 + sr() * 7; sl.push(ci); }
      else { ci.r = CK[i] === 'tree' ? 13 : 14 + sr() * 5; obs.push(ci); }
    }
  }
  if (L.quest === 'giant') { for (k = 0; k < GIANT_KNOBS.length; k++) obs.push({ kind: 'knob', x: GIANT_KNOBS[k][0], y: GIANT_KNOBS[k][1], r: 13 }); obs.push({ kind: 'gchest', x: GIANT_CHEST[0], y: GIANT_CHEST[1], w: 46, h: 30 }); }
  if (L.quest === 'duel') for (k = 0; k < 4; k++) obs.push({ kind: 'apillar', x: DUEL_PILLARS[k][0], y: DUEL_PILLARS[k][1], r: 20 });
  if (L.quest === 'kitchen') for (k = 0; k < 6; k++) obs.push({ kind: 'qtable', x: KITCHEN_SEAT[k][0], y: KITCHEN_SEAT[k][1], w: 92, h: 30 });
  if (L.ship) { // pokład: maszt pośrodku, kilka skrzyń i beczek
    obs.push({ kind: 'mast', x: 480, y: 306, r: 13, tall: 125, main: true });
    var CR = [[250, 235], [708, 392]], BR = [[222, 392], [740, 236], [610, 226]];
    for (k = 0; k < CR.length; k++) obs.push({ kind: 'crate', x: CR[k][0], y: CR[k][1], w: 34, h: 28, hp: 5, maxhp: 5, hits: {}, archers: 0, v: sr(), breakable: true });
    for (k = 0; k < BR.length; k++) obs.push({ kind: 'barrel', x: BR[k][0], y: BR[k][1], r: 12, v: sr() });
  }
  if (L.village) { // płonące domy myszek i Białe Drzewo pośrodku wioski
    var HP = [[X0 + 330, Y0 + 110], [X0 + 640, Y0 + 110], [X0 + 470, Y1 - 75], [X0 + 780, Y1 - 75]];
    for (k = 0; k < HP.length; k++) obs.push({ kind: 'house', x: HP[k][0], y: HP[k][1], w: 104, h: 56, v: sr() });
    obs.push({ kind: 'whitetree', x: X0 + 565, y: (Y0 + Y1) / 2 + 12, r: 18, v: sr() });
  }
  if (L.ruinCastle) { // rozwalone mury i baszty starego zamku
    var RW = [[X0 + 290, Y0 + 95, 150], [X1 - 210, Y0 + 125, 130], [X0 + 330, Y1 - 90, 130], [X1 - 280, Y1 - 75, 160], [X0 + 600, (Y0 + Y1) / 2 - 10, 90]];
    for (k = 0; k < RW.length; k++) obs.push({ kind: 'ruinwall', x: RW[k][0], y: RW[k][1], w: RW[k][2], h: 24, v: sr() });
    obs.push({ kind: 'tower', x: X1 - 80, y: (Y0 + Y1) / 2 + 40, r: 30, v: sr() });
    obs.push({ kind: 'tower', x: X0 + 520, y: Y0 + 60, r: 26, v: sr() });
    obs.push({ kind: 'column', x: X0 + 250, y: (Y0 + Y1) / 2 + 30, r: 14, broken: true });
  }
  // Góry Borsucze: trzy ściany z głazów; przejść można tylko wąskimi ścieżkami
  if (L.redcastle === 'wall') L.walls.forEach(function (w) { // mur od góry do dołu, a w nim wyrwy
    var cuts = [Y0 - 14].concat(w.holes.reduce(function (o, h) { return o.concat([h - 52, h + 52]); }, []), [Y1 + 10]);
    for (var c = 0; c < cuts.length; c += 2) for (var cy = cuts[c], cn = Math.max(1, Math.round((cuts[c + 1] - cy) / 70)), ch = (cuts[c + 1] - cy) / cn, ci2 = 0; ci2 < cn; ci2++) obs.push({ kind: 'ruinwall', x: w.x, y: cy + ch * (ci2 + 0.5), w: 34, h: ch, v: sr(), red: true, end: ci2 === cn - 1 });
  });
  if (L.redcastle === 'yard') {
    [[X0 + 215, Y0 + 46, 28], [X1 - 200, Y0 + 46, 28], [X0 + 215, Y1 - 24, 26], [X1 - 200, Y1 - 24, 26]].forEach(function (t) { obs.push({ kind: 'tower', x: t[0], y: t[1], r: t[2], v: sr(), red: true }); });
    [[X0 + 400, Y0 + 62, 110], [X0 + 590, Y1 - 60, 120]].forEach(function (t) { obs.push({ kind: 'ruinwall', x: t[0], y: t[1], w: t[2], h: 24, v: sr(), red: true }); });
    obs.push({ kind: 'well', x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, r: 24 });
  }
  if (L.redcastle === 'keep') {
    [[X0 + 300, Y0 + 120, 120], [X0 + 480, Y1 - 120, 130], [X1 - 230, Y0 + 110, 110]].forEach(function (t) { obs.push({ kind: 'ruinwall', x: t[0], y: t[1], w: t[2], h: 24, v: sr(), red: true }); });
    [[250, 330], [430, 250], [610, 330], [720, 420]].forEach(function (t, i) { obs.push({ kind: 'column', x: X0 + t[0], y: Y0 + t[1] - 40, r: 15, broken: i % 2 === 0 }); });
  }
  if (L.redcastle === 'throne') {
    for (k = 0; k < 2; k++) for (i = 0; i < 4; i++) obs.push({ kind: 'column', x: X0 + 235 + i * 150, y: k ? Y1 - 80 : Y0 + 100, r: 15, broken: (i + k) % 3 === 1 });
    obs.push({ kind: 'throne', x: X1 - 76, y: (Y0 + Y1) / 2, w: 58, h: 54 });
  }
  if (L.cliffs) {
    var wxs = [X0 + 300, X0 + 520, X0 + 740];
    for (k = 0; k < wxs.length; k++) {
      var gapC = Y0 + 120 + sr() * (Y1 - Y0 - 240);
      for (y = Y0 + 78; y <= Y1 - 78; y += 28) {
        if (Math.abs(y - gapC) < 46) continue;
        obs.push({ kind: 'rock', x: wxs[k] + (sr() - 0.5) * 14, y: y, r: 17 + sr() * 5, v: sr(), big: true });
      }
    }
  }
  // Abordaż: morze między statkami (z przerwami na kładki) i po dwa maszty na każdym statku
  if (L.boarding) {
    var gx0 = X0 - 40;
    for (k = 0; k <= SHIPS.planks.length; k++) {
      var gx1 = k < SHIPS.planks.length ? SHIPS.planks[k] - SHIPS.pw / 2 : X1 + 40;
      obs.push({ kind: 'gap', x: (gx0 + gx1) / 2, y: (SHIPS.y0 + SHIPS.y1) / 2, w: gx1 - gx0, h: SHIPS.y1 - SHIPS.y0 });
      gx0 = gx1 + SHIPS.pw;
    }
    obs.push({ kind: 'mast', x: 384, y: 190, r: 12, tall: 95 });
    obs.push({ kind: 'mast', x: 634, y: 190, r: 12, tall: 95 });
    obs.push({ kind: 'mast', x: 384, y: 430, r: 12, tall: 120, foe: true });
    obs.push({ kind: 'mast', x: 650, y: 430, r: 12, tall: 120, foe: true });
  }
  for (i = 0; i < (L.stonewalls || 0); i++) { // kamienne murki: osłona dla strzelców, da się je rozbić
    for (tries = 0; tries < 50; tries++) {
      var svert = sr() < 0.6, sw = svert ? 20 : 74 + sr() * 26, sh = svert ? 74 + sr() * 26 : 20;
      x = X0 + 360 + sr() * (X1 - X0 - 430); y = Y0 + 80 + sr() * (Y1 - Y0 - 160);
      if (free(x, y, Math.max(sw, sh) / 2)) { obs.push({ kind: 'stonewall', x: x, y: y, w: sw, h: sh, hp: 14, maxhp: 14, hits: {}, archers: 0, breakable: true, v: sr() }); break; }
    }
  }
  if (L.witch) { obs.push({ kind: 'witchhut', x: X1 - 175, y: Y0 + 112, w: 96, h: 34 }); obs.push({ kind: 'cauldron', x: X1 - 300, y: Y0 + 165, r: 19 }); }
  for (i = 0; i < (L.barricades || 0); i++) {
    for (tries = 0; tries < 50; tries++) {
      var vert = sr() < 0.7;
      var bw = vert ? 18 : 70 + sr() * 30, bh = vert ? 70 + sr() * 30 : 18;
      x = X0 + 380 + sr() * (X1 - X0 - 450); y = Y0 + 60 + sr() * (Y1 - Y0 - 120);
      if (free(x, y, Math.max(bw, bh) / 2)) { obs.push({ kind: 'barricade', x: x, y: y, w: bw, h: bh, hp: 8, maxhp: 8, hits: {}, archers: 0, breakable: true }); break; }
    }
  }
  place(L.crates || 0, function () { return 18 + sr() * 4; }, function (px, py, rr) {
    return { kind: 'crate', x: px, y: py, w: rr * 1.8, h: rr * 1.5, hp: 5, maxhp: 5, hits: {}, archers: 0, v: sr(), breakable: true };
  });
  place(L.barrels || 0, 12, function (px, py) { return { kind: 'barrel', x: px, y: py, r: 12, v: sr() }; });
  place(L.barrows || 0, 34, function (px, py) { return { kind: 'barrow', x: px, y: py, r: 32, v: sr() }; });
  if (L.tombGate) obs.push({ kind: 'tombgate', x: X1 - 128, y: Y0 + 120, w: 210, h: 74, v: L.tombGate });
  place(L.sarcos || 0, 30, function (px, py) { return { kind: 'sarco', x: px, y: py, w: 58, h: 28, v: sr() }; });
  place(L.obelisks || 0, 15, function (px, py) { return { kind: 'obelisk', x: px, y: py, r: 13, v: sr() }; });
  place(L.statues || 0, 19, function (px, py) { return { kind: 'gstatue', x: px, y: py, r: 17, v: sr() }; }); // posągi gargulców: te naprawdę są z kamienia
  place(L.graves || 0, 12, function (px, py) { return { kind: 'grave', x: px, y: py, r: 11, v: sr() }; });
  place(L.trees || 0, 14, function (px, py) { return { kind: 'tree', x: px, y: py, r: 13, v: sr() }; });
  place(L.fruitTrees || 0, 14, function (px, py) { return { kind: 'fruittree', x: px, y: py, r: 13, v: sr(), fruit: 2, hits: {} }; });
  place(L.rocks || 0, function () { return 10 + sr() * 7; }, function (px, py, rr) { return { kind: 'rock', x: px, y: py, r: rr, v: sr() }; });
  place(L.pines || 0, 12, function (px, py) { return { kind: 'pine', x: px, y: py, r: 12, v: sr() }; });
  place(L.spikes || 0, function () { return 13 + sr() * 7; }, function (px, py, rr) { return { kind: 'icespike', x: px, y: py, r: rr, v: sr() }; });
  place(L.hollows || 0, 17, function (px, py) { return { kind: 'hollow', x: px, y: py, r: 15, v: sr() }; });
  place(L.birches || 0, 12, function (px, py) { return { kind: 'birch', x: px, y: py, r: 11, v: sr() }; });
  place(L.willows || 0, 15, function (px, py) { return { kind: 'willow', x: px, y: py, r: 14, v: sr() }; });
  place(L.mushrooms || 0, function () { return 12 + sr() * 6; }, function (px, py, rr) { return { kind: 'mushroom', x: px, y: py, r: rr, v: sr() }; });
  place(L.cocoons || 0, 17, function (px, py) { return { kind: 'cocoon', x: px, y: py, r: 15, v: sr() }; });
  place(L.ruins ? 4 : (L.chests || 0), 16, function (px, py) { return { kind: 'chest', x: px, y: py, w: 30, h: 24, hp: 4, maxhp: 4, hits: {}, archers: 0, v: sr(), breakable: true }; });
  place(L.molehills || 0, 11, function (px, py) { return { kind: 'molehill', x: px, y: py, r: 11, v: sr() }; });
  // Krzaki i kamyki: nie blokują, tylko spowalniają
  function placeSlow(count, kind, r0, r1) {
    for (var c = 0; c < count; c++) {
      for (var tr = 0; tr < 60; tr++) {
        var rr = r0 + sr() * (r1 - r0), px = ENTRY + 30 + sr() * (X1 - ENTRY - 70), py = Y0 + 40 + sr() * (Y1 - Y0 - 70);
        if (freeSlow(px, py, rr)) { sl.push({ kind: kind, x: px, y: py, r: rr, v: sr() }); break; }
      }
    }
  }
  placeSlow(L.rubble || 0, 'rubble', 30, 44);
  placeSlow(L.bushes || 0, 'bush', 22, 30);
  placeSlow(L.reeds || 0, 'reeds', 26, 38);
  placeSlow(L.sticky || 0, 'web', 30, 40); // klejące miejsca na pajęczynie
  placeSlow(L.flames || 0, 'fire', 15, 22); // płomienie (Białe Drzewo)
  placeSlow(L.dunes || 0, 'dune', 38, 58); // wydmy (pustynia)

  // seed: od tego miejsca losuje dalej rysowanie tła
  if (L.road) return { obstacles: obs, stream: null, land: L, slows: sl, castle: null, pools: [], islands: [], seed: seed };
  return { obstacles: obs, stream: st, land: L, slows: sl, castle: null, pools: pl, islands: isl, seed: seed };
}

function setLand(n, part) {
  stagePart = part || 0; gladeOut = 0;
  var res = buildLand(n);
  landNo = n;
  CITY = res.land.map || HOME;
  FX.land(res); // przeglądarka rysuje tło
  obstacles = res.obstacles; stream = res.stream; land = res.land; slows = res.slows; castle = res.castle; pools = res.pools; islands = res.islands;
  sea = land.coast ? { surge: 0, drift: 0 } : null;
  cart = land.road ? makeCart() : null;
  chase = land.chase ? { dist: 0, speed: 0 } : null;
  flight = land.flight ? makeFlight(land) : null;
  hamlet = land.hamlet && !land.night && !land.bucket ? makeHamlet() : null; // nocą mieszkańcy siedzą w domach
  quest = land.quest ? QUESTS[land.quest].make() : null; if (quest) { quest.kind = land.quest; quest.done = false; quest.lost = ''; quest.why = ''; }
  ship = land.ship ? makeShip() : null;
  storm = land.storm ? { t: rand(6, 9), n: 0, tw: null } : null;
  allies = []; // legion ustawia enterStage
  village = land.village ? makeVillage() : null;
  town = null;
  benchMates();
  if (!land.home) folk = []; // mieszkańcy są tylko w Jeleniowie (lobby)
  if (land.town && !land.home) buildNav();
  for (var sp = 0; sp < players.length; sp++) { players[sp].onCart = false; players[sp].carry = false; players[sp].hold = ''; players[sp].duck = false; players[sp].stun = 0; players[sp].rescueT = 0; players[sp].water = 0; players[sp].fillT = 0; players[sp].pourT = 0; }
  seaT = SEA_PERIOD * 0.7; // pierwsza fala przychodzi po chwili
}

// Gracze wchodzą do krainy z lewej strony
function placeAtEntry(p) {
  if (land.home) { // na rynku, naprzeciw sklepów
    p.x = CITY.spawn.x + [0, 1, -1, 2][p.slot] * 52; p.y = CITY.spawn.y; pushOut(p);
    p.face = Math.PI / 2; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (quest) {
    var qs = QK().spot(p); p.x = qs[0]; p.y = qs[1]; p.hold = ''; p.duck = false; p.stun = 0;
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; pushOut(p);
    return;
  }
  if (ship) { // na pokładzie, przy maszcie
    p.x = 400 + (p.slot % 2) * 160; p.y = 312 + (p.slot < 2 ? -38 : 44);
    p.face = p.slot % 2 ? 0 : Math.PI; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (land.bucket) { // na placu, zaraz przy balii
    p.x = townMap(land).cx + (p.slot - 1.5) * 38; p.y = townMap(land).cy + 62; p.face = -Math.PI / 2; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; pushOut(p);
    return;
  }
  if (land.hamlet) { // drogą, którą drużyna przyszła
    var ve = villageEntry(townMap(land)), vs = (p.slot - 1.5) * 34;
    p.x = ve.x - Math.cos(ve.a) * 125 - Math.sin(ve.a) * vs; p.y = ve.y - Math.sin(ve.a) * 125 + Math.cos(ve.a) * vs; p.face = ve.a + Math.PI;
    p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; clampToArena(p); pushOut(p);
    return;
  }
  if (land.town && townMap(land).entry) {
    var en = townMap(land).entry;
    p.x = en.x + (p.slot % 2) * 40 - 20; p.y = en.y + (p.slot < 2 ? -18 : 18); p.face = en.x > townMap(land).w / 2 ? Math.PI : 0;
    p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; pushOut(p);
    return;
  }
  if (chase) { // wszyscy już siedzą na koniach
    p.x = ARENA.x0 + 330 + (p.slot % 2) * 90; p.y = ARENA.y0 + 95 + p.slot * 95;
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (flight) { // już w powietrzu
    p.x = ARENA.x0 + 150 + (p.slot % 2) * 90; p.y = ARENA.y0 + 110 + p.slot * 48; p.vz = 0; p.flapT = 0; p.crashT = 0;
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (cart) { // drużyna stoi przy wozie
    p.x = cart.x - 50 + (p.slot % 2) * 70; p.y = cart.y + (p.slot < 2 ? -66 : 66);
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (land.boarding) { // drużyna zaczyna na górnym statku
    p.x = ARENA.x0 + 55 + (p.slot % 2) * 45; p.y = (ARENA.y0 + SHIPS.y0) / 2 + (p.slot < 2 ? -32 : 32);
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  p.x = ARENA.x0 + 55 + (p.slot % 2) * 45;
  p.y = (ARENA.y0 + ARENA.y1) / 2 + (p.slot < 2 ? -40 : 40);
  p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
}

// ---------------------------------------------------------------------------
// Bazyliszek (boss): wielki jaszczur w koronie, spojrzenie zamienia w kamień
// ---------------------------------------------------------------------------
var GAZE_REACH = 300, GAZE_ARC = 0.8;
function fireSplash(s, hitE) { // kula ognia (albo śmierdząca bomba) wybucha i rani wrogów obok
  burst(s.x, s.y, s.kind === 'stink' ? 22 : 14, s.kind === 'stink' ? '#9acb3a' : '#ff8a1a', 170, s.kind === 'stink' ? 6 : 4);
  for (var j = 0; j < enemies.length; j++) {
    var e = enemies[j];
    if (e === hitE || e.dead || e.spawnT > 0) continue;
    var rr = s.splash + e.r;
    if (dist2(s.x, s.y, e.x, e.y) < rr * rr) damageEnemy(e, 1, s.x, s.y, 120, s.p);
  }
}

// ---------------------------------------------------------------------------
// Stan gry przez sieć: gospodarz liczy grę i co chwilę wysyła encodeState(), goście robią decodeState()
// i tylko rysują. SYNC_VARS to wszystkie zmienne, które zmieniają się w trakcie gry (pilnuje tego test);
// sources (sterowanie) zostaje u każdego swoje. Obiekty ze stałych (postacie, kolory, typy wrogów, krainy)
// idą jako numer {$c: n}, a obiekt, który już był w tej paczce (np. bohater, który wystrzelił strzałę), jako {$r: n}.
// ---------------------------------------------------------------------------
var SYNC_VARS = [
  'state', 'players', 'enemies', 'projectiles', 'pickups', 'marks', 'hazards', 'nextId', 'wave', 'waveState',
  'waveTimer', 'spawnQueue', 'spawnTimer', 'bossT', 'shoutT', 'banner', 'swingCounter', 'overTimer', 'done', 'tut', 'diff', 'diffToast',
  'heroShots', 'castleLost', 'king', 'kingLost', 'cart', 'cartLost', 'allies', 'village', 'villageLost', 'town', 'landNo',
  'obstacles', 'stream', 'land', 'slows', 'sea', 'seaT', 'castle', 'pools', 'islands', 'travelT', 'travelBuilt',
  'travelSel', 'travelFrom', 'travelPos', 'travelHold', 'travelWalk', 'travelGo', 'travelWant', 'travelOutT', 'travelDir', 'folk', 'gateT', 'roomT', 'chase', 'flight', 'storm', 'hamlet', 'raids', 'raidT', 'quest', 'ship', 'spells',
  'stagePart', 'gladeOut', 'mapDiff', 'story', 'menu', 'scene', 'bench'
];
function syncEnemies() { // w mieście goście dostają tylko wrogów z ekranu i okolicy (resztę pokazuje plan: town.gangs)
  if (!land || !land.town) return enemies;
  var out = [];
  for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (nearView(e.x, e.y, 90)) out.push(e); }
  return out;
}
function getSyncState() {
  return {
    state: state,
    players: players,
    enemies: syncEnemies(),
    projectiles: projectiles,
    pickups: pickups,
    marks: marks,
    hazards: hazards,
    nextId: nextId,
    wave: wave,
    waveState: waveState,
    waveTimer: waveTimer,
    spawnQueue: spawnQueue,
    spawnTimer: spawnTimer,
    bossT: bossT,
    shoutT: shoutT,
    banner: banner,
    swingCounter: swingCounter,
    overTimer: overTimer,
    done: done,
    tut: tut,
    diff: diff,
    diffToast: diffToast,
    heroShots: heroShots,
    castleLost: castleLost,
    king: king,
    kingLost: kingLost,
    cart: cart,
    cartLost: cartLost,
    allies: allies,
    village: village,
    town: town,
    villageLost: villageLost,
    landNo: landNo,
    obstacles: obstacles,
    stream: stream,
    land: land,
    slows: slows,
    sea: sea,
    seaT: seaT,
    castle: castle,
    pools: pools,
    islands: islands,
    travelT: travelT,
    travelBuilt: travelBuilt,
    travelSel: travelSel,
    travelFrom: travelFrom,
    travelPos: travelPos,
    travelHold: travelHold,
    travelWalk: travelWalk,
    travelGo: travelGo,
    travelWant: travelWant,
    travelOutT: travelOutT,
    travelDir: travelDir,
    folk: packFolk(),
    gateT: gateT,
    roomT: roomT,
    chase: chase,
    flight: flight,
    storm: storm,
    hamlet: hamlet,
    raids: raids,
    raidT: raidT,
    quest: quest,
    ship: ship,
    spells: spells,
    stagePart: stagePart,
    gladeOut: gladeOut,
    mapDiff: mapDiff,
    story: story,
    menu: menu,
    scene: scene,
    bench: bench
  };
}
function setSyncState(o) {
  state = o.state;
  players = o.players;
  enemies = o.enemies;
  projectiles = o.projectiles;
  pickups = o.pickups;
  marks = o.marks;
  hazards = o.hazards;
  nextId = o.nextId;
  wave = o.wave;
  waveState = o.waveState;
  waveTimer = o.waveTimer;
  spawnQueue = o.spawnQueue;
  spawnTimer = o.spawnTimer;
  bossT = o.bossT;
  shoutT = o.shoutT;
  banner = o.banner;
  swingCounter = o.swingCounter;
  overTimer = o.overTimer;
  done = o.done;
  tut = o.tut;
  diff = o.diff;
  diffToast = o.diffToast;
  heroShots = o.heroShots;
  castleLost = o.castleLost;
  king = o.king;
  kingLost = o.kingLost;
  cart = o.cart;
  cartLost = o.cartLost;
  allies = o.allies;
  village = o.village;
  town = o.town;
  villageLost = o.villageLost;
  landNo = o.landNo;
  obstacles = o.obstacles;
  stream = o.stream;
  land = o.land; CITY = land.map || HOME;
  slows = o.slows;
  sea = o.sea;
  seaT = o.seaT;
  castle = o.castle;
  pools = o.pools;
  islands = o.islands;
  travelT = o.travelT;
  travelBuilt = o.travelBuilt;
  travelSel = o.travelSel;
  travelFrom = o.travelFrom;
  travelPos = o.travelPos;
  travelHold = o.travelHold;
  travelWalk = o.travelWalk;
  travelGo = o.travelGo;
  travelWant = o.travelWant;
  travelOutT = o.travelOutT;
  travelDir = o.travelDir;
  folk = unpackFolk(o.folk);
  gateT = o.gateT;
  roomT = o.roomT;
  chase = o.chase;
  flight = o.flight;
  storm = o.storm;
  hamlet = o.hamlet;
  raids = o.raids;
  raidT = o.raidT;
  quest = o.quest;
  ship = o.ship;
  spells = o.spells;
  stagePart = o.stagePart;
  gladeOut = o.gladeOut;
  mapDiff = o.mapDiff; story = o.story; menu = o.menu; scene = o.scene; bench = o.bench;
}

// ---------------------------------------------------------------------------
// Opowieść (od v0.9): menu na początku, Sala Tronowa Króla Raula Ojro i rozdziały, które po kolei otwierają krainy.
// story = null to wolna wyprawa (wszystkie krainy otwarte, dawny zapis 'jeleniowo_done'). Opowieść ma własny zapis 'jeleniowo_fabula' z własnym done.
// story: { ch: rozdział (-1 = nowy bohater, którego król jeszcze nie zna), g: który cel rozdziału, v: wioska z pierwszej misji, n: 1 = goniec ma wieści }
// Gdy wszystkie cele są spełnione, drużyna wraca do króla: słucha on relacji i zaczyna następny rozdział.
// ---------------------------------------------------------------------------
var story = null, menu = null, scene = null, SAVES = { story: null, free: {} };
var KING_AT = 20; // Królewski Zamek: tam jest Sala Tronowa
// Rozdziały: open: numery krain (otwierają się z lokacjami) albo pojedynczych lokacji z LATE; king: co mówi król na początku, end: relacja po powrocie.
// goals: k 'win' = ukończyć lokację at, 'talk' = porozmawiać z sołtysem albo burmistrzem w at; news: co mówi goniec, gdy ten cel się zaczyna.
// W tekstach: # = imiona drużyny, @ = wioska z pierwszej misji, {jeden|wielu} = słowo zależnie od liczby graczy.
// Kto mówi: K król, M Marszałek, W Księżniczka Wioletka, H bohater, B burmistrz albo sołtys, G goniec
var LATE = { 65: 1, 88: 1, 89: 1, 90: 1 }; // lokacje Egalii, które otwiera dopiero ostatni rozdział
var CHAPTERS = [
  { t: 'Szkolenie na Królewskich Łąkach', open: [1],
    king: [['M', 'Wasza Królewska Mość! Marszałek Nosorożec melduje się w Sali Tronowej.'], ['M', '{Mam zaszczyt przedstawić nowego bohatera królestwa. Oto #!|Mam zaszczyt przedstawić nowych bohaterów królestwa. Oto #!}'],
      ['K', 'Witam w moim zamku! Jestem Raul Ojro, król Jeleniowa. Marszałek dawno nie był tak dumny.'], ['H', 'Do usług, Wasza Królewska Mość!'],
      ['K', 'Wspaniale! Takiej odwagi nam trzeba. Ale każdy bohater zaczyna od treningu.'], ['K', '{Ruszaj|Ruszajcie} na Królewskie Łąki. Kilka hien kręci się tam przy drodze. A potem {wróć|wróćcie} i {opowiedz|opowiedzcie} mi wszystko!']],
    goals: [{ k: 'win', at: 'laki' }],
    end: [['H', 'Szkolenie ukończone! Hieny uciekły z Królewskich Łąk.'], ['K', 'Brawo! Marszałek miał rację.']] },
  { t: 'Wioska w potrzebie', open: [1],
    king: [['K', 'Mam dla {ciebie|was} pierwszą prawdziwą misję. @ woła o pomoc!'], ['M', 'Porywacze wynoszą mieszkańców prosto z ulicy. Uderzony porywacz wypuszcza jeńca.'], ['K', '{Biegnij|Biegnijcie}, liczy się każda chwila!']],
    goals: [{ k: 'win', at: '@' }, { k: 'win', at: 'jeleniowo', news: [['G', 'Na pomoc! Na pomoc! Bandyci napadli nocą na Jeleniowo!'], ['G', 'Król prosi, żeby nie czekać na rozkazy. {Ratuj|Ratujcie} miasto!']] }],
    end: [['H', '@ jest bezpieczna, a bandyci uciekli z Jeleniowa.'], ['K', 'Słyszałem, jak całe miasto wiwatuje! Mieszkańcy śpią spokojnie.'], ['M', 'Jeden z bandytów zgubił mapę. Prowadzi do Hienowego Lasu, Wasza Królewska Mość.']] },
  { t: 'Czerwony Zamek', open: [7],
    king: [['K', 'A więc ktoś tymi bandytami rządzi. Otwieram {ci|wam} drogę do Hienowego Lasu.'], ['K', 'Tuż przy lesie leży Szpakowo. {Zgłoś się|Zgłoście się} do tamtejszego sołtysa, on wie najwięcej.']],
    goals: [{ k: 'talk', at: 'szpakowo', say: [['B', 'Fiu! Nareszcie ktoś od króla!'], ['B', 'W Czerwonym Zamku, w środku lasu, siedzi Sęp Czarnoksiężnik. To on płaci bandytom.'], ['B', 'Najpierw {oczyść|oczyśćcie} Hienowy Las, a potem {przepędź|przepędźcie} Sępa z jego sali tronowej!']] },
      { k: 'win', at: 'las' }, { k: 'win', at: 'czerwonyzamek' }],
    end: [['H', 'Sęp Czarnoksiężnik pokonany! W jego sali leżał list z pieczęcią. Na pieczęci jest wąż.'], ['K', 'Wąż? Nie znam takiego herbu…'], ['M', 'Ani ja. Ale każę strażom mieć oczy otwarte.']] },
  { t: 'Jad na bagnach', open: [52, 13, 14],
    king: [['K', 'Z Żabich Bagien i Czarnych Moczarów od tygodni nie ma wieści.'], ['K', '{Idź|Idźcie} przez Jeleniowy Las do miasta Kumaki i {pomów|pomówcie} z Arcykapłanem Aksolotlem. To on tam rządzi.']],
    goals: [{ k: 'talk', at: 'kumaki', who: 'Arcykapłan Aksolotl', say: [['B', 'Niech Słońce i woda {cię|was} prowadzą! Witam w Kumakach. Dobrze, że król o nas pamięta.'], ['B', 'W ruinach za Czarnymi Moczarami obudził się Bazyliszek. Jego wzrok zamienia w kamień!'], ['B', '{Oczyść|Oczyśćcie} Żabie Bagna i Czarne Moczary, a potem {zejdź|zejdźcie} do ruin.']] },
      { k: 'win', at: 'bagna' }, { k: 'win', at: 'moczary' }, { k: 'win', at: 'bazyliszek' }],
    end: [['H', 'Bazyliszek już nikogo nie zamieni w kamień. Nosił obrożę ze znakiem węża!'], ['K', 'Znowu ten wąż. Ktoś daje potworom rozkazy.']] },
  { t: 'Bal Księżniczki Wioletki', open: [16, 8],
    king: [['W', 'Tatusiu, tatusiu! A mój bal? Obiecałeś!'], ['K', 'Prawda, Wioletko. {Zadbaj|Zadbajcie}, proszę, żeby nic nie zakłóciło balu w Złotym Zamku.'], ['K', 'Droga wiedzie przez Zarzecze do Złotej Doliny. {Zapytaj|Zapytajcie} po drodze sołtysa Złotkowa, czy jest spokojnie.']],
    goals: [{ k: 'talk', at: 'zlotkowo', say: [['B', 'Hi, hi! Goście od króla! Spokojnie? Skądże!'], ['B', 'W Złotej Dolinie grasują potwory, a sam król właśnie tamtędy jedzie na bal. {Ochroń|Ochrońcie} go!'], ['B', 'I {miej|miejcie} oko na gości w Złotym Zamku. Ktoś obcy wypytywał o koronę.']] },
      { k: 'win', at: 'dolina' }, { k: 'win', at: 'bal' }],
    end: [['W', 'Moja korona wróciła! To był najlepszy bal na świecie!'], ['H', 'Złodziej miał sakiewkę ze znakiem węża.'], ['K', 'Najpierw bandyci, teraz mój własny zamek. Robi się poważnie.']] },
  { t: 'Wiwerna nad sawanną', open: [27],
    king: [['K', 'Nad Sawannami Burz krąży Wiwerna. Koty z Mruczek boją się wyjść na słońce.'], ['K', '{Zgłoś się|Zgłoście się} tam do sołtysa. A ja objadę sawannę na białym koniu i dodam ludziom otuchy.']],
    goals: [{ k: 'talk', at: 'mruczki', say: [['B', 'Miau! Ciszej, bo usłyszy!'], ['B', 'Wiwerna poluje na każdego, kto jedzie konno. A król wybrał się przecież na koniu!'], ['B', '{Przepędź|Przepędźcie} hieny z sawanny i {jedź|jedźcie} za królem. Konie czekają.']] },
      { k: 'win', at: 'sawanny' }, { k: 'win', at: 'poscig' }],
    end: [['K', 'Uff! Tej jazdy nie zapomnę do końca życia. {Uratowano mnie dzięki tobie|Uratowano mnie dzięki wam}!'], ['H', 'Na szyi Wiwerny wisiał medalion z wężem.'], ['K', 'Za ratunek mianuję {cię|was} do Królewskiej Straży!']] },
  { t: 'Kości w kurhanach', open: [61],
    king: [['M', 'Wasza Królewska Mość, w Dolinie Kurhanów umarli wychodzą z grobów!'], ['K', 'Sołtys Chomiczówki pisał, że depczą mu zboże. {Porozmawiaj|Porozmawiajcie} z nim najpierw.']],
    goals: [{ k: 'talk', at: 'chomiczowka', say: [['B', 'Mam pełne policzki strachu!'], ['B', 'Lisz z Cmentarzyska budzi szkielety. A w Krypcie Smoka coś klekocze, wielkie jak stodoła.'], ['B', '{Uspokój|Uspokójcie} Dolinę Kurhanów, Cmentarzysko i kryptę. Damy {ci|wam} za to worek ziarna!']] },
      { k: 'win', at: 'kurhany' }, { k: 'win', at: 'cmentarzysko' }, { k: 'win', at: 'krypta' }],
    end: [['H', 'Lisz i Kościany Smok śpią na dobre. Lisz szeptał o swojej pani, która ma cztery ręce.'], ['K', 'Cztery ręce i znak węża… Kto to może być?']] },
  { t: 'Za Orlą Przełęczą', open: [64, 3, 67],
    king: [['K', 'Lisy z Lisiej Huty kują nam najlepsze miecze. Od miesiąca nie dotarł ani jeden wóz.'], ['K', 'Otwieram Orlą Przełęcz. {Idź|Idźcie} do Zagórskiego Lasu i {pomów|pomówcie} z burmistrzem Lisiej Huty.']],
    goals: [{ k: 'talk', at: 'lisiahuta', who: 'Burmistrz Rudzik', say: [['B', 'Chytry lis zawsze ma plan, ale na Guźca Dwa Kły planu nam brakło!'], ['B', 'Zajął Ruiny Zamku nad morzem i łupi nasze wozy. Jego świnie pilnują całego Słonecznego Wybrzeża.'], ['B', '{Przegoń|Przegońcie} je z plaży, a potem {rozpraw się|rozprawcie się} z Guźcem!']] },
      { k: 'win', at: 'slonce' }, { k: 'win', at: 'ruinyzamku' }],
    end: [['H', 'Guziec Dwa Kły pokonany. Wozy z Lisiej Huty znowu jadą.'], ['M', 'A z nimi nowe miecze dla straży! Na jednej ze skrzyń ktoś wypalił węża.']] },
  { t: 'Wiatr od morza', open: [74, 55, 17],
    king: [['K', 'Kretowie z Kretonii skarżą się na wichury, które zrywają dachy. To nie jest zwykła pogoda.'], ['K', '{Jedź|Jedźcie} przez Krecie Wzgórza do Kretowiska. Burmistrz już czeka.']],
    goals: [{ k: 'talk', at: 'kretowisko', who: 'Burmistrz Kretosław', say: [['B', 'Uszanowanie! Cylinder trzymam obiema rękami, tak wieje.'], ['B', 'To Arcymewa. Zagnieździła się na Krecim Wybrzeżu i dmucha, kiedy chce.'], ['B', '{Przepędź|Przepędźcie} mewy z Kretonii, a potem {ucisz|uciszcie} ich królową!']] },
      { k: 'win', at: 'kretonia' }, { k: 'win', at: 'wybrzeze' }],
    end: [['H', 'Arcymewa odleciała bez piór w ogonie. W gnieździe leżało zielone, wężowe jajo.'], ['K', 'Brr. Marszałku, proszę zamknąć je w najgłębszej piwnicy.']] },
  { t: 'Sieć w Jagódkowym Lesie', open: [51],
    king: [['W', 'Tatusiu, dlaczego nie ma jagodzianek?'], ['K', 'Bo Jagódkowy Las oplotła pajęczyna, kochanie. {Pomóż|Pomóżcie} owcom z Jagódkowa, sołtys powie, co i jak.']],
    goals: [{ k: 'talk', at: 'jagodkowo', say: [['B', 'Beee! To znaczy: dzień dobry!'], ['B', 'Pampa, wielka pajęczyca, oplotła nasze krzaki. Kto idzie po jagody, ten nie wraca.'], ['B', '{Oczyść|Oczyśćcie} las i {rozplącz|rozplączcie} Pajęczynę!']] },
      { k: 'win', at: 'jagodkowylas' }, { k: 'win', at: 'pajeczyna' }],
    end: [['W', 'Mniam! Jagodzianki wróciły!'], ['H', 'Pampa plotła z sieci wielki obraz: kobietę z ogonem węża.'], ['M', 'Pół kobieta, pół wąż… Czytałem o niej w starej księdze. Muszę ją odszukać.']] },
  { t: 'Zima, która nie mija', open: [23, 66],
    king: [['K', 'Z północy schodzi mróz. Barbarzyńcy to dumny lud, a mimo to proszą o pomoc.'], ['K', '{Ubierz się|Ubierzcie się} ciepło! Za Śnieżnymi Szczytami {znajdź|znajdźcie} ich wioskę i wodza.']],
    goals: [{ k: 'talk', at: 'barbarzyncy', who: 'Wódz Ragnar', say: [['B', 'Ha! Południowcy bez kożuchów! Odważni albo szaleni.'], ['B', 'Lodowy Smok zamroził jezioro, ryby i mojego dziadka. Dziadek już odtajał, ale jest zły.'], ['B', '{Pokaż|Pokażcie} siłę w Krainie Północy, a potem {idź|idźcie} na Lodowe Kolce, do jego gniazda.']] },
      { k: 'win', at: 'polnoc' }, { k: 'win', at: 'kolce' }],
    end: [['H', 'Lodowy Smok pokonany, śnieg już topnieje.'], ['M', 'A ja znalazłem księgę! Ta wężowa pani nazywa się Skorpena. Dawno temu zamknięto ją w kamiennej świątyni.'], ['K', 'I ktoś ją wypuścił…']] },
  { t: 'Golem spod Uldaharu', open: [50],
    king: [['M', 'Księga mówi, że Skorpenę uwięziono pięcioma kryształami. Leżały w zamku Uldahar.'], ['K', '{Sprawdź|Sprawdźcie}, czy jeszcze tam są. Borsuki z Borsukowa-Zdroju znają stare przejścia. {Zapytaj|Zapytajcie} ich sołtysa.']],
    goals: [{ k: 'talk', at: 'borsukowo', say: [['B', 'Szklankę wody zdrojowej? Nie? No to do rzeczy.'], ['B', 'Pod Ruinami Uldaharu chodzi Magiczny Golem. Od jego kroków mętnieją nam źródła.'], ['B', 'Do ruin idzie się przez Stary Las. {Zbierz|Zbierzcie} kryształy, a przejście samo się otworzy.']] },
      { k: 'win', at: 'brzozowylas' }, { k: 'win', at: 'podziemia', t: 'Zejdźcie pod Ruiny Uldahar i pokonajcie Magicznego Golema' }],
    end: [['H', 'Golem rozbity, ale kryształy były już puste. Ich moc ktoś zabrał na południe.'], ['K', 'Na południe? Tam jest tylko pustynia.']] },
  { t: 'Skarb pustyni', open: [10],
    king: [['K', 'Otwieram drogę do Czerwonych Piasków. W Castelvetrano rządzi mądry wezyr.'], ['K', '{Zapytaj|Zapytajcie} go o moc kryształów. I {weź|weźcie} dużo wody!']],
    goals: [{ k: 'talk', at: 'castelvetrano', who: 'Wezyr Jaszczur', say: [['B', 'Niech słońce {ci|wam} sprzyja, {gościu|goście}!'], ['B', 'Widziałem karawanę ze skrzynią, która świeciła na zielono. Poszła do Oazy.'], ['B', 'Pilnuje jej Dżinn. A w Jaskini Skarbów śpi Pradawny Wąż, sługa Skorpeny. {Pokonaj|Pokonajcie} obu!']] },
      { k: 'win', at: 'piaski' }, { k: 'win', at: 'oaza' }, { k: 'win', at: 'jaskinia' }],
    end: [['H', 'Dżinn i Pradawny Wąż pokonani. Skrzynia odpłynęła jednak statkiem z Cezarei!'], ['K', 'Zatem trzeba nam okrętu.']] },
  { t: 'Potwór z głębin', open: [53, 33, 70, 79, 81],
    king: [['K', 'Cezarea ma najlepszych żeglarzy, ale jej port zajęli bandyci.'], ['K', '{Odbij|Odbijcie} port, a burmistrz na pewno da {ci|wam} statek.']],
    goals: [{ k: 'win', at: 'port', t: 'Odbijcie port w Cezarei' }, { k: 'talk', at: 'cezarea', who: 'Burmistrz Wydra', say: [['B', 'Port wolny! Statek jest {twój|wasz}, z żaglami i sucharami.'], ['B', 'Tylko uwaga: na Morzu Księżycowym grasują Morskie Szczury, a w Głębinie czeka Kraken.'], ['B', 'To on zabrał skrzynię na dno. Pomyślnych wiatrów!']] },
      { k: 'win', at: 'morze' }, { k: 'win', at: 'glebina' }],
    end: [['H', 'Kraken pokonany, ale skrzynia była już pusta. Skorpena odzyskała swoją moc.'], ['M', 'Wasza Królewska Mość! Dym na horyzoncie! Wielka armia idzie na nasz zamek!']] },
  { t: 'Oblężenie Królewskiego Zamku', open: [],
    king: [['K', 'Skorpena uderza prosto w serce królestwa. Nie oddamy jej tego zamku!'], ['K', 'Najpierw {przegoń|przegońcie} jej zwiadowców z Zarzecza. A potem {wróć|wróćcie} na mury.'], ['M', 'Żołnierze czekają na dziedzińcu. {Zabierz|Zabierzcie} ich ze sobą na posterunki!']],
    goals: [{ k: 'win', at: 'rzeczka' }, { k: 'win', at: 'zamek', t: 'Obrońcie Królewski Zamek', news: [['G', 'Wrogowie stoją pod murami Królewskiego Zamku!'], ['G', 'Drabiny już idą w górę. {Biegnij|Biegnijcie} bronić flagi!']] }],
    end: [['K', 'Flaga wciąż powiewa! Tego dnia nie zapomni nikt w królestwie.'], ['H', 'Jeńcy mówią, że Skorpena wysłała sługi do starych grobowców. Szukają tam broni.']] },
  { t: 'Grobowce Mubii', open: [85],
    king: [['K', 'Nie możemy jej na to pozwolić. {Rusz|Ruszcie} do Mubii, za rzekę Mil.'], ['K', 'Jaszczurki z portu Selinunte handlują z Mubią od wieków. {Zapytaj|Zapytajcie} ich sołtysa o drogę.']],
    goals: [{ k: 'talk', at: 'selinunte', say: [['B', 'Te kolumny pamiętają czasy faraonów. A ostatnio znowu drżą!'], ['B', 'W Piramidzie obudził się Faraon, a w Mastabie Złoty Golem. Słuchają kogoś, kto syczy.'], ['B', 'Przez Castelvetrano i rzekę Mil {trafisz|traficie} prosto do Mubii. Powodzenia!']] },
      { k: 'win', at: 'mubia' }, { k: 'win', at: 'mastaba' }, { k: 'win', at: 'piramida' }],
    end: [['H', 'Faraon i Złoty Golem pokonani. Na ścianie Piramidy była mapa: kamienna świątynia stoi na szczycie góry w Egalii.'], ['M', 'Na północ od Skalnego Gniazda! Żaden zwiadowca stamtąd nie wrócił.']] },
  { t: 'Skorpena', open: [65, 88, 89, 90],
    king: [['K', 'A więc wiemy, gdzie jest Skorpena. To najtrudniejsza wyprawa ze wszystkich.'], ['K', 'Orły ze Skalnego Gniazda pokażą {ci|wam} podniebny szlak. {Porozmawiaj|Porozmawiajcie} z ich burmistrzem.'], ['W', '{Wróć|Wróćcie} cało! Upiekę jagodzianki.']],
    goals: [{ k: 'talk', at: 'orlegniazdo', who: 'Burmistrz Orzeł', say: [['B', 'Skalne Gniazdo wita bohaterów, o których śpiewa całe królestwo.'], ['B', 'Do świątyni nie ma ścieżki. Damy {ci|wam} latawce. Nad Orlą Percią czuwa Zielony Smok.'], ['B', '{Oczyść|Oczyśćcie} Egalię, {przeleć|przelećcie} nad granią i {zakończ|zakończcie} to raz na zawsze!']] },
      { k: 'win', at: 'egalia' }, { k: 'win', at: 'orlaperc' }, { k: 'win', at: 'swiatynia' }],
    end: [['H', 'Skorpena pokonana! Potwory już nie mają komu służyć.'], ['K', 'Królestwo jest wolne! Marszałku, proszę zagrać na trąbach!'], ['M', 'Niech żyje #! Hip, hip…'], ['W', 'HURRA! Jagodzianki dla wszystkich!'],
      ['K', '{Mianuję cię Obrońcą Królestwa|Mianuję was Obrońcami Królestwa}. Wszystkie drogi stoją przed {tobą|wami} otworem.']] }
];
var KING_LAST = ['Dzięki {tobie|wam} w królestwie panuje spokój. Wszystkie krainy są otwarte!', 'Sołtysi mają jeszcze niejedno zadanie, a Bóbr Benjamin puste stojaki w warsztacie.', 'Drzwi mojego zamku są dla {ciebie|was} zawsze otwarte.'];
var VIOLA_SAY = ['Jak dorosnę, też pójdę na wyprawę!', 'Tatuś mówi, że Marszałek chrapie w zbroi.', 'Czy smoki lubią jagodzianki?', 'Mój pies potrafi salutować!'];

function storyOver() { return !!story && story.ch >= CHAPTERS.length; }
function goalKey(g) { return g.at === '@' ? story.v : g.at; }
function storyGoal() { // co teraz trzeba zrobić; k 'king' = wrócić do króla, 'end' = opowieść skończona
  if (!story) return null;
  if (storyOver()) return { k: 'end' };
  return story.ch >= 0 && CHAPTERS[story.ch].goals[story.g] || { k: 'king' };
}
function goalNo() { var g = storyGoal(); return !g || g.k === 'end' ? 0 : g.k === 'king' ? KING_AT : atOf(stageNo(goalKey(g))); } // miejsce na mapie, dokąd trzeba iść
function goalText() {
  var g = storyGoal(), n, S, B; if (!g) return '';
  if (g.k === 'end') return 'Królestwo ocalone! Wszystkie krainy są otwarte';
  if (g.k === 'king') return story.ch < 0 ? 'Przedstawcie się Królowi Raulowi Ojro' : 'Wróćcie do Króla Raula Ojro w Królewskim Zamku';
  n = stageNo(goalKey(g)); S = STAGES[n]; B = STAGES[lastOf(n)].boss;
  if (g.k === 'talk') return raided(n) ? 'Uratujcie najpierw: ' + S.L.name : (S.L.settle ? 'Porozmawiajcie z sołtysem: ' : g.at === 'kumaki' ? 'Porozmawiajcie z Arcykapłanem: ' : 'Porozmawiajcie z burmistrzem: ') + S.L.name;
  if (g.t) return g.t;
  if (g.at === 'laki') return 'Ukończcie szkolenie na Królewskich Łąkach';
  if (S.L.settle) return 'Uratujcie wioskę ' + S.L.name;
  if (g.at === 'jeleniowo') return 'Uratujcie Jeleniowo przed bandytami';
  if (g.at === 'bal') return 'Dopilnujcie balu w Złotym Zamku';
  return B ? 'Pokonajcie bossa: ' + BOSS_NAMES[B] + ' (' + S.L.name + ')' : 'Oczyśćcie krainę ' + S.L.name;
}
function storyOpen(n) { // czy król otworzył już tę krainę albo lokację (n: miejsce na mapie)
  var i, k, O; n = atOf(n);
  if (!story || storyOver() || n === KING_AT) return true;
  for (i = 0; i <= Math.max(0, story.ch); i++) for (O = CHAPTERS[i].open, k = 0; k < O.length; k++) if (O[k] === n || O[k] === rootOf(n) && !LATE[n]) return true;
  return false;
}
function storyText(t) { // imiona, nazwa wioski i liczba graczy
  var P = players.filter(function (p) { return !p.auto && !p.cpu; }), N = P.map(function (p) { return p.hero.short; });
  t = t.replace(/\{([^|}]*)\|([^}]*)\}/g, function (m, a, b) { return P.length > 1 ? b : a; });
  return t.replace(/#/g, N.length > 1 ? N.slice(0, -1).join(', ') + ' i ' + N[N.length - 1] : N[0] || 'nasz bohater').replace(/@/g, STAGES[stageNo(story && story.v || 'wioska')].L.name);
}
function saveProgress() { // opowieść i wolna wyprawa mają osobne zapisy
  if (story) { SAVES.story = { ch: story.ch, g: story.g, v: story.v, done: done }; saveSetting('jeleniowo_fabula', JSON.stringify(SAVES.story)); }
  else { SAVES.free = done; saveSetting('jeleniowo_done', JSON.stringify(done)); }
}
function loadStory(str) { // z localStorage; zepsuty zapis = nie ma opowieści
  var o = null;
  try { o = JSON.parse(str); } catch (e) {}
  if (!o || typeof o !== 'object' || typeof o.ch !== 'number' || o.ch % 1 || o.ch < -1 || o.ch > CHAPTERS.length || typeof o.g !== 'number' || o.g % 1 || o.g < 0 || !stageNo(o.v)) return;
  SAVES.story = { ch: o.ch, g: o.ch < 0 || o.ch >= CHAPTERS.length ? 0 : Math.min(o.g, CHAPTERS[o.ch].goals.length), v: o.v, done: cleanDone(o.done) };
}
function storySkip() { // spełnione cele (także wcześniej) odpadają; true = coś się zmieniło
  var g, was = story.g;
  while ((g = storyGoal()).k === 'win' && done[goalKey(g)] !== undefined) story.g++;
  return story.g !== was;
}
function storyWin() { if (story && story.ch >= 0 && storySkip()) story.n = 1; } // po wygranej; goniec odezwie się na mapie
// --- rozmowy: okno na dole ekranu, X pokazuje cały tekst, a potem następną kwestię. scene: { L: [[kto, tekst]], i, t, then: co po rozmowie, who, k: imię i gatunek burmistrza }
var SCENE_CPS = 46;
function startScene(L, then, who, k) { scene = { L: L.map(function (q) { return [q[0], storyText(q[1])]; }), i: 0, t: 0, then: then || '', who: who || '', k: k || 0 }; for (var i = 0; i < players.length; i++) { players[i].moving = false; players[i].charge = 0; players[i].askT = 0; } SND.select(); }
function updateScene(dt, skip) {
  var go = false, S = scene, then = S.then, had;
  S.t += dt;
  eachSource(function (s) { if (playerBySrc(s.id) && pressed(s, 'atk') && (skip || []).indexOf(s.id) < 0) go = true; });
  if (!go || S.t < 0.15) return;
  if (S.t * SCENE_CPS < S.L[S.i][1].length) { S.t = 99; return; }
  if (S.i < S.L.length - 1) { S.i++; S.t = 0; SND.select(); return; }
  scene = null;
  for (var i = 0; i < players.length; i++) players[i].atkCd = Math.max(players[i].atkCd, 0.3);
  if (!story || !then) return;
  if (then === 'king') { // następny rozdział
    story.ch++; story.g = 0; story.n = 0; storySkip(); saveProgress(); SND.clear();
    if (storyOver()) showBanner('KRÓLESTWO OCALONE!', 'Koniec opowieści', 'Wszystkie krainy są już otwarte.');
    else showBanner('ROZDZIAŁ ' + (story.ch + 1), CHAPTERS[story.ch].t, goalText());
    banner.t = 4;
  } else if (then === 'mayor') {
    story.g++; had = storySkip(); saveProgress(); SND.clear();
    if (had && storyGoal().k === 'king') startScene([['B', 'Zaraz… to już zrobione? Ale tempo! Dziękujemy!']], '', S.who, S.k);
  }
}
function storyNews() { // goniec na mapie: nowe wieści po wygranej
  if (!story || !story.n) return;
  var g = storyGoal(); story.n = 0;
  if (g.k === 'king') startScene([['G', 'Wspaniała robota! Król chce o wszystkim usłyszeć. {Wracaj|Wracajcie} do Sali Tronowej w Królewskim Zamku.']]);
  else if (g.news) startScene(g.news);
}
function kingTalk() {
  var g = storyGoal(), C = CHAPTERS[story.ch], N = CHAPTERS[story.ch + 1];
  if (g.k === 'end') startScene([['K', pick(KING_LAST)]]);
  else if (g.k !== 'king') startScene([['K', '{Pamiętaj|Pamiętajcie} o zadaniu!'], ['K', goalText() + '.']]);
  else startScene((C ? C.end : []).concat(N ? N.king : []), 'king');
}
// --- sołtysi i burmistrzowie: w opowieści to oni mówią, kogo trzeba pokonać. W miastach burmistrz stoi przy rynku (M.mayor)
function mayorGoal() { var g = storyGoal(); return g && g.k === 'talk' && atOf(landNo) === atOf(stageNo(goalKey(g))) ? g : null; }
function mayorSpot() { return story && land.home && CITY.mayor || null; }
function mayorName() { var i, j, G; for (i = 0; i < CHAPTERS.length; i++) for (G = CHAPTERS[i].goals, j = 0; j < G.length; j++) if (G[j].who && G[j].at === STAGES[landNo].key) return G[j].who; return 'Burmistrz'; }
function mayorKind() { return CITY === KUMAKI ? 17 : CITY.folk[0][0]; } // w Kumakach rządzi Arcykapłan Aksolotl
function nearMayor(p) { var m = mayorSpot(); return !!m && !p.shop && dist2(p.x, p.y, m.x, m.y) < 72 * 72; }
function mayorTalk() {
  var g = mayorGoal(), T = land.settle ? SETTLERS[land.settle] : null, who = T ? 'Sołtys, ' + land.name : mayorName(), k = T ? T.k || 0 : mayorKind();
  if (g) startScene(g.say, 'mayor', who, k);
  else startScene([['B', 'Witam w naszym mieście! ' + (storyOver() ? 'Dla {ciebie|was} zawsze jest tu miejsce przy stole.' : 'Karczma, kuźnia i krawiec stoją otworem.')]], '', who, k);
}
(function () { // miejsce burmistrza w każdym mieście: blisko rynku, ale nie na niczym
  STAGES.forEach(function (s, n) {
    var M = s && s.L.map, O, k, x, y; if (!M || !s.L.home || n === HOME_NO || n === DAY_NO) return;
    O = M.houses.concat(M.props);
    for (k = 0; k < 60 && !M.mayor; k++) {
      x = M.plaza.x + Math.cos(k * 0.7 + 0.4) * (95 + k * 3); y = M.plaza.y - 20 + Math.sin(k * 0.7 + 0.4) * (60 + k * 2);
      if (!O.some(function (o) { return o.w ? Math.abs(o.x - x) < o.w / 2 + 34 && Math.abs(o.y - y) < o.h / 2 + 34 : dist2(o.x, o.y, x, y) < Math.pow((o.r || 14) + 40, 2); })) M.mayor = { x: x, y: y };
    }
    if (!M.mayor) M.mayor = { x: M.spawn.x + 90, y: M.spawn.y + 10 };
  });
})();
// --- Sala Tronowa (kraina z quest 'throne'): król na tronie, Marszałek i Księżniczka Wioletka obok, drzwi na dole prowadzą na mapę
var THRONE_FOLK = { king: [480, 190], marshal: [625, 222], viola: [345, 205] };
function makeThrone() { return { t: 0, met: false }; }
function throneNear(p) { var k, a, best = '', bd = 80 * 80, d; for (k in THRONE_FOLK) { a = THRONE_FOLK[k]; d = dist2(p.x, p.y, a[0], a[1] + 20); if (d < bd) { bd = d; best = k; } } return best; }
function throneStep(q, dt) {
  var i, p, k; q.t += dt;
  if (story && story.ch < 0 && !q.met && q.t > 0.9) { q.met = true; for (i = 0; i < players.length; i++) players[i].face = -Math.PI / 2; kingTalk(); return; } // pierwsze spotkanie zaczyna Marszałek
  for (i = 0; i < players.length; i++) {
    p = players[i]; if (p.cpu) continue;
    if (q.t > 1.2 && p.y > ARENA.y1 - p.r - 5 && Math.abs(p.x - W / 2) < 52) { SND.creak(); goToMap(KING_AT, true); return; }
    k = throneNear(p); if (!k || !pressed(sources[p.src], 'atk')) continue;
    p.face = Math.atan2(THRONE_FOLK[k][1] - p.y, THRONE_FOLK[k][0] - p.x);
    if (!story) startScene([['K', 'Witam w moim zamku!']]);
    else if (k === 'king') kingTalk();
    else if (k === 'viola') startScene([['W', pick(VIOLA_SAY)]]);
    else startScene([['M', storyGoal().k === 'king' ? 'Król czeka na relację. Proszę podejść do tronu!' : 'Rozkaz jest jasny. ' + goalText() + '!']]);
    return;
  }
}
QUESTS.throne = { make: makeThrone, step: throneStep, hands: function () { return true; }, clamp: function (o) { o.y = Math.max(o.y, 214); }, spot: function (p) { return [W / 2 + [-28, 28, -76, 76][p.slot], 452]; }, start: ['SALA TRONOWA', ''], end: function () { return ['', '', 0]; } };
// --- menu na początku gry: state 'title' (kontynuacja, nowa gra, wolna wyprawa) i 'pick' (wybór bohatera)
var PICK_COLS = 5;
function openTitle() {
  if (state === 'pick' || state === 'title') menu = null; else saveProgress();
  story = null; done = {}; raids = []; dropMates(); goHome();
  menu = { opts: [], sel: 0, ask: false, info: '', picks: [], t: 0 };
  if (SAVES.story) { menu.opts.push('cont'); menu.info = SAVES.story.ch >= CHAPTERS.length ? 'opowieść ukończona' : SAVES.story.ch < 0 ? 'przed pierwszym spotkaniem z królem' : 'Rozdział ' + (SAVES.story.ch + 1) + ': ' + CHAPTERS[SAVES.story.ch].t; }
  menu.opts.push('new');
  for (var k in SAVES.free) { menu.opts.push('free'); break; } // dawny zapis: wszystkie krainy otwarte
  state = 'title';
}
function menuDir(s) { // ruch gałki albo krzyżaka o jeden krok: [w bok, w pionie]
  var x = s.mx > 0.5 ? 1 : s.mx < -0.5 ? -1 : 0, y = s.my > 0.5 ? 1 : s.my < -0.5 ? -1 : 0, o = [x !== s.heldX ? x : 0, y !== s.heldY ? y : 0];
  s.heldX = x; s.heldY = y; return o;
}
function updateTitle(dt) {
  FX.tick(dt); updateFolk(dt);
  eachSource(function (s) {
    if (state !== 'title') return;
    var d = menuDir(s), M = menu, n = M.opts.length;
    if (d[1] && !M.ask) { M.sel = (M.sel + d[1] + n) % n; SND.select(); }
    if (M.ask && pressed(s, 'dash')) { M.ask = false; SND.select(); return; }
    if (!pressed(s, 'atk')) return;
    var o = M.opts[M.sel];
    if (o === 'new') {
      if (SAVES.story && !M.ask) { M.ask = true; SND.select(); return; } // druga opowieść zastąpi pierwszą
      M.ask = false; M.picks = []; M.t = 0; state = 'pick'; addPick(s); SND.join();
    } else resumeGame(o === 'cont', s);
  });
}
function resumeGame(tale, s) {
  var S = SAVES.story, k; menu = null; done = {}; story = null;
  if (tale) story = { ch: S.ch, g: S.g, v: S.v, n: 0 };
  for (k in (tale ? S.done : SAVES.free)) done[k] = (tale ? S.done : SAVES.free)[k];
  if (story && story.ch >= 0) storySkip();
  goHome(); joinHome(s); SND.join();
}
function pickTaken(h, me) { return menu.picks.some(function (q) { return q !== me && q.ok && q.h === h; }); }
function addPick(s) {
  if (menu.picks.length >= 4) return;
  var h = (menu.picks.length * 1) % HEROES.length; while (pickTaken(h)) h = (h + 1) % HEROES.length;
  menu.picks.push({ src: s.id, h: h, ok: false }); s.heldX = s.heldY = 0;
}
function updatePick(dt) {
  FX.tick(dt); var P = menu.picks, N = HEROES.length, i, s;
  for (i = P.length - 1; i >= 0; i--) { s = sources[P[i].src]; if (!s || !s.connected) P.splice(i, 1); }
  eachSource(function (q) {
    if (state !== 'pick') return;
    var me = null, d, x, y; P.forEach(function (o) { if (o.src === q.id) me = o; });
    if (!me) { if (pressed(q, 'atk')) { addPick(q); SND.join(); } return; }
    d = menuDir(q);
    if (!me.ok && (d[0] || d[1])) { x = (me.h % PICK_COLS + d[0] + PICK_COLS) % PICK_COLS; y = Math.floor(me.h / PICK_COLS) + d[1]; i = Math.ceil(N / PICK_COLS); me.h = Math.min(N - 1, (y + i) % i * PICK_COLS + x); SND.select(); }
    if (pressed(q, 'atk') && !me.ok) { if (pickTaken(me.h, me)) SND.block(); else { me.ok = true; SND.join(); } }
    else if (pressed(q, 'dash')) { if (me.ok) me.ok = false; else { P.splice(P.indexOf(me), 1); if (!P.length) openTitle(); } SND.select(); }
  });
  if (state !== 'pick') return;
  if (!P.length) { openTitle(); return; }
  menu.t = P.every(function (o) { return o.ok; }) ? menu.t + dt : 0;
  if (menu.t > 1.1) beginStory(P);
}
function beginStory(P) { // nowa gra: czysty zapis i prosto do Sali Tronowej
  var i, q; menu = null; done = {}; raids = []; players = []; folk = []; restoreDiff();
  story = { ch: -1, g: 0, v: pick(['wioska', 'chomiczowka']), n: 0 };
  state = 'play'; waveState = 'travel'; // jeszcze bez krainy: nowi gracze nie dokładają wrogów
  for (i = 0; i < P.length; i++) { q = { src: P[i].src, slot: i }; gearBook[gearKey(q)] = { h: P[i].h, w: -1, s: -1, f: -1, c: i }; q = addPlayer(P[i].src); if (q) saveGear(q); }
  saveProgress(); enterStage(TRON_NO); beginStage();
}

var CONST_ROOTS = [THRONEROOM_LAND, FLY_VALE_LAND, FLY_RIDGE_LAND, FLY_CLOUD_LAND, ORLA_LAND, TEMPLE_PATH_LAND, TEMPLE_GATE_LAND, TEMPLE_HALL_LAND, TEMPLE_LAND, MUBIA_LAND, PYRAMID_GATE_LAND, PYRAMID_LAND, STONES_LAND, GORGE_LAND, MASTABA_GATE_LAND,
  ARENA, COLORS, HEROES, ETYPES, BOSS_NAMES, DIFF, GULL_OF, INSECT_OF, LANDS, ROAD_LAND, NIGHT_LANDS, FIRE_LANDS, REDWALL_LAND, REDYARD_LAND, REDKEEP_LAND, THRONE_LAND, WEBWOOD_LAND, JAGODKOWO_LAND, TUNNEL_LAND, CELLAR_LAND, STAIRS_LAND, WEB_LAND, PIKE_LAND,
  MAJORKA_LAND, PICAFORT_LAND, SELINUNTE_LAND, JELENIOWO_LAND, JELENIOWO, STARSEA_LAND, MOLEHILL_LAND, GRABNO_LAND, HAMSTER_LAND, RABBIT_LAND, MICE_LAND, VIL_OBS, BATTLE_LAND, VILLAGE_LAND, RUINCASTLE_LAND, RUINS_LAND, CASTLE_LAND, TERRAIN_SLOW,
  NORTH_LAND, SUN_LAND, MRUCZKI_LAND, BORSUKOWO_LAND, GULLROCK_LAND, BIALA_LAND, BIALA, SWINIARY_LAND, SZPAKOWO_LAND, LESNOWO_LAND, ZLOTKOWO_LAND, KURHAN_LAND, CEMETERY_LAND, CRYPT_LAND, EGALIA_LAND, EYRIE_LAND, DEERWOOD_LAND, DUKE_LAND, KRET_LAND, CEZAREA_LAND, CEZAREA, GOLC_LAND, GOLCOWKA, DESERT_OF, DESERT_LAND, OASIS_LAND, CANYON_LAND, CAVE_LAND, TOWN_LAND, TOWN, HOME_LAND, HOME, SANDS_LAND, FOXTOWN_LAND, BARBAR_LAND, MOLETOWN_LAND, KUMAKI_LAND, ROJ_LAND, SHROOM_LAND, WITCH_LAND, BIRCH_LAND, BERRYWOOD_LAND, SAVANNA_LAND, CHASE_LAND, UNDER_LAND,
  MINE_LAND, PORT_LAND, VOYAGE_LAND, DEEP_LAND, ULDAHAR_LAND, MINE, PORT, ULDAHAR, CASTLE,
  PEAKS_LAND, WINTER_LAND, LAKE_LAND, SPIKES_LAND
];
var constList = null;
function constObjs() { // stałe obiekty (do 3 poziomów w głąb), zawsze w tej samej kolejności
  if (constList) return constList;
  constList = [];
  function add(o, depth) {
    if (!o || typeof o !== 'object' || constList.indexOf(o) >= 0) return;
    constList.push(o);
    if (depth >= 3) return;
    for (var k in o) if (o.hasOwnProperty(k)) add(o[k], depth + 1);
  }
  for (var i = 0; i < CONST_ROOTS.length; i++) add(CONST_ROOTS[i], 0);
  return constList;
}
// Wersja paczki: gospodarz i gość muszą mieć tę samą wersję gry
function syncVersion() { return SYNC_VARS.join(',').length + '.' + constObjs().length + '.14'; } // ostatnia liczba: układ miast (rośnie, gdy zmieniają się miejsca na planszy)
function encodeState() {
  var consts = constObjs(), seen = [], st = getSyncState(), out = {}, k;
  function enc(v) {
    if (typeof v === 'number') return v % 1 === 0 ? v : Math.round(v * 100) / 100;
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if (v.mix) return { $h: v.mix }; // bohater z wybraną bronią: sama nazwa mieszanki
    var i = consts.indexOf(v);
    if (i >= 0) return { $c: i };
    i = seen.indexOf(v);
    if (i >= 0) return { $r: i };
    seen.push(v);
    var r, e;
    if (Object.prototype.toString.call(v) === '[object Array]') { r = []; for (i = 0; i < v.length; i++) r.push(enc(v[i])); }
    else { r = {}; for (var key in v) if (v.hasOwnProperty(key)) { e = enc(v[key]); if (e !== undefined) r[key] = e; } }
    return r;
  }
  for (k in st) if (st.hasOwnProperty(k)) out[k] = enc(st[k]);
  return out;
}
function decodeState(d) {
  var consts = constObjs(), seen = [], st = {}, k;
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v.$h) { var hm = String(v.$h).split(','); return mixHero(+hm[0], +hm[1], +hm[2]); }
    if (v.$c !== undefined) return consts[v.$c];
    if (v.$r !== undefined) return seen[v.$r];
    var r, i;
    if (Object.prototype.toString.call(v) === '[object Array]') { r = []; seen.push(r); for (i = 0; i < v.length; i++) r.push(dec(v[i])); }
    else { r = {}; seen.push(r); for (var key in v) if (v.hasOwnProperty(key)) r[key] = dec(v[key]); }
    return r;
  }
  for (k in d) if (d.hasOwnProperty(k)) st[k] = dec(d[k]);
  setSyncState(st);
}
