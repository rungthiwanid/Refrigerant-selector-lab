/* Refrigerant Selector Lab – thermodynamic model (teaching model, not a design tool).
 * Peng–Robinson equation of state with ideal-gas cp = A + B·T, saturation by fugacity
 * equality, and a single-stage vapour-compression cycle.
 * Works in the browser (globals) and in Node (module.exports) for tests. */
'use strict';
const R=8.314462618, T0=273.15, P0=1e5;
// cp0 = A + B*T  [J/mol/K]
const REF={
 R134a:{name:'R134a',type:'HFC',Tc:374.21,Pc:40.59e5,w:0.327,M:102.03,A:37.0,B:0.165,GWP:1430,ODP:0,safety:'A1'},
 R1234yf:{name:'R1234yf',type:'HFO',Tc:367.85,Pc:33.82e5,w:0.276,M:114.04,A:44,B:0.18,GWP:4,ODP:0,safety:'A2L'},
 R1234zeE:{name:'R1234ze(E)',type:'HFO',Tc:382.51,Pc:36.35e5,w:0.313,M:114.04,A:43,B:0.18,GWP:7,ODP:0,safety:'A2L'},
 R1233zdE:{name:'R1233zd(E)',type:'HCFO',Tc:438.75,Pc:36.24e5,w:0.305,M:130.5,A:51,B:0.18,GWP:1,ODP:0.0003,safety:'A1'},
 R245fa:{name:'R245fa',type:'HFC',Tc:427.0,Pc:36.51e5,w:0.378,M:134.05,A:51,B:0.23,GWP:1030,ODP:0,safety:'B1'},
 R32:{name:'R32',type:'HFC',Tc:351.26,Pc:57.82e5,w:0.277,M:52.02,A:19,B:0.08,GWP:675,ODP:0,safety:'A2L'},
 R410A:{name:'R410A',type:'HFC blend',Tc:344.5,Pc:49.0e5,w:0.296,M:72.6,A:34,B:0.09,GWP:2088,ODP:0,safety:'A1'},
 R290:{name:'R290 (propane)',type:'Natural (HC)',Tc:369.89,Pc:42.51e5,w:0.152,M:44.1,A:13.6,B:0.201,GWP:3,ODP:0,safety:'A3'},
 R600a:{name:'R600a (isobutane)',type:'Natural (HC)',Tc:407.81,Pc:36.29e5,w:0.184,M:58.12,A:22,B:0.25,GWP:3,ODP:0,safety:'A3'},
 R600:{name:'R600 (n-butane)',type:'Natural (HC)',Tc:425.13,Pc:37.96e5,w:0.201,M:58.12,A:20.5,B:0.255,GWP:4,ODP:0,safety:'A3'},
 R717:{name:'R717 (ammonia)',type:'Natural',Tc:405.4,Pc:113.33e5,w:0.256,M:17.03,A:26.3,B:0.031,GWP:0,ODP:0,safety:'B2L'},
 R744:{name:'R744 (CO₂)',type:'Natural',Tc:304.13,Pc:73.77e5,w:0.224,M:44.01,A:24.5,B:0.042,GWP:1,ODP:0,safety:'A1'},
 R22:{name:'R22 (phased out)',type:'HCFC',Tc:369.3,Pc:49.9e5,w:0.221,M:86.47,A:30,B:0.09,GWP:1810,ODP:0.055,safety:'A1'}
};
function pr(f,T){const k=0.37464+1.54226*f.w-0.26992*f.w*f.w;const ac=0.45724*R*R*f.Tc*f.Tc/f.Pc;const sa=1+k*(1-Math.sqrt(T/f.Tc));const a=ac*sa*sa;const dadT=-ac*k*sa/Math.sqrt(T*f.Tc);const b=0.07780*R*f.Tc/f.Pc;return{a,b,dadT}}
function roots(A,B){// cubic Z^3+c2Z^2+c1Z+c0
 const c2=-(1-B),c1=A-3*B*B-2*B,c0=-(A*B-B*B-B*B*B);
 const q=(3*c1-c2*c2)/9,r=(9*c2*c1-27*c0-2*c2*c2*c2)/54,D=q*q*q+r*r;let z=[];
 if(D>0){const s=Math.cbrt(r+Math.sqrt(D)),t=Math.cbrt(r-Math.sqrt(D));z=[s+t-c2/3]}
 else{const th=Math.acos(r/Math.sqrt(-q*q*q));const m=2*Math.sqrt(-q);z=[m*Math.cos(th/3)-c2/3,m*Math.cos((th+2*Math.PI)/3)-c2/3,m*Math.cos((th+4*Math.PI)/3)-c2/3]}
 return z.filter(x=>x>B).sort((a,b)=>a-b)}
function state(f,T,P,phase){const {a,b,dadT}=pr(f,T);const A=a*P/(R*R*T*T),B=b*P/(R*T);const zs=roots(A,B);const Z=phase==='L'?zs[0]:zs[zs.length-1];
 const L=Math.log((Z+(1+Math.SQRT2)*B)/(Z+(1-Math.SQRT2)*B));
 const lnphi=Z-1-Math.log(Z-B)-A/(2*Math.SQRT2*B)*L;
 const hdep=R*T*(Z-1)+(T*dadT-a)/(2*Math.SQRT2*b)*L;
 const sdep=R*Math.log(Z-B)+dadT/(2*Math.SQRT2*b)*L;
 const hig=f.A*(T-T0)+f.B/2*(T*T-T0*T0);const sig=f.A*Math.log(T/T0)+f.B*(T-T0)-R*Math.log(P/P0);
 return{Z,lnphi,h:(hig+hdep)/f.M,s:(sig+sdep)/f.M,v:Z*R*T/P/(f.M/1000)}}// h kJ/kg (J/mol / g/mol), s kJ/kgK, v m3/kg
function psat(f,T){if(T>=f.Tc)return NaN;let P=f.Pc*Math.exp(5.373*(1+f.w)*(1-f.Tc/T));
 for(let i=0;i<100;i++){const {a,b}=pr(f,T);const A=a*P/(R*R*T*T),B=b*P/(R*T);const zs=roots(A,B);if(zs.length<2){P*= (zs[0]<0.3?0.9:1.1);continue}
  const l=state(f,T,P,'L'),v=state(f,T,P,'V');const r=Math.exp(l.lnphi-v.lnphi);P*=r;if(Math.abs(r-1)<1e-9)break}return P}
function tsat(f,P){let lo=150,hi=f.Tc-0.01;for(let i=0;i<60;i++){const m=(lo+hi)/2;(psat(f,m)<P)?lo=m:hi=m}return (lo+hi)/2}
function cycle(f,p){// p: Te,Tc (K), SH, SC (K), eta, dPs (bar), mode
 const out={ok:true,warn:[]};
 if(p.Tc>=f.Tc-2){out.ok=false;out.reason='Condensing temperature is above (or too close to) the critical temperature – cannot condense';return out}
 const Pe=psat(f,p.Te),Pc=psat(f,p.Tc);if(!(Pe>0&&Pc>0)){out.ok=false;out.reason='No saturation';return out}
 const P1=Math.max(Pe-p.dPs*1e5,Pe*0.3);const T1=tsat(f,P1)+p.SH;const s1=state(f,T1,P1,'V');
 // isentropic compression (may end inside the dome for "dry" fluids)
 const Ts2=p.Tc, gl=state(f,Ts2,Pc,'L'), gv=state(f,Ts2,Pc,'V');let h2s;
 if(s1.s<gv.s){const x=(s1.s-gl.s)/(gv.s-gl.s);h2s=gl.h+x*(gv.h-gl.h);out.wetIsen=true}
 else{let lo=Ts2,hi=lo+250;for(let i=0;i<60;i++){const m=(lo+hi)/2;(state(f,m,Pc,'V').s<s1.s)?lo=m:hi=m}h2s=state(f,(lo+hi)/2,Pc,'V').h}
 const h2=s1.h+(h2s-s1.h)/p.eta;let T2;
 if(h2<=gv.h){T2=Ts2;out.wetDischarge=true}
 else{let lo2=Ts2,hi2=lo2+300;for(let i=0;i<60;i++){const m=(lo2+hi2)/2;(state(f,m,Pc,'V').h<h2)?lo2=m:hi2=m}T2=(lo2+hi2)/2}
 const T3=p.Tc-p.SC;const P3s=psat(f,T3);const h3=state(f,T3,P3s,'L').h;const h4=h3;
 const qe=s1.h-h4,w=h2-s1.h,qc=h2-h3;
 Object.assign(out,{Pe,Pc,P1,T1,T2,h2s,hgc:gv.h,h1:s1.h,s1:s1.s,v1:s1.v,h2,h3,h4,qe,w,qc,COPc:qe/w,COPh:qc/w,VCC:qe/s1.v,VHC:qc/s1.v,PR:Pc/P1});
 return out}
function dome(f,n=40){const pts=[];const Tl=Math.max(200,f.Tc*0.6);for(let i=0;i<=n;i++){const T=Tl+(f.Tc-1-Tl)*i/n;const P=psat(f,T);pts.push({T,P,hl:state(f,T,P,'L').h,hv:state(f,T,P,'V').h})}return pts}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { REF, state, psat, tsat, cycle, dome };
}
