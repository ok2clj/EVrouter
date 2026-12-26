# Synology DSM — instalace EVrouteru

Samostatný server je implementovaný. Používá produkční Node.js/Vinext, vlastní uživatelské účty a SQLite. Nevyžaduje Sites ani Cloudflare účet. Obsahuje Dockerfile a Compose. Prvním spuštěním se automaticky provedou migrace a vytvoří tajný šifrovací klíč i pozvánkový kód v trvalém svazku.

Konkrétní cílová adresa tohoto návodu: **https://evrouter.stejskal.tech**. Pro jinou adresu upravte APP_URL, DNS, certifikát a reverzní proxy společně. Model NAS nebyl poskytnutý; potřebuje podporovaný Container Manager a architekturu kompatibilní s obrazem Node 24 (typicky x86-64 nebo ARM64). Velmi staré ARMv7 modely nemusí být podporované. Build potřebuje internet a dostatek RAM/disku pro npm; doporučená volná RAM pro sestavení je alespoň 2 GB. Samotný kontejner má v Compose limit 1 GB.

## 1. Soubory a adresáře

Stáhněte [ZIP zdrojů](https://github.com/ok2clj/EVrouter/archive/refs/heads/main.zip) a rozbalte jej. **Obsah vnitřní složky EVrouter-main** nahrajte celý do `/volume1/docker/evrouter/`. Nevytvářejte nechtěně další vnoření `/evrouter/EVrouter-main/`.

Výsledek má vypadat takto:

```text
/volume1/docker/evrouter/
  compose.yaml
  Dockerfile
  .dockerignore
  .env.server.example
  .env                 # vytvoříte v následujícím kroku
  package.json
  package-lock.json
  vite.config.ts
  next.config.ts
  tsconfig.json
  postcss.config.mjs
  app/
  components/
  hooks/
  lib/
  db/
  drizzle/
  public/
  scripts/
  server/
  vendor/
  docs/
  test/
  ...                  # ponechte i ostatní konfigurační soubory z archivu
```

Nejjednodušší je nahrát kompletní rozbalený zdroj. Zachovejte i skryté konfigurační soubory, hlavně .dockerignore. Složka .openai je jen pro Sites a standalone/Docker ji nevyžaduje. Nenahrávejte vlastní node_modules, dist, .sites-runtime, .wrangler, .dev.vars ani databáze z vývojového počítače. Potřebné závislosti a build vzniknou uvnitř Docker buildu pro procesor NAS. EVrouter má vlastní adresář a projekt; neslučujte jej s KyberGuardem.

## 2. Konfigurace `.env`

Zkopírujte `.env.server.example` jako `.env` ve stejné složce jako `compose.yaml`. Obsah:

```dotenv
APP_URL=https://evrouter.stejskal.tech
HTTP_PORT=3001
```

Nepřidávejte cestu ani přihlašovací údaje do APP_URL. Port 3001 musí být volný. Klíče ani počáteční heslo není třeba vymýšlet nebo psát do Compose: generují se bezpečně v datovém svazku. `.env` nepatří do GitHubu.

## 3. Container Manager

1. Otevřete **Container Manager → Projekt → Vytvořit**.
2. Název projektu: `evrouter`.
3. Cesta: `/volume1/docker/evrouter` (u jiného svazku cestu upravte).
4. Zvolte použití existujícího `compose.yaml` a projekt sestavte/spusťte.
5. Počkejte na instalaci npm a build. První sestavení může být podstatně pomalejší než aktualizace. V protokolu má být `EVrouter standalone ready` a stav kontejneru má přejít na healthy.

Alternativa přes SSH v dané složce:

```sh
docker compose up -d --build
docker compose ps
```

Kontejner běží jako neprivilegovaný uživatel, kořen souborového systému je pouze pro čtení. SQLite, klíče a relace jsou ve svazku `data` připojeném do `/data`. Compose projekt `evrouter` ho obvykle pojmenuje `evrouter_data`. Nevytvářejte pro něj dodatečné ruční bind mounty, pokud k tomu nemáte konkrétní důvod. V případě vlastního mountu musí mít UID/GID uživatele node (1000:1000) právo zapisovat a nastavovat oprávnění.

## 4. DNS, HTTPS a proxy

DNS záznam `evrouter.stejskal.tech` musí směřovat na správný veřejný vstup k NAS. Pokud už používáte jinou reverzní proxy/tunel pro KyberGuard, můžete přidat samostatný hostname stejným způsobem; nevystavujte vedle něj přímo vývojový server.

V DSM: **Ovládací panel → Přihlašovací portál → Upřesnit → Reverzní proxy → Vytvořit**:

| Nastavení | Hodnota |
|---|---|
| Název | EVrouter |
| Zdroj — protokol | HTTPS |
| Zdroj — hostitel | evrouter.stejskal.tech |
| Zdroj — port | 443 |
| Cíl — protokol | HTTP |
| Cíl — hostitel | 127.0.0.1 |
| Cíl — port | 3001 |

Přiřaďte HTTPS certifikát pro `evrouter.stejskal.tech`. Proxy musí předávat skutečný veřejný host a `X-Forwarded-Proto: https`; pokud mění Host na interní, nastavte také `X-Forwarded-Host: evrouter.stejskal.tech`. Server důvěřuje pro forwarded host pouze hostiteli z APP_URL. Podvržené Sites identity hlavičky samostatný režim ignoruje.

Port kontejneru je v Compose vázaný jen na loopback NAS. Vzdálený prohlížeč proto nemá přistupovat na `NAS-IP:3001`, ale na veřejnou HTTPS adresu. Není třeba otevírat port 3001 do internetu. Pokud DNS/proxy zatím nejsou hotové, nejprve je nastavte; jinak budou přihlášení/Origin kontroly správně odmítané.

## 5. První účet a další uživatelé

První účet vytvořte pomocí pozvánky získané v terminálu Container Manageru. Aplikace nevytváří výchozí účet admin ani automaticky nepovyšuje prvního registrovaného uživatele. Roli správce svému existujícímu účtu přidělíte příkazem grant-admin níže. Přihlášení DSM a EVrouteru jsou oddělená.

Pro vlastní účet není žádné výchozí heslo. V terminálu kontejneru Container Manageru spusťte:

```sh
cd /app
node server/admin.mjs invitation
```

Nebo přes SSH ze složky projektu:

```sh
docker compose exec web node server/admin.mjs invitation
```

Zobrazí se privátní pozvánkový kód. Neposílejte jej do chatu, issue nebo GitHubu. Otevřete https://evrouter.stejskal.tech/login, klikněte **Mám pozvánku, vytvořit účet** a zadejte e-mail, jméno, vlastní heslo alespoň 12 znaků a kód. Přihlášení je vlastní pro tento server, nikoli účet ChatGPT nebo účet DSM.

Původní kód z příkazu invitation je sdílený a platí do jeho řízené změny; kdo jej zná, může vytvořit účet. Dalším uživatelům nyní vytvářejte raději jednorázové pozvánky ve webové administraci. Samoobslužná obnova e-mailem ani e-mailové ověřování nejsou implementované.

Pokud jste pozvánku sdíleli nebo potřebujete její výměnu, v aktualizované verzi spusťte:

```sh
cd /app
node server/admin.mjs rotate-invitation
```

Příkaz vypíše novou pozvánku. Stará přestane platit okamžitě i pro již běžící server, není třeba ho restartovat. Existující účty, hesla, data ani šifrovací klíč se nemění. Pokud jste si mimo výchozí Compose nastavili REGISTRATION_CODE jako env proměnnou, nejprve je nutné tuto pevnou konfiguraci odstranit a kontejner znovu vytvořit; CLI výměnu při aktivní env hodnotě záměrně odmítne.

Kód kopírujte pouze do pole **Pozvánkový kód** ve formuláři **Vytvořit účet**, nikoli do hesla ani formuláře běžného přihlášení. Rozlišují se malá a velká písmena. Okrajové mezery a nové řádky se automaticky odstraní. Tlačítko **Zobrazit kód** dovolí místně zkontrolovat vložený text; pozvánku neposílejte do chatu. Chybný kód a kód jiného kontejneru se nadále odmítají.

Heslo si uživatel může změnit přes **Heslo** v hlavičce. Správce ho může obnovit v interaktivním terminálu:

```sh
docker compose exec web node server/admin.mjs reset-password uzivatel@example.cz
```

Heslo se zadává skrytě dvakrát, nejde do argumentů příkazu ani shellové historie. Reset i uživatelská změna odvolají všechny relace účtu. Seznam účtů: `docker compose exec web node server/admin.mjs users`.

## 6. Přenos dat ze Sites

V původní aplikaci otevřete **Uložené cesty → Exportovat moje data**. Na novém serveru se přihlaste a v téže části zvolte **Importovat export**. Importuje se nejvýše 200 validních profilů/cest pod aktuální účet, nikoli pod původní owner ID. Shodné normalizované vstupy se přeskočí; nadlimitní počet se oznámí. Import nemaže již uložená data. JSON nejvýše 1 MB.

Renault propojení a OCM klíč nejsou v exportu. Nastavte je znovu přímo v nové aplikaci. Není třeba kopírovat produkční tajný klíč ze Sites. Nová SQLite a nový šifrovací klíč jsou samostatné.

## 7. Aktualizace a zálohy

Před aktualizací proveďte konzistentní SQLite zálohu:

```sh
docker compose exec web node server/admin.mjs backup
```

Příkaz vypíše cestu uvnitř `/data/backups/`. Konkrétní soubor si z kontejneru zkopírujte mimo NAS například přes `docker compose cp web:/data/backups/VYPSANY_SOUBOR.db ./`. Samostatně bezpečně zálohujte `/data/encryption.key` a `/data/registration.code`. Bez původního šifrovacího klíče není možné obnovit Renault/OCM propojení. Záloha databáze sama tyto soubory neobsahuje.

Pro jednoduchou úplnou zálohu svazku projekt nejprve zastavte a zálohujte celý datový svazek včetně SQLite/WAL a klíčů podporovanými prostředky NAS. Živý soubor evrouter.db nekopírujte samostatně bez SQLite backup API. Obnovu provádějte při zastavené aplikaci do prázdného datového svazku se správným vlastníkem, pak spusťte stejnou nebo kompatibilní verzi a ověřte přihlášení i propojení.

Aktualizujte zdrojové soubory, zachovejte vlastní `.env` a datový svazek a spusťte `docker compose up -d --build`. SQL migrace se evidují s kontrolními součty a aplikují automaticky pouze jednou. Již aplikované SQL soubory neupravujte. Neprovádějte `docker compose down -v`, pokud chcete zachovat data; `-v` maže svazky. Starší aplikace nemusí být kompatibilní s novým schématem.

## Ověření a omezení

Lokálně byl spuštěný skutečný produkční Node server, ověřeny účty a izolace přes HTTP, import, persistence po restartu, HTTPS proxy i plánování v prohlížeči. Docker/Compose kontroluje workflow `.github/workflows/ci.yml`, pokud jej GitHub povoluje; skutečný stav běhu je na kartě Actions. Fyzický Synology NAS v tomto prostředí není připojený. Úspěšný obecný Docker test nezaručuje dostupnost Container Manageru nebo dostatek prostředků u konkrétního NAS.

Oficiální odkazy: [Container Manager — Project](https://kb.synology.com/en-global/DSM/help/ContainerManager/docker_project?version=7), [DSM — Reverse Proxy](https://kb.synology.com/en-in/DSM/help/DSM/AdminCenter/system_login_portal_advanced).


### Chyba „vite.config.ts:5:27 — Module not found“

První serverová revize omylem staticky načítala `.openai/hosting.json` i při standalone buildu. Pokud při ručním kopírování nebyla nahrána skrytá složka `.openai`, build selhal před spuštěním serverové větve. Opravená konfigurace čte tento soubor pouze v Sites režimu; Docker ho záměrně vylučuje. Použijte aktuální `vite.config.ts` z GitHubu, případně celý aktuální ZIP, a projekt znovu sestavte. Vlastní `.env` a datový svazek zachovejte. Pro spolehlivý přenos skrytých souborů lze nahrát ZIP přímo na NAS a rozbalit ho tam.


### Vyhledávání před přihlášením

Vyhledávání míst vyžaduje přihlášení. Pole Odkud/Kam před přihlášením zůstávají neaktivní s jasnou výzvou. První verze chybně zpracovávala prázdnou odpověď 401 přes response.json(), což zobrazovalo „Unexpected end of JSON input“. Oprava vrací srozumitelnou autentizační chybu a zpracovává i prázdné/HTML chybové odpovědi. Po aktualizaci zdrojů je potřeba kontejner znovu sestavit, pouhý restart starého image nestačí.


### Vyhledávání míst: timeout Photon

Aktuální verze má nezávislý záložní zdroj Nominatim a výslovné potvrzení tlačítkem Hledat/Enter. Photon nemusí být dostupný i při jinak funkčním internetu. Po aktualizaci a novém sestavení se automaticky provede SQL migrace 0003_outgoing_boom_boom.sql pro geocoding_cache a geocoding_limits. Zachovejte vlastní .env a datový svazek. Starou kartu prohlížeče obnovte, aby se načetl nový způsob hledání. Pokud neodpovídají oba zdroje, ověřte DNS, odchozí HTTPS a protokol kontejneru; chyby obsahují jen poskytovatele a stav/timeout, nikoli celou hledanou adresu.


### Vynechat mýtné

Pro volbu Vynechat mýtné přidejte do vlastního .env řádek `ORS_API_KEY=` s klíčem získaným u https://openrouteservice.org/ . Skutečný klíč neposílejte do chatu ani GitHubu. Compose jej předá pouze backendu. Potom službu znovu vytvořte (`docker compose up -d --build --force-recreate web`). Veřejný OSRM tento filtr nepodporuje; bez ORS klíče nebo vlastního OSRM profilu s podporou toll aplikace jasně oznámí, že požadavek nemůže splnit. Běžné plánování bez tohoto filtru klíč nepotřebuje. ORS má vlastní podmínky, kvóty a omezení počtu bodů/délky; případné odmítnutí se zobrazí jako chyba, nikoli tiché vypnutí filtru. Alternativní vlastní router lze nastavit přes OSRM_ROUTE_URL končící /route/v1/driving/.

### Chyba openrouteservice HTTP 410

Původní API na api.openrouteservice.org bylo 24. listopadu 2026 vypnuto. EVrouter používá nový endpoint `https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson`. Stávající ORS_API_KEY podle provozovatele platí i na nové adrese; proměnnou v .env není potřeba přejmenovávat. Viz [oznámení migrace](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912/) a [vypnutí staré adresy](https://ask.openrouteservice.org/t/url-api-openrouteservice-org-removed/8189).

Pokud aplikace stále vypisuje starou adresu, nahrajte aktuální soubory a z adresáře projektu spusťte:

```sh
sudo docker compose --env-file .env up -d --build --force-recreate web
```

Samotné sestavení nenahradí běžící kontejner. Příkaz zachová databázi v existujícím svazku data.

## Webová administrace: pozvánky a MPO

Po aktualizaci souborů kontejner znovu vytvořte příkazem `sudo docker compose --env-file .env up -d --build --force-recreate web`. Databáze se rozšíří automaticky, účty a uložené cesty zůstanou zachované.

V terminálu **běžícího kontejneru** jednou spusťte (nahraďte e-mail svým již registrovaným účtem EVrouteru):

```sh
node server/admin.mjs grant-admin vas-email@example.cz
```

Z terminálu NAS lze použít `sudo docker compose exec web node server/admin.mjs grant-admin vas-email@example.cz`. Poté obnovte stránku plánovače. V horní liště se objeví **Správa**, případně otevřete `https://evrouter.stejskal.tech/admin`. Přihlaste se stejným účtem EVrouteru; nové heslo se nevytváří. Běžný účet administraci ani její API používat nemůže. Roli lze odebrat příkazem `node server/admin.mjs revoke-admin EMAIL`; změna platí i pro již přihlášené relace. Přidělování rolí zůstává výhradně v terminálu.

- **Vytvořit jednorázovou pozvánku:** platnost 1, 7 nebo 30 dní. Kód/odkaz se zobrazí pouze po vytvoření, databáze uchovává jen jeho SHA-256. Pozvánku lze před použitím zrušit. Odkaz předvyplní registrační formulář, příjemce si sám zvolí heslo. Odkaz nikomu automaticky neodesílá. Původní sdílený kód z terminálu zůstává platný do výměny přes rotate-invitation.
- **Aktualizovat MPO nabíječky:** server najde nejnovější podporovaný XLSX na oficiální stránce MPO, ověří datum, sloupce, souřadnice, konektory a počet použitelných záznamů. Změnu uloží do SQLite v trvalém svazku. Není potřeba znovu sestavovat obraz ani restartovat aplikaci. V plánovači obnovte stránku a přepočítejte dřívější trasu.

Aktualizace je ruční, nejvýše jednou za minutu, se společným zámkem proti souběhu. Při výpadku MPO, změně formátu, nečekaném poklesu počtu stanic nebo starším vydání zůstanou původní data. Administrace ukazuje datum evidence, počet záznamů, poslední úspěšnou kontrolu a případnou chybu. Stav „beze změny“ znamená, že MPO poskytuje stejný soubor. Nejde o živé údaje ani kontrolu obsazenosti. Záloha SQLite zahrnuje správce, pozvánky i stažený katalog.

## Jeden Open Charge Map klíč pro celý server

Po aktualizaci aplikace otevřete jako správce **Správa → Společný Open Charge Map**, vložte klíč aplikace a stiskněte **Uložit společný klíč**. Do .env ani Compose jej zapisovat nemusíte. Běžným uživatelům se zobrazí stav, že evropská data zajišťuje správce. Změna platí při příštím výpočtu trasy bez restartu.

Klíč je šifrovaný ve SQLite pomocí stávajícího encryption.key, který již používají ostatní propojení. Odpovědi API nevracejí klíč ani jeho maskovanou část. Při jeho změně či odstranění se vymaže společná OCM cache; osobní klíče a jejich data zůstanou. Společný klíč má přednost, bez něj se použije případný osobní klíč účtu. Odstranění neobnovuje starý společný klíč, je nutné jej znovu zadat.

Hodinová cache a limit 12 nových upstream požadavků za minutu platí společně pro všechny účty. Limit není zárukou kvóty poskytovatele: případné odmítnutí OCM se zobrazí s varováním, MPO zůstane dostupné. Zálohujte SQLite i encryption.key; sdílený klíč není součástí uživatelského exportu.

## Aktualizace pro motorky a Android

Po nahrání nových souborů znovu sestavte obraz a nahraďte kontejner. Migrace 0004 pro limit routeru se provede při startu; datový svazek a .env zachovejte. Pro motorky/skútry potřebuje NAS přístup na výchozí valhalla1.openstreetmap.de nebo vlastní VALHALLA_ROUTE_URL. Android APK se nestaví v NAS kontejneru, sestavuje ho samostatná GitHub Actions kontrola. Instalace a připojení na stejnou HTTPS adresu je v [ANDROID.md](ANDROID.md).
