# Ordini Oratorio

App per gestire le serate a tavola dell'oratorio: cassa, camerieri, cucina divisa per reparti, uscita piatti e bar, tutti collegati in tempo reale dal telefono.

- **Online:** https://giovanichef.web.app (si apre solo con il link o il QR)
- **Dati:** Firebase Realtime Database (progetto `giovanichef-65d46`)
- **Versione attuale:** vedi in basso nella schermata di accesso, e `CHANGELOG.md`

## Chi fa cosa

| Ruolo | Schermata |
|---|---|
| Master | Tutto: listino, persone, evento, chiusura cassa, archivio |
| Cassa | Nuovi ordini, prenotazioni, modifica (prima che un cameriere prenda l'ordine), rettifica, offerte |
| Capo camerieri | Camerieri, file, QR d'ingresso, sposta e condividi clienti |
| Cameriere | I suoi clienti: apre il reparto che serve, chiama i piatti (uno o «Chiama tutto») e li porta |
| Cucina | Chiamate da preparare. Con un reparto assegnato vede solo il suo reparto |
| Uscita piatti | Piatti pronti, per fila: segna «Consegnato» se il cameriere se ne dimentica |
| Bar | Bevande da preparare e scorte |

## Cartelle

```
app/      ← il sito (Firebase pubblica solo questa cartella, vedi firebase.json)
test/     ← copia di prova con database finto + serata simulata
docs/     ← GUIDA-GITHUB.md: come si lavora con GitHub e Firebase
worker/   ← il Worker su Cloudflare che spedisce gli avvisi ad app chiusa
```

Dentro `app/`: `index.html` (schermate), `css/app.css` (aspetto), `js/config.js` (collegamento Firebase), `js/01-…12-*.js` (funzionamento, un file per argomento, caricati in ordine), `sw.js` (funzionamento senza rete).

## Pubblicare una versione

1. Aumenta la versione in `app/js/01-base.js` (`const VERSIONE=N`): la scritta «Versione N» e la memoria di `sw.js` la prendono da lì.
2. Aggiorna `CHANGELOG.md`.
3. Fai girare la serata simulata (sotto) e controlla «0 non ok».
4. Commit e Push su `main`, poi pubblicazione su Firebase (sotto). Dettagli in `docs/GUIDA-GITHUB.md`.

## Provare senza toccare i dati veri

**Doppio clic su `test/AVVIA-SERATA-SIMULATA.bat`.** Prepara la copia di prova (database finto nel browser), accende il server di prova (finestra «Server prova», chiudila per spegnerlo) e apre:
- `http://localhost:5520/serata.html` → **serata simulata**: in alto scegli ordini, casse, camerieri, file e «Serata n.» (stesso numero = stessa serata), poi «Avvia la serata». Alla fine compare l'elenco dei controlli.
- `http://localhost:5520/` → l'app di prova a mano (ogni scheda del browser è un telefono diverso).

Serve Python (già installato su questo computer). Il server è `test/server.py`; la copia di prova la crea `test/genera-prova.ps1`.

La serata simulata non prova la rete vera né i telefoni veri: prima di una serata importante, fate anche una prova con qualche telefono.

## Pubblicare (Firebase Hosting)

L'app è su **https://giovanichef.web.app** (progetto Firebase `giovanichef-65d46`, account dell'oratorio (oratoriopare)).
Dopo una modifica, dal terminale nella cartella del progetto:

```
npx.cmd -y firebase-tools@15.35.0 deploy --only hosting --project giovanichef-65d46 --account oratoriopare@gmail.com
```

**Accesso:** il sito si apre solo con il link o il QR (contengono il codice di accesso, `#k=…`). Senza aver fatto l'accesso (PIN o QR d'iscrizione) si vedono solo nomi, ruoli e file delle persone; ordini, listino e il resto si leggono solo con una sessione. I PIN (`pin/`) e i codici dei camerieri (`gettoni/`) non li legge nessuno; il codice d'iscrizione lo leggono solo master e capo camerieri. Ogni prova di PIN conta: dopo 5 sbagliate di fila quella persona è bloccata per 10 minuti. Importi e pagamenti li cambiano solo cassa e master. «Nuovo evento» azzera i codici dei camerieri.
Le regole del database (anche per ruolo) si generano con `py tools\regole.py` in `database.rules.json` e si pubblicano con `--only hosting,database`. Prima di pubblicarle: con l'emulatore acceso (`firebase emulators:start --only database,auth`) `py test\prova-regole.py` (prova caso per caso) e la serata simulata (`py test\genera-emu.py`, poi `serata.html?emu=1`). Il codice si cambia da Evento → «Cambia codice di accesso».

## Avvisi ad app chiusa (camerieri)

Nella pagina Camerieri la striscia **«Attiva avvisi»**: il telefono riceve «Pronto», «Non ancora pronto» e «Ordine annullato» anche con l'app chiusa o lo schermo spento. Su iPhone serve iOS 16.4 o più recente e l'app aggiunta alla schermata Home (la striscia spiega come).

Le notifiche le spedisce un Worker gratuito su Cloudflare (cartella `worker/`, istruzioni in `worker/README.md`). Indirizzo del Worker e chiave pubblica VAPID sono in `app/js/config.js` (`PUSH_WORKER`, `PUSH_VAPID`; vuoti = avvisi spenti). Le iscrizioni stanno nel database in `push/`: dopo una modifica alle regole pubblicare con

```
npx.cmd -y firebase-tools@15.35.0 deploy --only hosting,database --project giovanichef-65d46 --account oratoriopare@gmail.com
```
