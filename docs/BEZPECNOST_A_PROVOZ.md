# Bezpečnost, konfigurace a provoz

## Identita a soukromí

Současné `app/chatgpt-auth.ts` čte identitu z hlaviček dodaných důvěryhodným prostředím Sites. Neimplementuje samostatné heslo, registraci, reset hesla ani OIDC klienta pro jiný hosting. Při vlastní reverzní proxy nesmíte předávání těchto hlaviček od návštěvníka považovat za ověřené přihlášení. Samostatný runtime potřebuje vlastní ověřené relace a bezpečné přiřazení vlastníka dat.

Mutace kontrolují shodu Origin s URL požadavku. Záznamy jsou přiřazené podle serverové identity, nikoli podle owner zaslaného klientem. Při změně proxy musí zůstat správný veřejný host a protokol, jinak Origin kontroly selžou. Běžné uživatelské výstupy React escapuje; externí názvy v mapě se vkládají přes textové DOM uzly. Odkazy v nových mapových popiscích přijímají pouze HTTPS URL.

Plánování posílá místa externímu routeru, text vyhledávání Photon, souřadnice pro výšku a počasí Open-Meteo a výřez mapovým službám. OCM dostává klíč v hlavičce a obdélník vyhledávání. My Renault dostává vlastní přihlašovací údaje uživatele přes backend. Podrobný přehled je v DATOVE_ZDROJE.md. Web používá Google Fonts přes externí CSS. Před veřejným provozem připravte odpovídající informace uživatelům a podmínky služeb.

## Tajné hodnoty

Jediná vlastní serverová tajná proměnná současné aplikace je `RENAULT_TOKEN_KEY`: 32 náhodných bajtů v Base64. Je potřebná pro šifrování Renaultu i OCM s odděleným účelem. Cloudflare `DB` je databázový binding, nikoli textové heslo. `r2` je v manifestu null a aplikace nevyžaduje R2.

AES-256-GCM používá náhodné 12bajtové IV a additional authenticated data vázaná na identitu a účel. Odcizená databáze bez klíče neobsahuje čitelné Renault/OCM tokeny. Souběžné změny Renaultu jsou chráněny revizí. Heslo Renaultu se neukládá do databáze; v rámci nedokončeného 2FA je dočasně v paměti formuláře. Token může mít širší oprávnění než pouze čtení; aplikace používá jen čtecí operace.

Klíč nesmí být v Git historii, veřejném build artefaktu, issue ani exportu uživatelských dat. Při rotaci je nutné ciphertext převést nebo všechna propojení znovu nastavit. Pouhá výměna klíče stará data nerozšifruje. Zálohujte klíč odděleně od databáze a pod řízeným přístupem.

## Limity a cache

- Plánování: best-effort paměťový limiter na identitu a worker, 30 sekund; ne globální ochrana před zneužitím.
- Renault: limity v D1; login 5/15 minut, kód 3/10 minut, výzva 10 minut s nejvýše 5 použitími, měření 1/min.
- OCM: cache podle vlastníka a oblasti na hodinu; expirované řádky se uklízejí při novém načtení.
- Počasí a výška: paměťová cache prohlížeče 10 minut, deduplikace souběžných požadavků, žádné automatické obcházení 429.
- Diagnostika serverových dat: paměťová cache 5 minut.

Expirace Renault výzev se uklízí při načtení stavu; samostatný plánovaný denní úklid limiteru není nasazen. Přístupové časy a stav poskytovatelů nejsou garantované.

## Zálohy a obnova

Uživatelský export obsahuje vstupní profily a cesty, ne kompletní databázi, šifrovací klíč či propojení. Automatický import tohoto exportu zatím chybí. Kompletní obnova vyžaduje provozní zálohu D1, původní šifrovací klíč a mapování identit. SQL migrace nejsou záloha dat.

Před změnou produkčního schématu pořiďte podporovanou zálohu/export databáze u hostingu, poznamenejte commit a stav migrací a obnovu ověřte v izolovaném prostředí. Zálohy neukládejte do tohoto repozitáře. Konkrétní retenční plán a automatické zálohy jsou odpovědností provozovatele; nejsou součástí aktuální aplikace.

## Diagnostika

| Příznak | Co ověřit |
|---|---|
| 401 / chybí vlastní data | Přihlášení Sites a správná identita; nikoli ruční podvržení hlaviček |
| 403 při uložení | Veřejná URL, Origin, protokol a host za proxy |
| DB binding unavailable / chybějící tabulka | Hosting manifest a binding DB, provedení migrací 0000–0002 |
| Nelze propojit Renault / uložit OCM | Přítomnost správného klíče a správná databáze; nepřepisovat klíč bez migrace |
| OCM odmítl klíč | Vlastní klíč, formát a oprávnění u poskytovatele; UI jej nevaliduje pouhým uložením |
| Chybí stanice mimo ČR | OCM připojení nebo vlastní body; MPO je jen český snímek |
| Počasí 429 | Počkat na obnovení kvóty nebo zvolit vhodný tarif; náhradní 15 °C není předpověď |
| Prázdná mapa | Dostupnost dlaždic/WebGL; zkusit podklad OpenStreetMap |
| Nedosažitelný plán | Kompatibilita, rezerva, počáteční nabití, filtr provozovatelů a pokrytí dat |

`/api/data-status` zkouší pouze serverový přístup Open-Meteo. Výsledek nemusí odpovídat přístupu uživatelova prohlížeče. Logy nesmí obsahovat hesla, tokeny, raw Renault odpovědi nebo celou uživatelskou trasu. Implementované upstream chyby zpravidla uvádějí host/cestu a HTTP status bez query; Renault má vlastní sanitizaci. Globální redakce všech provozních logů není samostatně implementovaná.

## Před otevřením veřejnosti

Zajistit ověřenou autentizaci pro vybraný hosting, distribuované limity, monitoring, licence a odpovídající kapacitu upstreamů, zásady soukromí, zálohy a postup revokace klíčů. Ověřit silniční přístup ke stanicím a kalibrovat model. Použití veřejné GitHub kopie samo o sobě nemění publikum stávajícího Sites webu.
