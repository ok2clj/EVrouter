# Vývoj, sestavení a testy

## Požadavky

Node.js 24 a npm pro standalone/testy (původní Sites může používat Node >=22.13), Git, přístup k npm registry a veřejným datovým službám. Pro opakovatelnou instalaci použijte `package-lock.json`. Projekt využívá lokální simulaci Cloudflare Workers/D1, nejde o obyčejný statický web.

```sh
git clone https://github.com/ok2clj/EVrouter.git
cd EVrouter
npm ci
npm run build
```

Skript sestavení používá `scripts/run-framework.mjs`, Vite/Vinext a vlastní integraci Sites z repozitáře. Vzniká Worker v `dist/server/`, klientské assety v `dist/client/` a lokální Wrangler konfigurace. Nepřenášejte cizí `.sites-runtime/` ani předem připravené `node_modules/` mezi počítači.

## Lokální tajný klíč

Pro lokální test Renaultu nebo ukládání OCM klíče vytvořte ignorovaný `.dev.vars` v kořeni projektu. Nastavte `RENAULT_TOKEN_KEY` na vlastní nově vygenerovaný Base64 řetězec 32 náhodných bajtů. Například lokálně v terminálu:

```sh
node --input-type=module -e 'import {randomBytes} from "node:crypto"; console.log(randomBytes(32).toString("base64"))'
```

Výsledek vložte pouze do lokálního souboru/secrets správce, nikoli do commitu, issue, dokumentace nebo chatu. Formát je v `.env.example`; tento soubor neobsahuje skutečný klíč. V produkci používejte jiný klíč. Bez něj se základní plánování může používat, ale propojení Renault a ukládání OCM nejsou nakonfigurované.

## Lokální databáze

Po prvním sestavení aplikujte na prázdnou lokální databázi migrace v pořadí:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_wooden_khan.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_yellow_daimon_hellstrom.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_cynical_dragon_lord.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_outgoing_boom_boom.sql
npm run dev
```

Migrace již provedené neopakujte; evidenci lokálních ručních SQL kroků udržuje vývojář. `--local` je podstatné. Skutečný stav je v ignorovaném `.wrangler/state`. Vývojový server má port 5173. Přihlášení na loopback simuluje testovací účet `seedy@sites.test`. Vývojový server ani simulované přihlášení nevystavovat do internetu.

`npm start` po sestavení spouští lokální Wrangler nad buildem. Není to implementace produkčního standalone serveru pro Synology ani náhrada identity Sites.

## Automatické kontroly

```sh
node --test test/*.test.mjs
node node_modules/typescript/bin/tsc --noEmit
npm run build
```

K 8. 12. 2026 prošlo v autorském prostředí 70 automatických testů, kontrola TypeScriptu i produkční sestavení. Testy pokrývají:

- rezervu, degradaci, počasí, výšku, odbočky a vícestopé plány;
- AC/DC kompatibilitu, omezení výkonu auta a výběr času nabíjení;
- tvrdý filtr, měkkou preferenci a zachování skutečného času bez preferenční váhy;
- normalizaci MPO/OCM, identifikátory konektorů, atribuci a sanitizaci chyb;
- skutečné výsledky routeru, zachování bodů a odmítnutí duplicitních alternativ;
- úplnost předpovědi/výšky, chování při 429 a cache;
- AES-GCM vazbu na vlastníka a účel, Renault login/2FA, omezený veřejný stav a chyby bez hesel/tokenů.

Upstream odpovědi v automatických testech jsou simulované. Testy neověřují reálné přihlášení Renaultu, platnost uživatelova OCM klíče, skutečnou průjezdnost odboček nebo přesnost modelu proti jízdám.

## Provedené ruční kontroly

Lokální web v prohlížeči: světlý/tmavý režim a uchování volby, mapové podklady, varianty Praha–Vídeň, AC 22 kW profil, české stanice, seskupování a popisky, skrytí vrstvy, výběr ČEZ/PRE a okamžitá změna zastávky. OCM formulář zkontrolován bez skutečného uživatelského klíče. Nasazení Sites potvrzeno hostingem; Samostatný produkční Node runtime byl implementován a ověřen přes HTTP i prohlížeč. Test/server-http.mjs ověřuje i import, restart a HTTPS proxy. Docker má samostatnou CI kontrolu; fyzický Synology NAS v prostředí není.

## Změna schématu a příspěvky

Změny databáze definujte v `db/schema.ts`, spusťte `npm run db:generate` a zkontrolujte SQL před použitím na kopii dat. Schéma a migrace musí být v témže commitu. U funkčních změn doplňte smysluplné testy a aktualizujte dokumentaci skutečných omezení. Neodstraňujte licence přibalených knihoven. Nový runtime, autentizace či zdroj dat musí mít vlastní kontrolu bezpečnosti a provozní dokumentaci.


## Samostatný produkční Node režim

```sh
npm ci
npm run build:server
APP_URL=http://127.0.0.1:3000 DATA_DIR=./data-server npm run start:server
```

Tento server používá skutečné vlastní účty, nikoli testovací přihlášení Sites. V jiném terminálu se stejnou konfigurací zobrazte soukromou pozvánku: `APP_URL=http://127.0.0.1:3000 DATA_DIR=./data-server npm run server:admin -- invitation`. Na /login si vytvořte účet. Příkaz není určen ke sdílení výstupu v logu CI ani chatu. Produkční veřejná URL musí být HTTPS. `.env` se při startu načte, existující procesní proměnné mají přednost. Build:server sám nečte ani nevytváří uživatelskou databázi.

`npm run test:server-http` po serverovém buildu spustí izolovaný produkční proces s dočasnou SQLite, založí dva testovací účty a ověří přihlášení, CSRF, odmítnutí podvržených Sites hlaviček, vlastnictví dat, katalog stanic, šifrovaný OCM klíč, import/duplicity, restart, logout a důvěryhodnou HTTPS proxy. Nepoužívá skutečný Renault/OCM účet. Vyžaduje volný místní port 5181 (lze TEST_PORT).

Docker kontrola `test/container-smoke.sh` předpokládá sestavený image `evrouter:ci`. Vytvoří vlastní dočasný kontejner, otestuje registraci, chráněná data a přežití účtu po restartu s read-only rootem a omezenými oprávněními, pak vlastní testovací kontejner a jeho anonymní svazek odstraní. Nedotýká se produkčního Compose svazku. Workflow `.github/workflows/ci.yml` provádí Node kontroly i Docker build/smoke test na GitHub runneru.

Lokálně se Docker test neprovádí, pokud Docker CLI/daemon není k dispozici. Výsledek CI a konkrétního NAS je nutné odlišovat od úspěchu Node testů. Udržovat oddělené buildy: příkazy build a build:server sdílejí dist a přepisují si jeho obsah. Před start:server musí být poslední standalone build; manifest kontroluje režim. Po úpravě serverových zdrojů build zopakovat.

Regrese pozvánek pokrývá okrajové mezery/nové řádky, zachování velikosti písmen, soukromou atomickou výměnu oddělenou od šifrovacího klíče a skutečnou registraci přes HTTP novým kódem po jeho výměně bez restartu.

Testy geokódování pokrývají normalizaci, správné parametry Photon, cache, přechod na záložní zdroj, prázdné výsledky, sdílený limit i mezi dvěma SQLite spojeními, Retry-After a výpadek obou poskytovatelů. HTTP test odmítá staré automatické požadavky bez mode=manual.

Nové testy test/hvac.test.mjs ověřují časovou integraci, předehřev, chování PTC/čerpadla, vlhkost/odmrazování, chlazení, rozpad energie a nezávislost počátečního ohřevu na hustotě mapového vzorkování. Test/shared-charging.test.mjs ověřuje šifrování, výměnu/odebrání klíče, sdílenou cache a kvótu. Serverový HTTP test ověřuje správce vs. běžného uživatele, zákaz CSRF, metadata bez tajných hodnot, použití společného stavu napříč účty a návrat k osobním klíčům po odstranění. Číselné HVAC parametry nejsou ověřené měřením skutečného auta.

Test motorcycles.test.mjs ověřuje malé baterie, nezávislou referenční rychlost, vypnutí HVAC i u starých profilů, kompatibilitu uzemněné zásuvky, pomalé AC nabíjení, scooter/motorcycle costing a odmítnutí neověřených vyloučení. HTTP kontrola ověřuje uložení profilu 2 kWh / 0,6 kW a cesty s manuální zásuvkou. Android se ověřuje samostatně: sestavení APK, Java unit testy, lint a nativní přístrojový test na API 24/35. Tyto kontroly nejsou fyzickou zkouškou konkrétního telefonu.
