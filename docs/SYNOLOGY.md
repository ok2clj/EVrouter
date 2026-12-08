# Synology DSM / Container Manager

## Aktuální stav — důležité

**Tato revize není připravený instalační balíček pro Container Manager.** Obsahuje funkční zdrojový kód pro Sites / Cloudflare Workers a D1. Neobsahuje `Dockerfile` ani `compose.yaml`, samostatnou autentizaci nebo produkční serverový adaptér pro Synology. Dokument popisuje cílový postup a zbývající implementaci, nikoli již ověřené nasazení.

Pouhé nahrání `app/`, `public/`, `dist/` nebo celého repozitáře do Web Station či Container Manageru nerozběhne plnohodnotnou aplikaci. `npm run dev` a `npm start` jsou lokální vývojový/simulační provoz, nikoli bezpečná náhrada produkčního runtime. Hlavičky identity Sites nesmí být na NAS považovány za přihlášení od veřejného klienta.

## Kam budou patřit soubory

Po dokončení standalone verze se nahraje **celý její vydaný balíček**, nikoli ručně vybrané části aplikace, například do sdílené složky:

```text
/volume1/docker/evrouter/
  compose.yaml        # zatím neimplementováno
  Dockerfile          # zatím neimplementováno, pokud se bude sestavovat na NAS
  .env                # vlastní nastavení a tajné hodnoty, nikdy Git
  app/                # zdroj aplikace při lokálním sestavování
  lib/
  db/
  public/
  scripts/
  package.json
  package-lock.json
  ...                 # ostatní potřebné build konfigurace daného vydání
```

Jde o **budoucí rozložení**. Názvy `/volume1` a `docker` musí odpovídat skutečnému svazku a sdílení na vašem NAS. Při distribuci hotového kontejnerového image by zdrojové adresáře ani Dockerfile nemusely být na NAS potřebné; rozhodne se při implementaci vydání. Databáze má mít trvalý svazek mimo zapisovatelnou vrstvu kontejneru. Záloha databáze a tajného klíče musí být oddělená od veřejného repozitáře.

## Co je nutné dopracovat

1. Produkční serverový runtime kompatibilní se Synology architekturou CPU a zvoleným frameworkem; nepoužívat vývojový Wrangler jako veřejný server.
2. Adaptér databáze z D1 na lokální SQLite nebo jinou serverovou DB. D1 se používá přímo nejen v `db/index.ts`, ale i v Renault/OCM API a station provideru; nestačí změnit jeden import.
3. Vlastní ověřené uživatelské relace, registrace/správa účtů a bezpečnostní nastavení cookies. Zachovat izolaci vlastníků a Origin kontroly.
4. Runtime konfiguraci tajného klíče, migrace při instalaci a konzistentní backup/restore.
5. Dockerfile, Compose, trvalé svazky, healthcheck, běh pod neprivilegovaným uživatelem a ověřené sestavení pro cílovou architekturu NAS.
6. Import stávajících profilů/cest s mapováním identit. Čisté přihlášení do jiného systému nezachová původní owner ID samo. Renault a OCM je možné propojit znovu; export z UI neobsahuje jejich tokeny.
7. Integrační test přihlášení, dat, plánování a restartu kontejneru přes veřejnou HTTPS adresu.

Tyto změny nejsou součástí pouhého uložení zdrojů na GitHub.

## Cílový postup v DSM po vydání balíčku

1. Ověřit model NAS, architekturu CPU, verzi DSM, dostupnost Container Manageru, paměť a volné porty. Současný repozitář podporu konkrétního NAS negarantuje.
2. Ve File Station vytvořit `/volume1/docker/evrouter` a nahrát kompletní vydaný balíček.
3. Vlastní nastavení uložit do `.env` podle budoucího Compose; uživatele a práva adresáře nastavit tak, aby datový svazek zapisoval pouze účet kontejneru/provozovatel.
4. V **Container Manager → Projekt → Vytvořit** zvolit název `evrouter`, cestu `/volume1/docker/evrouter` a existující `compose.yaml`; sestavit/spustit projekt.
5. Budoucí port například `127.0.0.1:3001` přesměrovat v DSM přes HTTPS reverzní proxy na samostatnou doménu. Tento port je pouze návrh, v současném zdroji není nakonfigurovaný.
6. Nastavit DNS a certifikát pro tuto doménu. V **Ovládací panel → Přihlašovací portál → Upřesnit → Reverzní proxy** použít zdroj HTTPS/443 a cíl HTTP/127.0.0.1/3001. Zachovat správný veřejný host/protokol pro Origin a cookies.
7. Ověřit přihlášení, izolaci dat, uložení profilu, plán, OCM, Renault a zachování dat po restartu. Nevystavovat samostatně databázi ani vývojový port.

Existující KyberGuard může zůstat na svém portu; EVrouter má mít vlastní projekt, vlastní databázi a vlastní tajné klíče. Nevkládat soubory EVrouteru do projektu KyberGuard.

Oficiální odkazy: [Container Manager — Project](https://kb.synology.com/en-global/DSM/help/ContainerManager/docker_project?version=7), [DSM — Reverse Proxy](https://kb.synology.com/en-in/DSM/help/DSM/AdminCenter/system_login_portal_advanced).
