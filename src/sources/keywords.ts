/**
 * Cross-language search keywords for the live exhibition sources.
 *
 * Each source only matches words in its own language: the Korean culture-information API finds
 * "수련" but not "water lily" or "Seerose", Paris finds "nymphéas", Chicago finds "water lily".
 * This curated glossary of art and exhibition terms recognises a keyword typed in any of the app's
 * 27 interface languages and sends the source its own word. It runs on the server, is deterministic,
 * needs no translation service and adds no network domain. Words it does not know are sent as typed.
 */

export type SourceLang = 'en' | 'fr' | 'ko';

interface Concept {
  en: string[]; // first term = what Chicago receives
  fr: string[]; // first term = what Paris receives
  ko: string[]; // first term = what the Korean API receives
  /** Spellings in the other interface languages, '|'-separated (de es it pt nl sv da no fi cs sk pl hu ro et is tr ru ja zh ar). */
  alt: string;
}

const GLOSSARY: Concept[] = [
  { en: ['water lily', 'water lilies', 'waterlily', 'waterlilies', 'nymphaea'], fr: ['nymphéas', 'nymphéa', 'nénuphar', 'nénuphars'], ko: ['수련'],
    alt: 'seerose|seerosen|nenúfar|nenúfares|lirio de agua|ninfea|ninfee|ninfeia|ninfeias|waterlelie|waterlelies|näckros|näckrosor|åkande|åkander|vannlilje|vannliljer|nøkkerose|lumme|lumpeet|leknín|lekníny|lekno|lilia wodna|lilie wodne|grzybień|tavirózsa|tündérrózsa|nufăr|nuferi|vesiroos|vesiroosid|vatnalilja|nilüfer|кувшинка|кувшинки|водяная лилия|睡蓮|スイレン|すいれん|睡莲|زنبق الماء|زنابق الماء|نيلوفر' },
  { en: ['watercolour', 'watercolor', 'watercolours', 'watercolors'], fr: ['aquarelle', 'aquarelles'], ko: ['수채화'],
    alt: 'aquarell|aquarelle|acuarela|acuarelas|acquerello|acquerelli|aquarela|aguarela|aquarel|akvarell|akvarel|akvarelli|akwarela|akwarele|acuarelă|acuarele|vatnslitamynd|vatnslitir|suluboya|акварель|水彩|水彩画|水彩畫|ألوان مائية|الألوان المائية' },
  { en: ['oil painting', 'oil paintings'], fr: ["peinture à l'huile"], ko: ['유화'],
    alt: 'ölgemälde|ölmalerei|óleo|pintura al óleo|pittura a olio|dipinto a olio|pintura a óleo|olieverfschilderij|oljemålning|oliemaleri|oljemaleri|öljymaalaus|olejomalba|olejomaľba|obraz olejny|malarstwo olejne|olajfestmény|pictură în ulei|õlimaal|olíumálverk|yağlıboya|масляная живопись|油彩|油絵|油画|油畫|لوحة زيتية|رسم زيتي' },
  { en: ['painting', 'paintings'], fr: ['peinture', 'peintures'], ko: ['회화'],
    alt: 'malerei|gemälde|pintura|pittura|dipinti|schilderkunst|schilderij|måleri|maleri|maalaus|maalaustaide|malba|malířství|maľba|malarstwo|festészet|festmény|pictură|maalikunst|málverk|málaralist|resim|живопись|картина|絵画|绘画|繪畫|لوحة' },
  { en: ['photography', 'photograph', 'photographs', 'photo', 'photos'], fr: ['photographie', 'photo'], ko: ['사진'],
    alt: 'fotografie|foto|fotografía|fotografia|fotografi|valokuva|valokuvaus|fotó|fotográfia|fotograafia|ljósmynd|ljósmyndun|fotoğraf|фотография|фото|写真|摄影|攝影|照片|تصوير|تصوير فوتوغرافي|صور فوتوغرافية' },
  { en: ['textile', 'textiles', 'fabric'], fr: ['textile', 'textiles'], ko: ['섬유'],
    alt: 'textil|textilien|tessile|tessuti|têxtil|tecido|textiel|tekstil|tekstiili|tkanina|tkaniny|tekstiil|textíll|текстиль|染織|織物|テキスタイル|纺织|紡織|织物|منسوجات|نسيج' },
  { en: ['ceramics', 'ceramic', 'pottery', 'porcelain'], fr: ['céramique', 'céramiques'], ko: ['도자'],
    alt: 'keramik|porzellan|cerámica|ceramica|cerâmica|keramiek|keramikk|keramiikka|keramika|ceramika|kerámia|ceramică|keraamika|keramík|leirlist|seramik|керамика|фарфор|陶磁器|陶芸|やきもの|陶瓷|陶艺|خزف|فخار' },
  { en: ['celadon'], fr: ['céladon'], ko: ['청자'], alt: 'seladon|celadón|селадон|青磁|青瓷' },
  { en: ['sculpture', 'sculptures'], fr: ['sculpture', 'sculptures'], ko: ['조각'],
    alt: 'skulptur|bildhauerei|escultura|scultura|beeldhouwkunst|veistos|kuvanveisto|socha|sochařství|sochárstvo|rzeźba|szobor|szobrászat|sculptură|skulptuur|höggmynd|skúlptúr|heykel|скульптура|彫刻|雕塑|雕刻|نحت|منحوتات' },
  { en: ['print', 'prints', 'printmaking', 'woodcut', 'woodblock print'], fr: ['estampe', 'estampes', 'gravure'], ko: ['판화'],
    alt: 'druckgrafik|holzschnitt|grabado|stampa|incisione|gravura|prent|prenten|grafik|grafikk|grafiikka|grafika|drzeworyt|metszet|gravură|graafika|grafík|gravür|гравюра|版画|版畫|طباعة فنية' },
  { en: ['drawing', 'drawings'], fr: ['dessin', 'dessins'], ko: ['드로잉'],
    alt: 'zeichnung|dibujo|disegno|desenho|tekening|teckning|tegning|piirustus|kresba|rysunek|rajz|desen|joonistus|teikning|çizim|рисунок|素描|ドローイング|رسومات' },
  { en: ['calligraphy'], fr: ['calligraphie'], ko: ['서예'],
    alt: 'kalligrafie|caligrafía|calligrafia|caligrafia|kalligrafi|kalligrafia|kaligrafie|kaligrafia|kalligráfia|caligrafie|kalligraafia|skrautskrift|hat sanatı|kaligrafi|каллиграфия|書道|书法|書法|خط عربي' },
  { en: ['folk painting', 'minhwa'], fr: ['peinture populaire'], ko: ['민화'], alt: '民画|民畫' },
  { en: ['craft', 'crafts'], fr: ['artisanat'], ko: ['공예'],
    alt: 'kunsthandwerk|artesanía|artigianato|artesanato|kunstnijverheid|konsthantverk|kunsthåndværk|kunsthåndverk|käsityö|řemeslo|remeslo|rzemiosło|kézművesség|iparművészet|meșteșug|käsitöö|handverk|el sanatları|ремесло|прикладное искусство|工芸|工艺|工藝|حرف يدوية' },
  { en: ['design'], fr: ['design'], ko: ['디자인'],
    alt: 'diseño|ontwerp|formgivning|muotoilu|dizajn|projektowanie|dizájn|disain|hönnun|tasarım|дизайн|デザイン|设计|設計|تصميم' },
  { en: ['architecture'], fr: ['architecture'], ko: ['건축'],
    alt: 'architektur|arquitectura|architettura|arquitetura|architectuur|arkitektur|arkkitehtuuri|architektura|architektúra|építészet|arhitectură|arhitektuur|arkitektúr|mimari|mimarlık|архитектура|建築|建筑|عمارة|هندسة معمارية' },
  { en: ['contemporary art'], fr: ['art contemporain'], ko: ['현대미술'],
    alt: 'zeitgenössische kunst|gegenwartskunst|arte contemporáneo|arte contemporanea|arte contemporânea|hedendaagse kunst|samtidskonst|samtidskunst|nykytaide|současné umění|súčasné umenie|sztuka współczesna|kortárs művészet|artă contemporană|nüüdiskunst|samtímalist|çağdaş sanat|современное искусство|現代美術|現代アート|当代艺术|當代藝術|فن معاصر' },
  { en: ['media art', 'digital art', 'new media'], fr: ['art numérique'], ko: ['미디어아트'],
    alt: 'medienkunst|digitale kunst|arte digital|arte digitale|mediakunst|mediekonst|mediekunst|mediataide|digitální umění|digitálne umenie|sztuka cyfrowa|médiaművészet|artă digitală|meediakunst|dijital sanat|медиаискусство|цифровое искусство|メディアアート|媒体艺术|数字艺术|數位藝術|فن رقمي' },
  { en: ['impressionism', 'impressionist', 'impressionists'], fr: ['impressionnisme', 'impressionnistes'], ko: ['인상주의'],
    alt: 'impressionismus|impresionismo|impressionismo|impressionisme|impressionism|impresjonisme|impressionismi|impresionismus|impresionizmus|impresjonizm|impresszionizmus|impresionism|impressjónismi|izlenimcilik|empresyonizm|импрессионизм|印象派|印象主義|印象主义|الانطباعية' },
  { en: ['landscape', 'landscapes'], fr: ['paysage', 'paysages'], ko: ['풍경'],
    alt: 'landschaft|paisaje|paesaggio|paisagem|landschap|landskap|landskab|maisema|krajina|pejzaż|krajobraz|tájkép|peisaj|maastik|landslag|manzara|пейзаж|風景|風景画|风景|山水|مناظر طبيعية' },
  { en: ['portrait', 'portraits'], fr: ['portrait', 'portraits'], ko: ['초상'],
    alt: 'porträt|bildnis|retrato|ritratto|portret|porträtt|portræt|portrett|muotokuva|portrét|portré|arckép|portree|andlitsmynd|portre|портрет|肖像|肖像画|ポートレート|بورتريه|صورة شخصية' },
  { en: ['flower', 'flowers'], fr: ['fleur', 'fleurs'], ko: ['꽃'],
    alt: 'blume|blumen|flor|flores|fiore|fiori|bloem|bloemen|blomma|blommor|blomst|blomster|kukka|kukat|květina|květiny|kvet|kvety|kwiat|kwiaty|virág|floare|flori|lill|lilled|blóm|çiçek|цветы|цветок|花|زهور|زهرة' },
  { en: ['garden', 'gardens'], fr: ['jardin', 'jardins'], ko: ['정원'],
    alt: 'garten|jardín|giardino|jardim|tuin|trädgård|hage|puutarha|zahrada|záhrada|ogród|kert|grădină|garður|bahçe|сад|庭園|花园|花園|庭园|حديقة' },
  { en: ['sea', 'ocean'], fr: ['mer', 'océan'], ko: ['바다'],
    alt: 'meer|mar|mare|zee|hav|meri|moře|morze|tenger|haf|deniz|море|海|海洋|بحر' },
  { en: ['light'], fr: ['lumière'], ko: ['빛'],
    alt: 'licht|luz|luce|ljus|lys|valo|světlo|svetlo|światło|fény|lumină|valgus|ljós|ışık|свет|光|ضوء|نور' },
  { en: ['history'], fr: ['histoire'], ko: ['역사'],
    alt: 'geschichte|historia|storia|história|geschiedenis|historie|történelem|istorie|ajalugu|tarih|история|歴史|历史|歷史|تاريخ' },
  { en: ['map', 'maps'], fr: ['carte', 'cartes'], ko: ['지도'],
    alt: 'landkarte|mapa|mappa|kaart|karta|kort|kart|kartta|térkép|hartă|harita|карта|地図|地图|地圖|خريطة' },
  { en: ['manuscript', 'manuscripts'], fr: ['manuscrit', 'manuscrits'], ko: ['고문서'],
    alt: 'handschrift|manuskript|manuscrito|manoscritto|handskrift|håndskrift|käsikirjoitus|rukopis|rękopis|kézirat|manuscris|käsikiri|handrit|el yazması|рукопись|写本|古文書|手稿|مخطوطة|مخطوطات' },
  { en: ['trade'], fr: ['commerce'], ko: ['무역'],
    alt: 'comercio|commercio|comércio|kauppa|obchod|kereskedelem|comerț|kaubandus|verslun|ticaret|торговля|交易|貿易|贸易|تجارة' },
  { en: ['comics', 'manga', 'webtoon'], fr: ['bande dessinée', 'bd'], ko: ['만화'],
    alt: 'comic|cómic|historieta|fumetto|fumetti|quadrinhos|banda desenhada|stripverhaal|serier|tegneserie|sarjakuva|komiks|képregény|benzi desenate|koomiks|myndasaga|çizgi roman|комикс|комиксы|漫画|マンガ|漫畫|قصص مصورة' },
  { en: ['animation'], fr: ['animation'], ko: ['애니메이션'],
    alt: 'trickfilm|animación|animazione|animação|animatie|animasjon|animaatio|animace|animácia|animacja|animáció|animație|animatsioon|teiknimynd|animasyon|анимация|мультфильм|アニメ|アニメーション|动画|動畫|رسوم متحركة' },
  { en: ['children', 'kids'], fr: ['enfants'], ko: ['어린이'],
    alt: 'kinder|niños|infantil|bambini|crianças|kinderen|børn|lapset|děti|deti|dzieci|gyerekek|copii|lapsed|börn|çocuk|çocuklar|дети|子ども|子供|儿童|兒童|أطفال' },
  { en: ['monet', 'claude monet'], fr: ['monet'], ko: ['모네'], alt: 'моне|モネ|莫奈|مونيه' },
  { en: ['van gogh', 'vincent van gogh'], fr: ['van gogh'], ko: ['고흐', '반 고흐'], alt: 'ван гог|ゴッホ|梵高|梵谷|فان غوخ' },
  { en: ['picasso', 'pablo picasso'], fr: ['picasso'], ko: ['피카소'], alt: 'пикассо|ピカソ|毕加索|畢卡索|بيكاسو' },
  { en: ['renoir'], fr: ['renoir'], ko: ['르누아르'], alt: 'ренуар|ルノワール|雷诺阿|雷諾瓦|رينوار' },
  { en: ['cezanne'], fr: ['cézanne'], ko: ['세잔'], alt: 'сезанн|セザンヌ|塞尚|سيزان' },
  { en: ['matisse'], fr: ['matisse'], ko: ['마티스'], alt: 'матисс|マティス|马蒂斯|馬蒂斯|ماتيس' },
];

/**
 * Comparison form: lower case, accents and Arabic vowel marks removed, spaces and punctuation dropped,
 * so "Water-Lilies", "waterlilies" and "WATER LILIES" compare equal, as do "Nymphéas" and "nympheas".
 */
export const norm = (s: string) =>
  s.normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
    .replace(/['’\-_.·\s]+/g, '');

const LOOKUP = new Map<string, number>();
GLOSSARY.forEach((c, i) => {
  for (const term of [...c.en, ...c.fr, ...c.ko, ...c.alt.split('|')]) LOOKUP.set(norm(term), i);
});

function conceptOf(words: string[]): number | undefined {
  const k = norm(words.join(' '));
  if (!k) return undefined;
  return LOOKUP.get(k) ?? (k.endsWith('s') ? LOOKUP.get(k.slice(0, -1)) : undefined);
}

/**
 * The keyword in the source's language. Whole phrase first, then the longest known phrases word by word
 * ("Monet Seerosen" → "모네 수련"); words the glossary does not know stay as typed.
 */
export function localizeKeyword(query: string, lang: SourceLang): { term: string; changed: boolean } {
  const q = query.trim();
  if (!q) return { term: q, changed: false };
  const words = q.split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    let hit: { len: number; concept: number } | undefined;
    for (let len = Math.min(4, words.length - i); len >= 1 && !hit; len--) {
      const c = conceptOf(words.slice(i, i + len));
      if (c !== undefined) hit = { len, concept: c };
    }
    if (hit) { out.push(GLOSSARY[hit.concept]![lang][0]!); i += hit.len; }
    else { out.push(words[i]!); i += 1; }
  }
  const term = out.join(' ');
  return { term, changed: norm(term) !== norm(q) };
}

/** For tests: every spelling must point at exactly one concept. */
export function glossaryCollisions(): string[] {
  const seen = new Map<string, number>();
  const clashes: string[] = [];
  GLOSSARY.forEach((c, i) => {
    for (const term of [...c.en, ...c.fr, ...c.ko, ...c.alt.split('|')]) {
      const k = norm(term);
      const prev = seen.get(k);
      if (prev !== undefined && prev !== i) clashes.push(term);
      seen.set(k, i);
    }
  });
  return clashes;
}
