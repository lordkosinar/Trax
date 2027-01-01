# Trax

Offline prehrávač vlastných nahrávok. Webová appka, ktorá sa na iPhone pridá na plochu a potom funguje aj bez internetu.

- Skladby sú uložené len v telefóne. Von sa dostanú, iba keď ich pošleš cez Zdieľať.
- Appka nemá server a s ničím sa neprepája.
- Jazyk (EN/SK/CS) sa riadi jazykom telefónu, základ je angličtina.

## Ako dostať Trax do telefónu

1. Appku treba raz zverejniť na webovej adrese (nižšie).
2. Adresu otvor na iPhone v Safari, ťukni na **Zdieľať** a potom **Pridať na plochu**.
3. Trax otváraj cez ikonku a skladby pridávaj až tam. Safari a ikonka na ploche majú oddelené úložisko.

### Zverejnenie cez GitHub Pages

Adresa appky: https://lordkosinar.github.io/Trax/

Projekt musí byť verejný a v **Settings → Pages → Source** musí byť **GitHub Actions**. Každá zmena vo vetve `main` sa potom zverejní sama (`.github/workflows/pages.yml`).

## Pridávanie hudby

Všetko ide cez appku Súbory: buď celá zložka (album), alebo jednotlivé skladby. Výber celej zložky potrebuje iOS 18.4 alebo novší. Zložky niektorých cloudových appiek môže iOS ukázať šedé; vtedy pomôže skopírovať zložku do Môj iPhone.

Album z celej zložky má vlastné poradie podľa čísel skladieb, prípadne podľa názvov súborov. Podzložky ako `CD1` a `CD2` sa spoja do jedného albumu. Skladby, ktoré na danom mieste už sú, sa druhýkrát nepridajú.

Cover sa berie zo skladby. Ak v nej nie je, použije sa obrázok zo zložky albumu (napríklad `cover.jpg`), inak šedá ikonka.

## Čo webová appka na iPhone nevie

- Objaviť sa v ponuke „Otvoriť v…“ iných appiek.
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
| `src/library.ts` | skladby, zložky, pravidlá radu skladieb |
| `src/player.ts` | prehrávanie, zamknutá obrazovka, obnovenie po spustení |
| `src/tags.ts` | názov, interpret, album a cover zo súboru |
| `src/db.ts` | úložisko v telefóne (IndexedDB) |
| `src/theme.ts` | svetlý, tmavý a systémový vzhľad |
| `src/i18n.ts` | všetky texty |
| `src/ui/` | obrazovky |

### Pravidlá, ktoré musia ostať

- Zložka je playlist. Nezaradené skladby hrajú len medzi sebou.
- Rad skladieb sa určí pri stlačení play. Presun skladby ho nezmení.
- Prehrávač sa pri zmene skladby sám nerozbalí. Zbalí ho iba šípka; ťuknutie na cover alebo názov ukáže skladbu v knižnici.
- Potiahnutie z ľavého okraja je krok späť.
- Tlačidlá na zamknutej ploche sa registrujú pri každom spustení prehrávania. Inak ich iOS zabudne a ukáže len posun o 10 sekúnd.
- Po pauze zo zamknutej plochy alebo zo slúchadiel sa skladba pripojí nanovo na tom istom mieste. iOS by ju inak vedel „hrať“ bez zvuku ([WebKit 295518](https://bugs.webkit.org/show_bug.cgi?id=295518)). Trax sa zároveň hlási ako hudobný prehrávač (`audioSession.type`), aby mu iOS počas pauzy nevzal zvukový výstup.
- `id` v `public/manifest.webmanifest` musí byť holé meno bez cesty. Inak ťuknutie na prehrávač na zamknutej ploche otvorí inú appku z plochy ([WebKit 267810](https://bugs.webkit.org/show_bug.cgi?id=267810)). iOS ho číta len pri pridaní ikony a nová ikona má prázdnu knižnicu.
