# EVrouter pro Android

Android projekt je v `android/`. Je to lehký klient existujícího samostatného EVrouter serveru: účty, profily, plánování a klíče zůstávají na serveru. Po změně webu se funkce projeví po obnovení aplikace, není třeba pokaždé měnit APK.

## Instalace a připojení

1. Otevřete v repozitáři [Actions → Android APK](https://github.com/ok2clj/EVrouter/actions/workflows/android.yml), vyberte úspěšný běh a stáhněte artefakt **EVrouter-Android-debug**. GitHub může pro stažení vyžadovat přihlášení.
2. Rozbalte ZIP a přeneste `app-debug.apk` do telefonu. Jde o **testovací APK**, nikoli o publikovanou verzi v Google Play. Při instalaci povolte příslušnému správci souborů instalaci z tohoto zdroje, pokud vás Android vyzve.
3. Při prvním spuštění potvrďte adresu svého samostatného serveru, například `https://evrouter.stejskal.tech`. Musí jít o HTTPS origin bez cesty, hesla, parametrů a fragmentu. Nejde o připojení přímo ke GitHubu ani o samostatný offline router.
4. Přihlaste se běžným účtem EVrouteru. Správa, společný OCM klíč i profily jsou stejné jako na webu.

Od verze **0.2.1** aplikace běží na celou obrazovku bez horní ovládací lišty a ukazatele načítání. Zpět se vrátíte systémovým gestem nebo systémovým tlačítkem telefonu; pokud už není předchozí stránka, aplikace se zavře. Stavový a navigační pruh se skryjí a lze je dočasně zobrazit tahem od okraje obrazovky. Po návratu z jiné aplikace nebo zavření dialogu se celoobrazovkové zobrazení obnoví. Při psaní zůstává prostor pro klávesnici a u výřezu displeje se chrání ovládací prvky.

Adresu serveru potvrdíte při prvním spuštění. Při chybě připojení ji lze změnit na chybové obrazovce. Obnovení webu lze provést zavřením a novým spuštěním aplikace. Pro export otevřete adresu serveru v běžném prohlížeči telefonu; jeho přihlášení je samostatné. Změna serveru neodstraňuje účty ani data z původního serveru.

Testovací sestavení z různých běhů mohou mít odlišný debug podpis. Pokud Android při aktualizaci hlásí nekompatibilní podpis, nejprve ověřte, že své profily/cesty máte uložené na serveru; odinstalace testovacího klienta smaže jeho místní přihlášení a adresu, nikoli data na NAS. Pro stabilní veřejnou distribuci je potřeba vlastní trvale uchovávaný soukromý podpisový klíč a podepsané release sestavení. Soukromé klíče nepatří do repozitáře.

## Starší telefony

- Minimální systém je **Android 7.0 (API 24)**; aplikace nevyžaduje 64bitový procesor, protože neobsahuje nativní knihovny omezené na konkrétní ABI.
- Webová část potřebuje **Chrome / Android System WebView 119 nebo novější**. Samotné číslo Androidu nestačí. Starší WebView dostane obrazovku s pokyny k aktualizaci, nikoli nefunkční web. Po aktualizaci WebView aplikaci znovu spusťte.
- Android klient používá lehkou rastrovou mapu OpenStreetMap místo stahování WebGL knihoven. Vektorové styly lze používat v běžném moderním prohlížeči.
- Potřebuje internet a dostupný HTTPS server s platným certifikátem. Není zavedeno offline plánování, offline mapy ani navigace s hlasovými pokyny na pozadí.
- Poloha se zpřístupní až při použití **Moje poloha**, po povolení systémem. Funguje i přibližná poloha; přesnost závisí na zařízení. Geolokaci může získat pouze právě nakonfigurovaný HTTPS origin.
- Export JSON je podporovaný přes běžný prohlížeč telefonu; nabídne se také při pokusu o stažení v aplikaci. Přenos dat přes sdílení a stahování blob souborů přímo do Android Download Manageru není implementovaný.

CI ověřuje nativní start, konfiguraci serveru, odmítnutí HTTP, absenci horní lišty a celoobrazovkové zobrazení na emulátorech API 24 a 35. To není potvrzení výkonu map, GPS nebo celého plánování na každém fyzickém telefonu. Konkrétní model telefonu a verzi jeho WebView je potřeba ověřit při instalaci.

## Sestavení ze zdrojů

Vyžaduje JDK 17, Android SDK Platform 36, Build Tools alespoň 35 a Gradle 8.13. Projekt otevřete přímo jako adresář `android/` v Android Studiu, nebo použijte Gradle 8.13:

```sh
gradle -p android :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

APK vznikne v `android/app/build/outputs/apk/debug/app-debug.apk`. `gradle :app:assembleRelease` bez nastavení vlastního podpisu vytváří nepodepsané release sestavení; takový soubor nelze vydávat jako instalační aktualizaci. Android SDK není součástí NAS kontejneru a Android projekt se do Docker obrazu nekopíruje.

Automatizace je v `.github/workflows/android.yml`: sestaví APK, ověří Java testy adres, Android lint a spustí přístrojové testy. Artefakt APK se uchovává 30 dní. Změny samotného webu nepouštějí nové Android sestavení; klient načítá aktuální web ze serveru.

## Ochrana přihlášení

Klient nemá JavaScript bridge a nepřebírá do nativní vrstvy hesla ani OCM/Renault klíče. Přihlášení drží WebView v soukromém prostoru aplikace; systémová záloha aplikace je vypnutá. Není povolené HTTP, smíšený obsah ani obcházení chyby HTTPS certifikátu. Odkazy mimo vlastní origin se otevírají v prohlížeči po uživatelském kliknutí. Aplikace sama nezískává polohu na pozadí.
