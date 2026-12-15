/* Stato dell'app, ruoli, accesso, funzioni comuni */
/* la versione si cambia solo qui: la scritta in basso e la memoria del service worker (sw.js?v=…) la prendono da questo numero */
const VERSIONE=52;
document.querySelectorAll(".ver").forEach(e=>{e.textContent="Versione "+VERSIONE});
const DEFAULT_VAR=[{id:"std",nome:"Standard",prezzo:0},{id:"bimbi",nome:"Bambini",prezzo:0}];
const DEFAULT_PORT=[{id:"antipasto",nome:"Antipasto"},{id:"primo",nome:"Primo"},{id:"secondo",nome:"Secondo"},{id:"dolce",nome:"Dolce"}];
const STATO_TXT={attesa:"Non ancora chiamata",chiamata:"Chiamata, in cucina",pronta:"Pronta da portare",servita:"Servita"};
const ROLE_LBL={master:"Master",capo:"Capo camerieri",cassa:"Cassa",cameriere:"Cameriere",cucina:"Cucina",bar:"Bar",uscita:"Uscita piatti"};
const ROLE_GRP={master:"Master",capo:"Capo camerieri",cassa:"Cassa",cameriere:"Camerieri",cucina:"Cucina",bar:"Bar",uscita:"Uscita piatti"};
const ROLE_ORDER=["master","capo","cassa","cameriere","cucina","uscita","bar"];
const PIN_ROLES=["master","capo","cassa","cucina","uscita","bar"];
const ALLOWED={master:["cassa","camerieri","cucina","uscita","bar","listino","persone","evento"],uscita:["uscita"],bar:["bar"],capo:["camerieri","persone"],cassa:["cassa","listino"],cameriere:["camerieri"],cucina:["cucina"]};
const PRIMARY_ORDER=["master","cassa","cucina","uscita","bar","capo","cameriere"];
const TAB_ORDER=["cassa","camerieri","cucina","uscita","bar","listino","persone","evento"];
function rolesOf(u){if(!u)return [];const x=u.ruoli;const extra=Array.isArray(x)?x:Object.values(x||{});return [...new Set([u.ruolo,...extra].filter(Boolean))]}
function hasRole(u,r){return rolesOf(u).includes(r)}
function allowedFor(u){const st=new Set();rolesOf(u).forEach(r=>(ALLOWED[r]||[]).forEach(t=>st.add(t)));return TAB_ORDER.filter(t=>st.has(t))}
function rolesLbl(u){return rolesOf(u).map(r=>ROLE_LBL[r]).join(" + ")}
function whoLbl(){if(!S.me)return "";const f=myFila(),mr=myReps()||(typeof oFixed==="function"?oFixed():null)||bFixed();return S.me.nome+" · "+(S.me.ruolo==="cameriere"&&f?filaNome(f):rolesLbl(S.me))+(mr?" ("+mr.map(repNome).join(", ")+")":"")}
/* reparti della cucina */
const toArr=x=>(Array.isArray(x)?x:Object.values(x||{})).filter(Boolean);
function repList(){return S.reparti||[]}
function repNome(id){const r=repList().find(x=>x.id===id);return r?r.nome:""}
function portReps(p){return toArr(p&&p.reparti).filter(x=>x.r&&repList().some(r=>r.id===x.r))}
function repSnap(k){  const rs=portReps(portataCfg(k));if(!rs.length)return null;const o={};
  rs.forEach(x=>{o[x.r]={s:"chiamata",nome:repNome(x.r)};if(x.piatto)o[x.r].piatto=x.piatto});return o}
function userReps(u){return toArr(u&&u.reparti).filter(id=>repList().some(r=>r.id===id))}
function myReps(){if(!S.me||hasRole(S.me,"master")||!hasRole(S.me,"cucina"))return null;const rs=userReps(S.me).filter(r=>!barReps().includes(r));return rs.length?rs:null}
/* bar: chi ha un reparto bar assegnato in Persone vede solo quello; gli altri scelgono (Tutti = tutti i bar) */
function bFixed(){if(!S.me||hasRole(S.me,"master")||!hasRole(S.me,"bar"))return null;const rs=userReps(S.me).filter(r=>barReps().includes(r));return rs.length?rs:null}
function bScope(){const f=bFixed();if(f)return f;const bs=barReps();return S.bRep&&bs.includes(S.bRep)?[S.bRep]:bs}
/* reparti segnati «è un bar»: li vede la pagina Bar; gli altri la cucina e l'uscita */
function barReps(){return repList().filter(r=>r.bar).map(r=>r.id)}
function kitchenReps(){return repList().filter(r=>!r.bar).map(r=>r.id)}
function kScope(){const f=myReps();if(f)return f;if(S.kRep&&kitchenReps().includes(S.kRep))return [S.kRep];const k=kitchenReps();return k.length?k:null}
function partsOf(p){const done=p&&(p.stato==="pronta"||p.stato==="servita");
  return Object.entries((p&&p.rep)||{}).map(([r,v])=>({r,nome:v.nome||repNome(r)||r,piatto:v.piatto||"",ok:done||v.s==="pronta"}))}
function partsTxt(p,skip){const ps=partsOf(p);if(ps.length<2)return "";return ps.filter(x=>x.r!==skip).map(x=>`${esc(x.piatto||x.nome)} ${x.ok?"✓":"…"}`).join(" · ")}
const TAB_LBL={cassa:"Cassa",camerieri:"Camerieri",cucina:"Cucina",uscita:"Uscita",bar:"Bar",listino:"Listino",persone:"Persone",evento:"Evento"};
const CODE_ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const S={root:null,online:true,ordMap:{},prenMap:{},ordLoaded:false,varianti:DEFAULT_VAR,portate:DEFAULT_PORT,users:[],usersLoaded:false,me:null,role:null,
  qty:{},eqty:{},editOrder:null,numDirty:false,openNum:null,lastNum:null,selPren:null,loginPick:null,pending:new Set(),
  kFilt:lsGet("kfiltro")||"",seenCalls:null,seenReady:null,sound:false,audio:null,wFilter:"mie",imp:null,editUser:null,cfg:null,invite:null,joinCode:null,priv:false,srvOff:0,
  extra:[],pay:"contanti",xpay:"contanti",dpay:"contanti",scorte:{},fondo:0,contato:null,offMap:{},stockWarn:null,sqty:{},esqty:{},aspMode:"subito",newPorts:null,logMap:{},aspConfirm:null,seenBar:null,post:{},closeKey:"",file:null,joinFila:"",
  reparti:[],L:null,wTab:{},wSc:{},wNow:{},kNow:{},cambi:[],ecambi:[],cf:null,split:false,parts:[],smode:"piatti",kRep:lsGet("krep")||"",bRep:lsGet("brep")||"",oRep:lsGet("orep")||"",seenOut:null,removedQ:[],annMap:{},editLocked:false};

function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}
function norm(s){return String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim()}
function rid(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function newCode(){const a=new Uint32Array(6);try{crypto.getRandomValues(a)}catch(e){for(let i=0;i<6;i++)a[i]=Math.random()*1e9}return [...a].map(x=>CODE_ALPHA[x%CODE_ALPHA.length]).join("")}
async function hashPin(salt,pin){
  const txt=salt+":"+pin;
  try{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(txt));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
  catch(e){let h=0;for(const ch of txt){h=(h*31+ch.charCodeAt(0))|0}return "x"+h}
}
const validPin=p=>/^\d{4,6}$/.test(p);
const R=p=>S.root.child(p);
function b64e(s){return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function b64d(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return decodeURIComponent(escape(atob(s)))}
/* l'unico formato degli euro in tutta l'app: 2.564,00 € (Intl it-IT non mette il punto sotto 10.000, quindi lo forziamo) */
const fmtEur=new Intl.NumberFormat("it-IT",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:true});
const money=v=>{const p=fmtEur.formatToParts(Math.abs(v||0)),dec=(p.find(x=>x.type==="fraction")||{value:"00"}).value,
  int=p.filter(x=>x.type==="integer").map(x=>x.value).join("").replace(/\B(?=(\d{3})+(?!\d))/g,".");
  return (v<0&&(int!=="0"||dec!=="00")?"-":"")+int+","+dec+"\u00a0€"};
function parsePrice(s){const n=parseFloat(String(s==null?"":s).replace(/[€\s]/g,"").replace(",","."));return isFinite(n)&&n>=0?Math.round(n*100)/100:0}
const hasPrices=()=>S.varianti.some(v=>v.prezzo>0);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- configurazione ---------- */
const CFG_KEYS=["apiKey","authDomain","databaseURL","projectId","storageBucket","messagingSenderId","appId"];
function parseCfgText(t){const o={};let m;const re=/["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g;while((m=re.exec(t)))if(CFG_KEYS.includes(m[1]))o[m[1]]=m[2];return o}
function cfgOk(c){return c&&c.apiKey&&c.databaseURL&&c.projectId}
function shortCfg(c){const o={};["apiKey","authDomain","databaseURL","projectId","appId"].forEach(k=>{if(c[k])o[k]=c[k]});return o}
function baseUrl(){return location.origin+location.pathname}
/* codice di accesso: arriva con il link o il QR (#k=…) e resta sul telefono */
function accKey(){return lsGet("acc")||""}
const isDenied=e=>String((e&&(e.code||e.message))||"").toLowerCase().includes("permission");
function linkWith(params){
  const p=new URLSearchParams();
  if(!EMBEDDED_CONFIG&&S.cfg)p.set("cfg",b64e(JSON.stringify(shortCfg(S.cfg))));
  if(accKey())p.set("k",accKey());
  Object.entries(params||{}).forEach(([k,v])=>p.set(k,v));
  const s=p.toString();return baseUrl()+(s?"#"+s:"");
}
const hashParams=new URLSearchParams((location.hash||"").slice(1));
function loadCfg(){
  if(hashParams.get("cfg")){try{const c=JSON.parse(b64d(hashParams.get("cfg")));if(cfgOk(c)){lsSet("fbcfg",JSON.stringify(c));return c}}catch(e){}}
  if(cfgOk(EMBEDDED_CONFIG))return EMBEDDED_CONFIG;
  try{const c=JSON.parse(lsGet("fbcfg")||"null");if(cfgOk(c))return c}catch(e){}
  return null;
}
$("cfg-go").addEventListener("click",()=>{
  const c=parseCfgText($("cfg-text").value),m=$("cfg-msg");
  if(!c.apiKey||!c.projectId){m.textContent="Non trovo apiKey e projectId: copia l'intero blocco firebaseConfig.";return}
  if(!c.databaseURL){m.textContent="Manca databaseURL. Crea prima il Realtime Database, poi ricopia la configurazione dalle impostazioni del progetto.";return}
  lsSet("fbcfg",JSON.stringify(c));location.reload();
});

/* ---------- vista, ruoli, schermo acceso ---------- */
const VIEWS=["v-config","v-setup","v-login","v-join","v-finita","v-noaccess","p-cassa","p-camerieri","p-cucina","p-uscita","p-bar","p-listino","p-persone","p-evento"];
function showOnly(id){VIEWS.forEach(x=>$(x).hidden=x!==id)}
/* Sessione nel database: il telefono scrive in sessioni/<suo id> chi è, con l'impronta del PIN
   (o il gettone del cameriere). Le regole del database la accettano solo se è giusta, e da lì
   sanno il ruolo. I PIN stanno in pin/<persona>, che nessuno può leggere. */
const fdb=p=>firebase.database().ref(p);
function authUid(){try{return firebase.auth().currentUser.uid}catch(e){return ""}}
const credOf=(u,k)=>u.ruolo==="cameriere"?{t:k}:{h:k};
/* true = accettata, false = PIN sbagliato / scaduta, null = rete lenta */
async function openSess(uid,cred){const a=authUid();if(!a)return null;
  try{await Promise.race([fdb("sessioni/"+a).set({u:uid,...cred}),sleep(8000).then(()=>{throw {code:"timeout"}})]);return true}
  catch(e){return isDenied(e)?false:null}}
/* il cameriere è «entrato» finché il suo gettone c'è (il gettone sta in gettoni/, che nessuno legge) */
function sessionValid(u,k){return !!u&&!!k&&(u.ruolo==="cameriere"?!!u.entrato:true)}
const sigOf=u=>u.id+"|"+(u.salt||"")+"|"+(u.entrato||"");
/* PIN: ogni prova passa dal contatore tentativi/<persona> (le regole del database la accettano solo così).
   Dopo PIN_MAX prove sbagliate di fila la persona è bloccata per PIN_LOCK. Risponde "ok", "lento",
   {resta:n} (PIN sbagliato, n prove rimaste) oppure {min:n} (bloccato, riprova tra n minuti). */
const PIN_MAX=5,PIN_LOCK=10*60000;
const lockMin=t=>Math.max(1,Math.ceil((t+PIN_LOCK-(Date.now()+(S.srvOff||0)))/60000));
async function pinSess(uid,h){const a=authUid();if(!a)return "lento";
  const tr=fdb("tentativi/"+uid),wait=p=>Promise.race([p,sleep(8000).then(()=>{throw {code:"timeout"}})]);
  let c;try{c=(await wait(tr.once("value"))).val()||{n:0,t:0}}catch(e){return "lento"}
  if(c.n>=PIN_MAX&&Date.now()+(S.srvOff||0)<c.t+PIN_LOCK)return {min:lockMin(c.t)};
  const n=c.n>=PIN_MAX?1:(c.n||0)+1,TS=firebase.database.ServerValue.TIMESTAMP;
  try{await wait(firebase.database().ref().update({["tentativi/"+uid]:{n,t:TS},["prove/"+uid]:{h,a}}))}
  catch(e){return isDenied(e)?{min:lockMin(c.t)}:"lento"}
  const ok=await openSess(uid,{h});
  if(ok===null)return "lento";
  if(ok===false)return n>=PIN_MAX?{min:Math.ceil(PIN_LOCK/60000)}:{resta:PIN_MAX-n};
  tr.set({n:0,t:TS}).catch(()=>{});return "ok";
}
const pinMsg=r=>r.min?`Troppi PIN sbagliati: riprova tra ${r.min} minut${r.min===1?"o":"i"}.`:r.resta?`PIN sbagliato. Ancora ${r.resta} tentativ${r.resta===1?"o":"i"}, poi si blocca per 10 minuti.`:"Rete lenta: non riesco a controllare il PIN. Riprova.";
function restoreSession(){
  let s=null;try{s=JSON.parse(lsGet("sess")||"null")}catch(e){}
  const u=s&&S.users.find(x=>x.id===s.uid);
  S.me=sessionValid(u,s&&s.k)?u:null;
  /* «Nuovo evento» toglie l'ingresso a tutti i camerieri insieme: chi era entrato dal QR vede «La serata è finita», non l'accesso col PIN */
  if(!S.me&&u&&u.ruolo==="cameriere"&&!S.users.some(x=>x.ruolo==="cameriere"&&x.entrato))lsSet("finita","1");
  if(S.me&&!S._wf){S.wFilter=hasRole(S.me,"master")?"tutte":"mie";S._wf=true}
  if(!S.me&&s)lsSet("sess",null);
  if(!S.me&&S.priv)privOff();
  /* il database ricontrolla la sessione all'avvio e quando cambia il PIN (cambia il «sale») */
  if(S.me){const sig=sigOf(S.me);
    if(S.sessSig!==sig){S.sessSig=sig;const me=S.me,k=s.k;
      /* riaprire la stessa sessione non costa tentativi; su un telefono che ha perso l'accesso anonimo serve una prova di PIN */
      const viaPin=()=>pinSess(me.id,k).then(r=>r==="ok"?true:r==="lento"?null:false);
      (me.ruolo==="cameriere"?openSess(me.id,credOf(me,k)):fdb("sessioni/"+authUid()).once("value").then(x=>{const v=x.val();return v&&v.u===me.id&&v.h===k?openSess(me.id,{h:k}):viaPin()},()=>null)).then(ok=>{
        if(!S.me||S.me.id!==me.id)return;
        if(ok===false){lsSet("sess",null);S.me=null;S.sessSig=null;S.role=null;privOff();
          showBanner("La tua sessione è scaduta: accedi di nuovo.");renderGate()}
        else privOn()})}}
}
function startSession(u,k){
  S.me=u;S.sessSig=sigOf(u);lsSet("sess",JSON.stringify({uid:u.id,k}));lsSet("finita",null);
  S.role=null;S.wFilter=hasRole(u,"master")?"tutte":"mie";S.seenReady=null;$("toast").hidden=true;
  if(/sessione è scaduta|QR d'iscrizione non è più valido/.test($("banner").textContent))showBanner("");
  closeEdit();resetForm();S.lastNum=null;S.openNum=null;$("w-prev").hidden=true;$("w-num").value="";
  ["c-msg","w-msg","u-msg","l-vmsg","l-rmsg","l-pmsg","i-msg","k-stock-msg","b-stock-msg","d-msg"].forEach(id=>{$(id).textContent=""});
  $("c-last").innerHTML="";$("c-last-wrap").hidden=true;
  renderGate();scrollTo(0,0);/* dopo l'accesso si parte dall'alto, non da dove stava la lista dei nomi */
  S.seenCalls=null;S.seenBar=null;S.seenMyCalls=null;checkEvents();
  privOn();
}
let wakeLock=null;
async function keepAwake(){
  /* schermo sempre acceso per chi deve ricevere avvisi: cucina, camerieri, bar, uscita */
  if(!["cucina","camerieri","bar","uscita"].includes(S.role)){if(wakeLock){try{wakeLock.release()}catch(e){}wakeLock=null}return}
  if(wakeLock||document.visibilityState!=="visible"||!navigator.wakeLock)return;
  try{wakeLock=await navigator.wakeLock.request("screen");wakeLock.addEventListener("release",()=>{wakeLock=null})}catch(e){wakeLock=null}
}
document.addEventListener("visibilitychange",keepAwake);
document.addEventListener("click",keepAwake,{passive:true});
/* --hh = altezza vera dell'intestazione (per il master è più alta): lo scontrino sticky della cassa parte da lì; 0 = nascosta, non si scrive */
function setHh(){const hd=document.querySelector("header.top"),h=hd?Math.round(hd.getBoundingClientRect().height):0;if(h>0)document.documentElement.style.setProperty("--hh",h+"px")}
window.addEventListener("resize",setHh);window.addEventListener("orientationchange",setHh);
/* Excel (xlsx, ~900KB) e QR servono solo a master e capo camerieri: si caricano quando servono, non all'avvio di tutti.
   Il service worker li tiene comunque in memoria (sw.js, CDN), quindi dopo la prima volta funzionano anche senza rete. */
const LIBS={xlsx:["https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js","XLSX"],qr:["https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js","QRCode"]},libP={};
function needLib(k){const [url,g]=LIBS[k];if(window[g])return Promise.resolve();
  return libP[k]=libP[k]||new Promise((ok,ko)=>{const s=document.createElement("script");s.src=url;s.async=true;
    s.onload=()=>window[g]?ok():ko(new Error(k));s.onerror=()=>{s.remove();delete libP[k];ko(new Error(k))};document.head.appendChild(s)})}
/* con la libreria già pronta fn parte subito (il download resta legato al tocco); altrimenti la carica e poi parte */
function withLib(k,m,fn){if(window[LIBS[k][1]])return fn();
  m.className="msg";m.textContent="Carico il componente Excel…";
  needLib(k).then(fn,()=>{m.className="msg err";m.textContent="Non riesco a caricare il componente Excel: serve la rete la prima volta. Riprova con il campo."})}
function renderGate(){
  requestAnimationFrame(setHh);/* dopo che schede e nome sono stati mostrati o nascosti, in tutti i rami */
  if(S.noAccess){showOnly("v-noaccess");$("tabs").hidden=true;$("who").hidden=true;return}
  if(!S.root){showOnly(S.cfg?null:"v-config");$("tabs").hidden=true;$("who").hidden=true;return}
  if(!S.usersLoaded){showOnly(null);$("tabs").hidden=true;$("who").hidden=true;return}
  if(!S.users.length){showOnly("v-setup");$("tabs").hidden=true;$("who").hidden=true;return}
  if(!S.me&&lsGet("finita")==="1"){showOnly("v-finita");$("tabs").hidden=true;$("who").hidden=true;return}
  if(!S.me&&S.joinCode){showOnly("v-join");$("tabs").hidden=true;$("who").hidden=true;renderJoin();return}
  if(!S.me){showOnly("v-login");$("tabs").hidden=true;$("who").hidden=true;renderLogin();return}
  const allowed=allowedFor(S.me);
  if(!allowed.includes(S.role)){const r=lsGet("ruolo");S.role=allowed.includes(r)?r:allowed[0]}
  $("who").hidden=false;$("who-t").textContent=whoLbl();
  const tabs=$("tabs");tabs.hidden=allowed.length<2;/* linguette almeno 14px: al massimo 4 in fila (5 e 6 vanno su due righe da 3) */
  tabs.style.setProperty("--n",allowed.length<=4?allowed.length:allowed.length<=6?3:4);
  tabs.classList.toggle("many",allowed.length>4);/* al telefono: due righe con scritte un po' più strette */
  tabs.innerHTML=allowed.map(r=>`<button role="tab" data-role="${r}" aria-selected="${r===S.role}">${TAB_LBL[r]}</button>`).join("");
  {const sel=tabs.querySelector('[aria-selected="true"]');if(sel&&tabs.scrollWidth>tabs.clientWidth)tabs.scrollLeft=Math.max(0,sel.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-sel.offsetWidth)/2)}
  showOnly("p-"+S.role);
  keepAwake();
  if(S.role==="persone"){watchInvite();renderUsers();needLib("qr").catch(()=>{})}
  if(S.role==="evento")needLib("xlsx").catch(()=>{});
  if(S.role==="listino")renderListino();
  if(S.role==="cucina")renderStockEditor();
  if(S.role==="bar")renderBarStock();
  renderAll();
}
$("tabs").addEventListener("click",e=>{const b=e.target.closest("button[data-role]");if(!b)return;S.role=b.dataset.role;lsSet("ruolo",S.role);renderGate()});
$("logout").addEventListener("click",()=>{if(!armed($("logout"),"Esci davvero?"))return;$("toast").hidden=true;
  if(S.me&&S.me.ruolo==="cameriere"){lsSet("joinmode","1");S.joinCode=lsGet("joincode")||null}
  /* prima gli avvisi ad app chiusa (senza sessione le regole non lascerebbero più cancellarli), poi la sessione */
  const a=authUid(),meId=S.me&&S.me.id;
  if(a)(typeof pushTogli==="function"&&meId?pushTogli(meId,a):Promise.resolve()).finally(()=>fdb("sessioni/"+a).remove().catch(()=>{}));
  S.me=null;S.sessSig=null;lsSet("sess",null);privOff();S.loginPick=null;$("l-pin").value="";S.role=null;keepAwake();renderGate()});

/* ---------- primo avvio, accesso, iscrizione ---------- */
$("s-go").addEventListener("click",async()=>{
  const m=$("s-msg"),nome=$("s-nome").value.trim(),p=$("s-pin").value,p2=$("s-pin2").value;
  if(!nome){m.textContent="Scrivi il tuo nome.";return}
  if(!validPin(p)){m.textContent="Il PIN deve avere da 4 a 6 cifre.";return}
  if(p!==p2){m.textContent="I due PIN non coincidono.";return}
  const id=rid("u"),salt=newCode()+newCode(),h=await hashPin(salt,p);const u={id,nome,ruolo:"master",salt};
  try{await fdb("pin/"+id).set(h);
    const r=await R("config/utenti").transaction(cur=>cur?undefined:{[id]:u});
    if(!r.committed){m.textContent="Un master esiste già: accedi dalla schermata di accesso.";return}
    const ps=await pinSess(id,h);if(ps!=="ok"){m.textContent=pinMsg(ps);return}
    if(!S.users.some(x=>x.id===id))S.users=[...S.users,u];startSession(u,h);}
  catch(e){m.textContent=errText(e)}
});
function renderLogin(){
  $("l-names").innerHTML=PIN_ROLES.map(r=>{const us=S.users.filter(u=>u.ruolo===r);if(!us.length)return"";
    return `<div class="stack"><span class="label">${ROLE_GRP[r]}</span><div class="grp">${us.map(u=>`<button data-uid="${esc(u.id)}" aria-pressed="${S.loginPick===u.id}">${esc(u.nome)}</button>`).join("")}</div></div>`}).join("");
  const u=S.users.find(x=>x.id===S.loginPick);$("l-pinbox").hidden=!u;if(u)$("l-pinlabel").textContent="PIN di "+u.nome;
}
$("l-names").addEventListener("click",e=>{const b=e.target.closest("button[data-uid]");if(!b)return;S.loginPick=b.dataset.uid;$("l-msg").textContent="";$("l-pin").value="";renderLogin();$("l-pin").focus()});
async function doLogin(){
  const u=S.users.find(x=>x.id===S.loginPick);if(!u)return;
  const pp=typeof pushChiedi==="function"?pushChiedi(u):null;   /* subito, dentro il tocco */
  const h=await hashPin(u.salt,$("l-pin").value),b=$("l-go");b.disabled=true;$("l-msg").textContent="";
  const r=await pinSess(u.id,h);b.disabled=false;
  if(r!=="ok"){$("l-msg").textContent=pinMsg(r);if(r!=="lento")$("l-pin").value="";return}
  $("l-pin").value="";S.loginPick=null;startSession(u,h);
  if(typeof pushAuto==="function")pushAuto(u,pp);
}
$("l-go").addEventListener("click",doLogin);
$("l-pin").addEventListener("keydown",e=>{if(e.key==="Enter")doLogin()});
/* il codice d'iscrizione non si legge: il telefono lo scrive in iscritti/<suo id> e il database lo accetta solo se è giusto.
   true = giusto, false = sbagliato o cambiato, null = rete lenta */
async function checkJoin(code){const a=authUid();if(!a||!code)return code?null:false;
  try{await Promise.race([fdb("iscritti/"+a).set(code),sleep(8000).then(()=>{throw {code:"timeout"}})]);return true}
  catch(e){return isDenied(e)?false:null}}
async function loginCode(code){
  code=String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");const m=$("l-code-msg");
  const ok=code?await checkJoin(code):false;
  if(ok===null){m.textContent="Rete lenta: non riesco a controllare il codice. Riprova.";return}
  if(!ok){m.textContent="Codice non valido. Chiedi al capo camerieri il QR d'iscrizione.";return}
  $("l-code").value="";m.textContent="";S.joinCode=code;lsSet("joincode",code);renderGate();
}
$("l-code-go").addEventListener("click",()=>loginCode($("l-code").value));
$("l-code").addEventListener("keydown",e=>{if(e.key==="Enter")loginCode($("l-code").value)});
/* il gettone del cameriere resta sul suo telefono: se c'è e lui risulta entrato, è (probabilmente) questo telefono */
function myTok(u){return !!u&&!!u.entrato&&!!lsGet("wtok:"+u.id)}
function renderJoin(){
  const box=$("j-list");
  if(S.ingressiChiusi){box.innerHTML='<div class="empty">Ingressi chiusi. Chiedi al capo camerieri.</div>';return}
  const ws=S.users.filter(u=>u.ruolo==="cameriere");
  if(!ws.length){box.innerHTML='<div class="empty">Nessun cameriere in elenco. Chiedi al capo camerieri.</div>';return}
  const groups=[...fileList().map(f=>({nome:f.nome,us:ws.filter(u=>u.fila===f.id)})),{nome:"Senza fila",us:ws.filter(u=>!fileList().some(f=>f.id===u.fila))}].filter(g=>g.us.length);
  box.innerHTML=groups.map(g=>`<div class="stack"><span class="label">${esc(g.nome)}</span><div class="grp">${g.us.sort((a,b)=>a.nome.localeCompare(b.nome)).map(u=>{const busy=!!u.entrato&&!myTok(u);
    return `<button data-juid="${esc(u.id)}" ${busy?"disabled":""}>${esc(u.nome)}${busy?" · in uso":""}</button>`}).join("")}</div></div>`).join("")
    /* basta un nome «in uso» per dire come sbloccarlo: «Libera» è nella scheda Camerieri del capo (e Persone del master) */
    +(ws.some(u=>!!u.entrato&&!myTok(u))?'<p class="hint">Il tuo nome è «in uso»? Chiedi al capo camerieri di toccare «Libera» accanto al tuo nome.</p>':"");
}
$("f-pin").addEventListener("click",()=>{lsSet("finita",null);renderGate()});
$("j-pin").addEventListener("click",()=>{lsSet("joinmode",null);lsSet("joincode",null);S.joinCode=null;renderGate()});
$("j-list").addEventListener("click",async e=>{
  const b=e.target.closest("button[data-juid]");if(!b||b.disabled)return;const m=$("j-msg");m.textContent="";
  if(S.ingressiChiusi){renderGate();return}
  const u=S.users.find(x=>x.id===b.dataset.juid);if(!u)return;
  const pp=typeof pushChiedi==="function"?pushChiedi(u):null;   /* subito, dentro il tocco */
  const auto=()=>{if(typeof pushAuto==="function")pushAuto(u,pp)};
  b.disabled=true;
  if(myTok(u)){const k=lsGet("wtok:"+u.id),ok=await openSess(u.id,{t:k});
    if(ok!==false){S.joinCode=null;startSession(u,k);auto();return}
    lsSet("wtok:"+u.id,null);m.textContent=`${u.nome} è già in uso su un altro telefono. Chiedi al capo camerieri.`;renderJoin();return}
  /* gettone e «entrato» insieme: le regole li accettano solo col codice d'iscrizione giusto, a ingressi aperti, se nessuno è già entrato */
  const tok=newCode()+newCode()+newCode(),st=rid("e");
  try{await firebase.database().ref().update({["gettoni/"+u.id]:tok,["ev/config/utenti/"+u.id+"/entrato"]:st})}
  catch(err){if(!isDenied(err)){m.textContent=errText(err);b.disabled=false;return}
    const ent=await R("config/utenti/"+u.id+"/entrato").once("value").then(s=>s.val(),()=>null);
    if(ent)m.textContent=`${u.nome} è già in uso su un altro telefono. Chiedi al capo camerieri.`;
    else if(S.ingressiChiusi)m.textContent="Ingressi chiusi. Chiedi al capo camerieri.";
    else{S.joinCode=null;lsSet("joincode",null);showBanner("Questo QR d'iscrizione non è più valido. Chiedi al capo camerieri quello nuovo.");renderGate();return}
    renderJoin();return}
  lsSet("wtok:"+u.id,tok);await openSess(u.id,{t:tok});S.joinCode=null;const me={...u,entrato:st};S.users=S.users.map(x=>x.id===u.id?me:x);startSession(me,tok);auto()
});

/* ---------- helpers ---------- */
function ordersArr(){return Object.values(S.ordMap)}
function prensArr(){return Object.values(S.prenMap)}
function orderByNum(n){return S.ordMap[n]}
function righe(o){const r=o&&o.righe;return (Array.isArray(r)?r:Object.values(r||{})).filter(Boolean)}
function righeChips(rr){return (rr||[]).map(r=>`<span class="chip">${r.qta} ${esc(r.nome)}</span>`).join("")}
function cop(rr){return (rr||[]).reduce((a,r)=>a+(r.qta||0),0)}
/* numero con il nome al singolare o al plurale: plur(1,"coperto","coperti") = «1 coperto» */
function plur(n,uno,tanti){return n+" "+(n===1?uno:tanti)}
/* persone di un ordine o di una prenotazione: i coperti scritti in cassa; gli ordini vecchi (senza) contano i menù */
function copOf(o){const c=o&&o.coperti;return typeof c==="number"&&c>=0?c:cop(righe(o))}
/* campo Coperti: solo cifre; vuoto = null */
function copParse(v){const s=String(v==null?"":v).replace(/\D/g,"");return s===""?null:parseInt(s,10)}
/* ora d'arrivo e minuti passati, su una riga: «20:15 · 12 min» */
function clockAgo(t){if(!t)return"";const d=new Date(t);return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")} · ${ago(t)}`}
/* storico in fondo alla pagina (cassa, cucina, bar, uscita): tasto viola che apre l'elenco */
function histBox(p,count,summary,rows,title){const box=$(p+"-histbox");if(!box)return;box.hidden=!count;const list=$(p+"-hist");if(!count){list.innerHTML="";list.dataset.h="";return}
  S.hist=S.hist||{};const show=!!S.hist[p];$(p+"-histbtn").setAttribute("aria-expanded",String(show));list.hidden=!show;
  $(p+"-histbtn").innerHTML=`<span>${title||"Storico"}</span><small>${summary}</small><span class="chev" aria-hidden="true">${show?"▴":"▾"}</span>`;
  if(!show)return;const html=rows();if(list.dataset.h!==html){list.innerHTML=html;list.dataset.h=html}}
document.addEventListener("click",e=>{const b=e.target.closest("button.histbtn[data-hist]");if(!b)return;S.hist=S.hist||{};S.hist[b.dataset.hist]=!S.hist[b.dataset.hist];renderAll()});
function ago(t){if(!t)return"";const m=Math.floor((Date.now()-t)/60000);return m<1?"adesso":m+" min"}
function errText(e){
  const c=String((e&&e.code)||"");
  if(c.includes("permission"))return "Il database ha rifiutato la scrittura: controlla le regole e che l'accesso Anonimo sia attivo in Firebase.";
  return "Operazione non riuscita: controlla la connessione e riprova.";
}
function setConn(cls,t,strip){$("conn").className="conn "+cls;$("conn-t").textContent=t;const o=$("offline");o.hidden=!strip;o.textContent=strip||""}
function nextNum(){let m=0;ordersArr().forEach(o=>{if(o.numero>m)m=o.numero});Object.keys(S.annMap).forEach(k=>{const v=Number(k);if(v>m)m=v});return m+1}
function showBanner(t){$("banner").textContent=t;$("banner").hidden=!t}
const myName=()=>S.me?S.me.nome:"";
function nameOf(id,fallback){const u=id&&S.users.find(x=>x.id===id);return u?u.nome:(fallback||"")}
let toastT=null;
let toastAct=null,toastOpen=null;
function toast(t,opts){const el=$("toast");opts=opts||{};toastAct=opts.action||null;toastOpen=opts.open!=null?opts.open:null;
  el.innerHTML=`<span>${esc(t)}</span>${toastAct?`<button class="tbtn" id="toast-act">${esc(toastAct.label)}</button>`:toastOpen!=null?'<span class="tbtn">Apri</span>':""}`;
  el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},opts.ms||6000)}
$("toast").addEventListener("click",e=>{const el=$("toast");el.hidden=true;
  if(e.target.id==="toast-act"&&toastAct){toastAct.fn();return}
  });

/* portate */
/* un piatto chiamato in più volte: la chiave «piatto~2» è la seconda volta, «piatto~3» la terza */
/* campo con il numero da chiamare (camerieri) o da segnare pronto (cucina, bar, uscita): «3 di 20» */
function qtyField(kind,key,x,q,label,vis){return `<span class="qtyf">${vis?`<span class="qtylb" aria-hidden="true">${esc(vis)}</span>`:""}<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="3" class="qtyin" data-${kind}="${key}" value="${x}" aria-label="${esc(label)} (su ${q})"><span class="qtyof">/ ${q}</span></span>`}
function kBase(k){return String(k).split("~")[0]}
function kRound(k){const m=/~(\d+)$/.exec(String(k));return m?+m[1]:1}
function portataCfg(k){const b=kBase(k);return S.portate.find(p=>p.id===b)}
function applies(p,vid){return !p||!Array.isArray(p.menu)||p.menu.includes(vid)}
function coursesFor(rr,ss,xx,cc){const f={righe:rr,singoli:ss||[],cambi:cc||[]},out={};S.portate.forEach((p,i)=>{if(cop(righeFor(f,p.id))>0)out[p.id]={stato:"attesa",t:0,nome:p.nome,ord:i}});return out}
/* cambi nel menù di un ordine: [{m:menù, da:piatto, a:piatto, q, dn, an}]. Il prezzo resta quello del menù. */
function cambi(o){return toArr(o&&o.cambi).filter(c=>c&&c.q>0)}
function piattoNome(id,fb){const p=portataCfg(id);return p?p.nome:(fb||id)}
/* un cambio senza piatto nuovo (a:"") vuol dire «senza»: il piatto si toglie dal menù */
function cambioTxt(c){return c.a?`${c.q} ${piattoNome(c.da,c.dn)} → ${piattoNome(c.a,c.an)}`:`${c.q} senza ${piattoNome(c.da,c.dn)}${c.s>0?` (−${money(r2(c.s*c.q))})`:""}`}
/* quanto si scala dal menù per i piatti tolti con «Scala» */
/* prezzo dei menù meno lo sconto dei cambi («Scala»), come in bill() */
function menuNetto(rr,cc){const m=importo(rr);return r2(m-Math.min(m,scontoCambi(cc)))}
function scontoCambi(cc){return r2((cc||[]).reduce((a,c)=>a+(!c.a&&c.s>0?c.s*c.q:0),0))}
function cambiTxt(cc){return cc.map(cambioTxt).join(", ")}
function cambiChips(cc){return cc.map(c=>`<span class="chip">${esc(cambioTxt(c))}</span>`).join("")}
/* tiene solo i cambi ancora possibili con queste quantità di menù */
function clampCambi(cc,qty){const used={};return (cc||[]).map(c=>{const k=c.m+"|"+c.da,left=Math.max(0,(qty[c.m]||0)-(used[k]||0)),q=Math.min(c.q,left);used[k]=(used[k]||0)+q;return {...c,q}})
  .filter(c=>c.q>0&&(c.a===""||portataCfg(c.a))&&applies(portataCfg(c.da),c.m))}
/* scelte di un piatto (es. Acqua: Naturale, Frizzante): il cameriere divide le quantità quando chiama */
function scelteOf(k){const p=portataCfg(k),s=toArr(p&&p.scelte).map(String).filter(Boolean);return s.length>1?s:[]}
function scDefault(o,k){const s=scelteOf(k),n=cop(righeFor(o,k));return s.length?s.map((x,i)=>({n:x,q:i?0:n})):null}
/* scelte una per riga (schede di cucina, bar e uscita) */
function scLines(p){return toArr(p&&p.sc).filter(x=>x&&x.q>0).map(x=>`<span class="scl">${x.q} ${esc(x.n)}</span>`).join("")}
function scTxt(p){return toArr(p&&p.sc).filter(x=>x&&x.q>0).map(x=>`${x.q} ${x.n}`).join(" · ")}
function orderCourses(o){
  const ps=o.portate||{};
  return Object.keys(ps).map(k=>{const c=portataCfg(k);const idx=S.portate.indexOf(c),rn=kRound(k);return {k,l:(c&&c.nome)||ps[k].nome||k,ord:(idx<0?100+(ps[k].ord||0):idx)+(rn-1)/100,p:ps[k]}}).sort((a,b)=>a.ord-b.ord);
}
function singoli(o){const r=o&&o.singoli;return (Array.isArray(r)?r:Object.values(r||{})).filter(Boolean)}
/* o.dopo = {"piatto~2": quanti, ...}: quelli tenuti per dopo; la prima volta prende il resto (almeno 1) */
function righeFor(o,k){const b=kBase(k),full=righeAll(o,b),D=(o&&o.dopo)||{};
  const ks=Object.keys(D).filter(x=>kBase(x)===b&&D[x]>0).sort((x,y)=>kRound(x)-kRound(y));if(!ks.length)return k===b?full:[];
  const units=[];full.forEach(r=>{for(let i=0;i<r.qta;i++)units.push(r)});
  const share={};let end=units.length;
  ks.slice().reverse().forEach(x=>{const d=Math.min(D[x],Math.max(0,end-1));share[x]=units.slice(end-d,end);end-=d});share[b]=units.slice(0,end);
  const by=new Map();(share[k]||[]).forEach(r=>{const g=by.get(r.id);if(g)g.qta++;else by.set(r.id,{...r,qta:1})});return [...by.values()]}
function righeAll(o,k){
  const p=portataCfg(k),cc=cambi(o),menuN=id=>(righe(o).find(r=>r.id===id)||{}).nome||"Menù";
  const base=righe(o).filter(r=>applies(p,r.id)).map(r=>{const out=cc.filter(c=>c.m===r.id&&c.da===k).reduce((a,c)=>a+c.q,0);return out?{...r,qta:r.qta-out}:r}).filter(r=>r.qta>0);
  return [...base,...cc.filter(c=>c.a===k).map(c=>({id:"c-"+c.m+"-"+c.da,nome:`${menuN(c.m)} · al posto di ${piattoNome(c.da,c.dn)}`,qta:c.q})),...singoli(o).filter(s=>s.pid===k).map(s=>({id:"s-"+s.pid+s.k,nome:s.k==="b"?"singola bambini":"singola",qta:s.qta}))]}
function stOf(o,k){return (o.portate&&o.portate[k]&&o.portate[k].stato)||"attesa"}
function buildRighe(qty){return S.varianti.map(v=>({id:v.id,nome:v.nome,qta:qty[v.id]||0,prezzo:v.prezzo||0})).filter(r=>r.qta>0)}
function singlesList(){return S.portate.flatMap(p=>[p.prezzo>0?{id:p.id+"|a",pid:p.id,k:"a",nome:p.nome,prezzo:p.prezzo}:null,p.prezzoBimbi>0?{id:p.id+"|b",pid:p.id,k:"b",nome:p.nome+" bambini",prezzo:p.prezzoBimbi}:null]).filter(Boolean)}
function buildSingoli(sq){return singlesList().map(i=>({pid:i.pid,k:i.k,nome:i.nome,qta:sq[i.id]||0,prezzo:i.prezzo})).filter(r=>r.qta>0)}
/* nell'ordine: gli extra senza reparto sono del bar */
function extras(o){const r=o&&o.extra;return (Array.isArray(r)?r:Object.values(r||{})).filter(Boolean)}
const importo=rr=>Math.round(rr.reduce((a,r)=>a+r.qta*(r.prezzo||0),0)*100)/100;
const r2=v=>Math.round(v*100)/100;
function bill(qty,xq,sq,cc){const rr=buildRighe(qty),xx=[],ss=buildSingoli(sq||{}),sconto=Math.min(importo(rr),scontoCambi(cc)),menu=r2(importo(rr)-sconto),ext=importo(xx),sing=importo(ss);
  return {rr,xx,ss,cc:cc||[],sconto,menu,ext,sing,tot:r2(menu+ext+sing),due:r2(menu+ext+sing),cop:cop(rr)}}
function singChips(ss){return (ss||[]).map(r=>`<span class="chip">${r.qta} ${esc(r.nome)}${r.k!=="b"?" (da solo)":""}</span>`).join("")}
/* porzioni */
const PORT_COLORS=["#0f766e","#b45309","#7c3aed","#be123c","#1d4ed8","#4d7c0f","#a21caf","#0e7490"];
/* colori per reparto: ogni piatto prende il colore del suo reparto (cucina, uscita, bar, cameriere) */
function repColor(rid){const i=repList().findIndex(r=>r.id===rid);const r=repList()[i];return (r&&r.colore)||PORT_COLORS[(i<0?0:i)%PORT_COLORS.length]}
/* scheda colorata come la portata (se i piatti hanno tutti lo stesso colore); altrimenti ogni riga ha il suo */
function tintCls(ks){const u=[...new Set(ks.map(portColor))];return u.length===1?{c:" tint",s:` style="${pcVars(u[0])}"`}:{c:" mixed",s:""}}
/* tema scuro: il colore scelto nel Listino resta quello, ma al buio si schiarisce verso il bianco finché il testo
   arriva a contrasto 4,5 su tutti i fondi scuri dove compare (anche la riga tinta col 16% del colore stesso) */
const DARK_BGS=["#17201c","#0e1412","#212b27","#3a2a0d","#13301d","#3a1513"];
function hexRgb(h){h=String(h||"").trim().replace("#","");if(h.length===3)h=h.replace(/./g,"$&$&");const n=parseInt(h,16);return isNaN(n)||h.length!==6?null:[n>>16&255,n>>8&255,n&255]}
function relLum(c){const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])}
function contrastRgb(a,b){const x=relLum(a),y=relLum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const mixRgb=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t));
const _darkInk={};
function darkInk(hex){if(_darkInk[hex])return _darkInk[hex];const c=hexRgb(hex);if(!c)return hex;const W=[255,255,255],sf=hexRgb(DARK_BGS[0]);let d=c;
  for(let t=0;t<=1.0001;t+=.05){d=mixRgb(c,W,t);const bgs=[...DARK_BGS.map(hexRgb),mixRgb(sf,d,.16)];if(bgs.every(b=>contrastRgb(d,b)>=4.6))break}
  return _darkInk[hex]="#"+d.map(v=>v.toString(16).padStart(2,"0")).join("")}
/* variabili del colore: --pcl col tema chiaro, --pcd col tema scuro; il CSS sceglie quale diventa --pc */
function pcVars(hex){return `--pcl:${hex};--pcd:${darkInk(hex)}`}
function pcv(pid){return pcVars(portColor(pid))}
function portColor(pid){const b=kBase(pid),i=S.portate.findIndex(p=>p.id===b);const p=S.portate[i];if(p&&p.rep)return repColor(p.rep);return (p&&p.colore)||PORT_COLORS[(i<0?0:i)%PORT_COLORS.length]}
function usedFor(pid){return ordersArr().reduce((a,o)=>a+(Object.keys(o.portate||{}).some(k=>kBase(k)===pid)?cop(righeAll(o,pid)):0),0)}
function stockLeft(pid){const lim=S.scorte[pid];return (lim==null||lim==="")?null:lim-usedFor(pid)}
function leftTxt(l){return l<=0?"esaurito":l===1?"resta 1":"restano "+l}
function isLocked(o){return !!o&&(!!o.cameriereId||orderCourses(o).some(c=>(c.p.stato||"attesa")!=="attesa"))}
const LOCK_MSG=n=>{const o=orderByNum(n),w=o&&o.cameriereId?nameOf(o.cameriereId,o.cameriere):"";
  return `L'ordine ${n} ${w?`l'ha già preso il cameriere ${w}`:"è già in cucina o al bar"}: non si può più modificare. Per aggiungere qualcosa crea un nuovo ordine. Solo il master può annullarlo.`};
function orderDesc(rr,ss,xx,cc){return ([...(rr||[]).map(r=>`${r.qta} ${r.nome}`),...(ss||[]).map(s=>`${s.qta} ${s.nome}`),...(xx||[]).map(x=>`${x.qta} ${x.nome}`)].join(", ")||"vuoto")+((cc||[]).length?` (cambi: ${cambiTxt(cc)})`:"")}
async function burnOrder(n,o,back,how){
  await R("annullati/"+n).set({n,t:Date.now(),da:myName(),daId:S.me?S.me.id:"",nome:o.nome||"",restituiti:back,partito:isLocked(o)});
  await R("ordini/"+n).remove();
  if(typeof avvisaCamerieri==="function")avvisaCamerieri("annullato",[{n,o}]);
  if(o.prenotazione){const p=S.prenMap[o.prenotazione],k="n"+n;
    if(p&&prenArr(p)[k]){const arr={...prenArr(p)};delete arr[k];const ns=prenNums({arr});
      R("prenotazioni/"+o.prenotazione).update({["arr/"+k]:null,stato:prenStato(p,arr),ordine:ns.length?ns[ns.length-1]:0}).catch(()=>{})}
    else R("prenotazioni/"+o.prenotazione).update({stato:"attesa",ordine:0}).catch(()=>{})}
  logChange(`Ordine ${n}${o.nome?" ("+o.nome+")":""} annullato${how?" "+how:""}: ${orderDesc(righe(o),singoli(o),extras(o))}${back>0?` · restituiti ${money(back)}`:""}`);
}
/* «tocca di nuovo»: il primo tocco resta valido 4 secondi anche se nel frattempo la pagina si ridisegna */
const armSig=btn=>Object.entries(btn.dataset).filter(([k])=>k!=="armed"&&k!=="label").map(([k,v])=>k+"="+v).join("&");
const CONFIRM_GAP=600;
function armed(btn,label){
  const sig=armSig(btn),live=S.arm&&S.arm.sig===sig&&Date.now()<S.arm.until;
  /* un doppio tocco veloce non conferma: il secondo tocco vale solo dopo CONFIRM_GAP ms */
  if((live||btn.dataset.armed==="1")&&S.arm&&Date.now()-S.arm.at<CONFIRM_GAP)return false;
  const disarm=()=>{btn.dataset.armed="";btn.textContent=btn.dataset.label||btn.textContent;btn.classList.remove("solid");clearTimeout(btn._armT)};
  if(btn.dataset.armed==="1"||live){S.arm=null;if(btn.dataset.armed==="1")disarm();return true}
  btn.dataset.label=btn.textContent;btn.dataset.armed="1";btn.textContent=label||"Sicuro? Tocca di nuovo";btn.classList.add("solid");
  S.arm={sig,at:Date.now(),until:Date.now()+4000,label:btn.textContent};
  btn._armT=setTimeout(()=>{if(btn.isConnected&&btn.dataset.armed==="1")disarm()},4000);
  return false;
}
/* dopo un ridisegno il tasto toccato una volta torna a dire «Non pronto?» */
function armBack(){const a=S.arm;if(!a)return;if(Date.now()>=a.until){S.arm=null;return}
  const b=[...document.querySelectorAll("button")].find(x=>x.dataset.armed!=="1"&&Object.keys(x.dataset).length&&armSig(x)===a.sig);if(!b)return;
  b.dataset.label=b.textContent;b.dataset.armed="1";b.textContent=a.label;b.classList.add("solid");
  b._armT=setTimeout(()=>{if(b.isConnected&&b.dataset.armed==="1"){b.dataset.armed="";b.textContent=b.dataset.label;b.classList.remove("solid")}},a.until-Date.now())}
/* tempo massimo di preparazione del piatto (Listino, «Pronto entro»); vuoto = 15 minuti */
const MIN_DEF=15;
function maxMin(pid){const p=portataCfg(pid);return p&&p.min>0?p.min:MIN_DEF}
function isLate(pid,t){return !!t&&Date.now()-t>maxMin(pid)*60000}
function stockCls(left){return left==null?"":left<=0?"out":left<=10?"low":""}

