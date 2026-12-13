# Worker «avvisi» (notifiche ai camerieri con l'app chiusa)

Piccolo programma che gira gratis su Cloudflare (account dell'oratorio, sottodominio `oratoriopare.workers.dev`).
Il telefono che segna «Pronto» (o annulla) gli manda le iscrizioni dei camerieri e il testo; lui controlla che sia un telefono dell'app **con una sessione aperta** (chi ha messo il PIN o il gettone: `sessioni/<id>` nel database) e spedisce le notifiche **solo ai servizi push veri** (Google `fcm.googleapis.com`, Mozilla `*.push.services.mozilla.com`, Apple `web.push.apple.com`, Microsoft `*.notify.windows.com`); gli altri indirizzi li scarta. **Del database legge solo quella sessione, non scrive niente.** L'indirizzo del database è `DATABASE` in `wrangler.toml`.

Indirizzo dopo la pubblicazione: `https://avvisi.oratoriopare.workers.dev` (va in `app/js/config.js`, `PUSH_WORKER`).

## Prima volta

Tutti i comandi da PowerShell **dentro la cartella `worker`** del progetto.

1. Collegare il terminale a Cloudflare (fatto il 25/11/2026):
   ```
   npx.cmd -y wrangler login
   ```
2. Chiavi per le notifiche (fatto il 25/11/2026; la pubblica è già in `wrangler.toml`):
   ```
   npx.cmd -y web-push generate-vapid-keys
   ```
   La **privata** non va mai scritta nei file del progetto né incollata nelle chat.
3. Salvare la chiave privata su Cloudflare (incollala quando la chiede, poi Invio):
   ```
   npx.cmd -y wrangler secret put VAPID_PRIVATA
   ```
   Se chiede di creare il Worker «avvisi», rispondi sì.
4. Pubblicare:
   ```
   npx.cmd -y wrangler deploy
   ```
   Alla fine scrive l'indirizzo, tipo `https://avvisi.oratoriopare.workers.dev`.

## Controllo veloce

Aprendo l'indirizzo nel browser deve rispondere `{"errore":"origine non ammessa"}`: vuol dire che è acceso e rifiuta chi non è il sito.

## Se cambi le chiavi

Il modo più sicuro (niente copia-incolla della privata), dalla cartella del progetto:

```
node tools
uove-chiavi-vapid.mjs
```

Salva la privata su Cloudflare e scrive la pubblica in `wrangler.toml` e `app/js/config.js`. Poi `npx.cmd wrangler deploy` (cartella `worker`), pubblicare il sito e su ogni telefono «Attiva avvisi» di nuovo (l'app riconosce le iscrizioni fatte con la chiave vecchia e lo chiede da sola).

A mano: Se generi chiavi nuove: metti la nuova pubblica in `wrangler.toml` (`VAPID_PUBBLICA`) e in `app/js/config.js` (`PUSH_VAPID`), rifai i passi 3 e 4 e ripubblica il sito. I camerieri dovranno toccare di nuovo «Attiva avvisi».

## Costi

Piano gratuito: 100.000 richieste al giorno. Una serata ne usa qualche centinaio.
