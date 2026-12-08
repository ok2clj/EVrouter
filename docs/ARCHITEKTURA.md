# Architektura a datový model

## Implementovaný provoz

EVrouter je aplikace React / TypeScript s Vinext a Vite. Serverová část používá Cloudflare Workers a D1. Projekt obsahuje také pomocnou infrastrukturu starteru Sites; ne všechny přibalené UI komponenty či connector helpery jsou používány plánovačem.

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
3. `lib/station-provider.ts` vybere MPO v obdélníku všech variant a případně přidá uživatelská OCM data z hodinové cache či upstreamu. Přidají se vlastní ověřené stanice.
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
| `charging_cache` | OCM odpověď podle vlastníka a obdélníku; expirace 1 hodina |

Migrace 0000 vytváří records, 0001 Renault a 0002 OCM. SQL je součástí repozitáře; skutečná databáze nikoli. Cache jsou provozní data, nikoli autoritativní seznam stanic. Automatická deduplikace se provádí jen uvnitř stejného zdroje a původního provozovatele podle zaokrouhlené polohy. MPO a OCM proto mohou obsahovat duplicitní fyzická místa.

## Stav v prohlížeči

Výběr vzhledu, mapy a provozovatelů je v localStorage. Provozovatelé jsou oddělení klíčem obsahujícím e-mail účtu; nejde o bezpečnostní hranici. Heslo Renaultu a nedokončené formuláře zůstávají pouze v paměti. Trasy, profily a počasí při běžné práci žijí v React stavu; úspěšná environmentální data mají paměťovou cache 10 minut. Uložené cesty jsou serverové vstupy, nikoli archiv odpovědí externích služeb.
