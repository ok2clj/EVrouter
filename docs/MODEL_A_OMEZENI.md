# Energetický model a známá omezení

Autoritativní implementace: `lib/energy.mjs`, `lib/environment.mjs`, `lib/routes.mjs`. Výstup je orientační odhad; aplikace není plná náhrada ABRP ani ověřený navigační systém.

## Spotřeba

Využitelná kapacita = kapacita nové baterie × (1 − degradace / 100). Trasa je vzorkována až do 100 bodů a délky úseků přepočteny na vzdálenost silničního routeru.

Referenční spotřeba se upravuje podle odhadovaných rychlostí jednotlivých úseků, směru a síly větru, teploty, deště a zatížení. Používá se zjednodušený aerodynamický faktor omezený na 0,65 až 1,7. Déšť zvyšuje základ o 6 %. Převýšení používá hmotnost auta s posádkou, gravitační energii, účinnost výjezdu 88 % a rekuperaci sestupu 65 %. Minimální odběr 0,02 kWh/km zabraňuje neomezené výrobě energie při klesání. Používají se odhadované časy/vzdálenosti úseků z routeru, nikoli měřená rychlost. Nelineární aerodynamický faktor se vyhodnotí pro jednotlivé úseky a váží jejich délkou; rychlost dálnice se tedy předem neprůměruje s městem. Pokud jsou údaje neúplné nebo nesouhlasí s délkou trasy, použije se výslovně označený průměr celé varianty.

## Zima a topení

Teplotní faktor je `1 + max(0, 15 − T) × 0,008 + max(0, T − 25) × 0,005`.

| Teplota | Samotná teplotní přirážka |
|---|---|
| 0 °C | +12 % |
| −10 °C | +20 % |
| −20 °C | +28 % |

Přirážka zastupuje zimní vlivy souhrnně. Samostatný počáteční ohřev kabiny, příkon a COP tepelného čerpadla, odmrazovací cykly, předehřev při připojení k síti, snížená kapacita studené baterie a její teplota ani omezení rekuperace nejsou implementované. Na krátkých zimních cestách může být odhad optimistický. Nezaměňovat degradaci za dočasný vliv chladu.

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

Silniční odbočky a směrová přístupnost; zimní HVAC a teplota baterie; křivky konkrétních modelů; počasí posunuté o přestávky; individuální optimální cílové SoC; kalibrace jízdními daty; živý stav/ceny; distribuované limity. Samostatná identita a SQLite adaptér pro Synology jsou již implementované a nejsou součástí tohoto seznamu dalšího vývoje. Žádná z těchto položek není vydávána za hotovou funkci.


## Vynechání mýtného

Nastavení avoidTolls se ukládá s cestou. Veřejný router.project-osrm.org při ověření odmítal exclude=toll stavem 400; proto se při této volbě používá openrouteservice s nastaveným serverovým ORS_API_KEY, případně vlastní OSRM_ROUTE_URL s podporou toll v profilu. ORS dostává options.avoid_features=[tollways] a všechny uživatelské body v pořadí; vrací jednu variantu. Klíč jde pouze v Authorization hlavičce, nikoli do klienta nebo URL. Bez podporovaného poskytovatele se výpočet zastaví s vysvětlením a nevrací placenou trasu jako bezplatnou. Mýtné se vyhýbá podle klasifikace poskytovatele, bez záruky aktuálních místních pravidel nebo rozlišení výjimek pro konkrétní auto. Nejde o výpočet ceny mýtného. Rychlosti ORS vycházejí z kroků instrukcí, OSRM z anotací distance/duration po úsecích.
