# EVrouter — přehled funkcí pro uživatele

EVrouter je český plánovač cest pro elektrická auta, motorky a skútry. Pomáhá odhadnout dojezd, spotřebu a potřebné nabíjení podle parametrů vozidla, zvolené trasy a počasí. Je určený především pro Česko a Evropu. Používat ho lze v internetovém prohlížeči a prostřednictvím lehké aplikace pro Android.

Tento přehled popisuje implementované funkce včetně Android klienta 0.2.1. Dostupnost externích dat závisí na připojení a nastavení konkrétního serveru. Výsledky spotřeby, dojezdu a času jsou orientační odhady.

## Účet a vlastní data

- Na vlastním serveru se uživatel přihlašuje e-mailem a heslem. Registrace je na pozvánku od správce.
- Každý účet má vlastní uložené profily vozidel a cesty.
- Přihlášený uživatel může změnit heslo a odhlásit se.
- Profily a uložené cesty jsou dostupné i z jiného zařízení po přihlášení ke stejnému serveru.
- Export a import JSON umožňují přenos vlastních uložených dat. Export neobsahuje klíče Open Charge Map ani přístupové tokeny Renault.
- Samostatná verze hostovaná na ChatGPT Sites používá přihlášení účtem ChatGPT; účty obou prostředí jsou oddělené.

## Profily vozidel

Lze vytvořit a pojmenovat více vozidel a při plánování mezi nimi přepínat. Profil zahrnuje:

| Nastavení | K čemu slouží |
|---|---|
| Typ vozidla | Auto, motorka nebo skútr / moped; ovlivňuje směrování a energetický model. |
| Využitelná kapacita baterie | Kapacita nové baterie použitelná pro jízdu. Podporované jsou i malé baterie od 0,5 kWh. |
| Degradace | Procentní snížení původní využitelné kapacity. |
| Referenční spotřeba a rychlost | Vlastní spotřeba při zadané rychlosti, 15 °C a bez topení či klimatizace. |
| Hmotnost a zatížení | Vozidlo s baterií a zvlášť posádka, jezdec a zavazadla. |
| AC a DC nabíjení | Maximální nabíjecí příkon / výkon vozidla, včetně nízkých AC příkonů od 0,1 kW a možnosti DC vypnout. |
| Konektory | Type 2, CCS, jejich kombinace nebo běžná zásuvka 230 V (Schuko / typ E). |
| Maximální rychlost motorky či skútru | Omezení použité při směrování a odhadu času malého vozidla. |
| Topení a klimatizace auta | PTC, tepelné čerpadlo s elektrickým dohřevem nebo vypnuté HVAC; požadovaná teplota a rozšířené parametry kabiny. |

Editor nabízí upravitelné předvolby staršího Silence S02 LS s baterií jmenovitě 2 nebo 5,6 kWh, nabíječkou 0,6 kW a rychlostí 45 km/h. Jde o výchozí podklady: konkrétní provedení, využitelnou kapacitu a skutečnou spotřebu je potřeba ověřit. Automatický katalog všech modelů vozidel není součástí programu.

## Zadání cesty

- Vyhledání výchozího místa, cíle a průjezdních bodů podle názvu nebo adresy; hledání se potvrzuje tlačítkem **Hledat** nebo klávesou Enter.
- Až šest průjezdních bodů mezi startem a cílem, zachování jejich pořadí a možnost obrátit pořadí celé trasy.
- Ruční určení bodu kliknutím nebo klepnutím do mapy.
- Zjištění aktuální polohy zařízení s údajem o přesnosti. Bod lze použít jako start, cíl nebo průjezdní místo.
- Volba času odjezdu nyní nebo během následujících sedmi dní.
- Nastavení počátečního nabití, minimální rezervy a cílového nabití při zastávkách.
- Výběr dobíjení pouze AC, pouze DC nebo obou způsobů; konektor musí stále odpovídat profilu vozidla.
- Volba vynechání mýtného a zpoplatněných úseků, pokud má server poskytovatele s touto podporou.
- Možnost přidat až pět vlastních ověřených nabíjecích míst se souřadnicemi, konektorem a výkonem.

**Nabití (SoC)** znamená procentní stav baterie. **Minimální rezerva** je nejnižší povolené nabití v cíli, u nabíječky a po návratu z odbočky na hlavní trasu. **Cílové nabití na zastávce** určuje, na kolik procent se má dobíjet; například příjezd s 20 % a cíl 80 % znamenají dobití o 60 procentních bodů. Stejný cíl platí pro všechny automaticky vybrané zastávky.

## Trasy a jejich porovnání

- Výpočet skutečné silniční trasy a podle dostupnosti až tří variant.
- Přepínání variant kartou s výsledky nebo kliknutím na vedlejší trasu v mapě.
- Samostatný výpočet energie, počasí, výšek a nabíjení pro každou variantu.
- Porovnání vzdálenosti, celkového času s nabíjením a odbočkami, energie, počtu zastávek a nabití v cíli.
- Označení variant přes pomocný bod jako **Alternativní koridor**.
- U motorek a skútrů použití odpovídajícího směrovacího profilu a maximální rychlosti; u pomalých vozidel vyloučení dálnic. Pokud poskytovatel požadovaná omezení nepotvrdí, aplikace takovou trasu nevydává za vhodnou.
- Upozornění, když se vstupní nastavení změnilo a výsledek je potřeba přepočítat.

Počet a podoba alternativ závisí na poskytovateli silničních dat. Nejrychlejší silniční varianta nemusí být nejrychlejší po započtení nabíjecích přestávek.

## Spotřeba a dojezd

Energetický model zohledňuje parametry vozidla a podle dostupných dat také:

- rychlosti v jednotlivých silničních úsecích a vyšší aerodynamické ztráty při rychlé jízdě;
- hmotnost vozidla, posádky a nákladu;
- stoupání, klesání a zjednodušenou rekuperaci;
- venkovní teplotu, vítr a srážky;
- sníženou kapacitu baterie podle zadané degradace;
- u aut energii topení, klimatizace, ventilátoru a odmrazování během jízdy.

Rychlosti jsou odhady směrovací služby, nikoli živá měření provozu. Pokud nejsou údaje po úsecích dostupné, výsledek označí použití průměrné rychlosti. Spotřeba a rekuperace nejsou kalibrované pro každý konkrétní model vozidla.

## Topení, klimatizace a zimní provoz

Pro auta je k dispozici samostatný časový model **HVAC**, tedy topení, větrání a klimatizace:

- odporové topení PTC nebo tepelné čerpadlo s elektrickým dohřevem;
- nastavení požadované teploty kabiny, tepelných ztrát a maximálního elektrického příkonu;
- odhad počátečního vyhřátí či vychlazení kabiny a následného udržování teploty;
- volba předehřáté nebo vychlazené kabiny ze sítě;
- odmrazování a odmlžování podle počasí, časté používání nebo vypnutí této přirážky;
- podrobný rozpis energie pro topení, chlazení, ventilátor a odmrazování ve výsledku.

Tato energie je už započtená v celkové spotřebě, rezervě a nabíjecím plánu. U motorek a skútrů se vytápění kabiny nepřičítá. Model nečte skutečné odmrazovací cykly auta a nezahrnuje ohřev baterie ani HVAC během nabíjecích přestávek.

## Počasí a výškový profil

- Výškový profil trasy a souhrn nastoupaných a sestoupaných metrů.
- Hodinová předpověď v pěti místech trasy podle odhadovaného času průjezdu.
- Zobrazení teploty, větru a srážek podél trasy.
- Samostatné zobrazení současného modelového počasí na startu.
- Výslovné upozornění při nedostupnosti výšek nebo předpovědi.

Při výpadku počasí se počítá s náhradními podmínkami 15 °C, bezvětřím a suchem; při výpadku výšek se neuplatní převýšení. Časy počasí nezahrnují nabíjecí přestávky. Terénní výšky nemusí přesně odpovídat vozovce na mostech a v tunelech.

## Nabíječky a plán nabíjení

- České stanice z veřejné evidence MPO bez osobního API klíče.
- Evropská data Open Charge Map při nastaveném společném nebo osobním klíči.
- Vlastní ověřené stanice a zásuvky.
- Kontrola kompatibility konektorů a omezení výkonem nabíječky vozidla.
- Odhad nabíjecích ztrát, času AC nabíjení a zjednodušeného poklesu DC výkonu při vyšším nabití.
- Hledání kombinace dosažitelných zastávek podle odhadovaného času jízdy, nabíjení a odboček při zadané rezervě a cílovém nabití.
- Přehled příjezdu a odjezdu v procentech, doplněné energie, použitého konektoru, výkonu a času na každé zastávce.
- Zobrazení zdroje, provozovatele a dostupných údajů o přístupu ke stanici.
- Vysvětlení, pokud s danou rezervou, filtry nebo nabíječkami nelze sestavit dosažitelný plán.

Běžná zásuvka 230 V se neposuzuje jako Type 2 ani CCS. Adaptér se automaticky nepředpokládá. Přístup k zásuvce, povolení k použití a vlastní nabíječku je potřeba ověřit.

## Nabíječky v mapě a preference provozovatelů

- Barevné značky stanic, seskupování blízkých bodů a podrobnosti po kliknutí.
- Zelené plánované zastávky, zlatí preferovaní provozovatelé a modré ostatní stanice.
- Zapnutí či vypnutí vrstvy a volba zobrazení kompatibilních míst.
- Vyhledávání a výběr provozovatelů.
- Režimy **Všichni provozovatelé**, **Upřednostnit vybrané** a **Pouze vybraní**.
- Sbalení a rozbalení panelu filtru bez ztráty nastavení.
- Zapamatování preferencí v daném prohlížeči podle účtu a jejich uložení s cestou.

Upřednostnění zachovává možnost použít jiného provozovatele, pokud to pomůže plán sestavit. Režim pouze vybraných může dostupné nabíjení výrazně omezit; při prázdném výběru není povolena žádná nabíjecí zastávka. Po výpočtu se zobrazují stanice v okolí vybrané trasy, nikoli úplný evropský katalog současně.

## Mapy a vzhled

- Interaktivní mapa s přibližováním, trasami, průjezdními body a nabíjecími místy.
- Podklady OpenFreeMap Liberty, světlý Positron, Dark a záložní rastrový OpenStreetMap ve webovém prohlížeči.
- Světlý a tmavý režim celé aplikace nezávisle na mapovém podkladu.
- Zobrazení aktuální nebo ručně vybrané polohy a odhadu přesnosti zařízení.
- Rozhraní použitelné na počítači i telefonu.

## Propojení My Renault

- Volitelné čtecí propojení s evropským účtem My Renault přes neoficiální rozhraní.
- Dokončení e-mailového ověření, pokud ho služba vyžaduje, a výběr vozidla.
- Načtení stavu nabití a jeho použití jako počáteční hodnoty pro plánování.
- Označení staršího měření a možnost propojení odpojit.

Heslo Renault se neukládá. Integrace nepřepisuje degradaci ani parametry vozidla, nečte zdraví baterie (SoH) a neovládá topení ani nabíjení. Dostupnost závisí na účtu, vozidle a rozhraní Renault.

## Uložené cesty a přenos dat

- Uložení profilů a nastavení cest ke svému účtu a jejich opětovné načtení.
- Mazání vlastních uložených položek.
- Uložení bodů, profilu vozidla, vlastních nabíječek, provozovatelů a nastavení plánování.
- Export vlastních dat do JSON a import exportu s kontrolou formátu a přeskočením shodných položek.

Uložená cesta obsahuje vstupy, nikoli neměnnou kopii vypočtené trasy a počasí. Po načtení ji přepočítejte. Limit je 200 uložených profilů a cest dohromady na účet; import přijímá soubor do 1 MB.

## Aplikace pro Android

- Lehký klient vlastního HTTPS serveru EVrouter, sdílející jeho účty a uložená data.
- Minimální systém Android 7.0; zároveň je nutný Chrome / Android System WebView 119 nebo novější.
- Od klienta 0.2.1 celoobrazovkové zobrazení bez horní lišty Zpět / Obnovit / Server / Prohlížeč.
- Návrat systémovým gestem nebo systémovým tlačítkem telefonu; systémové pruhy lze dočasně vyvolat od okraje obrazovky.
- Pro úsporu výkonu použití rastrové mapy OpenStreetMap.
- Podpora polohy po udělení oprávnění a výběru souboru JSON pro import.
- Nastavení serveru při prvním spuštění a možnost opravit adresu při chybě připojení.

Android klient potřebuje internet. Testovací APK se distribuuje mimo Google Play. Export JSON lze otevřít v běžném prohlížeči telefonu; přihlášení aplikace a prohlížeče je oddělené.

## Funkce pro správce vlastního serveru

Ve webové administraci může účet s rolí správce:

- generovat jednorázové registrační pozvánky s platností 1, 7 nebo 30 dní;
- kopírovat pozvánkový odkaz či kód, sledovat stav pozvánek a rušit dosud nepoužité pozvánky;
- nastavit, nahradit nebo odstranit společný klíč Open Charge Map pro všechny účty;
- zobrazit datum a počet záznamů evidence MPO, stav poslední kontroly a ručně spustit aktualizaci z oficiálního zdroje.

MPO se neaktualizuje automaticky v pravidelných intervalech. Pokud nové údaje neprojdou kontrolou nebo se změní formát zdroje, zůstává původní seznam. Běžní uživatelé společný OCM klíč nevidí. Prvotní přidělení role správce se provádí na serveru, nikoli samovolně při registraci.

## Co je potřeba vědět před cestou

- Aplikace neposkytuje živou dopravu, aktuální uzavírky ani objížďky podle dopravní situace.
- Nezjišťuje živou obsazenost a ceny nabíječek; nepotvrzuje platnost roamingové karty ani provozní dostupnost stanice v okamžiku příjezdu.
- Odbočky k nabíječkám jsou orientační odhady, bez ověření konkrétního silničního příjezdu a směru dálničního odpočívadla.
- Nabíjecí křivky, tepelná omezení baterie a energetický model jsou zjednodušené. Není zavedeno automatické učení spotřeby z jízd.
- Není dostupná offline navigace, hlasové vedení ani nepřetržité sledování polohy na pozadí.
- Možnost vynechat mýtné závisí na nastavení serveru a podkladech směrovací služby.
- Plánovací oblast je omezena na evropské souřadnice 34–72° severní šířky a 25° západní až 45° východní délky. Podporovaná délka trasy je více než 1 km až 1 800 km.
- Samoobslužný reset zapomenutého hesla a ověřování registračního e-mailu nejsou zavedené.

Před odjezdem ověřte dostupnost důležitých nabíjecích zastávek a nastavte rezervu odpovídající svému vozidlu a podmínkám. Výsledek plánování pomáhá s přípravou cesty; přesnost závisí na správných parametrech a dostupných datech.
