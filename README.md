# ROCKRIDGE RANCH

Egyszemélyes, 2D-s western lovasmenedzser-játék magyarul: lovakat vásárolsz,
edz és versenyeztetsz, alkalmazottakat osztasz be, és fokozatosan bővíted a
lovasbirtokot. A játék Jack Mercer történetét követi prológussal, 53 fejezettel
és epilógussal, heti beosztással, versenyrendszerrel, tenyésztéssel és
több mentési hellyel.

Ez a repó a játék forráskódjának pillanatképe (2026-12-20). A mentett
játékállás (`app.db`) szándékosan nem része.

## Szerkezet

- `client/src/` — React kliens: `App.tsx` (felület), `game.ts` (szimuláció),
  `rules.ts` (szabályok és matek), `story.ts` (történet), `StoryDialogue.tsx`
  (párbeszéd-jelenetek), `theme.css` (fa/bőr/pergamen felület)
- `client/src/assets/` — festett hátterek és karakterportrék (lásd lent)
- `server/src/` — szerveroldali mentés-akciók (három mentési hely)
- `drizzle/` — adatbázis-migrációk
- `tests/game.test.ts` — játékszabály-tesztek
- `ROCKRIDGE-RANCH-fokuldetesek.txt` — a főküldetések és párbeszédek
  szerkeszthető szöveges változata
- `ROCKRIDGE-RANCH-szabalyrendszer-es-matek.txt` — a szabályrendszer és a
  versenyek matekja, szerkeszthető paraméterjegyzékkel

## Képek

A feltöltő eszköz csak szöveges fájlokat tud küldeni, ezért a `.webp` képek
base64-kódolva, `.webp.b64` néven szerepelnek. Visszaállítás:

```bash
node scripts/restore-assets.mjs
```

Ez minden `.b64` fájlból elkészíti az eredeti `.webp` képet ugyanabban a
mappában.

## Futtatás

A játék Muse TypeScript-space-ként fut: a kliens a `@hatch/space-sdk`
csomagtól függ (a `package.json`-ban helyi fájlhivatkozással szerepel), a
mentés pedig a space szerveroldali akcióin keresztül történik. Muse-on kívül
a szimuláció és a felület forráskódja olvasható és tesztelhető, de a teljes
futtatáshoz a Muse runtime vagy egy azzal egyenértékű szerveroldali réteg kell.
