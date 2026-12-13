# Report di revisione — Ordini Oratorio, versione 51 (12/12/2026)

Letto tutto il codice (12 file JS, HTML, CSS, regole del database, service worker, Worker delle notifiche) e provata l'app nella copia di prova (2 serate simulate da 80 ordini + giro a mano al telefono 375×812 col tema scuro).
**Revisione non finita** per limite d'uso: mancano i controlli a mano di cameriere, bar, listino, persone, evento e la vista da computer (vedi in fondo).

Priorità: **P0** = da fare prima della prossima serata · **P1** = importante · **P2** = migliora · **P3** = rifinitura.

---

## 1. Sicurezza (P0)

| # | Problema | Cosa fare |
|---|---|---|
| S1 | Chi ha il link dell'app (codice d'accesso) può leggere `config/utenti` anche **senza entrare**: dentro ci sono i **codici personali dei camerieri** (`token`) e il **codice d'iscrizione**. Verificato nella prova: si leggono direttamente. Con il codice personale ci si apre una sessione al posto di quel cameriere. | Spostare `token` (e `salt`) in un nodo non leggibile (come già `pin/`); leggere `ev/` solo con sessione aperta. |
| S2 | Un codice personale vuoto si può scrivere da chiunque abbia il link: il controllo del codice d'iscrizione è solo nel telefono, non nelle regole. | Regola che accetta il `token` solo con il codice d'iscrizione giusto. |
| S3 | PIN di 4 cifre e tentativi illimitati: un PIN si indovina provando. | PIN di almeno 6 cifre per master/cassa, e un contatore di tentativi nelle regole (blocco dopo 5 errori). |
| S4 | Qualunque ruolo entrato può cambiare importi e pagamenti di qualunque ordine e scrivere il registro. | Regole: importi/pagamenti modificabili solo da cassa e master; `.validate` sui campi degli ordini. |
| S5 | Il Worker delle notifiche accetta qualunque utente anonimo del progetto (chiunque se lo crea) e qualunque indirizzo `https`: può essere usato per spedire richieste a siti a caso. | Accettare solo gli indirizzi dei servizi push (fcm.googleapis.com, *.push.services.mozilla.com, web.push.apple.com, *.notify.windows.com) e solo chi ha una sessione. |
| S6 | La schermata `v-config` mostra ancora le vecchie regole aperte (`".read":"auth != null"`). | Toglierla o aggiornarla. |
| S7 | I codici dei camerieri restano validi da una serata all'altra (Nuovo evento non li azzera). | Azzerarli con «Nuovo evento». |

## 2. La rete di sicurezza è rotta (P0)

La **serata simulata non è più aggiornata all'app**: oggi finisce con 8–10 «non ok», ma **sono tutti difetti della prova, non dell'app**:
- dal 25/11 la cucina non ha più «Pronto/Tutto pronto»: la prova li cerca ancora, quindi i piatti restano «in cucina» e falliscono 5–6 controlli a catena;
- dal 01/12 l'esito della Modifica va nell'ultimo ordine: il controllo «+1 Bibita → Incassa altri 2,00 €» (serata.html riga 476) legge ancora `#x-msg`;
- oggi «Pasti offerti» è diventato «Pagati da altri»: il controllo dell'Excel (riga 643) cerca il nome vecchio;
- una volta (pannello nascosto) «Famiglia Rossi arrivata in parte» è fallito: da ricontrollare dopo le correzioni.

Finché non si aggiorna, la regola del README «0 non ok prima di pubblicare» non protegge nulla. **Da fare per primo**, prima di qualsiasi altra modifica.

## 3. Dati e soldi (P1)

- **Salva in Modifica** non è una transazione: se un cameriere chiama un piatto proprio in quel momento, la modifica può passare lo stesso.
- **Nuovo evento** cancella ordini, prenotazioni, offerte, registro e scorte uno alla volta: se la rete cade a metà resta una serata mezza cancellata. Fare un solo `update` con tutti i nodi a `null`.
- **Unisci / dividi ordini** dei camerieri: più scritture separate, stesso rischio.
- Il service worker salva in memoria anche `index.html` di errore (risposta non ok).

## 4. Grafica e uso (dal giro al telefono)

**Tutte le schermate**
- **P0 – Tema scuro: nomi dei piatti illeggibili** in cucina/uscita/bar. Contrasto misurato 2,5–2,9 su 1 (Pizzoccheri, Torta, Bresaola, Patatine): sotto il minimo anche per scritte grandi. Col tema chiaro va bene (4–4,8). Causa: i colori dei reparti scelti nel Listino sono usati così come sono anche sul fondo scuro. Correzione: al buio schiarirli (es. `color-mix(in oklab, var(--pc) 55%, white)`) e scurire meno lo sfondo della riga.
- P2 – Dopo l'accesso la pagina resta scorsa a metà (non torna in cima).
- P3 – Master: intestazione fissa con 8 schede alta 157px (1/5 dello schermo) e schede a 11,5px; il nome «DON PAOLO · M…» tagliato.
- P3 – «Versione 51» appoggiata sopra il riquadro d'accesso, fuori posto.

**Cassa** (oltre ai 31 punti della critica di oggi in `.impeccable/critique/`, ancora tutti da fare: blocchi 1–5)
- Confermati al telefono: F8 (dopo «Crea» in alto c'è già il biglietto successivo, il numero appena creato è solo nella barra), F4 (Resto verde come l'incasso), F3.
- P2 – Asporto in cassa: lo stato dice «In tavola» / «Da chiamare» anche per l'asporto (02-cassa.js:417). Per l'asporto: «Consegnato», «Pronto da consegnare».
- P2 – «11 gestite su 16 · 5 in parte» sotto il biglietto: frase da addetti, non si capisce che parla di prenotazioni.
- P3 – I totali del cassetto del master sono sempre 0 (contano solo la sua postazione): dirlo.

**Cucina**
- P1 – Riquadri in alto: un numero grande («84») e «3 / 0» **senza parole**; il significato («porzioni fatte su caricate») è solo nel suggerimento al passaggio del mouse, che al telefono non esiste. Scrivere «84 da fare · 3 fatte su 0 caricate», e nascondere «/ 0» se non sono state caricate porzioni.
- P3 – Linguette dei reparti: «DOLCE» va a capo da solo.

**Uscita piatti**
- P2 – «Tutto insieme: Patatine … · Acqua ✓»: i segni «…» e «✓» al posto delle parole («in preparazione» / «pronto»), in piccolo e colorato (stesso problema di contrasto al buio).
- P3 – «Suono: acceso» sotto il titolo, staccato dal resto.

## 5. Codice (P2–P3)
- Codice morto da togliere: `data-wsplit`/`wSplitHtml`, `renderDetail(){}`, handler `data-kunready`, `data-pcol`, `buildExtra`, pezzi nascosti `c-fondo-row`, `c-fondo-save`, `c-mine-n`, `c-fondo-ro`, `c-attesi`.
- CSS cresciuto a strati (725 righe): stesse regole ripetute e corrette più sotto (`.tabs button` con `!important`, `.wpiatto`, `.rtabs`, `--hist` ridefinito 2 volte). Una passata di pulizia.
- Stili scritti dentro l'HTML generato e in index.html; emoji nei tasti (🔔 📲).
- «Versione 51» scritta in due posti + sw.js: un solo punto.
- 15 `console.info/log` rimasti.
- Prestazioni: ogni cambio nel database ridisegna tutta la pagina; `unitiOf` scorre tutti gli ordini per ogni ordine. Va bene fino a ~300 ordini, da tenere d'occhio sui telefoni vecchi.
- Caratteri da Google Fonts: senza rete al primo avvio la grafica cambia (scaricarli dentro `app/`).
- `hashPin` senza `crypto.subtle` (http non sicuro) usa un'impronta debole.
- Regole del database enormi e ripetute (generate da tools/regole.py): ok, ma servono le correzioni della sezione 1.

## 6. Ordine consigliato (una chat per blocco)
1. **Aggiornare la serata simulata** (sezione 2) → torna a «0 non ok».
2. **Sicurezza** S1–S7 (regole + Worker; pubblicazione regole e Worker dal tuo terminale).
3. **Tema scuro leggibile** in cucina/uscita/bar + parole nei riquadri della cucina.
4. Cassa: i 5 blocchi della critica (F1 per primo) + stato asporto.
5. Dati: Salva in Modifica con transazione, Nuovo evento in un colpo solo.
6. Pulizia codice e CSS.

## 7. Non ancora controllato (da riprendere)
- A mano: schermata del cameriere (nella prova tutti i nomi erano «in uso»), bar, listino, persone, evento/archivio, finestra QR, avvisi e notifiche.
- Vista da computer/tablet e tema chiaro schermata per schermata.
- Tastiera e lettore di schermo.
