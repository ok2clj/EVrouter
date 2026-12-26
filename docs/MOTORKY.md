# Motorky, skútry a Silence S02

## Profil

V **Moje vozidla** lze zvolit **Auto**, **Motorka** nebo **Skútr / moped**. Změna typu načte vzorové parametry, uložený profil se změní až po uložení. Starší profily se považují za auta.

Rozsahy: využitelná kapacita 0,5–250 kWh, spotřeba 0,5–60 kWh/100 km, hmotnost vozidla s baterií 30–5 000 kg, AC nabíjecí příkon 0,1–43 kW, DC výkon 0–500 kW. DC nula je určená pro vozidlo bez CCS. Posádka zahrnuje jezdce, spolujezdce a náklad; nezapočítejte je současně do hmotnosti samotného stroje.

Referenční rychlost popisuje rychlost, pro kterou zadáváte spotřebu. Například 4 kWh/100 km při 45 km/h se nesmějí interpretovat jako hodnota při 90 km/h. Model motorky používá rychlostní aerodynamický faktor s podílem 0,55 a limity 0,4–4 vůči referenční spotřebě; jde o aproximaci, nikoli kalibrovaný odpor konkrétního jezdce. Maximální rychlost slouží směrování a odhadu času pro motorky/skútry. U aut dál platí stávající router; nový limit rychlosti aut se nezavádí.

Motorka/skútr nemá odběr za HVAC kabiny, a to ani při načtení staršího profilu s PTC. Ohřev akumulátoru, vyhřívání rukojetí, ochranný štít, aerodynamická poloha jezdce a teplotní nabíjecí omezení se samostatně nepočítají. Minimální odběr při klesání se pro malé vozidlo škáluje vůči jeho spotřebě; není pevně nastavený na automobilové 2 kWh/100 km.

## Silence S02

Předvolby v editoru odpovídají základu **starší S02 LS**: baterie jmenovitě 2 nebo 5,6 kWh, nejvyšší rychlost 45 km/h a nabíječka 600 W, tedy **0,6 kW**. Parametry ověřte v příručce svého stroje a na štítku nabíječky. Do profilu patří využitelná kapacita; jmenovitá hodnota může být vyšší. Spotřeba 4 kWh/100 km a hmotnost 140/153 kg jsou pouze upravitelné počáteční odhady, nikoli údaje o konkrétním uživatelově voze.

S02 má i jiná provedení, například L3e s rychlostí 85/90 km/h. Předvolba LS pro ně není automaticky správná. Pro L3e nastavte skutečný typ, rychlost, kapacitu, hmotnost a nabíječku. Nominální/špičkový **výkon motoru** neslouží jako **nabíjecí příkon**.

Zdroje parametrů: [příručka S02 LS, tabulka akumulátorů a nabíječky](https://www.silence.eco/wp-content/uploads/2024/02/MU_S02-LS_ENG-User-Manual-S02-LS-V002.pdf) a [příručka novější S02 MY26, srovnání L1e/L3e](https://www.silence.eco/global/user-manual/UM_S02-MY26_ENG_V1.3-User-manual-S02-MY26.pdf). Předvolby nejsou kompletním katalogem ročníků.

## Zásuvka 230 V

Konektor **Běžná zásuvka 230 V (Schuko / typ E)** je samostatný. Je kompatibilní jen se skutečně evidovanou zásuvkou nebo vlastním ověřeným bodem; Type 2/CCS se za zásuvku nevydávají. Použití adaptéru Type 2 není automaticky předpokládané. Režim AC zahrnuje zásuvku i Type 2, ale konkrétní kompatibilitu stále určuje profil.

Open Charge Map se dotazuje také na CEE 7/4 / Schuko (ID 28) a CEE 7/5 (ID 23). Nezaměňuje je s neuzemněným Europlugem ID 13. [Referenční typy OCM](https://github.com/openchargemap/ocm-data/blob/master/reference.json). MPO obsahuje především automobilové stojany, takže pro skútr nemusí nabídnout žádné kompatibilní místo. Lze přidat vlastní ověřenou zásuvku s výkonem například 0,6 kW, po ověření souhlasu provozovatele a přístupu.

Doba nabíjení zásuvkou používá minimum výkonu bodu a nabíječky vozidla a modelovou účinnost 90 %. Je to zjednodušený odhad; nabíjení z 20 na 80 % u 5,6kWh akumulátoru a 600W příkonu trvá v tomto modelu přibližně 6 h 13 min. Cílové nabití, rezerva a degradace platí stejně jako pro auta.

## Směrování

Motorky používají **Valhalla motorcycle**, skútry/mopedy **motor_scooter**. Skútrům se vždy vyhýbají dálnice; totéž platí pro motorku s nastavenou maximální rychlostí pod 80 km/h jako konzervativní pravidlo aplikace, nikoli jako výklad zákonů všech zemí. Nastavená maximální rychlost jde do routeru a dolní odhad doby jízdy nesmí předpokládat rychlejší průjezd.

Veřejný výchozí endpoint je `https://valhalla1.openstreetmap.de/route`. Vlastní lze nastavit proměnnou `VALHALLA_ROUTE_URL` v .env; Compose ji předává serveru. Jeden dotaz se posílá na všechny průjezdní body v daném pořadí, se společnou prodlevou alespoň 1,1 s přes databázový zámek. Při více než dvou bodech Valhalla neposkytuje alternativy. Při nedostupnosti routeru se nezamění za automobilovou trasu.

Router může ignorovat tvrdé požadavky na vyloučení dálnic/mýtného. Proto aplikace navíc ověřuje příznaky `has_highway` a `has_toll` ve skutečně vrácené trase a nepřijme variantu s požadovaným vyloučením, které nelze takto potvrdit. Chybná či neúplná OSM data tím ale nejsou opravena: před cestou vždy ověřte místní značení a oprávnění pro svou kategorii vozidla. [Valhalla API](https://valhalla.github.io/valhalla/api/route/api-reference/).

Časy a vzdálenosti manévrů se použijí pro energetické úseky. Nejde o živou dopravu. Maximální délka varianty zůstává 1 800 km. Pro veřejný/větší provoz ověřte kapacitu a [podmínky FOSSGIS](https://www.openstreetmap.de/nutzen/dienste-osm-de/), případně použijte vlastní instanci Valhalla; veřejný demo server nemá zaručenou dostupnost.
