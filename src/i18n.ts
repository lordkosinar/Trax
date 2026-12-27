// English is the base language; Slovak and Czech follow the language of the phone.
type Entry = [en: string, sk: string, cs: string];

const texts = {
  library: ['Library', 'Knižnica', 'Knihovna'],
  settings: ['Settings', 'Nastavenia', 'Nastavení'],
  local: ['Local', 'Lokálne', 'Lokální'],
  favorites: ['Favorites', 'Obľúbené', 'Oblíbené'],
  search: ['Search', 'Hľadať', 'Hledat'],
  clear: ['Clear text', 'Vymazať text', 'Vymazat text'],
  newest: ['Newest', 'Najnovšie', 'Nejnovější'],
  oldest: ['Oldest', 'Najstaršie', 'Nejstarší'],
  add: ['Add music', 'Pridať hudbu', 'Přidat hudbu'],
  addFiles: ['Choose files', 'Vybrať súbory', 'Vybrat soubory'],
  addFilesHint: ['From this phone, iCloud Drive or any app in Files', 'Z telefónu, iCloud Drive alebo inej appky v Súboroch', 'Z telefonu, iCloud Drivu nebo jiné aplikace v Souborech'],
  addFolder: ['Choose a whole folder', 'Vybrať celú zložku', 'Vybrat celou složku'],
  addFolderHint: ['Becomes a folder in Trax, with all its songs', 'V Traxe z nej vznikne zložka so všetkými skladbami', 'V Traxu z ní vznikne složka se všemi skladbami'],
  addLink: ['Open a link', 'Otvoriť odkaz', 'Otevřít odkaz'],
  addLinkHint: ['A Dropbox or Google Drive link someone sent you', 'Odkaz z Dropboxu alebo Google Drive, ktorý ti niekto poslal', 'Odkaz z Dropboxu nebo Google Drivu, který ti někdo poslal'],
  pasteLink: ['Paste the link here', 'Sem vlož odkaz', 'Sem vlož odkaz'],
  openAndPlay: ['Open and play', 'Otvoriť a prehrať', 'Otevřít a přehrát'],
  newFolder: ['New folder', 'Nová zložka', 'Nová složka'],
  folderName: ['Folder name', 'Názov zložky', 'Název složky'],
  create: ['Create', 'Vytvoriť', 'Vytvořit'],
  save: ['Save', 'Uložiť', 'Uložit'],
  cancel: ['Cancel', 'Zrušiť', 'Zrušit'],
  close: ['Close', 'Zavrieť', 'Zavřít'],
  back: ['Back', 'Späť', 'Zpět'],
  more: ['More options', 'Ďalšie možnosti', 'Další možnosti'],
  rename: ['Rename', 'Premenovať', 'Přejmenovat'],
  renameMerges: ['A folder with this name exists. Their songs will be joined.', 'Zložka s týmto názvom už existuje. Skladby sa spoja do nej.', 'Složka s tímto názvem už existuje. Skladby se spojí do ní.'],
  deleteFolder: ['Delete folder', 'Vymazať zložku', 'Smazat složku'],
  deleteFolderConfirm: ['Tap again to delete, including {n}', 'Ťukni znova, vymaže sa aj {n}', 'Ťukni znovu, smaže se i {n}'],
  delete: ['Delete', 'Vymazať', 'Smazat'],
  confirmDelete: ['Tap again to delete', 'Ťukni znova na vymazanie', 'Ťukni znovu pro smazání'],
  moveTo: ['Move to folder', 'Presunúť do zložky', 'Přesunout do složky'],
  copyTo: ['Copy to folder', 'Kopírovať do zložky', 'Kopírovat do složky'],
  noFolder: ['No folder', 'Bez zložky', 'Bez složky'],
  addFavorite: ['Add to favorites', 'Pridať do obľúbených', 'Přidat do oblíbených'],
  removeFavorite: ['Remove from favorites', 'Odobrať z obľúbených', 'Odebrat z oblíbených'],
  share: ['Share', 'Zdieľať', 'Sdílet'],
  shareFile: ['Send the file itself', 'Poslať samotný súbor', 'Poslat samotný soubor'],
  shareFileHint: ['AirDrop, Messages, WhatsApp, save to iCloud Drive', 'AirDrop, Správy, WhatsApp, uloženie na iCloud Drive', 'AirDrop, Zprávy, WhatsApp, uložení na iCloud Drive'],
  shareLinkVia: ['Create a link with {p}', 'Vytvoriť odkaz cez {p}', 'Vytvořit odkaz přes {p}'],
  shareUploadHint: ['Uploads the song first', 'Skladbu najprv nahrá', 'Skladbu nejdřív nahraje'],
  shareReadyHint: ['The song is already there', 'Skladba tam už je', 'Skladba tam už je'],
  sharePublic: ['Anyone who has the link can play the song.', 'Skladbu si pustí každý, kto má odkaz.', 'Skladbu si pustí každý, kdo má odkaz.'],
  uploading: ['Uploading and creating the link…', 'Nahrávam a vytváram odkaz…', 'Nahrávám a vytvářím odkaz…'],
  copyLink: ['Copy link', 'Kopírovať odkaz', 'Kopírovat odkaz'],
  copied: ['Copied', 'Skopírované', 'Zkopírováno'],
  send: ['Send', 'Poslať', 'Poslat'],
  play: ['Play', 'Prehrať', 'Přehrát'],
  pause: ['Pause', 'Pozastaviť', 'Pozastavit'],
  next: ['Next', 'Ďalšia', 'Další'],
  previous: ['Previous', 'Predchádzajúca', 'Předchozí'],
  repeatOff: ['Repeat: off', 'Opakovanie: vypnuté', 'Opakování: vypnuto'],
  repeatAll: ['Repeat: all', 'Opakovanie: všetky', 'Opakování: vše'],
  repeatOne: ['Repeat: one', 'Opakovanie: jedna', 'Opakování: jedna'],
  collapse: ['Collapse player', 'Zbaliť prehrávač', 'Sbalit přehrávač'],
  expand: ['Expand player', 'Rozbaliť prehrávač', 'Rozbalit přehrávač'],
  position: ['Position in the song', 'Pozícia v skladbe', 'Pozice ve skladbě'],
  menu: ['Menu', 'Menu', 'Menu'],
  fromDropbox: ['Downloaded from Dropbox', 'Stiahnuté z Dropboxu', 'Staženo z Dropboxu'],
  fromDrive: ['Downloaded from Google Drive', 'Stiahnuté z Google Drivu', 'Staženo z Google Drivu'],
  fromIcloud: ['Added from iCloud Drive', 'Pridané z iCloud Drivu', 'Přidáno z iCloud Drivu'],
  download: ['Download to phone', 'Stiahnuť do telefónu', 'Stáhnout do telefonu'],
  removeDownload: ['Remove from phone', 'Odstrániť z telefónu', 'Odstranit z telefonu'],
  cancelDownload: ['Cancel download', 'Zrušiť sťahovanie', 'Zrušit stahování'],
  downloadFolder: ['Download all', 'Stiahnuť všetko', 'Stáhnout vše'],
  connect: ['Connect', 'Pripojiť', 'Připojit'],
  reconnect: ['Reconnect', 'Pripojiť znova', 'Připojit znovu'],
  disconnect: ['Disconnect', 'Odpojiť', 'Odpojit'],
  connected: ['Connected', 'Pripojené', 'Připojeno'],
  notConnected: ['Not connected', 'Nepripojené', 'Nepřipojeno'],
  expired: ['Sign-in has expired', 'Prihlásenie vypršalo', 'Přihlášení vypršelo'],
  connectTitle: ['Connect {p}', 'Pripoj si {p}', 'Připoj si {p}'],
  connectText: ['Your recordings from {p} will show up here. Play them online or download them to the phone.', 'Zobrazia sa tu tvoje nahrávky z tohto úložiska. Pustíš si ich online alebo si ich stiahneš do telefónu.', 'Zobrazí se tu tvoje nahrávky z tohoto úložiště. Pustíš si je online nebo si je stáhneš do telefonu.'],
  setupTitle: ['One-time setup for {p}', 'Jednorazové nastavenie pre {p}', 'Jednorázové nastavení pro {p}'],
  setupDropbox: ['Dropbox needs to know Trax. Create a free app in the Dropbox App Console, enter the address below as the Redirect URI, and paste its App key here.', 'Dropbox musí Trax poznať. V Dropbox App Console si zadarmo vytvor appku, ako Redirect URI zadaj adresu nižšie a sem vlož jej App key.', 'Dropbox musí Trax znát. V Dropbox App Console si zdarma vytvoř aplikaci, jako Redirect URI zadej adresu níže a sem vlož její App key.'],
  setupDrive: ['Google needs to know Trax. Create a free OAuth client in Google Cloud Console, enter the address below as the redirect URI, and paste its Client ID here.', 'Google musí Trax poznať. V Google Cloud Console si zadarmo vytvor OAuth klienta, ako redirect URI zadaj adresu nižšie a sem vlož jeho Client ID.', 'Google musí Trax znát. V Google Cloud Console si zdarma vytvoř OAuth klienta, jako redirect URI zadej adresu níže a sem vlož jeho Client ID.'],
  setupAddress: ['Address of this app', 'Adresa tejto appky', 'Adresa této aplikace'],
  setupContinue: ['Save and connect', 'Uložiť a pripojiť', 'Uložit a připojit'],
  changeKey: ['Change key', 'Zmeniť kľúč', 'Změnit klíč'],
  icloudTitle: ['Songs from iCloud Drive', 'Skladby z iCloud Drive', 'Skladby z iCloud Drivu'],
  icloudText: ['Apple does not let web apps browse iCloud on their own. Choose the files yourself; Trax keeps a copy that plays offline.', 'Apple nedovolí webovým appkám prezerať iCloud samostatne. Súbory vyber ručne, Trax si uloží kópiu, ktorá hrá aj offline.', 'Apple nedovolí webovým aplikacím procházet iCloud samostatně. Soubory vyber ručně, Trax si uloží kopii, která hraje i offline.'],
  icloudPick: ['Choose from iCloud Drive', 'Vybrať z iCloud Drive', 'Vybrat z iCloud Drivu'],
  icloudStatus: ['Through the Files picker', 'Cez výber súborov', 'Přes výběr souborů'],
  emptyTitle: ['No songs yet', 'Zatiaľ žiadne skladby', 'Zatím žádné skladby'],
  emptyText: ['Add your recordings and they will play even without internet.', 'Pridaj svoje nahrávky a budú hrať aj bez internetu.', 'Přidej svoje nahrávky a budou hrát i bez internetu.'],
  emptyFolder: ['This folder is empty. Add songs here, or hold a song in the library and drag it onto the folder.', 'Zložka je prázdna. Pridaj sem skladby, alebo v knižnici podrž skladbu a presuň ju na zložku.', 'Složka je prázdná. Přidej sem skladby, nebo v knihovně podrž skladbu a přetáhni ji na složku.'],
  emptyFavorites: ['Tap the heart in the player and the song will appear here.', 'Ťukni na srdiečko v prehrávači a skladba sa objaví tu.', 'Ťukni na srdíčko v přehrávači a skladba se objeví tady.'],
  emptyCloud: ['No audio files found.', 'Nenašli sa žiadne hudobné súbory.', 'Nenašly se žádné hudební soubory.'],
  noResults: ['Nothing matches “{q}”.', 'Pre „{q}“ sa nič nenašlo.', 'Pro „{q}“ se nic nenašlo.'],
  loadingCloud: ['Loading the list…', 'Načítavam zoznam…', 'Načítám seznam…'],
  refresh: ['Refresh', 'Obnoviť', 'Obnovit'],
  installTitle: ['Put Trax on your Home Screen first', 'Najprv si daj Trax na plochu', 'Nejdřív si dej Trax na plochu'],
  installText: ['In Safari tap Share, then “Add to Home Screen”. Open Trax from its icon: songs added here in Safari would not show up there.', 'V Safari ťukni na Zdieľať a potom „Pridať na plochu“. Trax potom otváraj cez ikonku: skladby pridané tu v Safari by sa v nej nezobrazili.', 'V Safari ťukni na Sdílet a potom „Přidat na plochu“. Trax pak otevírej přes ikonku: skladby přidané tady v Safari by se v ní nezobrazily.'],
  cloudAccounts: ['Cloud storage', 'Cloudové úložiská', 'Cloudová úložiště'],
  storage: ['Storage', 'Úložisko', 'Úložiště'],
  storageUsed: ['Used by Trax', 'Trax zaberá', 'Trax zabírá'],
  songsInPhone: ['In the phone', 'V telefóne', 'V telefonu'],
  downloadedSongs: ['Downloaded from cloud', 'Stiahnuté z cloudu', 'Staženo z cloudu'],
  deleteDownloads: ['Delete all downloaded songs', 'Vymazať všetky stiahnuté skladby', 'Smazat všechny stažené skladby'],
  deleteDownloadsHint: ['Your own songs stay.', 'Tvoje vlastné skladby zostanú.', 'Tvoje vlastní skladby zůstanou.'],
  clearCache: ['Clear temporary files', 'Vymazať dočasné súbory', 'Smazat dočasné soubory'],
  clearCacheHint: ['Cloud songs you only streamed', 'Cloudové skladby pustené len online', 'Cloudové skladby puštěné jen online'],
  done: ['Done', 'Hotovo', 'Hotovo'],
  importing: ['Adding {a} of {b}…', 'Pridávam {a} z {b}…', 'Přidávám {a} z {b}…'],
  imported: ['Added {n}', 'Pridané: {n}', 'Přidáno: {n}'],
  movedTo: ['Moved to {f}', 'Presunuté do {f}', 'Přesunuto do {f}'],
  copiedTo: ['Copied to {f}', 'Skopírované do {f}', 'Zkopírováno do {f}'],
  errOffline: ['This song is not downloaded and there is no internet connection.', 'Táto skladba nie je stiahnutá a chýba pripojenie na internet.', 'Tato skladba není stažená a chybí připojení k internetu.'],
  errNetwork: ['The connection failed. Try again.', 'Spojenie zlyhalo. Skús to znova.', 'Spojení selhalo. Zkus to znovu.'],
  errPlay: ['This file cannot be played on this device.', 'Tento súbor sa na tomto zariadení nedá prehrať.', 'Tento soubor se na tomto zařízení nedá přehrát.'],
  errAuth: ['{p} needs you to sign in again.', '{p} vyžaduje nové prihlásenie.', '{p} vyžaduje nové přihlášení.'],
  errSignIn: ['The sign-in did not finish. Try again.', 'Prihlásenie sa nedokončilo. Skús to znova.', 'Přihlášení se nedokončilo. Zkus to znovu.'],
  errNoAudio: ['No audio files in the selection.', 'Vo výbere nie sú žiadne hudobné súbory.', 'Ve výběru nejsou žádné hudební soubory.'],
  errFull: ['The phone is out of space.', 'V telefóne nie je dosť miesta.', 'V telefonu není dost místa.'],
  errLink: ['This is not a link to a file on Dropbox or Google Drive.', 'Toto nie je odkaz na súbor na Dropboxe alebo Google Drive.', 'Toto není odkaz na soubor na Dropboxu nebo Google Drivu.'],
  errLinkConnect: ['Connect {p} in Settings first, then open the link.', 'Najprv v Nastaveniach pripoj {p}, potom otvor odkaz.', 'Nejdřív v Nastavení připoj {p}, potom otevři odkaz.'],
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
