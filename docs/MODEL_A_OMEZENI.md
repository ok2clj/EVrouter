# Energetický model a známá omezení

Autoritativní implementace: `lib/energy.mjs`, `lib/environment.mjs`, `lib/routes.mjs`. Výstup je orientační odhad; aplikace není plná náhrada ABRP ani ověřený navigační systém.

## Spotřeba

Využitelná kapacita = kapacita nové baterie × (1 − degradace / 100). Trasa je vzorkována až do 100 bodů a délky úseků přepočteny na vzdálenost silničního routeru.

Referenční spotřeba se upravuje podle odhadovaných rychlostí jednotlivých úseků, směru a síly větru, teploty, deště a zatížení. Používá se zjednodušený aerodynamický faktor omezený na 0,65 až 1,7. Déšť zvyšuje základ o 6 %. Převýšení používá hmotnost auta s posádkou, gravitační energii, účinnost výjezdu 88 % a rekuperaci sestupu 65 %. Minimální odběr 0,02 kWh/km zabraňuje neomezené výrobě energie při klesání. Používají se odhadované časy/vzdálenosti úseků z routeru, nikoli měřená rychlost. Nelineární aerodynamický faktor se vyhodnotí pro jednotlivé úseky a váží jejich délkou; rychlost dálnice se tedy předem neprůměruje s městem. Pokud jsou údaje neúplné nebo nesouhlasí s délkou trasy, použije se výslovně označený průměr celé varianty.

## HVAC: topení, klimatizace a odmrazování

Referenční spotřeba při nastavené rychlosti (u starších aut 90 km/h) a 15 °C nyní znamená **spotřebu bez HVAC**. Původní souhrnný teplotní faktor byl nahrazen menším zbytkovým faktorem pro jízdní ztráty `1 + max(0, 15 − T) × 0,003 + max(0, T − 25) × 0,001`. Kabina se k němu přičítá samostatně v kWh. Starší profily dostanou výchozí HVAC parametry; pokud jejich referenční spotřeba už obsahovala topení, upravte ji, aby se energie nepočítala dvakrát.

Implementace `lib/hvac.mjs` používá jednoduchý tepelný model kabiny. Tepelné ztráty jsou `H × (Tkabina − Tvenku)`; výchozí H = 90 W/K, měnitelné v profilu 30–250 W/K. Tepelná kapacita interiéru je modelový odhad 0,018 kWh/K. Nejvýše třicetisekundové kroky integrují dodané/odebrané teplo a průběžnou teplotu kabiny, takže počáteční ohřev se neopakuje při každém mapovém úseku. Výchozí cílová teplota je 21 °C (16–28), maximální elektrický příkon 6 kW (1–12). Hodnoty nejsou kalibrací konkrétního auta.

- **PTC:** COP = 1. Energie elektrického topení odpovídá dodanému teplu.
- **Tepelné čerpadlo s elektrickým dohřevem:** modelový COP lineárně prochází body −20 °C → 1; −10 °C → 1,5; 0 °C → 2,3; 10 °C → 3; 20 °C → 3,5. Za mezemi se omezuje na krajní hodnotu. Při silném mrazu tím přibližuje odporový dohřev. Nejde o skutečnou COP mapu Renaultu ani jiného vozu.
- **Klimatizace:** modelový COP = 2,5 pro oba zapnuté typy HVAC; ventilátor má příkon 80 W při aktivním požadavku. Volba „Topení i klimatizace vypnuté“ vypíná veškerou kabinovou energii, nikoli ostatní zimní jízdní ztráty.
- **Odmrazování podle počasí:** u čerpadla se při teplotě −12 až +7 °C a vlhkosti alespoň 75 % nebo srážkách předpokládá desetiprocentní časový podíl elektrického dohřevu během odmrazování. Efektivní COP je `1 / ((1 − podíl) / COP + podíl)`. Chybějící vlhkost se nahrazuje 80 % s upozorněním.
- **Časté odmrazování/odmlžování:** u čerpadla v uvedeném teplotním rozsahu zvýší podíl na 22 % i bez vlhké předpovědi; u obou zapnutých typů přidává při venkovní teplotě pod 10 °C modelových 300 W na odmlžování. „Bez přirážky“ tyto dva příspěvky vypne, běžné topení zůstává.
- **Předehřev/vychlazení ze sítě:** kabina začíná na cílové teplotě. Jinak začíná na venkovní teplotě prvního vzorku. Počáteční SoC je hodnota po předehřevu, energie ze sítě se do odběru baterie během jízdy nepřičítá.

Čas se přiděluje podle časů jednotlivých silničních úseků, normalizovaných na celkový čas routeru. Při chybějících údajích se rozdělí podle délky. Výsledek rozlišuje jízdu/převýšení, topení, chlazení, ventilátor a přirážku za odmrazování. Součet HVAC je již uvnitř kumulativního energetického profilu, takže ovlivňuje rezervu, nabíjecí zastávky i dojezd. Při velkém rozdílu koncové a požadované teploty kabiny se zobrazí varování na krátkou cestu nebo nedostatečný příkon.

Model používá čas jízdy: **nezahrnuje HVAC při nabíjení a ostatních zastávkách, ohřev baterie, sluneční zisky, otevírání dveří, skutečný stav námrazy ani řídicí strategii konkrétního auta**. Podíly odmrazování a COP křivka jsou transparentní modelové předpoklady, nikoli předpověď skutečných cyklů. Dočasné omezení kapacity studené baterie a rekuperace není implementované; degradace je jiný jev. Přesnost vůči konkrétním jízdám nebyla prokázána a vyžaduje kalibraci.

Fyzikální souvislosti a vliv kombinace čerpadla/PTC popisuje [DOE: Impact of Cold Ambient Temperature on BEV Performance](https://www.energy.gov/sites/default/files/2024-10/Impact_of_Cold_Ambient_Temperature_on_BEV_Performance_v15_TechEditFinal_12Sep2024__0.pdf). Tento zdroj není potvrzením výše uvedených výchozích parametrů aplikace.

## Počasí a výška

Předpověď se vybírá v pěti místech podle nejbližší hodiny plánovaného průjezdu; čas průjezdu nezahrnuje nabíjení, odbočky ani pobyt v průjezdních bodech. Aktuální počasí na startu se zobrazuje zvlášť; není náhradou celé časové předpovědi. Výšková data jsou terénní, nikoli přesný výškový profil vozovky v mostech a tunelech.

Při výpadku předpovědi se použije 15 °C, bezvětří a sucho s upozorněním. Při výpadku výšek se neuplatní převýšení. Aplikace neobchází HTTP 429 a neprovádí automatické opakování neúspěšných požadavků. Neúspěšná dostupnost se nesmí vydávat za skutečnou předpověď.

## Nabíjení

Konektor i režim musí odpovídat profilu. AC efektivní výkon je minimum výkonu stanice a palubní nabíječky × 90 %. DC používá minimum výkonu stanice a vozidla, násobené faktorem 0,8 do 50 %, 0,6 mezi 50–80 % a 0,3 nad 80 %. Katalogové křivky konkrétních vozidel a termální omezení zatím nejsou.

Graf kandidátů postupuje ve směru kilometráže; hledá nejnižší součet odhadovaných časů při stejném cílovém SoC na zastávkách. Zahrnuje odbočky, rezervu a 5 minut obsluhy na zastávku. Měkká preference provozovatele přidává do skóre 20 minut za každou nepreferovanou zastávku. Váha se nepromítá do uvedeného skutečného času. Tvrdý filtr může způsobit nedosažitelný plán. Potřebná zastávka se nikdy nevkládá bez dostupného bodu.

Neznámý výkon stanice je výslovně označen odhadem (AC 3,7 kW, DC 50 kW pro OCM). Otevírací doba, dostupnost konkrétnímu autu, smlouvy, ceny a obsazenost se automaticky neověřují.

## Odbočky a alternativy

Odbočka = 1,5 × vzdušná vzdálenost od trasy. Model počítá návrat, orientační rychlost 40 km/h a energii navíc. Neověřuje skutečnou silniční dostupnost, směr dálnice, rampy nebo protější odpočívadlo. To je významná mez přesnosti.

OSRM alternativy nejsou zaručené. Aplikace se pokusí vyloučit dálnice a případně použije pomocné koridory. Označení „Bez dálnic“ se přidá jen při odlišné odpovědi routeru na požadavek s vyloučením. Není provedena nezávislá kontrola každého silničního úseku. „Alternativní koridor“ je skutečný routerový výsledek přes pomocný bod, ne zaručená globálně optimální alternativa. Uživatelské body se zachovávají v pořadí.

## Provozní limity

- Trasa delší než 1 km, nejvýše 1 800 km; až tři varianty.
- Celkem 2–8 míst, tedy nejvýše šest průjezdních bodů; až pět vlastních nabíječek.
- Odjezd do sedmi dní, počáteční nabití vyšší než rezerva.
- Rezerva 5–50 %, cílové nabití 50–100 %.
- OCM nejvýše 2 000 míst v obdélníku všech variant, jinak varování.
- Nejvýše 100 vybraných provozovatelů; 200 uložených profilů a cest na účet.
- Plánovací limiter jednou za 30 sekund je pouze v paměti workeru, nikoli globálně distribuovaný.

## Další vývoj

Silniční odbočky a směrová přístupnost; kalibrace HVAC, skutečné odmrazovací cykly a teplota baterie; křivky konkrétních modelů; počasí posunuté o přestávky; individuální optimální cílové SoC; kalibrace jízdními daty; živý stav/ceny; distribuované limity. Samostatná identita a SQLite adaptér pro Synology jsou již implementované a nejsou součástí tohoto seznamu dalšího vývoje. Žádná z těchto položek není vydávána za hotovou funkci.


## Vynechání mýtného

Nastavení avoidTolls se ukládá s cestou. Veřejný router.project-osrm.org při ověření odmítal exclude=toll stavem 400; proto se při této volbě používá openrouteservice s nastaveným serverovým ORS_API_KEY, případně vlastní OSRM_ROUTE_URL s podporou toll v profilu. ORS dostává options.avoid_features=[tollways] a všechny uživatelské body v pořadí; vrací jednu variantu. Klíč jde pouze v Authorization hlavičce, nikoli do klienta nebo URL. Bez podporovaného poskytovatele se výpočet zastaví s vysvětlením a nevrací placenou trasu jako bezplatnou. Mýtné se vyhýbá podle klasifikace poskytovatele, bez záruky aktuálních místních pravidel nebo rozlišení výjimek pro konkrétní auto. Nejde o výpočet ceny mýtného. Rychlosti ORS vycházejí z kroků instrukcí, OSRM z anotací distance/duration po úsecích.

## Malá vozidla

Viz [Motorky a Silence S02](MOTORKY.md). U motorky/skútru se HVAC kabiny vždy vypne, použije se jeho referenční rychlost, hmotnost s jezdcem a menší minimální odběr při klesání. Doby nabíjení Schuko se počítají stejnou AC účinností 90 % jako Type 2. Vliv městského rozjíždění, vyhřívaných rukojetí a teplotní řízení konkrétní baterie není kalibrovaný.
