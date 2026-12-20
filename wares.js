// KWREDi Games: everything the shop sells, and how it looks. Costumes, weapons, friends, trails, decorations and boosters.
// All of it is paid for with the keys a player earns by playing; nothing here costs real money.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

// ================= The catalogue =================
// x: a Christmas item (it can still be used all year). d: one short line shown in the shop.
const MORE_LOOKS = [
  { k: 'cap',       en: 'Street Cap',     ar: 'الكاب',          cost: 50,   d: ['Cool from every angle', 'ستايل من كل ناحية'] },
  { k: 'fez',       en: 'Pasha Fez',      ar: 'طربوش الباشا',   cost: 70,   d: ['At your service, Pasha', 'تحت أمرك يا باشا'] },
  { k: 'chef',      en: 'Chef',           ar: 'الشيف',          cost: 90,   d: ['The kitchen is ready', 'المطبخ جاهز'] },
  { k: 'elf',       en: 'Elf',            ar: 'القزم',          cost: 100,  x: 1, d: ["Santa's best helper", 'مساعد بابا نويل'] },
  { k: 'scarf',     en: 'Football Fan',   ar: 'مشجع الكورة',    cost: 110,  d: ['Goooal!', 'جوووون!'] },
  { k: 'antlers',   en: 'Reindeer',       ar: 'الرنة',          cost: 130,  x: 1, d: ['With a shiny red nose', 'بمناخير حمرا بتلمع'] },
  { k: 'cowboy',    en: 'Cowboy',         ar: 'الكاوبوي',       cost: 150,  d: ['The fastest broker in town', 'أسرع بروكر في البلد'] },
  { k: 'detective', en: 'Detective',      ar: 'المحقق',         cost: 170,  d: ['Finds any home', 'بيلاقي أي بيت'] },
  { k: 'float',     en: 'Sahel Summer',   ar: 'صيف الساحل',     cost: 190,  d: ['Ready for the beach', 'جاهز للبحر'] },
  { k: 'snowman',   en: 'Snowman',        ar: 'رجل التلج',      cost: 210,  x: 1, d: ['He never melts', 'عمره ما بيسيح'] },
  { k: 'pirate',    en: 'Pirate',         ar: 'القرصان',        cost: 230,  d: ['All the keys are mine!', 'كل المفاتيح بتاعتي!'] },
  { k: 'ninja',     en: 'Ninja',          ar: 'النينجا',        cost: 260,  d: ['You never saw him', 'ولا حد شافه'] },
  { k: 'viking',    en: 'Viking',         ar: 'الفايكنج',       cost: 290,  d: ['Ghosts run from him', 'الأشباح بتهرب منه'] },
  { k: 'wizard',    en: 'Wizard',         ar: 'الساحر',         cost: 320,  d: ['Homes appear like magic', 'بيوت بتظهر بالسحر'] },
  { k: 'hero',      en: 'Super KWREDi',   ar: 'سوبر ريدي',      cost: 360,  d: ['Cape and mask included', 'بالعباية والماسك'] },
  { k: 'robot',     en: 'Robot',          ar: 'الروبوت',        cost: 420,  d: ['Beep boop. Home found.', 'بيب بوب. لقيت البيت.'] },
  { k: 'unicorn',   en: 'Unicorn',        ar: 'اليونيكورن',     cost: 480,  d: ['Rainbow power', 'قوة قوس قزح'] },
  { k: 'pharaoh',   en: 'Pharaoh',        ar: 'الفرعون',        cost: 550,  d: ['King of the towers', 'ملك الأبراج'] },
  { k: 'astro',     en: 'Astronaut',      ar: 'رائد الفضاء',    cost: 650,  d: ['For very tall towers', 'للأبراج العالية قوي'] },
  { k: 'gold',      en: 'Golden KWREDi',  ar: 'ريدي الدهبي',    cost: 1200, d: ['The rarest look of all', 'أندر لوك في اللعبة'] },
];
const MORE_WEAPONS = [
  { k: 'slipper', e: '🩴', color: '#4fd1c5', cost: 120, en: 'Flying Slipper',   ar: 'الشبشب الطاير',   d: ['Bounces on to a second ghost', 'بينط على شبح تاني'] },
  { k: 'snow',    e: '❄️', color: '#bfe9ff', cost: 150, x: 1, en: 'Snowball Blaster', ar: 'مدفع التلج', d: ['Freezes the ghosts around the hit', 'بيجمّد الأشباح اللي حوالين الضربة'] },
  { k: 'pan',     e: '🍳', color: '#c9ced8', cost: 190, en: "Grandma's Pan",    ar: 'طاسة تيتة',       d: ['Every 5 ghosts give you a heart', 'كل ٥ أشباح بقلب'] },
  { k: 'rocket',  e: '🎆', color: '#ff7a3d', cost: 240, en: 'Firework Rocket',  ar: 'صاروخ الألعاب النارية', d: ['The biggest blast of all', 'أكبر انفجار في اللعبة'] },
  { k: 'wand',    e: '🪄', color: '#c79bff', cost: 300, en: 'Key Wand',         ar: 'عصاية المفاتيح',  d: ['Turns ghosts into 5 more keys each', 'كل شبح بيبقى ٥ مفاتيح زيادة'] },
  { k: 'thunder', e: '🔨', color: '#ffe45c', cost: 380, en: 'Thunder Hammer',   ar: 'شاكوش الرعد',     d: ['Lightning jumps to 3 more ghosts', 'البرق بينط على ٣ أشباح كمان'] },
  { k: 'laser',   e: '🔴', color: '#ff4d6d', cost: 480, en: 'Key Laser',        ar: 'ليزر المفاتيح',   d: ['Fires by itself, again and again', 'بيضرب لوحده مرة ورا مرة'] },
];
// Key Maze numbers for the new weapons: cd frames between shots, rng tiles, dmg hits, sp speed, splash pixels, chain ghosts.
const MORE_WPN = {
  slipper: { cd: 30, rng: 4.6, dmg: 1, sp: 8.5, chain: 1 }, snow: { cd: 32, rng: 4.3, dmg: 0.9, sp: 8, ice: 80 }, pan: { cd: 26, rng: 3.4, dmg: 1.3, sp: 9 },
  rocket: { cd: 46, rng: 5, dmg: 1.6, sp: 6.5, splash: 110 }, wand: { cd: 30, rng: 4.6, dmg: 1.1, sp: 8 }, thunder: { cd: 44, rng: 4.6, dmg: 1.2, beam: true, chain: 3 }, laser: { cd: 30, rng: 6, dmg: 1.3, beam: true },
};
const FRIENDS = [
  { k: 'cat',     en: 'Mishmish the Cat', ar: 'مشمش القط',       cost: 120, keys: 3 },
  { k: 'dog',     en: 'Biscuit the Dog',  ar: 'بسكوت الكلب',     cost: 160, keys: 4 },
  { k: 'parrot',  en: 'Koko the Parrot',  ar: 'كوكو الببغاء',    cost: 210, keys: 5 },
  { k: 'penguin', en: 'Penguin',          ar: 'البطريق',         cost: 250, keys: 6, x: 1 },
  { k: 'boo',     en: 'Baby Ghost',       ar: 'الشبح الصغير',    cost: 320, keys: 7 },
  { k: 'camel',   en: 'Camel',            ar: 'الجمل',           cost: 400, keys: 9 },
  { k: 'drone',   en: 'Key Drone',        ar: 'درون المفاتيح',   cost: 500, keys: 11 },
  { k: 'dragon',  en: 'Baby Dragon',      ar: 'التنين الصغير',   cost: 700, keys: 15 },
];
const TRAILS = [
  { k: 'sparkle', en: 'Sparkles',   ar: 'لمعان',       cost: 50 },
  { k: 'hearts',  en: 'Hearts',     ar: 'قلوب',        cost: 70 },
  { k: 'notes',   en: 'Music',      ar: 'مزيكا',       cost: 90 },
  { k: 'flakes',  en: 'Snowflakes', ar: 'ندف التلج',   cost: 110, x: 1 },
  { k: 'bubbles', en: 'Bubbles',    ar: 'فقاعات',      cost: 130 },
  { k: 'fire',    en: 'Fire',       ar: 'نار',         cost: 200 },
  { k: 'rainbow', en: 'Rainbow',    ar: 'قوس قزح',     cost: 300 },
  { k: 'coins',   en: 'Gold Coins', ar: 'عملات دهب',   cost: 420 },
];
const DECOR = [
  { s: 'lights', k: 'fairy',   en: 'Fairy Lights',      ar: 'لمبات ملوّنة',   cost: 0 },
  { s: 'lights', k: 'bunting', en: 'Party Flags',       ar: 'أعلام الحفلة',   cost: 60 },
  { s: 'lights', k: 'flowers', en: 'Flower Garland',    ar: 'عقد ورد',        cost: 80 },
  { s: 'lights', k: 'candy',   en: 'Candy Canes',       ar: 'حلاوة الكريسماس', cost: 90, x: 1 },
  { s: 'lights', k: 'icicle',  en: 'Icicles',           ar: 'تلج متعلّق',     cost: 110, x: 1 },
  { s: 'lights', k: 'fanous',  en: 'Fanous Lanterns',   ar: 'فوانيس',         cost: 130 },
  { s: 'lights', k: 'stars',   en: 'Golden Stars',      ar: 'نجوم دهب',       cost: 170 },
  { s: 'yard',   k: 'gifts',   en: 'Gift Pile',         ar: 'كوم هدايا',      cost: 70, x: 1 },
  { s: 'yard',   k: 'flamingo', en: 'Flamingos',        ar: 'فلامنجو',        cost: 90 },
  { s: 'yard',   k: 'snowman', en: 'Snowmen',           ar: 'رجالة التلج',    cost: 110, x: 1 },
  { s: 'yard',   k: 'palms',   en: 'Party Palms',       ar: 'نخل منوّر',      cost: 130 },
  { s: 'yard',   k: 'arch',    en: 'Balloon Bunches',   ar: 'بالونات',        cost: 150 },
  { s: 'yard',   k: 'bigtree', en: 'Giant Tree',        ar: 'الشجرة الكبيرة', cost: 180, x: 1 },
  { s: 'yard',   k: 'deer',    en: 'Light-up Reindeer', ar: 'رنة منوّرة',     cost: 210, x: 1 },
  { s: 'yard',   k: 'koshary', en: 'Koshary Cart',      ar: 'عربية الكشري',   cost: 260 },
  { s: 'yard',   k: 'fountain', en: 'Fountains',        ar: 'نوافير',         cost: 320 },
  { s: 'yard',   k: 'sphinx',  en: 'Little Sphinx',     ar: 'أبو الهول',      cost: 400 },
  { s: 'yard',   k: 'wheel',   en: 'Ferris Wheels',     ar: 'المراجيح الدوّارة', cost: 550 },
  { s: 'sky',    k: 'snow',    en: 'Snow',              ar: 'تلج',            cost: 0 },
  { s: 'sky',    k: 'petals',  en: 'Rose Petals',       ar: 'ورق الورد',      cost: 60 },
  { s: 'sky',    k: 'leaves',  en: 'Autumn Leaves',     ar: 'ورق الخريف',     cost: 70 },
  { s: 'sky',    k: 'confetti', en: 'Confetti',         ar: 'قصاقيص الحفلة',  cost: 90 },
  { s: 'sky',    k: 'flies',   en: 'Fireflies',         ar: 'حشرات مضيئة',    cost: 120 },
  { s: 'sky',    k: 'hotair',  en: 'Hot-air Balloons',  ar: 'مناطيد',         cost: 190 },
  { s: 'sky',    k: 'works',   en: 'Fireworks',         ar: 'ألعاب نارية',    cost: 280 },
  { s: 'sky',    k: 'sleigh',  en: "Santa's Sleigh",    ar: 'عربية بابا نويل', cost: 300, x: 1 },
  { s: 'sky',    k: 'aurora',  en: 'Northern Lights',   ar: 'الشفق القطبي',   cost: 360, x: 1 },
];
const BOOSTS = [
  { k: 'heart',  en: 'Extra Heart',   ar: 'قلب زيادة',     cost: 30, d: ['Start with 6 hearts', 'ابدأ بـ ٦ قلوب'] },
  { k: 'shield', en: 'Star Shield',   ar: 'درع النجوم',    cost: 35, d: ['10 seconds when nothing hurts', '١٠ ثواني مفيش حاجة تأذيك'] },
  { k: 'magnet', en: 'Magnet',        ar: 'المغناطيس',     cost: 35, d: ['Start with the magnet on', 'ابدأ والمغناطيس شغال'] },
  { k: 'double', en: 'Double Start',  ar: 'بداية دوبل',    cost: 45, d: ['Everything ×2 for 12 seconds', 'كل حاجة ×٢ لمدة ١٢ ثانية'] },
  { k: 'saver',  en: 'Second Chance', ar: 'فرصة تانية',    cost: 70, d: ['Lose your last heart and get 2 back', 'لو خسرت آخر قلب ترجع بقلبين'] },
];

// ================= Costumes =================
// Drawn in KWREDi's own space: his body is x 54–186, y 48–198, his eyes are at (100, 128) and (140, 128).
const LOOK_BODY = {   // a whole new colour: light edge, main, side, deep side, and the colour of the face
  snowman: { a: '#ffffff', m: '#eaf2fa', d: '#b5c5d8', dd: '#8798ae', ink: '#22242e' },
  robot:   { a: '#d5dde8', m: '#9fadc0', d: '#5d6a7e', dd: '#3b4557', ink: '#7df3ff' },
  gold:    { a: '#fff0a6', m: '#ffc22e', d: '#b87900', dd: '#7a4d00', ink: '#5c3500' },
};
const HATS = new Set(['hardhat', 'crown', 'phones', 'cap', 'fez', 'chef', 'elf', 'antlers', 'cowboy', 'detective', 'snowman', 'pirate', 'ninja', 'viking', 'wizard', 'robot', 'unicorn', 'pharaoh', 'astro']);
const poly = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
const disc = (x, y, r, c, ry) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, r, ry ?? r, 0, 0, 7); ctx.fill(); };
const line = (pts, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
const grad = (y0, y1, ...cs) => { const g = ctx.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; };
function inBody(f) { ctx.save(); shapePath(SHAPES.core); ctx.clip(); f(); ctx.restore(); }
/** The parts of a costume that sit behind KWREDi. */
const LOOK_BACK = {
  hero() {
    const w = Math.sin(frames * 0.09) * 8; ctx.fillStyle = '#123a9c'; ctx.beginPath(); ctx.moveTo(72, 92); ctx.quadraticCurveTo(30, 150, 26 + w, 214); ctx.quadraticCurveTo(60, 200, 88, 216); ctx.quadraticCurveTo(120, 202, 152, 216); ctx.quadraticCurveTo(182, 200, 214 + w, 214); ctx.quadraticCurveTo(210, 150, 168, 92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f6bff'; ctx.beginPath(); ctx.moveTo(76, 92); ctx.quadraticCurveTo(40, 150, 38 + w, 206); ctx.quadraticCurveTo(64, 194, 88, 208); ctx.lineTo(96, 100); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(164, 92); ctx.quadraticCurveTo(200, 150, 202 + w, 206); ctx.quadraticCurveTo(176, 194, 152, 208); ctx.lineTo(144, 100); ctx.closePath(); ctx.fill();
  },
  pharaoh() {
    const side = m => { ctx.save(); ctx.translate(120, 0); ctx.scale(m, 1); ctx.beginPath(); ctx.moveTo(0, 34); ctx.quadraticCurveTo(66, 36, 78, 92); ctx.lineTo(96, 190); ctx.lineTo(60, 196); ctx.closePath(); ctx.fillStyle = '#e8b21c'; ctx.fill(); ctx.clip(); ctx.strokeStyle = '#1f4fb0'; ctx.lineWidth = 8; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(20, 40 + i * 16); ctx.lineTo(110, 52 + i * 16); ctx.stroke(); } ctx.restore(); };
    side(1); side(-1);
  },
  astro() { ctx.fillStyle = '#8f9bb0'; roundRect(40, 96, 160, 92, 20); ctx.fill(); ctx.fillStyle = '#c7d0de'; roundRect(40, 92, 160, 88, 20); ctx.fill(); },
  float() { ctx.save(); ctx.lineWidth = 24; ctx.strokeStyle = '#e09a00'; ctx.beginPath(); ctx.ellipse(120, 172, 78, 22, 0, Math.PI, 0); ctx.stroke(); ctx.restore(); },
  elf() { for (const m of [-1, 1]) { ctx.save(); ctx.translate(120 + m * 62, 112); ctx.scale(m, 1); poly([[0, -12], [34, -26], [4, 14]], '#c98b5e'); poly([[2, -8], [26, -19], [5, 9]], '#f0b58a'); ctx.restore(); } },
  unicorn() { const c = ['#ff5a8a', '#ffb52e', '#5fe08a', '#4ab8ff', '#b07bff']; c.forEach((q, i) => disc(70 - i * 2 - Math.sin(frames * 0.07 + i) * 3, 74 + i * 24, 19 - i, q)); },
};
const LOOK_FRONT = {
  cap() {
    disc(120, 66, 41, '#16357a', 34); ctx.save(); ctx.beginPath(); ctx.rect(70, 20, 110, 46); ctx.clip(); disc(120, 64, 39, grad(26, 66, '#5b8cff', '#2355c8')); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(60, 64, 130, 40); ctx.clip(); ctx.restore();
    ctx.fillStyle = '#16357a'; roundRect(80, 60, 112, 14, 7); ctx.fill(); ctx.fillStyle = '#2f69ea'; roundRect(80, 57, 112, 11, 6); ctx.fill(); disc(120, 28, 5, '#fff'); txt('KW', 116, 47, 17, '#fff', 'center', false, 700);
  },
  fez() {
    poly([[88, 68], [96, 14], [144, 14], [152, 68]], '#6d0a1c'); poly([[92, 66], [99, 16], [128, 16], [130, 66]], '#a3142c'); disc(120, 14, 24, '#c02a42', 6); ctx.fillStyle = '#ffd166'; roundRect(86, 59, 68, 9, 4); ctx.fill();
    const s = Math.sin(frames * 0.08) * 4; line([[120, 13], [152, 18]], '#1c1c22', 3); line([[152, 18], [156 + s, 44]], '#1c1c22', 3); ctx.fillStyle = '#1c1c22'; roundRect(150 + s, 42, 12, 20, 4); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.fillRect(150 + s, 42, 12, 4);
  },
  chef() { for (const [x, y, r] of [[92, 34, 20], [148, 34, 20], [120, 22, 25]]) disc(x, y + 3, r, '#cfd5e2'); for (const [x, y, r] of [[92, 32, 20], [148, 32, 20], [120, 20, 25]]) disc(x, y, r, '#fff'); ctx.fillStyle = '#d7dce8'; roundRect(84, 38, 72, 32, 6); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(84, 36, 72, 29, 6); ctx.fill(); ctx.fillStyle = '#e4e8f1'; for (const x of [98, 119, 140]) ctx.fillRect(x, 40, 3, 22); },
  elf() {
    ctx.fillStyle = '#12713a'; ctx.beginPath(); ctx.moveTo(78, 66); ctx.quadraticCurveTo(100, -4, 170, 12); ctx.quadraticCurveTo(140, 26, 162, 66); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#23a455'; ctx.beginPath(); ctx.moveTo(82, 62); ctx.quadraticCurveTo(102, 2, 160, 13); ctx.quadraticCurveTo(122, 26, 134, 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e11d2e'; roundRect(74, 56, 92, 14, 7); ctx.fill(); for (let i = 0; i < 6; i++) poly([[78 + i * 14, 68], [92 + i * 14, 68], [85 + i * 14, 80]], i % 2 ? '#fff' : '#e11d2e'); disc(172, 14, 9, '#ffc83d'); disc(170, 12, 3, '#fff6c8');
  },
  scarf() {
    inBody(() => { ctx.fillStyle = '#17171b'; ctx.fillRect(50, 170, 140, 12); ctx.fillStyle = '#fff'; ctx.fillRect(50, 178, 140, 10); ctx.fillStyle = '#ff2b3f'; ctx.fillRect(50, 186, 140, 14); });
    for (const [x, r] of [[78, 0.1], [98, -0.06]]) { ctx.save(); ctx.translate(x, 176); ctx.rotate(r + Math.sin(frames * 0.08 + x) * 0.05); ctx.fillStyle = '#17171b'; ctx.fillRect(-9, 0, 18, 12); ctx.fillStyle = '#fff'; ctx.fillRect(-9, 12, 18, 10); ctx.fillStyle = '#ff2b3f'; ctx.fillRect(-9, 22, 18, 12); line([[-6, 34], [-6, 40]], '#fff', 2); line([[0, 34], [0, 41]], '#fff', 2); line([[6, 34], [6, 40]], '#fff', 2); ctx.restore(); }
    for (const x of [78, 162]) { ctx.fillStyle = '#17171b'; ctx.fillRect(x - 9, 148, 18, 4); ctx.fillStyle = '#fff'; ctx.fillRect(x - 9, 152, 18, 4); ctx.fillStyle = '#ff5a6e'; ctx.fillRect(x - 9, 156, 18, 4); }
  },
  antlers() { for (const m of [-1, 1]) { ctx.save(); ctx.translate(120 + m * 22, 62); ctx.scale(m, 1); for (const [c, w] of [['#5a3820', 12], ['#a8703f', 7]]) { line([[0, 4], [10, -24], [34, -46]], c, w); line([[10, -24], [36, -20]], c, w); line([[18, -34], [14, -56]], c, w); } ctx.restore(); } const g = 1 + Math.sin(frames * 0.15) * 0.08; disc(120, 145, 17 * g, 'rgba(255,220,120,.35)'); disc(120, 145, 11, '#7a0010'); disc(120, 144, 10, '#ff3045'); disc(116, 140, 3, '#fff'); },
  cowboy() { ctx.fillStyle = '#5a3517'; ctx.beginPath(); ctx.ellipse(120, 66, 74, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#9a6231'; ctx.beginPath(); ctx.moveTo(48, 58); ctx.quadraticCurveTo(84, 72, 120, 70); ctx.quadraticCurveTo(156, 72, 192, 58); ctx.quadraticCurveTo(170, 78, 120, 78); ctx.quadraticCurveTo(70, 78, 48, 58); ctx.fill(); ctx.fillStyle = grad(8, 66, '#c98a4d', '#8d5628'); ctx.beginPath(); ctx.moveTo(84, 66); ctx.quadraticCurveTo(84, 10, 106, 14); ctx.quadraticCurveTo(120, 24, 134, 14); ctx.quadraticCurveTo(156, 10, 156, 66); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3d2410'; ctx.fillRect(84, 54, 72, 9); ctx.fillStyle = '#ffd166'; star(120, 58, 8, 5); },
  detective() {
    ctx.fillStyle = '#3c342c'; ctx.beginPath(); ctx.ellipse(120, 68, 62, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = grad(14, 66, '#a08a6c', '#6b5a45'); ctx.beginPath(); ctx.moveTo(82, 66); ctx.quadraticCurveTo(86, 14, 120, 22); ctx.quadraticCurveTo(154, 14, 158, 66); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2b241d'; ctx.fillRect(82, 54, 76, 10);
    ctx.strokeStyle = '#4a2f1a'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(190, 176); ctx.lineTo(204, 194); ctx.stroke(); disc(178, 160, 23, '#d9a520'); disc(178, 160, 18, '#bfe6ff'); disc(172, 153, 6, 'rgba(255,255,255,.85)');
  },
  float() {
    ctx.save(); ctx.lineWidth = 25; ctx.lineCap = 'butt'; ctx.strokeStyle = '#e09a00'; ctx.beginPath(); ctx.ellipse(120, 176, 78, 22, 0, 0, Math.PI); ctx.stroke(); ctx.lineWidth = 20; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(120, 172, 78, 22, 0, 0, Math.PI); ctx.stroke(); ctx.restore(); disc(42, 172, 12, '#ffd23f'); disc(198, 172, 12, '#ffd23f');
    disc(200, 140, 21, '#e09a00'); disc(199, 137, 21, '#ffd23f'); poly([[214, 134], [238, 141], [214, 148]], '#ff7a1f'); disc(204, 131, 4.5, '#22242e'); disc(205.5, 129.5, 1.6, '#fff');
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(90, 186, 26, 4, 0.12, 0, 7); ctx.fill();
  },
  snowman() { ctx.fillStyle = '#101014'; roundRect(70, 56, 100, 12, 6); ctx.fill(); ctx.fillStyle = grad(6, 58, '#3c3c46', '#17171b'); roundRect(88, 8, 64, 52, 5); ctx.fill(); ctx.fillStyle = '#e11d2e'; ctx.fillRect(88, 44, 64, 11); disc(140, 47, 4, '#ffd166'); poly([[118, 138], [160, 148], [118, 152]], '#ff8a1f'); poly([[118, 138], [160, 148], [118, 144]], '#ffb04d'); inBody(() => { ctx.fillStyle = '#12713a'; ctx.fillRect(50, 172, 140, 16); ctx.fillStyle = '#23a455'; for (let i = 0; i < 8; i++) ctx.fillRect(52 + i * 18, 172, 9, 16); }); ctx.save(); ctx.translate(150, 182); ctx.rotate(-0.12); ctx.fillStyle = '#12713a'; ctx.fillRect(-9, 0, 18, 30); ctx.fillStyle = '#23a455'; ctx.fillRect(-9, 8, 18, 8); ctx.restore(); },
  pirate() {
    ctx.fillStyle = '#0f0f14'; ctx.beginPath(); ctx.moveTo(44, 66); ctx.quadraticCurveTo(58, 34, 82, 34); ctx.quadraticCurveTo(120, -8, 158, 34); ctx.quadraticCurveTo(182, 34, 196, 66); ctx.quadraticCurveTo(120, 48, 44, 66); ctx.fill(); line([[50, 62], [84, 52], [120, 49], [156, 52], [190, 62]], '#ffd166', 4);
    disc(120, 28, 11, '#fff'); ctx.fillStyle = '#fff'; roundRect(113, 33, 14, 9, 3); ctx.fill(); disc(116, 28, 3, '#0f0f14'); disc(124, 28, 3, '#0f0f14');
    line([[62, 98], [178, 112]], '#0f0f14', 5); ctx.fillStyle = '#0f0f14'; ctx.beginPath(); ctx.ellipse(141, 126, 19, 20, 0, 0, 7); ctx.fill();
  },
  ninja() {
    inBody(() => { ctx.fillStyle = '#1d1f2b'; ctx.fillRect(40, 30, 160, 76); ctx.fillRect(40, 149, 160, 60); ctx.fillStyle = '#2c2f40'; ctx.fillRect(40, 30, 160, 22); ctx.fillRect(40, 149, 160, 6); ctx.fillStyle = '#e11d2e'; ctx.fillRect(40, 88, 160, 16); });
    ctx.fillStyle = '#c9ced8'; roundRect(102, 87, 36, 18, 4); ctx.fill(); ctx.fillStyle = '#7d8695'; star(120, 96, 7, 4); const w = Math.sin(frames * 0.12) * 5; line([[184, 96], [206, 88 + w], [222, 98 + w]], '#e11d2e', 8); line([[184, 98], [204, 108 - w], [216, 122 - w]], '#b40101', 8);
  },
  viking() { for (const m of [-1, 1]) { ctx.save(); ctx.translate(120 + m * 40, 56); ctx.scale(m, 1); ctx.fillStyle = '#d8c9a4'; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.quadraticCurveTo(30, -8, 30, -44); ctx.quadraticCurveTo(52, -2, 0, 12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff6de'; ctx.beginPath(); ctx.moveTo(-4, -8); ctx.quadraticCurveTo(26, -8, 29, -38); ctx.quadraticCurveTo(38, -8, 0, 2); ctx.closePath(); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#5d6a7e'; ctx.beginPath(); ctx.arc(120, 68, 46, Math.PI, 0); ctx.fill(); ctx.fillStyle = grad(24, 66, '#e3e9f2', '#8d9ab0'); ctx.beginPath(); ctx.arc(120, 65, 43, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#b87900'; roundRect(70, 60, 100, 13, 5); ctx.fill(); ctx.fillStyle = '#ffc83d'; roundRect(70, 58, 100, 11, 5); ctx.fill(); ctx.fillRect(114, 24, 12, 36); for (const x of [82, 102, 138, 158]) disc(x, 63, 3, '#8a5a00'); poly([[113, 68], [127, 68], [123, 112], [117, 112]], '#8d9ab0'); },
  wizard() { ctx.fillStyle = '#2b1a6b'; ctx.beginPath(); ctx.ellipse(120, 68, 66, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = grad(-30, 66, '#8a5cff', '#4526a8'); ctx.beginPath(); ctx.moveTo(78, 66); ctx.quadraticCurveTo(104, 20, 112, -26); ctx.quadraticCurveTo(130, -34, 152, -14); ctx.quadraticCurveTo(138, -14, 142, 10); ctx.quadraticCurveTo(150, 44, 162, 66); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.fillRect(80, 54, 80, 10); star(108, 34, 8, 5); star(134, 20, 6, 5); star(126, 44, 5, 5); disc(120, 2, 7, '#ffd166'); disc(123, 0, 6, '#6d44d8'); disc(154, -12, 6, '#ffd166'); },
  hero() {
    ctx.fillStyle = '#123a9c'; ctx.beginPath(); ctx.moveTo(62, 116); ctx.quadraticCurveTo(92, 98, 120, 114); ctx.quadraticCurveTo(148, 98, 178, 116); ctx.quadraticCurveTo(176, 150, 144, 148); ctx.quadraticCurveTo(128, 146, 120, 136); ctx.quadraticCurveTo(112, 146, 96, 148); ctx.quadraticCurveTo(64, 150, 62, 116); ctx.closePath(); ctx.moveTo(114, 128); ctx.arc(100, 128, 14, 0, 7, true); ctx.moveTo(154, 128); ctx.arc(140, 128, 14, 0, 7, true); ctx.fill('evenodd');
    poly([[100, 170], [140, 170], [148, 180], [120, 200], [92, 180]], '#b87900'); poly([[102, 168], [138, 168], [145, 178], [120, 196], [95, 178]], '#ffd23f'); txt('K', 120, 180, 18, '#b40101', 'center', false, 700);
  },
  robot() { const on = frames % 50 < 26; line([[120, 52], [120, 22]], '#5d6a7e', 6); disc(120, 16, 15, on ? 'rgba(255,70,90,.35)' : 'rgba(0,0,0,0)'); disc(120, 16, 9, on ? '#ff3045' : '#8a1020'); disc(117, 13, 3, '#fff'); for (const x of [46, 194]) { ctx.fillStyle = '#5d6a7e'; roundRect(x - 9, 112, 18, 36, 6); ctx.fill(); ctx.fillStyle = '#c3ccda'; roundRect(x - 9, 110, 18, 32, 6); ctx.fill(); } ctx.strokeStyle = 'rgba(59,69,87,.5)'; ctx.lineWidth = 3; roundRect(74, 102, 92, 52, 16); ctx.stroke(); for (const [x, y] of [[76, 178], [164, 178]]) disc(x, y, 4.5, '#5d6a7e'); ['#ff3045', '#ffd166', '#5fe08a'].forEach((c, i) => disc(106 + i * 14, 182, 4, (frames >> 4) % 3 === i ? c : '#5d6a7e')); },
  unicorn() { for (const m of [-1, 1]) { ctx.save(); ctx.translate(120 + m * 34, 66); ctx.scale(m, 1); poly([[-12, 4], [8, -34], [18, 8]], '#e9c9ff'); poly([[-5, 2], [7, -22], [12, 5]], '#ff9ecb'); ctx.restore(); } poly([[108, 58], [120, -14], [132, 58]], '#e0a020'); poly([[110, 56], [120, -10], [124, 56]], '#ffe38a'); for (let i = 0; i < 4; i++) line([[111 + i * 1.6, 46 - i * 14], [129 - i * 1.8, 40 - i * 14]], '#c98a00', 3); const c = ['#ff5a8a', '#ffb52e', '#5fe08a', '#4ab8ff']; c.forEach((q, i) => disc(94 + i * 13, 66 + (i % 2) * 5, 11, q)); },
  pharaoh() {
    inBody(() => { ctx.fillStyle = '#e8b21c'; ctx.fillRect(40, 30, 160, 66); ctx.strokeStyle = '#1f4fb0'; ctx.lineWidth = 8; for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(120 + i * 9, 34); ctx.lineTo(120 + i * 22, 98); ctx.stroke(); } });
    ctx.fillStyle = '#9a6a00'; roundRect(56, 91, 128, 12, 5); ctx.fill(); ctx.fillStyle = '#ffd23f'; roundRect(56, 88, 128, 11, 5); ctx.fill();
    ctx.fillStyle = '#1f4fb0'; ctx.beginPath(); ctx.ellipse(120, 66, 13, 17, 0, 0, 7); ctx.fill(); line([[120, 90], [120, 62], [126, 50]], '#ffd23f', 8); disc(127, 48, 6, '#ffd23f'); disc(129, 47, 1.8, '#b40101');
    ctx.fillStyle = '#1f4fb0'; ctx.beginPath(); ctx.moveTo(110, 178); ctx.lineTo(130, 178); ctx.lineTo(127, 208); ctx.quadraticCurveTo(120, 216, 113, 208); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 3; i++) ctx.fillRect(111 + i, 184 + i * 9, 18 - i * 2, 4);
    for (const [x, m] of [[100, -1], [140, 1]]) line([[x + m * 13, 130], [x + m * 26, 127]], '#101014', 4);
  },
  astro() {
    const g = ctx.createRadialGradient(92, 70, 8, 120, 112, 96); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.4, 'rgba(190,230,255,.14)'); g.addColorStop(1, 'rgba(140,200,255,.34)'); disc(120, 112, 92, g); ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(120, 112, 92, 0, 7); ctx.stroke(); ctx.strokeStyle = '#b8c3d6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(120, 112, 88, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(120, 112, 74, -2.5, -1.9); ctx.stroke();
    ctx.fillStyle = '#9aa6bb'; roundRect(58, 186, 124, 18, 9); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(58, 182, 124, 17, 8); ctx.fill(); disc(150, 190, 5, '#ff3045'); disc(136, 190, 5, '#257de0'); ctx.fillStyle = '#ffc83d'; roundRect(74, 186, 34, 8, 4); ctx.fill();
  },
  gold() { ctx.fillStyle = '#fff'; for (const [x, y, p] of [[66, 112, 0], [172, 150, 2], [148, 66, 4], [86, 182, 1]]) { const r = Math.max(0, Math.sin(frames * 0.08 + p)) * 11; if (r > 1) star(x, y, r, 4); } inBody(() => { const x = ((frames * 2.4) % 420) - 80; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x + 26, 30); ctx.lineTo(x - 16, 210); ctx.lineTo(x - 42, 210); ctx.fill(); }); },
};

// ================= Weapons =================
// Same space as the four first weapons: about 100 tall, held near (0, 20).
const WEAPON_ART = {
  slipper() { ctx.rotate(-0.7); ctx.fillStyle = '#1b7d74'; ctx.beginPath(); ctx.ellipse(3, 4, 19, 46, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4fd1c5'; ctx.beginPath(); ctx.ellipse(0, 0, 19, 46, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-5, 18, 8, 16, 0, 0, 7); ctx.fill(); line([[0, -26], [-15, 2]], '#ff3d7f', 8); line([[0, -26], [15, 2]], '#ff3d7f', 8); disc(0, -27, 6, '#ffd166'); },
  snow() { ctx.rotate(-0.5); ctx.fillStyle = '#123a9c'; roundRect(-15, -34, 30, 62, 10); ctx.fill(); ctx.fillStyle = '#5bb7ff'; roundRect(-15, -38, 26, 60, 10); ctx.fill(); ctx.fillStyle = '#1b2559'; roundRect(-18, -44, 36, 14, 6); ctx.fill(); ctx.fillStyle = '#e11d2e'; roundRect(-9, 18, 16, 28, 5); ctx.fill(); disc(0, -56, 15, '#cfe6f7'); disc(-2, -58, 13, '#fff'); disc(22, -48, 6, '#fff'); disc(-24, -50, 5, '#e6f4ff'); txt('❄', -2, -8, 22, '#fff', 'center', false, 700); },
  pan() { ctx.rotate(0.5); line([[0, 46], [0, 6]], '#4a2f1a', 11); line([[0, 46], [0, 12]], '#a8703f', 6); disc(3, -21, 31, '#23252f'); disc(0, -24, 31, '#8b93a3'); disc(0, -24, 25, '#3a3d4a'); disc(-2, -24, 15, '#fff', 13); disc(0, -25, 7, '#ffc22e'); disc(-2, -27, 2.4, '#fff6c8'); },
  rocket() { ctx.rotate(0.5); line([[0, 10], [0, 54]], '#c98a4d', 5); const f = 8 + Math.sin(frames * 0.6) * 4; poly([[-8, 20], [8, 20], [0, 30 + f * 1.6]], '#ff8a1f'); poly([[-4, 20], [4, 20], [0, 24 + f]], '#fff3a8'); ctx.fillStyle = '#b34700'; roundRect(-13, -34, 30, 56, 5); ctx.fill(); ctx.fillStyle = '#ff7a3d'; roundRect(-15, -36, 28, 56, 5); ctx.fill(); ctx.fillStyle = '#ffd166'; for (let i = 0; i < 3; i++) poly([[-15, -24 + i * 17], [13, -32 + i * 17], [13, -24 + i * 17], [-15, -16 + i * 17]], '#ffd166'); poly([[-20, -34], [18, -34], [-1, -64]], '#e11d2e'); poly([[-20, -34], [-2, -34], [-1, -64]], '#ff6b7a'); },
  wand() { ctx.rotate(0.5); line([[0, 48], [0, -18]], '#2b1a6b', 10); line([[0, 46], [0, -18]], '#8a5cff', 5); line([[0, 48], [0, 40]], '#ffd166', 10); ctx.save(); ctx.translate(0, -40); ctx.rotate(Math.sin(frames * 0.06) * 0.2); ctx.fillStyle = '#b97a00'; star(1, 3, 25, 5); ctx.fillStyle = '#ffd23f'; star(0, 0, 25, 5); ctx.fillStyle = '#fff6c8'; star(-3, -3, 11, 5); ctx.restore(); ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) star(26 * Math.cos(frames * 0.07 + i * 2), -40 + 26 * Math.sin(frames * 0.07 + i * 2), 5, 4); },
  thunder() { ctx.rotate(0.45); line([[0, 48], [0, -14]], '#4a2f1a', 12); line([[0, 46], [0, -14]], '#a8703f', 6); for (let i = 0; i < 3; i++) line([[-5, 22 + i * 8], [5, 19 + i * 8]], '#ffd166', 3); ctx.fillStyle = '#3d485c'; roundRect(-32, -52, 68, 40, 8); ctx.fill(); ctx.fillStyle = grad(-56, -18, '#e3e9f2', '#8d9ab0'); roundRect(-34, -56, 68, 40, 8); ctx.fill(); poly([[4, -54], [-11, -34], [-1, -34], [-5, -18], [11, -39], [1, -39]], '#ffd23f'); if (frames % 40 < 12) { line([[36, -46], [46, -54], [44, -42], [56, -48]], '#fff3a8', 3); line([[-36, -30], [-46, -22], [-44, -34], [-54, -28]], '#fff3a8', 3); } },
  laser() { ctx.rotate(-0.15); ctx.fillStyle = '#7a0a22'; roundRect(-30, -20, 62, 30, 10); ctx.fill(); ctx.fillStyle = '#ff4d6d'; roundRect(-32, -24, 62, 29, 10); ctx.fill(); ctx.fillStyle = '#2b2b36'; roundRect(-20, 2, 17, 36, 6); ctx.fill(); ctx.fillStyle = '#c9ced8'; roundRect(28, -18, 20, 14, 4); ctx.fill(); disc(52, -11, 8, 'rgba(255,90,120,.45)'); disc(50, -11, 4.5, '#fff'); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-14, -10, 7, 0, 7); ctx.stroke(); line([[-7, -10], [16, -10], [16, -4]], '#ffd166', 5); line([[8, -10], [8, -5]], '#ffd166', 4); ctx.fillStyle = 'rgba(255,255,255,.45)'; roundRect(-26, -21, 46, 5, 2); ctx.fill(); },
};

// ================= Friends: small pets that follow KWREDi =================
/** A friend standing at (x, y), about 60 tall at s = 1. face: 1 looks right. */
function drawFriend(k, x, y, s = 1, face = 1, t = frames) {
  const A = FRIEND_ART[k]; if (!A) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * face, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; A(t); ctx.restore();
}
const petEyes = (x1, x2, y, r = 3.4, t = frames) => { const b = t % 190 < 8; for (const x of [x1, x2]) { if (b) line([[x - 3, y], [x + 3, y]], '#22242e', 2); else { disc(x, y, r, '#22242e'); disc(x + 1.1, y - 1.2, r * 0.36, '#fff'); } } };
const FRIEND_ART = {
  cat(t) {
    const w = Math.sin(t * 0.1) * 6; ctx.strokeStyle = '#d9761a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-16, -10); ctx.quadraticCurveTo(-34, -14, -30 + w, -36); ctx.stroke(); disc(0, -13, 20, '#c9650f', 14); disc(0, -15, 19, '#ff9d3d', 14); for (const x of [-9, 9]) disc(x, -2, 6, '#fff', 4);
    poly([[-18, -42], [-15, -62], [-3, -50]], '#ff9d3d'); poly([[18, -42], [15, -62], [3, -50]], '#ff9d3d'); poly([[-14, -46], [-13, -56], [-7, -49]], '#ffc9d6'); poly([[14, -46], [13, -56], [7, -49]], '#ffc9d6'); disc(0, -36, 20, '#ff9d3d', 17); for (const x of [-6, 0, 6]) line([[x, -52], [x * 0.8, -46]], '#c9650f', 3); petEyes(-7, 8, -37, 3.6, t); disc(0.5, -30, 2.4, '#ff5a7a'); line([[-12, -30], [-24, -32]], '#fff', 1.4); line([[-12, -28], [-24, -26]], '#fff', 1.4); line([[13, -30], [25, -32]], '#fff', 1.4); line([[13, -28], [25, -26]], '#fff', 1.4);
  },
  dog(t) { const w = Math.sin(t * 0.45) * 7; line([[-17, -16], [-28, -28 + w]], '#8a5a35', 7); disc(0, -13, 20, '#8a5a35', 14); disc(0, -15, 19, '#d9a066', 14); for (const x of [-9, 9]) disc(x, -2, 6, '#fff', 4); disc(0, -37, 20, '#d9a066', 17); ctx.fillStyle = '#8a5a35'; for (const m of [-1, 1]) { ctx.beginPath(); ctx.ellipse(m * 19, -36, 7, 15, m * -0.25, 0, 7); ctx.fill(); } disc(1, -30, 10, '#fff', 7); petEyes(-7, 8, -40, 3.6, t); disc(1, -33, 4, '#22242e', 3); if (t % 120 < 70) { ctx.fillStyle = '#ff6b8a'; roundRect(-2, -27, 7, 9, 3); ctx.fill(); } ctx.fillStyle = '#e11d2e'; roundRect(-13, -23, 26, 5, 2); ctx.fill(); disc(0, -17, 4, '#ffd166'); },
  parrot(t) { const f = Math.sin(t * 0.35) * 14, y = -24 + Math.sin(t * 0.09) * 4; ctx.translate(0, y); poly([[-6, 12], [-20, 34], [-8, 30], [-2, 36], [4, 14]], '#1c8a49'); disc(0, 0, 15, '#1c8a49', 19); disc(0, -2, 14, '#35c46a', 18); disc(3, 4, 8, '#ffd23f', 10); ctx.save(); ctx.translate(-8, -4); ctx.rotate(-0.4 + f * 0.045); ctx.fillStyle = '#257de0'; ctx.beginPath(); ctx.ellipse(-10, 4, 16, 8, 0.4, 0, 7); ctx.fill(); ctx.fillStyle = '#5bb7ff'; ctx.beginPath(); ctx.ellipse(-8, 1, 11, 5, 0.4, 0, 7); ctx.fill(); ctx.restore(); disc(2, -20, 13, '#ff3045'); disc(7, -21, 6.5, '#fff'); petEyes(7, 7, -21, 3.2, t); ctx.fillStyle = '#ffb52e'; ctx.beginPath(); ctx.moveTo(12, -25); ctx.quadraticCurveTo(27, -22, 16, -10); ctx.closePath(); ctx.fill(); line([[-4, -32], [-10, -42]], '#ffd23f', 4); line([[0, -33], [-1, -44]], '#ff8a1f', 4); },
  penguin(t) { const w = Math.sin(t * 0.14) * 0.09; ctx.rotate(w); disc(-8, -2, 8, '#ff9d1f', 4); disc(9, -2, 8, '#ff9d1f', 4); disc(0, -27, 20, '#1a2236', 27); disc(0, -28, 19, '#2f3d5e', 26); disc(1, -22, 13, '#fff', 20); disc(0, -42, 11, '#fff', 9); petEyes(-5, 7, -43, 3, t); poly([[-3, -39], [7, -39], [2, -33]], '#ff9d1f'); for (const m of [-1, 1]) { ctx.save(); ctx.translate(m * 18, -32); ctx.rotate(m * (-0.35 - Math.abs(Math.sin(t * 0.14)) * 0.3)); ctx.fillStyle = '#1a2236'; ctx.beginPath(); ctx.ellipse(0, 10, 5, 13, 0, 0, 7); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#e11d2e'; roundRect(-16, -32, 33, 7, 3); ctx.fill(); ctx.fillRect(8, -29, 8, 17); disc(-8, -55, 5, '#e11d2e'); poly([[-14, -50], [14, -51], [0, -66]], '#e11d2e'); ctx.fillStyle = '#fff'; roundRect(-15, -54, 30, 6, 3); ctx.fill(); disc(0, -67, 4.5, '#fff'); },
  boo(t) { ctx.translate(0, -16 + Math.sin(t * 0.08) * 5); const g = ctx.createRadialGradient(-6, -30, 4, 0, -20, 34); g.addColorStop(0, '#fff'); g.addColorStop(1, '#cfc2ff'); ctx.shadowColor = 'rgba(190,160,255,.8)'; ctx.shadowBlur = 12; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -22, 21, Math.PI, 0); ctx.lineTo(21, 4); for (let i = 0; i < 3; i++) ctx.quadraticCurveTo(21 - i * 14 - 3.5, 13 + Math.sin(t * 0.15 + i) * 3, 21 - i * 14 - 7, 4), ctx.quadraticCurveTo(21 - i * 14 - 10, -2, 21 - i * 14 - 14, 4); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; petEyes(-7, 8, -23, 4, t); disc(0, -13, 4, '#22242e', 3); disc(-13, -15, 4, 'rgba(255,120,170,.6)', 2.6); disc(14, -15, 4, 'rgba(255,120,170,.6)', 2.6); poly([[-5, -42], [-16, -49], [-15, -36]], '#ff3d7f'); poly([[-5, -42], [6, -49], [5, -36]], '#ff3d7f'); disc(-5, -42, 4, '#b4003c'); },
  camel(t) { const b = Math.sin(t * 0.1) * 1.5; for (const x of [-17, -8, 8, 16]) line([[x, -16], [x, -1]], '#a8703f', 6); disc(-2, -24, 24, '#c98a4d', 13); disc(-4, -36, 12, '#d9a066', 11); disc(-2, -26, 23, '#e0ad74', 12); line([[18, -26], [26, -48 + b]], '#e0ad74', 11); disc(30, -52 + b, 12, '#e0ad74', 9); disc(39, -49 + b, 6, '#eec597', 5); petEyes(31, 31, -54 + b, 3, t); poly([[24, -58 + b], [21, -67 + b], [29, -61 + b]], '#c98a4d'); line([[38, -46 + b], [43, -47 + b]], '#8a5a35', 1.6); poly([[-18, -34], [12, -34], [15, -18], [-21, -18]], '#b40101'); poly([[-16, -33], [10, -33], [11, -28], [-17, -28]], '#ffd166'); for (let i = 0; i < 6; i++) disc(-18 + i * 6.4, -17, 2, '#ffd166'); line([[-26, -26], [-32, -16]], '#a8703f', 3); },
  drone(t) { ctx.translate(0, -24 + Math.sin(t * 0.12) * 4); line([[-26, -8], [26, -8]], '#3d485c', 5); for (const x of [-26, 26]) { line([[x, -8], [x, -16]], '#3d485c', 4); ctx.fillStyle = 'rgba(200,230,255,.75)'; ctx.beginPath(); ctx.ellipse(x, -17, 15 * Math.abs(Math.cos(t * 0.9)) + 3, 3, 0, 0, 7); ctx.fill(); } ctx.fillStyle = '#8d9ab0'; roundRect(-16, -14, 32, 24, 10); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(-16, -17, 32, 23, 10); ctx.fill(); ctx.fillStyle = '#1b2559'; roundRect(-11, -12, 22, 12, 6); ctx.fill(); disc(-5, -6, 2.6, '#7df3ff'); disc(5, -6, 2.6, '#7df3ff'); ctx.fillStyle = t % 40 < 20 ? '#ff3045' : '#5fe08a'; ctx.beginPath(); ctx.arc(0, 3, 1.8, 0, 7); ctx.fill(); line([[0, 9], [0, 16]], '#3d485c', 2); ctx.save(); ctx.translate(0, 24); ctx.rotate(Math.sin(t * 0.09) * 0.3); ico('key', 0, 0, 22); ctx.restore(); },
  dragon(t) { const f = Math.sin(t * 0.25) * 0.45; ctx.translate(0, -6 + Math.sin(t * 0.08) * 3); ctx.strokeStyle = '#1c8a49'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-34, -2, -34, -20); ctx.stroke(); poly([[-40, -20], [-34, -32], [-28, -20]], '#ffb52e'); for (const m of [-1, 1]) { ctx.save(); ctx.translate(-4 + m * 5, -24); ctx.rotate(m * 0.2 - 0.6 - f); ctx.fillStyle = m < 0 ? '#b36a00' : '#ffb52e'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -20); ctx.quadraticCurveTo(-24, -8, -28, 2); ctx.quadraticCurveTo(-16, -4, -14, 6); ctx.closePath(); ctx.fill(); ctx.restore(); } disc(0, -14, 17, '#1c8a49', 15); disc(0, -16, 16, '#4fd67c', 15); disc(4, -13, 9, '#fff3a8', 10); disc(-7, -1, 6, '#35b863', 4); disc(8, -1, 6, '#35b863', 4); disc(4, -42, 18, '#4fd67c', 15); disc(18, -37, 8, '#7fe8a2', 7); disc(20, -40, 1.6, '#1c5a33'); petEyes(2, 13, -46, 3.8, t); for (const [x, y] of [[-8, -56], [4, -60]]) poly([[x - 4, y + 6], [x, y - 6], [x + 5, y + 4]], '#ffb52e'); if (t % 200 < 34) { const k = (t % 200) / 34; disc(32 + k * 14, -37, 5 + k * 6, `rgba(255,138,31,${1 - k})`); disc(30 + k * 10, -37, 3 + k * 3, `rgba(255,230,120,${1 - k})`); } },
};

// ================= Trails =================
let trailP = [], trailAt = null, trailN = 0, friendAt = null;
/** Where the trail starts, in the space each world is drawn in. */
function trailSpot() {
  if (state === 'title') return { x: W / 2, y: B.rb + 4, s: 1.1 * B.rs };
  if (mode === 'furnish') return { x: B.hub.x + B.hub.w / 2, y: B.hub.y + B.hub.h - 30, s: 0.8 };
  if (mode === 'hunt') return { x: redi.x, y: huntFoot() - 14, s: 1 };
  if (mode === 'maze') return mz ? { x: mz.x, y: mz.y + 8, s: 0.6 } : null;
  return { x: redi.x, y: redi.y - 12, s: 0.8 };
}
function trailAdd(x, y, s, vx = 0) { const i = trailN++; trailP.push({ i, x: x + (Math.random() - 0.5) * 34 * s, y: y - Math.random() * 18 * s, vx: vx + (Math.random() - 0.5) * 0.8, vy: -0.3 - Math.random() * 0.7, s: s * (0.8 + Math.random() * 0.5), life: 0, max: 46 + Math.random() * 22, r: Math.random() * 6 }); if (trailP.length > 90) trailP.shift(); }
function trailTick() {
  for (const p of trailP) { p.x += p.vx; p.y += p.vy; p.life++; } trailP = trailP.filter(p => p.life < p.max);
  if (!wear().trail || state === 'over' || death || drawerS) { trailAt = null; return; }
  const q = trailSpot(); if (!q) return; const d = trailAt ? Math.hypot(q.x - trailAt.x, q.y - trailAt.y) : 0; trailAt = q;
  if (d > 160) return; if (frames % (d > 1 ? 3 : 13) === 0) trailAdd(q.x, q.y, q.s);
}
function drawTrailBit(k, p) {
  const a = 1 - p.life / p.max, z = p.s * (0.5 + a * 0.7); ctx.globalAlpha = Math.min(1, a * 1.6);
  ctx.translate(p.x, p.y);
  if (k === 'sparkle') { ctx.rotate(p.life * 0.08); ctx.fillStyle = ['#ffd166', '#fff', '#ffe48a'][p.i % 3]; star(0, 0, 9 * z, 4); }
  else if (k === 'hearts') ico('heart', 0, 0, 18 * z);
  else if (k === 'notes') { ctx.scale(z, z); ctx.rotate(Math.sin(p.life * 0.12 + p.r) * 0.3); const c = ['#4ab8ff', '#ff5a8a', '#ffd166'][p.i % 3]; disc(-4, 6, 5, c, 4); line([[0, 5], [0, -10], [9, -7]], c, 3); }
  else if (k === 'flakes') { ctx.rotate(p.life * 0.04); for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); line([[0, -8 * z], [0, 8 * z]], '#fff', 2.2 * z); } }
  else if (k === 'bubbles') { const r = 9 * z; disc(0, 0, r, 'rgba(190,235,255,.35)'); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); disc(-r * 0.35, -r * 0.35, r * 0.22, '#fff'); }
  else if (k === 'fire') { const r = 11 * z, f = (w, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -r * 1.7 * w); ctx.bezierCurveTo(r * 0.5 * w, -r * 0.7 * w, r * w, -r * 0.2, r * 0.85 * w, r * 0.4); ctx.arc(0, r * 0.4, r * 0.85 * w, 0, Math.PI); ctx.bezierCurveTo(-r * w, -r * 0.3, -r * 0.2 * w, -r * 0.6 * w, 0, -r * 1.7 * w); ctx.fill(); }; f(1, '#e0360c'); f(0.74, '#ff8a1f'); f(0.46, '#ffe45c'); }
  else if (k === 'rainbow') { const r = 9 * z; disc(0, 0, r, ['#ff3045', '#ff8a1f', '#ffd23f', '#5fe08a', '#4ab8ff', '#b07bff'][p.i % 6]); disc(-r * 0.3, -r * 0.3, r * 0.3, 'rgba(255,255,255,.7)'); }
  else if (k === 'coins') drawCoin(0, 0, 9 * z, p.life * 0.2 + p.r);
}
function drawTrail(cy = 0, k = wear().trail) { if (!k) return; for (const p of trailP) { ctx.save(); ctx.translate(0, -cy); drawTrailBit(k, p); ctx.restore(); } }
/** The friend in a game: it runs after KWREDi and always ends up next to him. */
function friendTick() {
  if (!wear().friend || state !== 'play') { friendAt = null; return; }
  let tx, ty, s; if (mode === 'maze') { if (!mz) return; tx = mz.x - (mz.cur[0] || mz.face * 0.5) * 24; ty = mz.y + 16 - mz.cur[1] * 22; s = 0.4; } else if (mode === 'hunt') { tx = redi.x + (redi.x > W / 2 ? -66 : 66); ty = huntFoot() + 2; s = 0.78; } else if (mode === 'furnish') { tx = B.hub.x + B.hub.w / 2 - B.hub.w * 0.33; ty = B.hub.y + B.hub.h - 12; s = 0.5; } else { tx = redi.x - 36; ty = redi.y; s = 0.55; }
  if (!friendAt || Math.hypot(tx - friendAt.x, ty - friendAt.y) > 420) friendAt = { x: tx, y: ty, face: 1 };
  const f = friendAt, px = f.x, e = building2() ? 0.3 : 0.13; f.x += (tx - f.x) * e; f.y += (ty - f.y) * e; f.s = s; if (Math.abs(f.x - px) > 0.6) f.face = f.x > px ? 1 : -1; f.hop = Math.abs(f.x - px) > 0.8 ? Math.abs(Math.sin(frames * 0.28)) * 5 * s : 0;
}
function drawBuddy(cy = 0) { const f = friendAt, k = wear().friend; if (f && k && !death) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(f.x, f.y - cy + 1, 18 * f.s, 4 * f.s, 0, 0, 7); ctx.fill(); drawFriend(k, f.x, f.y - cy - f.hop, f.s, f.face); } }

// ================= Decorations: lights =================
const BULBS = ['#ff3045', '#ffd166', '#6cf08a', '#7fd3ff', '#ff8ad8'];
/** One hanging ornament of a garland. n: its number, z: size. */
function drawCharm(k, n, z) {
  const on = ((frames >> 4) + n) % 3 !== 0, c = BULBS[n % 5];
  if (k === 'fairy') { if (on && STYLE !== 'pixel') disc(0, 3 * z, 7 * z, c + '44'); disc(0, 3 * z, 3.6 * z, on ? c : 'rgba(255,255,255,.45)', 4.6 * z); ctx.fillStyle = '#2b2b33'; ctx.fillRect(-1.6 * z, -2 * z, 3.2 * z, 2.6 * z); }
  else if (k === 'bunting') poly([[-7 * z, 0], [7 * z, 0], [0, 14 * z]], c);
  else if (k === 'flowers') { const f = ['#ff8fb1', '#fff', '#ffd166', '#ff5a7a'][n % 4]; disc(-6 * z, 2 * z, 4 * z, '#2f9a5a', 2 * z); for (let i = 0; i < 5; i++) disc(Math.cos(i * 1.257) * 4 * z, 2 * z + Math.sin(i * 1.257) * 4 * z, 3 * z, f); disc(0, 2 * z, 2.2 * z, f === '#ffd166' ? '#b36a00' : '#ffc83d'); }
  else if (k === 'candy') { ctx.lineCap = 'butt'; for (const [col, dash] of [['#fff', []], ['#e11d2e', [3 * z, 3 * z]]]) { ctx.strokeStyle = col; ctx.lineWidth = 4 * z; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(-4 * z, 15 * z); ctx.lineTo(-4 * z, 4 * z); ctx.arc(0, 4 * z, 4 * z, Math.PI, 0); ctx.stroke(); } ctx.setLineDash([]); }
  else if (k === 'icicle') { const h = (9 + (n * 7 % 4) * 4) * z; poly([[-4 * z, -1], [4 * z, -1], [0, h]], 'rgba(190,230,255,.95)'); poly([[-3 * z, -1], [0, -1], [-0.6 * z, h * 0.7]], '#fff'); }
  else if (k === 'fanous') { const g = on ? 1 : 0.72; disc(0, 10 * z, 11 * z, `rgba(255,210,90,${0.28 * g})`); line([[0, -1], [0, 2 * z]], '#b87900', 1.6 * z); poly([[-4 * z, 4 * z], [4 * z, 4 * z], [0, -1 * z]], '#ffd23f'); poly([[-5 * z, 5 * z], [5 * z, 5 * z], [7 * z, 11 * z], [5 * z, 17 * z], [-5 * z, 17 * z], [-7 * z, 11 * z]], ['#e11d2e', '#1f6fd0', '#1c9a55'][n % 3]); disc(0, 11 * z, 3.4 * z, on ? '#fff6c8' : '#ffd166', 4.4 * z); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-5.5 * z, 4.4 * z, 11 * z, 2 * z); ctx.fillRect(-5.5 * z, 16 * z, 11 * z, 2.2 * z); }
  else if (k === 'stars') { line([[0, 0], [0, (4 + n % 3 * 4) * z]], 'rgba(255,220,130,.9)', 1.1 * z); ctx.translate(0, (8 + n % 3 * 4) * z); ctx.rotate(Math.sin(frames * 0.05 + n) * 0.3); ctx.fillStyle = '#b97a00'; star(0.6 * z, 1.4 * z, 7 * z, 5); ctx.fillStyle = on ? '#fff0a6' : '#ffd23f'; star(0, 0, 7 * z, 5); }
}
const CHARM_GAP = { fairy: 17, bunting: 17, flowers: 15, candy: 21, icicle: 9, fanous: 30, stars: 19 };
/** A garland from (x0, y) to (x1, y), hanging in `spans` arcs. */
function drawGarland(k, x0, x1, y, spans = 3, droop = 16, z = 1) {
  if (!k || !CHARM_GAP[k]) return; const w = (x1 - x0) / spans, at = u => y + Math.sin(u * Math.PI) * droop; ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = k === 'icicle' ? 'rgba(235,247,255,.95)' : k === 'flowers' ? '#2f8a50' : k === 'stars' ? '#e0b050' : 'rgba(30,50,40,.85)'; ctx.lineWidth = (k === 'icicle' ? 5 : k === 'flowers' ? 3.5 : 2) * z; ctx.beginPath();
  for (let s = 0; s < spans; s++) for (let i = 0; i <= 12; i++) { const u = i / 12, X = x0 + (s + u) * w; if (s + i) ctx.lineTo(X, at(u)); else ctx.moveTo(X, at(u)); } ctx.stroke();
  const n = Math.max(2, Math.round(w / (CHARM_GAP[k] * z))); for (let s = 0; s < spans; s++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; ctx.save(); ctx.translate(x0 + (s + u) * w, at(u)); drawCharm(k, s * n + i, z); ctx.restore(); }
  ctx.restore();
}

/** The same lights as a ready-made strip (960 x 44, double size) for walls and floors, so a tall tower costs next to nothing. Blinks in three steps. */
const strips = {};
function garlandStrip(k) {
  if (!k || !CHARM_GAP[k]) return null; const ph = (frames >> 4) % 3, id = k + ph + STYLE; if (strips[id]) return strips[id];
  const c = document.createElement('canvas'), f0 = frames; c.width = 960 + 240; c.height = 44; frames = ph * 16;
  try { paintOn(c, () => { ctx.scale(2, 2); drawGarland(k, 0, 600, 3, 10, 3, 0.62); }); } finally { frames = f0; } return strips[id] = c;
}

// ================= Decorations: the garden =================
/** A garden ornament standing at (x, y), about 100 tall at s = 1. */
function drawYard(k, x, y, s = 1, flip = 1) {
  const A = YARD_ART[k]; if (!A) return;
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 1, 34 * s, 6 * s, 0, 0, 7); ctx.fill(); ctx.scale(s * flip, s); A(frames, flip); ctx.restore();
}
const gift = (x, y, w, h, c, r) => { ctx.fillStyle = shade(c, -0.3); ctx.fillRect(x + w, y - h + 3, 5, h - 3); ctx.fillStyle = c; ctx.fillRect(x, y - h, w, h); ctx.fillStyle = r; ctx.fillRect(x + w / 2 - 3, y - h, 6, h); ctx.fillRect(x, y - h * 0.6, w, 5); for (const m of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + w / 2 + m * 6, y - h - 4, 7, 4, m * 0.5, 0, 7); ctx.fill(); } };
const YARD_ART = {
  gifts() { gift(-34, 0, 32, 28, '#e11d2e', '#ffd166'); gift(2, 0, 30, 36, '#257de0', '#fff'); gift(-16, -28, 28, 24, '#1c9a55', '#ffd166'); gift(-6, -56, 18, 15, '#ffc83d', '#e11d2e'); },
  flamingo(t) { const one = (x, s, p) => { ctx.save(); ctx.translate(x, 0); ctx.scale(s, 1); const b = Math.sin(t * 0.05 + p) * 2; line([[0, -34], [0, 0]], '#e0567a', 3); line([[0, -36], [8, -22], [2, -14]], '#e0567a', 3); disc(0, -44, 19, '#ff8fb1', 12); poly([[-14, -48], [-28, -42], [-12, -38]], '#ff6b96'); ctx.strokeStyle = '#ff8fb1'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(14, -48); ctx.bezierCurveTo(34, -56, 8, -70, 18, -84 + b); ctx.stroke(); disc(20, -86 + b, 7, '#ff8fb1'); poly([[25, -89 + b], [37, -82 + b], [25, -81 + b]], '#ffd166'); poly([[32, -85 + b], [38, -80 + b], [32, -80 + b]], '#22242e'); disc(21, -88 + b, 1.6, '#22242e'); ctx.restore(); }; one(-14, 1, 0); one(20, -0.8, 2); },
  snowman(t) { const w = Math.sin(t * 0.06) * 0.1; disc(2, -20, 25, '#c2d3e4', 22); disc(0, -22, 25, '#fff', 22); disc(2, -54, 19, '#c2d3e4'); disc(0, -56, 19, '#fff'); disc(0, -83, 14, '#fff'); line([[16, -58], [38, -70 + w * 60]], '#6b4a2b', 4); line([[-16, -58], [-36, -50]], '#6b4a2b', 4); for (const y of [-62, -52, -42]) disc(0, y, 2.4, '#22242e'); disc(-5, -86, 2.2, '#22242e'); disc(5, -86, 2.2, '#22242e'); poly([[0, -83], [15, -80], [0, -78]], '#ff8a1f'); ctx.fillStyle = '#e11d2e'; roundRect(-14, -73, 28, 7, 3); ctx.fill(); ctx.fillRect(6, -70, 8, 17); ctx.fillStyle = '#1d1f2b'; roundRect(-17, -97, 34, 5, 2); ctx.fill(); ctx.fillRect(-11, -116, 22, 21); ctx.fillStyle = '#e11d2e'; ctx.fillRect(-11, -101, 22, 5); },
  palms(t) { palm(0, 0, 1.35); ctx.save(); ctx.lineWidth = 2; for (let i = 0; i < 9; i++) { const u = i / 8, x = Math.sin(u * 14) * 5 + 4 * u, on = ((t >> 4) + i) % 3; disc(x + 3, -8 - u * 70, 3, on ? BULBS[i % 5] : 'rgba(255,255,255,.5)'); } ctx.restore(); },
  arch(t) { const c = ['#ff3045', '#ffd166', '#4ab8ff', '#5fe08a', '#ff8ad8', '#b07bff', '#ff8a3d'], P = [[-20, -78], [0, -96], [20, -80], [-28, -104], [26, -106], [-2, -122], [-10, -62]]; P.forEach(([x, y], i) => { const X = x + Math.sin(t * 0.04 + i) * 3; line([[X, y + 14], [0, -8]], 'rgba(255,255,255,.75)', 1.2); }); P.forEach(([x, y], i) => { const X = x + Math.sin(t * 0.04 + i) * 3; disc(X, y, 13, c[i], 15); disc(X - 4, y - 5, 3, 'rgba(255,255,255,.7)', 4); poly([[X - 3, y + 18], [X + 3, y + 18], [X, y + 13]], c[i]); }); ctx.fillStyle = '#b40101'; roundRect(-11, -14, 22, 14, 4); ctx.fill(); },
  bigtree(t) { ctx.fillStyle = '#6b4a2b'; ctx.fillRect(-6, -14, 12, 14); for (let i = 0; i < 4; i++) { const y = -10 - i * 25, w = 42 - i * 8.5; poly([[0, y - 44], [-w, y], [w, y]], '#145c33'); poly([[0, y - 44], [-w, y], [w * 0.2, y]], '#1f8a4c'); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-w * 0.82, y - 6); ctx.quadraticCurveTo(0, y + 5, w * 0.82, y - 6); ctx.stroke(); for (let j = 0; j < 4 - (i > 2); j++) { const on = ((t >> 4) + i + j) % 3; disc(-w * 0.62 + j * w * 0.42, y - 5 + (j % 2) * 3, 4, on ? BULBS[(i + j) % 5] : '#fff'); } } ctx.save(); ctx.translate(0, -132); const g = 1 + Math.sin(t * 0.1) * 0.12; disc(0, 0, 18 * g, 'rgba(255,220,110,.35)'); ctx.fillStyle = '#ffd23f'; star(0, 0, 13 * g, 5); ctx.restore(); },
  deer(t) { const g = 0.8 + Math.sin(t * 0.07) * 0.2; ctx.save(); ctx.shadowColor = '#ffd980'; ctx.shadowBlur = STYLE === 'pixel' ? 0 : 12 * g; for (const [c, w] of [['#b87900', 6], ['#fff0b8', 3]]) { line([[-20, -2], [-16, -34], [14, -36], [20, -2]], c, w); line([[-12, -2], [-11, -32]], c, w); line([[12, -2], [10, -34]], c, w); line([[-16, -34], [-20, -46], [14, -48], [14, -36]], c, w); line([[14, -48], [24, -72], [36, -68], [24, -58], [20, -44]], c, w); line([[24, -72], [18, -92]], c, w); line([[20, -84], [8, -92]], c, w); line([[27, -72], [34, -92]], c, w); line([[31, -82], [42, -90]], c, w); line([[-20, -46], [-27, -42]], c, w); } ctx.restore(); disc(37, -67, 4, t % 60 < 40 ? '#ff3045' : '#a01020'); },
  koshary(t) { for (const x of [-20, 20]) { disc(x, -9, 9, '#22242e'); disc(x, -9, 4, '#ffd166'); } ctx.fillStyle = '#7a0010'; ctx.fillRect(-36, -46, 76, 34); ctx.fillStyle = '#d21f35'; ctx.fillRect(-38, -48, 74, 34); ctx.fillStyle = '#ffd166'; ctx.fillRect(-38, -48, 74, 5); ctx.fillStyle = '#fff'; roundRect(-30, -39, 58, 18, 4); ctx.fill(); ctx.save(); if (ctx.getTransform().a < 0) ctx.scale(-1, 1); txt('كشري', 0, -29.5, 14, '#b40101', 'center', false, 700); ctx.restore(); line([[-34, -48], [-34, -86]], '#8a5a35', 4); line([[32, -48], [32, -86]], '#8a5a35', 4); for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e11d2e'; ctx.beginPath(); ctx.moveTo(-40 + i * 13, -98); ctx.lineTo(-27 + i * 13, -98); ctx.lineTo(-26 + i * 13.4, -82); ctx.arc(-32.5 + i * 13.3, -82, 6.6, 0, Math.PI); ctx.closePath(); ctx.fill(); } disc(-14, -51, 12, '#c9ced8', 6); disc(-14, -54, 10, '#e0a04a', 5); disc(12, -51, 12, '#c9ced8', 6); disc(12, -54, 10, '#8a4a1f', 5); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.4; for (const x of [-14, 12]) { ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.sin(i + t * 0.1) * 3, -60 - i * 3.6); ctx.stroke(); } },
  fountain(t) { disc(0, -6, 40, '#8d9ab0', 10); disc(0, -10, 40, '#dfe5ee', 10); disc(0, -11, 34, '#4ab8ff', 7.5); ctx.fillStyle = '#c3ccda'; ctx.fillRect(-6, -46, 12, 34); disc(0, -46, 21, '#8d9ab0', 6); disc(0, -49, 21, '#dfe5ee', 6); disc(0, -50, 16, '#7fd3ff', 4); ctx.strokeStyle = 'rgba(190,235,255,.95)'; ctx.lineWidth = 2.6; for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 3.5, h = 34 - Math.abs(a) * 12; ctx.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8; ctx.lineTo(a * 33 * u, -50 - Math.sin(u * Math.PI * 0.9) * h + u * u * 38); } ctx.stroke(); } for (let i = 0; i < 10; i++) { const u = ((t * 0.022 + i / 10) % 1), a = (i % 5 - 2) / 2; disc(a * 30 * u, -50 - Math.sin(u * Math.PI * 0.9) * 36 + u * u * 38, 2.2, '#fff'); } },
  sphinx() { ctx.fillStyle = '#a8823f'; ctx.fillRect(-40, -8, 84, 8); ctx.fillStyle = '#d9b36a'; roundRect(-36, -34, 62, 28, 12); ctx.fill(); ctx.fillStyle = '#c69c52'; roundRect(8, -16, 36, 10, 5); ctx.fill(); ctx.fillStyle = '#e3c27f'; roundRect(6, -20, 36, 9, 5); ctx.fill(); ctx.fillStyle = '#e8b21c'; ctx.beginPath(); ctx.moveTo(16, -86); ctx.quadraticCurveTo(-8, -84, -8, -62); ctx.lineTo(-14, -34); ctx.lineTo(46, -34); ctx.lineTo(40, -62); ctx.quadraticCurveTo(40, -84, 16, -86); ctx.fill(); ctx.strokeStyle = '#1f4fb0'; ctx.lineWidth = 3.4; for (let i = 0; i < 4; i++) { line([[-9 - i, -60 + i * 7], [0, -60 + i * 7]], '#1f4fb0', 3.4); line([[32, -60 + i * 7], [41 + i, -60 + i * 7]], '#1f4fb0', 3.4); } ctx.fillStyle = '#e3c27f'; roundRect(0, -78, 32, 38, 13); ctx.fill(); disc(9, -60, 2.6, '#4a3517'); disc(23, -60, 2.6, '#4a3517'); line([[11, -49], [21, -49]], '#8a6a30', 2.4); disc(16, -84, 4, '#1f4fb0'); },
  wheel(t) { line([[-22, 0], [0, -62]], '#5d6a7e', 6); line([[22, 0], [0, -62]], '#5d6a7e', 6); const R = 42, a0 = t * 0.008; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -62, R, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ff3045'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -62, R - 6, 0, 7); ctx.stroke(); for (let i = 0; i < 8; i++) { const a = a0 + i * Math.PI / 4, x = Math.cos(a) * R, y = -62 + Math.sin(a) * R; line([[0, -62], [x, y]], 'rgba(255,255,255,.8)', 1.8); } for (let i = 0; i < 8; i++) { const a = a0 + i * Math.PI / 4, x = Math.cos(a) * R, y = -62 + Math.sin(a) * R; ctx.fillStyle = BULBS[i % 5]; ctx.beginPath(); ctx.arc(x, y + 2, 7.5, Math.PI, 0); ctx.fill(); roundRect(x - 6.5, y + 4, 13, 7, 3); ctx.fill(); disc(x, y - 5, 1.8, ((t >> 4) + i) % 2 ? '#fff' : '#ffd166'); } disc(0, -62, 8, '#ffd166'); disc(0, -62, 4, '#b87900'); },
};

// ================= Decorations: the sky =================
/** Big things far away, painted behind the houses. */
/** One soft band of colour, made once and stretched: much cheaper than 72 new gradients in every picture. */
function auroraStrip(c) {
  if (strips[c]) return strips[c]; const s = document.createElement('canvas'); s.width = 4; s.height = 160; const x = s.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.35, `rgba(${c},.34)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 4, 160); return strips[c] = s;
}
function drawSkyDecor(k, t = frames) {
  if (k === 'hotair') for (let i = 0; i < 3; i++) { const x = ((t * (0.16 + i * 0.05) + i * 210) % (W + 160)) - 80, y = H * (0.2 + i * 0.13) + Math.sin(t * 0.015 + i) * 12, s = 0.75 + (i % 2) * 0.3, c = [['#ff3045', '#ffd166'], ['#257de0', '#fff'], ['#b07bff', '#ffd166']][i]; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = 0.95; disc(0, 0, 26, c[0], 29); disc(0, 0, 16, c[1], 29); disc(0, 0, 7, c[0], 29); line([[-12, 25], [-6, 40]], '#6b4a2b', 1.4); line([[12, 25], [6, 40]], '#6b4a2b', 1.4); ctx.fillStyle = '#8a5a35'; roundRect(-7, 39, 14, 10, 2); ctx.fill(); ctx.restore(); }
  else if (k === 'works') for (let i = 0; i < 3; i++) { const u = ((t + i * 47) % 140) / 140, n = Math.floor((t + i * 47) / 140) + i * 31, x = W * (0.16 + hash(n) * 0.68), y = H * (0.16 + hash(n + 5) * 0.26), c = BULBS[n % 5]; if (u < 0.25) { const q = u / 0.25; line([[x, H * 0.7 + (y - H * 0.7) * q], [x, H * 0.7 + (y - H * 0.7) * q + 16]], '#ffe48a', 3); } else { const q = (u - 0.25) / 0.75, r = (1 - Math.pow(1 - q, 3)) * 78; ctx.globalAlpha = Math.max(0, 1 - q); for (let j = 0; j < 18; j++) { const a = j * Math.PI / 9, e = j % 2 ? 1 : 0.62; disc(x + Math.cos(a) * r * e, y + Math.sin(a) * r * e + q * q * 22, 3.4 * (1 - q) + 1, j % 2 ? c : '#fff'); } ctx.globalAlpha = 1; } }
  else if (k === 'sleigh') { const u = (t % 900) / 900, x = -190 + u * (W + 460), y = H * 0.24 + Math.sin(u * 9) * 22; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.cos(u * 9) * 0.1 - 0.06); for (let i = 0; i < 14; i++) { ctx.globalAlpha = 1 - i / 14; ctx.fillStyle = '#ffe48a'; star(-56 - i * 12, 8 + Math.sin(t * 0.1 + i) * 5, 4.5 - i * 0.25, 4); } ctx.globalAlpha = 1; for (const dx of [64, 112]) { const g = Math.sin(t * 0.3 + dx) * 4; line([[dx - 12, 8], [dx - 18 - g, 20]], '#6b4a2b', 3); line([[dx + 10, 8], [dx + 17 + g, 19]], '#6b4a2b', 3); disc(dx, 2, 17, '#a8703f', 8); line([[dx + 12, 0], [dx + 20, -14]], '#a8703f', 7); disc(dx + 24, -16, 7, '#a8703f', 5); line([[dx + 20, -20], [dx + 16, -32]], '#6b4a2b', 2.4); line([[dx + 23, -21], [dx + 27, -32]], '#6b4a2b', 2.4); disc(dx + 31, -16, 2.6, dx > 100 ? '#ff3045' : '#22242e'); } line([[30, 2], [112, -2]], '#8a1020', 2); ctx.fillStyle = '#7a0010'; ctx.beginPath(); ctx.moveTo(-34, -14); ctx.quadraticCurveTo(-30, 16, 0, 16); ctx.lineTo(24, 16); ctx.quadraticCurveTo(38, 10, 34, -8); ctx.quadraticCurveTo(26, 2, 4, 0); ctx.quadraticCurveTo(-20, 0, -34, -14); ctx.fill(); line([[-30, 22], [30, 22], [40, 14]], '#ffd166', 3); line([[-16, 16], [-16, 22]], '#ffd166', 3); line([[14, 16], [14, 22]], '#ffd166', 3); drawRedi(0, 6, 0.2, { mood: 'happy', skin: 'classic', xmas: true }); gift(-32, -6, 16, 16, '#1c9a55', '#ffd166'); ctx.restore(); }
  else if (k === 'aurora') { ctx.save(); for (let j = 0; j < 3; j++) { const c = ['95,224,138', '99,210,255', '176,123,255'][j]; for (let i = 0; i < 24; i++) { const x = i * 21 - 6, y = H * (0.1 + j * 0.055) + Math.sin(i * 0.36 + t * 0.012 + j * 1.7) * 26, h = 130 + Math.sin(i * 0.8 + t * 0.02 + j) * 40; ctx.drawImage(auroraStrip(c), x, y, 22, h); } } ctx.restore(); }
}
/** Small things falling or floating in front of everything. No memory: each one's place follows from the clock. */
function drawWeather(k, t = frames) {
  const n = { petals: 26, leaves: 20, confetti: 40, flies: 24 }[k]; if (!n) return;
  for (let i = 0; i < n; i++) {
    const a = hash(i + 3), b = hash(i + 61), c = hash(i + 127), v = 0.6 + b * 0.9; ctx.save();
    if (k === 'flies') { const x = a * W + Math.sin(t * 0.012 + i * 2) * 46, y = H * (0.2 + b * 0.75) + Math.cos(t * 0.015 + i) * 34, g = Math.max(0, Math.sin(t * 0.05 + i * 1.7)); ctx.globalAlpha = 0.25 + g * 0.75; disc(x, y, 8, 'rgba(230,255,120,.28)'); disc(x, y, 2.6, '#f4ffb0'); ctx.restore(); continue; }
    ctx.translate(((a * W + t * (c - 0.4) * 0.7 + Math.sin(t * 0.022 + i) * 26) % (W + 40) + W + 40) % (W + 40) - 20, (b * H * 1.4 + t * v) % (H + 40) - 20); ctx.rotate(t * 0.02 * (c - 0.3) + i); ctx.scale(Math.cos(t * 0.05 + i) * 0.7 + 0.3, 1);
    if (k === 'petals') { disc(0, 0, 6.5, ['#ff8fb1', '#ffc0d2', '#ff5a7a'][i % 3], 4.4); } else if (k === 'leaves') { const q = ['#e0701a', '#c9300f', '#e0a020'][i % 3]; poly([[0, -9], [6, 0], [0, 9], [-6, 0]], q); line([[0, -6], [0, 11]], shade(q, -0.35), 1.4); } else { ctx.fillStyle = BULBS[i % 5]; ctx.fillRect(-4, -3, 8, 6); }
    ctx.restore();
  }
}
