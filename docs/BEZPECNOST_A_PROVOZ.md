# Bezpečnost, konfigurace a provoz

## Identita a soukromí

V režimu Sites čte provider lib/runtime-identity.mjs identitu z hlaviček důvěryhodného hostingu. Standalone build tento provider nahrazuje vlastními ověřenými cookie relacemi; Sites hlavičky v něm nic neověřují. Samostatná registrace, přihlášení, změna hesla a CLI reset jsou implementované. OIDC/LDAP ani samoobslužný reset e-mailem zatím nejsou. Při vlastní reverzní proxy nesmíte předávání těchto hlaviček od návštěvníka považovat za ověřené přihlášení. Samostatný runtime používá server/identity.mjs a server/auth.mjs s ověřenou relací a vlastním UUID účtu.

Mutace kontrolují shodu Origin s URL požadavku. Záznamy jsou přiřazené podle serverové identity, nikoli podle owner zaslaného klientem. Při změně proxy musí zůstat správný veřejný host a protokol, jinak Origin kontroly selžou. Běžné uživatelské výstupy React escapuje; externí názvy v mapě se vkládají přes textové DOM uzly. Odkazy v nových mapových popiscích přijímají pouze HTTPS URL.

Plánování posílá místa externímu routeru, text vyhledávání Photon, souřadnice pro výšku a počasí Open-Meteo a výřez mapovým službám. OCM dostává klíč v hlavičce a obdélník vyhledávání. My Renault dostává vlastní přihlašovací údaje uživatele přes backend. Podrobný přehled je v DATOVE_ZDROJE.md. Web používá Google Fonts přes externí CSS. Před veřejným provozem připravte odpovídající informace uživatelům a podmínky služeb.

## Tajné hodnoty

Jediná vlastní serverová tajná proměnná současné aplikace je `RENAULT_TOKEN_KEY`: 32 náhodných bajtů v Base64. Je potřebná pro šifrování Renaultu i OCM s odděleným účelem. Cloudflare `DB` je databázový binding, nikoli textové heslo. `r2` je v manifestu null a aplikace nevyžaduje R2.

AES-256-GCM používá náhodné 12bajtové IV a additional authenticated data vázaná na identitu a účel. Odcizená databáze bez klíče neobsahuje čitelné Renault/OCM tokeny. Souběžné změny Renaultu jsou chráněny revizí. Heslo Renaultu se neukládá do databáze; v rámci nedokončeného 2FA je dočasně v paměti formuláře. Token může mít širší oprávnění než pouze čtení; aplikace používá jen čtecí operace.

Klíč nesmí být v Git historii, veřejném build artefaktu, issue ani exportu uživatelských dat. Při rotaci je nutné ciphertext převést nebo všechna propojení znovu nastavit. Pouhá výměna klíče stará data nerozšifruje. Zálohujte klíč odděleně od databáze a pod řízeným přístupem.

## Limity a cache

- Plánování: best-effort paměťový limiter na identitu a worker, 30 sekund; ne globální ochrana před zneužitím.
- Renault: limity v D1; login 5/15 minut, kód 3/10 minut, výzva 10 minut s nejvýše 5 použitími, měření 1/min.
- OCM: cache podle osobního vlastníka nebo revize společného klíče a oblasti na hodinu; expirované řádky se uklízejí při novém načtení.
- Počasí a výška: paměťová cache prohlížeče 10 minut, deduplikace souběžných požadavků, žádné automatické obcházení 429.
- Diagnostika serverových dat: paměťová cache 5 minut.

Expirace Renault výzev se uklízí při načtení stavu; samostatný plánovaný denní úklid limiteru není nasazen. Přístupové časy a stav poskytovatelů nejsou garantované.

## Zálohy a obnova

Uživatelský export obsahuje vstupní profily a cesty, ne kompletní databázi, šifrovací klíč či propojení. Import je dostupný v Uložených cestách; zachovává vlastní vstupy a přiřazuje je novému přihlášenému účtu, nikoli původnímu owner ID. Kompletní obnova vyžaduje provozní zálohu D1, původní šifrovací klíč a mapování identit. SQL migrace nejsou záloha dat.

Před změnou produkčního schématu pořiďte podporovanou zálohu/export databáze u hostingu, poznamenejte commit a stav migrací a obnovu ověřte v izolovaném prostředí. Zálohy neukládejte do tohoto repozitáře. Konkrétní retenční plán a automatické zálohy jsou odpovědností provozovatele; nejsou součástí aktuální aplikace.

## Diagnostika

| Příznak | Co ověřit |
|---|---|
| 401 / chybí vlastní data | Přihlášení Sites a správná identita; nikoli ruční podvržení hlaviček |
| 403 při uložení | Veřejná URL, Origin, protokol a host za proxy |
| DB binding unavailable / chybějící tabulka | Hosting manifest a binding DB, provedení migrací 0000–0003 |
| Nelze propojit Renault / uložit OCM | Přítomnost správného klíče a správná databáze; nepřepisovat klíč bez migrace |
| OCM odmítl klíč | Vlastní klíč, formát a oprávnění u poskytovatele; UI jej nevaliduje pouhým uložením |
| Chybí stanice mimo ČR | OCM připojení nebo vlastní body; MPO je jen český snímek |
| Počasí 429 | Počkat na obnovení kvóty nebo zvolit vhodný tarif; náhradní 15 °C není předpověď |
| Prázdná mapa | Dostupnost dlaždic/WebGL; zkusit podklad OpenStreetMap |
| Nedosažitelný plán | Kompatibilita, rezerva, počáteční nabití, filtr provozovatelů a pokrytí dat |

`/api/data-status` zkouší pouze serverový přístup Open-Meteo. Výsledek nemusí odpovídat přístupu uživatelova prohlížeče. Logy nesmí obsahovat hesla, tokeny, raw Renault odpovědi nebo celou uživatelskou trasu. Implementované upstream chyby zpravidla uvádějí host/cestu a HTTP status bez query; Renault má vlastní sanitizaci. Globální redakce všech provozních logů není samostatně implementovaná.

## Před otevřením veřejnosti

Zajistit ověřenou autentizaci pro vybraný hosting, distribuované limity, monitoring, licence a odpovídající kapacitu upstreamů, zásady soukromí, zálohy a postup revokace klíčů. Ověřit silniční přístup ke stanicím a kalibrovat model. Použití veřejné GitHub kopie samo o sobě nemění publikum stávajícího Sites webu.


## Standalone konfigurace a ochrany

APP_URL je povinná veřejná HTTPS adresa bez cesty; HTTP se dovoluje pouze na loopback pro místní test. DATA_DIR určuje trvalý adresář, defaultně ./data-server, v Compose /data. Klíč i pozvánka se vygenerují z 32 náhodných bajtů a uloží s právy 0600; adresář má 0700 a databáze 0600. Při zadání RENAULT_TOKEN_KEY / REGISTRATION_CODE odlišného od uloženého souboru se start zastaví. Compose tyto proměnné nevyžaduje a používá automaticky generované hodnoty. Nevystavovat datový svazek webovým serverem.

Hesla používají asynchronní scrypt s náhodnou 16bajtovou solí, N=65536, r=8, p=2, 64bajtovým výstupem a nejvýše dvěma souběžnými hashováními. Ověření používá timingSafeEqual a dummy hash pro neexistující účet. Relace mají 256bitový náhodný token; v SQLite je jen jeho SHA-256 a expirace sedm dní. HTTPS cookie používá prefix __Host-, Secure, HttpOnly, SameSite=Lax a Path=/. Lokální HTTP test používá odlišné jméno cookie. Duplicitní session cookie se odmítá.

Přihlášení/registrace mají trvalý DB limit 10 pokusů na normalizovaný e-mail za 15 minut a globálně 60 za minutu, změna hesla 5/15 minut na účet. Jde o omezení jednoho serveru; globální limit může při zahlcení dočasně zablokovat i legitimní přihlášení. IP z libovolné forwarded hlavičky se k obcházení limitu nepoužívá. Původní sdílený pozvánkový kód se musí chránit a není jednorázový. Webová administrace nyní podporuje samostatné jednorázové pozvánky s expirací a zrušením. Jejich SHA-256 se ukládá do SQLite, spotřeba proběhne atomicky s vytvořením účtu. E-mailové ověřování a 2FA lokálních účtů nejsou implementované.

Změna hesla i CLI reset mažou všechny relace účtu. Logout zneplatní konkrétní token. Expirace relací a autentizačních limitů se uklízí při autentizačních operacích. Přidělení/odebrání role správce vyžaduje oprávněný terminál kontejneru/hostitele (grant-admin/revoke-admin). Web /admin a /api/admin ověřují vlastní relaci i roli při každém požadavku, včetně přesného Origin u mutací. Role se automaticky nepřiděluje prvně registrovanému účtu a klientské hlavičky ji nemohou podvrhnout. Konzistentní zálohu SQLite vytváří node server/admin.mjs backup pomocí SQLite backup API; klíče zálohovat odděleně. Záloha obsahuje i hashe lokálních hesel a relací, a je proto soukromá.

Pro větší veřejný provoz je i nadále vhodné přidat síťové limity u proxy, monitoring a správu účtů. Implementované ochrany nenahrazují řízení aktualizací systému a přístupu k NAS. Dokumentace Node API: https://nodejs.org/docs/latest-v24.x/api/crypto.html a https://nodejs.org/docs/latest-v24.x/api/sqlite.html .


Pozvánku lze samostatně atomicky vyměnit příkazem `node server/admin.mjs rotate-invitation`. Server ji při každé registraci čte ze souboru, takže revokace platí i bez restartu. Výměna nezasahuje do šifrovacího klíče, databáze nebo existujících relací. Okrajové whitespace se normalizuje na klientu i serveru, případné změny velikosti písmen nebo vnitřních znaků se nepřijímají. Pevná env hodnota REGISTRATION_CODE výměnu blokuje, dokud není tato konfigurace odstraněna.

Geokódování ukládá veřejné výsledky dotazů pod jejich SHA-256 na 24 hodin, nejvýše 500 položek. Hash dotazu není zárukou anonymizace adres; přístup k DB a zálohám zůstává omezený. Cache neobsahuje identitu uživatele a uživatelské API neumožňuje její hromadné čtení. Limity a cooldowny jsou sdílené přes D1/SQLite.

Ruční aktualizace MPO nestahuje uživatelem zadanou URL: pouze pevnou oficiální stránku a HTTPS přílohu pod /assets/ na mpo.gov.cz nebo www.mpo.gov.cz. Přesměrování, uživatelská jména, porty a query se odmítají. Import má velikostní limity pro síť i rozbalená XML, odmítá DTD/entity, ověřuje známé sloupce a úplnost. Data z XLSX se nevykonávají jako program ani vzorce. Při neúspěchu se katalog nenahradí. Aktualizovaný katalog je v privátní SQLite, nikoli ve veřejném adresáři aplikace.

Společný OCM klíč smí měnit pouze správce přes přesný Origin a vlastní relaci. Ukládá se AES-GCM v server_settings s odděleným účelem charging-shared a vlastníkem server:ocm. /api/admin vrací pouze stav a čas změny, běžné /api/charging-source pouze příznaky společného/osobního propojení. Klíč se nevrací ani správci, není v URL, cache, uživatelském exportu či logu. Při odstranění zůstávají osobní propojení zachovaná. Společná cache může obsahovat výřez oblasti trasy; patří mezi privátní provozní údaje serveru a záloh.
