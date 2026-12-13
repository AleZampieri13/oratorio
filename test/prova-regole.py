"""Prova le regole del database (database.rules.json) sull'emulatore di Firebase, caso per caso.

Uso:  firebase emulators:start --only database,auth      (in un'altra finestra)
      py test\\prova-regole.py

Cancella e riempie il database dell'emulatore (non tocca quello vero). Stampa «ok» o «NON OK» per ogni caso.
"""
import json, sys, urllib.request, urllib.error

NS = "giovanichef-65d46-default-rtdb"
DB = "http://127.0.0.1:9100"
AUTH = "http://127.0.0.1:9199/identitytoolkit.googleapis.com/v1/accounts:signUp?key=prova"
KEY = "EMULATORECODICEPROVA2026"
TS = {".sv": "timestamp"}
fails = []


def req(method, path, body=None, token=None, admin=False):
    url = f"{DB}/{path.strip('/')}.json?ns={NS}" + (f"&auth={token}" if token else "")
    r = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode())
    if admin:
        r.add_header("Authorization", "Bearer owner")
    try:
        with urllib.request.urlopen(r) as resp:
            return "ok", json.loads(resp.read() or b"null")
    except urllib.error.HTTPError as e:
        return ("no" if e.code in (401, 403) else f"err{e.code}"), e.read().decode()[:200]


def check(desc, got, exp):
    good = got == exp
    print(("  ok      " if good else "  NON OK  ") + desc + ("" if good else f"  (atteso {exp}, avuto {got})"))
    if not good:
        fails.append(desc)


class Tel:
    """un telefono: accesso anonimo e codice di accesso del link"""
    def __init__(self, accesso=True):
        r = urllib.request.Request(AUTH, method="POST", data=b'{"returnSecureToken":true}', headers={"Content-Type": "application/json"})
        d = json.loads(urllib.request.urlopen(r).read())
        self.tok, self.uid = d["idToken"], d["localId"]
        if accesso:
            assert self.put(f"accessi/{self.uid}", KEY) == "ok"

    def get(self, p): return req("GET", p, token=self.tok)[0]
    def put(self, p, v): return req("PUT", p, v, token=self.tok)[0]
    def patch(self, p, v): return req("PATCH", p, v, token=self.tok)[0]
    def rm(self, p): return req("DELETE", p, token=self.tok)[0]

    def prova_pin(self, persona, h):
        """una prova di PIN come fa l'app: tentativo +1 e impronta provata, poi la sessione"""
        cur = req("GET", f"tentativi/{persona}", admin=True)[1] or {"n": 0}
        n = 1 if cur["n"] >= 5 else cur["n"] + 1
        w = self.patch("", {f"tentativi/{persona}": {"n": n, "t": TS}, f"prove/{persona}": {"h": h, "a": self.uid}})
        if w != "ok":
            return "bloccato"
        return self.put(f"sessioni/{self.uid}", {"u": persona, "h": h})

    def entra(self, persona, h):
        r = self.prova_pin(persona, h)
        if r == "ok":
            self.put(f"tentativi/{persona}", {"n": 0, "t": TS})
        return r


def utente(i, ruolo, **x): return {"id": i, "nome": i, "ruolo": ruolo, "salt": "s", **x}


req("PUT", "", {
    "segreto": KEY,
    "pin": {"m1": "HM", "c1": "HC", "k1": "HK", "capo1": "HCAPO"},
    "ev": {"config": {"utenti": {"m1": utente("m1", "master"), "c1": utente("c1", "cassa"), "k1": utente("k1", "cucina"),
                                 "capo1": utente("capo1", "capo"), "w1": utente("w1", "cameriere"), "w2": utente("w2", "cameriere"),
                                 "w3": utente("w3", "cameriere")},
                      "iscrizione": "ABCDEF", "listino": {"x": 1}},
           "ordini": {"1": {"numero": 1, "importo": 10, "incassato": 10, "pagamenti": [{"i": 10, "m": "contanti"}],
                            "portate": {"p1": {"stato": "attesa", "t": 0}}}},
           "log": {"l1": {"id": "l1", "t": 1, "chi": "x", "cosa": "prima riga"}}},
}, admin=True)

print("Accesso col PIN e sessioni")
master, cassa, cucina, capo = Tel(), Tel(), Tel(), Tel()
check("il master entra col PIN giusto", master.entra("m1", "HM"), "ok")
check("la cassa entra col PIN giusto", cassa.entra("c1", "HC"), "ok")
check("la cucina entra col PIN giusto", cucina.entra("k1", "HK"), "ok")
check("il capo camerieri entra col PIN giusto", capo.entra("capo1", "HCAPO"), "ok")
check("riaprire la stessa sessione (ricarica) non serve una prova", master.put(f"sessioni/{master.uid}", {"u": "m1", "h": "HM"}), "ok")
check("il contatore torna a 0 dopo l'accesso", req("GET", "tentativi/m1/n", admin=True)[1], 0)

print("S1 · senza sessione si legge solo l'elenco delle persone")
t = Tel()
check("senza sessione: elenco persone leggibile", t.get("ev/config/utenti"), "ok")
check("senza sessione: codice d'iscrizione NON leggibile", t.get("ev/config/iscrizione"), "no")
check("senza sessione: ordini NON leggibili", t.get("ev/ordini"), "no")
check("senza sessione: listino NON leggibile", t.get("ev/config/listino"), "no")
check("senza sessione: tutto ev/ NON leggibile", t.get("ev"), "no")
check("senza sessione: gettoni NON leggibili", t.get("gettoni"), "no")
check("senza sessione: tentativi leggibili (per «riprova tra N minuti»)", t.get("tentativi/m1"), "ok")
check("senza sessione: impronte provate NON leggibili", t.get("prove/m1"), "no")
check("senza codice di accesso: nemmeno l'elenco persone", Tel(accesso=False).get("ev/config/utenti"), "no")
check("master: legge il codice d'iscrizione", master.get("ev/config/iscrizione"), "ok")
check("capo: legge il codice d'iscrizione", capo.get("ev/config/iscrizione"), "ok")
check("cassa: NON legge il codice d'iscrizione", cassa.get("ev/config/iscrizione"), "no")
check("master: NON legge i gettoni", master.get("gettoni"), "no")
check("cassa: legge gli ordini", cassa.get("ev/ordini"), "ok")

print("S2 · gettone del cameriere solo col codice d'iscrizione giusto")
w = Tel()
G1 = "GETTONEW1XXXXXXXXX"
check("senza iscrizione: gettone rifiutato", w.patch("", {"gettoni/w1": G1, "ev/config/utenti/w1/entrato": "e1"}), "no")
check("codice d'iscrizione sbagliato: rifiutato", w.put(f"iscritti/{w.uid}", "SBAGLI"), "no")
check("codice d'iscrizione giusto: accettato", w.put(f"iscritti/{w.uid}", "ABCDEF"), "ok")
check("gettone senza «entrato»: rifiutato", w.put("gettoni/w1", G1), "no")
check("«entrato» senza gettone: rifiutato", w.put("ev/config/utenti/w1/entrato", "e1"), "no")
check("gettone troppo corto: rifiutato", w.patch("", {"gettoni/w1": "CORTO", "ev/config/utenti/w1/entrato": "e1"}), "no")
check("gettone per chi non è cameriere (cassa): rifiutato", w.patch("", {"gettoni/c1": G1, "ev/config/utenti/c1/entrato": "e1"}), "no")
check("vecchio modo (token nell'elenco persone): rifiutato", w.put("ev/config/utenti/w1/token", G1), "no")
check("gettone + «entrato» col codice giusto: accettato", w.patch("", {"gettoni/w1": G1, "ev/config/utenti/w1/entrato": "e1"}), "ok")
check("il cameriere apre la sessione col suo gettone", w.put(f"sessioni/{w.uid}", {"u": "w1", "t": G1}), "ok")
check("cameriere: legge gli ordini", w.get("ev/ordini"), "ok")
check("cameriere: NON legge il codice d'iscrizione", w.get("ev/config/iscrizione"), "no")
w2 = Tel()
w2.put(f"iscritti/{w2.uid}", "ABCDEF")
check("un altro telefono non prende un cameriere già entrato", w2.patch("", {"gettoni/w1": "ALTROGETTONEXXXXX", "ev/config/utenti/w1/entrato": "e2"}), "no")
check("gettone sbagliato: sessione rifiutata", w2.put(f"sessioni/{w2.uid}", {"u": "w1", "t": "INDOVINOXXXXXXXXX"}), "no")
check("capo chiude gli ingressi", capo.put("ev/config/ingressiChiusi", True), "ok")
check("a ingressi chiusi: gettone rifiutato", w2.patch("", {"gettoni/w2": "GETTONEW2XXXXXXXXX", "ev/config/utenti/w2/entrato": "e3"}), "no")
capo.rm("ev/config/ingressiChiusi")
check("a ingressi aperti: accettato", w2.patch("", {"gettoni/w2": "GETTONEW2XXXXXXXXX", "ev/config/utenti/w2/entrato": "e3"}), "ok")
check("capo crea un nuovo QR", capo.put("ev/config/iscrizione", "NUOVO7"), "ok")
w3 = Tel()
w3.put(f"iscritti/{w3.uid}", "ABCDEF")
check("col codice vecchio non si entra più", w3.patch("", {"gettoni/w3": "GETTONEW3XXXXXXXXX", "ev/config/utenti/w3/entrato": "e4"}), "no")
check("chi aveva il codice vecchio non lo riscrive", w3.put(f"iscritti/{w3.uid}", "ABCDEF"), "no")
check("capo «Libera» un cameriere (gettone ed entrato)", capo.patch("", {"gettoni/w2": None, "ev/config/utenti/w2/entrato": None}), "ok")
check("il cameriere liberato perde la sessione", w2.get("ev/ordini"), "no")
check("un cameriere non cancella il gettone di un altro", w.rm("gettoni/w2"), "no")

print("S3 · tentativi di PIN")
a = Tel()
check("PIN giusto senza prova registrata: rifiutato", a.put(f"sessioni/{a.uid}", {"u": "m1", "h": "HM"}), "no")
check("impronta provata senza tentativo: rifiutata", a.put("prove/m1", {"h": "HM", "a": a.uid}), "no")
check("tentativo che salta numeri: rifiutato", a.patch("", {"tentativi/m1": {"n": 3, "t": TS}, "prove/m1": {"h": "X", "a": a.uid}}), "no")
check("tentativo con un orario finto: rifiutato", a.patch("", {"tentativi/m1": {"n": 1, "t": 5}, "prove/m1": {"h": "X", "a": a.uid}}), "no")
check("azzerare il contatore senza sessione: rifiutato", a.put("tentativi/m1", {"n": 0, "t": TS}), "no")
check("prova 1 (sbagliata)", a.prova_pin("m1", "SBAGLIATO1"), "no")
check("impronta di un'altra prova non riusabile", a.put(f"sessioni/{a.uid}", {"u": "m1", "h": "HM"}), "no")
for i in range(2, 6):
    check(f"prova {i} (sbagliata)", a.prova_pin("m1", f"SBAGLIATO{i}"), "no")
check("dopo 5 prove sbagliate: bloccato", a.prova_pin("m1", "HM"), "bloccato")
check("bloccato anche da un altro telefono", Tel().prova_pin("m1", "HM"), "bloccato")
check("la sessione già aperta del master resta", master.get("ev/ordini"), "ok")
check("il blocco riguarda solo quella persona (la cassa entra)", Tel().entra("c1", "HC"), "ok")
req("PATCH", "tentativi/m1", {"t": 1}, admin=True)  # come se fossero passati i 10 minuti
check("dopo 10 minuti si riprova (PIN giusto)", a.entra("m1", "HM"), "ok")

print("S4 · importi e pagamenti solo da cassa e master")
check("cameriere: NON cambia l'importo", w.patch("ev/ordini/1", {"importo": 0}), "no")
check("cameriere: NON cambia l'incassato", w.patch("ev/ordini/1", {"incassato": 0}), "no")
check("cameriere: NON cambia i pagamenti", w.rm("ev/ordini/1/pagamenti"), "no")
check("cameriere: NON cancella un ordine", w.rm("ev/ordini/1"), "no")
check("cameriere: NON crea un ordine", w.put("ev/ordini/2", {"numero": 2, "importo": 0}), "no")
check("cameriere: NON crea portate di un ordine che non c'è", w.put("ev/ordini/3/portate/p1", {"stato": "chiamata"}), "no")
check("cameriere: chiama una portata", w.patch("ev/ordini/1", {"portate/p1/stato": "chiamata", "portate/p1/t": 5}), "ok")
check("cameriere: prende il tavolo", w.patch("ev/ordini/1", {"cameriereId": "w1", "cameriere": "w1", "fila": None, "presoT": 5}), "ok")
check("cameriere: unisce e condivide", w.patch("ev/ordini/1", {"unito": "g1", "condivisi/w2": True, "dopo/p1~2": 1}), "ok")
check("cucina: segna pronto", cucina.put("ev/ordini/1/portate/p1/stato", "pronta"), "ok")
check("cucina: NON cambia l'importo", cucina.put("ev/ordini/1/importo", 1), "no")
check("capo camerieri: NON cambia l'offerto", capo.put("ev/ordini/1/offerto", 10), "no")
check("cassa: cambia l'importo", cassa.patch("ev/ordini/1", {"importo": 12, "incassato": 12}), "ok")
check("cassa: importo non numerico rifiutato", cassa.put("ev/ordini/1/importo", "dodici"), "no")
check("cassa: crea un ordine", cassa.put("ev/ordini/2", {"numero": 2, "importo": 5, "incassato": 5}), "ok")
check("master: cambia i pagamenti", master.put("ev/ordini/2/pagamenti", [{"i": 5, "m": "pos"}]), "ok")
check("cameriere: unisce due ordini in una scrittura", w.patch("ev/ordini", {"1/unito": "g1", "2/unito": "g1"}), "ok")
check("cameriere: una scrittura con dentro un importo è rifiutata tutta", w.patch("ev/ordini", {"1/unito": "g2", "2/importo": 0}), "no")
check("...e l'unione di prima resta com'era", req("GET", "ev/ordini/1/unito", admin=True)[1], "g1")
check("cassa: riscrive l'ordine intero (Salva in Modifica)", cassa.put("ev/ordini/2", {"numero": 2, "importo": 7, "incassato": 7, "unito": "g1"}), "ok")
check("cameriere: NON riscrive l'ordine intero", w.put("ev/ordini/2", {"numero": 2, "importo": 7, "incassato": 7, "unito": None}), "no")
check("registro: il cameriere aggiunge una riga", w.put("ev/log/l2", {"id": "l2", "t": 2, "chi": "w1", "cosa": "x"}), "ok")
check("registro: il cameriere NON cambia una riga", w.put("ev/log/l1/cosa", "cambiata"), "no")
check("registro: il cameriere NON cancella una riga", w.rm("ev/log/l1"), "no")
check("registro: riga senza testo rifiutata", w.put("ev/log/l3", {"t": 3}), "no")
check("registro: il master lo svuota", master.rm("ev/log"), "ok")

print("S7 · «Nuovo evento» azzera i codici dei camerieri")
check("capo: NON cancella tutti i gettoni", capo.rm("gettoni"), "no")
NUOVO_EVENTO = {"gettoni": None, "ev/ordini": None, "ev/annullati": None, "ev/prenotazioni": None, "ev/offerte": None, "ev/log": None,
                  "ev/config/scorte": None, "ev/config/scorteBar": None, "ev/config/utenti/w1/entrato": None, "ev/config/utenti/w1/token": None,
                  "ev/config/cassa/postazioni/c1/contato": None}
check("capo: NON fa «Nuovo evento»", capo.patch("", NUOVO_EVENTO), "no")
check("...e non cancella niente", req("GET", "ev/ordini/1", admin=True)[1] is not None, True)
check("master: «Nuovo evento» in una scrittura sola", master.patch("", NUOVO_EVENTO), "ok")
check("master: cancella tutti i gettoni", master.rm("gettoni"), "ok")
check("master: toglie «entrato» a tutti", master.patch("ev/config/utenti", {"w1/entrato": None}), "ok")
check("il cameriere della serata prima non entra più", w.get("ev/ordini"), "no")
check("e non riapre la sessione col gettone vecchio", w.put(f"sessioni/{w.uid}", {"u": "w1", "t": G1}), "no")
w.put(f"iscritti/{w.uid}", "NUOVO7")
check("rientra dal QR con un gettone nuovo", w.patch("", {"gettoni/w1": "GETTONENUOVOXXXXXX", "ev/config/utenti/w1/entrato": "e9"}), "ok")

print()
print("TUTTO OK" if not fails else f"{len(fails)} NON OK")
sys.exit(1 if fails else 0)
