# HTTP API

API je interní rozhraní webu na stejné doméně, nikoli publikované API se servisními tokeny. Na Sites ověřuje identitu hosting. Standalone ověřuje vlastní serverovou relaci z HttpOnly cookie; hlavičky Sites ignoruje. Mutace vyžadují shodný `Origin`; standalone /api/auth podporuje JSON přihlášení a vrací Set-Cookie; klient musí zachovat cookie a správný Origin. Příklady přihlášení a práce přes skutečné HTTP jsou v test/server-http.mjs. Nepodvrhovat identity hlavičkami při samostatném nasazení.

## Přehled

| Metoda a cesta | Vstup | Výsledek |
|---|---|---|
| `GET /api/search?mode=manual&q=...` | Text 3–150 znaků | Až 5 míst `{name, lat, lon}` z Photon či záložního Nominatim v podporované oblasti |
| `POST /api/plan` | Plán níže; nejvýše 15 000 znaků | Varianty se stanicemi, geometrií a rozpracovaným energetickým profilem |
| `GET /api/stations` | Přihlášení | Sloučená česká místa MPO a `asOf`; private cache 1 h |
| `GET /api/records` | Přihlášení | Nejvýše 200 vlastních profilů/cest, bez owner v odpovědi |
| `POST /api/records` | `{kind:"profile"|"trip", id?:UUID, payload:...}`; do 30 000 znaků | `{id}`; bez cizích změn, limit 200 |
| `DELETE /api/records?id=...` | Vlastní ID | `{ok:true}` |
| `GET /api/charging-source` | Přihlášení | `{configured,sharedConfigured,personalConfigured}`; klíč se nevrací |
| `POST /api/charging-source` | `{key:string}`; 8–256 tisknutelných ASCII znaků | Uloží šifrovaný klíč, vymaže vlastní OCM cache |
| `DELETE /api/charging-source` | Přihlášení a Origin | Odstraní vlastní klíč a cache |
| `GET /api/renault` | Přihlášení | Veřejný stav propojení, maskované údaje a případné měření |
| `POST /api/renault` | Akce níže; do 6 000 znaků | Stav nebo ověřovací výzva |
| `DELETE /api/renault` | Přihlášení a Origin | Odstraní propojení a výzvu v aplikaci |
| `GET /api/data-status` | Bez parametrů a bez identity | Diagnostika serverového Open-Meteo pro pevný bod v Praze; paměťová cache 5 min |

## Příklad vstupu plánu

```json
{
  "vehicle": {
    "id": "example", "name": "Vlastní vůz", "capacity": 52,
    "consumption": 16, "mass": 1500, "load": 100,
    "power": 50, "acPower": 22, "connectors": "type2", "degradation": 5
  },
  "points": [
    {"name":"Praha", "lat":50.0755, "lon":14.4378},
    {"name":"Vídeň", "lat":48.2082, "lon":16.3738}
  ],
  "manualStations": [],
  "preferredRoute": 0,
  "settings": {
    "startSoc":90, "reserve":15, "maxCharge":90,
    "departure":"2026-12-08T15:00:00.000Z",
    "chargingMode":"both", "operatorMode":"prefer", "operators":["pre","cez"]
  }
}
```

Příklad obsahuje pouze vzorové parametry, nikoli ověřený katalogový profil. Odjezd před odesláním nahraďte aktuálním ISO časem. `connectors`: ccs/type2/both; `chargingMode`: dc/ac/both; `operatorMode`: any/prefer/only. Identifikátory provozovatelů dodává `operatorInfo()`; neznámí mají normalizované původní jméno, ne pouze značku.

Vlastní stanice: `{point:{name,lat,lon}, power:number, connector:"ccs"|"type2"}`. Úplná validace je v `lib/validation.ts`. Souřadnice jsou omezené na lon −25 až 45 a lat 34 až 72.

Odpověď obsahuje `alternatives[]`; kvůli kompatibilitě jsou pole první varianty i na kořeni. Varianta má `id`, `label`, `routingVia`, `geometry`, `distance` v km, `duration` v sekundách, `stations`, `sources`, `warnings` a příznak `environmentPending:true`. Před zobrazením je nutné dokončit `completeEnvironment()` v prohlížeči. Teprve ten dodá aktuální `charging`, počasí a výšku. Samotná serverová placeholder hodnota `charging.feasible:false` není výsledné tvrzení o dojezdu.

Časy `charging.minutes`, `chargeMin` a `detourMin` jsou v minutách, energie v kWh, SoC v procentech. Spotřeba je kWh/100 km. Výška je v metrech. Struktura odpovědi je interní a nemá garanci verzované kompatibility.

## Akce My Renault

- `login`: email, password, country (výchozí CZ), consent:true.
- `send-code`: challengeId, emailId z nabídky serveru.
- `verify`: challengeId, číselný code délky 4–10, password z paměti formuláře.
- `select`: vehicleId z propojeného účtu.
- `battery`: bez dalších parametrů; používá vybrané auto.
- `cancel`: zruší nedokončenou výzvu.

Heslo není trvale uložené. Všechny akce jsou pouze vůči vlastní identitě; veřejná odpověď neobsahuje token, device cookies ani celý VIN. Podporované země jsou ve schématu API. Výzva expiruje za 10 minut, nejvýše 5 použití; odeslání kódu nejvýše 3×/10 min, login 5×/15 min, baterie 1×/min. Některé akce s výzvou také spotřebují pokus.

## Chyby

401 znamená nepřihlášení; 403 chybný Origin nebo nepovolený výběr; 400 neplatné vstupy; 409 limit úložiště, konflikt revize či neaktivní výzvu; 413 příliš velký vstup; 429 omezení požadavků; 502 nedostupný upstream; 503 nenakonfigurované propojení. Přesná chování se liší podle endpointu. UI vždy kontroluje HTTP status, nikoli jen přítomnost JSON. `/api/search` vrací při chybějící identitě JSON s výzvou k přihlášení a status 401. Klient musí i nadále zpracovat prázdnou/HTML chybu od proxy bez předpokladu platného JSON.


## Samostatné účty a import

`POST /api/auth` je dostupný jen ve standalone buildu. Content-Type application/json, správný veřejný Origin shodný s APP_URL i vyhodnocenou URL požadavku, nejvýše 5 000 znaků:

| action | Další pole | Výsledek |
|---|---|---|
| register | email, name (1–80), password (12–256), registrationCode | Účet a přihlašovací cookie |
| login | email, password (1–256) | Přihlašovací cookie na sedm dní |
| logout | žádná | Zneplatnění aktuální relace a smazání cookie |
| password | password (současné), newPassword (12–256) | Změna hashe, odvolání všech relací a smazání cookie |

Hesla ani tokeny se nevracejí v JSON. Chybný e-mail i heslo mají stejnou login odpověď. Registrace přijímá původní sdílený privátní kód serveru nebo platnou jednorázovou pozvánku vytvořenou správcem. Jednorázová pozvánka se spotřebuje ve stejné transakci jako vytvoření účtu, včetně ochrany proti souběžnému použití. E-mailové ověření není implementované. Při překročení limitů vrací 429; při plné kapacitě hashování 503. GET /logout jen zobrazuje potvrzení, odhlášení provádí až POST.

`POST /api/records/import` přijímá export `{version:1,records:[{kind:"profile"|"trip",payload:...}]}` do 1 MB a 200 položek. Všechna vstupní data nejprve projdou schématem. ID/vlastník z exportu se nepřebírají, nové záznamy patří přihlášenému uživateli. Odpověď `{imported,duplicates,limited}` uvádí skutečně vložené položky, shodné normalizované vstupy a položky nad limitem 200. Import nedestruktivně doplňuje data; nemaže staré. Může importovat jen část při nedostatku místa. Renault a OCM propojení se neimportují.

`GET /api/health` ověřuje DB dotaz SELECT 1; vrací `{ok:true}` nebo status 503. Neověřuje dostupnost všech externích datových služeb a neobsahuje konfiguraci nebo identity uživatelů.


Geokodér se volá pouze explicitním potvrzením hledání. Parametr mode=manual je povinný i pro externí klienty; nesmí sloužit k implementaci automatického doplňování přes veřejný Nominatim. Neoznačené požadavky starých klientů vrátí 400 s výzvou k obnovení stránky. Photon má timeout 4 s a dočasný cooldown po výpadku, Nominatim timeout 10 s. Výsledky včetně prázdných se cachují v DB 24 hodin, nejvýše 500 položek. Hash klíče vychází z normalizovaného dotazu, syrový dotaz není v ID. Geocoding_limits zajišťuje společnou prodlevu alespoň 1,1 s mezi zahájením dotazů Nominatim napříč uživateli a workery. 403/429 Nominatim ukládá cooldown, respektuje Retry-After (nejméně 60 sekund) a automaticky se neopakuje. 429 aplikace vrací také Retry-After.

## Administrace samostatného serveru

`GET /api/admin` vrací metadata MPO a nejvýše 50 posledních pozvánek (bez kódů a hashů). `POST /api/admin` přijímá JSON:

- `{ "action": "mpo-update" }`: kontrola/aktualizace oficiálního MPO XLSX, limit 1/min, stažení nejvýše 25 s a 10 MB, HTML 2 MB; nové katalogové údaje nahradí předchozí atomicky až po validaci.
- `{ "action": "invitation-create", "days": 7 }`: platnost 1, 7 nebo 30 dní; vrací kód a odkaz pouze při vytvoření. Nejvýše 100 současně aktivních pozvánek.
- `{ "action": "invitation-revoke", "id": "..." }`: zrušení nepoužité pozvánky.

Vyžaduje aktuální vlastní relaci s rolí správce ověřenou v databázi. Nepřihlášený dostane 401, běžný uživatel 403. Mutace vyžadují přesný Origin, JSON a tělo nejvýše 2 000 znaků. Odpovědi jsou no-store. Na Sites endpoint vrací 404. Roli přiděluje výhradně CLI `grant-admin EMAIL`, odebírá `revoke-admin EMAIL`; běžné přihlášení ani pozvánka roli neudělí.

## Společný Open Charge Map a HVAC

Na samostatném serveru správce používá `POST /api/admin` s `{action:"ocm-save",key:"..."}` nebo `{action:"ocm-delete"}`. Formát klíče je 8–256 tisknutelných ASCII znaků bez mezer; okrajové mezery se odstraní. Přístup i Origin se ověřují stejně jako u ostatních akcí administrace. Metadata `/api/admin` obsahují jen `ocm:{configured,updatedAt}`. Klíč se nikdy nevrací a uložení jej neověřuje vůči upstreamu.

`GET /api/charging-source` a odpovědi jeho mutací vracejí `{configured,sharedConfigured,personalConfigured}`. Běžné mutace mění výhradně osobní klíč účtu, nemohou změnit společný. Při plánování má společný přednost. Rozhraní pro osobní klíče zůstává kompatibilní.

Vozidlo má nové volitelné parametry s výchozími hodnotami: `heatingType` = ptc (alternativy heatPump/off), `cabinTemperature` = 21 °C (16–28), `cabinHeatLoss` = 90 W/K (30–250), `hvacMaxPower` = 6 kW (1–12). Nastavení cesty má `cabinPreconditioned` = false a `defrostMode` = auto (alternativy off/frequent). Normalizují se i při uložení/importu starších profilů a cest; export zůstává verze 1.

Výsledek přidává `drivingEnergy`, `hvacEnergy`, `hvac:{energy,heating,cooling,defrost,fan}` v kWh a `hvacCabinEndTemperature` v °C. `energy` a kumulativní `profile.energy` už HVAC obsahují. Kompletní výpočet s předpovědí se stejně jako dříve dokončuje v prohlížeči; Open-Meteo navíc vrací hodinovou relative_humidity_2m. Při nedostupné vlhkosti používá model náhradních 80 %, nikoli nepravdivě skutečné měření.

## Typ vozidla a motorky

V profilu je vehicleType = car/motorcycle/scooter (výchozí car), referenceSpeed v km/h (20–130; výchozí 90 pro auto, 45 pro ostatní) a maxSpeed (20–250; skútr nejvýše 120). Referenční rychlost nesmí být vyšší než maximální. Minimální capacity je 0,5 kWh, consumption 0,5 kWh/100 km, mass 30 kg, acPower 0,1 kW a power 0 kW. CCS/both vyžadují nenulový DC výkon. Starší profily se normalizují na auto.

Konektor schuko je podporovaný v profilu i manualStations; manuální příkon má minimum 0,1 kW. U motorky a skútru se heatingType v normalizaci nastaví off a vypne se i přímo ve výpočtu. Import/export zůstává verze 1.

/api/plan používá pro motorky Valhalla s příslušným costing, top_speed a kontrolou skutečných příznaků vyloučení dálnic/mýtného. Endpoint je pouze serverová VALHALLA_ROUTE_URL. Veřejný klient nemůže zadat libovolnou URL routeru. Nová migrace 0004 vytváří routing_limits pro společnou prodlevu Valhalla.
