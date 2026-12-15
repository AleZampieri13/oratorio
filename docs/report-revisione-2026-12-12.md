# Report di revisione — Ordini Oratorio, versione 51 (12/12/2026)

Letto tutto il codice (12 file JS, HTML, CSS, regole del database, service worker, Worker delle notifiche) e provata l'app nella copia di prova (2 serate simulate da 80 ordini + giro a mano al telefono 375×812 col tema scuro).
**Revisione non finita** per limite d'uso: mancano i controlli a mano di cameriere, bar, listino, persone, evento e la vista da computer (vedi in fondo).
**Aggiornamento 13/12:** fatti i controlli che mancavano (sezione 8, su versione 52). Restano notifiche push, avvisi di ritardo, tastiera e lettore di schermo.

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
- ~~A mano: schermata del cameriere, bar, listino, persone, evento/archivio, finestra QR, avvisi e notifiche.~~ Fatto il 13/12: vedi sezione 8.
- ~~Vista da computer/tablet e tema chiaro schermata per schermata.~~ Fatto il 13/12: vedi sezione 8.
- **Ancora da fare:** le notifiche push (non si possono provare nella copia di prova, vedi 8), gli avvisi di ritardo (servono 15 minuti di serata vera), tastiera e lettore di schermo (visti solo di passaggio).

## 8. Controlli del 13/12 (versione 52, copia di prova)

Come: serata simulata (80 ordini, 3 casse, 8 camerieri, 4 file, serata n. 7) **fermata a metà servizio** (81 ordini creati, 79 piatti ancora da chiamare, 3 chiamati, 2 pronti), poi giro a mano al telefono (375×812) col tema scuro e col tema chiaro, al tablet (768×1024) e al computer (1280×800) col tema chiaro. Alla fine «Nuovo evento» nella copia di prova, per vedere l'archivio. Codice non toccato.
Al momento dello stop la serata simulata aveva 34 ok e **1 non ok**: «Modifica prima che il cameriere lo prenda: +1 Bibita sul n. 4 → nel riquadro dell'ultimo ordine «Incassa 2,00 €»» (vedi sezione 2: il controllo, o l'app, va ancora sistemato).

**Buone notizie**
- Tema scuro: i nomi dei piatti del cameriere e del bar ora si leggono (contrasto 5,9–6,5 su 1). Il P0 della sezione 4 sembra risolto almeno lì.
- Tema chiaro, al computer, scheda per scheda: nessuna scritta sotto il minimo, a parte i piatti esauriti in cassa (Torta e Vino, 2,8 su 1, spenti apposta).
- I riquadri in alto della cucina e del bar ora hanno le parole («da fare», «fatte su caricate»): il P1 della cucina in sezione 4 è risolto.
- Avvisi tra telefoni: il cameriere tocca «Chiama» → la cucina lo vede subito; l'uscita segna «Pronto» → il cameriere riceve «Pronto: Pizzoccheri · n. 2 Sig. Costa» e il tastone «Porta 1 Pizzoccheri». Funziona.
- Ricerca del biglietto del cameriere: «Il 3 è di Sara.», «Il 999 non esiste.»: chiaro.
- Al computer: Listino, Persone, Evento e Bar su 2–3 colonne, schede del master su due righe. Al tablet la cassa ha due colonne con «Crea ordine» a destra. Niente esce dai bordi.
- La finestra del QR è grande e leggibile, con il codice scritto sotto e «Copia link».

**Cameriere**
- **P1 – I nomi dei clienti sono coperti dai tasti** «Unisci / Condividi» (con la cornice tratteggiata): 7 schede su 10 di Giulia, in tutti e due i temi («SIG. COS…», «FAMIGLIA BRU…», «GRUPPO VITA…»). Il cameriere riconosce il tavolo dal nome. Correzione: tasti in una riga sotto il nome. — fatto il 13/12
- P2 – L'avviso fisso «Suono bloccato dal telefono: tocca qui» copre tutta l'intestazione: stato della connessione, nome, «Esci»; al master copre anche le schede. Lo stesso fanno per qualche secondo i messaggi verdi («Suono di prova…», «Pronto: …»). Metterli sotto l'intestazione. — fatto il 13/12
- P2 – Un cliente finito resta 3 minuti in mezzo agli altri, a tutta altezza (linguette, «Portato ✓», «Non portato»), ed è già contato nello Storico. Luca, a metà serata, aveva solo 3 schede «Finito» a schermo pieno. Mostrarle piccole, o in fondo. — fatto il 13/12
- P2 – **Ingresso dal QR con tutti i nomi «in uso»**: solo tasti grigi, nessuna frase. Scrivere «Il tuo nome è in uso? Chiedi al capo camerieri di toccare Libera». — fatto il 13/12
- P2 – Dopo «Nuovo evento» il telefono del cameriere mostra la scelta col PIN (Don Paolo, Cassa 1, Capo cucina…) invece di «La serata è finita: inquadra il nuovo QR». — fatto il 13/12
- P3 – «1 coperti». — fatto il 13/12
- P3 – Linguette con un mezzo cerchio colorato a sinistra (es. «BAR», «FRITTO»): vuol dire «in parte», ma non lo dice nessuno. — fatto il 13/12
- P3 – «Unisci con»: elenco di pillole di larghezze diverse, «5 coperti» che va a capo. — fatto il 13/12
- P3 – Lettore di schermo: «Da chiamare: Acqua, Caffè» viene letto «Da chiamare: , ,» (i nomi sono pezzi separati). — fatto il 13/12

**Bar**
- P2 – Vino: «0 da fare · 24 fatte su 28 caricate · Esaurito». I 4 mancanti sono ordinati ma non ancora chiamati e non si vedono da nessuna parte. Scrivere «4 ordinati, non ancora chiamati». — fatto il 13/12
- P3 – Campo «2 / 2» davanti a «Pronto» senza parola: non si capisce che è «quanti sono pronti». — fatto il 13/12
- P3 – Cucina: senza tasto «Pronto» (lo segna l'uscita, giusto), ma la pagina non lo dice. Una riga: «Il pronto lo segna l'uscita piatti». — fatto il 13/12

**Listino** (telefono)
- P2 – Pagina di **9.000 px**: ogni piatto occupa ~320 px (4 campi e le scelte) e il suggerimento «Solo se il cameriere deve scegliere, es. Acqua…» è ripetuto sotto ogni piatto (10 volte). Dirlo una volta sola, in alto. — fatto il 13/12
- P2 – Il testo dice «i prezzi si salvano appena esci dal campo», ma sotto c'è anche «Salva prezzi menù»: non si capisce se va premuto. — fatto il 13/12
- P2 – Reparti al telefono: «↑» in prima riga e «↓» in seconda, accanto a «Rimuovi» (al computer è tutto su una riga). — fatto il 13/12
- P3 – «Bar (bar)» nell'elenco dei reparti; tasto «BAR» barrato sugli altri reparti: poco chiaro. — fatto il 13/12
- P3 – Nome e prezzo del menù senza etichetta né «€»; «Pronto entro» vuoto mostra «15» in grigio, sembra già scritto. — fatto il 13/12

**Persone e finestra del QR**
- P2 – Master al telefono: le 8 schede stanno in una fila che scorre; Bar, Listino, Persone ed Evento sono fuori schermo e si vede solo «USC…» tagliato. Due righe come al computer, o un segno che si scorre. — fatto il 13/12
- P3 – Persone al telefono: 4.700 px, 4 tasti per persona. — fatto il 15/12
- P3 – La finestra del QR non è una finestra vera: «Esc» non la chiude, il cursore resta sul tasto dietro, il lettore di schermo non la annuncia. — fatto il 15/12

**Evento e archivio**
- **P1 – Il «Totale» non torna dopo una rettifica.** Ordine 2: «tolto Torta, restituiti 3,00 €» → incassato 15 €, ma `importo` resta 18 €. Così il Totale del Riepilogo è 2.698 €, 3 € più di incassato + pagati da altri (2.564 + 131 = 2.695). Da guardare in `saveFix` (02-cassa.js, ~riga 680): l'importo ricalcolato dal menù non toglie il piatto tolto. La serata simulata non lo controlla. — fatto il 13/12
- **P1 – «Nuovo evento» non avvisa se la serata è ancora aperta.** Archiviata a metà servizio (79 piatti da chiamare, casse non contate) senza una parola. Aggiungere: «Ci sono ancora N ordini non finiti e M casse non contate». — fatto il 13/12
- P2 – Due «incassati» diversi nella stessa pagina: Riepilogo «Incassato in cassa 2.564 €» (senza offerte), Chiusura cassa «Contanti 1.521 + POS 1.104 = 2.625 €» (con le offerte 61 €). Dirlo nelle etichette. — fatto il 13/12
- P2 – Riepilogo: in alto i piatti contano le porzioni (Pizzoccheri 165), la tabella sotto conta le portate per ordine (Pizzoccheri 55 portati): stessi nomi, numeri che non c'entrano. Scrivere «porzioni» e «ordini». — fatto il 13/12
- P3 – Cifre senza punto delle migliaia (2564,00 €). — fatto il 15/12
- P3 – Serate passate: la riga mostra contanti e POS ma non totale e offerte; si può solo scaricare l'Excel o eliminare, non guardare la serata (dal telefono non comodo). — fatto il 15/12
- P3 – Dopo l'archivio «Tempi della cucina» mostra una tabella di 0 e trattini invece di «Nessun dato». — fatto il 15/12
- Nota: nella serata simulata i tempi sono tutti «meno di 1 min» (finti), quindi la tabella dei tempi non si può giudicare qui.

**Vista da computer e tablet**
- P2 – Camerieri (master, capo camerieri) al computer: una colonna sola di 640 px al centro; 20 schede = 8.800 px. Il bar usa già 3 colonne: farlo anche qui. — fatto il 13/12
- P3 – Al tablet l'intestazione con le schede è alta 173 px. — fatto il 15/12

**Notifiche push: non provate**
- Nella copia di prova non partono mai: `pushPronto()` (12-notifiche.js) richiede `https:`, e il server di prova è `http://localhost`. Vanno provate sul sito vero (giovanichef.web.app) con due telefoni (Android con Chrome e iPhone con l'app sulla schermata Home), oppure servendo la prova in https.
