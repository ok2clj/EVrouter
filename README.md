# EVrouter

Český osobní pilot plánovače cest elektromobilem pro Česko a Evropu, s uživatelskými účty. Nejde o plnou náhradu ABRP ani o ověřený navigační systém.

## Dokumentace

Zdrojový repozitář: https://github.com/ok2clj/EVrouter . Stav dokumentace: **8. 12. 2026**.

**Současná verze je pro Sites / Cloudflare Workers + D1. Samostatné nasazení na Synology zatím není implementované; repozitář neobsahuje funkční Docker/Compose balíček.** Podrobný stav a cílové rozmístění souborů jsou v návodu níže.

| Dokument | Obsah |
|---|---|
| [Uživatelský návod](docs/UZIVATELSKY_NAVOD.md) | Profily, plán, SoC, rezerva, mapy, provozovatelé, Renault, OCM, uložení |
| [Architektura](docs/ARCHITEKTURA.md) | Průchod výpočtem, hlavní soubory, databáze a vlastnictví |
| [Energetický model a omezení](docs/MODEL_A_OMEZENI.md) | Zima a topení, AC/DC, rezervy, preference, odbočky, limity a další vývoj |
| [HTTP API](docs/API.md) | Endpointy, jednotky, vstupní příklad, chyby a přihlašovací hranice |
| [Vývoj a testy](docs/VYVOJ_A_TESTY.md) | Instalace, lokální DB, konfigurace, sestavení a provedené ověření |
| [Bezpečnost a provoz](docs/BEZPECNOST_A_PROVOZ.md) | Tajné hodnoty, identity, soukromí, limity, zálohy a diagnostika |
| [Datové zdroje a licence](docs/DATOVE_ZDROJE.md) | MPO import, OCM, počasí, mapy, upstreamy a licence třetích stran |
| [Nasazení Sites](docs/NASAZENI_SITES.md) | Současný hosting, publikace, bindingy a rollback |
| [Synology DSM](docs/SYNOLOGY.md) | Co kam nahrát po přípravě standalone balíčku a co zatím chybí |

Do repozitáře nepatří `.dev.vars`, skutečné `.env`, tokeny, exporty účtů, databáze, node_modules ani lokální stav. Ukázková konfigurace je v `.env.example`. Pro vlastní kód dosud není zvolena samostatná open-source licence; zachované licence přibalených knihoven tím nejsou dotčené.

## Funkce

- Přihlášení účtem ChatGPT přes Sites, profily a uložené cesty v D1 oddělené podle identity uživatele. Export a mazání vlastních záznamů.
- Silniční plán s až 6 průjezdními body, až 3 skutečně vypočítané varianty, výběr varianty na mapě i kartou. Varianty mají samostatný výpočet počasí, výšky, spotřeby a nabíjení. Uložená cesta uchovává preferovaný index varianty; při novém výpočtu se síť i varianty mohou změnit.
- OSRM standardní alternativy a pokus o vyloučení dálnic. Pokud veřejný server jinou variantu nevrátí, generují se dva vedlejší koridory přes pomocné body a nechají se znovu silničně vypočítat. Tyto varianty jsou výslovně označené „Alternativní koridor“, bod je viditelný na mapě a není plánovanou zastávkou. Žádné přímky se nevydávají za silniční trasu; alternativy nejsou zaručené.
- Profily s využitelnou kapacitou, degradací, hmotností, zatížením, referenční spotřebou, DC výkonem a AC výkonem palubní nabíječky; podpora CCS, Type 2 nebo obou.
- Volba nabíjení AC / DC / obojí. Výkon se omezuje jak stojanem, tak vozidlem. AC používá konstantní efektivní výkon s orientační účinností 90 %, DC používá zjednodušené zpomalování nad 50/80 %. Jednotný cílový SoC na zastávkách zůstává nastavitelný. Nabíjecí plán hledá nejnižší dodatečný čas mezi dostupnými body podél konkrétní trasy při tomto cílovém SoC; nejde o celosvětovou optimalizaci tras a nabíjecích úrovní.
- Až 5 vlastních ověřených nabíjecích míst, každé s konektorem a výkonem.
- OpenFreeMap Standardní/Liberty, Světlá/Positron, Tmavá/Dark a záložní rastrový OSM; přepínání zachovává trasu i polohu mapy. Vektorové podklady potřebují WebGL. Připnuté MapLibre GL JS 5.15.0 a Leaflet bridge 0.1.4 v public/ včetně licencí.
- Tmavý a světlý režim webu, přepínač v horní liště, výchozí dle systému. Volba webu i mapy je samostatně uložená v localStorage. Změna vzhledu nespouští přepočet trasy.

## Nabíjecí data

**Česko bez API klíče:** přibalený veřejný seznam MPO ČR ke dni **31. 10. 2026**, 3 796 použitelných záznamů pro osobní a lehká užitková vozidla s Type 2 či CCS. Čtyři řádky bez použitelných souřadnic/konektoru jsou vynechány; stanice pro těžká vozidla se neimportují. Místní kopie funguje bez Overpassu. Ve výsledku je viditelný zdroj, datum i počet kompatibilních záznamů u trasy. Jde o statickou evidenci, ne živé obsazenosti nebo záruku provozu. Otevírací doba se zobrazuje, ale není automaticky vyhodnocovaná.

Zdroj: https://mpo.gov.cz/cz/energetika/statistika/statistika-a-evidence-cerpacich-a-dobijecich-stanic/seznam-verejne-pristupnych-dobijecich-stanic--280706/

Opakovatelný import zveřejněného XLSX provede `python3 scripts/import-mpo.py /path/to/Seznam_verDS_2026_10_31_v00.xlsx`. Skript používá standardní ZIP/XML parser, původní tabulku nemění; zapisuje pouze `data/mpo-cz.json` včetně původu a SHA-256 zdroje. Při novém vydání nejprve ověřit schéma, datum a zdrojové URL skriptu. Aktualizace dat není automaticky naplánovaná.

**Evropa:** v části **Moje vozidla → Zdroje nabíjecích stanic** lze vložit vlastní bezplatný klíč Open Charge Map. Získává jej sám uživatel na https://openchargemap.org/profile v My apps / Register an application. Klíč se odesílá upstream pouze v hlavičce X-API-Key, ukládá se šifrovaně podle uživatele; do prohlížeče se nevrací a není v exportu. Šifrování používá serverový klíč RENAULT_TOKEN_KEY s odděleným účelem „charging“. OCM požadavky filtrují open-licensed data (`opendata=true`), konektory 25 / 1036 / 33, a nejvýše 2 000 míst v oblasti; při naplnění limitu se zobrazuje upozornění na neúplnost. Výsledky se cachují v D1 na hodinu podle uživatele a oblasti. Attribution/license se uchovává a je dostupná ve výsledku. Záznamy explicitně označené jako neprovozní nebo soukromé se nepoužijí. Staré údaje mohou být nesprávné; žádný status se nevydává za živou obsazenost.

Bez klíče OCM jsou automatické stanice dostupné pouze v ČR; za hranicemi lze použít vlastní ověřené body. Změna mapového podkladu nedodává nové stanice, výšky ani počasí.

OCM: https://www.openchargemap.org/develop/api

## Počasí a energetický model

Počasí a výška se čtou standardním veřejným API Open-Meteo přímo v prohlížeči; sdílený hosting Sites dříve vracel denní limit HTTP 429. Úspěšné požadavky se v paměti cachují 10 minut. Neúspěšné se automaticky neopakují. Na poskytovatele se posílají souřadnice, nikoli identita účtu. Každá varianta se po načtení přepočítá. Při výpadku je uveden důvod a náhradní podmínky (15 °C, bezvětří, sucho nebo nulové převýšení); náhradní čísla se nevydávají za předpověď. Pro komerční provoz je nutný odpovídající tarif.

Trasy 1–1 800 km, odjezd do 7 dní, výška do 100 bodů, předpověď v 5 místech podle času jízdy **bez nabíjecích přestávek**. Parametry nejsou kalibrované pro konkrétní modely. Rekuperace, aerodynamika, topení a křivky jsou orientační. Příjezdy ke stojanům a délky odboček jsou odhad 1,5× přímé vzdálenosti, **ne ověřené silniční odbočky**, což je zvlášť důležité na dálnicích a protilehlých odpočívadlech. Nejnižší plánovaný SoC při příjezdu a po návratu z odbočky musí splnit rezervu. Nelze zaručit skutečný dojezd. Bez živé dopravy, cen, obsazenosti či provozních poruch. Čas pobytu v průjezdních bodech se nenastavuje.

`/api/data-status` je pětiminutově cachovaný diagnostický test serverového přístupu Open-Meteo pro pevný veřejný bod v Praze, bez osobních dat. Popisuje přístup serveru, nikoli prohlížeče návštěvníka.

## My Renault (neoficiální, EU)

Propojení účtu, e-mailové 2FA, výběr auta a načtení posledního SoC. Použije se až stisknutím **Použít pro plánování**; kapacita a profil auta se nemění. Měření starší než 30 minut je označeno. U ZOE50 se nepřebírá nespolehlivá teplota ani okamžitý nabíjecí výkon. SoH se nezískává. Pouze čtení, žádné probouzení auta či ovládání nabíjení nebo topení.

Heslo není v D1 ani logu. Při 2FA ho formulář drží jen v paměti do dokončení/zrušení. Login token, identifikátory zařízení, vozidla a poslední měření jsou AES-256-GCM ciphertext s vazbou na identitu a účel. Ověření platí 10 minut, nejvýše 5 pokusů; kód max. 3× / 10 min; login max. 5× / 15 min; baterie max. 1× / min. Limity jsou v D1 a platí přes workery. Stav a export neobsahují token ani plný VIN. Odpojení odstraní uložený token a výzvu v aplikaci, nikoli přihlášení v telefonním My Renault. Expirované výzvy se mažou při načtení stavu. Denní cleanup limiteru není nasazen (několik řádků na uživatele).

Produkce používá secret `RENAULT_TOKEN_KEY`: 32 náhodných bajtů v Base64, oddělený od D1. Klíč patří pouze do hostingu; pro lokální `.dev.vars` použijte jiný. Vzor `.env.example` neobsahuje skutečný klíč. Rotace vyžaduje migraci ciphertextu nebo nové propojení účtů. Token může mít širší oprávnění než pouze čtení, aplikace však používá výhradně čtecí volání k vozidlům.

Protokol: https://github.com/hacf-fr/renault-api a https://renault-api.readthedocs.io/en/stable/reference/gigya.html . Nejde o oficiální integraci Renaultu. Automatické testy mají simulované odpovědi; skutečný účet připojuje jeho vlastník.

## Spuštění a ověření

Node >=22.13 a npm: `npm ci`, `npm run build`, poté aplikovat jednotlivé dosud neprovedené migrace v drizzle/ v pořadí:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_wooden_khan.sql
```

Stejně aplikovat 0001_yellow_daimon_hellstrom.sql a 0002_cynical_dragon_lord.sql. Migrace již aplikované neopakovat. Pak `npm run dev`. Vývojové přihlášení se simuluje pouze na loopback účtem `seedy@sites.test`; vývojový server nevystavovat do internetu. Produkční identitu ověřuje Sites. Soubory a stav v `.sites-runtime/`, `.wrangler/` a `.dev.vars` jsou ignorované a do publikace nepatří.

`node --test test/*.test.mjs` ověřuje energetické limity, AC/DC, výběr rychlejší stanice, import MPO, normalizaci OCM, skutečné alternativy a zachování průjezdních bodů, šifrování a přihlašovací protokol. `node node_modules/typescript/bin/tsc --noEmit` kontroluje typy. Při změně schématu `npm run db:generate` a kontrola vygenerovaného SQL.

## Před veřejným provozem

Pilot má jen lokální limit výpočtu jednou za 30 s; doplnit distribuovaný limiter, provozní cache a monitoring. Zajistit datové licence, API kapacitu/tarify, ochranu osobních údajů, revokaci a zálohu klíče. Doplnit silničně ověřené odbočky, počasí posunuté o nabíjení, kalibraci z reálných jízd, přesné křivky a kvalitní živá data. Veřejné demonstrační služby nemají SLA.


### Mapa a provozovatelé nabíječek

Přihlášený uživatel vidí před výpočtem trasy česká místa MPO (sousední stojany stejného provozovatele jsou sloučené). Po výpočtu se zobrazují stanice do 8 km vzdušně od vybrané trasy, včetně OCM při připojeném klíči. Mapové značky se seskupují podle přiblížení; kliknutí otevře provozovatele, konektory, výkon, přístup a zdroj. Texty zdrojů jsou vložené jako textové DOM uzly, nikoli HTML. Mapová vrstva má samostatné přepínače viditelnosti a kompatibility; ty nemění plánování.

V panelu pod mapou lze hledat provozovatele a použít režim všichni / upřednostnit vybrané / pouze vybraní. Známé varianty názvů ČEZ, PRE, E.ON a dalších se sjednocují; původní jméno zůstává v podrobnostech. Provozovatel neznamená roamingový tarif nebo garantovaný přístup. Pevný filtr platí pro mapu i plánování a při prázdném výběru nepovoluje žádné nabíječky (přímý dojezd bez nabíjení je stále možný). Měkká preference přidává 20 minut do porovnávacího skóre za každou nepreferovanou zastávku, nikoli do skutečného času cesty. Kompatibilita a minimální rezerva zůstávají závazné. Změny provozovatelů přepočítají zastávky ze stávajících dat všech variant, bez opakovaného stažení silnic a počasí. Výběr se pamatuje odděleně podle účtu v localStorage tohoto prohlížeče a serverově uvnitř uložené cesty.
