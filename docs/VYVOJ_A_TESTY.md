# Vývoj, sestavení a testy

## Požadavky

Node.js alespoň 22.13 a npm, Git, přístup k npm registry a veřejným datovým službám. Pro opakovatelnou instalaci použijte `package-lock.json`. Projekt využívá lokální simulaci Cloudflare Workers/D1, nejde o obyčejný statický web.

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

K 8. 12. 2026 prošlo v autorském prostředí 42 automatických testů, kontrola TypeScriptu i produkční sestavení. Testy pokrývají:

- rezervu, degradaci, počasí, výšku, odbočky a vícestopé plány;
- AC/DC kompatibilitu, omezení výkonu auta a výběr času nabíjení;
- tvrdý filtr, měkkou preferenci a zachování skutečného času bez preferenční váhy;
- normalizaci MPO/OCM, identifikátory konektorů, atribuci a sanitizaci chyb;
- skutečné výsledky routeru, zachování bodů a odmítnutí duplicitních alternativ;
- úplnost předpovědi/výšky, chování při 429 a cache;
- AES-GCM vazbu na vlastníka a účel, Renault login/2FA, omezený veřejný stav a chyby bez hesel/tokenů.

Upstream odpovědi v automatických testech jsou simulované. Testy neověřují reálné přihlášení Renaultu, platnost uživatelova OCM klíče, skutečnou průjezdnost odboček nebo přesnost modelu proti jízdám.

## Provedené ruční kontroly

Lokální web v prohlížeči: světlý/tmavý režim a uchování volby, mapové podklady, varianty Praha–Vídeň, AC 22 kW profil, české stanice, seskupování a popisky, skrytí vrstvy, výběr ČEZ/PRE a okamžitá změna zastávky. OCM formulář zkontrolován bez skutečného uživatelského klíče. Nasazení Sites potvrzeno hostingem; Synology/Docker runtime zatím nebyl implementován ani ověřen.

## Změna schématu a příspěvky

Změny databáze definujte v `db/schema.ts`, spusťte `npm run db:generate` a zkontrolujte SQL před použitím na kopii dat. Schéma a migrace musí být v témže commitu. U funkčních změn doplňte smysluplné testy a aktualizujte dokumentaci skutečných omezení. Neodstraňujte licence přibalených knihoven. Nový runtime, autentizace či zdroj dat musí mít vlastní kontrolu bezpečnosti a provozní dokumentaci.
