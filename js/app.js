/* Refrigerant Selector Lab – Step 1 selection guideline, Step 2 cycle tuning, chart and missions. */
'use strict';
const PRESETS=[
 {id:'chill',name:'Process chiller: 7 °C water, air-cooled at 35 °C',mode:'cool',src:7,snk:35,ref:'R1234zeE'},
 {id:'cold',name:'Cold store: −25 °C, rejecting to 35 °C',mode:'cool',src:-25,snk:35,ref:'R290'},
 {id:'hp1',name:'Heat pump: waste heat 80 °C → process 100 °C',mode:'heat',src:80,snk:100,ref:'R1233zdE'},
 {id:'hp2',name:'Heat pump: cooling water 40 °C → hot water 90 °C',mode:'heat',src:40,snk:90,ref:'R600'},
 {id:'hp3',name:'Heat pump: 30 °C effluent → 60 °C wash water',mode:'heat',src:30,snk:60,ref:'R290'}];
const BASE={dte:5,dtc:8,sh:5,sc:3,eta:0.7,dps:0.2};
const SAFE=['A1','A2L','A3','B1','B2L'];
const S={mode:'cool',src:7,snk:35,duty:500,hours:6000,grid:0.45,price:4,motor:0.92,charge:0.25,leak:5,sel:'R1234zeE',sort:'rank',dir:1,safe:new Set(SAFE),gwpmax:150};
const D={src:7,snk:35,...BASE};
const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
const K=c=>c+273.15;
function cfgBase(){return {...S,...BASE}}
function cfgTuned(over={}){return {...S,...D,...over}}
function cyc(c){return {Te:K(c.src-c.dte),Tc:K(c.snk+c.dtc),SH:c.sh,SC:c.sc,eta:c.eta,dPs:c.dps}}
const NBPC={};function nbpOf(k){if(!(k in NBPC)){NBPC[k]=(k==='R744')?NaN:tsat(REF[k],101325)-273.15}return NBPC[k]}
function evaluate(key,cf){
 const f=REF[key], p=cyc(cf), c=cycle(f,p);
 const r={key,name:f.name,f,c,p,ok:c.ok,gwp:f.GWP,safety:f.safety,tcrit:f.Tc-273.15,nbp:nbpOf(key)};
 if(!c.ok){r.reason=c.reason;r.cop=NaN;return r}
 r.cop=(cf.mode==='cool'?c.COPc:c.COPh)*cf.motor; r.vc=cf.mode==='cool'?c.VCC:c.VHC;
 r.pe=c.P1/1e5; r.pc=c.Pc/1e5; r.tdis=c.T2-273.15; r.pr=c.PR;
 r.kw=cf.duty/r.cop; r.kwh=r.kw*cf.hours; r.ind=r.kwh*cf.grid/1000; r.cost=r.kwh*cf.price;
 r.vflow=cf.duty/r.vc*3600; r.qc=cf.mode==='cool'?cf.duty*(1+1/(r.cop/cf.motor)):cf.duty; r.qe=cf.mode==='cool'?cf.duty:cf.duty*(1-1/(r.cop/cf.motor));
 r.carnot=cf.mode==='cool'?p.Te/(p.Tc-p.Te):p.Tc/(p.Tc-p.Te); r.eff2=r.cop/r.carnot;
 return r}
// ---------- prescreen (fluid properties only)
function prescreen(f){const why=[];
 if(f.ODP>0.001)why.push(`ODP ${f.ODP}`);
 if(!S.safe.has(f.safety))why.push(`${f.safety} not allowed`);
 if(f.GWP>=S.gwpmax)why.push(`GWP ${fmt(f.GWP)}`);
 return why}
// ---------- guideline
const STEPS=[
 {t:'Prescreen: site and policy',rule:'safety class allowed · ODP = 0 · GWP below limit',pre:true},
 {t:'Can it work at these temperatures?',rule:'T_crit ≥ T_cond + 10 K · P_evap ≥ 1 atm'},
 {t:'Can standard equipment handle it?',rule:'P_cond ≲ 25 bar · T_dis ≤ 130 °C · ratio ≤ 8'},
 {t:'Is it efficient?',rule:'COP within 10% of the best prescreened option'},
 {t:'How big is the compressor?',rule:'vol. capacity ≥ ½ typical'},
 {t:'Practical checks',rule:'price, oil/materials, service skills'}];
let REFS={};
const goodCyc=r=>r.ok&&!r.c.wetDischarge&&r.pe>=0.3;
function refStats(rows){const ok=rows.filter(goodCyc);const okp=ok.filter(r=>!r.pre.length);const vcs=ok.map(r=>r.vc).sort((a,b)=>a-b);
 return {bestAll:Math.max(...ok.map(r=>r.cop)),best:okp.length?Math.max(...okp.map(r=>r.cop)):Math.max(...ok.map(r=>r.cop)),vc:vcs[Math.floor(vcs.length/2)]}}
function guide(r){
 const f=r.f,out=[],tcC=r.tcrit,tcond=r.p.Tc-273.15,te=r.p.Te-273.15,marg=tcC-tcond;
 const sfTxt={A1:'A1 – no special measures',A2L:'A2L – charge limits + ventilation',A3:'A3 – small charge or ATEX zone',B1:'B1 – machinery room, detection',B2L:'B2L – machinery room, detection'}[f.safety];
 out.push(r.pre.length?{st:'bad',res:`Excluded: ${r.pre.join(' · ')}.`}:{st:'ok',res:`${sfTxt} · ODP 0 · GWP ${fmt(f.GWP)}.`});
 if(!r.ok) out.push({st:'bad',res:`T_crit ${fmt(tcC)} °C is too close to or below condensing (${fmt(tcond)} °C).`});
 else if(r.pe<0.3) out.push({st:'bad',res:`P_evap only ${fmt(r.pe,2)} bar(a) – NBP ${fmt(r.nbp)} °C is far above evaporating ${fmt(te)} °C.`});
 else if(marg<10||r.pe<1.013) out.push({st:'warn',res:`T_crit ${fmt(tcC)} °C (${fmt(marg)} K margin) · P_evap ${fmt(r.pe,2)} bar(a)${r.pe<1.013?' – vacuum, air can leak in':''}.`});
 else out.push({st:'ok',res:`T_crit ${fmt(tcC)} °C (${fmt(marg)} K margin) · P_evap ${fmt(r.pe,2)} bar(a).`});
 if(!r.ok){for(let i=0;i<3;i++)out.push({st:'na',res:'Not evaluated.'});out.push({st:'info',res:'—'});return out}
 const iss=[];let st='ok';
 if(r.pc>45){iss.push(`P_cond ${fmt(r.pc,1)} bar – very high`);st='bad'}else if(r.pc>25){iss.push(`P_cond ${fmt(r.pc,1)} bar – high-pressure parts`);st='warn'}
 if(r.c.wetDischarge){iss.push('liquid at discharge');st='bad'}else if(r.c.wetIsen){iss.push('dry fluid – keep superheat');if(st==='ok')st='warn'}
 if(r.tdis>130){iss.push(`T_dis ${fmt(r.tdis)} °C – two-stage needed`);st='bad'}
 if(r.pr>8){iss.push(`ratio ${fmt(r.pr,1)} – consider two-stage`);if(st==='ok')st='warn'}
 out.push({st,res:iss.length?iss.join(' · ')+'.':`P_cond ${fmt(r.pc,1)} bar · T_dis ${fmt(r.tdis)} °C · ratio ${fmt(r.pr,1)}.`});
 const rc=r.cop/REFS.best; out.push({st:rc>=0.9?'ok':'warn',res:`COP ${fmt(r.cop,2)} = ${fmt(rc*100)}% of the best prescreened (${fmt(REFS.best,2)}).`});
 const rv=r.vc/REFS.vc; out.push({st:rv>=0.5?'ok':'warn',res:`${fmt(r.vc)} kJ/m³ (${fmt(rv*100)}% of typical) · suction ${fmt(r.vflow)} m³/h${rv<0.5?' – suits centrifugal':''}.`});
 out.push({st:'info',res:`${f.type}.`});
 return out}
function rankOf(r){const ff=r.steps.findIndex(x=>x.st==='bad');return ff<0?r.steps.filter(x=>x.st==='warn').length:(STEPS.length-ff)*100}
function step1Rows(){const cf=cfgBase();const rows=Object.keys(REF).map(k=>{const r=evaluate(k,cf);r.pre=prescreen(r.f);return r});REFS=refStats(rows);rows.forEach(r=>{r.steps=guide(r);r.rank=rankOf(r)});return rows}
function chipFor(r){const i=r.steps.findIndex(x=>x.st==='bad');if(i===0)return '<span class="chip c-bad">Excluded</span>';if(i>0)return `<span class="chip c-bad">Fails step ${i}</span>`;const w=r.steps.filter(x=>x.st==='warn').length;return w?`<span class="chip c-warn">Passes · ${w} caution${w>1?'s':''}</span>`:'<span class="chip c-ok">Passes</span>'}
function table(rows){
 const key=S.sort; rows=[...rows].sort((a,b)=>{if(key==='rank'){if(a.rank!==b.rank)return a.rank-b.rank;return (b.cop||0)-(a.cop||0)}let va=a[key],vb=b[key];if(typeof va==='string')return S.dir*va.localeCompare(vb);if(!Number.isFinite(va))return 1;if(!Number.isFinite(vb))return -1;return S.dir*(va-vb)});
 document.querySelector('#tab tbody').innerHTML=rows.map(r=>`<tr class="${r.ok?'':'infeasible'} ${r.pre.length?'excluded':''} ${r.key===S.sel?'sel':''}"><td>${r.name}</td><td class="l">${chipFor(r)}</td><td class="l">${r.safety}</td><td>${fmt(r.gwp)}</td><td>${fmt(r.tcrit,1)}</td><td>${Number.isFinite(r.nbp)?fmt(r.nbp,1):'sublimes'}</td>${r.ok?`<td>${fmt(r.pe,2)}</td><td>${fmt(r.pc,1)}</td><td>${fmt(r.tdis)}</td><td><b>${fmt(r.cop,2)}</b></td><td>${fmt(r.vc)}</td>`:'<td colspan="5" class="l">cannot condense here</td>'}</tr>`).join('');
 return rows}
function refSelect(sorted){
 const pass=sorted.filter(r=>!r.pre.length),ex=sorted.filter(r=>r.pre.length);
 const opt=r=>`<option value="${r.key}" ${r.key===S.sel?'selected':''}>${r.name}${r.pre.length?'':' – '+chipFor(r).replace(/<[^>]+>/g,'')}</option>`;
 $('refsel').innerHTML=`<optgroup label="Pass prescreen">${pass.map(opt).join('')}</optgroup><optgroup label="Excluded by prescreen">${ex.map(opt).join('')}</optgroup>`;
}
function steps(r){
 const ff=r.steps.findIndex(x=>x.st==='bad');
 $('steps').innerHTML=STEPS.map((g,i)=>{const x=r.steps[i];const ch=x.st==='ok'?'<span class="chip c-ok">Pass</span>':x.st==='warn'?'<span class="chip c-warn">Caution</span>':x.st==='bad'?(i===0?'<span class="chip c-bad">Excluded</span>':'<span class="chip c-bad">Fail</span>'):x.st==='na'?'<span class="chip c-warn">n/a</span>':'<span class="chip c-ok" style="opacity:.7">Check</span>';
  return `<div class="step ${g.pre?'pre':''} ${i===ff?'first-fail':''}"><div class="n">${g.pre?'P':i}</div><div><b>${g.t}</b><span class="rule">${g.rule}</span><div class="res">${x.res}</div></div><div>${ch}</div></div>`}).join('');
 const v=$('verdict');
 if(ff===0){v.className='verdict st-bad';v.innerHTML=`<b>${r.name} is excluded by the prescreen</b> – it does not matter how well it performs.`}
 else if(ff>0){v.className='verdict st-bad';v.innerHTML=`<b>${r.name} fails step ${ff}</b> – ${STEPS[ff].t.toLowerCase()}`}
 else{const w=r.steps.filter(x=>x.st==='warn').length;v.className='verdict '+(w?'st-warn':'st-ok');v.innerHTML=w?`<b>${r.name} is workable</b> with ${w} caution${w>1?'s':''}. Tune it in Step 2.`:`<b>${r.name} passes every step.</b> Tune it in Step 2.`}
}
function safetyGrid(r){
 const ex={};for(const k of Object.keys(REF)){const sf=REF[k].safety;(ex[sf]=ex[sf]||[]).push(REF[k].name.split(' ')[0])}
 const cols=['1','2L','2','3'],heads=['No flame','Lower flammability','Flammable','Higher flammability'];
 let h='<div></div>'+heads.map((x,i)=>`<div class="h">${cols[i]}<br>${x}</div>`).join('');
 for(const t of ['A','B']){h+=`<div class="rh">${t==='A'?'A · lower toxicity':'B · higher toxicity'}</div>`;for(const c of cols){const cl=t+c;h+=`<div class="cell ${r.safety===cl?'on':''}"><div class="cls">${cl}</div><div class="ex">${(ex[cl]||['—']).join(', ')}</div></div>`}}
 $('safety').innerHTML=h;
}
// ---------- Step 2
const LEVERS=[
 {k:'src',name:()=>S.mode==='cool'?'Process (cold-side) temperature':'Waste-heat source temperature',unit:'°C',
  benefit:(d)=>d>0?'Higher evaporating temperature → smaller lift, higher COP.':'Lower evaporating temperature → bigger lift.',
  cost:(d,ctx)=>d===0?'—':(S.mode==='cool'?(d>0?`The process must accept ${fmt(d)} K warmer coolant: larger process heat exchangers or higher coolant flow; check product quality.`:'Colder process side costs COP.'):(d>0?`Needs access to a ${fmt(d)} K hotter waste stream (e.g., tap it before it is cooled elsewhere).`:'A colder source raises the lift.'))},
 {k:'snk',name:()=>S.mode==='cool'?'Heat-rejection temperature':'Heat delivery temperature',unit:'°C',
  benefit:(d)=>d<0?'Lower condensing temperature → smaller lift, higher COP.':'Higher condensing temperature → bigger lift.',
  cost:(d)=>d===0?'—':(S.mode==='cool'?(d<0?`${fmt(-d)} K cooler sink: switch to a cooling tower or evaporative condenser (water use, treatment, Legionella control) or float head pressure when ambient is cool.`:'Hotter sink costs COP (e.g., hot afternoons).'):(d<0?`Process receives heat ${fmt(-d)} K colder – check it still meets the process; may need larger process heaters.`:'Hotter delivery costs COP.'))},
 {k:'dte',name:()=>'Evaporator approach',unit:'K',
  benefit:(d)=>d<0?'Evaporating temperature rises with the process temperature fixed.':'Smaller evaporator, lower COP.',
  cost:(d,ctx)=>d===0?'—':(d<0?`Evaporator area ≈ ${fmt(ctx.aE*100)}% of Step 1 (more capex, more refrigerant charge); more sensitive to fouling.${ctx.freeze?' Evaporating below 0.5 °C with water: freeze risk.':''}`:`Evaporator area ≈ ${fmt(ctx.aE*100)}% of Step 1 – cheaper but less efficient.`)},
 {k:'dtc',name:()=>'Condenser approach',unit:'K',
  benefit:(d)=>d<0?'Condensing temperature falls with the sink fixed.':'Smaller condenser, lower COP.',
  cost:(d,ctx)=>d===0?'—':(d<0?`Condenser area ≈ ${fmt(ctx.aC*100)}% of Step 1; air-cooled units also need more fan power and space.`:`Condenser area ≈ ${fmt(ctx.aC*100)}% of Step 1.`)},
 {k:'sh',name:()=>'Superheat',unit:'K',
  benefit:(d)=>'Protects the compressor from liquid droplets. Little COP effect.',
  cost:(d,ctx)=>`${ctx.sh<3?'Below ~3 K: risk of liquid slugging (and wet compression for dry fluids). ':''}${d>0?`Uses part of the evaporator area to heat vapor (lower capacity per m² of evaporator) and raises the discharge temperature.`:d<0?'Less margin against liquid carry-over.':'—'}`},
 {k:'sc',name:()=>'Subcooling',unit:'K',
  benefit:(d)=>d>0?'More cooling per kg of refrigerant (point 4 moves left).':'Less subcooling.',
  cost:(d)=>d>0?'Needs extra condenser area or a subcooler/economizer heat exchanger, and a little more charge.':(d<0?'Flash gas can form before the valve.':'—')},
 {k:'eta',name:()=>'Compressor isentropic efficiency',unit:'',
  benefit:(d)=>d>0?'Less compression work for the same lift.':'More work.',
  cost:(d)=>d>0?'Premium compressor (high-efficiency screw, centrifugal, magnetic bearings or variable speed): higher capital cost; efficiency still drops at part load.':(d<0?'Worn or oversized compressor running off its best point.':'—')},
 {k:'dps',name:()=>'Suction-line pressure drop',unit:'bar',
  benefit:(d)=>d<0?'Higher suction pressure → smaller pressure ratio.':'Lower suction pressure.',
  cost:(d,ctx)=>d<0?`Pipe diameter ≈ +${fmt(ctx.dD*100)}% (ΔP ∝ 1/D⁵): more copper or steel, and keep enough gas velocity to return oil in risers.`:(d>0?'Smaller pipe is cheaper but costs COP.':'—')}];
function tradeCtx(base,tun,bc,tc){
 const aE=(bc.dte/tc.dte)*(tun.qe/base.qe), aC=(bc.dtc/tc.dtc)*(tun.qc/base.qc);
 const dD=Math.pow(Math.max(bc.dps,0.02)/Math.max(tc.dps,0.02),0.2)-1;
 const freeze=S.mode==='cool'&&tc.src>0&&(tun.p.Te-273.15)<0.5;
 return {aE,aC,dD,freeze,sh:tc.sh,tdis:tun.tdis}}

function tradeTable(base,tun,bc,tc){
 const tb=document.querySelector('#trade tbody');
 if(!base.ok||!tun.ok){tb.innerHTML=`<tr><td colspan="5" class="empty">${!tun.ok?'The tuned cycle is not feasible: '+tun.reason:'The Step 1 design is not feasible for this refrigerant.'}</td></tr>`;return}
 const ctx=tradeCtx(base,tun,bc,tc);
 const rows=LEVERS.filter(L=>Math.abs(tc[L.k]-bc[L.k])>1e-9||(L.k==='sh'&&tc.sh<3));
 if(!rows.length){tb.innerHTML='<tr><td colspan="5" class="empty">Move a slider in Adjust – each change you make appears here with its COP effect and its cost.</td></tr>';return}
 tb.innerHTML=rows.map(L=>{const d=+(tc[L.k]-bc[L.k]).toFixed(3);const alone=evaluate(S.sel,{...bc,[L.k]:tc[L.k]});const eff=alone.ok?(alone.cop/base.cop-1)*100:NaN;
   const show=v=>(L.k==='eta'||L.k==='dps')?fmt(v,2):fmt(v,1);
   return `<tr class="changed"><td><b>${L.name()}</b></td><td class="num">${show(bc[L.k])} → ${show(tc[L.k])} ${L.unit}</td><td class="num">${d===0?'–':(Number.isFinite(eff)?`<span class="${eff>=0?'delta-up':'delta-dn'}">${eff>=0?'+':''}${fmt(eff,1)}%</span>`:'not feasible')}</td><td>${d===0?'—':L.benefit(d)}</td><td>${L.cost(d,ctx)}</td></tr>`}).join('');
}
function chart2(base,tun){
 if(!tun.ok){$('chart').innerHTML=`<div class="fb st-bad">${tun.name}: ${tun.reason}.</div>`;return}
 const f=tun.f,W=640,H=330,L=58,Rr=16,T=16,B=44, dm=dome(f,50);
 const cs=[tun.c].concat(base.ok?[base.c]:[]);
 const hs=dm.flatMap(d=>[d.hl,d.hv]).concat(cs.map(c=>c.h2));let hmin=Math.min(...hs),hmax=Math.max(...hs);const pad=(hmax-hmin)*0.06;hmin-=pad;hmax+=pad;
 const Pmin=Math.max(dm[0].P,Math.min(...cs.map(c=>c.P1))*0.5),Pmax=f.Pc*1.15;
 const X=h=>L+(h-hmin)/(hmax-hmin)*(W-L-Rr),Y=P=>T+(1-(Math.log10(P)-Math.log10(Pmin))/(Math.log10(Pmax)-Math.log10(Pmin)))*(H-T-B);
 const dl=dm.filter(d=>d.P>=Pmin),domeP='M'+dl.map(d=>X(d.hl).toFixed(1)+' '+Y(d.P).toFixed(1)).join(' L ')+' L '+dl.slice().reverse().map(d=>X(d.hv).toFixed(1)+' '+Y(d.P).toFixed(1)).join(' L ');
 let grid='',ax='';const decs=[];for(let e=-2;e<=3;e++)for(const m of [1,2,5]){const v=m*Math.pow(10,e)*1e5;if(v>=Pmin&&v<=Pmax)decs.push(v)}
 decs.forEach(v=>{grid+=`<line x1="${L}" x2="${W-Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`;ax+=`<text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${+(v/1e5).toPrecision(2)}</text>`});
 const step=Math.pow(10,Math.floor(Math.log10((hmax-hmin)/4)));const st=[1,2,5].map(m=>m*step).find(s=>(hmax-hmin)/s<=7)||step*10;
 for(let h=Math.ceil(hmin/st)*st;h<=hmax;h+=st){grid+=`<line x1="${X(h)}" x2="${X(h)}" y1="${T}" y2="${H-B}" stroke="var(--line)"/>`;ax+=`<text x="${X(h)}" y="${H-B+16}" text-anchor="middle">${fmt(h)}</text>`}
 ax+=`<text x="${(L+W-Rr)/2}" y="${H-6}" text-anchor="middle">specific enthalpy h (kJ/kg, arbitrary reference)</text><text transform="translate(14 ${(T+H-B)/2}) rotate(-90)" text-anchor="middle">pressure (bar a, log)</text>`;
 const pts=c=>({p1:[X(c.h1),Y(c.P1)],p2:[X(c.h2),Y(c.Pc)],p3:[X(c.h3),Y(c.Pc)],p4:[X(c.h4),Y(c.Pe)],pe:[X(c.h1),Y(c.Pe)]});
 const poly=(q)=>`${q.p4} ${q.pe} ${q.p1} ${q.p2} ${q.p3} ${q.p4}`.replace(/,/g,' ');
 let baseLine='';if(base.ok){const q=pts(base.c);baseLine=`<polyline points="${[q.p4,q.pe,q.p1,q.p2,q.p3,q.p4].map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--dome)" stroke-width="2" stroke-dasharray="6 4"/>`}
 const q=pts(tun.c);
 const lab=(p,t,dx,dy)=>`<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/><text x="${p[0]+dx}" y="${p[1]+dy}" style="font-family:var(--f-mono);font-size:13px;font-weight:700;fill:var(--ink)">${t}</text>`;
 $('chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="P–h diagram comparing the Step 1 and tuned cycles"><g>${grid}</g>
  <path d="${domeP}" fill="var(--panel2)" stroke="var(--dome)" stroke-width="2"/>${baseLine}
  <line x1="${q.p4[0]}" y1="${q.p4[1]}" x2="${q.pe[0]}" y2="${q.pe[1]}" stroke="var(--cold)" stroke-width="4"/>
  <line x1="${q.pe[0]}" y1="${q.pe[1]}" x2="${q.p1[0]}" y2="${q.p1[1]}" stroke="var(--cold)" stroke-width="2" stroke-dasharray="4 3"/>
  <line x1="${q.p1[0]}" y1="${q.p1[1]}" x2="${q.p2[0]}" y2="${q.p2[1]}" stroke="var(--ink)" stroke-width="3"/>
  <line x1="${q.p2[0]}" y1="${q.p2[1]}" x2="${q.p3[0]}" y2="${q.p3[1]}" stroke="var(--hot)" stroke-width="4"/>
  <line x1="${q.p3[0]}" y1="${q.p3[1]}" x2="${q.p4[0]}" y2="${q.p4[1]}" stroke="var(--muted)" stroke-width="3" stroke-dasharray="6 4"/>
  ${lab(q.p1,'1',8,18)}${lab(q.p2,'2',8,-8)}${lab(q.p3,'3',-18,-8)}${lab(q.p4,'4',-18,18)}
  <text x="${(q.p4[0]+q.p1[0])/2}" y="${q.p4[1]+22}" text-anchor="middle" style="font-size:12px;fill:var(--cold);font-weight:700">Evaporating ${fmt(tun.p.Te-273.15,1)} °C</text>
  <text x="${(q.p3[0]+q.p2[0])/2}" y="${q.p3[1]-10}" text-anchor="middle" style="font-size:12px;fill:var(--hot);font-weight:700">Condensing ${fmt(tun.p.Tc-273.15,1)} °C</text>
  <g class="axis">${ax}</g></svg>`;
}

function tiles2(base,tun){
 if(!tun.ok||!base.ok){$('tiles').innerHTML='';return}
 const d=(tun.cop/base.cop-1)*100;
 const t=[['hero','COP',`${fmt(base.cop,2)} → ${fmt(tun.cop,2)}`,`${d>=0?'+':''}${fmt(d,1)}% vs Step 1`],['','Electricity',`${fmt(base.kw)} → ${fmt(tun.kw)}`,'kW'],['','Discharge temp.',`${fmt(base.tdis)} → ${fmt(tun.tdis)}`,'°C'],
  ['','Energy saved',fmt((base.kwh-tun.kwh)/1000),'MWh per year'],['','CO₂ saved',fmt(base.ind-tun.ind),'t per year'],['','Cost saved',fmt((base.cost-tun.cost)/1e6,2),'million THB per year']];
 $('tiles').innerHTML=t.map(x=>`<div class="t ${x[0]}"><div class="k">${x[1]}</div><div class="v">${x[2]}</div><div class="u">${x[3]}</div></div>`).join('');
}
// ---------- controls
PRESETS.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('preset').appendChild(o)});
{const o=document.createElement('option');o.value='custom';o.textContent='Custom';$('preset').appendChild(o)}
$('safe').innerHTML=SAFE.map(c=>`<button type="button" class="tog" data-c="${c}" aria-pressed="true">${c}</button>`).join('');
$('safe').querySelectorAll('.tog').forEach(b=>b.addEventListener('click',()=>{const c=b.dataset.c;if(S.safe.has(c))S.safe.delete(c);else S.safe.add(c);sync();update()}));
$('gwpmax').addEventListener('change',e=>{S.gwpmax=+e.target.value;update()});
$('refsel').addEventListener('change',e=>{S.sel=e.target.value;resetD();sync();update()});
function resetD(){Object.assign(D,{src:S.src,snk:S.snk,...BASE})}
$('preset').addEventListener('change',e=>{const p=PRESETS.find(x=>x.id===e.target.value);if(!p)return;Object.assign(S,{mode:p.mode,src:p.src,snk:p.snk,sel:p.ref});resetD();sync();update()});
document.querySelectorAll('#mode button').forEach(b=>b.addEventListener('click',()=>{S.mode=b.dataset.v;$('preset').value='custom';resetD();sync();update()}));
function dutyInput(k,id){$(id).addEventListener('input',e=>{S[k]=parseFloat(e.target.value);$('preset').value='custom';if(S.snk<=S.src+2){if(k==='src')S.snk=S.src+3;else S.src=S.snk-3}resetD();sync();update()})}
dutyInput('src','tsrc');dutyInput('snk','tsnk');
const s2={t2src:'src',t2snk:'snk',dte:'dte',dtc:'dtc',sh:'sh',sc:'sc',eta:'eta',dps:'dps'};
for(const [id,k] of Object.entries(s2))$(id).addEventListener('input',e=>{D[k]=parseFloat(e.target.value);if(D.snk<=D.src+2){if(k==='src')D.snk=D.src+3;else D.src=D.snk-3;sync()}update()});
for(const k of ['duty','hours','grid','price','motor','leak'])$(k).addEventListener('input',e=>{const v=parseFloat(e.target.value);if(Number.isFinite(v)&&v>=0){S[k]=v;update()}});
$('reset2').addEventListener('click',()=>{resetD();sync();update()});
document.querySelectorAll('#tab th').forEach(th=>th.addEventListener('click',()=>{const k=th.dataset.k;if(S.sort===k)S.dir*=-1;else{S.sort=k;S.dir=(k==='name'||k==='safety'||k==='gwp'||k==='tdis'||k==='pc'||k==='nbp')?1:-1}update()}));
function sync(){
 document.querySelectorAll('#mode button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===S.mode)));
 $('safe').querySelectorAll('.tog').forEach(b=>b.setAttribute('aria-pressed',String(S.safe.has(b.dataset.c))));
 $('gwpmax').value=String(S.gwpmax);
 const cool=S.mode==='cool';
 $('l-src').textContent=cool?'Process to cool':'Waste-heat source';$('l-snk').textContent=cool?'Heat rejected to':'Heat delivered at';
 $('l2-src').textContent=cool?'Process (cold-side) temperature':'Waste-heat source temperature';$('l2-snk').textContent=cool?'Heat-rejection temperature':'Heat delivery temperature';
 $('tsrc').value=String(S.src);$('tsnk').value=String(S.snk);
 for(const [id,k] of Object.entries(s2))$(id).value=String(D[k]);
 for(const k of ['duty','hours','grid','price','motor','leak'])$(k).value=String(S[k]);
}
// ---------- missions
const MIS=[
 {id:'m1',title:'1 · Green chiller',text:'Office-building chiller (7 °C, 35 °C). Set the prescreen to the brief, then choose the refrigerant: GWP below 150, A1 or A2L only (people nearby), COP within 10% of the best feasible refrigerant.',goal:'GWP < 150 · A1 or A2L · COP ≥ 90% of best',preset:'chill',start:'R134a',
  check(){const r=step1Rows().find(x=>x.key===S.sel);
   if(S.mode!=='cool'||S.src!==7||S.snk!==35)return[false,'Press Start to load the mission (7 °C, 35 °C).'];
   if(!r.ok)return[false,'That refrigerant cannot work here.'];if(r.gwp>=150)return[false,`GWP ${r.gwp} is too high for a future-proof design.`];
   if(!['A1','A2L'].includes(r.safety))return[false,`Safety class ${r.safety} is outside the brief.`];
   if(r.cop<0.9*REFS.bestAll)return[false,`COP ${fmt(r.cop,2)} is more than 10% below the best (${fmt(REFS.bestAll,2)}).`];
   return[true,`Good choice: ${r.name}, COP ${fmt(r.cop,2)}, GWP ${r.gwp}.`]}},
 {id:'m2',title:'2 · 100 °C heat pump',text:'Waste heat at 80 °C must supply a process at 100 °C. Find a refrigerant that condenses here, with GWP below 10, discharge ≤ 130 °C and no liquid in the compressor.',goal:'feasible · GWP < 10 · T_dis ≤ 130 °C · no wet compression',preset:'hp1',start:'R245fa',
  check(){const r=step1Rows().find(x=>x.key===S.sel);
   if(S.mode!=='heat'||S.src!==80||S.snk!==100)return[false,'Press Start to load the mission (80 °C → 100 °C).'];
   if(!r.ok)return[false,`${r.name} cannot condense here – T_crit ${fmt(r.tcrit)} °C is too low.`];
   if(r.gwp>=10)return[false,`GWP ${r.gwp} is too high.`];if(r.c.wetDischarge)return[false,'Liquid reaches the compressor discharge.'];
   if(r.tdis>130)return[false,`Discharge ${fmt(r.tdis)} °C is too hot.`];
   return[true,`Works: ${r.name} (T_crit ${fmt(r.tcrit)} °C), heating COP ${fmt(r.cop,2)}.${r.safety==='A3'?' Remember it is flammable.':''}`]}},
 {id:'m3',title:'3 · Cold store at −25 °C',text:'Find a refrigerant with evaporating pressure above atmospheric, GWP below 150 and a single-stage discharge temperature at or below 130 °C.',goal:'P_evap ≥ 1.013 bar(a) · GWP < 150 · T_dis ≤ 130 °C',preset:'cold',start:'R134a',
  check(){const r=step1Rows().find(x=>x.key===S.sel);
   if(S.mode!=='cool'||S.src!==-25||S.snk!==35)return[false,'Press Start to load the mission (−25 °C, 35 °C).'];
   if(!r.ok)return[false,`${r.name} cannot condense here.`];
   if(r.pe<1.013)return[false,`P_evap ${fmt(r.pe,2)} bar(a) is below atmospheric – NBP ${fmt(r.nbp)} °C is too high.`];
   if(r.gwp>=150)return[false,`GWP ${r.gwp} is too high.`];
   if(r.tdis>130)return[false,`Discharge ${fmt(r.tdis)} °C is too hot for one stage – ammonia plants use two-stage compression here.`];
   return[true,`Works: ${r.name}. Pressure ratio ${fmt(r.pr,1)} – real cold stores often use two-stage or CO₂ cascade systems.`]}},
 {id:'m4',title:'4 · +50% COP within budget',text:'Step 2. Chiller with R1234ze(E); keep 7 °C and 35 °C. Raise the COP by at least 50% while each heat exchanger stays within 2× its Step 1 area and superheat stays ≥ 3 K.',goal:'COP ≥ 1.5 × Step 1 · HX area ≤ 200% · superheat ≥ 3 K',preset:'chill',start:'R1234zeE',
  check(){const bc=cfgBase(),tc=cfgTuned();const b=evaluate(S.sel,bc),t=evaluate(S.sel,tc);
   if(S.mode!=='cool'||S.src!==7||S.snk!==35||S.sel!=='R1234zeE')return[false,'Press Start to load the chiller with R1234ze(E).'];
   if(D.src!==7||D.snk!==35)return[false,'Keep the operating conditions at 7 °C and 35 °C.'];
   if(!t.ok)return[false,'The tuned cycle is not feasible.'];const ctx=tradeCtx(b,t,bc,tc);const g=(t.cop/b.cop-1)*100;
   if(D.sh<3)return[false,'Superheat below 3 K risks liquid in the compressor.'];
   if(ctx.aE>2.001)return[false,`Evaporator area is ${fmt(ctx.aE*100)}% of Step 1 – over budget.`];
   if(ctx.aC>2.001)return[false,`Condenser area is ${fmt(ctx.aC*100)}% of Step 1 – over budget.`];
   if(g<50)return[false,`COP up ${fmt(g,1)}% – keep going. Which levers give most per unit of cost?`];
   return[true,`COP up ${fmt(g,1)}% with evaporator ${fmt(ctx.aE*100)}% and condenser ${fmt(ctx.aC*100)}% of Step 1 area. Saves ${fmt((b.kwh-t.kwh)/1000)} MWh/yr.`]}}];
let done={};try{done=JSON.parse(localStorage.getItem('reflab-done3')||'{}')||{}}catch(e){done={}}
function saveDone(){try{localStorage.setItem('reflab-done3',JSON.stringify(done))}catch(e){}}
let curM='m1';
function renderMis(){
 $('mtabs').innerHTML=MIS.map(m=>`<button type="button" role="tab" data-m="${m.id}" aria-selected="${m.id===curM}" class="${done[m.id]?'ok':''}">${m.title.split(' · ')[0]} · ${m.title.split(' · ')[1]}</button>`).join('');
 $('mtabs').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{curM=b.dataset.m;renderMis()}));
 const m=MIS.find(x=>x.id===curM);
 $('missions').innerHTML=`<div class="m"><p>${m.text}</p><div class="goal">Goal: ${m.goal}</div><div class="btns"><button type="button" class="btn" id="mstart">Start</button><button type="button" class="btn solid" id="mcheck">Check</button>${done[m.id]?'<span class="done" style="align-self:center">✓ Complete</span>':''}</div><div class="fb" id="mfb" hidden></div></div>`;
 $('score').textContent=`${MIS.filter(x=>done[x.id]).length} / ${MIS.length} complete`;
 $('mstart').addEventListener('click',()=>{const p=PRESETS.find(x=>x.id===m.preset);Object.assign(S,{mode:p.mode,src:p.src,snk:p.snk,sel:m.start||p.ref});resetD();$('preset').value=p.id;sync();update();const fb=$('mfb');fb.hidden=false;fb.className='fb st-warn';fb.textContent=m.id==='m4'?'Loaded. Use the Step 2 sliders, then press Check.':'Loaded. Use the prescreen and the refrigerant list, then press Check.'});
 $('mcheck').addEventListener('click',()=>{const [ok,msg]=m.check();if(ok&&!done[m.id]){done[m.id]=true;saveDone();renderMis()}const fb=$('mfb');fb.hidden=false;fb.className='fb '+(ok?'st-ok':'st-bad');fb.textContent=msg});
}
// ---------- update
function update(){
 $('v-src').textContent=fmt(S.src)+' °C';$('v-snk').textContent=fmt(S.snk)+' °C';
 const bc=cfgBase(),pb=cyc(bc);$('te-read').textContent=`Evaporating ${fmt(pb.Te-273.15,1)} °C`;$('tc-read').textContent=`Condensing ${fmt(pb.Tc-273.15,1)} °C`;
 const rows=step1Rows();const sorted=table(rows);refSelect([...rows].sort((a,b)=>a.rank-b.rank||(b.cop||0)-(a.cop||0)));
 const r=rows.find(x=>x.key===S.sel)||rows[0];steps(r);safetyGrid(r);
 $('v2-src').textContent=fmt(D.src)+' °C';$('v2-snk').textContent=fmt(D.snk)+' °C';
 $('v-dte').textContent=fmt(D.dte,1)+' K';$('v-dtc').textContent=fmt(D.dtc,1)+' K';$('v-sh').textContent=fmt(D.sh)+' K';$('v-sc').textContent=fmt(D.sc)+' K';$('v-eta').textContent=fmt(D.eta,2);$('v-dps').textContent=fmt(D.dps,2)+' bar';
 const tc=cfgTuned(),pt=cyc(tc);$('te2-read').textContent=`Evap. ${fmt(pt.Te-273.15,1)} °C`;$('tc2-read').textContent=`Cond. ${fmt(pt.Tc-273.15,1)} °C · lift ${fmt(pt.Tc-pt.Te)} K`;
 const base=r.ok?r:evaluate(S.sel,bc), tun=evaluate(S.sel,tc);
 $('selname').textContent=`${REF[S.sel].name} · T_crit ${fmt(REF[S.sel].Tc-273.15,1)} °C`;
 chart2(base,tun);tiles2(base,tun);tradeTable(base,tun,bc,tc);
}
$('preset').value='chill';resetD();sync();renderMis();update();
