# Modifica ordine: «Già pagato» e differenza

**Perché:** in «Modifica ordine» il volontario vedeva «Da incassare» col totale intero anche se l'ordine era già pagato. Deve capire a colpo d'occhio cosa fare adesso.

**Cosa si vede (scontrino a destra, `#x-total`):**
- «Già pagato X» piccolo e grigio, solo se X > 0 (X = incassato + offerta salvati).
- Sotto, grande: «Da incassare ancora Y» / «Da restituire Z» (rosso) / «Nessuna differenza» (grigio). Se X = 0 resta «Da incassare Y» come prima.
- Differenza = stesso calcolo di `moved` in x-save: `(b.due − min(offerto, b.due) + offerta) − (incassato + offerta salvati)`.
- Contanti/POS solo se la differenza ≠ 0; etichetta «Restituisci in» quando si restituisce (scelta mia).
- Tasto: «Salva e incassa Y» / «Salva e restituisci Z» / «Salva modifiche» (scelta mia).

**Approcci:** righe dentro `#x-total` (scelto) vs riquadro separato come il resto (scartato: più ingombrante a 1280×800).

**Non cambia:** il salvataggio, il numero di versione, la Rettifica.
