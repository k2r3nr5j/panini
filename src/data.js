// Panini — meanings, semantic pathways and starting languages.
//
// Stability (how resistant a meaning is to getting a new word) loosely follows the ordering
// in Pagel et al. 2007 / Swadesh-list studies: pronouns and low numerals are most stable.
// Borrowability by field loosely follows the World Loanword Database (Haspelmath & Tadmor
// 2009): basic vocabulary is rarely borrowed; cultural, religious and trade words often are.
// The numbers are rough approximations chosen for plausible behaviour, not measurements.
//
// The pathway idea and the homophony boost come from the MIT-licensed `conlang` package
// (https://pypi.org/project/conlang/); the pathway list here is longer.

const FIELDS = {
  grammar:   { stab: 0.95, borrow: 0.04, label: 'Pronouns and function words' },
  number:    { stab: 0.90, borrow: 0.10, label: 'Numbers' },
  body:      { stab: 0.80, borrow: 0.08, label: 'Body' },
  kin:       { stab: 0.75, borrow: 0.12, label: 'People and kin' },
  nature:    { stab: 0.75, borrow: 0.10, label: 'Nature' },
  animal:    { stab: 0.70, borrow: 0.18, label: 'Animals' },
  quality:   { stab: 0.65, borrow: 0.12, label: 'Qualities' },
  action:    { stab: 0.72, borrow: 0.08, label: 'Actions' },
  material:  { stab: 0.50, borrow: 0.35, label: 'Farming and household' },
  society:   { stab: 0.45, borrow: 0.40, label: 'Society and belief' },
  culture:   { stab: 0.30, borrow: 0.75, label: 'Trade, technology, institutions' },
};

// gloss: [field, stability override?]
const MEANINGS = {
  I: ['grammar'], you: ['grammar'], we: ['grammar'], who: ['grammar'], what: ['grammar'], not: ['grammar'], all: ['grammar', 0.8],
  one: ['number'], two: ['number'], three: ['number'], four: ['number'], five: ['number'], six: ['number'], seven: ['number'], eight: ['number'], nine: ['number'], ten: ['number'], hundred: ['number', 0.6],
  head: ['body', 0.7], ear: ['body'], eye: ['body'], nose: ['body'], mouth: ['body', 0.7], tooth: ['body'], tongue: ['body'], foot: ['body'], knee: ['body'], hand: ['body', 0.7], heart: ['body'], liver: ['body'], blood: ['body'], bone: ['body'], skin: ['body', 0.6], meat: ['body', 0.6], horn: ['body'], tear: ['body'],
  father: ['kin'], mother: ['kin'], brother: ['kin'], sister: ['kin'], daughter: ['kin'], son: ['kin'], man: ['kin', 0.6], woman: ['kin', 0.6], person: ['kin', 0.6], child: ['kin', 0.6], guest: ['kin', 0.4],
  sun: ['nature'], moon: ['nature'], month: ['nature', 0.6], star: ['nature', 0.85], water: ['nature', 0.85], stone: ['nature'], earth: ['nature', 0.6], cloud: ['nature', 0.55], smoke: ['nature', 0.6], fire: ['nature'], night: ['nature', 0.85], sky: ['nature', 0.6], snow: ['nature'], year: ['nature'], winter: ['nature', 0.6], spring: ['nature', 0.5], tree: ['nature'], seed: ['nature', 0.6], root: ['nature', 0.6], path: ['nature', 0.5],
  dog: ['animal'], bird: ['animal'], cow: ['animal'], sheep: ['animal'], horse: ['animal'], pig: ['animal'], wolf: ['animal'], bear: ['animal', 0.5], mouse: ['animal'], goose: ['animal'], fish: ['animal'], egg: ['animal'],
  big: ['quality', 0.55], long: ['quality'], new: ['quality', 0.8], full: ['quality'], good: ['quality', 0.45], red: ['quality'], white: ['quality'], warm: ['quality', 0.5],
  drink: ['action'], eat: ['action'], see: ['action'], hear: ['action'], know: ['action'], sleep: ['action'], die: ['action'], kill: ['action', 0.5], swim: ['action', 0.5], fly: ['action'], go: ['action', 0.6], come: ['action'], lie: ['action'], sit: ['action'], stand: ['action'], give: ['action'], say: ['action', 0.5], carry: ['action', 0.5], love: ['action', 0.5], live: ['action'], blow: ['action', 0.5], flow: ['action', 0.5],
  honey: ['material'], grain: ['material'], yoke: ['material'], wheel: ['material'], plow: ['material'], field: ['material'], wool: ['material'], salt: ['material'], boat: ['material'], house: ['material', 0.6], door: ['material'], village: ['material'], wealth: ['society'],
  word: ['society', 0.6], spirit: ['society'], mind: ['society'], king: ['society'], god: ['society'],
  iron: ['culture'], gold: ['culture', 0.45], silver: ['culture', 0.45], wine: ['culture'], oil: ['culture'], bread: ['culture', 0.4], cheese: ['culture'], law: ['culture'], war: ['culture'], city: ['culture'], book: ['culture'], write: ['culture'], money: ['culture'], priest: ['culture'], temple: ['culture'], wall: ['culture'], market: ['culture'], soldier: ['culture'], school: ['culture'], garden: ['culture'],
};

// Semantic pathways: [source, target, kind]. When the target meaning is replaced from
// inside the language, it can take over the word of the source meaning.
const PATHWAYS = [
  ['see', 'know', 'perception → cognition'],
  ['hear', 'know', 'perception → cognition'],
  ['head', 'king', 'body → leader'],
  ['hand', 'five', 'body → number'],
  ['sleep', 'die', 'euphemism'],
  ['spirit', 'mind', 'breath → mind'],
  ['mind', 'spirit', 'mind → soul'],
  ['sky', 'god', 'sky → deity'],
  ['god', 'sky', 'deity → sky'],
  ['sun', 'day', 'sun → day'],
  ['moon', 'month', 'moon → month'],
  ['month', 'moon', 'month → moon'],
  ['mouth', 'door', 'opening'],
  ['wealth', 'money', 'livestock → money'],
  ['earth', 'person', 'earthling'],
  ['blood', 'red', 'object → color'],
  ['white', 'silver', 'color → metal'],
  ['grain', 'bread', 'material → product'],
  ['snow', 'winter', 'season'],
  ['path', 'law', 'way → custom'],
  ['son', 'child', 'specific → general'],
  ['man', 'person', 'specific → general'],
  ['person', 'man', 'general → specific'],
  ['say', 'word', 'action → thing'],
  ['word', 'law', 'speech → decree'],
  ['house', 'village', 'house → settlement'],
  ['village', 'city', 'settlement → city'],
  ['stand', 'sit', 'posture'],
  ['go', 'come', 'deixis flip'],
  ['come', 'go', 'deixis flip'],
  ['carry', 'give', 'transfer'],
  ['skin', 'meat', 'body part'],
  ['wood', 'tree', 'material → plant'],
  ['fire', 'warm', 'cause → quality'],
  ['star', 'fire', 'light'],
  ['big', 'king', 'great one'],
  ['good', 'god', 'praise'],
  ['field', 'garden', 'land'],
  ['kill', 'war', 'act → event'],
];

// Compounds the language may coin: target = [part1, part2]
const COMPOUNDS = {
  tear: ['eye', 'water'], king: ['big', 'man'], hundred: ['ten', 'ten'], village: ['house', 'all'],
  smoke: ['fire', 'spirit'], guest: ['new', 'man'], egg: ['bird', 'stone'], moon: ['night', 'sun'],
  star: ['night', 'eye'], boat: ['water', 'house'], spring: ['new', 'year'], child: ['new', 'person'],
  temple: ['god', 'house'], priest: ['god', 'man'], city: ['big', 'village'], wall: ['stone', 'path'],
  school: ['book', 'house'], market: ['money', 'field'], soldier: ['war', 'man'], garden: ['tree', 'field'],
  book: ['word', 'wood'], law: ['king', 'word'], money: ['white', 'stone'], cheese: ['cow', 'stone'],
};

// ---------- Starting languages (IPA) ----------
// PIE: simplified reconstructions (stems and citation forms, not full paradigms), after
// standard handbooks (Fortson, Ringe, Beekes). h₁ h₂ h₃ are laryngeals, ḱ ǵ palatovelars,
// acute = accent, ring below = syllabic resonant. Meanings with no secure reconstruction
// (and most cultural vocabulary) are left out on purpose.
const PIE = `I = h₁eǵóh₂
you = túh₂
we = wéj
who = kʷís
what = kʷíd
not = né
all = sólwos
one = ójnos
two = dwóh₁
three = tréjes
four = kʷetwóres
five = pénkʷe
six = swéḱs
seven = septḿ̥
eight = oḱtṓw
nine = h₁néwn̥
ten = déḱm̥
hundred = ḱm̥tóm
head = ḱŕ̥h₂sn̥
ear = h₂ówss
eye = h₃ókʷs
nose = néh₂s
mouth = h₁óh₁s
tooth = h₃dónts
tongue = dn̥ǵʰwéh₂s
foot = pṓds
knee = ǵónu
hand = ǵʰésr̥
heart = ḱḗr
liver = jékʷr̥
blood = h₁ésh₂r̥
bone = h₃ésth₁
meat = mḗms
horn = ḱérh₂s
tear = dáḱru
father = ph₂tḗr
mother = méh₂tēr
brother = bʰréh₂tēr
sister = swésōr
daughter = dʰugh₂tḗr
son = suh₁nús
man = wih₁rós
woman = gʷénh₂
person = dʰǵʰémō
guest = gʰóstis
sun = séh₂wl̥
moon = méh₁n̥s
star = h₂stḗr
water = wódr̥
stone = h₂éḱmō
earth = dʰéǵʰōm
cloud = nébʰos
smoke = dʰuh₂mós
fire = péh₂wr̥
night = nókʷts
sky = djḗws
snow = snójgʷʰs
year = jéh₁r̥
winter = ǵʰéjōm
spring = wésr̥
tree = dóru
seed = séh₁mn̥
root = wréh₂ds
path = pónth₂s
dog = ḱwṓ
bird = h₂éwis
cow = gʷṓws
sheep = h₃ówis
horse = h₁éḱwos
pig = súh₁s
wolf = wĺ̥kʷos
bear = h₂ŕ̥tḱos
mouse = múh₂s
goose = ǵʰh₂éns
fish = písḱs
egg = h₂ōwjóm
big = méǵh₂s
long = dl̥h₁ǵʰós
new = néwos
full = pl̥h₁nós
good = h₁sús
red = h₁rudʰrós
white = h₂r̥ǵrós
warm = gʷʰermós
drink = peh₃
eat = h₁ed
see = wejd
hear = ḱlew
know = ǵneh₃
sleep = swep
die = mer
kill = gʷʰen
swim = sneh₂
fly = peth₂
go = h₁ej
come = gʷem
lie = ḱej
sit = sed
stand = steh₂
give = deh₃
say = wekʷ
carry = bʰer
love = lewbʰ
live = gʷejh₃
blow = h₂weh₁
flow = srew
honey = médʰu
grain = ǵr̥h₂nóm
yoke = jugóm
wheel = kʷékʷlos
plow = h₂érh₃trom
field = h₂éǵros
wool = h₂wĺ̥h₁neh₂
salt = séh₂ls
boat = néh₂us
house = dṓm
door = dʰwṓr
village = wéjḱs
wealth = péḱu
word = wékʷos
spirit = h₂énh₁mos
mind = ménos
king = h₃rḗǵs
god = dejwós
silver = h₂r̥ǵn̥tóm
wine = wójh₁nom`;

// Classical Latin, broad IPA with stress marked; verbs as 3rd-person singular present.
const LATIN = `I = égo
you = tuː
we = noːs
who = kʷis
what = kʷid
not = noːn
all = ómnis
one = úːnus
two = dúo
three = treːs
four = kʷáttuor
five = kʷíːnkʷe
six = seks
seven = séptem
eight = óktoː
nine = nówem
ten = dékem
hundred = kéntum
head = káput
ear = áwris
eye = ókulus
nose = náːsus
mouth = oːs
tooth = deːns
tongue = líŋgʷa
foot = peːs
knee = génuː
hand = mánus
heart = kor
liver = jékur
blood = sáŋgʷis
bone = os
skin = kútis
meat = káro
horn = kórnuː
tear = lákrima
father = páter
mother = máːter
brother = fráːter
sister = sóror
daughter = fíːlia
son = fíːlius
man = wir
woman = múlier
person = hómo
child = púer
guest = hóspes
sun = soːl
moon = lúːna
month = méːnsis
star = stélla
water = ákʷa
stone = lápis
earth = térra
cloud = núːbeːs
smoke = fúːmus
fire = íŋnis
night = noks
sky = kájlum
snow = niks
year = ánnus
winter = híems
spring = weːr
tree = árbor
seed = séːmen
root = ráːdiːks
path = wía
dog = kánis
bird = áwis
cow = boːs
sheep = ówis
horse = ékʷus
pig = suːs
wolf = lúpus
bear = úrsus
mouse = muːs
goose = áːnser
fish = pískis
egg = óːwum
big = máŋnus
long = lóŋgus
new = nówus
full = pléːnus
good = bónus
red = rúber
white = álbus
warm = kálidus
drink = bíbit
eat = édit
see = wídet
hear = áwdit
know = skit
sleep = dórmit
die = móritur
kill = nékat
swim = nátat
fly = wólat
go = it
come = wénit
lie = jáket
sit = sédet
stand = stat
give = dat
say = díːkit
carry = pórtat
love = ámat
live = wíːwit
blow = flat
flow = flúit
honey = mel
grain = gráːnum
yoke = júgum
wheel = róta
plow = aráːtrum
field = áger
wool = láːna
salt = saːl
boat = náːwis
house = dómus
door = jáːnua
village = wíːkus
wealth = pékus
word = wérbum
spirit = ánima
mind = meːns
king = reːks
god = déus
iron = férrum
gold = áwrum
silver = argéntum
wine = wíːnum
oil = óleum
bread = páːnis
cheese = káːseus
law = leːks
war = béllum
city = urbs
book = líber
write = skríːbit
money = pekúːnia
priest = sakérdoːs
temple = témplum
wall = múːrus
market = merkáːtus
soldier = míːles
school = skóla
garden = hórtus`;

const PRESETS = {
  pie: { name: 'Proto-Indo-European (simplified)', short: 'PIE', text: PIE, stress: 'free' },
  latin: { name: 'Classical Latin', short: 'Latin', text: LATIN, stress: 'free' },
};

if (typeof module !== 'undefined') module.exports = { FIELDS, MEANINGS, PATHWAYS, COMPOUNDS, PRESETS }; else window.PaniniData = { FIELDS, MEANINGS, PATHWAYS, COMPOUNDS, PRESETS };
