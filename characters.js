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
  "Guy Perang PDS",
  "Hanzou",
  "Hashirama (Edo Tensei)",
  "Ino (Kecil)",
  "Kabuto Enam Jalan",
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
  const getStandardCharacters = provided => Array.isArray(provided)
    ? provided
    : Array.isArray(window.NARUTO_CHARACTERS) ? window.NARUTO_CHARACTERS : [];
  const getVipSrobotCharacters = () => window.NARUTO_VIP_SROBOT_CHARACTERS || [];
  const getOptions = standardCharacters => [...new Set([
    ...getStandardCharacters(standardCharacters),
    ...getVipSrobotCharacters()
  ])].sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  const isBanned = character => {
    const normalized = normalizeName(character);
    const baseName = normalized.split(' (')[0];
    return (window.NARUTO_BANNED_CHARACTERS || []).some(banned => {
      const bannedName = normalizeName(banned);
      return normalized === bannedName || baseName === bannedName;
    });
  };
  const isVipSrobotFamilyCharacter = character => {
    const normalized = normalizeName(character);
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

    const selectedType = type || 'FREE';
    const normalized = normalizeName(character);
    const vipCharacters = getVipSrobotCharacters();
    const isExactVipSrobotCharacter = vipCharacters.some(
      option => normalizeName(option) === normalized
    );
    const standards = getStandardCharacters(standardCharacters);
    const isKnownCharacter = getOptions(standards).some(
      option => normalizeName(option) === normalized
    );
    const isStandardCharacter = standards.some(
      option => normalizeName(option) === normalized
    );
    const isFreeRestrictedCharacter = (window.NARUTO_VIP_SROBOT_FREE_LOCKED_CHARACTERS || [])
      .some(option => normalizeName(option) === normalized);

    if ((selectedType === 'VIP' || selectedType === 'SROBOT') && !isKnownCharacter) {
      return {
        allowed: false,
        reason: 'TIDAK TERDAFTAR',
        message: 'Karakter tidak ada di daftar karakter.'
      };
    }
    if (selectedType === 'FREE' && (
      isVipSrobotFamilyCharacter(character) ||
      isFreeRestrictedCharacter ||
      (isExactVipSrobotCharacter && !isStandardCharacter)
    )) {
      return {
        allowed: false,
        reason: 'KHUSUS VIP/SROBOT',
        message: 'Karakter ini hanya tersedia untuk tier VIP/SROBOT.'
      };
    }

    return { allowed: true, reason: '', message: '' };
  };

  return { getOptions, getAvailability, normalizeName };
})();
