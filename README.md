# Trax

Offline prehrávač vlastných nahrávok. Webová appka, ktorá sa na iPhone pridá na plochu a potom funguje aj bez internetu.

- Skladby sú uložené len v telefóne. Nikam sa neposielajú, kým si nedáš vytvoriť odkaz na zdieľanie.
- Appka nemá vlastný server. S Dropboxom a Google Drive komunikuje priamo z telefónu.
- Jazyk (EN/SK/CS) sa riadi jazykom telefónu, základ je angličtina.

## Ako dostať Trax do telefónu

1. Appku treba raz zverejniť na webovej adrese (nižšie).
2. Adresu otvor na iPhone v Safari, ťukni na **Zdieľať** a potom **Pridať na plochu**.
3. Trax otváraj cez ikonku a skladby pridávaj až tam. Safari a ikonka na ploche majú oddelené úložisko.

### Zverejnenie cez Cloudflare (zadarmo, repozitár ostáva súkromný)

1. Otvor [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) → **Create application** → **GitHub** a povoľ prístup k repozitáru `Trax`.
2. Vyber `Trax`. Názov projektu musí byť `trax`, ostatné nemeň. Potvrď **Save and Deploy**.

Nastavenia sú v `wrangler.jsonc`. Každá ďalšia zmena na GitHube sa zverejní sama.

## Pripojenie Dropboxu

1. [Dropbox App Console](https://www.dropbox.com/developers/apps) → **Create app** → **Scoped access** → **Full Dropbox**.
2. V záložke **Permissions** zapni `files.metadata.read`, `files.content.read`, `files.content.write`, `sharing.read`, `sharing.write` a ulož.
3. V záložke **Settings** pridaj do **Redirect URIs** adresu appky (Trax ju ukáže pri pripájaní).
4. Skopíruj **App key** a vlož ho v Traxe: Nastavenia → Dropbox → Pripojiť.

## Pripojenie Google Drive

1. V [Google Cloud Console](https://console.cloud.google.com) vytvor projekt a zapni **Google Drive API**.
2. Nastav obrazovku súhlasu (**External**, režim **Testing**) a medzi **Test users** pridaj svoj Google účet.
3. **Credentials** → **Create credentials** → **OAuth client ID** → **Web application**. Do **Authorized redirect URIs** daj adresu appky.
4. Skopíruj **Client ID** a vlož ho v Traxe: Nastavenia → Google Drive → Pripojiť.

Trax žiada plný prístup k Drive, lebo inak by nevedel vytvoriť odkaz na súbor, ktorý sám nenahral. Google nedáva webovým appkám trvalé prihlásenie, preto treba Drive približne po hodine pripojiť znova. Stiahnuté skladby hrajú stále.

## Čo webová appka na iPhone nevie

- Prezerať iCloud Drive sama. Súbory sa vyberajú cez systémové okno Súbory.
- Objaviť sa v ponuke „Otvoriť v…“ iných appiek. Náhradou je v Traxe **Pridať hudbu → Otvoriť odkaz**.
- Zaručiť prehrávanie na zamknutom telefóne. iOS ho podporuje, ale má v ňom známe chyby ([WebKit 261858](https://bugs.webkit.org/show_bug.cgi?id=261858)). Trax ich obchádza, ako sa dá.
- Synchronizovať knižnicu medzi zariadeniami.

## Pre vývojára

React + TypeScript + Vite. Node 22 alebo novší.

```sh
npm install
npm run dev      # vývoj
npm test         # testy pravidiel
npm run build    # výsledok v dist/
```

| Súbor | Obsah |
| --- | --- |
| `src/library.ts` | skladby, zložky, sťahovanie, pravidlá radu skladieb |
| `src/player.ts` | prehrávanie, zamknutá obrazovka, obnovenie po spustení |
| `src/cloud/` | Dropbox, Google Drive a prihlásenie |
| `src/db.ts` | úložisko v telefóne (IndexedDB) a dočasné súbory |
| `src/i18n.ts` | všetky texty |
| `src/ui/` | obrazovky |

### Pravidlá, ktoré musia ostať

- Zložka je playlist. Nezaradené skladby hrajú len medzi sebou.
- Rad skladieb sa určí pri stlačení play. Presun skladby ho nezmení.
- Prehrávač sa pri zmene skladby sám nerozbalí.
- Stiahnutá cloudová skladba je samostatná lokálna kópia s označením pôvodu. Po jej zmazaní je cloudový súbor znova „nestiahnutý“.
