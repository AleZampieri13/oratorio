"""Genera database.rules.json: chi può leggere e scrivere cosa, per ruolo.

Uso:  py tools\\regole.py   (scrive database.rules.json nella cartella del progetto)

Come funziona l'accesso:
- accessi/<telefono>  = codice di accesso del link/QR  -> il telefono vede l'elenco delle persone
  (nomi, ruoli, file) per la schermata di accesso. Tutto il resto di ev/ si legge solo con una sessione.
- sessioni/<telefono> = {u: persona, h: impronta del PIN} oppure {u: cameriere, t: gettone}
  il database la accetta solo se h è uguale a pin/<persona> o t è uguale a gettoni/<cameriere>
  (pin/ e gettoni/ non li legge nessuno); da lì sa il ruolo della persona.
- PIN: ogni prova passa da tentativi/<persona> (contatore, +1 a prova) e prove/<persona> (l'impronta
  provata, illeggibile). Una sessione col PIN si apre solo se l'impronta è quella dell'ultima prova
  di quel telefono: ogni PIN provato costa un tentativo. Dopo 5 tentativi sbagliati di fila,
  la persona è bloccata per 10 minuti (le sessioni già aperte restano).
- Camerieri: iscritti/<telefono> = codice d'iscrizione del QR, accettato solo se è quello giusto
  (ev/config/iscrizione, che leggono solo master e capo). Il gettone del cameriere si scrive
  solo da un telefono iscritto col codice giusto, a ingressi aperti, insieme a utenti/<id>/entrato.
"""
import json, os

LOCK_N = 5            # tentativi di PIN di fila prima del blocco
LOCK_MS = 10 * 60000  # durata del blocco

ACC = "auth != null && root.child('accessi').child(auth.uid).val() === root.child('segreto').val()"
SS = "root.child('sessioni').child(auth.uid)"
SU = f"{SS}.child('u').val()"
UT = "root.child('ev').child('config').child('utenti')"
U = f"{UT}.child({SU})"
GT = "root.child('gettoni')"
SESS = (f"({ACC} && {SS}.child('u').isString() && ("
        f"({SS}.child('h').isString() && {SS}.child('h').val() === root.child('pin').child({SU}).val()) || "
        f"({SS}.child('t').isString() && {SS}.child('t').val() === {GT}.child({SU}).val())))")


def has(*roles):
    parts = []
    for r in roles:
        parts.append(f"{U}.child('ruolo').val() === '{r}'")
        parts += [f"{U}.child('ruoli').child('{i}').val() === '{r}'" for i in range(5)]
    return f"({SESS} && ({' || '.join(parts)}))"


ANY = f"({SESS} && {U}.child('ruolo').isString())"
MASTER = has("master")
BOSS = has("master", "capo")
CASSA = has("master", "cassa")
ISCR = "root.child('ev').child('config').child('iscrizione')"
NEW_ROOT = "newData.parent().parent()"                          # da gettoni/$id alla radice
NEW_ROOT_U = "newData.parent().parent().parent().parent().parent()"  # da ev/config/utenti/$id/entrato
TN = "data.child('n').val()"
NN = "newData.child('n').val()"
NUM = "newData.isNumber() && newData.val() > -100000 && newData.val() < 100000"
ORD_EXISTS = "root.child('ev').child('ordini').child($n).exists()"
OP = {".write": f"{ANY} && {ORD_EXISTS}"}  # campi di servizio di un ordine: li cambia chiunque abbia una sessione

rules = {
    "rules": {
        "segreto": {".read": False,
                    ".write": f"{MASTER} && newData.isString() && newData.val().length >= 20"},
        "accessi": {"$uid": {
            ".read": "auth != null && auth.uid === $uid",
            ".write": "auth != null && auth.uid === $uid && newData.val() === root.child('segreto').val()"}},
        "pin": {
            ".read": False,
            "$id": {".write": f"{ACC} && ({MASTER} || (!root.child('pin').exists() && !{UT}.exists()))"}},
        # contatore delle prove di PIN: si legge (per dire «riprova tra N minuti»), sale di 1 a prova,
        # torna a 0 solo con una sessione aperta di quella persona
        "tentativi": {"$p": {
            ".read": ACC,
            ".write": (f"{ACC} && newData.child('t').val() === now && newData.child('n').isNumber() && ("
                       f"(!data.exists() && {NN} === 1) || "
                       f"(data.exists() && {TN} < {LOCK_N} && {NN} === {TN} + 1) || "
                       f"(data.exists() && {TN} >= {LOCK_N} && now > data.child('t').val() + {LOCK_MS} && {NN} === 1) || "
                       f"({NN} === 0 && {SU} === $p && {SS}.child('h').val() === root.child('pin').child($p).val()))"),
            "n": {".validate": "newData.isNumber()"}, "t": {".validate": "newData.isNumber()"},
            "$x": {".validate": False}}},
        # l'impronta provata: si scrive solo insieme a un tentativo nuovo (stesso istante)
        "prove": {"$p": {
            ".read": False,
            ".write": (f"{ACC} && newData.child('a').val() === auth.uid && newData.child('h').isString() && "
                       f"{NEW_ROOT}.child('tentativi').child($p).child('t').val() === now && "
                       f"{NEW_ROOT}.child('tentativi').child($p).child('n').val() > 0")}},
        "sessioni": {"$uid": {
            ".read": "auth != null && auth.uid === $uid",
            ".write": (f"{ACC} && auth.uid === $uid && (!newData.exists() || (newData.child('u').isString() && ("
                       "(newData.child('h').isString() && newData.child('h').val() === root.child('pin').child(newData.child('u').val()).val() && ("
                       # riaprire la stessa sessione (ricarica della pagina) non costa tentativi
                       "(data.child('u').val() === newData.child('u').val() && data.child('h').val() === newData.child('h').val()) || "
                       "(root.child('prove').child(newData.child('u').val()).child('a').val() === auth.uid && "
                       "root.child('prove').child(newData.child('u').val()).child('h').val() === newData.child('h').val()))) || "
                       f"(newData.child('t').isString() && {UT}.child(newData.child('u').val()).child('ruolo').val() === 'cameriere' && "
                       f"newData.child('t').val() === {GT}.child(newData.child('u').val()).val()))))")}},
        # codice d'iscrizione dei camerieri: il telefono lo scrive qui e il database lo accetta solo se è giusto
        "iscritti": {"$uid": {
            ".read": "auth != null && auth.uid === $uid",
            ".write": (f"{ACC} && auth.uid === $uid && (!newData.exists() || "
                       f"({ISCR}.isString() && newData.val() === {ISCR}.val()))")}},
        # gettoni dei camerieri (il «codice personale»): non li legge nessuno
        "gettoni": {
            ".read": False,
            ".write": f"{MASTER} && !newData.exists()",   # «Nuovo evento»
            "$id": {
                ".write": (f"({ACC} && !data.exists() && newData.isString() && newData.val().length >= 12 && "
                           f"{UT}.child($id).child('ruolo').val() === 'cameriere' && {ISCR}.isString() && "
                           f"root.child('iscritti').child(auth.uid).val() === {ISCR}.val() && "
                           "root.child('ev').child('config').child('ingressiChiusi').val() !== true && "
                           f"{NEW_ROOT}.child('ev').child('config').child('utenti').child($id).child('entrato').isString()) || "
                           f"({BOSS} && !newData.exists())")}},
        # push/<persona>/<telefono> = iscrizione agli avvisi ad app chiusa (Web Push).
        # La scrive solo quel telefono, per la persona della sua sessione. Leggerle: chi ha una sessione
        # (il telefono che segna «Pronto» le manda al Worker). Cancellarle: il capo/master («Libera»)
        # tutte, e chiunque abbia una sessione la singola iscrizione che il Worker dice scaduta.
        "push": {
            ".read": ANY,
            "$p": {
                ".write": f"{BOSS} && !newData.exists()",
                "$uid": {
                    ".write": (f"({ACC} && auth.uid === $uid && {SU} === $p) || "
                               f"({ANY} && !newData.exists())"),
                    ".validate": ("newData.child('endpoint').isString() && newData.child('endpoint').val().length < 1000 && "
                                  "newData.child('keys').child('p256dh').isString() && newData.child('keys').child('auth').isString()")}}},
        "ev": {
            "config": {
                # senza sessione si legge solo quello che serve alla schermata di accesso e d'iscrizione
                "utenti": {
                    ".read": ACC,
                    # primo avvio: il primo master si crea quando non c'è nessuno
                    ".write": f"{ACC} && !data.exists()",
                    "$id": {
                        ".write": (f"{MASTER} || ({has('capo')} && (!data.exists() || data.child('ruolo').val() === 'cameriere') && "
                                   "(!newData.exists() || newData.child('ruolo').val() === 'cameriere'))"),
                        # «entrato» (non segreto) si scrive insieme al gettone, nello stesso aggiornamento
                        "entrato": {".write": (f"{ACC} && !data.exists() && newData.isString() && "
                                               f"!{GT}.child($id).exists() && {NEW_ROOT_U}.child('gettoni').child($id).isString()")}}},
                "file": {".read": ACC, ".write": BOSS},
                "ingressiChiusi": {".read": ACC, ".write": BOSS},
                "iscrizione": {".read": BOSS, ".write": BOSS,
                               ".validate": "newData.isString() && newData.val().length >= 6"},
                "listino": {".read": ANY, ".write": CASSA},
                "menu": {".read": ANY, ".write": MASTER},
                "scorte": {".read": ANY, ".write": has("master", "cassa", "cucina", "bar")},
                "cassa": {".read": ANY, ".write": MASTER},
                "$altro": {".read": ANY, ".write": MASTER}},
            "ordini": {
                ".read": ANY,
                ".write": MASTER,
                # creare, cancellare e cambiare importi e pagamenti: cassa e master.
                # Chiamate, pronto, portato, cameriere, uniti: chiunque abbia una sessione, solo su ordini che ci sono.
                "$n": {
                    ".write": CASSA,
                    **{k: OP for k in ["portate", "dopo", "fila", "cameriereId", "cameriere", "presoT", "condivisi", "unito"]},
                    **{k: {".validate": NUM} for k in ["importo", "importoMenu", "importoSingoli", "importoExtra",
                                                         "incassato", "stornato", "offerta", "offerto"]}}},
            "annullati": {".read": ANY, ".write": CASSA},
            "prenotazioni": {".read": ANY, ".write": CASSA},
            "offerte": {".read": ANY, ".write": CASSA},
            # registro: chiunque abbia una sessione aggiunge righe; cambiarle o cancellarle solo il master
            "log": {".read": ANY, ".write": MASTER,
                    "$id": {".write": f"{ANY} && !data.exists()",
                            ".validate": "newData.child('t').isNumber() && newData.child('cosa').isString()"}},
            "archivio": {".read": ANY, ".write": MASTER},
            "archivioIndice": {".read": ANY, ".write": MASTER},
            "$altro": {".read": ANY, ".write": MASTER}},
    }
}

out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "database.rules.json")
with open(out, "w", encoding="utf-8", newline="\n") as f:
    json.dump(rules, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("scritto", out, os.path.getsize(out), "byte")
