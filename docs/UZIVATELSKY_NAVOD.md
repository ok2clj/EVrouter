# Uživatelský návod

## První plán

1. Na Sites se přihlaste účtem ChatGPT. Na vlastním serveru použijte vlastní e-mail a heslo; účet vytvoříte na /login s pozvánkovým kódem od správce. Přihlášení těchto dvou hostingů je oddělené.
2. V **Moje vozidla** vytvořte profil se skutečnými parametry auta a uložte jej k účtu. Výchozí profil je pouze vzor.
3. V plánovači napište výchozí/cílové místo, potvrďte **Hledat** nebo Enter a vyberte místo z výsledků. Hledání se nespouští automaticky při psaní. Volitelně přidejte průjezdní body; jejich pořadí se zachová.
4. Zvolte odjezd nyní nebo během dalších sedmi dní, počáteční nabití, rezervu a cílové nabití zastávek.
5. Nastavte AC, DC nebo obojí a případně provozovatele pod mapou.
6. Stiskněte **Naplánovat cestu**. Výpočet zahrnuje načtení silnic a následné doplnění výšky a počasí v prohlížeči.
7. Porovnejte varianty a prohlédněte nabíjecí zastávky. Ověřte přístup ke stanici a skutečný stav u provozovatele.

## Profil auta

- **Kapacita:** využitelná kapacita nové baterie, nikoli hrubá katalogová kapacita.
- **Degradace:** procentní snížení této kapacity; model ji odečte právě jednou.
- **Spotřeba:** referenční hodnota při 90 km/h a 15 °C bez topení a klimatizace.
- **Hmotnost:** vůz; posádka a zavazadla se přičítají zvlášť.
- **AC výkon:** omezení palubní nabíječky. Pro Renault ZOE ZE50 R110 2020 nastavte podle vlastního ověření AC 22 kW.
- **DC výkon a konektory:** CCS povolte jen u auta, které jej skutečně má. U ZOE může jít o volitelnou výbavu. Palubní AC výkon a DC limit jsou nezávislé.

My Renault nepřepisuje parametry profilu ani degradaci. Automatický katalog modelů a SoH z auta nejsou implementované.

## Nabití a rezerva

**Minimální rezerva** je nejnižší povolené nabití při dojezdu, příjezdu k nabíječce i po návratu z odbočky na hlavní trasu. Vyšší rezerva může přidat zastávky nebo znemožnit plán.

**Cílové nabití na zastávce** je úroveň, na kterou se má auto nabít na každé automaticky vybrané zastávce. Nejde o nabití při příjezdu. Například příjezd 20 % a cíl 80 % znamenají dobití o 60 procentních bodů. Model pro všechny zastávky používá jediný nastavený cíl; optimální individuální cíle zatím nehledá.

## Nabíječky a provozovatelé

Před výpočtem se po přihlášení zobrazí česká místa MPO. Sousední stojany stejného provozovatele a zdroje se slučují; počet míst se proto liší od počtu vstupních řádků. Po výpočtu se zobrazují místa do 8 km vzdušně od vybrané trasy. OCM přidává další evropská data při připojeném klíči.

- Kliknutí na skupinu mapu přiblíží; na velkém přiblížení otevře seznam souběžných míst.
- Kliknutí na samostatnou značku zobrazí původní jméno provozovatele, konektory, výkony, přístup, zdroj a odkaz.
- Zelená značí plánovanou zastávku, zlatá preferovaného provozovatele, modrá ostatní stanice.
- Přepínač kompatibility mění jen zobrazení; plánovač vždy respektuje konektory auta a nastavení AC/DC.
- **Všichni provozovatelé:** běžné porovnání času.
- **Upřednostnit vybrané:** nepreferovaná zastávka dostane v porovnávacím skóre váhu 20 minut. Uvedený čas cesty tuto váhu neobsahuje. Ostatní stanice lze stále použít.
- **Pouze vybraní:** jiné provozovatele nesmí použít mapa ani plán. Při prázdném výběru není povoleno žádné dobíjení; přímý dojezd bez něj zůstává možný.

Nastavení se pamatuje v tomto prohlížeči odděleně podle účtu a ukládá se také s cestou na server. Provozovatel neznamená smlouvu s roamingovou kartou. Změna provozovatelů přepočítá již načtené varianty bez nového stahování silnic a počasí.

## Open Charge Map

Na vlastním serveru může správce zadat **jeden společný klíč v Správa → Společný Open Charge Map**. Klíč se použije pro všechny přihlášené účty, běžný uživatel ho nevidí ani nemusí zadávat. Stav najdete v Moje vozidla → Zdroje nabíjecích stanic. Uložení klíče ještě nepotvrzuje jeho platnost, ta se ověří při příštím plánování.

Není-li společný klíč nastavený, lze dál použít osobní klíč z [Open Charge Map](https://openchargemap.org/profile), My apps → Register an application. Starší osobní klíče zůstávají šifrovaně uložené; při nastavení společného se nepoužijí. Můžete je odstranit samostatně. Na Sites zůstává zadání osobního klíče.

Společné výsledky se cachují na hodinu; nové dotazy mají limit 12 za minutu pro celý server. Při chybě poskytovatele nebo vyčerpání limitu plánovač zobrazí upozornění a ponechá MPO a vlastní stanice. OCM nezaručuje aktuální obsazenost, ceny, přístup ani úplnost dat. Výběr konektorů a výkonů se přizpůsobí vašemu autu při plánování.

## Alternativy, mapy a vzhled

Varianty lze přepnout kartou nebo kliknutím na vedlejší trasu v mapě. Každá má vlastní energii, počasí, výšku a nabíjení. „Nejrychlejší silniční“ se vztahuje k jízdě; nejrychlejší celková cesta se zastávkami může být jiná. „Alternativní koridor“ je skutečná silniční trasa přes pomocný bod, nikoli uživatelská zastávka ani zaručená druhá nejrychlejší cesta.

Mapový podklad vyberete v mapě. Tmavý režim celého webu přepnete měsícem/sluncem v hlavičce; obě volby se ukládají samostatně v prohlížeči.

## My Renault

V části My Renault povolte propojení, zadejte údaje přímo do formuláře a případně dokončete e-mailové ověření. Vyberte vlastní vůz, načtěte baterii a stiskněte **Použít pro plánování**. Tím se změní pouze počáteční SoC. Měření starší než 30 minut je označeno. Integrace je neoficiální a pouze čtecí. Aplikace neovládá topení ani nabíjení. Odpojení odstraní uložené propojení v EVrouteru.

## Uložení a export

Profily i cesty se ukládají k účtu na server; limit je 200 záznamů dohromady. Uložená cesta obsahuje vstupní parametry, vlastní body, provozovatele a index vybrané varianty, nikoli zmrazený výsledek nebo předpověď. Po načtení ji přepočítejte. Export JSON obsahuje vlastní uložené profily a cesty; přenos provedete přes **Importovat export** v části Uložené cesty. Import validuje data, přiřadí je aktuálnímu účtu a přeskočí shodné normalizované vstupy; limit je 1 MB a 200 položek. Export neobsahuje Renault token ani OCM klíč.

## Když plán nevychází

Ověřte kapacitu, konektory, nabití a zvolený filtr. Zkuste povolit více provozovatelů či AC/DC nebo přidat vlastní ověřený bod. Nenahrazujte chybějící stanici smyšleným údajem. Výpadek počasí je výslovně označen: model pak používá 15 °C, bezvětří a sucho. V mrazu je takový náhradní výsledek obzvlášť nepřesný.

## Přesná poloha v mapě

Pod mapou stiskněte **Moje poloha** a povolte prohlížeči přístup k poloze zařízení. Funkce vyžaduje HTTPS (při lokálním vývoji také localhost). Oranžový bod označí polohu; kruh ukazuje odhad přesnosti v metrech. Poloha na počítači může být výrazně méně přesná než GPS telefonu. Neprobíhá průběžné sledování.

Pro ruční výběr zapněte **Vybrat bod v mapě**, přibližte mapu a klikněte nebo klepněte na požadované místo. Dalším kliknutím bod upřesníte. Pod mapou se zobrazí souřadnice. Zvolte **Použít jako start**, **Použít jako cíl** nebo **Přidat průjezdní bod** (vloží se před cíl, celkem nejvýše 8 bodů). Samotné zjištění polohy cestu nemění. Po vložení bodu trasu přepočítejte. Router připojí bod k dostupné silniční síti, která nemusí přesně odpovídat kliknutému místu.

Výběr podporuje stejnou oblast jako plánovač: 34–72° s. š., 25° z. d. až 45° v. d. Souřadnice se neposílají vyhledávači adres; při výpočtu trasy jsou součástí bodů pro server a router, při uložení cesty se uloží k účtu.

## Sbalení filtru provozovatelů

Panel **Nabíječky a provozovatelé** pod mapou rozbalíte nebo sbalíte kliknutím na záhlaví (z klávesnice Enter nebo mezerník). Výchozí stav je sbalený. Záhlaví ukazuje aktivní režim, počet vybraných provozovatelů a stav mapové vrstvy. Sbalení nastavení nemění; filtr dál platí pro mapu i plánování.

## Nastavení topení a klimatizace

V **Moje vozidla → Topení a klimatizace (HVAC)** zvolte PTC, tepelné čerpadlo s elektrickým dohřevem nebo vypnuté HVAC. Nastavte teplotu kabiny. Rozšířené parametry obsahují tepelné ztráty kabiny a maximální elektrický příkon; výchozí hodnoty jsou obecné odhady, nikoli katalogový profil ZOE nebo jiného auta. U starších profilů je výchozí PTC; vyberte skutečné vybavení svého vozu. Referenční spotřebu zadejte bez HVAC.

V plánovači nastavte **Odmrazování a odmlžování**: odhad podle počasí, časté používání, nebo bez přirážky. Volba bez přirážky nevypíná samotné topení. Předehřátou/vychlazenou kabinu ze sítě označte zvlášť a počáteční nabití zadejte až po předehřevu. Nastavení se ukládá s cestou.

Ve výsledku rozbalte **HVAC během jízdy**: uvidíte topení, klimatizaci, ventilátor a přirážku za odmrazování. Tato energie je již započtená v celkové spotřebě a rezervě baterie. Jde o podrobnější orientační model, který nečte skutečné cykly auta a nezahrnuje ohřev baterie ani HVAC během nabíjecích přestávek.

## Motorky, skútry a Android

V editoru nejprve zvolte typ vozidla. Malé kapacity a příkony jsou nyní povolené, například 2/5,6 kWh a 0,6 kW pro základ S02 LS. Zadejte vlastní referenční rychlost spotřeby a skutečnou maximální rychlost. Podrobnosti jsou v [návodu pro motorky](MOTORKY.md); instalace klienta pro starší telefony je v [návodu Android](ANDROID.md).
