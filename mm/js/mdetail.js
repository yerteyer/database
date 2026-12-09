'use strict';
/* Detail kenaikan/penurunan member untuk Ringkasan & Database member (permintaan pengguna 7 Des 2026):
   kunjungan/hari, total member, sales/hari, rata-rata sales per member, margin/hari, member belanja 1x — masing-masing dengan akumulasi periode.
   Hari belanja per member per bulan (bitmask, bit d-1 = tgl d) dari ISReport: data/x/ix_vis_YYYY.txt, dimuat per tahun saat dibutuhkan.
   Bulan berjalan yang belum penuh dibandingkan dengan tanggal yang sama di bulan pembanding (mis. 1–6 Des vs 1–6 Nov). */
const VIS={raw:{},arr:{},st:{}};
function visYear(y){if(VIS.st[y])return;VIS.st[y]='load';
  getEnc('ix_vis_'+y).then(J=>{VIS.raw[y]=J;VIS.st[y]='ok';VIS.arr={};if(typeof rerenderSoft==='function')rerenderSoft()}).catch(e=>{VIS.st[y]='x';console.warn('ix_vis',y,e&&e.message)})}
function visArr(ym){const J=VIS.raw[ym.slice(0,4)];if(!J||!J.r[ym])return null;const N=D.mem.length;const c0=VIS.arr[ym];if(c0&&c0.n===N)return c0.a;
  const [ix,mk]=J.r[ym];const a=new Int32Array(N);let c=0;for(let t=0;t<ix.length;t++){c+=ix[t];const m=D.byCode[U(J.c[c])];if(m)a[m.i]=mk[t]}
  VIS.arr[ym]={n:N,a};return a}
function pc32(x){x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return(((x+(x>>>4))&0x0F0F0F0F)*0x01010101)>>>24}
/* pola harian sales/margin seluruh member (agg.daily) → porsi tgl 1..L dari bulan itu */
function dayShare(ym,L){const M=D.agg.monthly[D.periods.indexOf(ym)];if(!M||!(M.gross>0))return null;let a=0,b=0;const seen=new Set();
  for(const d of D.agg.daily){if(d[0].slice(0,7)!==ym)continue;const k=+d[0].slice(8,10);if(k<=L){a+=d[1];b+=d[2];seen.add(k)}}
  if(seen.size<L)return null;return[Math.min(1,a/M.gross),M.margin>0?Math.min(1,b/M.margin):a/M.gross]}
function mStats(mems,q,L){const P=D.P,ym=D.periods[q],A=visArr(ym),dq=D.pdays[q],lim=L>=31?-1:(1<<L)-1;
  let kj=0,act=0,one=0,oneG=0,g=0,mg=0;
  for(const m of mems){const o=m.i*P+q,G=D.G[o];g+=G;mg+=D.MG[o];
    if(A){const x=A[m.i]&lim;if(x){const c=pc32(x);kj+=c;act++;if(c===1){one++;oneG+=G}}}
    else if(G>0){const k=D.KJ[o]||1;kj+=k;act++;if(k===1){one++;oneG+=G}}}
  let est='';if(L<dq){const sh=dayShare(ym,L);if(sh){g*=sh[0];mg*=sh[1];est='data harian'}else{g*=L/dq;mg*=L/dq;est='pro-rata'}oneG=null;if(!A){kj*=L/dq;est+=' · kunjungan pro-rata'}}
  return{kj,act,one,oneG,g,mg,L,vis:!!A,est}}
function mDetail(mems){const C=CALC,p=C.p,c=C.c,dp=D.pdays[p],dc=D.pdays[c];visYear(D.periods[p].slice(0,4));visYear(D.periods[c].slice(0,4));
  const Lc=(isPartial(p)||isPartial(c))?Math.min(dp,dc):dc;const Pp=mStats(mems,p,dp),Q=mStats(mems,c,Lc);
  const cl=periodLabel(c,true)+(Lc<dc?` tgl 1–${Lc}`:'');return{P:Pp,Q,dp,dc,Lc,cl,load:['load'].includes(VIS.st[D.periods[p].slice(0,4)])||['load'].includes(VIS.st[D.periods[c].slice(0,4)])}}
const rat=(a,b)=>b>0&&isFinite(a)?a/b-1:null;
const fmt1=v=>v==null||isNaN(v)?'–':v.toLocaleString('id-ID',{maximumFractionDigits:v<100?1:0});
function mCards(x){const{P,Q,dp,Lc,cl}=x;const pl=periodLabel(CALC.p,true),cur=CALC.p===D.P-1;
  return[
   {k:'kj',l:'Rata-rata kunjungan/hari',v:fmt1(P.kj/dp),d:rat(P.kj/dp,Q.kj/Lc),n:`akumulasi ${fmtN(Math.round(P.kj))} kunjungan · ${dp} hari`,c:`${cl}: ${fmt1(Q.kj/Lc)}/hari · ${fmtN(Math.round(Q.kj))}`},
   {k:'act',l:cur?'Total member bulan berjalan':'Total member belanja',v:fmtN(P.act),d:rat(P.act,Q.act),n:`${pl}${isPartial(CALC.p)?` s/d tgl ${dp}`:''} · ${P.act>=Q.act?'+':''}${fmtN(P.act-Q.act)} member`,c:`${cl}: ${fmtN(Q.act)} member`},
   {k:'g',l:'Sales per hari',v:fmtS(P.g/dp),d:rat(P.g/dp,Q.g/Lc),n:`akumulasi ${fmtS(P.g)}`,c:`${cl}: ${fmtS(Q.g/Lc)}/hari · ${fmtS(Q.g)}`},
   {k:'avg',l:'Rata-rata sales per member',v:fmtS(P.act?P.g/P.act:0),d:rat(P.act?P.g/P.act:0,Q.act?Q.g/Q.act:0),n:`${fmtS(P.g)} ÷ ${fmtN(P.act)} member`,c:`${cl}: ${fmtS(Q.act?Q.g/Q.act:0)}`},
   {k:'mg',l:'Margin per hari',v:fmtS(P.mg/dp),d:rat(P.mg/dp,Q.mg/Lc),n:`akumulasi ${fmtS(P.mg)} · ${pct(P.g?P.mg/P.g:0,1)} dari sales`,c:`${cl}: ${fmtS(Q.mg/Lc)}/hari · ${fmtS(Q.mg)}`},
   {k:'one',l:'Member belanja 1x saja',v:fmtN(P.one),d:rat(P.one,Q.one),bad:true,n:`${pct(P.act?P.one/P.act:0,0)} dari member belanja${P.oneG!=null?' · sales '+fmtS(P.oneG):''}`,c:`${cl}: ${fmtN(Q.one)} member`,act:'data-act="kj1"'}]}
function mFoot(x){const{P,Q,dc,Lc}=x;const bits=[];
  if(Lc<dc)bits.push(`Bulan berjalan belum penuh, jadi pembanding disejajarkan ke tgl 1–${Lc} ${periodLabel(CALC.c,true)}${Q.est?` (sales & margin pembanding: ${Q.est})`:''}.`);
  bits.push(P.vis&&Q.vis?'Kunjungan = jumlah hari belanja per member (rincian harian ISReport).':x.load?'Memuat rincian hari belanja… angka kunjungan sementara dari data bulanan.':'Kunjungan dari data bulanan (rincian harian tidak tersedia untuk periode ini).');
  bits.push('Member 1x = belanja hanya 1 hari dalam periode · klik kartunya untuk daftar member.');return bits.join(' ')}
/* kurva akumulasi per tanggal */
function visCurves(mems,q){const A=visArr(D.periods[q]);if(!A)return null;const n=D.pdays[q];const kd=new Float64Array(32),ud=new Float64Array(32),od=new Float64Array(33);
  for(const m of mems){let x=A[m.i];if(!x)continue;const f=31-Math.clz32(x&-x);ud[f]++;od[f]++;const r=x&(x-1);if(r){od[31-Math.clz32(r&-r)]--}while(x){kd[31-Math.clz32(x&-x)]++;x&=x-1}}
  const K=[],Uq=[],O=[];let a=0,b=0,c=0;for(let d=0;d<n;d++){a+=kd[d];b+=ud[d];c+=od[d];K.push(a);Uq.push(b);O.push(c)}return{K,U:Uq,O}}
function salesCurve(q,idx){const ym=D.periods[q],n=D.pdays[q];const v=new Array(n).fill(null);for(const d of D.agg.daily){if(d[0].slice(0,7)!==ym)continue;const k=+d[0].slice(8,10)-1;if(k<n)v[k]=(v[k]||0)+d[idx]}
  let a=0,out=[];for(const x of v){if(x==null)break;out.push(a+=x)}return out.length?out:null}
function mChart(f){const C=CALC,p=C.p,c=C.c;const met=f.dm||'g';const all=D.mem;
  const lab=Array.from({length:Math.max(D.pdays[p],D.pdays[c])},(_,i)=>String(i+1));let sp,sc,fmt=v=>fmtN(Math.round(v));
  if(met==='g'||met==='mg'){const ix=met==='g'?1:2;sp=salesCurve(p,ix);sc=salesCurve(c,ix);fmt=v=>fmtS(v)}
  else{const a=visCurves(all,p),b=visCurves(all,c);const k={kj:'K',u:'U',one:'O'}[met];sp=a&&a[k];sc=b&&b[k]}
  const tabs=[['g','Sales'],['mg','Margin'],['kj','Kunjungan'],['u','Member unik'],['one','Member 1x']];
  const head=`<div class="card-h"><div><h3>Akumulasi per tanggal</h3><p class="sub">${periodLabel(p,true)} vs ${periodLabel(c,true)} · nilai kumulatif dari tgl 1</p></div><div class="seg-t">${tabs.map(([k,l])=>`<button class="${met===k?'on':''}" data-act="fset" data-v="ringkasan.dm" data-k="${k}">${l}</button>`).join('')}</div></div>`;
  if(!sp||!sc)return`<div class="card mt">${head}<div class="empty">${VIS.st[D.periods[p].slice(0,4)]==='load'||VIS.st[D.periods[c].slice(0,4)]==='load'?'Memuat rincian harian…':'Data harian belum tersedia untuk periode ini.'}</div></div>`;
  const pad=a=>lab.map((_,i)=>i<a.length?a[i]:null);
  return`<div class="card mt">${head}${lineChart({labels:lab,series:[{name:periodLabel(p,true),values:pad(sp),color:'#c8102e'},{name:periodLabel(c,true),values:pad(sc),color:'#85837d',dash:true}],h:220,fmt,area:false})}
   <div class="legend"><span><i class="ln red"></i>${periodLabel(p)}</span><span><i class="ln dash"></i>${periodLabel(c)}</span>${met==='one'?'<span>Member 1x = sampai tanggal itu baru belanja 1 hari</span>':''}</div></div>`}
let _mdC=null;
function mDetailAll(){const k=[CALC.p,CALC.c,D.mem.length,D.salesVer||0,D.P,Object.keys(VIS.raw).join()].join('|');if(_mdC&&_mdC.k===k)return _mdC.x;const x=mDetail(D.mem);_mdC={k,x};return x}
function mDetailBlock(){const x=mDetailAll();const f=F('ringkasan');
  return`<div class="sec-h"><h2>Detail kenaikan/penurunan member</h2><span class="mut small">${periodLabel(CALC.p)} vs ${esc(x.cl)}</span></div>
   <div class="grid g3 md2">${mCards(x).map(o=>kpiCard({l:o.l,v:o.v,d:o.d,dGood:o.bad?false:undefined,note:`${o.n}<br><span class="mut">${o.c}</span>`,act:o.act})).join('')}</div>
   <p class="small muted mt">${mFoot(x)}</p>${mChart(f)}`}
/* versi ringkas untuk Database member: ikut filter yang aktif */
function mDetailMini(rows){const f=F('database');if(f.nodet)return`<div class="mt"><button class="lnk" data-act="ftog2" data-v="database.nodet">+ Tampilkan detail kenaikan/penurunan member</button></div>`;
  const x=mDetail(rows.map(r=>r.m));
  return`<div class="card mt"><div class="card-h"><div><h3>Detail kenaikan/penurunan · ${fmtN(rows.length)} member hasil filter</h3><p class="sub">${periodLabel(CALC.p)} vs ${esc(x.cl)}</p></div><button class="lnk" data-act="ftog2" data-v="database.nodet">Sembunyikan</button></div>
   <div class="grid g5">${mCards(x).map(o=>{const dc=o.d==null?'':`<span class="delta ${o.d===0?'':((o.d>0)!==!!o.bad?'up':'down')}">${o.d>0?'↗':o.d<0?'↘':''} ${sgnPct(o.d)}</span>`;
     return`<div class="kpi-b md" ${o.act||''} title="${esc(o.n+' · '+o.c)}"><span class="lbl">${o.l}</span><b>${o.v}</b><span class="small">${dc}</span><span class="mut small">${o.n}</span><span class="mut small">${o.c}</span></div>`}).join('')}</div>
   <p class="small muted">${mFoot(x)}${x.Lc<x.dc?' Untuk hasil filter, sales & margin pembanding tgl 1–'+x.Lc+' diperkirakan dari pola harian seluruh member.':''}</p></div>`}
