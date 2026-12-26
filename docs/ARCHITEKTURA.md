# Architektura a datový model

## Implementovaný provoz

EVrouter je aplikace React / TypeScript s Vinext a Vite. Serverová část má dva build režimy: Sites používá Cloudflare Workers a D1; standalone používá produkční Node.js 24 a lokální SQLite přes testovaný adaptér rozhraní D1. SQL aplikačních endpointů zůstává stejné. Projekt obsahuje také pomocnou infrastrukturu starteru Sites; ne všechny přibalené UI komponenty či connector helpery jsou používány plánovačem.

```mermaid
flowchart LR
  U[Prohlížeč] --> S[Sites: ověření identity]
  S --> W[Cloudflare Worker / Vinext API]
  W --> D[(D1: vlastní data a šifrovaná propojení)]
  W --> R[OSRM: silnice]
  W --> P[Photon: hledání míst]
  W --> C[OCM: nabíječky s klíčem]
  W --> M[MPO: přibalený snímek]
  W --> N[My Renault: neoficiální čtení]
  U --> E[Open-Meteo: počasí a výška]
  U --> T[Mapové dlaždice]
```

## Průchod výpočtem

1. `/api/plan` ověří identitu, Origin, velikost požadavku, schéma a čas odjezdu.
2. `lib/routes.mjs` získá skutečné silniční varianty OSRM. Záložní koridory zachovají pořadí uživatelských bodů.
3. `lib/station-provider.ts` vybere MPO v obdélníku všech variant a případně přidá OCM data ze společného serverového nebo osobního klíče z hodinové cache či upstreamu. Přidají se vlastní ověřené stanice.
4. Pro každou trasu se vzorkuje geometrie až do 100 bodů a na ni se promítnou stanice; zůstává koridor do 8 km.
5. Server vrátí varianty označené `environmentPending`. Počáteční čísla nejsou finálním výsledkem pro uživatele.
6. `lib/environment.mjs` v prohlížeči doplní výšku a předpověď a znovu spočítá energii, projekce stanic a nabíjecí plán. Při chybě přidá explicitní náhradní podmínky.
7. Provozovatelé mohou následně změnit pouze výběr zastávek nad již načtenými profily; fyzikální změna vozu, bodů či parametrů označí výsledek jako neaktuální a vyžaduje nový výpočet.

## Hlavní soubory

| Cesta | Úloha |
|---|---|
| `app/planner.tsx` | Vstupy, profily, cesty, varianty a výsledky |
| `app/route-map.tsx` | Leaflet, MapLibre, značky, seskupování a popisky |
| `app/operator-controls.tsx` | Filtr a měkké preference provozovatelů |
| `app/charging-source-panel.tsx` | Zadání a odebrání OCM klíče |
| `app/renault-panel.tsx` | Propojení, ověření a načtení SoC |
| `app/theme-control.tsx` | Světlý/tmavý vzhled |
| `app/chatgpt-auth.ts` | Identita předaná důvěryhodným Sites hostingem |
| `lib/energy.mjs` | Spotřeba, projekce a graf nabíjecích zastávek |
| `lib/operators.mjs` | Sjednocení známých názvů a pravidla výběru |
| `lib/renault/` | Čtecí protokol, sanitizované chyby a šifrování |
| `db/schema.ts`, `drizzle/` | Definice a verzované SQL migrace |
| `worker/index.ts`, `vite.config.ts` | Worker vstup a build integrace |

## D1

| Tabulka | Obsah a vlastnictví |
|---|---|
| `records` | UUID, vlastník, druh profile/trip, JSON vstupy, čas změny; index owner/kind |
| `renault_connections` | Jeden šifrovaný stav propojení na vlastníka, revize pro souběžné změny |
| `renault_challenges` | Dočasné šifrované ověřovací výzvy s expirací a počtem pokusů |
| `renault_requests` | Distribuované limity pokusů Renaultu |
| `charging_credentials` | Šifrovaný OCM klíč na vlastníka |
| `charging_cache` | OCM odpověď podle vlastníka/revize společného klíče a obdélníku; expirace 1 hodina |

Migrace 0000 vytváří records, 0001 Renault, 0002 OCM a 0003 cache/limity geokódování. SQL je součástí repozitáře; skutečná databáze nikoli. Standalone eviduje použité migrace a kontrolní součty v server_migrations a přidává server_users, server_sessions a server_limits. Cache jsou provozní data, nikoli autoritativní seznam stanic. Automatická deduplikace se provádí jen uvnitř stejného zdroje a původního provozovatele podle zaokrouhlené polohy. MPO a OCM proto mohou obsahovat duplicitní fyzická místa.

## Stav v prohlížeči

Výběr vzhledu, mapy a provozovatelů je v localStorage. Provozovatelé jsou oddělení klíčem obsahujícím e-mail účtu; nejde o bezpečnostní hranici. Heslo Renaultu a nedokončené formuláře zůstávají pouze v paměti. Trasy, profily a počasí při běžné práci žijí v React stavu; úspěšná environmentální data mají paměťovou cache 10 minut. Uložené cesty jsou serverové vstupy, nikoli archiv odpovědí externích služeb.


## Samostatný server

`npm run build:server` nastaví build režim v samostatném procesu. Vite v tomto režimu nepřidává Sites, connector preview ani Cloudflare plugin. Přesměruje `cloudflare:workers` na `server/env.mjs` a celý modul `lib/runtime-identity.mjs` na `server/identity.mjs`. Klient nemůže přepnout režim hlavičkou nebo parametrem. `npm run build` zachovává původní konfiguraci Sites.

`server/start.mjs` vyžaduje standalone manifest buildu a APP_URL. Spustí produkční Vinext server, nastaví povolený forwarded host podle APP_URL a podporuje ukončení SIGTERM/SIGINT s uzavřením SQLite. DB adaptér v server/database.mjs poskytuje prepare/bind/first/all/raw/run a synchronně transakční batch; používaná rozhraní Drizzle D1 mají integrační testy. Jde o jeden proces a jeden lokální svazek, nikoli síťovou nebo horizontálně škálovanou databázi.

Trvalý stav inicializuje server/state.mjs: evrouter.db, encryption.key a registration.code v DATA_DIR, v Dockeru /data. Stav je singleton napříč serverovými bundle moduly. Existující šifrovací klíč nelze omylem přepsat odlišnou env hodnotou. SQL migrace se aplikují v pořadí při startu a změna kontrolního součtu již použité migrace zastaví start.

server/auth.mjs implementuje pozvánkovou registraci, scrypt hesla, náhodné tokeny relací s uloženým SHA-256, expiraci sedm dní, HttpOnly/SameSite=Lax/Secure cookies pro HTTPS, limitování a odvolání relací. APP_URL dovoluje HTTP jen pro loopback testování. Samostatná identita ignoruje všechny Sites hlavičky. Nové stránky /login, /logout a /account sdílejí klientský formulář; serverové /api/auth na Sites vrací 404. Import /api/records/import funguje v obou režimech a vždy ukládá pod aktuální identitu.

Docker má neprivilegovaného uživatele node, read-only root, zapisovatelný /data, dočasný /tmp a healthcheck /api/health. Runtime image obsahuje sestavený server, serverové pomocné skripty, SQL a závislosti; nepřenáší lokální databáze ani tajné hodnoty ze zdroje.

Vyhledávání míst nyní používá lib/geocoding.mjs: Photon + nezávislý Nominatim pro explicitní uživatelský dotaz. Geocoding_cache uchovává veřejné výsledky pod hashem dotazu na 24 hodin (max. 500 položek), geocoding_limits zajišťuje společnou regulaci a cooldowny. UI nemá automatické geokódování při psaní.

Standalone alias lib/shared-charging.mjs → server/shared-charging.mjs zpřístupňuje společné OCM nastavení pouze backendu. Na Sites vrací modul nepřítomné nastavení; neimportuje Node/SQLite. Server přidává tabulku server_settings automaticky při otevření DB. lib/ocm-cache.mjs sdílí hodinovou cache a procesový single-flight, limit společného klíče ukládá do server_limits. HVAC je čistý modul lib/hvac.mjs; používá ho tentýž energyProfile v serverovém i prohlížečovém výpočtu.

Nový čistý modul vehicles.mjs definuje typy a vzorové parametry. motor-routes.mjs převádí nativní odpověď Valhalla na společný tvar geometrie/energetických úseků; routes.mjs ji volí jen pro motorky/skútry. Migrace 0004 a db/schema.ts obsahují routing_limits. Android projekt je oddělený nativní WebView klient a nebalí server do APK; podrobnosti viz ANDROID.md.
