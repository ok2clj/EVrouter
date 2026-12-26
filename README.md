# EVrouter

Český plánovač cest elektrickým autem, motorkou a skútrem pro Česko a Evropu. Profily vozidel, AC/DC dobíjení, varianty tras, počasí, výška a orientační energetický model. Nejde o plnou náhradu ABRP ani ověřený navigační systém.

## Nasazení na vlastní server / Synology

Implementovaný samostatný produkční **Node.js 24 + SQLite** režim s vlastními účty, registrací na pozvánku, trvalými relacemi a šifrovanými Renault/OCM propojeními. Obsahuje `Dockerfile`, `compose.yaml`, automatické migrace a administrační příkazy. Zachovaná zůstává i původní verze Sites/Cloudflare Workers + D1.

**[Podrobný postup pro Synology DSM](docs/SYNOLOGY.md)** — co přesně nahrát, projekt Container Manageru, `https://evrouter.stejskal.tech`, HTTPS proxy, první účet, přenos dat, aktualizace a zálohy.

Rychlý postup pro server s Docker Compose:

```sh
git clone https://github.com/ok2clj/EVrouter.git
cd EVrouter
cp .env.server.example .env
# Upravte APP_URL na skutečnou HTTPS adresu, pokud používáte jinou doménu.
docker compose up -d --build
docker compose exec web node server/admin.mjs invitation
```

Soukromý kód z posledního příkazu slouží k vytvoření prvního účtu na `/login`. Databáze, šifrovací klíč a pozvánka jsou v trvalém svazku `/data`, nikoli v repozitáři. Výchozí Compose zpřístupňuje aplikaci pouze na `127.0.0.1:3001`; ven vede HTTPS reverzní proxy. Na čistém Node bez Dockeru: `npm ci`, `npm run build:server`, nastavit APP_URL/DATA_DIR a `npm run start:server` — viz vývojový návod.

## Funkce

- Vlastní účty na serveru nebo identita ChatGPT na Sites; oddělené profily a uložené cesty podle uživatele. Export a import vstupních dat, limit 200 položek na účet.
- Profily s využitelnou kapacitou, degradací, hmotností, zatížením, spotřebou, AC/DC výkony a konektory CCS/Type 2.
- Hledání míst potvrzené tlačítkem Hledat nebo Enter, záložní geokodér Nominatim při výpadku Photon, sdílená cache a limity.
- Silniční plán s až šesti průjezdními body a třemi skutečně vypočítanými variantami. Výběr kartou nebo mapou; každá varianta má vlastní spotřebu a nabíjení. Záložní varianty přes pomocný bod jsou označené „Alternativní koridor“.
- Volba AC / DC / obojí, respektování výkonu auta, rezerva a jednotný cílový SoC. Porovnání časů nabíjení a odboček; až pět vlastních ověřených stanic.
- Nabíječky v mapě, seskupování, popisky, kompatibilita, hledání provozovatelů a režimy všichni / upřednostnit / pouze vybraní. Preference se pamatují v prohlížeči a ukládají s cestou.
- Volba auto / motorka / skútr, malé baterie od 0,5 kWh, zásuvka 230 V a vzorové předvolby Silence S02 LS; [návod pro motorky](docs/MOTORKY.md).
- Lehký [Android klient od Androidu 7](docs/ANDROID.md) s nastavením vlastního HTTPS serveru; testovací APK se sestavuje v GitHub Actions.
- České stanice MPO bez API klíče: statický snímek 31. 10. 2026, 3 796 použitelných záznamů před slučováním. Evropská data Open Charge Map se společným klíčem nastavitelným ve správě nebo s osobním klíčem.
- Výšky a počasí v prohlížeči přes Open-Meteo, aktuální počasí na startu zvlášť. Neúspěšné načtení má explicitní upozornění a náhradní podmínky.
- Čtecí neoficiální My Renault EU: přihlášení, e-mailové 2FA, výběr vozu a načtení SoC. Heslo se neukládá. Neovládá topení ani nabíjení, nečte SoH.
- Mapové podklady Liberty/Positron/Dark a záložní OSM. Tmavý a světlý režim webu nezávisle na mapě.

## Přesnost a provoz

Model není kalibrovaný pro konkrétní vůz. HVAC má samostatný časový model PTC/tepelného čerpadla, vyhřátí kabiny a odhad odmrazování. Výchozí parametry nejsou kalibrované pro konkrétní vůz; skutečné cykly a ohřev baterie se nečtou. Odbočky k nabíječkám jsou odhadem, nikoli ověřenou silniční dostupností. Spotřeba používá odhadované rychlosti po úsecích; při chybějících datech je označen fallback na průměr. Volba vynechání mýtného vyžaduje ORS_API_KEY nebo vlastní OSRM s odpovídajícím profilem (viz návod Synology). Nejsou živé ceny, obsazenost, doprava ani přesné nabíjecí křivky. Počasí nezahrnuje čas nabíjecích přestávek. Při výpadku předpovědi se používá 15 °C, bezvětří a sucho s upozorněním.

Vlastní hosting stále používá externí služby OSRM, Photon/Nominatim, Open-Meteo, OCM a mapové dlaždice. Před větším či komerčním provozem ověřte jejich licence, kvóty a tarify. Účty jsou ve výchozím stavu na pozvánku; webová administrace nyní podporuje jednorázové pozvánky a ruční aktualizaci MPO. Roli správce svému existujícímu účtu udělíte jednou příkazem `node server/admin.mjs grant-admin EMAIL` v kontejneru. E-mailové ověřování a samoobslužný reset hesla nejsou implementované.

## Dokumentace

| Dokument | Obsah |
|---|---|
| [Přehled funkcí pro uživatele](docs/FUNKCE_EVROUTER.md) | Samostatný přehled pro sdílení s uživateli, včetně možností a omezení |
| [Android](docs/ANDROID.md) | Instalace APK, podporované telefony, nastavení serveru a sestavení |
| [Motorky a Silence S02](docs/MOTORKY.md) | Profily, zásuvky 230 V, rychlost a směrování |
| [Uživatelský návod](docs/UZIVATELSKY_NAVOD.md) | Profily, plán, SoC, rezerva, mapy, provozovatelé, Renault, OCM a data |
| [Architektura](docs/ARCHITEKTURA.md) | Oba runtime režimy, výpočet a databáze |
| [Model a omezení](docs/MODEL_A_OMEZENI.md) | Zima, nabíjení, preference, odbočky, limity a další vývoj |
| [HTTP API](docs/API.md) | Endpointy, jednotky, chyby, relace a import |
| [Vývoj a testy](docs/VYVOJ_A_TESTY.md) | Instalace, lokální režimy a ověření |
| [Bezpečnost a provoz](docs/BEZPECNOST_A_PROVOZ.md) | Identita, klíče, limity, zálohy a diagnostika |
| [Datové zdroje a licence](docs/DATOVE_ZDROJE.md) | MPO import, OCM, počasí, mapy a upstreamy |
| [Nasazení Sites](docs/NASAZENI_SITES.md) | Původní hosting, bindingy a publikace |
| [Synology DSM](docs/SYNOLOGY.md) | Kompletní postup pro Container Manager |

## Kontroly

```sh
npm test
node node_modules/typescript/bin/tsc --noEmit
npm run build:server
npm run test:server-http
# Samostatně také původní Sites build:
npm run build
```

Node 24 pro testy serverového režimu. Automatické kontroly modelu a upstreamů používají simulované odpovědi. Skutečné připojení Renault/OCM provádí vlastník účtu. Docker kontrola v GitHub Actions sestaví image, otestuje přihlášení a restart v omezeném kontejneru. Fyzický NAS musí být ověřen při instalaci.

Do GitHubu nepatří `.env`, `.dev.vars`, klíče, databáze ani uživatelské exporty. Příklady `.env.example` (Sites) a `.env.server.example` (vlastní server) neobsahují skutečné tajné hodnoty. Licence přibalených knihoven jsou zachované; samostatnou open-source licenci vlastního kódu zatím vlastník nevybral.
