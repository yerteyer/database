'use strict';
/* ===== Riwayat item (ISReport evaluasi-sales, Member Merah, sejak 1 Jan 2023) =====
   Data: data/x/ix_mon.txt (ringkasan member per bulan), ix_prod.txt (kamus produk),
         ix_m_NN.bin (rincian harian member x item), ix_p_NN.bin (per item -> member per bulan).
   Tab: 'mem' = per member (bulanan) · 'item' = item per member · 'prod' = member per item. */
const RW={assets:null,mon:null,prod:null,pidx:null,loading:null,err:'',mcache:new Map(),pcache:new Map(),busy:false,cur:null,curP:null};
S.rw=S.rw||{tab:'mem',m0:null,m1:null,d0:'',d1:'',q:'',out:'',mem:'',plu:'',sort:'gross',dir:-1,page:0,daily:false,iq:''};
/* shard besar: di claude.ai disimpan sebagai aset artifact (data/ix_assets.json = peta nama -> /_blob/...); di salinan web sebagai data/x/<nama>.txt */
async function rwAssets(){if(RW.assets)return RW.assets;if(window.__STANDALONE){RW.assets={};return RW.assets}const r=await fetch('data/ix_assets.json',{cache:'no-cache'});if(!r.ok)throw new Error('peta data riwayat '+r.status);RW.assets=await r.json();return RW.assets}
async function getEncBin(name){if(!hostAllowed(location.hostname))throw new Error('alamat bukan dashboard asli');if(!(window.crypto&&crypto.subtle)){const e=new Error('butuh https');e.code='insecure';throw e}
  const as=await rwAssets();const url=window.__STANDALONE?'data/x/'+name+'.txt':as[name];if(!url)throw new Error('data '+name+' belum tersedia');
  const r=await fetch(url,window.__STANDALONE?{cache:'no-cache'}:undefined);if(!r.ok)throw new Error(name+' '+r.status);const bs=atob((await r.text()).trim());const buf=new Uint8Array(bs.length);for(let i=0;i<bs.length;i++)buf[i]=bs.charCodeAt(i);
  const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},await encKey(),buf.slice(12));
  return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
/* filter Penurunan: inc=true turun+tidak belanja · false turun saja · 'absen' tidak belanja saja */
function pnPick(f,r){const inc=f.inc==null?true:f.inc;return inc==='absen'?r.st==='absen':(r.st==='turun'||(inc&&r.st==='absen'))}
const rwActive=()=>S.view==='penurunan'&&(S.pnTab||'member')!=='member';
function pnTabs(head){const t=S.pnTab||'member';const tabs=[['member','Member turun / tidak belanja'],['item','Item turun & naik per member'],['prod','Member per item + stok'],['mem','Ringkasan member bulanan']];
  return(head?`<div class="page-h"><div><div class="eyebrow red">Penurunan sales · riwayat item ISReport</div><h1>Penurunan & item</h1>${RW.mon?`<p>Data item per member per tanggal sejak ${fmtD(rwDay(0))} s/d ${fmtD(new Date(RW.mon.end+'T00:00:00'))} · ${fmtN(RW.mon.m.length)} member · ${fmtN(RW.prod.length)} produk</p>`:''}</div></div>`:'')
   +`<div class="seg-t" style="margin:0 0 12px">${tabs.map(([k,l])=>`<button class="${t===k?'on':''}" data-act="pn-tab" data-k="${k}">${l}</button>`).join('')}</div>`}
function vRiwayatRoute(){S.view='penurunan';if((S.pnTab||'member')==='member')S.pnTab='item';try{history.replaceState(null,'','#penurunan')}catch(e){}return vPenurunan()}
const rwU=(b,o)=>{let x=0,s=1,c;do{c=b[o.p++];x+=(c&127)*s;s*=128}while(c&128);return x};
const rwZ=v=>v%2?-(v+1)/2:v/2;
function rwCol(b,o,n,zz){const len=rwU(b,o),end=o.p+len,a=new Array(n);for(let i=0;i<n;i++){const v=rwU(b,o);a[i]=zz?rwZ(v):v}o.p=end;return a}
function rwLoad(){if(RW.mon||RW.loading)return RW.loading;RW.err='';
  RW.loading=Promise.all([getEnc('ix_mon'),getEnc('ix_prod')]).then(async([m,p])=>{RW.delta=[];for(const k of m.deltas||[]){try{RW.delta.push(await getEnc('ix_d_'+k))}catch(e){console.warn('delta',k,e&&e.message)}}RW.mon=m;RW.prod=p.p;RW.pidx=new Map(p.p.map((x,i)=>[x[0],i]));RW.d0=new Date(m.d0+'T00:00:00');RW.code=new Map(m.m.map((x,i)=>[U(x[0]),i]));
    const n=m.months.length;if(S.rw.m1==null){S.rw.m1=n-1;S.rw.m0=Math.max(0,n-12)}if(rwActive())rerender()})
   .catch(e=>{RW.err=e.message||String(e);RW.loading=null;if(rwActive())rerender()});return RW.loading}
const rwDay=i=>new Date(RW.d0.getTime()+i*864e5);
const rwYM=ym=>{const [y,m]=ym.split('-');return MON[+m-1]+' '+y};
async function rwMember(mi){if(RW.mcache.has(mi))return RW.mcache.get(mi);const ns=RW.mon.nsm;const b=await getEncBin('ix_m_'+String(mi%ns).padStart(2,'0'));const o={p:3};let res=null;
  while(o.p<b.length){const id=rwU(b,o),n=rwU(b,o);if(id!==mi){for(let k=0;k<6;k++){const len=rwU(b,o);o.p+=len}continue}
    const dd=rwCol(b,o,n),p=rwCol(b,o,n),s2=rwCol(b,o,n),q=rwCol(b,o,n,1),g=rwCol(b,o,n,1),m=rwCol(b,o,n,1);let d=0;const day=new Array(n);for(let i=0;i<n;i++){d+=dd[i];day[i]=d}
    res={day,p,s:s2.map(x=>x>>1),f:s2.map(x=>x&1),q,g,m};break}
  res=res||{day:[],p:[],s:[],f:[],q:[],g:[],m:[]};
  const code=RW.mon.m[mi]&&RW.mon.m[mi][0];for(const dl of RW.delta||[]){const rr=dl.m&&dl.m[code];if(!rr)continue;for(const r of rr){const pi=RW.pidx.get(r[1]);if(pi==null)continue;res.day.push(r[0]);res.p.push(pi);res.s.push(r[2]>>1);res.f.push(r[2]&1);res.q.push(r[3]);res.g.push(r[4]);res.m.push(r[5])}}
  if(RW.mcache.size>6)RW.mcache.delete(RW.mcache.keys().next().value);RW.mcache.set(mi,res);return res}
async function rwProduct(pi){if(RW.pcache.has(pi))return RW.pcache.get(pi);const ns=RW.mon.nsp;const b=await getEncBin('ix_p_'+String(pi%ns).padStart(2,'0'));const o={p:3};let res=null;
  while(o.p<b.length){const id=rwU(b,o),n=rwU(b,o);if(id!==pi){for(let k=0;k<6;k++){const len=rwU(b,o);o.p+=len}continue}
    const dm=rwCol(b,o,n),mi=rwCol(b,o,n),s=rwCol(b,o,n),q=rwCol(b,o,n,1),g=rwCol(b,o,n,1),m=rwCol(b,o,n,1);let x=0;const mo=dm.map(v=>x+=v);res={mo,mi,s,q,g,m};break}
  res=res||{mo:[],mi:[],s:[],q:[],g:[],m:[]};
  const plu=RW.prod[pi]&&RW.prod[pi][0],M=RW.mon.months;for(const dl of RW.delta||[]){const agg=new Map();for(const [code,rr] of Object.entries(dl.m||{})){const mi=RW.code.get(U(code));if(mi==null)continue;
      for(const r of rr){if(r[1]!==plu)continue;const dt=rwDay(r[0]);const mo=M.indexOf(dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0'));if(mo<0)continue;const k=mo+':'+mi;let a=agg.get(k);if(!a){a=[mo,mi,0,0,0,0];agg.set(k,a)}a[2]+=r[2]>>1;a[3]+=r[3];a[4]+=r[4];a[5]+=r[5]}}
    for(const a of agg.values()){res.mo.push(a[0]);res.mi.push(a[1]);res.s.push(a[2]);res.q.push(a[3]);res.g.push(a[4]);res.m.push(a[5])}}
  if(RW.pcache.size>8)RW.pcache.delete(RW.pcache.keys().next().value);RW.pcache.set(pi,res);return res}
/* rentang: indeks bulan [m0..m1]; tab item boleh rentang tanggal persis */
function rwRange(){const M=RW.mon.months,st=S.rw;const a=Math.min(st.m0,st.m1),b=Math.max(st.m0,st.m1);
  let d0=Math.round((new Date(M[a]+'-01T00:00:00')-RW.d0)/864e5),e=new Date(M[b]+'-01T00:00:00');e=new Date(e.getFullYear(),e.getMonth()+1,0);let d1=Math.round((e-RW.d0)/864e5);
  if(st.tab==='item'&&(st.d0||st.d1)){if(st.d0)d0=Math.round((new Date(st.d0+'T00:00:00')-RW.d0)/864e5);if(st.d1)d1=Math.round((new Date(st.d1+'T00:00:00')-RW.d0)/864e5)}
  return{a,b,d0,d1}}
function rwRangeLbl(){const r=rwRange();const st=S.rw;if(st.tab==='item'&&(st.d0||st.d1))return fmtD(rwDay(r.d0))+' – '+fmtD(rwDay(Math.min(r.d1,rwEndIdx())));const M=RW.mon.months;return r.a===r.b?rwYM(M[r.a]):rwYM(M[r.a])+' – '+rwYM(M[r.b])}
const rwEndIdx=()=>Math.round((new Date(RW.mon.end+'T00:00:00')-RW.d0)/864e5);
const rwMemId=code=>{const m=D.byCode&&D.byCode[U(code)];return m&&(m.id||(m.m&&m.m.id))||''};
const rwName=mi=>{const x=RW.mon.m[mi];return x?x[1]:''};
function rwSortRows(rows,keys){const st=S.rw;const k=keys.includes(st.sort)?st.sort:keys[0];const d=st.dir||-1;return rows.sort((x,y)=>{const a=x[k],b=y[k];return(typeof a==='string'?String(a).localeCompare(String(b)):(a-b))*d})}
function rwTh(k,l,num){const st=S.rw;return`<th class="sortable ${num?'num':''} ${st.sort===k?'on':''}" data-act="rw-sort" data-k="${k}">${l}${st.sort===k?(st.dir>0?' ▲':' ▼'):''}</th>`}
function rwPager(n,per){const st=S.rw;const pages=Math.ceil(n/per);if(pages<=1)return'';return`<div class="pager"><button class="btn sm" data-act="rw-page" data-k="${Math.max(0,st.page-1)}" ${st.page?'':'disabled'}>‹</button><span class="pg">Hal ${st.page+1} / ${pages} · ${fmtN(n)} baris</span><button class="btn sm" data-act="rw-page" data-k="${Math.min(pages-1,st.page+1)}" ${st.page<pages-1?'':'disabled'}>›</button></div>`}
function rwPeriodBar(){const M=RW.mon.months,st=S.rw;const o=M.map((ym,i)=>`<option value="${i}">${rwYM(ym)}</option>`).join('');const n=M.length;
  const pre=[[1,'Bulan terakhir'],[3,'3 bln'],[6,'6 bln'],[12,'12 bln'],[n,'Semua (sejak Jan 2023)']].map(([k,l])=>`<button class="btn sm ${st.m1===n-1&&st.m0===Math.max(0,n-k)&&!st.d0&&!st.d1?'on':''}" data-act="rw-pre" data-k="${k}">${l}</button>`).join('');
  return`<div class="fbar"><label class="sel"><span>Dari bulan</span><select data-act="rw-m0">${o}</select></label><label class="sel"><span>Sampai bulan</span><select data-act="rw-m1">${o}</select></label>
    ${st.tab==='item'?`<label class="sel"><span>Atau dari tanggal</span><input class="inp" type="date" data-act="rw-d0" value="${esc(st.d0)}" min="${RW.mon.d0}" max="${RW.mon.end}"></label><label class="sel"><span>Sampai tanggal</span><input class="inp" type="date" data-act="rw-d1" value="${esc(st.d1)}" min="${RW.mon.d0}" max="${RW.mon.end}"></label>`:''}
    <div class="pill-row" style="align-self:flex-end">${pre}</div></div>`}
function vRiwayat(){if(!RW.mon){rwLoad();return RW.err?`<div class="card empty"><b>Data riwayat belum bisa dimuat.</b><p class="mut">${esc(RW.err)}</p><button class="btn pri" data-act="rw-retry">Coba lagi</button></div>`:'<div class="loading"><div class="spin"></div><b>Memuat riwayat belanja sejak Jan 2023…</b></div>'}
  const st=S.rw;st.tab=S.pnTab==='prod'?'prod':S.pnTab==='mem'?'mem':'item';if(st.tab==='prod'||st.tab==='item')rwStokLoad();
  let h=st.tab==='item'?'':rwPeriodBar();h+=st.tab==='mem'?rwTabMem():st.tab==='item'?rwTabItem():rwTabProd();
  setTimeout(()=>{const a=$('[data-act=rw-m0]'),b=$('[data-act=rw-m1]');if(a){a.value=st.m0;b.value=st.m1}},0);return h}
/* stok barang baik (LPP Saat Ini ISReport, ditarik harian) */
function rwStokLoad(){if(RW.stok||RW.stokL)return;RW.stokL=getEnc('ix_stok').then(j=>{RW.stok=j;if(rwActive())rerender()}).catch(()=>{RW.stok={at:'',s:{}}})}
function rwStok(plu){const x=RW.stok&&RW.stok.s&&RW.stok.s[plu];return x||null}
function rwStokTxt(plu){const x=rwStok(plu);if(!x)return RW.stok?'–':'…';const [ctn,pcs,frac,unit]=x;return(ctn?fmtN(ctn)+' '+(unit||'ctn').toLowerCase():'')+(pcs?(ctn?' + ':'')+fmtN(pcs)+' pcs':'')||'0'}
/* ---- tab 1: per member (ringkasan bulanan) ---- */
function rwTabMem(){const st=S.rw,M=RW.mon.months,r=rwRange();const acc=new Map();const tot=[];
  for(let k=r.a;k<=r.b;k++){const c=RW.mon.r[M[k]];if(!c)continue;let g=0;for(let i=0;i<c[0].length;i++){const mi=c[0][i];let a=acc.get(mi);if(!a){a={mi,bln:0,kj:0,st:0,qty:0,gross:0,netto:0,margin:0,last:-1};acc.set(mi,a)}
      a.bln++;a.kj+=c[1][i];a.st+=c[2][i];a.qty+=c[4][i];a.gross+=c[5][i];a.netto+=c[6][i];a.margin+=c[7][i];a.last=Math.max(a.last,k);g+=c[5][i]}tot.push(g)}
  const q=U(st.q);let rows=[...acc.values()].map(a=>{const x=RW.mon.m[a.mi];return Object.assign(a,{code:x[0],name:x[1],out:x[2],sub:x[3]})});
  const outs=[...new Set(rows.map(x=>x.out).filter(Boolean))].sort();if(st.out)rows=rows.filter(x=>x.out===st.out);
  if(q)rows=rows.filter(x=>U(x.code).includes(q)||U(x.name).includes(q));rwSortRows(rows,['gross','name','code','bln','kj','st','qty','netto','margin']);
  const G=rows.reduce((s,x)=>s+x.gross,0),MG=rows.reduce((s,x)=>s+x.margin,0);const per=100,pg=rows.slice(st.page*per,st.page*per+per);
  const lab=M.slice(r.a,r.b+1).map(rwYM);
  return`<div class="grid g4"><div class="card kpi"><span class="lbl">Member belanja</span><div class="val">${fmtN(rows.length)}</div><div class="note">${esc(rwRangeLbl())}</div></div>
     <div class="card kpi"><span class="lbl">Gross</span><div class="val">${fmtS(G)}</div><div class="note">rata-rata ${fmtS(rows.length?G/rows.length:0)} / member</div></div>
     <div class="card kpi"><span class="lbl">Margin</span><div class="val">${fmtS(MG)}</div><div class="note">${pct(G?MG/G:0)} dari gross</div></div>
     <div class="card kpi"><span class="lbl">Struk</span><div class="val">${fmtN(rows.reduce((s,x)=>s+x.st,0))}</div><div class="note">${fmtN(rows.reduce((s,x)=>s+x.kj,0))} kunjungan</div></div></div>
   ${lab.length>1?`<div class="card mt"><h3>Gross Member Merah per bulan</h3><p class="sub">Semua member · klik batang untuk memilih bulan itu saja</p>${barsV({labels:lab.map(l=>l.replace(/ 20/,' ')),values:tot,act:'rw-bar',h:170,w:820})}</div>`:''}
   <div class="fbar mt"><input class="search" placeholder="Cari kode / nama member…" data-act="rw-q" value="${esc(st.q)}"><label class="sel"><span>Outlet</span><select data-act="rw-out"><option value="">Semua</option>${outs.map(o=>`<option ${st.out===o?'selected':''}>${esc(o)}</option>`).join('')}</select></label><span class="sp"></span><button class="btn" data-act="rw-xls">⇩ Excel</button></div>
   <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th>${rwTh('name','Member')}${rwTh('bln','Bulan aktif',1)}${rwTh('kj','Kunjungan',1)}${rwTh('st','Struk',1)}${rwTh('qty','Qty',1)}${rwTh('gross','Gross',1)}${rwTh('netto','Netto',1)}${rwTh('margin','Margin',1)}<th>Terakhir belanja</th><th></th></tr></thead>
   <tbody>${pg.map((x,i)=>`<tr><td class="mut">${st.page*per+i+1}</td><td><button class="lnk nm" data-act="rw-open" data-k="${esc(x.code)}">${esc(x.name)}</button><div class="mut">${esc(x.code)} · outlet ${esc(x.out||'-')}${x.sub?' / '+esc(x.sub):''}</div></td><td class="num">${x.bln}</td><td class="num">${fmtN(x.kj)}</td><td class="num">${fmtN(x.st)}</td><td class="num">${fmtN(x.qty)}</td><td class="num"><b>${fmtRp(x.gross)}</b></td><td class="num">${fmtRp(x.netto)}</td><td class="num">${fmtRp(x.margin)}</td><td class="nw">${rwYM(M[x.last])}</td><td>${rwMemId(x.code)?`<button class="btn sm ghost" data-act="mem" data-id="${esc(rwMemId(x.code))}">Profil</button>`:''}</td></tr>`).join('')||'<tr><td colspan="11" class="empty">Tidak ada data</td></tr>'}</tbody></table></div>${rwPager(rows.length,per)}`;}
/* ---- tab 2: item per member ---- */
function rwTabItem(){const st=S.rw;const mi=RW.code.get(U(st.mem));const mode=st.mode==='range'?'range':'cmp';
  let h=`<div class="fbar"><input class="search" list="rwMemList" placeholder="Ketik kode atau nama member…" data-act="rw-mem" value="${esc(st.mem)}"><datalist id="rwMemList">${st.mem&&st.mem.length>=2?rwMemSug(st.mem):''}</datalist>
    <div class="seg-t"><button class="${mode==='cmp'?'on':''}" data-act="rw-mode" data-k="cmp">Turun / naik (2 periode)</button><button class="${mode==='range'?'on':''}" data-act="rw-mode" data-k="range">Riwayat per rentang</button></div></div>${mode==='range'?rwPeriodBar():''}`;
  if(mi==null)return h+`<div class="card empty"><b>Pilih member</b><p class="mut">Ketik kode / nama member, atau buka tab "Member turun / tidak belanja" lalu klik nama member → tombol "⌕ Item turun & naik".</p></div>`;
  const d=RW.cur&&RW.cur.mi===mi?RW.cur.d:null;if(!d){rwMember(mi).then(x=>{RW.cur={mi,d:x};if(rwActive())rerender()}).catch(e=>toast('Gagal memuat rincian: '+e.message));return h+'<div class="loading"><div class="spin"></div><b>Memuat rincian item…</b></div>'}
  if(mode==='cmp')return h+rwCmp(mi,d);
  const x=RW.mon.m[mi];const r=rwRange();const end=Math.min(r.d1,rwEndIdx());const agg=new Map();let G=0,Q=0,MG=0,NT=0;const days=new Set(),daily=[];
  const M=RW.mon.months,mg=new Array(M.length).fill(0);
  for(let i=0;i<d.day.length;i++){const dy=d.day[i];const dt=rwDay(dy);const k=(dt.getFullYear()-2023)*12+dt.getMonth();if(k>=0&&k<mg.length)mg[k]+=d.g[i];if(dy<r.d0||dy>end)continue;
    const pi=d.p[i];let a=agg.get(pi);if(!a){a={pi,qty:0,gross:0,netto:0,margin:0,st:0,hari:0,first:dy,last:dy};agg.set(pi,a)}const nt=d.f[i]?d.g[i]/1.11:d.g[i];
    a.qty+=d.q[i];a.gross+=d.g[i];a.netto+=nt;a.margin+=d.m[i];a.st+=d.s[i];a.hari++;a.first=Math.min(a.first,dy);a.last=Math.max(a.last,dy);G+=d.g[i];Q+=d.q[i];MG+=d.m[i];NT+=nt;days.add(dy);if(st.daily)daily.push(i)}
  const iq=U(st.iq);let rows=[...agg.values()].map(a=>{const p=RW.prod[a.pi];return Object.assign(a,{plu:p[0],div:p[1],dep:p[2],kat:p[3],name:p[4]})});if(iq)rows=rows.filter(a=>a.plu.includes(iq)||U(a.name).includes(iq));
  rwSortRows(rows,['gross','name','plu','qty','netto','margin','hari','last']);const per=100,pg=rows.slice(st.page*per,st.page*per+per);const id=rwMemId(x[0]);
  h+=`<div class="card"><div class="card-h"><div><h3>${esc(x[1])}</h3><div class="mut">${esc(x[0])} · outlet ${esc(x[2]||'-')}${x[3]?' / '+esc(x[3]):''} · ${esc(rwRangeLbl())}</div></div><div class="pill-row">${id?`<button class="btn sm" data-act="mem" data-id="${esc(id)}">Profil member</button>`:''}<button class="btn sm" data-act="rw-xls">⇩ Excel</button></div></div>
     <div class="grid g4 mt-s"><div class="kpi"><span class="lbl">Gross</span><div class="val">${fmtS(G)}</div><div class="note">netto ${fmtS(NT)}</div></div><div class="kpi"><span class="lbl">Margin</span><div class="val">${fmtS(MG)}</div><div class="note">${pct(G?MG/G:0)}</div></div><div class="kpi"><span class="lbl">Item berbeda</span><div class="val">${fmtN(agg.size)}</div><div class="note">qty ${fmtN(Q)}</div></div><div class="kpi"><span class="lbl">Hari belanja</span><div class="val">${fmtN(days.size)}</div><div class="note">dalam periode</div></div></div>
     <h4>Gross per bulan (seluruh riwayat) · batang merah = periode terpilih</h4>${barsV({labels:M.map(rwYM).map(l=>l.replace(/ 20/,' ')),values:mg,colors:mg.map((_,k)=>k>=r.a&&k<=r.b?'#c8102e':'#2a78d6'),h:150,w:820,act:'rw-bar'})}</div>
   <div class="fbar mt"><input class="search" placeholder="Cari PLU / nama barang…" data-act="rw-iq" value="${esc(st.iq)}"><label class="tg"><input type="checkbox" data-act="rw-daily" ${st.daily?'checked':''}> Tampilkan per tanggal</label></div>`;
  if(st.daily){const dr=daily.filter(i=>!iq||RW.prod[d.p[i]][0].includes(iq)||U(RW.prod[d.p[i]][4]).includes(iq)).reverse();const dp=dr.slice(st.page*per,st.page*per+per);
    return h+`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>PLU</th><th>Nama barang</th><th class="num">Struk</th><th class="num">Qty</th><th class="num">Gross</th><th class="num">Netto</th><th class="num">Margin</th></tr></thead><tbody>${dp.map(i=>{const p=RW.prod[d.p[i]];return`<tr><td class="nw">${fmtD(rwDay(d.day[i]))}</td><td class="mut">${esc(p[0])}</td><td>${esc(p[4])}</td><td class="num">${d.s[i]}</td><td class="num">${fmtN(d.q[i])}</td><td class="num">${fmtRp(d.g[i])}</td><td class="num">${fmtRp(d.f[i]?d.g[i]/1.11:d.g[i])}</td><td class="num">${fmtRp(d.m[i])}</td></tr>`}).join('')||'<tr><td colspan="8" class="empty">Tidak ada transaksi di periode ini</td></tr>'}</tbody></table></div>${rwPager(dr.length,per)}`}
  return h+`<div class="tbl-wrap"><table class="tbl"><thead><tr>${rwTh('plu','PLU')}${rwTh('name','Nama barang')}<th>Div/Dep/Kat</th>${rwTh('qty','Qty',1)}${rwTh('gross','Gross',1)}${rwTh('netto','Netto',1)}${rwTh('margin','Margin',1)}${rwTh('hari','Hari beli',1)}${rwTh('last','Terakhir beli')}<th class="num">Stok</th></tr></thead>
    <tbody>${pg.map(a=>`<tr><td class="mut">${esc(a.plu)}</td><td><button class="lnk" data-act="rw-prod" data-k="${esc(a.plu)}">${esc(a.name)}</button></td><td class="mut nw">${esc(a.div+'/'+a.dep+'/'+a.kat)}</td><td class="num">${fmtN(a.qty)}</td><td class="num"><b>${fmtRp(a.gross)}</b></td><td class="num">${fmtRp(a.netto)}</td><td class="num">${fmtRp(a.margin)}</td><td class="num">${a.hari}</td><td class="nw">${fmtD(rwDay(a.last))}</td><td class="num nw">${rwStokTxt(a.plu)}</td></tr>`).join('')||'<tr><td colspan="10" class="empty">Tidak ada transaksi di periode ini</td></tr>'}</tbody></table></div>${rwPager(rows.length,per)}`}
/* pembanding: Periode A vs Periode B, masing-masing rentang bulan bebas sejak Jan 2023 (default ikut "Periode analisis" vs "Bandingkan dengan") */
function rwCmpIdx(){const st=S.rw,M=RW.mon.months;if(st.ca0!=null)return{a0:st.ca0,a1:st.ca1,b0:st.cb0,b1:st.cb1,own:true};
  const ia=M.indexOf(D.periods[S.per]),ib=M.indexOf(D.periods[S.cmp]);const a=ia<0?M.length-1:ia,b=ib<0?Math.max(0,a-1):ib;return{a0:a,a1:a,b0:b,b1:b,own:false}}
function rwCmpRange(){const M=RW.mon.months,I=rwCmpIdx();const day=(ym,last)=>{const [y,m]=ym.split('-').map(Number);return Math.round((new Date(y,m-1,last?new Date(y,m,0).getDate():1)-RW.d0)/864e5)};
  const lo=(x,y)=>Math.min(x,y),hi=(x,y)=>Math.max(x,y);const a0m=lo(I.a0,I.a1),a1m=hi(I.a0,I.a1),b0m=lo(I.b0,I.b1),b1m=hi(I.b0,I.b1);
  const endIdx=rwEndIdx();const a0=day(M[a0m]),a1=Math.min(day(M[a1m],1),endIdx);const fullA1=day(M[a1m],1);const part=a1<fullA1;
  const single=a0m===a1m&&b0m===b1m;const align=part&&single&&S.rw.align!==false;const nA=a1-a0+1;
  const b0=day(M[b0m]);const b1=align?Math.min(day(M[b1m],1),b0+nA-1):Math.min(day(M[b1m],1),endIdx);
  const lbl=(x,y)=>x===y?rwYM(M[x]):rwYM(M[x])+' – '+rwYM(M[y]);
  return{a0,a1,b0,b1,part,align,nA,single,I,la:lbl(a0m,a1m)+(part&&single?` (1–${nA})`:part?` (s/d ${fmtDs(rwDay(a1))})`:''),lb:lbl(b0m,b1m)+(align?` (1–${b1-b0+1})`:'')}}
function rwCmpBar(R){const M=RW.mon.months,I=R.I,n=M.length,o=M.map((ym,i)=>`<option value="${i}">${rwYM(ym)}</option>`).join('');
  const sel=(k,v,l)=>`<label class="sel"><span>${l}</span><select data-act="rw-c" data-k="${k}">${o.replace(`value="${v}"`,`value="${v}" selected`)}</select></label>`;
  const pre=[['ikut','Ikuti periode analisis'],['mom','Bulan terakhir vs sebelumnya'],['yoy','Bulan terakhir vs tahun lalu'],['q','3 bln penuh terakhir vs 3 bln sebelumnya'],['ytd','Jan s/d bulan penuh terakhir vs tahun lalu']];
  return`<div class="fbar" style="margin-top:8px"><b style="align-self:center">Periode A</b>${sel('ca0',I.a0,'Dari')}${sel('ca1',I.a1,'Sampai')}<b style="align-self:center">vs Periode B</b>${sel('cb0',I.b0,'Dari')}${sel('cb1',I.b1,'Sampai')}</div>
   <div class="pill-row">${pre.map(([k,l])=>`<button class="btn sm ${(!I.own&&k==='ikut')?'on':''}" data-act="rw-cpre" data-k="${k}">${l}</button>`).join('')}${R.part&&R.single?`<label class="tg" style="padding:0 0 0 6px"><input type="checkbox" data-act="rw-align" ${R.align?'checked':''}> samakan jumlah hari (bulan berjalan baru ${R.nA} hari)</label>`:''}</div>`}
function rwCmp(mi,d){const st=S.rw,x=RW.mon.m[mi],R=rwCmpRange();const agg=new Map();let GA=0,GB=0;
  for(let i=0;i<d.day.length;i++){const dy=d.day[i];const inA=dy>=R.a0&&dy<=R.a1,inB=dy>=R.b0&&dy<=R.b1;if(!inA&&!inB)continue;const pi=d.p[i];let a=agg.get(pi);if(!a){a={pi,gA:0,gB:0,qA:0,qB:0,mA:0,mB:0,lastA:-1,lastB:-1};agg.set(pi,a)}
    if(inA){a.gA+=d.g[i];a.qA+=d.q[i];a.mA+=d.m[i];a.lastA=Math.max(a.lastA,dy);GA+=d.g[i]}else{a.gB+=d.g[i];a.qB+=d.q[i];a.mB+=d.m[i];a.lastB=Math.max(a.lastB,dy);GB+=d.g[i]}}
  let rows=[...agg.values()].map(a=>{const p=RW.prod[a.pi];const st_=a.gB>0&&a.gA<=0?'hilang':a.gA>0&&a.gB<=0?'baru':a.gA<a.gB?'turun':a.gA>a.gB?'naik':'sama';return Object.assign(a,{plu:p[0],name:p[4],div:p[1],delta:a.gA-a.gB,pct:a.gB?a.gA/a.gB-1:null,st:st_})});
  const cnt=k=>rows.filter(r=>r.st===k).length,sum=k=>rows.filter(r=>r.st===k).reduce((s,r)=>s+r.delta,0);
  const cf=st.cf||'';if(cf)rows=rows.filter(r=>cf==='turunall'?(r.st==='turun'||r.st==='hilang'):cf==='naikall'?(r.st==='naik'||r.st==='baru'):r.st===cf);
  const iq=U(st.iq);if(iq)rows=rows.filter(a=>a.plu.includes(iq)||U(a.name).includes(iq));
  if(!['delta','gA','gB','name','plu','pct'].includes(st.sort)){st.sort='delta';st.dir=1}rwSortRows(rows,['delta','gA','gB','name','plu','pct']);const per=100,pg=rows.slice(st.page*per,st.page*per+per);
  const id=rwMemId(x[0]);const tag={turun:'<span class="tag warn">Turun</span>',hilang:'<span class="tag" style="background:#fbeaea;color:#a12828">Tidak dibeli lagi</span>',naik:'<span class="tag good">Naik</span>',baru:'<span class="tag reg">Baru dibeli</span>',sama:'<span class="tag">Sama</span>'};
  const chip=(k,l,n,v)=>`<button class="chip-b ${cf===k?'on':''}" data-act="rw-cf" data-k="${k}">${l}<b>${fmtN(n)}</b>${v!=null?` <span class="mut">${fmtS(v)}</span>`:''}</button>`;
  return`<div class="card"><div class="card-h"><div><h3>${esc(x[1])}</h3><div class="mut">${esc(x[0])} · outlet ${esc(x[2]||'-')}${x[3]?' / '+esc(x[3]):''}</div></div><div class="pill-row">${id?`<button class="btn sm" data-act="mem" data-id="${esc(id)}">Profil member</button>`:''}<button class="btn sm" data-act="rw-xls">⇩ Excel</button></div></div>
    <p class="sub" style="margin-top:6px">Membandingkan <b>${esc(R.la)}</b> (A) dengan <b>${esc(R.lb)}</b> (B). Pilih bulan mana saja sejak Jan 2023, satu bulan atau rentang beberapa bulan.</p>${rwCmpBar(R)}
    <div class="grid g4 mt-s"><div class="kpi"><span class="lbl">${esc(R.la)}</span><div class="val">${fmtS(GA)}</div></div><div class="kpi"><span class="lbl">${esc(R.lb)}</span><div class="val">${fmtS(GB)}</div></div><div class="kpi"><span class="lbl">Selisih</span><div class="val ${GA<GB?'neg':'pos'}">${GA>=GB?'+':''}${fmtS(GA-GB)}</div><div class="note">${GB?sgnPct(GA/GB-1,0):'–'}</div></div><div class="kpi"><span class="lbl">Item</span><div class="val">${fmtN(agg.size)}</div><div class="note">${fmtN(cnt('turun')+cnt('hilang'))} turun · ${fmtN(cnt('naik')+cnt('baru'))} naik</div></div></div></div>
   <div class="chips mt">${chip('','Semua',agg.size)}${chip('turunall','Semua yang turun',cnt('turun')+cnt('hilang'),sum('turun')+sum('hilang'))}${chip('hilang','Tidak dibeli lagi',cnt('hilang'),sum('hilang'))}${chip('turun','Turun',cnt('turun'),sum('turun'))}${chip('naikall','Semua yang naik',cnt('naik')+cnt('baru'),sum('naik')+sum('baru'))}${chip('baru','Baru dibeli',cnt('baru'),sum('baru'))}${chip('naik','Naik',cnt('naik'),sum('naik'))}</div>
   <div class="fbar"><input class="search" placeholder="Cari PLU / nama barang…" data-act="rw-iq" value="${esc(st.iq)}"></div>
   <div class="tbl-wrap"><table class="tbl"><thead><tr>${rwTh('plu','PLU')}${rwTh('name','Nama barang')}<th>Status</th>${rwTh('gB',esc(R.lb),1)}${rwTh('gA',esc(R.la),1)}${rwTh('delta','Selisih',1)}${rwTh('pct','%',1)}<th class="num">Qty</th><th>Terakhir beli</th><th class="num">Stok</th></tr></thead>
   <tbody>${pg.map(a=>`<tr><td class="mut">${esc(a.plu)}</td><td><button class="lnk" data-act="rw-prod" data-k="${esc(a.plu)}">${esc(a.name)}</button></td><td>${tag[a.st]}</td><td class="num">${fmtRp(a.gB)}</td><td class="num">${fmtRp(a.gA)}</td><td class="num ${a.delta<0?'neg':a.delta>0?'pos':''}">${a.delta>0?'+':''}${fmtRp(a.delta)}</td><td class="num">${a.pct!=null?sgnPct(a.pct,0):'–'}</td><td class="num nw">${fmtN(a.qB)} → ${fmtN(a.qA)}</td><td class="nw">${fmtD(rwDay(Math.max(a.lastA,a.lastB)))}</td><td class="num nw">${rwStokTxt(a.plu)}</td></tr>`).join('')||'<tr><td colspan="10" class="empty">Tidak ada item</td></tr>'}</tbody></table></div>${rwPager(rows.length,per)}
   ${RW.stok&&RW.stok.at?`<p class="mut mt-s">Stok = stok barang baik ISReport (LPP saat ini) per ${esc(RW.stok.at)} WIB.</p>`:''}`}
function rwMemSug(q){q=U(q);const out=[];for(const x of RW.mon.m){if(U(x[0]).includes(q)||U(x[1]).includes(q)){out.push(`<option value="${esc(x[0])}">${esc(x[1])}</option>`);if(out.length>=30)break}}return out.join('')}
function rwProdSug(q){q=U(q);const out=[];for(const p of RW.prod){if(p[0].includes(q)||U(p[4]).includes(q)){out.push(`<option value="${esc(p[0])}">${esc(p[4])}</option>`);if(out.length>=30)break}}return out.join('')}
/* ---- tab 3: member per item ---- */
function rwTabProd(){const st=S.rw;const pi=RW.pidx.get(String(st.plu).trim());
  let h=`<div class="fbar"><input class="search" list="rwProdList" placeholder="Ketik PLU atau nama barang…" data-act="rw-plu" value="${esc(st.plu)}"><datalist id="rwProdList">${st.plu&&st.plu.length>=2?rwProdSug(st.plu):''}</datalist></div>`;
  if(pi==null)return h+`<div class="card empty"><b>Pilih produk</b><p class="mut">Ketik PLU (7 digit) atau sebagian nama barang, lalu pilih dari daftar.</p></div>`;
  const d=RW.curP&&RW.curP.pi===pi?RW.curP.d:null;if(!d){rwProduct(pi).then(x=>{RW.curP={pi,d:x};if(rwActive())rerender()}).catch(e=>toast('Gagal memuat data produk: '+e.message));return h+'<div class="loading"><div class="spin"></div><b>Memuat data produk…</b></div>'}
  const p=RW.prod[pi],r=rwRange(),M=RW.mon.months;const acc=new Map();const mg=new Array(M.length).fill(0);let G=0,Q=0,MG=0;
  for(let i=0;i<d.mo.length;i++){const k=d.mo[i];mg[k]+=d.g[i];if(k<r.a||k>r.b)continue;const mi=d.mi[i];let a=acc.get(mi);if(!a){a={mi,qty:0,gross:0,margin:0,st:0,bln:0,last:-1};acc.set(mi,a)}
    a.qty+=d.q[i];a.gross+=d.g[i];a.margin+=d.m[i];a.st+=d.s[i];a.bln++;a.last=Math.max(a.last,k);G+=d.g[i];Q+=d.q[i];MG+=d.m[i]}
  const q=U(st.q);let rows=[...acc.values()].map(a=>{const x=RW.mon.m[a.mi];return Object.assign(a,{code:x[0],name:x[1],out:x[2],sub:x[3]})});if(q)rows=rows.filter(x=>U(x.code).includes(q)||U(x.name).includes(q));
  rwSortRows(rows,['gross','name','code','qty','margin','st','bln','last']);const per=100,pg=rows.slice(st.page*per,st.page*per+per);
  h+=`<div class="card"><div class="card-h"><div><h3>${esc(p[4])}</h3><div class="mut">PLU ${esc(p[0])} · Div ${esc(p[1])} / Dep ${esc(p[2])} / Kat ${esc(p[3])} · ${esc(rwRangeLbl())}</div></div><button class="btn sm" data-act="rw-xls">⇩ Excel</button></div>
     ${(()=>{const k=rwStok(p[0]);return k?`<div class="alert mt-s"><b>Stok barang baik: ${rwStokTxt(p[0])}</b> · isi ${fmtN(k[2])}/${esc(k[3]||'')} · total ${fmtN(k[0]*(k[2]||1)+k[1])} pcs${k[4]?' · tag '+esc(k[4]):''}${k[6]?' · supplier '+esc(k[6]):''} <span class="mut">(ISReport LPP saat ini, per ${esc(RW.stok.at)} WIB)</span></div>`:RW.stok?'<div class="alert mt-s">Stok barang baik: tidak ada di LPP saat ini</div>':''})()}
     <div class="grid g4 mt-s"><div class="kpi"><span class="lbl">Member pembeli</span><div class="val">${fmtN(acc.size)}</div></div><div class="kpi"><span class="lbl">Gross</span><div class="val">${fmtS(G)}</div></div><div class="kpi"><span class="lbl">Qty</span><div class="val">${fmtN(Q)}</div></div><div class="kpi"><span class="lbl">Margin</span><div class="val">${fmtS(MG)}</div><div class="note">${pct(G?MG/G:0)}</div></div></div>
     <h4>Gross produk ini per bulan (Member Merah) · batang merah = periode terpilih</h4>${barsV({labels:M.map(rwYM).map(l=>l.replace(/ 20/,' ')),values:mg,colors:mg.map((_,k)=>k>=r.a&&k<=r.b?'#c8102e':'#2a78d6'),h:150,w:820,act:'rw-bar'})}</div>
   <div class="fbar mt"><input class="search" placeholder="Cari kode / nama member…" data-act="rw-q" value="${esc(st.q)}"></div>
   <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th>${rwTh('name','Member')}${rwTh('bln','Bulan beli',1)}${rwTh('st','Struk',1)}${rwTh('qty','Qty',1)}${rwTh('gross','Gross',1)}${rwTh('margin','Margin',1)}${rwTh('last','Terakhir beli')}<th></th></tr></thead>
   <tbody>${pg.map((x,i)=>`<tr><td class="mut">${st.page*per+i+1}</td><td><button class="lnk nm" data-act="rw-open" data-k="${esc(x.code)}">${esc(x.name)}</button><div class="mut">${esc(x.code)} · outlet ${esc(x.out||'-')}${x.sub?' / '+esc(x.sub):''}</div></td><td class="num">${x.bln}</td><td class="num">${fmtN(x.st)}</td><td class="num">${fmtN(x.qty)}</td><td class="num"><b>${fmtRp(x.gross)}</b></td><td class="num">${fmtRp(x.margin)}</td><td class="nw">${rwYM(M[x.last])}</td><td>${rwMemId(x.code)?`<button class="btn sm ghost" data-act="mem" data-id="${esc(rwMemId(x.code))}">Profil</button>`:''}</td></tr>`).join('')||'<tr><td colspan="9" class="empty">Tidak ada pembeli di periode ini</td></tr>'}</tbody></table></div>${rwPager(rows.length,per)}`;return h}
/* ---- ekspor Excel (sesuai tab & periode) ---- */
async function rwExcel(){const st=S.rw,M=RW.mon.months,r=rwRange(),lbl=rwRangeLbl();
  if(st.tab==='mem'){const rows=[];for(let k=r.a;k<=r.b;k++){const c=RW.mon.r[M[k]];if(!c)continue;for(let i=0;i<c[0].length;i++){const x=RW.mon.m[c[0][i]];rows.push({Bulan:M[k],Kode:x[0],Nama:x[1],Outlet:x[2],'Sub outlet':x[3],Kunjungan:c[1][i],Struk:c[2][i],Produk:c[3][i],Qty:c[4][i],Gross:c[5][i],Netto:c[6][i],Margin:c[7][i]})}}
    if(rows.length>400000){toast('Terlalu banyak baris untuk Excel — persempit periode.');return}await xlsx([['Per member per bulan',rows]],'Riwayat member '+lbl);return}
  if(st.tab==='item'&&st.mode!=='range'){const mi=RW.code.get(U(st.mem));if(mi==null||!RW.cur||RW.cur.mi!==mi)return;const d=RW.cur.d,x=RW.mon.m[mi],R=rwCmpRange();const agg=new Map();
    for(let i=0;i<d.day.length;i++){const dy=d.day[i];const inA=dy>=R.a0&&dy<=R.a1,inB=dy>=R.b0&&dy<=R.b1;if(!inA&&!inB)continue;let a=agg.get(d.p[i]);if(!a){a={gA:0,gB:0,qA:0,qB:0};agg.set(d.p[i],a)}if(inA){a.gA+=d.g[i];a.qA+=d.q[i]}else{a.gB+=d.g[i];a.qB+=d.q[i]}}
    const rows=[...agg.entries()].map(([pi,a])=>{const p=RW.prod[pi];return{PLU:p[0],'Nama barang':p[4],Div:p[1],Dep:p[2],Kat:p[3],['Gross '+R.lb]:a.gB,['Gross '+R.la]:a.gA,Selisih:a.gA-a.gB,['Qty '+R.lb]:a.qB,['Qty '+R.la]:a.qA,Status:a.gB>0&&a.gA<=0?'Tidak dibeli lagi':a.gA>0&&a.gB<=0?'Baru dibeli':a.gA<a.gB?'Turun':a.gA>a.gB?'Naik':'Sama','Stok (pcs)':(k=>k?k[0]*(k[2]||1)+k[1]:'')(rwStok(p[0]))}}).sort((a,b)=>a.Selisih-b.Selisih);
    await xlsx([['Item turun-naik',rows]],'Item turun naik '+x[0]+' '+R.la+' vs '+R.lb);return}
  if(st.tab==='item'){const mi=RW.code.get(U(st.mem));if(mi==null||!RW.cur||RW.cur.mi!==mi)return;const d=RW.cur.d,x=RW.mon.m[mi],end=Math.min(r.d1,rwEndIdx());const rows=[];
    for(let i=0;i<d.day.length;i++){if(d.day[i]<r.d0||d.day[i]>end)continue;const p=RW.prod[d.p[i]];rows.push({Tanggal:iso(rwDay(d.day[i])),PLU:p[0],'Nama barang':p[4],Div:p[1],Dep:p[2],Kat:p[3],Struk:d.s[i],Qty:d.q[i],Gross:d.g[i],Netto:Math.round((d.f[i]?d.g[i]/1.11:d.g[i])*100)/100,Margin:d.m[i]})}
    await xlsx([['Per tanggal',rows]],'Riwayat item '+x[0]+' '+lbl);return}
  const pi=RW.pidx.get(String(st.plu).trim());if(pi==null||!RW.curP||RW.curP.pi!==pi)return;const d=RW.curP.d,p=RW.prod[pi],rows=[];
  for(let i=0;i<d.mo.length;i++){const k=d.mo[i];if(k<r.a||k>r.b)continue;const x=RW.mon.m[d.mi[i]];rows.push({Bulan:M[k],Kode:x[0],Nama:x[1],Outlet:x[2],Struk:d.s[i],Qty:d.q[i],Gross:d.g[i],Margin:d.m[i]})}
  await xlsx([['Member per bulan',rows]],'Pembeli '+p[0]+' '+lbl)}
/* ---- event ---- */
function rwGo(patch){Object.assign(S.rw,patch);if(!('page' in patch))S.rw.page=0;if(patch.tab)S.pnTab=patch.tab;if(S.view!=='penurunan')go('penurunan');else{rerender();if(patch.tab)scrollTo(0,0)}}
const rwSoft=debounce((k,v)=>{S.rw[k]=v;S.rw.page=0;const a=document.activeElement,pos=a&&a.selectionStart,act=a&&a.dataset&&a.dataset.act;rerender();if(act){const n=$(`[data-act="${act}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(_){}}}},300);
document.addEventListener('click',e=>{const el=e.target.closest('[data-act^="rw-"]');if(!el)return;const a=el.dataset.act,k=el.dataset.k;
  if(a==='rw-mode')rwGo({mode:k,sort:k==='cmp'?'delta':'gross',dir:k==='cmp'?1:-1});
  else if(a==='rw-cf')rwGo({cf:S.rw.cf===k?'':k});
  else if(a==='rw-cpre'){const n=RW.mon.months.length-1,M=RW.mon.months;const end=RW.mon.end;const nf=+end.slice(8,10)===new Date(+end.slice(0,4),+end.slice(5,7),0).getDate()?n:n-1;/* bulan penuh terakhir */
    if(k==='ikut')rwGo({ca0:null,ca1:null,cb0:null,cb1:null});else if(k==='mom')rwGo({ca0:n,ca1:n,cb0:n-1,cb1:n-1});else if(k==='yoy')rwGo({ca0:n,ca1:n,cb0:n-12,cb1:n-12});
    else if(k==='q')rwGo({ca0:nf-2,ca1:nf,cb0:nf-5,cb1:nf-3});else if(k==='ytd'){const y=+M[nf].slice(0,4);const j=M.indexOf(y+'-01'),jp=M.indexOf((y-1)+'-01');rwGo({ca0:j,ca1:nf,cb0:jp,cb1:jp+(nf-j)})}}
  else if(a==='rw-pre'){const n=RW.mon.months.length;rwGo({m1:n-1,m0:Math.max(0,n-(+k)),d0:'',d1:''})}
  else if(a==='rw-bar'){const i=+el.dataset.i;const st=S.rw;if(st.tab==='mem'){const r=rwRange();rwGo({m0:r.a+i,m1:r.a+i})}else rwGo({m0:i,m1:i,d0:'',d1:''})}
  else if(a==='rw-sort'){const st=S.rw;if(st.sort===k)st.dir=-(st.dir||1);else{st.sort=k;st.dir=['name','code','plu'].includes(k)?1:-1}rwGo({})}
  else if(a==='rw-page'){S.rw.page=+k;rerender();scrollTo(0,($('.tbl-wrap')?.getBoundingClientRect().top||0)+scrollY-120)}
  else if(a==='rw-open'){S.drawerId&&closeDrawer();rwGo({tab:'item',mem:k,mode:'cmp',cf:'',sort:'delta',dir:1,iq:''})}
  else if(a==='rw-prod')rwGo({tab:'prod',plu:k,sort:'gross',dir:-1,q:''});
  else if(a==='rw-retry'){RW.err='';rwLoad();rerender()}
  else if(a==='rw-xls')rwExcel().catch(er=>toast('Excel gagal: '+er.message));
  else if(a==='rw-from-drawer'){closeDrawer();rwGo({tab:'item',mem:k,mode:'cmp',cf:'',sort:'delta',dir:1,iq:''})}});
document.addEventListener('click',e=>{const el=e.target.closest('[data-act="pn-tab"]');if(!el)return;S.pnTab=el.dataset.k;const t=el.dataset.k;if(t!=='member'){S.rw.tab=t;S.rw.page=0;if(t==='item'&&!['delta','gA','gB','name','plu','pct','gross','qty','netto','margin','hari','last'].includes(S.rw.sort)){S.rw.sort='delta';S.rw.dir=1}if(t!=='item'){S.rw.sort='gross';S.rw.dir=-1}}if(S.view!=='penurunan')go('penurunan');else{rerender()}});
document.addEventListener('change',e=>{const el=e.target,a=el.dataset&&el.dataset.act;if(!a||!a.startsWith('rw-'))return;
  if(a==='rw-m0'||a==='rw-m1')rwGo({[a.slice(3)]:+el.value,d0:'',d1:''});else if(a==='rw-d0'||a==='rw-d1')rwGo({[a.slice(3)]:el.value});else if(a==='rw-out')rwGo({out:el.value});else if(a==='rw-daily')rwGo({daily:el.checked});else if(a==='rw-align')rwGo({align:el.checked});else if(a==='rw-c'){const I=rwCmpIdx();rwGo({ca0:I.a0,ca1:I.a1,cb0:I.b0,cb1:I.b1,[el.dataset.k]:+el.value})}
  else if(a==='rw-mem'||a==='rw-plu')rwGo({[a.slice(3)]:el.value.trim()})});
document.addEventListener('input',e=>{const el=e.target,a=el.dataset&&el.dataset.act;if(!a||!a.startsWith('rw-'))return;
  if(a==='rw-q'||a==='rw-iq')rwSoft(a.slice(3),el.value);
  else if(a==='rw-mem'||a==='rw-plu'){const v=el.value.trim(),key=a.slice(3);const ok=key==='mem'?RW.code.has(U(v)):RW.pidx.has(v);if(ok){rwSoft(key,v);return}
    const dl=$(key==='mem'?'#rwMemList':'#rwProdList');if(dl)dl.innerHTML=v.length>=2?(key==='mem'?rwMemSug(v):rwProdSug(v)):''}});
