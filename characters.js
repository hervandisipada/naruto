window.NARUTO_CHARACTERS = [
  "Asuma",
  "Asura",
  "Boruto",
  "Boruto (Alat Ninja)",
  "Boruto (Karma)",
  "Boruto (Karma Evolusi)",
  "Boruto (Ujian Chuunin)",
  "Boro",
  "Chiyo",
  "Chouji",
  "Chouji (Boruto)",
  "Chouji (Kecil)",
  "Danzo",
  "Darui",
  "Darui (Boruto)",
  "Deidara",
  "Delta",
  "Gaara",
  "Gaara (Boruto)",
  "Gaara (Kecil)",
  "Gaara (Pertemuan Lima Kage)",
  "Gaara (Perang Ninja)",
  "Guy",
  "Guy (Perang Ninja)",
  "Hagoromo",
  "Han",
  "Hanabi",
  "Hanabi (Shippuden)",
  "Hanzou",
  "Hashirama",
  "Hashirama (Edo Tensei)",
  "Hidan",
  "Haku",
  "Hinata",
  "Hinata (Boruto)",
  "Hinata (Kecil)",
  "Hiruzen",
  "Ino",
  "Ino (Boruto)",
  "Ino (Kecil)",
  "Indra",
  "Iruka",
  "Isshiki",
  "Itachi",
  "Jigen",
  "Jiraiya",
  "Jiroubou",
  "Juugo",
  "Kaguya",
  "Kabuto",
  "Kabuto (Jubah Ular)",
  "Kabuto (Petapa)",
  "Kakashi",
  "Kakashi (Boruto)",
  "Kakashi (Dua Sharingan)",
  "Kakashi (Kecil)",
  "Kakashi (Perang Ninja)",
  "Kankurou",
  "Kankurou (Boruto)",
  "Kankurou (Kecil)",
  "Karin",
  "Kawaki",
  "Kawaki (Karma Evolusi)",
  "Kiba",
  "Kiba (Boruto)",
  "Kiba (Kecil)",
  "Killer Bee",
  "Killer Bee (Samehada)",
  "Kimimaro",
  "Kinshiki",
  "Kisame",
  "Konan",
  "Konohamaru",
  "Kurenai",
  "Kushina",
  "Lee",
  "Lee (Boruto)",
  "Lee (Kecil)",
  "Madara",
  "Madara (Edo Tensei Lepas)",
  "Madara (Petapa Enam Jalan)",
  "Mei",
  "Minato",
  "Minato (Edo Tensei)",
  "Mifune",
  "Mitsuki",
  "Mizukage Kedua",
  "Momoshiki",
  "Nagato",
  "Nanashi",
  "Naruto",
  "Naruto (Bola Berekor)",
  "Naruto (Boruto)",
  "Naruto (Kecil)",
  "Naruto (Link Kurama)",
  "Naruto (Mode Barion)",
  "Naruto (Petapa)",
  "Naruto (Petapa Enam Jalan)",
  "Naruto (Rentetan Rasengan Raksasa)",
  "Naruto (The Last)",
  "Neji",
  "Neji (Kecil)",
  "Obito",
  "Obito (Jinchuriki Ekor Sepuluh)",
  "Obito (Kecil)",
  "Obito (Pelarian)",
  "Oonoki",
  "Orochimaru",
  "Pain",
  "Pria Bertopeng",
  "Raikage A",
  "Raikage Ketiga",
  "Rasa",
  "Rin",
  "Roushi",
  "Sakon/Ukon",
  "Sai",
  "Sai (Boruto)",
  "Sakura",
  "Sakura (Boruto)",
  "Sakura (Kecil)",
  "Sarada",
  "Sarada (Chidori)",
  "Sasori",
  "Sasuke",
  "Sasuke (Bayangan Pendukung)",
  "Sasuke (Boruto)",
  "Sasuke (Kecil)",
  "Sasuke (Kecil - Pakaian Akhir)",
  "Sasuke (Mangekyou Abadi)",
  "Sasuke (Pertemuan Lima Kage)",
  "Sasuke (Rinne Sharingan)",
  "Sasuke (Taka)",
  "Sasuke (The Last)",
  "Shikamaru",
  "Shikamaru (Boruto)",
  "Shikamaru (Kecil)",
  "Shino",
  "Shino (Boruto)",
  "Shino (Kecil)",
  "Shisui",
  "Suigetsu",
  "Tayuya",
  "Temari",
  "Temari (Boruto)",
  "Temari (Kecil)",
  "Tenten",
  "Tenten (Boruto)",
  "Tenten (Kecil)",
  "Tobirama",
  "Tsuchikage Kedua",
  "Tsunade",
  "Tobi",
  "Tobi (Perang Ninja)",
  "Utakata",
  "Yagura",
  "Yamato",
  "Yugito",
  "Zabuza"
];

window.NARUTO_VIP_SROBOT_CHARACTERS = [
  "Darui (Semua)",
  "Gaara (Boruto)",
  "Guy PDS",
  "Hanzou",
  "Hashirama (Edo Tensei)",
  "Ino (Kecil)",
  "Kabuto Sage",
  "Kakashi DMS",
  "Kiba (Semua)",
  "Lee (Semua)",
  "Minato (Edo Tensei)",
  "Mitsuki",
  "Raikage Ketiga",
  "Rasa",
  "Sai (Semua)",
  "Sarada (Kanan)",
  "Sasuke Kirin",
  "Sasuke Mangekyo Sharingan",
  "Shisui"
];

window.NARUTO_VIP_SROBOT_FREE_LOCKED_CHARACTERS = ["Sarada"];
window.NARUTO_BANNED_CHARACTERS = ["Konohamaru"];

window.NARUTO_CHARACTER_RULES = (() => {
  const normalizeName = character => String(character || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const normalizeLoose = character => normalizeName(character)
    .replace(/[()\[\]{}\-_.:,;'"`!?/\\|+&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const getStandardCharacters = provided => Array.isArray(provided)
    ? provided
    : Array.isArray(window.NARUTO_CHARACTERS) ? window.NARUTO_CHARACTERS : [];
  const getVipSrobotCharacters = () => window.NARUTO_VIP_SROBOT_CHARACTERS || [];
  const getOptions = standardCharacters => [...new Set([
    ...getStandardCharacters(standardCharacters),
    ...getVipSrobotCharacters()
  ])].sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));

  const BANNED_EXACT_ALIASES = new Set([
    'konohamaru',
    'konohamaru sarutobi',
    'konohamaru boruto',
    'konohamaru kecil',
    'konohamaru shippuden',
    'konohamaru sensei',
    'konohamru',
    'kono hamaru'
  ]);

  const VIP_SROBOT_FAMILY_NAMES = new Set([
    'darui',
    'kiba',
    'lee',
    'rock lee',
    'sai'
  ]);

  // Kombinasi alias karakter khusus VIP/SROBOT (disesuaikan dengan list NARUTO_CHARACTERS & NARUTO_VIP_SROBOT_CHARACTERS)
  const VIP_SROBOT_EXACT_ALIASES = new Set([
    // Darui (Semua)
    'darui', 'darui boruto', 'darui shippuden', 'darui perang', 'darui raikage', 'raikage darui', 'darui semua',
    // Gaara (Boruto)
    'gaara boruto', 'gaara brt', 'gaara dewasa', 'gaara adult', 'gaara era boruto', 'kazekage gaara boruto',
    'gaara pomed', 'gara pomed', 'gara boruto',
    // Guy PDS / Guy (Perang Ninja)
    'guy perang ninja', 'guy perang', 'guy pds', 'guy 8 gate', 'guy 8 gates', 'guy eight gates',
    'guy gerbang 8', 'guy gerbang delapan', 'guy night guy', 'might guy pds', 'might guy perang',
    'might guy perang ninja', 'might guy 8 gate', 'gai pds', 'gai perang', 'gai perang ninja', 'gai 8 gate',
    'guy pdn', 'guy malam', 'guymalam',
    // Hanzou
    'hanzou', 'hanzo', 'hanzou salamander', 'hanzo salamander', 'hanzou of the salamander',
    // Hashirama (Edo Tensei)
    'hashirama edo tensei', 'hashirama edo', 'hashirama et', 'hashirama edotensei',
    'senju hashirama edo', 'hashirama senju edo', 'hokage 1 edo', 'hokage pertama edo',
    'hasindo', 'hasido', 'hashido', 'hashi edo', 'hasi edo',
    // Ino (Kecil)
    'ino kecil', 'ino pts', 'ino kid', 'ino genin', 'ino young', 'ino child',
    'inocil', 'ino cil', 'ino cilik', 'inokid',
    // Kabuto Sage / Kabuto (Petapa)
    'kabuto petapa', 'Kabuto Sage', 'kabuto 6 jalan', 'kabuto sage', 'kabuto sage mode',
    'kabuto senin', 'kabuto sennin', 'kabuto dragon sage', 'kabuto rikudo', 'kabuto naga',
    'kabuto sg', 'kbt sg', 'kabuto putih', 'kbt ptp', 'kabuto enam jalan',
    // Kakashi DMS / Kakashi (Dua Sharingan)
    'kakashi dua sharingan', 'kakashi 2 sharingan', 'kakashi double sharingan', 'kakashi dual sharingan',
    'kakashi dms', 'kakashi susanoo', 'kakashi susano', 'kakashi double ms', 'kakashi dual ms',
    'kakashi kilat', 'kks kilat', 'kilat', 'kks dms', 'kakashi klt', 'kks klt', 'klt',
    // Kiba (Semua)
    'kiba', 'kiba boruto', 'kiba kecil', 'kiba pts', 'kiba kid', 'kiba shippuden', 'kiba akamaru', 'kiba inuzuka', 'kiba semua',
    // Lee (Semua)
    'lee', 'lee boruto', 'lee kecil', 'lee pts', 'lee kid', 'lee shippuden', 'lee mabuk', 'lee drunken', 'lee semua',
    'rock lee', 'rock lee boruto', 'rock lee kecil', 'rock lee shippuden', 'rock lee pts',
    // Minato (Edo Tensei)
    'minato edo tensei', 'minato edo', 'minato et', 'minato edotensei',
    'minato kcm', 'minato kurama', 'minato kyubi', 'minato jinchuriki', 'minato chakra kurama',
    'hokage 4 edo', 'namikaze minato edo',
    'mindo', 'mnt edo', 'mnto edo', 'mntdo',
    // Mitsuki
    'mitsuki', 'mitsuki sage', 'mitsuki sage mode', 'mitsuki boruto', 'mitsuki ular',
    'mtski',
    // Raikage Ketiga
    'raikage ketiga', 'raikage 3', 'raikage ke 3', 'raikage ke3', 'raikage tiga',
    '3rd raikage', 'third raikage', 'raikage iii', 'ay ketiga',
    // Rasa
    'rasa', 'rasa kazekage', 'rasa edo', 'kazekage 4', 'kazekage keempat', 'kazekage ke 4', '4th kazekage', 'fourth kazekage',
    // Sai (Semua)
    'sai', 'sai boruto', 'sai shippuden', 'sai yamanaka', 'sai semua',
    // Sarada & Sarada (Kanan)
    'sarada', 'sarada kanan', 'sarada right', 'sarada uchiha', 'uchiha sarada',
    'saranan',
    // Sasuke Kirin & Sasuke Mangekyo Sharingan
    'kirin', 'sasuke kirin', 'saske kirin', 'ssk kirin', 'sasuke hebi kirin',
    'sasuke mangekyo sharingan', 'sasuke mangekyou sharingan', 'sasuke mangekyo', 'sasuke mangekyou',
    'sasuke ms', 'ssk ms', 'ssk dms', 'sasuke dms', 'sasuke mangekyou abadi', 'sasuke mangekyo abadi', 'sasuke ems',
    'sasuke pertemuan lima kage', 'sasuke 5 kage', 'sasuke kage summit',
    // Shisui
    'shisui', 'shisui uchiha', 'uchiha shisui', 'sisui', 'shisui susanoo', 'shisui kotoamatsukami',
    'susi', 'sisu', 'susiu'
  ]);

  const isBanned = character => {
    const normalized = normalizeName(character);
    const loose = normalizeLoose(character);
    const baseName = normalized.split(' (')[0];
    const looseFirstWord = loose.split(' ')[0];
    if (BANNED_EXACT_ALIASES.has(loose) || BANNED_EXACT_ALIASES.has(looseFirstWord)) return true;
    return (window.NARUTO_BANNED_CHARACTERS || []).some(banned => {
      const bannedName = normalizeName(banned);
      const bannedLoose = normalizeLoose(banned);
      return normalized === bannedName || baseName === bannedName || loose === bannedLoose || looseFirstWord === bannedLoose;
    });
  };

  const isVipSrobotFamilyCharacter = character => {
    const normalized = normalizeName(character);
    const loose = normalizeLoose(character);
    const firstWord = loose.split(' ')[0];
    if (VIP_SROBOT_FAMILY_NAMES.has(loose) || VIP_SROBOT_FAMILY_NAMES.has(firstWord)) {
      return true;
    }
    const familySuffix = ' (semua)';
    return getVipSrobotCharacters().some(option => {
      const specialCharacter = normalizeName(option);
      if (!specialCharacter.endsWith(familySuffix)) return false;
      const familyName = specialCharacter.slice(0, -familySuffix.length);
      return normalized === familyName || normalized.startsWith(`${familyName} (`);
    });
  };

  const getAvailability = (character, type, standardCharacters) => {
    if (isBanned(character)) {
      return { allowed: false, reason: 'DILARANG', message: `Karakter ${character} dilarang dipilih.` };
    }

    const selectedType = String(type || 'FREE').toUpperCase();
    const normalized = normalizeName(character);
    const loose = normalizeLoose(character);
    const vipCharacters = getVipSrobotCharacters();
    const isExactVipSrobotCharacter = vipCharacters.some(
      option => normalizeName(option) === normalized || normalizeLoose(option) === loose
    );
    const isFreeRestrictedCharacter = (window.NARUTO_VIP_SROBOT_FREE_LOCKED_CHARACTERS || [])
      .some(option => normalizeName(option) === normalized || normalizeLoose(option) === loose);

    if (selectedType === 'FREE' && (
      isVipSrobotFamilyCharacter(character) ||
      isFreeRestrictedCharacter ||
      isExactVipSrobotCharacter ||
      VIP_SROBOT_EXACT_ALIASES.has(loose)
    )) {
      return {
        allowed: false,
        reason: 'KHUSUS VIP/SROBOT',
        message: 'Karakter ini hanya tersedia untuk tier VIP/SROBOT.'
      };
    }

    return { allowed: true, reason: '', message: '' };
  };

  return { getOptions, getAvailability, normalizeName, normalizeLoose };
})();
