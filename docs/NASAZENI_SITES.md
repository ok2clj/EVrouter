# Současné nasazení Sites

## Existující aplikace

Aktuální soukromý pilot: https://evrouter-cesty-7dec26.ok2clj.chatgpt.site/

Repozitář zachovává `.openai/hosting.json` existujícího projektu s bindingem D1 `DB`, bez R2. ID projektu je identifikátor nasazení, nikoli heslo nebo přístupový token. Samotné zkopírování tohoto ID nezakládá oprávnění k publikaci ani kopii databáze.

Přihlášení zajišťuje platforma Sites. App používá ověřenou identitu předanou hostingem. GitHub repozitář není automaticky propojený s publikací; `git push` do tohoto repozitáře sám o sobě web neaktualizuje. Nejsou nastavené GitHub Actions pro nasazování.

## Publikace změn

1. Získat oprávněný přístup k existujícímu Sites projektu; zachovat jeho publikum.
2. Synchronizovat zdrojový checkout, provést změny a odpovídající testy.
3. Zkontrolovat `.openai/hosting.json`, binding DB a potřebné SQL migrace. D1 vyžaduje tabulky z migrací 0000, 0001, 0002 a 0003.
4. Nastavit serverový secret `RENAULT_TOKEN_KEY` mimo zdrojový kód. Při aktualizaci zachovat stávající klíč, jinak je nutná migrace ciphertextu nebo nové propojení.
5. Sestavit a zabalit aplikaci podporovaným workflow Sites. Worker výstup je `dist/server/index.js` a klientské soubory jsou v `dist/client/`. Identita a bindingy musí být součástí nastavení hostingu; samotný dist není celý provozní systém.
6. Uložit verzi a nasadit se stejným publikem. Ověřit úspěšný stav nasazení a databázové tabulky.

V autorském prostředí toto provádí Sites plugin a jeho build/source helpery. Tyto pomocné nástroje desktop aplikace nejsou přibalené jako CLI pro libovolný cizí server. `npm run build` v repozitáři pokrývá framework build; nevytváří samo registraci Sites projektu nebo vzdálenou DB. Přenos na jiný hosting je samostatná práce.

## Nový hosting nebo nový projekt

Pro jiný Sites projekt je potřeba vlastní autorizovaná registrace, jeho manifest, binding, nový tajný klíč a prázdná DB s migracemi. Kopie produkčních dat potřebuje vlastní plán přenosu a mapování identit. Nepoužívat lokální testovací identitu na veřejné doméně. Pro Synology viz SYNOLOGY.md — samostatný runtime je již implementovaný, má vlastní build a účty.

## Aktualizace a rollback

Zaznamenávat commit zdrojů a verzi nasazení, před migrací zálohovat data i klíč. Starší build nemusí být kompatibilní s novým schématem. Rollback aplikace nevrací automaticky data, neodvolává externí Renault relace a neobnovuje odstraněné záznamy. Konkrétní vzdálené obnovovací kroky provádět přes podporované nástroje hostingu, nikoli přes lokální `--local` příkazy z vývojového návodu.
