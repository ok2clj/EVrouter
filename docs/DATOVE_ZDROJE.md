# Datové zdroje, aktualizace a licence

## Stanice MPO ČR

Přibalená data jsou v `data/mpo-cz.json`: veřejný seznam ke dni **31. 10. 2026**, 3 796 použitelných záznamů s Type 2/CCS pro osobní a lehká užitková vozidla. Čtyři nepoužitelné řádky se vynechávají, část pro těžká vozidla se neimportuje. Slučování stojanů pro zobrazení snižuje počet míst. Nejde o živé údaje. Na vlastním serveru lze seznam ručně aktualizovat ve webové administraci; na Sites zůstává přibalený snímek.

- [Zdrojová stránka MPO](https://mpo.gov.cz/cz/energetika/statistika/statistika-a-evidence-cerpacich-a-dobijecich-stanic/seznam-verejne-pristupnych-dobijecich-stanic--280706/)
- [Použitý XLSX](https://mpo.gov.cz/assets/cz/energetika/statistika/statistika-a-evidence-cerpacich-a-dobijecich-stanic/2026/11/Seznam_verDS_2026_10_31_v00.xlsx)

Import: `python3 scripts/import-mpo.py /cesta/Seznam_verDS_2026_10_31_v00.xlsx`. Používá standardní ZIP/XML parser, nevyžaduje Excel ani Python balíčky. Zachovává zdroj, datum a SHA-256; originál nemění. Skript je připraven pro konkrétní rozložení sešitu. Při novém vydání nejprve zkontrolujte hlavičky, souřadnice, druhy konektorů, datové URL a datum ve skriptu; teprve poté generujte nový snímek a spusťte testy. Na vlastním serveru je v /admin dostupná ruční aktualizace přímo z oficiální stránky MPO, bez Pythonu. Používá parser server/mpo-update.mjs a uloží ověřený katalog do SQLite; mapa i plánování následně používají tentýž katalog. Kontroluje datum vydání a rozložení sloupců, nejméně 1 000 záznamů a pokles nejvýše o 25 % proti předchozímu seznamu. Nepodporovaný formát vyžaduje úpravu importu, původní data se zachovají. Pravidelná automatická aktualizace není nasazená. Otevírací doba se zobrazuje, ale není automaticky vyhodnocovaná.

## Open Charge Map

Na vlastním serveru lze v administraci nastavit společný šifrovaný API klíč aplikace pro všechny účty. Má přednost před osobními klíči; není-li nastavený, použije se vlastní osobní klíč účtu. Na Sites zůstává osobní varianta. Požadavek používá bounding box všech variant, `opendata=true`, maxresults 2000 a konektory ID 25 (Type 2 socket), 1036 (Type 2 tethered), 33 (CCS2), 28 (Schuko), 23 (CEE 7/5). CCS1/ID32 se nepoužívá. Výslovně neprovozní nebo soukromé záznamy se vyřazují; neznámý stav není potvrzení dostupnosti. Chybějící výkon se označuje odhadem. Název poskytovatele a jeho licence se uchovávají v atribuci a jsou dostupné u výsledků.

Při dosažení limitu může být oblast neúplná. Výsledky se cachují na hodinu podle stejného směrem ven zaokrouhleného obdélníku, jaký se posílá poskytovateli. Společný klíč sdílí cache i limit 12 nových požadavků za minutu, totožné souběžné dotazy v procesu se slučují. Cache neobsahuje klíč. Nová revize klíče má oddělený prostor; staré rozpracované odpovědi nepřepíšou novou cache. Výsledky nejsou živou obsazeností. Každý zdroj může mít jiné podmínky; licence aplikace nepřepisuje licence dat. Aplikace se spoléhá na poskytovatelem označený příznak otevřených dat, neprovádí právní audit každého záznamu.

[API](https://www.openchargemap.org/develop/api) · [Vlastní klíč](https://openchargemap.org/profile) · [Export/reference data](https://github.com/openchargemap/ocm-export).

## Silnice a vyhledávání

- OSRM veřejný router `router.project-osrm.org`: geometrie, vzdálenost, čas a alternativy. [Dokumentace](https://project-osrm.org/docs/). Bez živé dopravy a bez garance alternativ nebo SLA.
- Photon `photon.komoot.io`: primární explicitně potvrzované hledání adres/míst, nejvýše pět návrhů. Při výpadku nebo prázdném výsledku se použije nezávislý veřejný Nominatim. [Projekt](https://github.com/komoot/photon).
- Silniční podklady pocházejí z OpenStreetMap; zachovat [atribuci OSM](https://www.openstreetmap.org/copyright).

Veřejné demonstrační servery nemají být bez posouzení kapacity a podmínek považované za vlastní neomezený produkční backend. Samostatný NAS poskytování těchto služeb nenahradí.

## Počasí a výšky

[Open-Meteo](https://open-meteo.com/) poskytuje prohlížeči elevation a hodinovou předpověď, současný modelový stav na startu zvlášť. Na API jdou souřadnice a parametry předpovědi; neposílá se identita účtu. Viz MODEL_A_OMEZENI.md pro vzorkování a fallback. Serverový test dostupnosti není testem prohlížeče návštěvníka. Pro komerční nebo vyšší provoz je nutné ověřit aktuální tarif a podmínky přímo u poskytovatele.

## Mapové podklady a knihovny

OpenFreeMap styly Liberty/Positron/Dark, záložní rastrové OpenStreetMap dlaždice. Zachovat atribuce OpenFreeMap/OpenMapTiles/OpenStreetMap. [OpenFreeMap](https://openfreemap.org/), [OSM pravidla pro dlaždice](https://operations.osmfoundation.org/policies/tiles/).

Leaflet, MapLibre GL JS 5.15.0 a Leaflet/MapLibre bridge 0.1.4 jsou přibalené v public, aby aplikace nezávisela na běhovém načítání JS z CDN. Soubory `public/maplibre-LICENSE.txt`, `public/leaflet-maplibre-LICENSE.txt` a licenční hlavičky Leafletu se nesmí odstranit. Starter UI obsahuje licence v `vendor/` a `scripts/vite/`. Další npm závislosti mají vlastní licence; package-lock zaznamenává jejich verze. Google Fonts se načítají externě.

## Renault

Integrace používá neoficiálně zdokumentovaný EU Gigya/Kamereon protokol. Není zárukou oficiální podpory, stabilního přístupu ani přenositelnosti na jiné modely/regiony. Podklady: [renault-api](https://github.com/hacf-fr/renault-api), [dokumentace Gigya](https://renault-api.readthedocs.io/en/stable/reference/gigya.html). Provozovatel musí respektovat podmínky účtu a služby. Automatické testy používají simulované odpovědi; reálné přihlášení provádí vlastník účtu.

## Licence vlastního kódu

Pro vlastní kód zatím není zvolena samostatná open-source licence. Její výběr je na vlastníkovi projektu. Licence třetích stran zůstávají platné samostatně a přibalené licenční soubory je nutné zachovat.


### Záložní vyhledávání Nominatim

Veřejný https://nominatim.openstreetmap.org/search je použit jen pro dotazy potvrzené Hledat/Enter, nikoli autocomplete. Aplikace se identifikuje User-Agentem s odkazem na veřejný projekt, zachovává atribuci OpenStreetMap, používá DB cache 24 hodin a DB lease s odstupem 1,1 s pro celý backend. Automatické opakování a rotace zablokovaných endpointů nejsou implementované. Pro vyšší provoz je nutný vlastní geokodér nebo vhodný poskytovatel. Podmínky: https://operations.osmfoundation.org/policies/nominatim/ . Photon timeout není důkaz příčiny výpadku, ale v dané diagnostice neodpovídal z NAS ani vývojového prostředí; záložní dotaz Praha odpověděl HTTP 200.

Motorky/skútry používají výchozí veřejnou Valhalla FOSSGIS. Odesílají se souřadnice bodů, typ směrování a maximální rychlost, nikoli účet uživatele či jeho klíče. Klient se identifikuje hlavičkou X-Client-Id. Podmínky a podrobnosti jsou v [návodu pro motorky](MOTORKY.md).
