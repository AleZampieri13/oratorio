/* Cassa: nuovo ordine, modifica, rettifica, annullo */
/* ---------- CASSA ---------- */
/* tasti grandi: porzioni che restano tolto quello che usa già l'ordine (in modifica solo quelle in più); null = senza limite */
function tileLeft(pid,f,base){const l=stockLeft(pid);if(l==null)return null;
  const had=base&&base.portate&&base.portate[pid]?cop(righeFor(base,pid)):0;return l-(cop(righeFor(f,pid))-had)}
function tilesHtml(list,qty,attr,f,base){
  const anyP=S.varianti.some(x=>x.prezzo>0)||S.portate.some(x=>x.prezzo>0||x.prezzoBimbi>0),sing=attr==="data-sstep"||attr==="data-esstep",boss=isBoss();
  return `<div class="ctiles">${list.map(v=>{let st="",cls="",out=false;
    if(sing){const l=tileLeft(v.pid,f,base);if(l!=null){if(l<=0){out=true;st="esaurito";cls="no"}else{st="ne restano "+l;cls="few"}}}
    else{const miss=S.portate.filter(p=>applies(p,v.id)&&stockLeft(p.id)!=null&&stockLeft(p.id)<=0).map(p=>"manca "+p.nome);if(miss.length){st=miss.join(", ");cls="no"}}
    const p=sing?S.portate.find(x=>x.id===v.pid)||{}:null,n=qty[v.id]||0;
    const pr=v.prezzo>0?`<span>${money(v.prezzo)}</span>`:anyP?`<span class="no">prezzo non impostato</span>`:"";
    return `<button type="button" class="ctile${out?" out":""}" ${attr}="${esc(v.id)}"${p&&p.rep?` style="--c:${repColor(p.rep)}"`:""}${out?` aria-disabled="true"${boss?"":" disabled"}`:""} aria-label="Aggiungi ${esc(v.nome)}${st?", "+esc(st):""}">
      <span class="ctn">${esc(v.nome)}</span>${pr||st?`<span class="ctm">${pr}${st?`<span class="${cls}">${esc(st)}</span>`:""}</span>`:""}${n>0?`<span class="ctq">${n}</span>`:""}</button>`}).join("")}</div>`;
}
function singleTilesHtml(qty,attr,f,base){
  const sl=singlesList(),pOf=i=>S.portate.find(x=>x.id===i.pid)||{};
  const key=i=>pOf(i).rep||"",groups=[...new Set(sl.map(key))];
  if(groups.length<2)return tilesHtml(sl,qty,attr,f,base);
  groups.sort((a,b)=>(a==="")-(b===""));
  return groups.map(g=>`<div class="xgroup"><span class="label cgrp" style="--c:${g?repColor(g):"var(--line)"}">${esc(repNome(g)||"Altro")}</span>${tilesHtml(sl.filter(i=>key(i)===g),qty,attr,f,base)}</div>`).join("");
}
/* ---------- pagamenti: uno solo, diviso in parti, offerto ---------- */
const PAY_LBL={contanti:"contanti",pos:"POS",offerto:"pagato da altri",misto:"contanti e POS"};
const eurIn=v=>v>0?v.toFixed(2).replace(".",","):"";
const ccC=()=>clampCambi(S.cambi,S.qty),ccX=()=>clampCambi(S.ecambi,S.eqty);
function newPart(i){return {i:i||0,m:"contanti",r:0,chi:"",sel:{}}}
/* «Per piatti»: le righe dell'ordine (menù e piatti da soli) con il prezzo di uno */
function splitLines(){const b=bill(S.qty,{},S.sqty,ccC());
  return [...b.rr.map(r=>({k:"v:"+r.id,nome:r.nome,qta:r.qta,p:r.prezzo||0})),...b.ss.map(s=>({k:"s:"+s.pid+"|"+s.k,nome:s.nome,qta:s.qta,p:s.prezzo||0})),
    ...b.cc.filter(c=>!c.a&&c.s>0).map(c=>({k:"d:"+c.m+"|"+c.da,nome:"Sconto senza "+piattoNome(c.da,c.dn),qta:c.q,p:-c.s}))]}
function assigned(k,except){return S.parts.reduce((a,p,j)=>a+(j===except?0:((p.sel||{})[k]||0)),0)}
/* importi delle parti dai piatti scelti; l'offerta libera si aggiunge alla parte 1 */
function recalcByItems(){const L=splitLines(),off=parsePrice($("c-off").value);
  S.parts.forEach((p,j)=>{p.sel=p.sel||{};L.forEach(l=>{const max=l.qta-assigned(l.k,j);if((p.sel[l.k]||0)>max)p.sel[l.k]=Math.max(0,max)});
    Object.keys(p.sel).forEach(k=>{if(!L.some(l=>l.k===k))delete p.sel[k]});
    p.i=r2(L.reduce((a,l)=>a+(p.sel[l.k]||0)*l.p,0)+(j===0?off:0))})}
function partCosa(p){const L=splitLines();return L.filter(l=>(p.sel||{})[l.k]>0).map(l=>`${p.sel[l.k]} ${l.nome}`).join(", ")}
/* parti uguali al centesimo: il resto dei centesimi va alle prime parti */
function equalParts(tot,n){const c=Math.round(tot*100),q=Math.floor(c/n),x=c-q*n;return Array.from({length:n},(_,k)=>(q+(k<x?1:0))/100)}
/* errore di un campo: messaggio rosso subito sotto il campo (non in fondo allo scontrino), bordo rosso; sparisce scrivendo nel campo */
function clearFieldErr(el){document.querySelectorAll("#p-cassa .ferr").forEach(x=>{if(!el||x.dataset.for===el.id)x.remove()});
  (el?[el]:[...document.querySelectorAll('#p-cassa [aria-invalid="true"]')]).forEach(x=>{x.removeAttribute("aria-invalid");x.classList.remove("bad")})}
function fieldErr(el,t){clearFieldErr();if(!el.id)el.id="f"+Math.random().toString(36).slice(2,8);
  const d=document.createElement("div");d.className="ferr";d.dataset.for=el.id;d.id="ferr-"+el.id;d.setAttribute("role","alert");d.textContent=t;
  (el.closest(".cbig")||el).after(d);el.classList.add("bad");el.setAttribute("aria-invalid","true");el.setAttribute("aria-describedby",d.id);el.focus();
  if(PHONE.matches)el.scrollIntoView({behavior:scrollHow(),block:"center"})}
document.addEventListener("input",e=>{const t=e.target;if(t.getAttribute&&t.getAttribute("aria-invalid")==="true")clearFieldErr(t)});
/* piano dei pagamenti dell'ordine nuovo; err = cosa manca; sel = il campo da segnare */
function payPlan(b,off){
  const due=b.due,toPay=r2(due+off);
  if(!S.split){
    if(S.pay==="offerto"){const chi=$("c-offby").value.trim();if(due>0&&!chi)return {err:"Scrivi chi paga il pasto (es. Parrocchia).",sel:"#c-offby"};
      return {pagamenti:due>0?[{i:due,m:"offerto",chi}]:[],incassato:0,offerta:0,offerto:due,offertoDa:chi,ricevuto:0,metodo:due>0?"offerto":"",money:0}}
    const ric=S.pay==="contanti"?parsePrice($("c-ric").value):0;
    if(toPay>0&&S.pay==="contanti"&&!(ric>0))return {err:"Scrivi quanto ti ha dato il cliente.",sel:"#c-ric"};
    if(toPay>0&&ric>0&&ric<toPay)return {err:`Mancano ${money(r2(toPay-ric))}: controlla quanto hai ricevuto.`,sel:"#c-ric"};
    return {pagamenti:toPay>0?[{i:toPay,m:S.pay,...(ric>0?{r:ric}:{})}]:[],incassato:due,offerta:off,offerto:0,offertoDa:"",ricevuto:ric>0?ric:0,metodo:toPay>0?S.pay:"",money:toPay}}
  if(S.smode==="piatti"){recalcByItems();const left=splitLines().map(l=>({...l,q:l.qta-assigned(l.k,-1)})).filter(l=>l.q>0);
    if(left.length)return {err:`Da assegnare a una parte: ${left.map(l=>l.q+" "+l.nome).join(", ")}.`}}
  const P=S.parts;if(!P.length)return {err:"Aggiungi le parti del conto."};
  const pf=(k,f)=>`#c-partlist .part[data-pi="${k}"] [data-pf="${f}"]`;
  for(const [k,p] of P.entries()){if(!(p.i>0))return {err:`Parte ${k+1}: scrivi l'importo.`,sel:pf(k,"i")};
    if(p.m==="offerto"&&!p.chi.trim())return {err:`Parte ${k+1}: scrivi chi la paga.`,sel:pf(k,"chi")};
    if(p.m==="contanti"&&!(p.r>0))return {err:`Parte ${k+1}: scrivi quanto ha dato in contanti.`,sel:pf(k,"r")};
    if(p.m==="contanti"&&p.r<p.i)return {err:`Parte ${k+1}: mancano ${money(r2(p.i-p.r))}.`,sel:pf(k,"r")}}
  const sum=r2(P.reduce((a,p)=>a+p.i,0));
  if(Math.round(sum*100)!==Math.round(toPay*100))return {err:sum<toPay?`Le parti fanno ${money(sum)}: mancano ${money(r2(toPay-sum))}.`:`Le parti fanno ${money(sum)}: ${money(r2(sum-toPay))} di troppo.`};
  const offerto=r2(P.filter(p=>p.m==="offerto").reduce((a,p)=>a+p.i,0));
  if(offerto>due)return {err:"La parte pagata da altri è più grande del conto dei pasti (l'offerta in più non la paga un altro)."};
  const ms=[...new Set(P.filter(p=>p.m!=="offerto").map(p=>p.m))];
  return {pagamenti:P.map(p=>({i:p.i,m:p.m,...(p.m==="contanti"&&p.r>0?{r:p.r}:{}),...(p.m==="offerto"?{chi:p.chi.trim()}:{}),...(S.smode==="piatti"&&partCosa(p)?{cosa:partCosa(p)}:{})})),
    incassato:r2(due-offerto),offerta:off,offerto,offertoDa:[...new Set(P.filter(p=>p.m==="offerto").map(p=>p.chi.trim()))].join(", "),ricevuto:0,
    metodo:ms.length>1?"misto":ms[0]||"offerto",money:r2(sum-offerto)};
}
function partRow(p,k){const byI=S.smode==="piatti",L=byI?splitLines():[];
  const items=byI?`<div class="plines">${L.map(l=>{const q=(p.sel||{})[l.k]||0,free=l.qta-assigned(l.k,k);
      return `<div class="stepper pl"><span class="name">${esc(l.nome)} <span class="label">${l.p>0?money(l.p):""}${free-q>0?` · liberi ${free-q}`:""}</span></span><span class="ctl">
        <button type="button" data-pq="${esc(l.k)}" data-d="-1" ${q?"":"disabled"} aria-label="Togli ${esc(l.nome)} dalla parte ${k+1}">−</button><output>${q}</output>
        <button type="button" data-pq="${esc(l.k)}" data-d="1" ${free-q>0?"":"disabled"} aria-label="Aggiungi ${esc(l.nome)} alla parte ${k+1}">+</button></span></div>`}).join("")}
      ${L.some(l=>l.qta-assigned(l.k,-1)>0)?`<button type="button" class="btn small" data-prest="${k}">Tutto il resto a questa parte</button>`:""}
      ${k===0&&parsePrice($("c-off").value)>0?`<div class="sub">+ offerta in più ${money(parsePrice($("c-off").value))}</div>`:""}</div>`:"";
  return `<div class="part" data-pi="${k}"><div class="row phead"><span class="label">Parte ${k+1}</span>
    ${byI?`<b class="pamt">${money(p.i)}</b>`:`<input type="text" inputmode="decimal" class="pricein" data-pf="i" value="${eurIn(p.i)}" placeholder="0,00 €" aria-label="Importo della parte ${k+1}">`}
    ${S.parts.length>1?`<button class="btn small prm" type="button" data-prm="${k}" aria-label="Togli la parte ${k+1}">✕</button>`:""}</div>
    <span class="seg">${["contanti","pos","offerto"].map(m=>`<button type="button" data-pm="${m}" aria-pressed="${p.m===m}">${m==="pos"?"POS":m==="offerto"?"Pagato da altri":m[0].toUpperCase()+m.slice(1)}</button>`).join("")}</span>
    ${p.m==="contanti"?`<div class="row"><span class="label">Ricevuto</span><input type="text" inputmode="decimal" class="pricein" data-pf="r" value="${eurIn(p.r)}" placeholder="0,00 €" aria-label="Ricevuto parte ${k+1}"><span class="resto" data-presto="${k}"></span></div>`:""}
    ${items}
    ${p.m==="offerto"?`<div class="row"><span class="label">Chi paga</span><input type="text" data-pf="chi" value="${esc(p.chi)}" placeholder="Es. Parrocchia" aria-label="Chi paga la parte ${k+1}"></div>`:""}</div>`}
function renderParts(){if(S.smode==="piatti")recalcByItems();
  $("c-smode").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.smode===S.smode)));$("c-eqrow").hidden=S.smode==="piatti";
  $("c-partlist").innerHTML=S.parts.map(partRow).join("");paintParts()}
$("c-smode").addEventListener("click",e=>{const b=e.target.closest("button[data-smode]");if(!b)return;S.smode=b.dataset.smode;
  if(S.smode==="piatti")S.parts.forEach(p=>{p.sel={}});renderParts();repaintC()});
function partWhy(p,k){const n=`Parte ${k+1}: `;
  return !(p.i>0)?n+(S.smode==="piatti"?"non paga niente (dalle un piatto o toglila con ✕)":"scrivi l'importo"):p.m==="offerto"?n+"scrivi chi la paga":`${n}scrivi quanto ha dato${p.r>0?` (mancano ${money(r2(p.i-p.r))})`:""}`}
/* conto diviso: guida a passi; il passo da fare è evidenziato, quelli fatti hanno il ✓ */
function paintSteps(d){const byI=S.smode==="piatti";
  const left=byI?splitLines().map(l=>({n:l.nome,q:l.qta-assigned(l.k,-1)})).filter(l=>l.q>0):[];
  const one=byI?!left.length:d===0&&S.parts.every(p=>p.i>0);
  const badPart=S.parts.findIndex(p=>!(p.i>0)||p.m==="offerto"&&!(p.chi||"").trim()||p.m==="contanti"&&!(p.r>=p.i));
  const st=[[byI?"Per ogni parte tocca + sui piatti che paga (l'importo si calcola da solo)":"Dividi in parti uguali oppure scrivi l'importo di ogni parte",one,
      byI?(left.length?"Ancora da assegnare: "+left.map(l=>l.q+" "+l.n).join(", "):""):(d>0?`Mancano ${money(d)}`:d<0?`${money(-d)} di troppo`:"")],
    ["Per ogni parte scegli come paga; se contanti, scrivi quanto ha dato",badPart<0,badPart>=0&&one?partWhy(S.parts[badPart],badPart):""],
    ["Premi «Crea ordine (conto diviso)»",false,""]];
  const now=st.findIndex(s=>!s[1]);
  $("c-steps").innerHTML=st.map(([t,ok,why],k)=>`<li class="${ok?"done":k===now?"now":""}"${k===now?' aria-current="step"':""}>${ok?"✓ ":""}${esc(t)}${why&&k===now?`<small>${esc(why)}</small>`:""}</li>`).join("")}
function paintParts(){
  const b=bill(S.qty,{},S.sqty,ccC()),toPay=r2(b.due+parsePrice($("c-off").value)),sum=r2(S.parts.reduce((a,p)=>a+(p.i||0),0)),d=r2(toPay-sum);
  $("c-partsum").innerHTML=`Parti: <b>${money(sum)}</b> su ${money(toPay)}${d>0?` · <span class="u-danger">mancano ${money(d)}</span>`:d<0?` · <span class="u-danger">${money(-d)} di troppo</span>`:" · ✓"}`;
  paintSteps(d);
  S.parts.forEach((p,k)=>{const el=document.querySelector(`[data-presto="${k}"]`);if(!el)return;if(!(p.r>0)){el.className="resto";el.innerHTML="";return}
    const r=r2(p.r-p.i);el.className="resto "+(r<0?"err":"give");el.innerHTML=r<0?`<small>Mancano</small>${money(-r)}`:`<small>Dai resto</small>${money(r)}`});
}
function setSplit(on){S.split=on;
  if(S.split&&!S.parts.length){const bb=bill(S.qty,{},S.sqty,ccC()),t=r2(bb.due+parsePrice($("c-off").value));S.parts=S.smode==="piatti"?[newPart(),newPart()]:equalParts(t,2).map(newPart)}
  renderSteppers()}
$("c-unsplit").addEventListener("click",()=>{setSplit(false);$("c-msg").textContent=""});
$("c-equal").addEventListener("click",()=>{const n=Math.max(2,Math.min(20,parseInt($("c-nparts").value,10)||2)),b=bill(S.qty,{},S.sqty,ccC());
  const old=S.parts;S.parts=equalParts(r2(b.due+parsePrice($("c-off").value)),n).map((i,k)=>({...(old[k]||newPart()),i}));renderParts();repaintC()});
$("c-addpart").addEventListener("click",()=>{const b=bill(S.qty,{},S.sqty,ccC()),left=r2(b.due+parsePrice($("c-off").value)-S.parts.reduce((a,p)=>a+(p.i||0),0));
  S.parts.push(newPart(S.smode==="piatti"?0:(left>0?left:0)));renderParts();repaintC()});
$("c-partlist").addEventListener("click",e=>{const row=e.target.closest(".part");if(!row)return;const k=+row.dataset.pi;
  const m=e.target.closest("button[data-pm]");if(m){S.parts[k].m=m.dataset.pm;renderParts();repaintC();return}
  const q=e.target.closest("button[data-pq]");if(q){const p=S.parts[k];p.sel=p.sel||{};p.sel[q.dataset.pq]=Math.max(0,(p.sel[q.dataset.pq]||0)+Number(q.dataset.d));recalcByItems();renderParts();repaintC();return}
  if(e.target.closest("button[data-prest]")){const p=S.parts[k];p.sel=p.sel||{};splitLines().forEach(l=>{p.sel[l.k]=(p.sel[l.k]||0)+Math.max(0,l.qta-assigned(l.k,-1))});recalcByItems();renderParts();repaintC();return}
  if(e.target.closest("button[data-prm]")){S.parts.splice(k,1);renderParts();repaintC()}});
$("c-partlist").addEventListener("input",e=>{const row=e.target.closest(".part"),f=e.target.dataset.pf;if(!row||!f)return;const p=S.parts[+row.dataset.pi];
  p[f]=f==="chi"?e.target.value:parsePrice(e.target.value);e.target.classList.remove("bad");if(/^Parte \d+: (scrivi quanto|mancano)/.test($("c-msg").textContent))$("c-msg").textContent="";paintParts();repaintC()});
$("c-offby").addEventListener("input",()=>{if(/chi paga/.test($("c-msg").textContent))$("c-msg").textContent=""});
/* descrizione dei pagamenti di un ordine (lista recenti, biglietto, Excel) */
function pagamenti(o){return toArr(o&&o.pagamenti)}
function payDesc(o){const P=pagamenti(o);
  if(!P.length){const tp=r2((o.incassato||0)+(o.offerta||0));return tp>0?`${money(tp)} ${PAY_LBL[o.metodo]||""}`:""}
  const by={};P.forEach(p=>{by[p.m]=r2((by[p.m]||0)+(p.i||0))});
  return ["contanti","pos","offerto"].filter(m=>by[m]).map(m=>`${money(by[m])} ${m==="offerto"&&o.offertoDa?"pagato da "+o.offertoDa:PAY_LBL[m]}`).join(" + ");
}
function paintTotal(prefix,b,pay){
  const off=parsePrice($(prefix+"-off").value),toPay=r2(b.due+off);
  const el=$(prefix+"-total");
  if(prefix==="x"){paintEditDiff(b,off,pay);return}
  $("c-paybox").hidden=!(toPay>0);
  const offAll=!S.split&&pay==="offerto";
  el.className="totline";el.innerHTML=offAll?`<span class="label">Pagato da altri</span><b>${money(b.due)}</b>`:`<span class="label">Da incassare</span><b>${money(toPay)}</b>`;
  $("c-one").hidden=!!S.split;$("c-parts").hidden=!S.split;$("c-offby-row").hidden=!offAll;$("c-off-row").hidden=offAll||!moreOpen("off");
  document.querySelector('#c-right [data-more="off"]').hidden=offAll;paintMore();
  $("c-pay").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.pay===pay)));
  if(S.split){const sig=JSON.stringify([S.smode,S.smode==="piatti"?splitLines():0,S.parts.map(p=>[p.m,p.sel]),S.smode==="piatti"?$("c-off").value:0]);
    if(sig!==S.partSig||$("c-partlist").childElementCount!==S.parts.length){S.partSig=sig;renderParts()}else paintParts();$("c-cash").hidden=true}else paintCash("c",toPay,pay);
  const nm=b.rr.reduce((a,r)=>a+r.qta,0),ns=b.ss.reduce((a,r)=>a+r.qta,0);
  S.barTot={v:toPay,txt:[nm?`${nm} menù`:"",ns?`${ns} ${ns===1?"piatto":"piatti"}`:""].filter(Boolean).join(" + ")};paintBar();
  /* a carrello vuoto «Crea ordine» resta secondario: verde solo quando c'è qualcosa da creare */
  $("c-create").classList.toggle("primary",!!(b.rr.length||b.ss.length||b.xx.length));
  if(!S.aspConfirm)$("c-create").textContent=toPay<=0?"Crea ordine":offAll?"Crea ordine (pagato da altri)":S.split?"Crea ordine (conto diviso)":`Incassa ${money(toPay)} e crea`;
}
/* Modifica: già pagato e differenza, con gli stessi conti di «Salva» (moved in x-save) */
function editMoved(o,b,off){const nOff=r2(Math.min(o.offerto||0,b.due));return r2(b.due-nOff+off-(o.incassato||0)-(o.offerta||0))}
function paintEditDiff(b,off,pay){
  const o=orderByNum(S.editOrder)||{},paid=r2((o.incassato||0)+(o.offerta||0)),diff=editMoved(o,b,off),el=$("x-total");
  /* restituendo non c'è «Pagato da altri»: si torna ai contanti */
  if(diff<0&&pay==="offerto")pay=S.xpay="contanti";
  const offd=diff>0&&pay==="offerto";
  const main=offd?`<div class="totline"><span class="label">Pagato da altri</span><b>${money(diff)}</b></div>`
    :diff>0?`<div class="totline"><span class="label">${paid>0?"Da incassare ancora":"Da incassare"}</span><b>${money(diff)}</b></div>`
    :diff<0?`<div class="totline give"><span class="label">Da restituire</span><b>${money(-diff)}</b></div>`
    :`<div class="totline nodiff"><b>Nessuna differenza</b></div>`;
  el.hidden=!(paid>0||diff>0);el.className="xdiff";
  el.innerHTML=(paid>0?`<div class="totline paid"><span class="label">Già pagato</span><span class="amt">${money(paid)}</span></div>`:"")+main;
  $("x-pay-row").hidden=diff===0;$("x-pay-row").querySelector(".label").textContent=diff<0?"Restituisci in":"Pagamento";
  $("x-pay").querySelector('[data-pay="offerto"]').hidden=diff<0;
  $("x-pay").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.pay===pay)));
  $("x-offby-row").hidden=!offd;paintCash("x",diff,pay);
  S.xBar=offd?{l:"Pagato da altri",v:diff,k:"in"}:diff>0?{l:paid>0?"Da incassare ancora":"Da incassare",v:diff,k:"in"}:diff<0?{l:"Da restituire",v:-diff,k:"give"}:{l:"Nessuna differenza"};paintBar();
  $("x-save").textContent=offd?`Salva (pagato da altri: ${money(diff)})`:diff>0?`Salva e incassa ${money(diff)}`:diff<0?`Salva e restituisci ${money(-diff)}`:"Salva modifiche";
}
/* «Ricevuto» e resto, nel nuovo ordine (c) e nella differenza della Modifica (x) */
function paintCash(p,toPay,pay){
  const box=$(p+"-cash"),el=$(p+"-resto"),btn=$(p+"-off-resto")||{};
  box.hidden=!(toPay>0&&pay==="contanti");btn.hidden=true;$(p+"-ric").disabled=box.hidden;
  const ric=parsePrice($(p+"-ric").value);
  if(box.hidden||!ric){el.className="resto";el.innerHTML="";return}
  const resto=r2(ric-toPay);
  if(resto<0){el.className="resto err";el.innerHTML=`<small>Mancano</small>${money(-resto)}`}
  else if(resto===0){el.className="resto";el.innerHTML=`<small>Nessun resto</small>`}
  else{el.className="resto give";el.innerHTML=`<small>Dai resto</small>${money(resto)}`;btn.hidden=resto<=0}
  /* resto già messo in offerta: lo stesso tasto lo toglie (un tocco sbagliato si rimedia subito) */
  if(p==="c"){const ro=S.restoOff>0;if(ro)btn.hidden=false;btn.dataset.on=ro?"1":"";
    btn.textContent=ro?`Offerta ${money(S.restoOff)} ✕`:"Il resto è un'offerta";
    btn.setAttribute("aria-label",ro?`Togli l'offerta di ${money(S.restoOff)} e dai il resto`:"Il resto è un'offerta")}
}
/* tastini «+ …»: aprono e chiudono note, asporto, offerta e conto diviso; restano aperti finché il campo ha un valore */
S.more={note:false,asp:false,off:false};
function moreVal(k){return k==="note"?!!$("c-note").value.trim():k==="asp"?$("c-asp").checked:k==="off"?!!$("c-off").value.trim():false}
function moreOpen(k){return k==="split"?!!S.split:!!S.more[k]||moreVal(k)}
/* acceso = «✓ …» col bordo pieno; «+ Dividi conto» sparisce col conto diviso: si toglie solo con «Annulla divisione» (un comando solo) */
function markOn(b,on){if(!b.dataset.lbl)b.dataset.lbl=b.textContent.replace(/^[+✓]\s*/,"");const t=(on?"✓ ":"+ ")+b.dataset.lbl;if(b.textContent!==t)b.textContent=t;
  if(on)b.setAttribute("data-on","1");else b.removeAttribute("data-on")}
function paintMore(){document.querySelectorAll("#c-form [data-more]").forEach(b=>{const k=b.dataset.more;b.setAttribute(k==="asp"?"aria-pressed":"aria-expanded",String(k==="asp"?moreVal(k):moreOpen(k)));
    markOn(b,moreVal(k));if(k==="split")b.hidden=!!S.split});
  $("c-note").hidden=!moreOpen("note");$("c-asp-lbl").hidden=true}
const MORE_FIELD={note:"c-note",asp:"c-asp",off:"c-off"};
$("c-form").addEventListener("click",e=>{const b=e.target.closest("button[data-more]");if(!b)return;const k=b.dataset.more;
  if(k==="split"){setSplit(!S.split);return}
  /* «+ Asporto» attiva subito l'asporto (un tocco solo); un secondo tocco lo toglie */
  if(k==="asp"){$("c-asp").checked=!$("c-asp").checked;renderSteppers();return}
  /* col campo pieno non si chiude (le note o l'offerta partirebbero senza vederle): si va sul campo */
  /* l'offerta si apre senza cursore: un tocco sbagliato non manda le cifre del «Ricevuto» nell'offerta */
  if(moreOpen(k)&&moreVal(k)){if(k!=="off")$(MORE_FIELD[k]).focus();return}
  S.more[k]=!moreOpen(k);repaintC();if(S.more[k]&&k!=="off")$(MORE_FIELD[k]).focus()});
function repaintC(){paintTotal("c",bill(S.qty,{},S.sqty,ccC()),S.pay)}
/* chi scrive nel campo lo tiene aperto, anche se lo svuota (note o offerta arrivate da prenotazione o dal resto) */
$("c-off").addEventListener("input",()=>{S.more.off=true;S.restoOff=0;repaintC()});
$("c-note").addEventListener("input",()=>{S.more.note=true;paintMore()});
$("c-ric").addEventListener("input",()=>{S.restoOff=0;repaintC()});
$("c-ric").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();createOrder()}});
function hideDone(){$("c-last-wrap").hidden=true;paintBar()}
$("c-last").addEventListener("click",e=>{if(e.target.closest("#c-done-ok"))hideDone();if(e.target.closest("#c-reedit"))openEdit(S.lastNum)});
/* barra in fondo, solo al telefono: il totale mentre si scelgono i piatti; dopo «Crea» o «Salva» biglietto e resto,
   finché non si tocca il piatto successivo. Sparisce quando quello che mostra è già sullo schermo. */
const PHONE=matchMedia("(max-width:760px)"),scrollHow=()=>matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth";
function barTarget(done){return editBar()?$("x-foot"):done?$("c-last-wrap"):$("c-paybox").hidden?$("c-right"):$("c-paybox")}
function onScreen(el){if(!el||el.hidden||!el.offsetParent)return false;const r=el.getBoundingClientRect();return r.top<innerHeight-($("c-bar").offsetHeight||0)-8&&r.bottom>0}
/* in Modifica la barra è blu e dice l'ordine e la differenza; il tasto porta a «Salva». In Rettifica niente barra (non c'è lo scontrino) */
const editBar=()=>S.editOrder!=null&&!S.editLocked&&!$("x-panel").hidden;
function paintBar(){
  const bar=$("c-bar"),ed=editBar(),w=$("c-last-wrap"),d=!ed&&!w.hidden&&S.lastNum!=null&&S.barDone,t=S.barTot,x=S.xBar;let h="";
  if(ed){if(x)h=`<span class="cb-n"><small>Ordine</small>${esc(String(S.editOrder))}</span>`+(x.v!=null?`<span class="cb-v ${x.k}"><small>${esc(x.l)}</small>${money(x.v)}</span>`:`<span class="cb-t">${esc(x.l)}</span>`)+`<span class="cb-go">Salva</span>`}
  else if(d)h=d.txt?`<span class="cb-t">${esc(d.txt)}</span>`:`<span class="cb-n"><small>Ordine</small>${d.n}</span>`+(d.v!=null?`<span class="cb-v ${d.k}"><small>${esc(d.l)}</small>${money(d.v)}</span>`:d.l?`<span class="cb-t">${esc(d.l)}</span>`:"");
  else if(t&&t.txt)h=`<span class="cb-c">${esc(t.txt)}</span><span class="cb-tot">${money(t.v)}</span><span class="cb-go">Al conto ↓</span>`;
  bar.dataset.done=d?"1":"";bar.dataset.edit=ed?"1":"";
  if(bar.dataset.h!==h){bar.innerHTML=h;bar.dataset.h=h}
  bar.hidden=!h||!PHONE.matches||(!ed&&$("c-form").hidden)||$("p-cassa").hidden||onScreen(barTarget(!!d));
}
$("c-bar").addEventListener("click",()=>{const d=$("c-bar").dataset.done==="1";
  if($("c-bar").dataset.edit==="1"){$("x-right").scrollIntoView({behavior:scrollHow(),block:"end"});return}
  if(d){$("c-last-wrap").scrollIntoView({behavior:scrollHow(),block:"center"});return}
  /* «Al conto»: il conto (totale, Contanti/POS, Ricevuto) in cima allo schermo, «Crea» sotto; il fuoco sul pagamento scelto, senza aprire la tastiera */
  const pb=$("c-paybox");if(pb.hidden){$("c-right").scrollIntoView({behavior:scrollHow(),block:"end"});return}
  pb.scrollIntoView({behavior:scrollHow(),block:"start"});const sel=$("c-pay").querySelector('[aria-pressed="true"]');if(sel&&!$("c-one").hidden)sel.focus({preventScroll:true})});
{let raf=0;const q=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;paintBar()})};addEventListener("scroll",q,{passive:true});addEventListener("resize",q);PHONE.addEventListener("change",q)}
const toTop=()=>scrollTo({top:0,behavior:scrollHow()});
$("c-ric").addEventListener("input",()=>{$("c-ric").classList.remove("bad");if($("c-msg").textContent==="Scrivi quanto ti ha dato il cliente.")$("c-msg").textContent=""});
$("c-nome").addEventListener("input",()=>{$("c-nome").classList.remove("bad");if($("c-msg").textContent==="Scrivi il nome del cliente.")$("c-msg").textContent=""});
["c-steppers","c-sing"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target.closest("button"))hideDone()}));
$("c-off-resto").addEventListener("click",()=>{
  const b=bill(S.qty,{},S.sqty,ccC()),off=parsePrice($("c-off").value),ric=parsePrice($("c-ric").value);
  if(S.restoOff>0){const v=r2(off-S.restoOff);$("c-off").value=v>0?v.toFixed(2).replace(".",","):"";S.restoOff=0;repaintC();return}
  const resto=r2(ric-(b.due+off));if(resto>0){$("c-off").value=r2(off+resto).toFixed(2).replace(".",",");S.restoOff=resto;repaintC()}
});
function stockProblems(rr,ss,xx,cc){const f={righe:rr,singoli:ss||[],cambi:cc||[]};
  return S.portate.map(p=>{const l=stockLeft(p.id);if(l==null)return null;const need=cop(righeFor(f,p.id));return need>l?{p,l,need,what:"porzioni"}:null}).filter(Boolean);
}
const isBoss=()=>!!S.me&&hasRole(S.me,"master");
/* aggiorna i tasti (porzioni, «esaurito») quando altri ordini consumano le porzioni, senza toccare il resto del modulo */
function refreshStepLabels(){
  const f={righe:buildRighe(S.qty),singoli:buildSingoli(S.sqty),cambi:ccC()},noMenu=!S.varianti.length,ms=$("c-steppers"),hd=ms.previousElementSibling;
  ms.hidden=noMenu;if(hd&&hd.classList.contains("csec"))hd.hidden=noMenu;
  [["c-steppers",S.varianti,S.qty,"data-step"],["c-sing","s",S.sqty,"data-sstep"]].forEach(([id,l,q,a])=>{
    const h=l==="s"?singleTilesHtml(q,a,f):tilesHtml(l,q,a,f);if($(id).dataset.h!==h){$(id).innerHTML=h;$(id).dataset.h=h}});
}
function stockTxt(probs){return probs.map(x=>x.l<=0?`${x.p.nome}: esaurito`:`${x.p.nome}: ne restano solo ${x.l} (ne servono ${x.need})`).join(". ")}
function stockBlockMsg(probs){
  const menuHit=probs.some(x=>!String(x.p.id).startsWith("x-")&&S.varianti.some(v=>applies(x.p,v.id)));
  return stockTxt(probs)+". Togli dall'ordine quello che manca"+(menuHit?" (per i menù serve un menù senza quel piatto: il master lo crea in Listino)":"")+". Se ne hanno ancora, cucina o bar aggiungono le porzioni; altrimenti chiedi al master.";
}
/* problemi di porzioni per una modifica: conta solo quello che si aggiunge rispetto all'ordine com'era */
function stockProblemsDelta(o,rr,ss,xx,cc){const f={righe:rr,singoli:ss||[],cambi:cc||[]};
  return [...S.portate.map(p=>{const l=stockLeft(p.id);if(l==null)return null;
      const had=o.portate&&o.portate[p.id]?cop(righeFor(o,p.id)):0,need=cop(righeFor(f,p.id));
      return need-had>l?{p,l,need:need-had,what:"porzioni"}:null})].filter(Boolean);
}
/* ---------- cambi nel menù (es. 1 pizzoccheri → pasta): il prezzo resta quello del menù ---------- */
function menuPiatti(m){return S.portate.filter(p=>Array.isArray(p.menu)&&p.menu.includes(m))}
function cambiAlts(da){const p=portataCfg(da);return p&&p.rep?S.portate.filter(x=>x.id!==da&&x.rep===p.rep):[]}
function cambiFree(qty,cc,m,da){return (qty[m]||0)-cc.filter(c=>c.m===m&&c.da===da).reduce((a,c)=>a+c.q,0)}
function cambiHtml(pre,qty,cc){
  const vn=id=>(S.varianti.find(v=>v.id===id)||{}).nome||"Menù",ms=S.varianti.filter(v=>(qty[v.id]||0)>0);
  const das=m=>menuPiatti(m).filter(p=>cambiFree(qty,cc,m,p.id)>0);
  const can=ms.some(v=>das(v.id).length);
  if(!can&&!cc.length)return "";
  const list=cc.map((c,i)=>`<div class="li plain"><span>${ms.length>1?esc(vn(c.m))+": ":""}${c.a?`<b>${c.q}</b> ${esc(piattoNome(c.da,c.dn))} → <b>${esc(piattoNome(c.a,c.an))}</b>`:`<b>${c.q}</b> <b>senza</b> ${esc(piattoNome(c.da,c.dn))}${c.s>0?` <span class="label">· −${money(r2(c.s*c.q))}</span>`:""}`}</span><button type="button" class="btn small" data-cx="${i}" aria-label="Togli il cambio ${esc(cambioTxt(c))}">✕</button></div>`).join("");
  let form="";const F=S.cf&&S.cf.pre===pre?S.cf:null;
  if(F&&can){
    const mm=ms.filter(v=>das(v.id).length);if(!mm.some(v=>v.id===F.m))F.m=mm[0].id;
    const dd=das(F.m);if(!dd.some(p=>p.id===F.da))F.da=dd[0].id;
    const aa=cambiAlts(F.da);if(F.a!==""&&!aa.some(p=>p.id===F.a))F.a=aa.length?aa[0].id:"";
    const free=cambiFree(qty,cc,F.m,F.da);F.q=Math.max(1,Math.min(free,F.q||1));
    const opt=(l,sel)=>l.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?"selected":""}>${esc(x.nome)}</option>`).join("");
    form=`<div class="cform">${mm.length>1?`<label><span class="label">Nel menù</span><select data-cf="m">${opt(mm,F.m)}</select></label>`:""}
      <label><span class="label">Al posto di</span><select data-cf="da">${opt(dd,F.da)}</select></label>
      <label><span class="label">Vuole</span><select data-cf="a">${opt(aa,F.a)}<option value="" ${F.a===""?"selected":""}>Niente (lo togli dal menù)</option></select></label>
      ${F.a===""?`<div class="payrow"><span class="label">Prezzo del menù</span><span class="seg"><button type="button" data-cfp="0" aria-pressed="${!F.sc}">Resta uguale</button><button type="button" data-cfp="1" aria-pressed="${!!F.sc}">Scala</button></span></div>
        ${F.sc?`<div class="row"><span class="label">Da scalare a persona</span><input type="text" inputmode="decimal" class="pricein" data-cfs="1" value="${eurIn(F.s)}" placeholder="0,00 €" aria-label="Quanto scalare a persona"></div>`:""}`:""}
      <div class="stepper"><span class="name">Per quante persone</span><span class="ctl"><button type="button" data-cfq="-1" ${F.q>1?"":"disabled"} aria-label="Una persona in meno">−</button><output>${F.q}</output><button type="button" data-cfq="1" ${F.q<free?"":"disabled"} aria-label="Una persona in più">+</button></span></div>
      <div class="row"><button type="button" class="btn primary" data-cfok="1">Aggiungi il cambio</button><button type="button" class="btn" data-cfno="1">Chiudi</button></div></div>`}
  return `<div class="cambi">${cc.length?`<span class="label">Cambi nel menù (il prezzo resta quello del menù)</span>${list}`:""}
    ${form||(can?`<button type="button" class="btn small rcambia" data-cadd="1">Cambia o togli un piatto</button>`:"")}</div>`;
}
function cambiState(pre){return pre==="c"?{qty:S.qty,get:()=>S.cambi,set:v=>{S.cambi=v},render:renderSteppers}:{qty:S.eqty,get:()=>S.ecambi,set:v=>{S.ecambi=v},render:renderEditSteppers}}
/* scontrino: una riga per ogni menù e piatto da solo, col «−»; sotto i menù i cambi fatti e un solo «Cambia o togli un piatto» */
function receiptHtml(pre,qty,sqty,cc){
  const rr=buildRighe(qty),ss=buildSingoli(sqty||{});
  if(!rr.length&&!ss.length)return pre==="c"&&S.clearSnap?`<div class="rclear"><span class="sub">Ordine svuotato.</span><button type="button" class="btn small" data-unclear="1">Rimetti tutto</button></div>`
    :`<p class="rempty">Tocca un piatto per aggiungerlo</p>`;
  const line=(k,q,nome,amt)=>`<div class="rline"><span class="rn"><b>${q} ×</b> ${esc(nome)}</span><span class="ra">${amt}</span><button type="button" class="rminus" data-rm="${esc(k)}" aria-label="Togli ${esc(nome)}">−</button></div>`;
  return rr.map(r=>line("m:"+r.id,r.qta,r.nome,money(r2(r.qta*(r.prezzo||0))))).join("")
    +(rr.length?cambiHtml(pre,qty,cc):"")
    +ss.map(x=>line("s:"+x.pid+"|"+x.k,x.qta,x.nome,money(r2(x.qta*(x.prezzo||0))))).join("")
    +(pre==="c"?`<div class="rclear"><button type="button" class="btn small rclear-b" data-clear="1">Svuota</button></div>`:"");
}
/* «Svuota»: toglie tutto dal nuovo ordine (piatti, nome, pagamento) e lascia «Rimetti tutto» finché non si aggiunge un piatto */
const C_FIELDS=["c-nome","c-note","c-off","c-ric","c-offby"];
function clearOrder(){
  S.clearSnap={qty:{...S.qty},sqty:{...S.sqty},cambi:S.cambi.map(c=>({...c})),cop:S.cop,copHand:S.copHand,smode:S.smode,split:S.split,
    parts:JSON.parse(JSON.stringify(S.parts)),pay:S.pay,aspMode:S.aspMode,asp:$("c-asp").checked,more:{...S.more},selPren:S.selPren,restoOff:S.restoOff,
    f:Object.fromEntries(C_FIELDS.map(id=>[id,$(id).value]))};
  const snap=S.clearSnap;resetForm();S.clearSnap=snap;clearFieldErr();$("c-msg").textContent="";renderSteppers()}
function unclearOrder(){const z=S.clearSnap;if(!z)return;S.clearSnap=null;
  Object.assign(S,{qty:z.qty,sqty:z.sqty,cambi:z.cambi,cop:z.cop,copHand:z.copHand,smode:z.smode,split:z.split,parts:z.parts,pay:z.pay,aspMode:z.aspMode,more:z.more,selPren:z.selPren,restoOff:z.restoOff});
  C_FIELDS.forEach(id=>{$(id).value=z.f[id]});$("c-asp").checked=z.asp;renderSel();renderSearch();renderSteppers();if(S.split)renderParts()}
/* i cambi stanno nello scontrino: #c-lines per il nuovo ordine, #x-lines per la modifica */
["c","x"].forEach(pre=>{const box=$(pre+"-lines");
  box.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const st=cambiState(pre);if(pre==="c")hideDone();
    if(b.dataset.clear){clearOrder();const u=box.querySelector("[data-unclear]");if(u)u.focus();return}
    if(b.dataset.unclear){unclearOrder();return}
    if(b.dataset.cx!=null){const cc=st.get().slice();cc.splice(+b.dataset.cx,1);st.set(cc);st.render();return}
    if(b.dataset.cadd){S.cf={pre,...(b.dataset.m?{m:b.dataset.m}:{})};st.render();return}
    if(b.dataset.cfno){S.cf=null;st.render();return}
    if(b.dataset.cfq){S.cf.q=(S.cf.q||1)+Number(b.dataset.cfq);st.render();return}
    if(b.dataset.cfp){S.cf.sc=b.dataset.cfp==="1";if(S.cf.sc&&S.cf.s==null)S.cf.s=(portataCfg(S.cf.da)||{}).prezzo||0;st.render();if(S.cf.sc){const i=box.querySelector("input[data-cfs]");if(i&&!(S.cf.s>0))i.focus()}return}
    if(b.dataset.cfok){const F=S.cf;if(!F||!F.da||F.a==null||!(F.q>0))return;
      const vp=(S.varianti.find(v=>v.id===F.m)||{}).prezzo||0,sv=F.a===""&&F.sc?r2(Math.min(vp,F.s||0)):0;
      if(F.a===""&&F.sc&&!(sv>0)){const i=box.querySelector("input[data-cfs]");if(i){i.classList.add("bad");i.focus()}return}
      const cc=st.get().map(c=>({...c})),ex=cc.find(c=>c.m===F.m&&c.da===F.da&&c.a===F.a&&(c.s||0)===sv);
      if(ex)ex.q+=F.q;else cc.push({m:F.m,da:F.da,a:F.a,q:F.q,dn:piattoNome(F.da),an:F.a?piattoNome(F.a):"",...(sv?{s:sv}:{})});
      st.set(clampCambi(cc,st.qty));S.cf=null;S.stockWarn=null;st.render()}});
  box.addEventListener("input",e=>{if(e.target.dataset.cfs&&S.cf){S.cf.s=parsePrice(e.target.value);e.target.classList.remove("bad")}});
  box.addEventListener("change",e=>{const f=e.target.dataset.cf;if(!f||!S.cf)return;S.cf[f]=e.target.value;if(f==="m"||f==="da"){S.cf.s=null;S.cf.sc=false}if(f==="m")S.cf.da=null;if(f!=="a"){S.cf.a=null;S.cf.q=1}cambiState(pre).render()})});
function renderSteppers(){
  if(S.clearSnap&&(Object.values(S.qty).some(v=>v>0)||Object.values(S.sqty).some(v=>v>0)))S.clearSnap=null;
  S.aspConfirm=null;$("c-create").textContent="Crea ordine";
  S.cambi=clampCambi(S.cambi,S.qty);$("c-lines").innerHTML=receiptHtml("c",S.qty,S.sqty,S.cambi);
  const sl=singlesList();$("c-sing-box").hidden=!sl.length;refreshStepLabels();
  paintTotal("c",bill(S.qty,{},S.sqty,ccC()),S.pay);
  $("c-asp-row").hidden=!$("c-asp").checked;$("c-aspmode").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.m===S.aspMode)));
  paintCop();
  if(S.editOrder!=null)renderEditSteppers();
}
/* Coperti del nuovo ordine: seguono i menù finché il cassiere non li cambia a mano (− / + o scrivendo) */
function copMenu(){return S.varianti.reduce((a,v)=>a+(S.qty[v.id]||0),0)}
function copNow(){return S.copHand?S.cop:copMenu()}
function paintCop(){const n=copNow(),m=copMenu();$("c-cop").value=n;$("c-coprow").querySelector('button[data-cop="-1"]').disabled=!(n>0);
  /* la nota compare solo quando i coperti non sono più quelli contati dai menù */
  const hint=$("c-cop-hint");hint.hidden=n===m;if(n!==m)hint.textContent=`Coperti cambiati a mano: dai menù sarebbero ${m}.`}
$("c-coprow").addEventListener("click",e=>{const b=e.target.closest("button[data-cop]");if(!b)return;
  S.cop=Math.max(0,copNow()+Number(b.dataset.cop));S.copHand=true;hideDone();$("c-cop").value=S.cop;paintCop()});
$("c-sing").addEventListener("click",e=>{const b=e.target.closest("button[data-sstep]");if(!b||b.disabled)return;
  const id=b.dataset.sstep;S.sqty[id]=Math.max(0,(S.sqty[id]||0)+Number(b.dataset.d||1));S.stockWarn=null;renderSteppers();$("c-msg").textContent=""});
$("c-asp").addEventListener("change",renderSteppers);
/* «−» sulle righe dello scontrino: toglie uno; a zero la riga sparisce */
$("c-lines").addEventListener("click",e=>{const b=e.target.closest("button[data-rm]");if(!b)return;
  const k=b.dataset.rm,q=k[0]==="m"?S.qty:S.sqty,id=k.slice(2),f=document.activeElement===b;q[id]=Math.max(0,(q[id]||0)-1);S.stockWarn=null;renderSteppers();$("c-msg").textContent="";
  if(f){const nb=[...$("c-lines").querySelectorAll("button[data-rm]")].find(x=>x.dataset.rm===k);if(nb)nb.focus()}});
$("c-aspmode").addEventListener("click",e=>{const b=e.target.closest("button[data-m]");if(!b)return;S.aspMode=b.dataset.m;renderSteppers()});
$("c-steppers").addEventListener("click",e=>{const b=e.target.closest("button[data-step]");if(!b||b.disabled)return;
  const id=b.dataset.step;S.qty[id]=Math.max(0,(S.qty[id]||0)+Number(b.dataset.d||1));S.stockWarn=null;renderSteppers();$("c-msg").textContent=""});
$("c-pay").addEventListener("click",e=>{const b=e.target.closest("button[data-pay]");if(!b)return;S.pay=b.dataset.pay;renderSteppers();if(S.pay==="offerto")$("c-offby").focus()});
$("c-num").addEventListener("input",()=>{S.numDirty=true;S.aspConfirm=null;repaintC()});
function prefillNum(){if(!S.numDirty&&document.activeElement!==$("c-num"))$("c-num").value=S.ordLoaded?nextNum():""}
function renderSearch(){
  const P=prensArr(),box=$("c-results"),q=(!S.selPren&&P.length)?norm($("c-nome").value):"";
  $("c-nome-lbl").textContent=P.length?"Nome del cliente o prenotazione *":"Nome del cliente *";
  $("c-nome").placeholder=P.length?"Scrivi per cercare la prenotazione":"";
  const par=P.filter(p=>p.stato==="parziale").length;
  $("c-prencount").textContent=prenCountTxt(P,par);
  if(!q){box.hidden=true;return}
  const hits=P.filter(p=>norm(p.nome).includes(q)).slice(0,8);
  box.hidden=false;
  box.innerHTML=hits.length?hits.map(p=>`<button data-pren="${esc(p.id)}" ${p.stato==="arrivata"?"disabled":""}>
    <span><b>${esc(p.nome)}</b><div class="chips u-mt4">${prenChips(p)}</div></span>
    ${prenPill(p)||`<span class="pill wait">${plur(copOf(p),"coperto","coperti")}</span>`}</button>`+
    (p.stato==="chiusa"&&S.prenOpen===p.id?`<div class="pren-riapri"><span class="sub">Chiusa: riaprila per caricare quello che manca</span><button data-prenriapri="${esc(p.id)}">Riapri</button></div>`:"")).join("")
    :'<div class="empty boxed">Nessuna prenotazione trovata. Puoi creare l\'ordine lo stesso.</div>';
}
$("c-nome").addEventListener("input",renderSearch);
$("c-results").addEventListener("click",async e=>{
  const r=e.target.closest("button[data-prenriapri]");
  if(r){const id=r.dataset.prenriapri,p=S.prenMap[id];if(!p)return;r.disabled=true;
    try{await R("prenotazioni/"+id).update({stato:"parziale",chiusaT:null,chiusaDa:null});logChange(`Prenotazione ${p.nome}: riaperta`);S.prenOpen=null;selectPren(id)}
    catch(err){r.disabled=false;showBanner(errText(err))}
    return}
  const b=e.target.closest("button[data-pren]");if(!b)return;const p=S.prenMap[b.dataset.pren];
  /* una prenotazione chiusa non si carica: prima «Riapri» */
  if(p&&p.stato==="chiusa"){S.prenOpen=S.prenOpen===p.id?null:p.id;renderSearch();return}
  selectPren(b.dataset.pren)});
function selectPren(id){
  const p=S.prenMap[id];if(!p)return;
  const L=prenLeft(p);S.selPren=id;S.qty={};L.rr.forEach(r=>{if(S.varianti.some(v=>v.id===r.id))S.qty[r.id]=r.qta});
  S.sqty={};L.ss.forEach(x=>{if(singlesList().some(i=>i.id===x.id+"|a"))S.sqty[x.id+"|a"]=x.q});$("c-asp").checked=!!p.asporto;
  S.split=false;S.parts=[];S.cambi=[];S.cf=null;if(p.offerto){S.pay="offerto";$("c-offby").value=p.offerto}
  /* «Totale persone» del file: il campo parte da lì; se sono già arrivati in parte, parte dai menù rimasti */
  const part=Object.keys(prenArr(p)).length>0;if(!part&&typeof p.coperti==="number"&&p.coperti>=0){S.cop=p.coperti;S.copHand=true}else{S.cop=0;S.copHand=false}
  $("c-nome").value=p.nome||"";$("c-note").value=p.note||"";S.stockWarn=null;
  renderSearch();renderSteppers();renderSel();$("c-msg").textContent="";
}
function renderSel(){const p=S.selPren&&S.prenMap[S.selPren];$("c-sel").hidden=!p;if(p)$("c-sel-t").textContent="Prenotazione: "+p.nome+(p.stato==="parziale"?` (arrivati in parte: qui c'è solo quello che manca)`:"")}
function resetForm(){S.restoOff=0;S.more={note:false,asp:false,off:false};S.cop=0;S.copHand=false;S.smode="piatti";S.cambi=[];S.cf=null;S.selPren=null;S.qty={};S.sqty={};S.split=false;S.parts=[];$("c-offby").value="";$("c-partlist").innerHTML="";$("c-asp").checked=false;S.aspMode="subito";S.pay="contanti";S.stockWarn=null;$("c-off").value="";$("c-ric").value="";$("c-nome").value="";$("c-note").value="";renderSel();renderSearch();renderSteppers()}
$("c-sel-x").addEventListener("click",resetForm);
function canUndo(o){return !!o&&!o.asportoSubito&&Date.now()-(o.creato||0)<60000&&!isLocked(o)}
const undoLeft=o=>Math.max(1,Math.ceil((60000-(Date.now()-(o.creato||0)))/1000)),undoLbl=o=>`Annulla ordine · ancora ${undoLeft(o)} s`;
/* ogni secondo: aggiorna i secondi sul tasto; finiti, al suo posto «Modifica ordine N» */
setInterval(()=>{const b=$("c-undo");if(!b||!b.isConnected)return;const o=orderByNum(S.lastNum);
  if(!canUndo(o)){renderTicket();return}if(b.dataset.armed!=="1")b.textContent=undoLbl(o)},1000);
function renderTicket(){renderTicket0();paintBar()}
function renderTicket0(){
  const wrap=$("c-last-wrap");
  if(S.lastNum==null||wrap.hidden){return}
  const o=orderByNum(S.lastNum);
  const ok=`<button class="btn small" id="c-done-ok" type="button">OK, ordine dopo</button>`;
  if(!o){$("c-last").innerHTML=S.undoMsg?`<div class="done-h"><b>${esc(S.undoMsg)}</b>${ok}</div>`:"";S.barDone=S.undoMsg?{txt:S.undoMsg}:null;return}
  /* dopo «Salva modifiche»: l'esito della modifica, con quanto incassare o restituire in grande */
  const X=S.editDone;
  if(X&&X.n===o.numero){
    const M=X.main;S.barDone=M?{n:o.numero,...M}:{n:o.numero,l:"Modifiche salvate"};
    $("c-last").innerHTML=`<div class="stack u-gap8"><div class="done-h"><b>Ordine ${o.numero}: modifiche salvate</b>${ok}</div>
      <div class="done-top"><span class="done-n"><small>Ordine</small>${o.numero}</span>
      ${M?`<span class="done-resto ${M.k}"><small>${esc(M.l)}</small>${money(M.v)}</span>`:""}</div>
      ${X.txt?`<span class="sub">${esc(X.txt)}</span>`:""}
      <span class="sub">${o.nome?esc(o.nome)+" · ":""}${esc(payDesc(o))}${o.offerta>0?` (offerta in più ${money(o.offerta)})`:""}</span></div>`;
    return}
  const P=pagamenti(o),tp=r2((o.incassato||0)+(o.offerta||0)),resto=o.ricevuto?r2(o.ricevuto-tp):0;
  S.barDone=resto>0?{n:o.numero,l:"Dai resto",v:resto,k:"give"}:{n:o.numero,l:payDesc(o)};
  const piatti=[...righe(o),...singoli(o)].map(r=>`${r.qta} × ${esc(r.nome)}`).join(" · ");
  const parts=P.length>1?`<div class="stack u-gap2">${P.map((p,k)=>`<span class="sub">Parte ${k+1}: <b>${money(p.i)}</b> ${PAY_LBL[p.m]||""}${p.m==="contanti"&&p.r>p.i?` · resto <b>${money(r2(p.r-p.i))}</b>`:""}${p.chi?" · "+esc(p.chi):""}${p.cosa?` <span class="label">(${esc(p.cosa)})</span>`:""}</span>`).join("")}</div>`:"";
  $("c-last").innerHTML=`<div class="done-h"><b>Ordine ${o.numero} creato</b>${ok}</div>
    <div class="done-top"><span class="done-n"><small>Scrivi sul biglietto</small>${o.numero}</span>
    ${resto>0?`<span class="done-resto give"><small>Dai resto</small>${money(resto)}</span>`:""}</div>
    ${piatti?`<span class="done-p">${piatti}</span>`:""}
    <span class="sub">${o.nome?esc(o.nome)+" · ":""}${esc(payDesc(o))}${o.offerta>0?` (offerta in più ${money(o.offerta)})`:""}${o.asportoSubito?" · asporto mandato in cucina":""}</span>${parts}
    ${canUndo(o)?`<button class="btn danger small" id="c-undo">${undoLbl(o)}</button>`
      :`<button class="btn small u-start" id="c-reedit" type="button">Modifica ordine ${o.numero}</button>`}${askPrenHtml()}`;
}
/* dopo un arrivo in parte: «Aspetta» (resta parziale) o «Chiudi» (stato chiusa). Senza risposta vale Aspetta. */
function askPrenHtml(){const a=S.askPren;if(!a)return "";const p=S.prenMap[a.id];
  /* finché la scrittura dell'arrivo non è tornata, la prenotazione può non essere ancora «parziale» */
  if(!p||(prenArr(p)["n"+a.n]&&p.stato!=="parziale")){S.askPren=null;return ""}
  return `<div class="row u-mt6"><span class="sub"><b>${esc(a.nome)}</b>: ${esc(a.txt)}</span>
    <button class="btn small" data-pask="aspetta">Aspetta</button><button class="btn small" data-pask="chiudi">Chiudi</button></div>`}
$("c-last").addEventListener("click",async e=>{
  const b=e.target.closest("button[data-pask]");if(!b||!S.askPren)return;const a=S.askPren;S.askPren=null;
  if(b.dataset.pask==="chiudi"){
    try{await R("prenotazioni/"+a.id).update({stato:"chiusa",chiusaT:Date.now(),chiusaDa:myName()});logChange(`Prenotazione ${a.nome}: chiusa (${a.txt})`)}
    catch(err){showBanner(errText(err))}}
  renderTicket();
});
$("c-last").addEventListener("click",async e=>{
  const b=e.target.closest("#c-undo");if(!b)return;const n=S.lastNum,o=orderByNum(n);
  if(!canUndo(o)){$("c-msg").className="msg err";$("c-msg").textContent=`L'ordine ${n} è già in cucina: non si può più annullare.`;renderTicket();return}
  if(!armed(b,"Sicuro? Tocca di nuovo"))return;
  if(!canUndo(orderByNum(n))){renderTicket();return}
  const back=r2((o.incassato||0)+(o.offerta||0));
  try{await burnOrder(n,o,back,"subito dopo la creazione");S.askPren=null;
    S.undoMsg=`Ordine ${n} annullato.`+(back>0?` Restituisci ${money(back)}.`:"");S.numDirty=false;prefillNum();renderTicket()}
  catch(err){$("c-msg").className="msg err";$("c-msg").textContent=errText(err)}
});
/* stato delle portate a parole, raggruppate per stato (il pallino colorato resta solo come aiuto) */
const ST_CORTO=[["pronta","Da portare"],["chiamata","In cucina"],["attesa","Da chiamare"],["servita","In tavola"]];
/* l'asporto non va in tavola: si consegna al banco */
const ST_ASP={pronta:"Pronto da consegnare",servita:"Consegnato"};
function dots(o){const cc=orderCourses(o);if(!cc.length)return "";
  const g=ST_CORTO.map(([st,l])=>[st,o.asporto&&ST_ASP[st]||l]).map(([st,l])=>[st,l,cc.filter(c=>(c.p.stato||"attesa")===st).map(c=>c.l)]).filter(x=>x[2].length);
  return `<div class="cstati">${g.map(([st,l,ns])=>`<span class="cst"><span class="dot ${st}" aria-hidden="true"></span><span><b>${l}:</b> ${ns.map(esc).join(", ")}</span></span>`).join("")}</div>`}
function payTxt(o){const d=payDesc(o);return d?esc(d)+(o.offerta>0?` (offerta in più ${money(o.offerta)})`:""):""}
function recentBtn(o){return isLocked(o)?`<button class="btn small" data-open="${o.numero}">Correggi</button>`:`<button class="btn small" data-open="${o.numero}">Modifica</button>`}
function recentRow(o,when){return `<div class="li plain rec"><span class="n">${o.numero}</span>
    <span class="rname">${o.nome?`<b>${esc(o.nome)}</b>`:""}</span><span class="recact">${recentBtn(o)}</span>
    <div class="rbody"><div class="chips">${o.asporto?'<span class="pill asp">Asporto</span>':""}${righeChips(righe(o))}${singChips(singoli(o))}${cambiChips(cambi(o))}</div>${dots(o)}${payTxt(o)?`<div class="sub">${payTxt(o)}</div>`:""}${when&&o.creato?`<div class="sub">alle ${fmtTime(o.creato)}${o.creatoDa?" · "+esc(o.creatoDa):""}</div>`:""}</div></div>`}
function renderRecent(){
  /* al telefono solo gli ultimi 5 (la pagina resta corta); gli altri sotto «Tutti gli ordini» */
  const k=PHONE.matches?5:15,all=ordersArr().sort((a,b)=>b.numero-a.numero),list=all.slice(0,k),old=all.slice(k);
  const h=list.length?list.map(o=>recentRow(o)).join(""):'<div class="empty">Nessun ordine.</div>';
  if($("c-recent").dataset.h!==h){$("c-recent").innerHTML=h;$("c-recent").dataset.h=h}
  histBox("c",old.length,`altri ${old.length} ${old.length===1?"ordine":"ordini"}`,()=>old.map(o=>recentRow(o,true)).join(""),"Tutti gli ordini");
}
PHONE.addEventListener("change",()=>{if(S.role==="cassa")renderRecent()});
$("c-recent").addEventListener("click",e=>{const b=e.target.closest("button[data-open]");if(b)openEdit(Number(b.dataset.open))});
$("c-hist").addEventListener("click",e=>{const b=e.target.closest("button[data-open]");if(b)openEdit(Number(b.dataset.open))});
function openTyped(){const n=parseInt($("c-opennum").value,10);if(!(n>0)){$("c-opennum").focus();return}$("c-opennum").value="";openEdit(n)}
$("c-open").addEventListener("click",openTyped);
$("c-opennum").addEventListener("keydown",e=>{if(e.key==="Enter")openTyped()});
function payTotals(fo,fd){
  const O=ordersArr().filter(fo||(()=>true)),D=Object.values(S.offMap).filter(fd||(()=>true));
  const t={n:O.length,contanti:0,pos:0,offerte:0,offerti:0,libere:D.length};
  O.forEach(o=>{const P=pagamenti(o);
    if(P.length||o.pagamenti){P.forEach(p=>{if(p.m==="offerto")t.offerti+=p.i||0;else t[p.m==="pos"?"pos":"contanti"]+=p.i||0})}
    else{const v=(o.incassato||0)+(o.offerta||0);if(v>0)t[o.metodo==="pos"?"pos":"contanti"]+=v}
    t.offerte+=o.offerta||0});
  D.forEach(d=>{t[d.metodo==="pos"?"pos":"contanti"]+=d.importo||0;t.offerte+=d.importo||0});
  t.contanti=r2(t.contanti);t.pos=r2(t.pos);t.offerte=r2(t.offerte);t.offerti=r2(t.offerti);return t;
}
function renderAsporto(){
  const allC=o=>orderCourses(o);
  const list=ordersArr().filter(o=>o.asportoSubito&&allC(o).some(c=>c.p.stato!=="servita")).sort((a,b)=>a.numero-b.numero);
  $("c-asp-panel").hidden=!list.length;if(!list.length)return;
  $("c-asplist").innerHTML=list.map(o=>{const cs=allC(o),ready=cs.every(c=>c.p.stato==="pronta"||c.p.stato==="servita");
    const st=cs.map(c=>`${esc(c.l)}: ${c.p.stato==="pronta"?"pronta":c.p.stato==="servita"?"consegnata":c.bar?((c.p.stato||"attesa")==="attesa"?"da chiamare":"al bar"):"in cucina"}`).join(" · ");
    return `<div class="li plain"><span class="n">${o.numero}</span><span>${o.nome?`<b>${esc(o.nome)}</b>`:""}<div class="sub">${st}</div></span>
      ${ready?`<button class="btn primary small" data-consegna="${o.numero}">Consegnato</button>`:'<span class="pill call">In cucina</span>'}</div>`}).join("");
}
$("c-asplist").addEventListener("click",async e=>{const b=e.target.closest("button[data-consegna]");if(!b)return;
  const n=Number(b.dataset.consegna),o=orderByNum(n);if(!o)return;b.disabled=true;
  const upd={};orderCourses(o).forEach(c=>{if(c.p.stato==="pronta"){upd["portate/"+c.k+"/stato"]="servita";upd["portate/"+c.k+"/t"]=Date.now();upd["portate/"+c.k+"/tp"]=c.p.t||null}});
  try{await R("ordini/"+n).update(upd)}catch(err){showBanner(errText(err));b.disabled=false}
});
function renderMine(){
  paintDPay();
  const show=S.me&&(hasRole(S.me,"cassa")||hasRole(S.me,"master"));$("c-mine-panel").hidden=!show;if(!show)return;
  const t=payTotals(o=>o.creatoDaId===S.me.id,d=>d.daId===S.me.id),c=postCalc(S.me.id);
  /* tre riquadri: quanto deve esserci nel cassetto (il più grande), contanti e POS incassati; sotto, in piccolo, offerte e pagati da altri */
  const tile=(l,v,k)=>`<div class="mtile${k?" "+k:""}"><small>${l}</small><b>${money(v)}</b></div>`;
  const h=tile("Nel cassetto",c.attesi,"main")+tile("Contanti",t.contanti)+tile("POS",t.pos);
  if($("c-mine").dataset.h!==h){$("c-mine").innerHTML=h;$("c-mine").dataset.h=h}
  $("c-mine-sub").textContent=`Di cui offerte ${money(t.offerte)}`+(t.offerti>0?` · Pagati da altri ${money(t.offerti)} (non in cassa)`:"");
}

/* numero già usato: il campo prende il primo libero e l'errore resta lì sotto (non in fondo allo scontrino) */
function numTaken(why){const m=$("c-msg");m.className="msg";m.textContent="";S.numDirty=false;$("c-num").value=nextNum();
  fieldErr($("c-num"),`${why}: ho messo il ${nextNum()}. Scrivi questo numero sul biglietto e premi di nuovo «Crea».`)}
async function createOrder(){
  /* «premi di nuovo»: il secondo tocco vale solo dopo una pausa, così un doppio tocco veloce non conferma */
  if(Date.now()-(S.askT||0)<CONFIRM_GAP)return;
  const msg=$("c-msg");msg.className="msg err";clearFieldErr();
  const b=bill(S.qty,{},S.sqty,ccC());
  if(!b.rr.length&&!b.ss.length&&!b.xx.length){msg.textContent="Aggiungi almeno un menù o un piatto.";return}
  if(!$("c-nome").value.trim()){msg.textContent="";fieldErr($("c-nome"),"Scrivi il nome del cliente.");return}
  let n=parseInt($("c-num").value,10);
  if(!(n>0)){msg.textContent="";fieldErr($("c-num"),"Scrivi un numero d'ordine valido.");return}
  const off=!S.split&&S.pay==="offerto"?0:parsePrice($("c-off").value),toPay=r2(b.due+off),plan=payPlan(b,off),ric=plan.ricevuto||0;
  if(plan.err){const f=plan.sel&&document.querySelector(plan.sel);if(f){msg.textContent="";fieldErr(f,plan.err)}else msg.textContent=plan.err;return}
  const cc=clampCambi(S.cambi,S.qty),probs=stockProblems(b.rr,b.ss,b.xx,cc),key=JSON.stringify([S.qty,S.sqty,cc,probs.map(x=>x.p.id)]);
  if(probs.length){
    if(!isBoss()){msg.textContent=stockBlockMsg(probs);return}
    if(S.stockWarn!==key){S.stockWarn=key;S.askT=Date.now();msg.className="msg warn";msg.textContent=stockTxt(probs)+". Sei master: premi di nuovo «Crea ordine» per venderle lo stesso.";return}}
  const direct=$("c-asp").checked&&S.aspMode==="subito",ckey=JSON.stringify([S.qty,S.sqty,cc,n]);
  if(direct&&S.aspConfirm!==ckey){S.aspConfirm=ckey;S.askT=Date.now();msg.className="msg warn";
    const what=[...b.rr.map(r=>`${r.qta} ${r.nome}`),...b.ss.map(s=>`${s.qta} ${s.nome}`)].join(", ")+(cc.length?` (cambi: ${cambiTxt(cc)})`:"");
    msg.textContent=`Asporto diretto: ${what} vanno subito in cucina e al bar e l'ordine non si potrà più cambiare. Controlla e premi «Conferma e manda in cucina».`;
    $("c-create").textContent="Conferma e manda in cucina";return}
  const auto=!S.numDirty,pren=S.selPren;
  const btn=$("c-create");btn.disabled=true;msg.className="msg";msg.textContent=S.online?"Creo l'ordine…":"Senza rete: l'ordine parte appena torna la connessione. Non chiudere la pagina.";
  const slow=setTimeout(()=>{msg.className="msg err";msg.textContent="Rete lenta: aspetto la connessione per confermare il numero. Non chiudere la pagina."},5000);
  const base={creato:Date.now(),creatoDa:myName(),creatoDaId:S.me?S.me.id:"",nome:$("c-nome").value.trim(),righe:b.rr,extra:b.xx,note:$("c-note").value.trim(),
    coperti:copNow(),tavolo:"",prenotazione:pren||"",importoMenu:b.menu,importoExtra:b.ext,importo:b.tot,incassato:plan.incassato,offerta:plan.offerta,ricevuto:ric>0?ric:0,metodo:plan.metodo,pagamenti:plan.pagamenti,
    ...(plan.offerto>0?{offerto:plan.offerto,offertoDa:plan.offertoDa}:{}),singoli:b.ss,importoSingoli:b.sing,
    ...(cc.length?{cambi:cc}:{}),asporto:$("c-asp").checked,asportoSubito:$("c-asp").checked&&S.aspMode==="subito",portate:coursesFor(b.rr,b.ss,b.xx,cc),v:2};
  if(base.asportoSubito){const now=Date.now();Object.entries(base.portate).forEach(([k,c])=>{c.stato="chiamata";c.t=now;c.da="Asporto";c.daId=S.me?S.me.id:"";const rs=repSnap(k);if(rs)c.rep=rs;const sc=scDefault(base,k);if(sc)c.sc=sc});if(base.bar)base.bar.stato="chiamata"}
  if(S.annMap[n]&&!auto){btn.disabled=false;clearTimeout(slow);numTaken(`Il numero ${n} era di un ordine annullato`);return}
  try{
    let done=false;
    for(let i=0;i<8&&!done;i++){
      if(S.annMap[n]){n=Math.max(n+1,nextNum());continue}
      const order={...base,numero:n};
      const r=await R("ordini/"+n).transaction(cur=>cur===null?order:undefined);
      if(r.committed){done=true;break}
      if(!auto){clearTimeout(slow);numTaken(`Il numero ${n} esiste già`);return}
      n=Math.max(n+1,nextNum());
    }
    clearTimeout(slow);
    if(!done){msg.className="msg err";msg.textContent="Non riesco a trovare un numero libero: riprova.";return}
    S.askPren=null;
    if(pren){const p=S.prenMap[pren];
      if(p){const L=prenLeft(p),v={},s={};
        L.rr.forEach(r=>{const g=Math.min(r.qta,(b.rr.find(x=>x.id===r.id)||{}).qta||0);if(g)v[r.id]=g});
        L.ss.forEach(x=>{const g=Math.min(x.q,(b.ss.find(y=>y.pid===x.id&&y.k==="a")||{}).qta||0);if(g)s[x.id]=g});
        const a={t:Date.now(),...(Object.keys(v).length?{v}:{}),...(Object.keys(s).length?{s}:{})},arr={...prenArr(p),["n"+n]:a},st=prenStato(p,arr);
        if(st==="parziale")S.askPren={id:pren,n,nome:p.nome,txt:prenMancaTxt({...p,arr})};
        R("prenotazioni/"+pren).update({stato:st,ordine:n,["arr/n"+n]:a}).catch(()=>{})}
      else R("prenotazioni/"+pren).update({stato:"arrivata",ordine:n}).catch(()=>{})}
    S.lastNum=n;S.editDone=null;S.undoMsg="";S.numDirty=false;resetForm();$("c-last-wrap").hidden=false;
    if(plan.offerto>0)logChange(`Ordine ${n}${base.nome?" ("+base.nome+")":""}: pasto pagato da ${plan.offertoDa} (${money(plan.offerto)})`);
    renderTicket();prefillNum();msg.className="msg";msg.textContent="";
    const w=$("c-last-wrap");w.classList.remove("flash");void w.offsetWidth;w.classList.add("flash");toTop();
  }catch(e){clearTimeout(slow);msg.className="msg err";msg.textContent=errText(e)}
  finally{btn.disabled=false}
}
$("c-create").addEventListener("click",createOrder);
$("d-toggle").addEventListener("click",()=>{const p=$("d-panel");p.hidden=!p.hidden;$("d-toggle").textContent=p.hidden?"+ Offerta senza ordine":"Chiudi";if(!p.hidden)$("d-amt").focus()});
function paintDPay(){$("d-pay").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.pay===S.dpay)))}
$("d-pay").addEventListener("click",e=>{const b=e.target.closest("button[data-pay]");if(!b)return;S.dpay=b.dataset.pay;paintDPay()});
$("d-go").addEventListener("click",async()=>{
  const v=parsePrice($("d-amt").value),m=$("d-msg");
  if(!(v>0)){m.className="msg err";m.textContent="Scrivi l'importo dell'offerta.";return}
  const id=rid("d");
  try{await R("offerte/"+id).set({id,importo:v,metodo:S.dpay,t:Date.now(),da:myName(),daId:S.me?S.me.id:""});
    m.className="msg ok";m.textContent=`Offerta senza ordine di ${money(v)} registrata (${PAY_LBL[S.dpay]}).`;$("d-amt").value="";S.dpay="contanti";paintDPay();setTimeout(()=>{$("d-panel").hidden=true;$("d-toggle").textContent="+ Offerta senza ordine";m.textContent=""},2500)}
  catch(e){m.className="msg err";m.textContent=errText(e)}
});

/* modifica / annulla ordine */
function openEdit(n){
  const o=orderByNum(n);const m=$(S.editOrder!=null?"x-msg":"c-msg");/* con la modifica aperta #c-form è nascosto */
  if(!o){m.className="msg err";m.textContent=S.annMap[n]?`L'ordine ${n} è già stato annullato.`:`L'ordine ${n||""} non esiste.`;return}
  const locked=isLocked(o),boss=isBoss();S.cf=null;
  /* dopo un giro in Modifica «Crea ordine» rifà il primo tocco con la spiegazione (asporto diretto, porzioni) */
  S.aspConfirm=null;S.stockWarn=null;repaintC();
  /* messaggio: sopra «Salva» in Modifica, in fondo al pannello in Rettifica (lì lo scontrino è nascosto); «Elimina ordine» sempre in fondo al pannello, staccato */
  if(locked)$("x-panel").append($("x-msg"));else $("x-foot").prepend($("x-msg"));$("x-panel").append($("x-del-row"),$("x-confirm-row"));
  m.textContent="";S.editLocked=locked;$("x-body").hidden=locked;$("x-lockmsg").hidden=!locked;$("x-fix").hidden=!locked;
  if(locked){const w=o.cameriereId?nameOf(o.cameriereId,o.cameriere):"";
    $("x-lockmsg").textContent=`${w?`Il cameriere ${w} ha già preso l'ordine`:"L'ordine è già in cucina o al bar"}: non si può più cambiare, ma puoi togliere i piatti che la cucina non ha ancora avuto e restituire i soldi.${boss?" Sei master: puoi anche eliminarlo del tutto (cucina e cameriere vedranno sparire le schede).":""}`;
    S.fix={rm:{},q:{},sq:{},xq:{},amt:null,sig:""}}
  S.editOrder=n;S.xCop=copOf(o);S.ecambi=cambi(o).map(c=>({...c}));S.eqty={};righe(o).forEach(r=>{S.eqty[r.id]=r.qta});S.esqty={};singoli(o).forEach(s=>{S.esqty[s.pid+"|"+s.k]=s.qta});S.xpay=o.metodo==="pos"?"pos":"contanti";$("x-ric").value="";$("x-offby").value=o.offertoDa||"";
  $("x-off").value=o.offerta?o.offerta.toFixed(2).replace(".",","):"";S.xOffOpen=!!o.offerta;paintXOff();$("x-title").textContent=(locked?"Stai correggendo l'ordine ":"Stai modificando l'ordine ")+n+(o.nome?" · "+o.nome:"")+(o.asporto?" · asporto":"");$("x-nome").value=o.nome||"";$("x-note").value=o.note||"";
  $("x-msg").textContent="";$("x-del-row").hidden=locked&&!boss;$("x-confirm-row").hidden=true;$("c-form").hidden=true;$("x-panel").hidden=false;$("c-last-wrap").hidden=true;
  S.xBar=null;askLeave(false);renderEditSteppers();if(locked)renderFix(true);S.xSig0=editSig();S.xBase=orderSig(o);paintBar();
  /* aperto dalla lista sotto: il pannello finisce sopra lo schermo; si scorre solo se il titolo non si vede (sotto la testata fissa) */
  const hd=document.querySelector("header.top"),hb=hd?hd.getBoundingClientRect().bottom:0,r=$("x-title").getBoundingClientRect();
  if(r.top<hb||r.bottom>innerHeight)scrollBy({top:$("x-panel").getBoundingClientRect().top-hb-8,behavior:"smooth"});
}
/* la modifica prende il posto del nuovo ordine, che torna com'era: quantità, campi e pagamento non si toccano */
function closeEdit(){askLeave(false);S.xSig0=null;S.xBase=null;S.editOrder=null;S.fix=null;S.cf=null;S.xBar=null;$("x-panel").hidden=true;$("c-form").hidden=false;
  $("c-lines").innerHTML=receiptHtml("c",S.qty,S.sqty,S.cambi);paintBar()}

/* ---------- rettifica di un ordine già partito ---------- */
function fixCalc(o){
  const F=S.fix,noneCalled=orderCourses(o).every(c=>(c.p.stato||"attesa")==="attesa");
  const rr=righe(o).map(r=>({...r,qta:Math.min(r.qta,F.q[r.id]!=null?F.q[r.id]:r.qta)}));
  let ss=singoli(o).map(s=>({...s,qta:Math.min(s.qta,F.sq[s.pid+"|"+s.k]!=null?F.sq[s.pid+"|"+s.k]:s.qta)}));
  const xx=extras(o).map(x=>({...x,qta:Math.min(x.qta,F.xq[x.id]!=null?F.xq[x.id]:x.qta)}));
  let refund=0;const desc=[];
  righe(o).forEach((r,i)=>{const d=r.qta-rr[i].qta;if(d>0)desc.push(`−${d} ${r.nome}`)});
  const qm={};rr.forEach(r=>{if(r.qta>0)qm[r.id]=r.qta});const r1=rr.filter(r=>r.qta>0);
  /* un piatto del menù tolto resta scritto nell'ordine come cambio «senza …» con il suo prezzo da solo (come «Scala»):
     così importo, Excel, cucina e porzioni vedono il menù senza quel piatto, e una rettifica dopo non lo conta due volte */
  let cc=clampCambi(cambi(o),qm);const noPrice=[];
  orderCourses(o).filter(c=>F.rm[c.k]).forEach(c=>{const p=portataCfg(c.k)||{},kb=kBase(c.k);let nP=0,senzaPrezzo=false;
    const pr=id=>(id==="bimbi"&&p.prezzoBimbi>0)?p.prezzoBimbi:(p.prezzo||0);
    righeFor({...o,righe:r1,cambi:cc},c.k).forEach(u=>{
      if(qm[u.id]){cc.push({m:u.id,da:kb,a:"",q:u.qta,dn:c.l,s:pr(u.id)});nP+=u.qta;if(!(pr(u.id)>0))senzaPrezzo=true;return}
      /* menù dove questo piatto era al posto di un altro: il cambio «al posto di» diventa «senza» quell'altro */
      const sw=u.id.startsWith("c-")&&cc.find(x=>x.a===kb&&u.id==="c-"+x.m+"-"+x.da);
      if(sw){sw.q-=u.qta;cc.push({m:sw.m,da:sw.da,a:"",q:u.qta,dn:sw.dn,s:pr(sw.m)});nP+=u.qta;if(!(pr(sw.m)>0))senzaPrezzo=true}});
    cc=cc.filter(x=>x.q>0);
    if(senzaPrezzo)noPrice.push(c.l);
    ss.filter(s=>s.pid===c.k&&s.qta>0).forEach(s=>{refund+=s.qta*(s.prezzo||0);nP+=s.qta});
    desc.push(`tolto ${c.l} (${nP} ${nP===1?"piatto":"piatti"})`)});
  /* menù: si restituisce la differenza vera, tenendo conto degli sconti dei cambi («Scala» e piatti tolti qui) */
  refund+=Math.max(0,menuNetto(righe(o),cambi(o))-menuNetto(r1,cc));
  singoli(o).forEach((s,i)=>{const d=s.qta-ss[i].qta;if(d>0){refund+=d*(s.prezzo||0);desc.push(`−${d} ${s.nome} singolo`)}});
  extras(o).forEach((x,i)=>{const d=x.qta-xx[i].qta;if(d>0){refund+=d*(x.prezzo||0);desc.push(`−${d} ${x.nome}`)}});
  ss=ss.filter(s=>!F.rm[s.pid]);
  return {rr:r1,cc,ss:ss.filter(s=>s.qta>0),xx:xx.filter(x=>x.qta>0),refund:r2(Math.max(0,Math.min(refund,o.incassato||0))),desc,noneCalled,noPrice};
}
function fixStep(list,qmap,attr,key){return list.map(r=>{const k=key(r),cur=qmap[k]!=null?qmap[k]:r.qta;
  return `<div class="stepper"><span class="name">${esc(r.nome)} <span class="label">${cur<r.qta?"erano "+r.qta:""}</span></span><span class="ctl"><button ${attr}="${esc(k)}" data-max="${r.qta}" data-d="-1" aria-label="Togli ${esc(r.nome)}">−</button><output>${cur}</output><button ${attr}="${esc(k)}" data-max="${r.qta}" data-d="1" ${cur>=r.qta?"disabled":""} aria-label="Rimetti ${esc(r.nome)}">+</button></span></div>`}).join("")}
function refundM(o){return o.metodo==="misto"?((S.fix&&S.fix.m)||"contanti"):o.metodo==="pos"?"pos":"contanti"}
function renderFix(force){
  const o=orderByNum(S.editOrder),F=S.fix,box=$("x-fix");if(!o||!F)return;
  const sig=JSON.stringify([o,{...F,sig:""}]);if(!force&&sig===F.sig)return;F.sig=sig;
  const c=fixCalc(o),pend=orderCourses(o).filter(x=>(x.p.stato||"attesa")==="attesa"),copCh=S.xCop!==copOf(o);
  if(F.amt==null)$("x-fix").dataset.sugg=c.refund;
  const amt=F.amt!=null?F.amt:c.refund;
  box.innerHTML=`<span class="label">Piatti che la cucina non ha ancora</span>
    ${pend.length?`<div class="list">${pend.map(x=>{const off=!!F.rm[x.k];return `<div class="li plain fixrow${off?" off":""}"><span>${off?`<s>${esc(x.l)}</s> <span class="label">tolto</span>`:esc(x.l)}</span><button type="button" class="btn small" data-fixrm="${esc(x.k)}" aria-label="${off?"Rimetti":"Togli"} ${esc(x.l)}">${off?"Rimetti":"Togli"}</button></div>`}).join("")}</div><p class="hint">«Togli» un piatto che non vogliono più o che è finito.</p>`:'<div class="sub">La cucina ha già tutti i piatti.</div>'}
    ${c.noneCalled&&(righe(o).length||singoli(o).length)?`<span class="label">Menù e piatti da soli (la cucina non ha ancora niente)</span>${fixStep(righe(o),F.q,"data-fq",r=>r.id)}${fixStep(singoli(o).map(s=>({...s,nome:s.nome+" singolo"})),F.sq,"data-fsq",s=>s.pid+"|"+s.k)}`:""}
    ${extras(o).length?`<span class="label">Bevande ed extra</span>${fixStep(extras(o),F.xq,"data-fxq",x=>x.id)}`:""}
    ${fixCopRow()}
    <div class="sub">${c.desc.length?esc(c.desc.join(" · ")):copCh?esc(`Coperti ${copOf(o)} → ${S.xCop}`):"Scegli cosa togliere."}</div>
    ${c.noPrice.length?`<div class="note">${esc(c.noPrice.join(", "))}: nel Listino non c'è il prezzo da solo, quindi l'app non sa quanto vale dentro il menù. Scrivi tu quanto restituire.</div>`:""}
    ${o.metodo==="misto"?`<div class="payrow"><span class="label">Restituisci in</span><span class="seg" id="x-fixm">${["contanti","pos"].map(m=>`<button type="button" data-fixm="${m}" aria-pressed="${(F.m||"contanti")===m}">${m==="pos"?"POS":"Contanti"}</button>`).join("")}</span></div>`:""}
    <div class="payrow"><label class="label" for="x-fixamt">Da restituire (${PAY_LBL[refundM(o)]||"contanti"})</label><input type="text" id="x-fixamt" inputmode="decimal" class="pricein" value="${amt?amt.toFixed(2).replace(".",","):""}" placeholder="0,00 €"></div>
    ${c.refund>0&&F.amt!=null&&F.amt!==c.refund?`<div class="sub">Calcolato: ${money(c.refund)}</div>`:""}
    <button class="btn primary big" id="x-fixsave" ${c.desc.length||copCh?"":"disabled"}>${c.desc.length?`Togli${amt>0?" e restituisci "+money(amt):""}`:"Salva i coperti"}</button>`;
}
$("x-fix").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b||!S.fix)return;const F=S.fix;
  if(b.dataset.fixrm){F.rm[b.dataset.fixrm]=!F.rm[b.dataset.fixrm];F.amt=null;renderFix(true);return}
  if(b.dataset.fixm){F.m=b.dataset.fixm;renderFix(true);return}
  if(b.dataset.fcop){S.xCop=Math.max(0,S.xCop+Number(b.dataset.fcop));renderFix(true);return}
  for(const [a,map] of [["fq","q"],["fsq","sq"],["fxq","xq"]])if(b.dataset[a]!=null){const k=b.dataset[a],max=+b.dataset.max,cur=F[map][k]!=null?F[map][k]:max;
    F[map][k]=Math.max(0,Math.min(max,cur+Number(b.dataset.d)));F.amt=null;renderFix(true);return}
  if(b.id==="x-fixsave")saveFix()});
$("x-fix").addEventListener("input",e=>{if(e.target.id==="x-fixamt"&&S.fix){S.fix.amt=parsePrice(e.target.value);S.fix.sig=JSON.stringify([orderByNum(S.editOrder),{...S.fix,sig:""}])}});
$("x-fix").addEventListener("change",e=>{if(e.target.id==="x-fixamt"&&S.fix)renderFix(true)});
async function saveFix(){
  const n=S.editOrder,o=orderByNum(n),m=$("x-msg"),F=S.fix;if(!o||!F)return;m.className="msg err";
  const c=fixCalc(o),late=orderCourses(o).filter(x=>F.rm[x.k]&&(x.p.stato||"attesa")!=="attesa");
  if(late.length){m.textContent=`${late.map(x=>x.l).join(", ")}: è appena stato chiesto alla cucina, non si può più togliere.`;F.rm={};renderFix(true);return}
  const reduced=Object.keys(F.q).some(k=>F.q[k]<(righe(o).find(r=>r.id===k)||{}).qta)||Object.keys(F.sq).length&&singoli(o).some(s=>F.sq[s.pid+"|"+s.k]!=null&&F.sq[s.pid+"|"+s.k]<s.qta);
  if(reduced&&!c.noneCalled){m.textContent="Nel frattempo un piatto è stato chiesto alla cucina: i menù non si possono più togliere.";F.q={};F.sq={};renderFix(true);return}
  if(!c.rr.length&&!c.ss.length&&!c.xx.length){m.textContent="Così non resta niente: per togliere tutto serve «Elimina ordine» (solo il master).";return}
  const cop0=copOf(o),copTxt=S.xCop!==cop0?`Coperti ${cop0} → ${S.xCop}`:"";
  /* cambiano solo i coperti: niente storno, si salva solo il numero */
  if(!c.desc.length){if(!copTxt)return;
    try{await R("ordini/"+n).update({coperti:S.xCop});m.className="msg ok";m.textContent="Coperti salvati.";
      logChange(`Ordine ${n}${o.nome?" ("+o.nome+")":""} rettificato: ${copTxt}`);renderFix(true)}
    catch(e){m.textContent=errText(e)}
    return}
  const amt=r2(Math.max(0,Math.min(F.amt!=null?F.amt:c.refund,o.incassato||0)));
  const cc=c.cc;
  const upd={righe:c.rr,singoli:c.ss,extra:c.xx,importoMenu:menuNetto(c.rr,cc),importoSingoli:importo(c.ss),importoExtra:importo(c.xx)};
  upd.importo=r2(upd.importoMenu+upd.importoSingoli+upd.importoExtra);upd.coperti=S.xCop;
  if(cambi(o).length||cc.length)upd.cambi=cc.length?cc:null;
  const need=coursesFor(c.rr,c.ss,c.xx,cc);
  Object.keys(o.portate||{}).forEach(k=>{if((F.rm[k]||!need[kBase(k)])&&(o.portate[k].stato||"attesa")==="attesa"){upd["portate/"+k]=null;
    /* tolto il giro «dopo» di un piatto: i suoi menù sono già «senza», il conto dei giri non lo aspetta più */
    if(k!==kBase(k)&&o.dopo&&o.dopo[k]!=null)upd["dopo/"+k]=null}});
  upd.incassato=r2((o.incassato||0)-amt);upd.stornato=r2((o.stornato||0)+amt);
  const sid=rid("s"),rm=refundM(o);upd["storni/"+sid]={t:Date.now(),da:myName(),daId:S.me?S.me.id:"",cosa:c.desc.join(", "),importo:amt,metodo:rm};
  if(o.pagamenti&&amt>0)upd["pagamenti/"+sid]={i:-amt,m:rm,t:Date.now()};
  /* se si tolgono piatti a un pasto offerto, cala anche la parte offerta */
  if(o.offerto>0){const nOff=r2(Math.min(o.offerto,Math.max(0,upd.importo-((o.incassato||0)-amt))));if(nOff<o.offerto){upd.offerto=nOff;upd["pagamenti/"+sid+"o"]={i:r2(nOff-o.offerto),m:"offerto",t:Date.now()}}}
  try{await R("ordini/"+n).update(upd);m.className="msg ok";m.textContent="Correzione salvata."+(amt>0?` Restituisci ${money(amt)} (${PAY_LBL[rm]}).`:"");
    logChange(`Ordine ${n}${o.nome?" ("+o.nome+")":""} rettificato: ${c.desc.join(", ")}${copTxt?" · "+copTxt:""}${amt>0?` · restituiti ${money(amt)}`:""}`);
    S.fix={rm:{},q:{},sq:{},xq:{},amt:null,sig:"",m:F.m};renderFix(true)}
  catch(e){m.textContent=errText(e)}
}
/* Modifica: stessi tasti e scontrino del nuovo ordine; «ne restano» conta solo le porzioni in più rispetto all'ordine salvato */
function renderEditSteppers(){
  S.ecambi=clampCambi(S.ecambi,S.eqty);
  const f={righe:buildRighe(S.eqty),singoli:buildSingoli(S.esqty),cambi:ccX()},base=orderByNum(S.editOrder),noMenu=!S.varianti.length;
  $("x-steppers").hidden=noMenu;$("x-menu-h").hidden=noMenu;
  [["x-steppers",S.varianti,S.eqty,"data-estep"],["x-sing","s",S.esqty,"data-esstep"]].forEach(([id,l,q,a])=>{
    const h=l==="s"?singleTilesHtml(q,a,f,base):tilesHtml(l,q,a,f,base);if($(id).dataset.h!==h){$(id).innerHTML=h;$(id).dataset.h=h}});
  $("x-lines").innerHTML=receiptHtml("x",S.eqty,S.esqty,S.ecambi);
  const sl=singlesList();$("x-sing-box").hidden=!sl.length;
  paintTotal("x",bill(S.eqty,{},S.esqty,ccX()),S.xpay);
  paintXCop();
}
/* Coperti in Modifica / Rettifica: partono da quelli salvati e cambiano solo a mano (non seguono i menù) */
function paintXCop(){$("x-cop").value=S.xCop;$("x-coprow").querySelector('button[data-xcop="-1"]').disabled=!(S.xCop>0)}
$("x-coprow").addEventListener("click",e=>{const b=e.target.closest("button[data-xcop]");if(!b)return;S.xCop=Math.max(0,S.xCop+Number(b.dataset.xcop));$("x-cop").value=S.xCop;paintXCop()});
function fixCopRow(){return `<div class="stepper coprow"><label class="name" for="x-fcop">Coperti</label><span class="ctl"><button type="button" data-fcop="-1" ${S.xCop>0?"":"disabled"} aria-label="Un coperto in meno">−</button><output id="x-fcop" class="copin" aria-live="polite">${S.xCop}</output><button type="button" data-fcop="1" aria-label="Un coperto in più">+</button></span></div>`}
/* tasto = +1; «−» nello scontrino = −1 (a zero la riga sparisce) */
$("x-steppers").addEventListener("click",e=>{const b=e.target.closest("button[data-estep]");if(!b||b.disabled)return;
  const id=b.dataset.estep;S.eqty[id]=(S.eqty[id]||0)+1;renderEditSteppers();$("x-msg").textContent=""});
$("x-sing").addEventListener("click",e=>{const b=e.target.closest("button[data-esstep]");if(!b||b.disabled)return;
  const id=b.dataset.esstep;S.esqty[id]=(S.esqty[id]||0)+1;renderEditSteppers();$("x-msg").textContent=""});
$("x-lines").addEventListener("click",e=>{const b=e.target.closest("button[data-rm]");if(!b)return;
  const k=b.dataset.rm,q=k[0]==="m"?S.eqty:S.esqty,id=k.slice(2),f=document.activeElement===b;q[id]=Math.max(0,(q[id]||0)-1);renderEditSteppers();$("x-msg").textContent="";
  if(f){const nb=[...$("x-lines").querySelectorAll("button[data-rm]")].find(x=>x.dataset.rm===k);if(nb)nb.focus()}});
$("x-pay").addEventListener("click",e=>{const b=e.target.closest("button[data-pay]");if(!b)return;S.xpay=b.dataset.pay;renderEditSteppers()});
$("x-off").addEventListener("input",()=>{S.xOffOpen=true;paintXOff();renderEditSteppers()});
/* «+ Offerta» come nel nuovo ordine: apre il campo; col campo pieno non si chiude, si va sul campo */
function paintXOff(){const v=!!$("x-off").value.trim(),open=!!S.xOffOpen||v,b=$("x-off-more");$("x-off-row").hidden=!open;b.setAttribute("aria-expanded",String(open));markOn(b,v)}
$("x-off-more").addEventListener("click",()=>{if($("x-off").value.trim())return;S.xOffOpen=!S.xOffOpen;paintXOff()});
$("x-ric").addEventListener("input",()=>{$("x-ric").classList.remove("bad");if(/ti ha dato|hai ricevuto/.test($("x-msg").textContent))$("x-msg").textContent="";renderEditSteppers()});
$("x-ric").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("x-save").click()}});
$("x-offby").addEventListener("input",()=>{$("x-offby").classList.remove("bad");if(/chi paga/.test($("x-msg").textContent))$("x-msg").textContent=""});
/* «Chiudi» è l'unica uscita: se l'ordine è stato cambiato chiede, con i tasti in un altro punto (un doppio tocco non butta via niente) */
function editSig(){return JSON.stringify(S.editLocked?[S.fix]:[S.eqty,S.esqty,S.ecambi,S.xCop,S.xpay,...["x-nome","x-note","x-off","x-ric","x-offby"].map(id=>$(id).value.trim())])}
function askLeave(on){$("x-leave").hidden=!on;$("x-close").hidden=on;if(on)$("x-leave-no").focus()}
$("x-close").addEventListener("click",()=>{if(S.xSig0!=null&&editSig()!==S.xSig0)askLeave(true);else closeEdit()});
$("x-leave-no").addEventListener("click",()=>askLeave(false));
$("x-leave-yes").addEventListener("click",closeEdit);
/* firma dell'ordine per confrontarlo con quello nel database (chiavi in ordine, senza «id» che aggiunge l'app) */
function orderSig(o){const{id,...x}=o||{};return JSON.stringify(x,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.keys(v).sort().reduce((a,y)=>(a[y]=v[y],a),{}):v)}
/* applica a una copia dell'ordine le stesse scritture di update(): «a/b» scende nei figli, null toglie */
function applyUpd(cur,upd){const o=JSON.parse(JSON.stringify(cur));
  Object.entries(upd).forEach(([p,v])=>{const ks=p.split("/"),last=ks.pop();let d=o;
    for(const k of ks){if(d[k]==null||typeof d[k]!=="object")d[k]={};d=d[k]}
    if(v==null)delete d[last];else d[last]=JSON.parse(JSON.stringify(v))});
  return o}
$("x-save").addEventListener("click",async()=>{
  const n=S.editOrder,o=orderByNum(n),m=$("x-msg");clearFieldErr();if(!o){closeEdit();return}
  if(isLocked(o)){m.className="msg err";m.textContent=LOCK_MSG(n);return}
  const b=bill(S.eqty,{},S.esqty,ccX());
  if(!b.rr.length&&!b.ss.length&&!b.xx.length){m.className="msg err";m.textContent="L'ordine è vuoto. Per toglierlo usa «Elimina ordine».";return}
  /* un pasto offerto resta offerto fino al suo importo; il resto si paga */
  const oOff=o.offerto||0,nOff=r2(Math.min(oOff,b.due)),xoff=parsePrice($("x-off").value);
  const cc=clampCambi(S.ecambi,S.eqty);
  const upd={nome:$("x-nome").value.trim(),note:$("x-note").value.trim(),cambi:cc.length?cc:null,righe:b.rr,extra:b.xx,importoMenu:b.menu,importoExtra:b.ext,importo:b.tot,
    singoli:b.ss,importoSingoli:b.sing,incassato:r2(b.due-nOff),offerta:xoff,coperti:S.xCop};
  if(oOff>0)upd.offerto=nOff;
  const moved=editMoved(o,b,xoff),xp=moved<0&&S.xpay==="offerto"?"contanti":S.xpay;
  /* la differenza si paga come nel nuovo ordine: contanti con «Ricevuto», POS, oppure offerta da qualcuno */
  const bad=(id,t)=>{m.textContent="";fieldErr($(id),t)};
  const ric=moved>0&&xp==="contanti"?parsePrice($("x-ric").value):0,chi=$("x-offby").value.trim();
  let addOff=0;
  if(moved>0&&xp==="offerto"){
    if(!chi){bad("x-offby","Scrivi chi paga il pasto (es. Parrocchia).");return}
    if(moved>r2(b.due-nOff-(o.incassato||0))){m.className="msg err";m.textContent="Si offrono solo i pasti, non l'offerta libera: togli l'offerta in più o scegli Contanti o POS.";return}
    addOff=moved;upd.offerto=r2(nOff+addOff);upd.incassato=r2(b.due-upd.offerto);
    upd.offertoDa=[...new Set([...(o.offertoDa||"").split(", "),chi].filter(Boolean))].join(", ")}
  if(moved>0&&xp==="contanti"){if(!(ric>0)){bad("x-ric","Scrivi quanto ti ha dato il cliente.");return}
    if(ric<moved){m.className="msg err";m.textContent=`Mancano ${money(r2(moved-ric))}: controlla quanto hai ricevuto.`;return}}
  const money1=r2(moved-addOff);
  upd.metodo=money1===0?(o.metodo||(upd.offerto>0?"offerto":"")):(o.metodo&&o.metodo!=="offerto"&&o.metodo!==xp&&(o.incassato||0)>0?"misto":xp);
  /* senza pagamenti salvati (ordine a zero) il primo pagamento si scrive lo stesso, così resta anche il ricevuto */
  if(o.pagamenti||!(r2((o.incassato||0)+(o.offerta||0)+(o.offerto||0))>0)){const pid=rid("p");
    if(moved)upd["pagamenti/"+pid]={i:moved,m:xp,t:Date.now(),...(ric>0?{r:ric}:{}),...(addOff?{chi}:{})};
    if(nOff!==oOff)upd["pagamenti/"+pid+"o"]={i:r2(nOff-oOff),m:"offerto",t:Date.now()}}
  const need=coursesFor(b.rr,b.ss,b.xx,cc);Object.keys(need).forEach(k=>{if(!(o.portate&&o.portate[k]))upd["portate/"+k]=need[k]});
  Object.keys(o.portate||{}).forEach(k=>{if(!need[kBase(k)])upd["portate/"+k]=null});
  const diff=moved;
  const before=orderDesc(righe(o),singoli(o),extras(o),cambi(o)),after=orderDesc(b.rr,b.ss,b.xx,cc);
  try{
    const fresh=orderByNum(n);if(!fresh||isLocked(fresh)){m.className="msg err";m.textContent=fresh?LOCK_MSG(n):"L'ordine non esiste più.";return}
    const sp=stockProblemsDelta(fresh,b.rr,b.ss,b.xx,cc),skey=JSON.stringify([S.eqty,S.esqty,cc]);
    if(sp.length){m.className="msg err";if(!isBoss()){m.textContent=stockBlockMsg(sp);return}
      if(S.editStockWarn!==skey){S.editStockWarn=skey;m.textContent=stockTxt(sp)+". Sei master: premi di nuovo «Salva» per farlo lo stesso.";return}}
    /* transazione: l'ordine si salva solo se nel database è ancora com'era quando hai aperto la Modifica.
       Se nel frattempo un cameriere l'ha preso o ha chiamato un piatto (o un'altra cassa l'ha cambiato) non si salva niente */
    let why="";
    const tr=await R("ordini/"+n).transaction(cur=>{
      if(cur==null){why="gone";return}
      if(isLocked(cur)){why=(cur.cameriereId&&nameOf(cur.cameriereId,cur.cameriere))||"lock";return}
      if(orderSig(cur)!==(S.xBase||orderSig(o))){why="changed";return}
      return applyUpd(cur,upd)});
    if(!tr.committed){m.className="msg err";
      m.textContent=why==="gone"?"L'ordine non esiste più.":why==="lock"?LOCK_MSG(n):why!=="changed"?`L'ordine ${n} l'ha appena preso il cameriere ${why}: non ho salvato niente. Per aggiungere qualcosa crea un nuovo ordine.`:"L'ordine è stato appena cambiato da un altro telefono: non ho salvato niente. Chiudi, riapri l'ordine e rifai la modifica.";return}
    const money2=addOff?`Altri ${money(diff)} offerti da ${chi}.`:diff>0?`Incassa altri ${money(diff)} (${PAY_LBL[xp]})${ric>diff?`: resto ${money(r2(ric-diff))}`:""}.`:diff<0?`Restituisci ${money(-diff)}.`:"Nessuna differenza da incassare.";
    /* in grande solo quello che c'è da fare adesso: il resto (verde), l'incasso o quanto restituire (rosso); il resto va sotto, piccolo */
    const rest=diff>0&&ric>diff,main=addOff?null:rest?{l:"Dai resto",v:r2(ric-diff),k:"give"}:diff>0?{l:`Incassa (${PAY_LBL[xp]})`,v:diff,k:"in"}:diff<0?{l:"Restituisci",v:-diff,k:"give"}:null;
    const txt=rest?`Incassati ${money(diff)} (${PAY_LBL[xp]}).`:main?"":money2;
    /* il pannello si chiude, torna il nuovo ordine com'era e l'esito va nel riquadro dell'ultimo ordine */
    $("x-ric").value="";m.textContent="";closeEdit();
    S.editDone={n,main,txt};S.lastNum=n;S.undoMsg="";$("c-last-wrap").hidden=false;renderTicket();
    {const w=$("c-last-wrap");w.classList.remove("flash");void w.offsetWidth;w.classList.add("flash")}toTop();
    const ch=[before!==after?`${before} → ${after}`:"",(o.nome||"")!==upd.nome?`nome «${o.nome||""}» → «${upd.nome}»`:"",(o.note||"")!==upd.note?"note cambiate":"",copOf(o)!==upd.coperti?`Coperti ${copOf(o)} → ${upd.coperti}`:"",diff?(addOff?`offerti altri ${money(diff)} da ${chi}`:diff>0?`incassati altri ${money(diff)}`:`restituiti ${money(-diff)}`):""].filter(Boolean).join(" · ");
    if(ch)logChange(`Ordine ${n} modificato: ${ch}`)}
  catch(e){m.className="msg err";m.textContent=errText(e)}
});
$("x-del").addEventListener("click",()=>{$("x-confirm-q").textContent=`Eliminare l'ordine ${S.editOrder}? Sparisce anche per cucina e camerieri.`;$("x-del-row").hidden=true;$("x-confirm-row").hidden=false;$("x-del-no").focus()});
$("x-del-no").addEventListener("click",()=>{$("x-del-row").hidden=false;$("x-confirm-row").hidden=true});
$("x-del-yes").addEventListener("click",async()=>{
  const n=S.editOrder,o=orderByNum(n);if(!o){closeEdit();return}
  const boss=!!S.me&&hasRole(S.me,"master");
  if(isLocked(o)&&!boss){$("x-confirm-row").hidden=true;$("x-del-row").hidden=false;$("x-msg").className="msg err";$("x-msg").textContent=LOCK_MSG(n);return}
  try{await burnOrder(n,o,r2((o.incassato||0)+(o.offerta||0)),isLocked(o)?"dal master dopo la partenza":"");
    closeEdit();const m=$("c-msg");const back=r2((o.incassato||0)+(o.offerta||0));m.className="msg ok";m.textContent=`Ordine ${n} eliminato.`+(back>0?` Restituisci ${money(back)}${o.offerta>0?` (di cui ${money(o.offerta)} di offerta, se la vogliono indietro)`:""}.`:"")}
  catch(e){$("x-msg").className="msg err";$("x-msg").textContent=errText(e)}
});

