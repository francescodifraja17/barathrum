'use strict';
/* ===== BARATHRUM — regole e motore della partita (nessun accesso al DOM: si prova anche da node) ===== */

const MINP=4, MAXP=10;
/* gli impostori sono da 1 a 4, ma devono restare meno degli innocenti: altrimenti la partita finirebbe prima di cominciare */
const maxImp=n=>Math.max(1,Math.min(4,Math.ceil(n/2)-1));

/* ---- i dieci personaggi ---- */
const CHARS={
 Reduce:{g:'m',d:'Veterano di guerra con un occhio d\'ottone. Scorte, risse e sparatorie: è fatto per combattere.',
  ab:'Istinto di sopravvivenza',ad:'Una volta per partita, se di notte viene scelto come vittima, sopravvive all\'attacco. Scatta da solo e protegge soltanto lui.',kind:'passive',once:1,fn:'Sopravvivenza'},
 Professore:{g:'m',d:'Occhiali e giacca di tweed. Smonta serrature, meccanismi e automi. Cerca una collega scomparsa alla Tesla.',
  ab:'Analisi meccanica',ad:'Una volta per partita esamina un giocatore e scopre se la sua mente presenta un\'anomalia. Un\'anomalia non vuol dire per forza impostore.',kind:'target',once:1,fn:'Indagine'},
 Fuochista:{g:'m',d:'Braccio d\'ottone a pistoni, una vita davanti alle caldaie. Ripara, modifica e sabota.',
  ab:'Sabotaggio',ad:'Una volta per partita sceglie un giocatore: ogni azione notturna diretta contro di lui viene annullata, attacco compreso. Non scopre chi l\'aveva compiuta.',kind:'target',once:1,self:1,fn:'Sabotaggio'},
 Diva:{g:'f',d:'Abito rosso e voce da palcoscenico. Invitata al gala della Tesla, apre porte che agli altri restano chiuse.',
  ab:'Seduzione',ad:'Una volta per partita attira un giocatore lontano dagli altri: quella notte non può usare la sua abilità speciale. Non scopre la sua fazione.',kind:'target',once:1,fn:'Blocco'},
 Dirigente:{g:'m',d:'Completo nero e impianti discreti sul collo. Fa revisioni dei conti, corrompe e dà ordini.',
  ab:'Manipolazione dei registri',ad:'Una volta per partita sceglie un giocatore: quella notte ogni indagine su di lui dà il risultato opposto. Può proteggere un innocente o coprire un impostore.',kind:'target',once:1,self:1,fn:'Depistaggio'},
 Cronista:{g:'f',d:'Trench e taccuino. Scrive cronaca nera per l\'Evening Courier e segue una soffiata sul treno.',
  ab:'Fonte anonima',ad:'Ogni notte tiene d\'occhio un giocatore: il riepilogo dirà quante persone sono passate da lui. Mai chi.',kind:'target',fn:'Informazioni'},
 Detective:{g:'m',d:'Ex poliziotto diventato investigatore privato. Cerca il marito sparito di una vedova.',
  ab:'Pedinamento',ad:'Ogni notte segue un giocatore e scopre se ha compiuto un\'azione notturna. Non scopre quale azione, né il bersaglio.',kind:'target',fn:'Pedinamento'},
 Infermiera:{g:'f',d:'Ha fatto i turni di notte al Bellevue ed è stata chiamata al Memoriale. Cura la squadra.',
  ab:'Pronto soccorso',ad:'Ogni notte protegge un giocatore dall\'eliminazione. Mai la stessa persona per due notti di fila. Può proteggere sé stessa una sola volta.',kind:'target',self:1,fn:'Protezione'},
 Reverendo:{g:'m',d:'Prete di Hell\'s Kitchen che ha seppellito troppi operai morti «di fumo». Resiste meglio degli altri alle Voci.',
  ab:'Benedizione',ad:'Ogni notte prega su un giocatore, anche su sé stesso: gli toglie 30 di Risonanza. Lui resiste alle Voci: la sua Risonanza sale la metà.',kind:'target',self:1,fn:'Purificazione'},
 Jazzista:{g:'m',d:'Trombettista del Blue Valve, ad Harlem. Quando suona, qualcuno canta con lui: sente le Voci prima di tutti.',
  ab:'Sinfonia delle Voci',ad:'Una volta per partita ascolta le Voci e riceve un indizio su quanti impostori sono ancora attivi tra i superstiti. Nessun nome.',kind:'free',once:1,fn:'Percezione'}
};
const CHAR_ORDER=['Reduce','Professore','Fuochista','Diva','Dirigente','Cronista','Detective','Infermiera','Reverendo','Jazzista'];
const ART={Reduce:'il',Professore:'il',Fuochista:'il',Diva:'la',Dirigente:'il',Cronista:'la',Detective:'il',Infermiera:'l\'',Reverendo:'il',Jazzista:'il'};
const theC=c=>ART[c]+(ART[c].endsWith('\'')?'':' ')+c;

/* ---- le azioni di Tesla: una sola per notte, scelta dal gruppo degli impostori ---- */
const TACT={
 interf:{n:'Interferenza',d:'Un giocatore, stanotte, non riesce a usare la sua abilità speciale.'},
 traccia:{n:'Falsa traccia',d:'Lasci su un giocatore un segno fuorviante: le indagini di stanotte lo vedranno come sospetto.'},
 oscura:{n:'Oscuramento',d:'Il riepilogo non dirà chi si è salvato, né i sabotaggi, i blocchi e la Fonte anonima.',free:1}
};
/* ---- la Risonanza: ognuno ha la sua, da 0 a 100. A 100 Tesla prende il corpo: il giocatore diventa un impostore ---- */
const RIS={start:10,night:5,death:5,onda:20,fuoco:45,bless:30,max:100};
const RMODE={onda:{n:'Onda',d:'+'+RIS.onda+' di Risonanza a tutti i giocatori vivi.'},fuoco:{n:'Fuoco',d:'+'+RIS.fuoco+' di Risonanza a un giocatore solo.'}};
/* quanta Risonanza riceve davvero un giocatore: gli impostori sono la sorgente, il Reverendo resiste */
function risAdd(x,v){ const p=G.pl[x]; if(!p||!p.alive||p.imp)return 0; const d=p.c==='Reverendo'&&v>0?Math.ceil(v/2):v; p.ris=Math.max(0,Math.min(RIS.max,(p.ris||0)+d)); return d; }
const risAll=v=>alive().forEach(x=>risAdd(x,v));
/* la barra pubblica: il Motore Primo, la media della Risonanza di chi è ancora vivo e umano */
function risAvg(){ const a=alive().filter(x=>!G.pl[x].imp); G.ris=a.length?Math.round(a.reduce((s,x)=>s+(G.pl[x].ris||0),0)/a.length):0; return G.ris; }

/* ---- il Corrotto: qualcuno che ha respirato troppo Nerofondo. Non è un impostore e non uccide; gioca per sé o per Tesla ---- */
const CORR={
 devoto:{n:'Il Devoto',d:'Le Voci ti hanno promesso un posto accanto a Tesla. **Vinci se vincono gli impostori**, anche da morto. Non sai chi sono, e loro non sanno di te. Alle indagini risulti innocente: depista, accusa, confondi.'},
 fumatore:{n:'Il Fumatore',d:'Il Nerofondo ti ha bruciato il buonsenso: vuoi che ti condannino. **Vinci da solo se il gruppo ti vota fuori di giorno**, e la partita finisce lì. Se muori di notte, hai perso. Sembra colpevole, ma non troppo.'},
 profeta:{n:'Il Profeta del Nerofondo',d:'Ogni notte lasci il segno del fumo sulla fronte di un giocatore: è un tuo **convertito**, e non lo sa. **Vinci anche tu**, chiunque vinca la partita, se alla fine sei vivo con almeno due convertiti vivi.'}
};
const COR_KEYS=['devoto','fumatore','profeta'];

/* ---- stato ---- */
let G=null;
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=rnd(i+1); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; };
const pick=a=>a[rnd(a.length)];

function newMatch(names,nImp,opt){
 const n=names.length;
 if(n<MINP||n>MAXP)throw new Error('giocatori');
 nImp=Math.max(1,Math.min(maxImp(n),nImp|0));
 const chars=shuffle(CHAR_ORDER.slice()).slice(0,n);
 const imp=shuffle(names.map((x,i)=>i)).slice(0,nImp);
 G={v:1,day:0,phase:'deal',k:0,
  pl:names.map((nm,i)=>({name:nm,c:chars[i],imp:imp.indexOf(i)>=0,alive:true,out:null,used:{},self:0,cor:null,conv:false,ris:RIS.start,tras:null})),
  vote:(opt&&opt.vote)||'segreto',timer:(opt&&opt.timer)||180,
  night:null,last:null,log:[],winner:null,nurseLast:{},tiebreak:null,ris:RIS.start,rt:null,voices:[],hist:[]};
 /* il Corrotto compare a caso (o sempre, o mai), da 5 giocatori in su */
 const cm=(opt&&opt.cor)||'caso';
 if(n>=5&&(cm==='sempre'||(cm==='caso'&&Math.random()<.6))){ const inn=G.pl.map((p,i)=>i).filter(i=>!G.pl[i].imp); G.pl[pick(inn)].cor=pick(COR_KEYS); }
 return G;
}
const alive=()=>G.pl.map((p,i)=>i).filter(i=>G.pl[i].alive);
const impAlive=()=>alive().filter(i=>G.pl[i].imp);
const innAlive=()=>alive().filter(i=>!G.pl[i].imp);
const nm=i=>G.pl[i]?G.pl[i].name:'?';
const nmList=a=>{ const n=a.map(nm); return n.length<2?n.join(''):n.slice(0,-1).join(', ')+' e '+n[n.length-1]; };

function winCheck(){
 if(G.winner)return G.winner;
 if(!impAlive().length){ G.winner='inn'; return 'inn'; }
 if(impAlive().length>=innAlive().length){ G.winner='imp'; return 'imp'; }
 return null;
}

/* ---- la notte ---- */
function nightStart(){
 G.day++;
 G.night={ord:alive(),k:0,ab:{},kv:{},sp:null,rs:null};
 G.phase='night'; G.k=0;
}
/* cosa può fare il giocatore i con la sua abilità stanotte */
function abAvail(i){
 const p=G.pl[i], C=CHARS[p.c];
 if(C.kind==='passive')return false;
 if(C.once&&p.used.ab)return false;
 return true;
}
function abTargets(i){
 const p=G.pl[i], C=CHARS[p.c];
 if(C.kind!=='target')return [];
 return alive().filter(t=>{
  if(t===i)return !!C.self&&!(p.c==='Infermiera'&&p.self>=1);
  if(p.c==='Infermiera'&&G.nurseLast[i]===t)return false;
  return true;
 });
}
const killTargets=i=>alive().filter(t=>!G.pl[t].imp);
const spTargets=i=>alive().filter(t=>t!==i);
/* la scelta di un giocatore: {ab:{t}|null, kill:t|undefined, rs:{m,t}|undefined, sp:{k,t}|undefined}.
   Un impostore sceglie: votare la vittima, oppure usare la Risonanza (una sola per notte, per tutto il gruppo) */
const risTargets=i=>killTargets(i);
function nightAct(i,ch){
 const N=G.night; if(!N||N.ord.indexOf(i)<0||N.ab[i]!==undefined)return false;
 const p=G.pl[i];
 let ab=null;
 if(ch.ab){
  if(!abAvail(i))return false;
  const C=CHARS[p.c];
  if(C.kind==='target'){ if(abTargets(i).indexOf(+ch.ab.t)<0)return false; ab={t:+ch.ab.t}; }
  else ab={t:null};
 }
 if(p.imp){
  if(ch.rs){
   if(N.rs&&N.rs.by!==i)return false;
   if(!RMODE[ch.rs.m])return false;
   if(ch.rs.m==='fuoco'&&risTargets(i).indexOf(+ch.rs.t)<0)return false;
  } else if(ch.kill==null||killTargets(i).indexOf(+ch.kill)<0)return false;
  if(ch.rs)N.rs={m:ch.rs.m,t:ch.rs.m==='fuoco'?+ch.rs.t:null,by:i};
  else N.kv[i]=+ch.kill;
  if(ch.sp&&!N.sp&&TACT[ch.sp.k]){
   const free=TACT[ch.sp.k].free;
   if(!free&&spTargets(i).indexOf(+ch.sp.t)<0)return false;
   N.sp={k:ch.sp.k,t:free?null:+ch.sp.t,by:i};
  }
 }
 if(p.cor==='profeta'){ if(ch.conv==null||convTargets(i).indexOf(+ch.conv)<0)return false; N.cv=+ch.conv; }
 N.ab[i]=ab;
 return true;
}
const convTargets=i=>alive().filter(t=>t!==i);
function killChoice(){
 const N=G.night, c={};
 Object.keys(N.kv).forEach(i=>{ const t=N.kv[i]; c[t]=(c[t]||0)+1; });
 const ks=Object.keys(c); if(!ks.length)return -1;
 const mx=Math.max(...ks.map(k=>c[k]));
 return +pick(ks.filter(k=>c[k]===mx));
}
/* risoluzione: interferenze e seduzione, sabotaggio, registri, falsa traccia, protezione, attacco, indagini.
   Il riepilogo è uno solo, per tutti: dice cosa è successo, mai chi l'ha fatto. */
function nightResolve(){
 const N=G.night, P=G.pl, rep=[];
 const used=i=>!!N.ab[i];
 const role=i=>P[i].c;
 const by=c=>N.ord.filter(i=>role(i)===c&&used(i));
 const blocked={}, sab={}, inv={}, fake={}, prot={};
 const sp=N.sp, dark=!!(sp&&sp.k==='oscura');
 let nBlock=0, nSab=0;
 /* 1. l'interferenza di Tesla, poi la Diva */
 if(sp&&sp.k==='interf'){ blocked[sp.t]=1; }
 by('Diva').forEach(i=>{ if(blocked[i])return; blocked[N.ab[i].t]=1; });
 const ok=i=>used(i)&&!blocked[i];
 nBlock=N.ord.filter(i=>(used(i)||(P[i].imp&&false))&&blocked[i]).length;
 /* 2. il Fuochista */
 by('Fuochista').forEach(i=>{ if(!ok(i))return; sab[N.ab[i].t]=i; });
 /* 3. registri e falsa traccia (il sabotaggio li annulla) */
 by('Dirigente').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; if(sab[t]!=null){ nSab++; return; } inv[t]=i; });
 if(sp&&sp.k==='traccia'){ if(sab[sp.t]!=null)nSab++; else fake[sp.t]=1; }
 /* 4. la Risonanza: il Motore la alza a tutti ogni notte; gli impostori possono spingerla con l'Onda o con il Fuoco */
 G.rt=null; risAll(RIS.night);
 const rs=N.rs;
 if(rs&&rs.m==='onda')risAll(RIS.onda);
 if(rs&&rs.m==='fuoco'){ if(sab[rs.t]!=null)nSab++; else { risAdd(rs.t,RIS.fuoco); G.rt=rs.t; } }
 /* 5. l'Infermiera */
 by('Infermiera').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; prot[t]=i; G.nurseLast[i]=t; if(t===i)P[i].self++; });
 N.ord.filter(i=>role(i)==='Infermiera'&&!ok(i)).forEach(i=>{ G.nurseLast[i]=null; });
 /* 6. l'attacco */
 const k=killChoice(); let dead=-1, saved=null;
 if(k>=0){
  if(sab[k]!=null){ saved='sab'; nSab++; }
  else if(prot[k]!=null)saved='prot';
  else if(role(k)==='Reduce'&&!P[k].used.ab){ saved='red'; P[k].used.ab=1; }
  else { dead=k; P[k].alive=false; P[k].out={how:'notte',day:G.day}; }
 }
 /* il Profeta segna un convertito (il sabotaggio lo ferma) */
 if(N.cv!=null){ if(sab[N.cv]!=null)nSab++; else P[N.cv].conv=true; }
 /* la prima riga, sul giornale, è l'unica con un nome: quello di chi è morto */
 if(dead>=0)rep.push(`All'alba trovate **${nm(dead)}** immobile, gli occhi aperti, un filo di fumo nero sulle labbra. Esce dalla partita. Chi fosse davvero, resta un segreto.`);
 else rep.push(k>=0?'All\'alba siete ancora tutti vivi.':'All\'alba siete ancora tutti vivi. Stanotte nessuno è stato preso di mira.');
 /* il riepilogo: mai nomi, solo cosa è successo. Chi ha agito si riconosce, gli altri devono indovinare */
 const W=a=>pick(a);
 if(dark)rep.push(W(['Il **Nerovapore** ha coperto la notte: molte cose, stavolta, restano nel buio.','Una nebbia nera è scesa dalle grate: di stanotte si sa poco, e quel poco è confuso.']));
 else {
  if(saved==='prot')rep.push(W(['Un colpo nel buio è andato a vuoto: una mano premurosa era arrivata prima.','Una lama ha cercato un respiro, ma accanto a quel letto c\'era chi vegliava.','La vittima designata è ancora qui: cure silenziose l\'hanno strappata alla notte.']));
  if(saved==='red')rep.push(W(['La vittima designata si è svegliata un attimo prima del colpo, e se l\'è cavata da sola.','Un attacco ha trovato un vecchio istinto da trincea: chi doveva morire si è difeso da sé.']));
  if(nSab)rep.push(W(['Un\'azione rivolta contro uno di voi si è inceppata: ingranaggi manomessi, serrature bloccate.','Mani esperte hanno messo fuori uso qualcosa che doveva colpire uno dei vostri.']));
  if(nBlock)rep.push(nBlock>1?W(['Più di una persona è stata trattenuta lontano dagli altri: le loro abilità sono rimaste in tasca.','Alcuni di voi hanno passato la notte distratti altrove, e non hanno potuto agire.']):W(['Uno di voi è stato trattenuto lontano dagli altri: la sua abilità è rimasta in tasca.','Una voce suadente ha distratto chi voleva agire: stanotte la sua abilità non ha funzionato.']));
 }
 if(rs&&rs.m==='onda')rep.push(W(['Un\'onda di Voci ha attraversato il rifugio: stanotte tutti avete sentito il ronzio.','Il Motore ha cantato più forte del solito: le Voci sono entrate in ogni testa.']));
 if(G.rt!=null)rep.push(W(['Le Voci hanno scelto una testa e ci hanno cantato dentro tutta la notte.','Una mente si sveglia piena di ronzii: le Voci l\'hanno visitata da vicino.']));
 /* indagini (dopo l'attacco: chi muore stanotte viene comunque esaminato) */
 const look=(t,truth)=>{ let r=truth||!!fake[t]; if(inv[t]!=null)r=!r; return r; };
 by('Professore').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; P[i].used.ab=1; const r=look(t,P[t].imp);
  rep.push(r?W(['Una mente è stata osservata a lungo: presenta **un\'anomalia**.','Occhi attenti hanno studiato uno di voi: i suoi pensieri seguono un ritmo che non è il suo. **Anomalia.**']):W(['Una mente è stata osservata a lungo: **nessuna anomalia**.','Occhi attenti hanno studiato uno di voi: pensieri ordinati, riflessi normali. **Nessuna anomalia.**'])); });
 by('Detective').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; const acted=!!(N.ab[t]||(P[t].imp&&(N.kv[t]!=null||(rs&&rs.by===t)))||(P[t].cor==='profeta'&&N.cv!=null)); const r=look(t,acted);
  rep.push(r?W(['Un\'ombra ne ha seguita un\'altra nei corridoi: la persona pedinata **ha lasciato il suo giaciglio**.','Passi silenziosi dietro passi silenziosi: chi era seguito, stanotte, **si è mosso**.']):W(['Un\'ombra ne ha seguita un\'altra fino all\'alba: la persona pedinata **non si è mossa**.','Chi era tenuto d\'occhio da vicino **è rimasto nel suo giaciglio** tutta la notte.'])); });
 by('Cronista').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; const v=new Set();
  N.ord.forEach(x=>{ if(x===i||x===t)return; if(N.ab[x]&&N.ab[x].t===t)v.add(x); if(P[x].imp&&N.kv[x]===t)v.add(x); if(sp&&sp.by===x&&sp.t===t)v.add(x); if(rs&&rs.by===x&&rs.t===t)v.add(x); if(P[x].cor==='profeta'&&N.cv===t)v.add(x); });
  const nv=v.size, q=nv===0?'**non è passato nessuno**':nv===1?'è passata **una persona**':'sono passate **'+nv+' persone**';
  if(dark)rep.push('Un taccuino ha provato a contare i passi intorno a un giaciglio, ma il fumo ha cancellato tutto.');
  else rep.push(W(['Un taccuino ha contato i passi intorno a un giaciglio: stanotte da lì '+q+'.','Una fonte anonima ha sorvegliato un letto fino all\'alba: da lì '+q+'.'])); });
 by('Jazzista').forEach(i=>{ if(!ok(i))return; P[i].used.ab=1; const c=impAlive().length, o=c+(c<=1?1:pick([-1,1])), a=shuffle([c,o]);
  rep.push(W(['Una melodia lenta ha ascoltato le Voci: tra i superstiti ci sono **'+a[0]+' oppure '+a[1]+'** presenze di Tesla.','Qualche nota suonata piano ha fatto rispondere le Voci: le presenze di Tesla ancora vive sono **'+a[0]+' oppure '+a[1]+'**.']).replace('**1 oppure 2** presenze','**1 oppure 2** presenze')); });
 ['Fuochista','Diva','Dirigente'].forEach(c=>by(c).forEach(i=>{ if(ok(i))P[i].used.ab=1; }));
 if(dead>=0)risAll(RIS.death); /* ogni morto è una coscienza in più per il Motore */
 /* la Benedizione del Reverendo arriva per ultima e abbassa la Risonanza */
 const blessed=[];
 by('Reverendo').forEach(i=>{ if(!ok(i))return; const t=N.ab[i].t; if(!P[t].alive)return; P[t].ris=Math.max(0,(P[t].ris||0)-RIS.bless); blessed.push(t); });
 if(blessed.length&&!dark)rep.push(W(['Una preghiera sussurrata ha zittito per un po\' le Voci nella testa di uno di voi.','Qualcuno ha dormito sereno, stanotte: una benedizione ha allontanato il ronzio.']));
 /* a 100 Tesla prende il corpo: il giocatore diventa un impostore */
 const tras=alive().filter(x=>!P[x].imp&&(P[x].ris||0)>=RIS.max);
 tras.forEach(x=>{ P[x].imp=true; P[x].cor=null; P[x].conv=false; P[x].tras=G.day; });
 if(tras.length)rep.push(tras.length>1?'Stanotte **più di una persona** ha smesso di essere soltanto se stessa. Le Voci, adesso, hanno altri occhi tra voi.':W(['Stanotte **qualcuno** ha smesso di essere soltanto se stesso. Le Voci, adesso, hanno un paio d\'occhi in più tra voi.','Il Motore ha finito il suo lavoro su **uno di voi**: Tesla ha un corpo nuovo, e siede in mezzo a voi.']));
 risAvg();
 G.last={pub:rep,dead:dead};
 histNight({blocked,sab,inv,fake,prot,k,dead,saved,dark,ok,rs,tras});
 G.log.push({day:G.day,dead:dead,saved:saved,sp:sp?sp.k:null,rs:rs?rs.m:null,tras:tras.length});
 G.night=null;
 return G.last;
}
const impOf=()=>G.pl.map((p,i)=>i).filter(i=>G.pl[i].imp&&G.pl[i].alive);

/* ---- il voto ---- */
function voteStart(cands){
 G.vt={cands:cands||null,ord:alive(),k:0,v:{}};
}
const voteOpts=i=>alive().filter(t=>t!==i&&(!G.vt.cands||G.vt.cands.indexOf(t)>=0));
function voteCast(i,t){ const V=G.vt; if(V.ord.indexOf(i)<0||V.v[i]!==undefined)return false; t=+t; if(t!==-1&&voteOpts(i).indexOf(t)<0)return false; V.v[i]=t; return true; }
/* conteggio: chi ha più voti esce; «nessuno» con altrettanti voti vince; pari tra due o più giocatori = ballottaggio, poi nessuno */
function voteTally(){
 const V=G.vt, c={};
 Object.keys(V.v).forEach(i=>{ const t=V.v[i]; c[t]=(c[t]||0)+1; });
 const ppl=Object.keys(c).map(Number).filter(t=>t>=0);
 const top=ppl.length?Math.max(...ppl.map(t=>c[t])):0, none=c[-1]||0;
 const res={c:c,out:-1,tie:null};
 if(!top||none>=top){ res.kind='none'; return res; }
 const lead=ppl.filter(t=>c[t]===top);
 if(lead.length>1){ if(!V.cands){ res.kind='tie'; res.tie=lead; } else res.kind='tie2'; return res; }
 res.kind='out'; res.out=lead[0];
 return res;
}
function voteApply(res){
 histVote(res,G.vt);
 if(res.kind==='out'){ const p=G.pl[res.out]; p.alive=false; p.out={how:'voto',day:G.day}; risAll(RIS.death); risAvg(); if(p.cor==='fumatore')G.winner='fum'; }
 G.vres=res;
}

/* chi ha vinto davvero, Corrotto compreso */
function winners(){
 const W=G.winner, out={main:W,extra:[]};
 G.pl.forEach((p,i)=>{
  if(p.cor==='devoto'&&W==='imp')out.extra.push(i);
  if(p.cor==='profeta'&&W!=='fum'&&p.alive&&G.pl.filter(q=>q.conv&&q.alive).length>=2)out.extra.push(i);
 });
 return out;
}

/* ---- la cronologia: chi ha fatto cosa, svelata solo a fine partita ---- */
const who=i=>nm(i)+' ('+G.pl[i].c+(G.pl[i].imp?', impostore':G.pl[i].cor?', '+CORR[G.pl[i].cor].n.replace(/^Il /,'').toLowerCase():'')+')';
function histDay(){ let h=G.hist.find(x=>x.day===G.day); if(!h){ h={day:G.day,n:[],d:[]}; G.hist.push(h); } return h; }
function histNight(o){
 const N=G.night, P=G.pl, H=histDay().n, bl=i=>o.blocked[i]?' — ma è stato bloccato':'';
 N.ord.forEach(i=>{
  const p=P[i], a=N.ab[i];
  if(p.imp&&N.kv[i]!=null)H.push(`${who(i)} ha votato di uccidere ${nm(N.kv[i])}.`);
  if(o.rs&&o.rs.by===i)H.push(`${who(i)} ha usato la Risonanza: ${o.rs.m==='onda'?'Onda su tutti':'Fuoco su '+nm(o.rs.t)}.`);
  if(N.sp&&N.sp.by===i)H.push(`${who(i)} ha usato ${TACT[N.sp.k].n}${N.sp.t!=null?' su '+nm(N.sp.t):''}.`);
  if(p.cor==='profeta'&&N.cv!=null)H.push(`${who(i)} ha segnato ${nm(N.cv)} con il fumo.`);
  if(!a)return;
  const t=a.t, T=t!=null&&t>=0?nm(t):'';
  const v={Professore:`ha studiato la mente di ${T}`,Fuochista:`ha sabotato le azioni contro ${T}`,Diva:`ha trattenuto ${T}`,Dirigente:`ha manipolato i registri su ${T}`,Cronista:`ha tenuto d'occhio ${T}`,Detective:`ha pedinato ${T}`,Infermiera:`ha protetto ${T}`,Reverendo:`ha benedetto ${T}`,Jazzista:`ha ascoltato le Voci`}[p.c]||'ha usato la sua abilità';
  H.push(`${who(i)} ${v}${bl(i)}.`);
 });
 (o.tras||[]).forEach(x=>H.push(`⟁ ${nm(x)} ha raggiunto 100 di Risonanza: Tesla ha preso il suo corpo, ora è un impostore.`));
 if(o.k>=0)H.push(o.dead>=0?`☠ ${nm(o.dead)} è stato ucciso.`:`${nm(o.k)} è stato attaccato ma si è salvato (${o.saved==='prot'?'protetto':o.saved==='sab'?'sabotaggio':'istinto'}).`);
}
function histVote(res,V){
 const H=histDay().d;
 if(V&&V.v&&Object.keys(V.v).length){ Object.keys(V.v).forEach(i=>{ const t=V.v[i]; H.push(`${who(+i)} ha votato ${t<0?'nessuno':nm(t)}.`); }); }
 else if(V&&V.voice||G.vote==='a voce')H.push('Voto a voce.');
 H.push(res.kind==='out'?`⚖ ${nm(res.out)} è stato votato fuori.`:res.kind==='tie'?`Pareggio tra ${nmList(res.tie)}: ballottaggio.`:'Nessuno è stato votato fuori.');
}
