// English is the base language; Slovak and Czech follow the language of the phone.
type Entry = [en: string, sk: string, cs: string];

const texts = {
  library: ['Library', 'Knižnica', 'Knihovna'],
  settings: ['Settings', 'Nastavenia', 'Nastavení'],
  local: ['Songs', 'Skladby', 'Skladby'],
  favorites: ['Favorites', 'Obľúbené', 'Oblíbené'],
  search: ['Search', 'Hľadať', 'Hledat'],
  clear: ['Clear text', 'Vymazať text', 'Vymazat text'],
  newest: ['Newest', 'Najnovšie', 'Nejnovější'],
  oldest: ['Oldest', 'Najstaršie', 'Nejstarší'],
  add: ['Add music', 'Pridať hudbu', 'Přidat hudbu'],
  addHint: ['Opens the Files app', 'Otvorí sa appka Súbory', 'Otevře se aplikace Soubory'],
  addFolder: ['Add a whole folder', 'Pridať celú zložku', 'Přidat celou složku'],
  addFolderHint: ['An album: open the folder and tap Open', 'Album: vojdi do zložky a ťukni na Otvoriť', 'Album: vejdi do složky a ťukni na Otevřít'],
  addFolderOld: ['Needs iOS 18.4 or newer', 'Potrebuje iOS 18.4 alebo novší', 'Potřebuje iOS 18.4 nebo novější'],
  addFolderDrive: ['Is the folder grey and cannot be picked? The app it belongs to, such as Google Drive, does not allow it. Copy it to On My iPhone in Files, or pick its songs one by one.', 'Je zložka šedá a nedá sa vybrať? Nedovoľuje to appka, ktorej patrí, napríklad Google Drive. V Súboroch si ju skopíruj do Môj iPhone, alebo označ jej skladby.', 'Je složka šedá a nedá se vybrat? Nedovoluje to aplikace, které patří, například Google Drive. V Souborech si ji zkopíruj do Můj iPhone, nebo označ její skladby.'],
  addSong: ['Add a song', 'Pridať skladbu', 'Přidat skladbu'],
  addSongHint: ['You can also select more of them', 'Môžeš ich označiť aj viac', 'Můžeš jich označit i víc'],
  albumTitle: ['This looks like an album', 'Vyzerá to na album', 'Vypadá to na album'],
  albumText: ['{n} from “{a}”', '{n} z albumu „{a}“', '{n} z alba „{a}“'],
  albumYes: ['Put into the album “{a}”', 'Dať do albumu „{a}“', 'Dát do alba „{a}“'],
  albumNo: ['Leave outside albums', 'Nechať mimo albumu', 'Nechat mimo album'],
  shareFailed: ['This file cannot be shared from here.', 'Tento súbor sa odtiaľto nedá poslať.', 'Tento soubor se odtud nedá poslat.'],
  errGeneral: ['Something went wrong. Try again.', 'Niečo sa nepodarilo. Skús to znova.', 'Něco se nepovedlo. Zkus to znovu.'],
  album: ['Album', 'Album', 'Album'],
  newFolder: ['New album', 'Nový album', 'Nové album'],
  folderName: ['Album name', 'Názov albumu', 'Název alba'],
  create: ['Create', 'Vytvoriť', 'Vytvořit'],
  save: ['Save', 'Uložiť', 'Uložit'],
  close: ['Close', 'Zavrieť', 'Zavřít'],
  back: ['Back', 'Späť', 'Zpět'],
  more: ['More options', 'Ďalšie možnosti', 'Další možnosti'],
  rename: ['Rename', 'Premenovať', 'Přejmenovat'],
  renameMerges: ['An album with this name exists. Their songs will be joined.', 'Album s týmto názvom už existuje. Skladby sa spoja doň.', 'Album s tímto názvem už existuje. Skladby se spojí do něj.'],
  deleteFolder: ['Delete album', 'Vymazať album', 'Smazat album'],
  deleteFolderConfirm: ['Tap again to delete, including {n}', 'Ťukni znova, vymaže sa aj {n}', 'Ťukni znovu, smaže se i {n}'],
  delete: ['Delete', 'Vymazať', 'Smazat'],
  confirmDelete: ['Tap again to delete', 'Ťukni znova na vymazanie', 'Ťukni znovu pro smazání'],
  moveTo: ['Move to album', 'Presunúť do albumu', 'Přesunout do alba'],
  copyTo: ['Copy to album', 'Kopírovať do albumu', 'Kopírovat do alba'],
  noFolder: ['Outside albums', 'Mimo albumu', 'Mimo album'],
  addFavorite: ['Add to favorites', 'Pridať do obľúbených', 'Přidat do oblíbených'],
  removeFavorite: ['Remove from favorites', 'Odobrať z obľúbených', 'Odebrat z oblíbených'],
  share: ['Share', 'Zdieľať', 'Sdílet'],
  shareFile: ['Send the file itself', 'Poslať samotný súbor', 'Poslat samotný soubor'],
  shareFileHint: ['AirDrop, Messages, WhatsApp, save to iCloud Drive', 'AirDrop, Správy, WhatsApp, uloženie na iCloud Drive', 'AirDrop, Zprávy, WhatsApp, uložení na iCloud Drive'],
  play: ['Play', 'Prehrať', 'Přehrát'],
  pause: ['Pause', 'Pozastaviť', 'Pozastavit'],
  next: ['Next', 'Ďalšia', 'Další'],
  previous: ['Previous', 'Predchádzajúca', 'Předchozí'],
  repeatOff: ['Repeat: off', 'Opakovanie: vypnuté', 'Opakování: vypnuto'],
  repeatAll: ['Repeat: all', 'Opakovanie: všetky', 'Opakování: vše'],
  repeatOne: ['Repeat: one', 'Opakovanie: jedna', 'Opakování: jedna'],
  collapse: ['Collapse player', 'Zbaliť prehrávač', 'Sbalit přehrávač'],
  showInLibrary: ['Show in the library', 'Ukázať v knižnici', 'Ukázat v knihovně'],
  expand: ['Expand player', 'Rozbaliť prehrávač', 'Rozbalit přehrávač'],
  position: ['Position in the song', 'Pozícia v skladbe', 'Pozice ve skladbě'],
  emptyTitle: ['No songs yet', 'Zatiaľ žiadne skladby', 'Zatím žádné skladby'],
  emptyText: ['Add your recordings and they will play even without internet.', 'Pridaj svoje nahrávky a budú hrať aj bez internetu.', 'Přidej svoje nahrávky a budou hrát i bez internetu.'],
  emptyFolder: ['This album is empty. Add songs here, or hold a song in the library and drag it onto the album.', 'Album je prázdny. Pridaj sem skladby, alebo v knižnici podrž skladbu a presuň ju na album.', 'Album je prázdné. Přidej sem skladby, nebo v knihovně podrž skladbu a přetáhni ji na album.'],
  emptyFavorites: ['Tap the heart in the player and the song will appear here.', 'Ťukni na srdiečko v prehrávači a skladba sa objaví tu.', 'Ťukni na srdíčko v přehrávači a skladba se objeví tady.'],
  noResults: ['Nothing matches “{q}”.', 'Pre „{q}“ sa nič nenašlo.', 'Pro „{q}“ se nic nenašlo.'],
  installTitle: ['Put Trax on your Home Screen first', 'Najprv si daj Trax na plochu', 'Nejdřív si dej Trax na plochu'],
  installText: ['In Safari tap Share, then “Add to Home Screen”. Open Trax from its icon: songs added here in Safari would not show up there.', 'V Safari ťukni na Zdieľať a potom „Pridať na plochu“. Trax potom otváraj cez ikonku: skladby pridané tu v Safari by sa v nej nezobrazili.', 'V Safari ťukni na Sdílet a potom „Přidat na plochu“. Trax pak otevírej přes ikonku: skladby přidané tady v Safari by se v ní nezobrazily.'],
  appearance: ['Appearance', 'Vzhľad', 'Vzhled'],
  light: ['Light', 'Svetlý', 'Světlý'],
  dark: ['Dark', 'Tmavý', 'Tmavý'],
  system: ['System', 'Podľa systému', 'Podle systému'],
  storage: ['Storage', 'Úložisko', 'Úložiště'],
  libraryUses: ['Library takes up', 'Knižnica zaberá', 'Knihovna zabírá'],
  deleteAll: ['Delete all songs', 'Vymazať všetky skladby', 'Smazat všechny skladby'],
  deleteAllHint: ['Including albums. The originals in Files stay.', 'Aj s albumami. Originály v Súboroch zostanú.', 'I s alby. Originály v Souborech zůstanou.'],
  deleteAllConfirm: ['Tap again to delete {n}', 'Ťukni znova, vymaže sa {n}', 'Ťukni znovu, smaže se {n}'],
  allDeleted: ['The library is empty', 'Knižnica je prázdna', 'Knihovna je prázdná'],
  songsInPhone: ['In the phone', 'V telefóne', 'V telefonu'],
  waiting: ['iPhone is preparing the music…', 'iPhone pripravuje hudbu…', 'iPhone připravuje hudbu…'],
  waitingText: ['Music that is only on iCloud has to download first, which can take minutes. Keep Trax open, the songs will add themselves.', 'Hudba, ktorá je len na iCloude, sa musí najprv stiahnuť a to môže trvať aj minúty. Nechaj Trax otvorený, skladby sa pridajú samy.', 'Hudba, která je jen na iCloudu, se musí nejdřív stáhnout a to může trvat i minuty. Nech Trax otevřený, skladby se přidají samy.'],
  pickAgain: ['Pick again', 'Vybrať znova', 'Vybrat znovu'],
  pickAgainHint: ['Works only once the iPhone has finished', 'Zareaguje, až keď iPhone skončí s prípravou', 'Zareaguje, až když iPhone skončí s přípravou'],
  importing: ['Adding {a} of {b}…', 'Pridávam {a} z {b}…', 'Přidávám {a} z {b}…'],
  imported: ['Added {n}', 'Pridané: {n}', 'Přidáno: {n}'],
  importKnown: ['Already here: {n}', 'Už tu boli: {n}', 'Už tu byly: {n}'],
  importFailed: ['Could not add: {n}', 'Nepodarilo sa pridať: {n}', 'Nepodařilo se přidat: {n}'],
  albumExists: ['An album with this name already exists. Pick another name.', 'Album s týmto názvom už existuje. Zvoľ iný názov.', 'Album s tímto názvem už existuje. Zvol jiný název.'],
  storageFailed: ['Your library could not be opened', 'Knižnica sa nedala otvoriť', 'Knihovnu se nepodařilo otevřít'],
  storageFailedText: ['iPhone did not let Trax into its storage. Your songs were not deleted. Try again, and if that does not help, close Trax and open it again.', 'iPhone nepustil Trax k úložisku. Skladby sa tým nevymazali. Skús to znova, a ak to nepomôže, Trax zavri a otvor.', 'iPhone nepustil Trax k úložišti. Skladby se tím nesmazaly. Zkus to znovu, a pokud to nepomůže, Trax zavři a otevři.'],
  tryAgain: ['Try again', 'Skúsiť znova', 'Zkusit znovu'],
  movedTo: ['Moved to {f}', 'Presunuté do {f}', 'Přesunuto do {f}'],
  movedOut: ['Moved out of the album', 'Presunuté mimo albumu', 'Přesunuto mimo album'],
  copiedOut: ['Copied outside albums', 'Skopírované mimo albumu', 'Zkopírováno mimo album'],
  playingFrom: ['Playing from this album', 'Hrá sa z tohto albumu', 'Hraje se z tohoto alba'],
  copiedTo: ['Copied to {f}', 'Skopírované do {f}', 'Zkopírováno do {f}'],
  errPlay: ['This file cannot be played on this device.', 'Tento súbor sa na tomto zariadení nedá prehrať.', 'Tento soubor se na tomto zařízení nedá přehrát.'],
  errNoAudio: ['No audio files in the selection.', 'Vo výbere nie sú žiadne hudobné súbory.', 'Ve výběru nejsou žádné hudební soubory.'],
  errFull: ['The phone is out of space.', 'V telefóne nie je dosť miesta.', 'V telefonu není dost místa.'],
} satisfies Record<string, Entry>;

export type TextKey = keyof typeof texts;

export function pickLanguage(languages: readonly string[]): 'en' | 'sk' | 'cs' {
  for (const l of languages) {
    const code = l.slice(0, 2).toLowerCase();
    if (code === 'en' || code === 'sk' || code === 'cs') return code;
  }
  return 'en';
}

export const language = pickLanguage(typeof navigator === 'undefined' ? [] : navigator.languages);
const column = { en: 0, sk: 1, cs: 2 }[language];

export function t(key: TextKey, values: Record<string, string | number> = {}): string {
  return texts[key][column].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

const songForms: Record<typeof language, Partial<Record<Intl.LDMLPluralRule, string>>> = {
  en: { one: 'song', other: 'songs' },
  sk: { one: 'skladba', few: 'skladby', other: 'skladieb' },
  cs: { one: 'skladba', few: 'skladby', other: 'skladeb' },
};

export function songCount(n: number, lang = language): string {
  const forms = songForms[lang];
  return `${n} ${forms[new Intl.PluralRules(lang).select(n)] ?? forms.other}`;
}

export function formatSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  const [value, unit] = mb >= 1024 ? [mb / 1024, 'GB'] : [mb, 'MB'];
  return `${value.toLocaleString(language, { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
