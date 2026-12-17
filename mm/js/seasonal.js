'use strict';
/* ===== Project 5 · Survey Harga Seasonal =====
   Tim mengisi harga kompetitor per PLU per CTN (sejak 4 Des 2026; isian PCS lama tetap dihitung × frac) + foto label harga.
   Data IGR dari upload Stok01_IGR & Bahan_POP_MM (Update data, pemilik); rumus sama persis dengan file SURVEY_HARGA_SEASONAL:
   termurah, IGR MURAH/MAHAL, MENDUKUNG/TDK MENDUKUNG, selisih. PPN acost 11%.
   Isian per PLU × toko disimpan seperti follow-up (id "p6:<PLU>:<toko>"); tambah/hapus PLU: id "p6x:<PLU>".
   Putaran survei (p6cfg, diatur pemilik): isian putaran sebelumnya tidak tampil di dashboard, hanya ikut export (sheet SURVEI_LAMA + tanggal). */
const P6C=[['h','HYPERMART','Hypermart'],['l','LOTTE','Lotte'],['b','BUDIMAN','Budiman'],['p','PASAR BUAH','Pasar Buah'],['t','PLANET','Planet']];
/* toko tambahan dari tim: id "p6t:<kode>" {n:nama,t0,del} — ikut dihitung termurah & masuk export (kolom setelah foto) */
function p6Extra(){return Object.entries(S.fu).filter(([k,v])=>k.startsWith('p6t:')&&v&&v.n&&!v.del).map(([k,v])=>[k.slice(4),String(v.n).toUpperCase(),String(v.n),v.t0||v.at||'']).sort((a,b)=>String(a[3]).localeCompare(String(b[3])))}
function p6Stores(){return[...P6C,...p6Extra()]}
const p6Nm=c=>{const x=P6C.find(y=>y[0]===c);if(x)return x[2];const e=S.fu['p6t:'+c];return e&&e.n?String(e.n):c};
const P6PPN=0.11,P6MAX=20000,P6WEB='https://yerteyer.github.io/database/mm/#project';
const P6={base:null,loading:null,err:'',idx:null,idxKey:'',foto:{}};
const p6norm=v=>{const s=String(v??'').replace(/\D/g,'');return s?s.padStart(7,'0').slice(-7):''};
const p6key=plu=>{const n=parseInt(String(plu).replace(/\D/g,''),10);return isNaN(n)?'':String(Math.floor(n/10)*10).padStart(7,'0')};
const p6int=v=>{const s=String(v??'').replace(/[^\d]/g,'');return s?+s:null};
const p6n=v=>+v||0;
const p6rp=v=>v==null||isNaN(v)?'–':'Rp '+Math.round(v).toLocaleString('id-ID');
const p6dt=t=>{if(!t)return'';const d=new Date(t);return isNaN(d)?'':fmtD(d)};
function p6Load(){if(P6.base)return Promise.resolve(P6.base);if(!P6.loading)P6.loading=getEnc('p6base').then(b=>{P6.base=b;P6.idx=null;if(S.view==='project')rerenderSoft();return b}).catch(e=>{P6.err=(e&&e.message)||'gagal';P6.loading=null;if(S.view==='project')rerenderSoft();return null});return P6.loading}
function p6Src(){const b=P6.base||{};return{stok:S.raw.p6stok||b.stok||null,pop:S.raw.p6pop||b.pop||null}}
function p6Idx(){const {stok,pop}=p6Src();const key=[stok&&stok.rows.length,pop&&pop.rows.length,(S.meta.p6stok||{}).updatedAt,(S.meta.p6pop||{}).updatedAt,!!P6.base].join('|');if(P6.idx&&P6.idxKey===key)return P6.idx;
  const s=new Map(),p=new Map();(stok?stok.rows:[]).forEach(r=>{if(!s.has(r[0]))s.set(r[0],r)});(pop?pop.rows:[]).forEach(r=>{if(!p.has(r[0]))p.set(r[0],r)});P6.idx={s,p};P6.idxKey=key;return P6.idx}
/* putaran survei aktif */
function p6Rounds(){const c=S.raw.p6cfg;return(c&&Array.isArray(c.rounds)?c.rounds:[]).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)))}
function p6Cur(){const r=p6Rounds();return r.length?r[r.length-1]:{at:'',l:'Putaran 1'}}
function p6RoundOf(t){const r=p6Rounds();let o=null;for(const x of r)if(String(t)>=String(x.at))o=x;return o?o.l:(r.length?'Sebelum '+r[0].l:'Putaran 1')}
/* daftar PLU: file dasar / upload file survey → + tambahan tim, − yang dihapus tim */
function p6List(){const L0=(S.raw.p6list&&S.raw.p6list.list)||(P6.base&&P6.base.list)||[];const seen=new Set(),out=[];
  const x=Object.entries(S.fu).filter(([k])=>k.startsWith('p6x:')).map(([k,v])=>[k.slice(4),v]);const del=new Set(x.filter(([,v])=>v.del).map(([p])=>p));
  for(const p of L0){const k=p6norm(p);if(k&&!seen.has(k)&&!del.has(k)){seen.add(k);out.push(k)}}
  x.filter(([,v])=>v.add&&!v.del).sort((a,b)=>String(a[1].at||'').localeCompare(String(b[1].at||''))).forEach(([p])=>{if(!seen.has(p)){seen.add(p);out.push(p)}});return out.slice(0,P6MAX)}
/* data IGR satu PLU — sama dengan rumus kolom B–N sheet SURVEI */
function p6Igr(plu){const {s,p}=p6Idx();const k=p6key(plu);const a=s.get(k),g=p.get(k);const o={plu,k,a:!!a,g:!!g,nf:!a&&!g};
  o.desk=a?String(a[1]||'').trim():g?String(g[1]||'').trim():'PLU TIDAK DITEMUKAN';
  o.C=a?a[2]:null;o.D=a?a[6]:null;o.E=o.D!=null&&p6n(o.C)?o.D/o.C:null;o.F=a?a[3]:null;
  o.G=o.F==null?null:(String(a[7]||'').trim().toUpperCase()==='KENA PPN'?o.F*(1+P6PPN):o.F);
  o.H=g?p6n(g[2]):a?p6n(a[4]):null;o.I=o.H!=null&&o.G!=null&&o.H?(o.H-o.G)/o.H:null;
  o.J=g?p6n(g[3]):a?p6n(a[5]):null;
  o.K=o.H==null?null:(g&&p6n(g[5])>0?p6n(g[5]):(p6n(o.J)>0?o.J:o.H));o.L=o.K!=null&&o.G!=null&&o.K?(o.K-o.G)/o.K:null;
  o.M=g?p6n(g[7]):null;o.N=o.K==null?null:(g?(p6n(g[9])>0?p6n(g[9]):o.K-p6n(o.M)):o.K);
  o.promoEnd=g&&p6n(g[3])>0?g[4]:'';o.cbEnd=g&&p6n(g[7])>0?g[8]:'';o.qty=g?g[6]:null;return o}
const p6id=(plu,c)=>`p6:${plu}:${c}`;
const p6time=e=>[e.vat||'',e.fat||''].sort().pop();
/* isian toko pada putaran aktif (putaran lama tidak tampil) */
function p6Ent(plu,c){const e=S.fu[p6id(plu,c)];if(!e)return null;const st=p6Cur().at;return p6time(e)>=st?e:null}
function p6Row(plu,st=p6Stores()){const o=p6Igr(plu);const v={};let Y=null,yc=[];
  for(const [c] of st){const e=p6Ent(plu,c);const pcs=e&&e.pcs!=null?+e.pcs:null,ctnIn=e&&e.ctn!=null?+e.ctn:null;const ctn=ctnIn!=null?ctnIn:(pcs!=null&&p6n(o.C)?pcs*o.C:null);
    v[c]={pcs,ctnIn,ctn,foto:e&&e.foto||'',at:e&&e.vat||''};if(ctn!=null){if(Y==null||ctn<Y){Y=ctn;yc=[c]}else if(ctn===Y)yc.push(c)}}
  o.v=v;o.Y=Y;o.yc=yc;o.Z=Y==null||o.N==null?'':(o.N<=Y?'IGR MURAH':'MAHAL');o.AA=Y==null||o.N==null?null:o.N-Y;
  o.AB=Y==null||o.G==null?'':(Y>=o.G?'MENDUKUNG':'TDK MENDUKUNG');o.AC=Y==null||o.G==null?null:Y-o.G;return o}
function p6Count(){p6Load();return P6.base||S.raw.p6list?p6List().length:null}

/* ===== simpan isian ===== */
function p6Snap(o){return[o.C,o.D,o.F,o.G,o.H,o.J,o.K,o.M,o.N].map(x=>x==null?null:Math.round(x*100)/100)}
/* isian dari putaran sebelumnya dipindah ke riwayat (hanya untuk export) sebelum diganti */
function p6Roll(cur){const st=p6Cur().at;const h=Array.isArray(cur.hist)?cur.hist.slice(-11):[];const t=p6time(cur);
  if(!t||t>=st)return{h,old:false};if(cur.pcs!=null||cur.ctn!=null||cur.foto)h.push({pcs:cur.pcs??null,ctn:cur.ctn??null,at:t,vat:cur.vat||'',s:cur.s||null,f:cur.foto||''});return{h,old:true}}
async function p6Save(plu,c,patch){const id=p6id(plu,c),cur=S.fu[id]||{};const {h,old}=p6Roll(cur);const o=p6Igr(plu);
  const nx={hist:h.length?h:'',vat:new Date().toISOString(),s:p6Snap(o)};
  const keep=k=>old?'':(cur[k]??'');nx.pcs='pcs' in patch?(patch.pcs??''):keep('pcs');nx.ctn='ctn' in patch?(patch.ctn??''):keep('ctn');
  if(old){nx.foto='';nx.fat=''}if(nx.pcs===''&&nx.ctn===''){nx.vat='';nx.s=''}
  await saveFU(id,nx)}
async function p6SaveFoto(plu,c,fid){const id=p6id(plu,c),cur=S.fu[id]||{};const {h,old}=p6Roll(cur);
  const nx={hist:h.length?h:'',foto:fid,fat:new Date().toISOString()};if(old){nx.pcs='';nx.ctn='';nx.vat='';nx.s=''}await saveFU(id,nx)}

/* ===== tampilan ===== */
function p6Tag(t){return t?`<span class="tag ${t==='IGR MURAH'||t==='MENDUKUNG'?'good':'crit'}">${esc(t)}</span>`:''}
function p6Sum(o){if(o.Y==null)return`<span class="mut">Belum ada harga pasar${o.nf?'':p6n(o.C)?'':' · frac tidak diketahui: isi harga CTN lewat ⋯'}</span>`;
  const sg=v=>v==null?'':`<b class="${v>0?'neg':'pos'}">${v>0?'+':''}${p6rp(v).replace('Rp -','−Rp ')}</b>`;
  return`<span>Termurah <b>${p6rp(o.Y)}</b><span class="mut"> /ctn · ${esc(o.yc.map(p6Nm).join(', '))}</span></span>
   <span>${p6Tag(o.Z)} ${o.AA!=null?`<span class="mut">IGR − pasar</span> ${sg(o.AA)}`:''}</span>
   <span>${p6Tag(o.AB)} ${o.AC!=null?`<span class="mut">pasar − acost</span> <b class="${o.AC<0?'neg':'pos'}">${p6rp(o.AC).replace('Rp -','−Rp ')}</b>`:''}</span>`}
function p6Hint(o,c){const x=o.v[c];if(x.ctnIn==null&&x.pcs!=null)return p6n(o.C)?`dari PCS ${p6rp(x.pcs)} × ${o.C}`:'isian PCS lama · frac tidak diketahui';if(x.ctn!=null&&p6n(o.C))return`≈ ${p6rp(x.ctn/o.C)} /pcs`;return''}
function p6Inp(o,c,lbl){const x=o.v[c];const web=!!window.__STANDALONE;
  return`<div class="p6f"><div class="p6fl"><span>${esc(lbl)}</span><button class="p6cam ${x.foto?'on':''}" data-act="p6-foto" data-k="${o.plu}|${c}" title="${x.foto?'Lihat foto label harga':'Foto label harga'}"${web||x.foto?'':' data-off="1"'}>${x.foto?'📷✓':'📷'}</button></div>
   <input class="inp p6i" inputmode="numeric" autocomplete="off" placeholder="harga /ctn" data-plu="${o.plu}" data-c="${c}" value="${x.ctn!=null?Math.round(x.ctn).toLocaleString('id-ID'):''}">
   <small class="mut" id="p6c-${o.plu}-${c}">${p6Hint(o,c)}</small></div>`}
function p6Card(o,toko,st){const all=st||p6Stores();const cs=toko?all.filter(x=>x[0]===toko):all;
  return`<div class="p6-card${o.nf?' nf':''}" id="p6-${o.plu}"><div class="p6-h"><div style="min-width:0"><b class="${o.nf?'neg':''}">${esc(o.desk)}</b>
    <div class="mut small">PLU ${esc(o.plu)}${o.C!=null?` · frac ${fmtN(o.C)}`:''}${o.E!=null?` · stok ${(Math.round(o.E*10)/10).toLocaleString('id-ID')} ctn`:''}</div></div>
    <button class="ib" data-act="p6-det" data-k="${o.plu}" aria-label="Detail">⋯</button></div>
   ${o.N!=null?`<div class="p6-igr small">Nett IGR <b>${p6rp(o.N)}</b>/ctn${p6n(o.C)?` <span class="mut">(${p6rp(o.N/o.C)}/pcs)</span>`:''} · Acost incl <b>${p6rp(o.G)}</b>${o.M?` · CB ${p6rp(o.M)}${o.cbEnd?' s/d '+esc(o.cbEnd):''}`:''}${o.promoEnd?` · promo s/d ${esc(o.promoEnd)}`:''}</div>`:''}
   <div class="p6-in${cs.length===1?' one':''}">${cs.map(([c,,l])=>p6Inp(o,c,l)).join('')}</div>
   <div class="p6-r" id="p6r-${o.plu}">${p6Sum(o)}</div></div>`}
function p6View(){const f=F('p6');if(f.toko==null){try{f.toko=localStorage.getItem('p6_toko')||''}catch(e){f.toko=''}}
  if(!P6.base&&!(S.raw.p6list&&S.raw.p6stok&&S.raw.p6pop)){p6Load();return`<div class="card mt">${P6.err?`<b>Data Project 5 belum terbuka</b><p class="mut">${esc(P6.err)}</p><button class="btn" data-act="p6-retry">Coba lagi</button>`:'<div class="loading"><div class="spin"></div><b>Memuat data harga IGR…</b></div>'}</div>`}
  const st=p6Stores();if(f.toko&&!st.some(x=>x[0]===f.toko))f.toko='';const list=p6List();const rows=list.map(p=>p6Row(p,st));const cur=p6Cur();
  const k={all:rows.length,isi:rows.filter(o=>o.Y!=null).length,murah:rows.filter(o=>o.Z==='IGR MURAH').length,mahal:rows.filter(o=>o.Z==='MAHAL').length,tdk:rows.filter(o=>o.AB==='TDK MENDUKUNG').length,nf:rows.filter(o=>o.nf).length};
  const kos=o=>f.toko?o.v[f.toko].pcs==null&&o.v[f.toko].ctnIn==null:o.Y==null;k.kos=rows.filter(kos).length;
  let vis=rows;if(f.st==='kos')vis=vis.filter(kos);else if(f.st==='murah')vis=vis.filter(o=>o.Z==='IGR MURAH');else if(f.st==='mahal')vis=vis.filter(o=>o.Z==='MAHAL');else if(f.st==='tdk')vis=vis.filter(o=>o.AB==='TDK MENDUKUNG');else if(f.st==='nf')vis=vis.filter(o=>o.nf);
  if(f.q){const q=f.q.toLowerCase();vis=vis.filter(o=>(o.plu+' '+o.desk).toLowerCase().includes(q))}
  const lim=f.lim||60;const meta=n=>S.meta[n]&&S.meta[n].updatedAt?p6dt(S.meta[n].updatedAt):'';
  const src=`Data IGR: ${S.raw.p6stok?`Stok01_IGR ${esc(meta('p6stok'))}`:(P6.base&&P6.base.stok&&P6.base.stok.f)?esc(P6.base.stok.f):'Stok dari file survey'} · ${S.raw.p6pop?`Bahan_POP_MM ${esc(meta('p6pop'))}`:(P6.base&&P6.base.pop&&/GARU/.test(P6.base.pop.f||''))?esc(P6.base.pop.f):'POP dari file survey'} · ${esc(cur.l)}${cur.at?' sejak '+esc(p6dt(cur.at)):''}`;
  const kb=(key,l,n)=>`<button class="kpi-b ${(f.st||'')===key?'on':''}" data-act="p6-st" data-k="${key}"><span class="lbl">${l}</span><b>${fmtN(n)}</b></button>`;
  let h=`<div class="card mt"><div class="card-h"><div><h3>Survey harga seasonal</h3><p class="sub" style="margin:0">${src}</p></div>
    <div class="page-act">${isOwner()?'<button class="btn sm" data-act="goto" data-v="update">⇪ Upload Stok01_IGR / Bahan_POP_MM</button><button class="btn sm" data-act="p6-round">↻ Mulai putaran baru</button>':''}<button class="btn sm" data-act="p6-add">＋ Tambah PLU</button><button class="btn sm" data-act="p6-fzip">📷 Export foto</button><button class="btn sm pri" data-act="p6-xls">${IC.xls} Export Excel</button></div></div>
    ${window.__STANDALONE?'':`<div class="alert small" style="margin:6px 0 0">Tim mengisi harga & mengunggah foto label di <a href="${P6WEB}" target="_blank" rel="noopener">salinan web</a>. Isian dan foto tim digabung ke halaman ini otomatis tiap jam, jadi yang terbaru (±1 jam terakhir) bisa belum tampil di sini.</div>`}
    <div class="grid g5 mt-s">${kb('','Item',k.all)}${kb('kos',f.toko?'Belum diisi · '+esc(p6Nm(f.toko)):'Belum ada harga pasar',k.kos)}${kb('murah','IGR murah',k.murah)}${kb('mahal','IGR mahal',k.mahal)}${kb('tdk','Tdk mendukung acost',k.tdk)}${k.nf?kb('nf','PLU tidak ditemukan',k.nf):''}</div></div>`;
  h+=`<div class="fbar"><input class="search" placeholder="Cari PLU / nama barang…" data-act="fq" data-v="p6" value="${esc(f.q||'')}">
    <div class="seg-t" title="Toko yang Anda survey"><button class="${!f.toko?'on':''}" data-act="p6-toko" data-k="">Semua toko</button>${st.map(([c,,l])=>`<button class="${f.toko===c?'on':''}" data-act="p6-toko" data-k="${esc(c)}">${esc(l)}</button>`).join('')}<button data-act="p6-tokoadd" title="Tambah / kelola toko lain">＋ Toko</button></div></div>
   <div class="small muted" style="margin:-4px 0 8px">${fmtN(vis.length)} item · ketik harga per CTN (karton), tersimpan otomatis saat pindah kolom</div>`;
  h+=`<div class="p6-grid">${vis.slice(0,lim).map(o=>p6Card(o,f.toko,st)).join('')||'<div class="card empty">Tidak ada item</div>'}</div>`;
  if(vis.length>lim)h+=`<div style="text-align:center;margin:14px 0"><button class="btn" data-act="p6-more">Tampilkan ${fmtN(Math.min(60,vis.length-lim))} item lagi</button></div>`;
  return h}
function p6Refresh(plu){const o=p6Row(plu);const r=$('#p6r-'+plu);if(r)r.innerHTML=p6Sum(o);p6Stores().forEach(([c])=>{const el=$(`#p6c-${plu}-${c}`);if(el)el.textContent=p6Hint(o,c).replace(/<[^>]+>/g,'')});}

/* ===== detail per PLU: PCS, CTN langsung, foto, hapus ===== */
function p6Detail(plu){const st=p6Stores();const o=p6Row(plu,st);const web=!!window.__STANDALONE;
  const body=`<div class="small muted" style="margin-bottom:8px">PLU ${esc(plu)} · frac ${o.C!=null?fmtN(o.C):'–'} · Nett IGR ${p6rp(o.N)}/ctn · Acost incl ${p6rp(o.G)} · Harga ${p6rp(o.K)}${o.M?' · CB '+p6rp(o.M):''}</div>
   <div class="tbl-wrap flat"><table class="tbl"><thead><tr><th>Toko</th><th class="num">Harga /CTN</th><th class="num">Harga /PCS <span class="mut">(lama)</span></th><th>Foto label</th></tr></thead><tbody>
   ${st.map(([c,,l])=>{const x=o.v[c];return`<tr><td><b>${esc(l)}</b>${x.at?`<div class="mut">${esc(p6dt(x.at))}</div>`:''}</td>
     <td class="num"><input class="inp" style="width:120px;text-align:right" inputmode="numeric" data-d="ctn" data-c="${c}" placeholder="${x.ctnIn==null&&x.ctn!=null?Math.round(x.ctn).toLocaleString('id-ID'):'otomatis'}" value="${x.ctnIn!=null?Math.round(x.ctnIn).toLocaleString('id-ID'):''}"></td>
     <td class="num"><input class="inp" style="width:110px;text-align:right" inputmode="numeric" data-d="pcs" data-c="${c}" value="${x.pcs!=null?Math.round(x.pcs).toLocaleString('id-ID'):''}"></td>
     <td>${x.foto?`<button class="btn sm" data-act="p6-foto" data-k="${plu}|${c}">Lihat</button>`:web?`<button class="btn sm" data-act="p6-foto" data-k="${plu}|${c}">📷 Kamera / galeri</button>`:'<span class="mut">di salinan web</span>'}</td></tr>`}).join('')}
   </tbody></table></div><p class="small muted">Isi harga per CTN (karton). PCS hanya untuk isian lama; bila CTN kosong, CTN = PCS × frac.</p>`;
  modal(o.desk,body,{wide:true,okLbl:'Simpan',extra:`<button class="btn ghost" data-act="p6-del" data-k="${plu}">Hapus PLU dari survey</button>`,ok:async bg=>{
    for(const [c] of st){const pcs=p6int($(`[data-d=pcs][data-c=${c}]`,bg).value),ctn=p6int($(`[data-d=ctn][data-c=${c}]`,bg).value);const x=o.v[c];
      if(pcs!==x.pcs||ctn!==x.ctnIn)await p6Save(plu,c,{pcs,ctn})}
    toast('Tersimpan');rerender()}})}
function p6AddModal(){const bg=modal('Tambah PLU ke survey',`<p class="small">Ketik satu atau beberapa PLU (pisahkan dengan spasi / baris baru). PLU berakhiran 1/2/3 tetap dibaca sebagai CTN.</p><textarea class="inp" id="p6pl" style="width:100%;min-height:90px" inputmode="numeric"></textarea><div id="p6pv" class="small mt-s"></div>`,{okLbl:'Tambahkan',ok:async b=>{
    const ps=[...new Set(($('#p6pl',b).value.match(/\d{3,8}/g)||[]).map(p6norm))];if(!ps.length){toast('Belum ada PLU');return false}const have=new Set(p6List());let n=0;
    for(const p of ps){if(have.has(p))continue;await saveFU('p6x:'+p,{add:1,del:''});n++}toast(n?`✓ ${n} PLU ditambahkan`:'PLU sudah ada di daftar');rerender()}});
  $('#p6pl',bg).oninput=e=>{const ps=[...new Set((e.target.value.match(/\d{3,8}/g)||[]).map(p6norm))].slice(0,20);$('#p6pv',bg).innerHTML=ps.map(p=>{const o=p6Igr(p);return`<div>${esc(p)} · ${o.nf?'<b class="neg">PLU TIDAK DITEMUKAN</b>':esc(o.desk)}</div>`}).join('')}}
function p6RoundModal(){if(!isOwner())return;const cur=p6Cur();modal('Mulai putaran survei baru',`<p class="small">Isian harga putaran <b>${esc(cur.l)}</b> tetap tersimpan dan ikut export di sheet <b>SURVEI_LAMA</b> beserta tanggalnya. Di dashboard, kolom harga kembali kosong untuk diisi tim.</p>
   <label class="sel" style="width:100%"><span>Nama putaran</span><input class="inp" id="p6rl" placeholder="mis. Natal & Tahun Baru 2027" style="width:100%"></label>`,{okLbl:'Mulai putaran baru',ok:async b=>{const l=$('#p6rl',b).value.trim()||('Putaran '+(p6Rounds().length+1));
    const rounds=[...p6Rounds(),{at:new Date().toISOString(),l}];if(!p6Rounds().length)rounds.unshift({at:'',l:'Putaran 1'});
    try{await saveDataset('p6cfg',{rounds},'Putaran survey seasonal: '+l);autoPublish();toast('✓ Putaran baru dimulai: '+l+'. Salinan web ikut berganti dalam ±1 jam.',5000)}catch(e){toast('Gagal: '+(e.message||e.code))}}})}

/* toko tambahan: siapa pun boleh menambah; hapus = disembunyikan (isian tetap tersimpan, kembali bila nama yang sama ditambah lagi) */
function p6TokoModal(){const ex=p6Extra();modal('Toko yang disurvey',`<p class="small">Toko bawaan: ${P6C.map(x=>esc(x[2])).join(', ')}. Toko yang ditambahkan di sini langsung muncul untuk seluruh tim, ikut dihitung harga termurah, dan masuk export Excel (kolom setelah foto label).</p>
   <label class="sel" style="width:100%"><span>Nama toko baru</span><input class="inp" id="p6tn" maxlength="30" autocomplete="off" placeholder="mis. Transmart, Suzuya" style="width:100%"></label>
   ${ex.length?`<div class="small mt-s"><b>Toko tambahan</b>${ex.map(([c,,l])=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(l)}</span><button class="btn sm ghost" data-act="p6-tokodel" data-k="${esc(c)}">Hapus</button></div>`).join('')}</div>`:''}`,{okLbl:'Tambah toko',ok:async b=>{
    const n=$('#p6tn',b).value.replace(/\s+/g,' ').trim();if(!n){toast('Isi nama toko');return false}const N=n.toUpperCase();
    if(p6Stores().some(x=>x[1]===N)){toast('Toko '+n+' sudah ada');return false}
    const old=Object.entries(S.fu).find(([k,v])=>k.startsWith('p6t:')&&v&&v.del&&String(v.n||'').toUpperCase()===N);
    if(old)await saveFU(old[0],{del:''});else await saveFU('p6t:x'+Date.now().toString(36),{n,t0:new Date().toISOString(),del:''});
    toast('✓ Toko '+n+' ditambahkan');rerender()}})}

/* ===== foto label harga (salinan web → Google Drive pemilik lewat Apps Script) ===== */
function p6Shrink(file,max=1280){return new Promise((res,rej)=>{const img=new Image();const u=URL.createObjectURL(file);img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',0.72).split(',')[1])};img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('gambar tidak terbaca'))};img.src=u})}
async function p6FotoUp(plu,c,file){if(!window.__STANDALONE||!FU_REMOTE.url){toast('Foto label diunggah dari salinan web.',4000);return}
  const nm=p6Nm(c);toast('Mengunggah foto…',2500);
  try{const b64=await p6Shrink(file);const r=await fetch(FU_REMOTE.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:FU_REMOTE.token,action:'foto',name:`${plu} ${nm} ${iso(new Date())}.jpg`,b64})});const j=await r.json();
    if(!j.ok||!j.fid){if(j.error==='id')throw new Error('fitur foto belum aktif — pemilik perlu memperbarui Apps Script');throw new Error(j.error||'gagal')}
    P6.foto[j.fid]='data:image/jpeg;base64,'+b64;await p6SaveFoto(plu,c,j.fid);toast('✓ Foto label tersimpan');const el=$(`[data-act=p6-foto][data-k="${plu}|${c}"]`);if(el){el.classList.add('on');el.textContent='📷✓';el.removeAttribute('data-off')}}
  catch(e){toast('Foto gagal: '+(e.message||e),5000)}}
async function p6FotoGet(fid){if(P6.foto[fid])return P6.foto[fid];
  if(FU_REMOTE.url){const r=await fetch(FU_REMOTE.url+'?token='+FU_REMOTE.token+'&action=foto&fid='+encodeURIComponent(fid),{cache:'no-store'});const j=await r.json();if(!j.ok)throw new Error(j.error||'gagal');P6.foto[fid]='data:'+(j.mime||'image/jpeg')+';base64,'+j.b64;return P6.foto[fid]}
  /* dashboard claude.ai: salinan foto dari Drive disalin tiap jam ke penyimpanan file artifact; database tim (koleksi p6foto) menyimpan tautannya */
  if(S.db){const d=await S.db.doc('p6foto/'+fid).get();if(d&&d.exists){const x=d.data()||{};
    if(typeof x.url==='string'&&x.url.startsWith('/_blob/')){const r=await fetch(x.url);if(!r.ok)throw new Error('foto '+r.status);const bl=await r.blob();
      P6.foto[fid]=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=()=>rej(new Error('foto tidak terbaca'));fr.readAsDataURL(bl)});return P6.foto[fid]}
    if(x.b64){P6.foto[fid]='data:'+(x.mime||'image/jpeg')+';base64,'+x.b64;return P6.foto[fid]}}}
  return null}
function p6Pick(plu,c){const i=document.createElement('input');i.type='file';i.accept='image/*';/* tanpa capture: HP menawarkan kamera atau galeri (permintaan 4 Des) */i.onchange=()=>{if(i.files[0])p6FotoUp(plu,c,i.files[0])};i.click()}
async function p6Foto(plu,c){const x=p6Row(plu).v[c];const nm=p6Nm(c);
  if(!x.foto){if(!window.__STANDALONE){toast('Foto label diunggah dari salinan web.',4000);return}p6Pick(plu,c);return}
  const bg=modal(`Foto label · ${esc(nm)}`,`<div id="p6img" style="text-align:center"><div class="spin"></div></div>`,{extra:window.__STANDALONE?`<button class="btn" data-act="p6-reft" data-k="${plu}|${c}">📷 Ganti foto</button>`:''});
  try{const src=await p6FotoGet(x.foto);$('#p6img',bg).innerHTML=src?`<img src="${src}" alt="Foto label harga" style="max-width:100%;max-height:70vh;border-radius:10px">`:'<p class="mut">Foto baru diunggah tim dan sedang disalin ke halaman ini (paling lama ±1 jam). Sementara itu foto bisa dilihat di salinan web.</p>'}
  catch(e){$('#p6img',bg).innerHTML=`<p class="mut">Foto belum bisa dibuka: ${esc(e.message||e)}</p>`}}

/* ===== export semua foto label (ZIP): folder per toko, nama file PLU_nama produk_tanggal unggah.jpg + DAFTAR_FOTO.xlsx ===== */
const p6fn=s=>String(s??'').replace(/[\\/:*?"<>|\u0000-\u001F]+/g,'-').replace(/\s+/g,' ').trim().slice(0,90);
async function p6FotoZip(){const btn=$('[data-act=p6-fzip]');if(btn&&btn.disabled)return;
  const L=Object.entries(S.fu).filter(([k,v])=>k.startsWith('p6:')&&v&&v.foto).map(([k,v])=>{const [,plu,c]=k.split(':');return{plu,c,fid:v.foto,fat:v.fat||v.at||'',ctn:v.ctn!=null&&v.ctn!==''?+v.ctn:null}})
    .sort((a,b)=>(a.plu+a.c).localeCompare(b.plu+b.c));
  if(!L.length){toast('Belum ada foto label yang diunggah tim.',4000);return}
  if(btn)btn.disabled=true;
  try{const JSZip=await p6LoadZip();await p6Load();const zip=new JSZip();const used=new Set();let ok=0,gagal=[];
    const rows=[];
    let i=0;const one=async x=>{const d=x.fat?new Date(x.fat):null;const tgl=d&&!isNaN(d)?iso(d):'tanpa-tanggal';const jam=d&&!isNaN(d)?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):'';
      const desk=p6Igr(x.plu).desk;const toko=p6Nm(x.c);let base=`${p6fn(toko)}/${p6fn(x.plu+'_'+desk+'_'+tgl)}`,nm=base+'.jpg',n=2;while(used.has(nm))nm=`${base} (${n++}).jpg`;used.add(nm);
      let ket='';try{const src=await p6FotoGet(x.fid);if(!src)throw new Error('belum tersalin');const m=src.match(/^data:([^;]+);base64,(.*)$/);zip.file(nm,m[2],{base64:true});ok++}catch(e){ket='foto belum bisa diambil: '+(e.message||e);gagal.push(nm)}
      rows.push({'Nama file':nm,'PLU':x.plu,'Nama produk':desk,'Toko':toko,'Tanggal unggah':tgl,'Jam unggah':jam,'Harga CTN':x.ctn??'','Keterangan':ket});i++;if(i%5===0)toast(`Mengambil foto ${i}/${L.length}…`,1500)};
    const Q=L.slice();await Promise.all(Array.from({length:4},async()=>{while(Q.length)await one(Q.shift())}));
    if(!ok){toast(window.__STANDALONE?'Foto gagal diambil — cek internet lalu coba lagi.':'Foto belum tersalin ke halaman ini. Coba lagi nanti atau export dari salinan web.',5000);return}
    rows.sort((a,b)=>a['Nama file'].localeCompare(b['Nama file']));
    try{await needLib('xlsx')}catch(e){}
    if(window.XLSX){const ws=XLSX.utils.json_to_sheet(rows);ws['!cols']=[{wch:70},{wch:9},{wch:44},{wch:14},{wch:13},{wch:10},{wch:12},{wch:36}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'DAFTAR_FOTO');zip.file('DAFTAR_FOTO.xlsx',XLSX.write(wb,{type:'array',bookType:'xlsx'}))}
    else{const ks=Object.keys(rows[0]);const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';zip.file('DAFTAR_FOTO.csv','\ufeff'+[ks.map(q).join(';'),...rows.map(r=>ks.map(k=>q(r[k])).join(';'))].join('\r\n'))}toast('Menyusun ZIP…',2000);
    const data=await zip.generateAsync({type:'uint8array',compression:'STORE'});
    await saveFile(`FOTO_LABEL_SURVEY_SEASONAL_${iso(new Date()).replace(/-/g,'')}.zip`,data);
    toast(`✓ ${ok} foto diexport${gagal.length?` · ${gagal.length} belum bisa diambil (lihat DAFTAR_FOTO)`:''}`,5000)}
  catch(e){toast('Export foto gagal: '+(e.message||e),5000)}finally{if(btn)btn.disabled=false}}

/* ===== export: cetakan file SURVEY_HARGA_SEASONAL (rumus, warna, merge tetap) ===== */
function p6LoadZip(){if(window.JSZip)return Promise.resolve(window.JSZip);return new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=()=>res(window.JSZip);s.onerror=()=>rej(new Error('pustaka zip tidak termuat'));document.head.appendChild(s)})}
const p6x=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const p6cN=(r,s,v)=>{const a=s!=null?` s="${s}"`:'';return v==null||v===''||isNaN(v)?`<c r="${r}"${a}/>`:`<c r="${r}"${a}><v>${+v}</v></c>`};
const p6cS=(r,s,v)=>v==null||v===''?`<c r="${r}"${s!=null?` s="${s}"`:''}/>`:`<c r="${r}"${s!=null?` s="${s}"`:''} t="inlineStr"><is><t xml:space="preserve">${p6x(v)}</t></is></c>`;
const p6cF=(r,s,f)=>`<c r="${r}" s="${s}"><f>${p6x(f)}</f></c>`;
const p6col=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const P6IN={O:'h',Q:'l',S:'b',U:'p',W:'t'},P6OUT={P:'h',R:'l',T:'b',V:'p',X:'t'};
const p6link=fid=>fid&&/^[\w-]{10,}$/.test(fid)?`HYPERLINK("https://drive.google.com/file/d/${fid}/view","lihat foto")`:null;
/* kolom toko tambahan di export: nama toko (gabung 4 kolom) · PCS · CTN · TANGGAL · FOTO */
function p6HdrAdd(xml,EX,b0){if(!EX.length)return xml;let r1='',r2='';EX.forEach(([,,l],j)=>['PCS','CTN','TANGGAL SURVEI','FOTO LABEL'].forEach((t,i)=>{const c=p6col(b0+j*4+i);r1+=i?`<c r="${c}1" s="4"/>`:p6cS(c+'1',3,l.toUpperCase());r2+=p6cS(c+'2',7,t)}));
  let k=0;return xml.replace(/<\/row>/g,m=>{k++;return k===1?r1+m:k===2?r2+m:m})}
function p6Merge(post,EX,b0){if(!EX.length)return post;const m=EX.map((_,j)=>`<mergeCell ref="${p6col(b0+j*4)}1:${p6col(b0+j*4+3)}1"/>`).join('');
  return post.replace(/<mergeCells count="(\d+)">/,(x,n)=>`<mergeCells count="${+n+EX.length}">`).replace('</mergeCells>',m+'</mergeCells>')}
function p6Wide(pre,EX,b0){return EX.length?pre.replace('</cols>',`<col min="${b0+1}" max="${b0+EX.length*4}" width="13" customWidth="1"/></cols>`):pre}
async function p6Export(){const btn=$('[data-act=p6-xls]');if(btn){btn.disabled=true}toast('Menyiapkan Excel…',2500);
  try{const [JSZip,tpl]=await Promise.all([p6LoadZip(),getEnc('p6tpl'),p6Load()]);const list=p6List();const cur=p6Cur();const ST=p6Stores(),EX=ST.slice(P6C.length);const rows=list.map(p=>p6Row(p,ST));
    const zip=new JSZip();for(const [p,t] of Object.entries(tpl.static))zip.file(p,t);
    /* SURVEI */
    const T=tpl.s1,B1=44,nE=EX.length*4,TC=T.cells.map(([col,s,f])=>[col,s,col==='Y'&&EX.length?f.replace(/X\{r\}\)/g,'X{r},'+EX.map((_,j)=>p6col(B1+1+j*4)+'{r}').join(',')+')'):f]);
    const exRow=(r,o)=>{let x='';EX.forEach(([c],j)=>{const C=n=>p6col(B1+j*4+n)+r,v=o?o.v[c]:{};const ctnF=`IF(OR(${C(0)}="",N($C${r})=0),"",${C(0)}*$C${r})`;
      x+=p6cN(C(0),13,o?v.pcs:null)+(o&&v.ctnIn!=null?p6cN(C(1),17,v.ctnIn):p6cF(C(1),17,ctnF))+p6cS(C(2),10,o&&v.at?p6dt(v.at):'');const l=o&&p6link(v.foto);x+=l?p6cF(C(3),10,l):p6cS(C(3),10,o&&v.foto?'ada (salinan web)':'')});return x};
    const spn=t=>EX.length?t.replace(/spans="1:\d+"/g,`spans="1:${B1+nE}"`):t;
    let b='';rows.forEach((o,i)=>{const r=i+3;let x=`<row r="${r}" ${spn(T.row)}>`;
      for(const [col,s,f] of TC){const ref=col+r;
        if(col==='A')x+=p6cS(ref,s,o.plu);
        else if(P6IN[col]){const v=o.v[P6IN[col]];x+=p6cN(ref,s,v.pcs)}
        else if(P6OUT[col]&&o.v[P6OUT[col]].ctnIn!=null)x+=p6cN(ref,s,o.v[P6OUT[col]].ctnIn);
        else if(f)x+=p6cF(ref,s,f.replace(/\{r\}/g,r));else x+=`<c r="${ref}" s="${s}"/>`}
      P6C.forEach(([c],j)=>{x+=p6cS(p6col(34+j)+r,10,o.v[c].at?p6dt(o.v[c].at):'')});
      P6C.forEach(([c],j)=>{const l=p6link(o.v[c].foto);x+=l?p6cF(p6col(39+j)+r,10,l):p6cS(p6col(39+j)+r,10,o.v[c].foto?'ada (salinan web)':'')});
      b+=x+exRow(r,o)+'</row>'});
    for(let r=rows.length+3;r<=T.max;r++){let x=`<row r="${r}" ${spn(T.row)}>`;for(const [col,s,f] of TC)x+=f&&!P6IN[col]?p6cF(col+r,s,f.replace(/\{r\}/g,r)):`<c r="${col+r}" s="${s}"/>`;b+=x+exRow(r,null)+'</row>'}
    zip.file('xl/worksheets/sheet1.xml',p6Wide(T.pre,EX,B1).replace('{DIM}','A1:'+p6col(B1+nE-1)+T.max)+spn(p6HdrAdd(T.hdr,EX,B1))+b+p6Merge(T.post,EX,B1));
    /* DATA_STOK & DATA_POP: hanya baris PLU yang disurvey (rumus mencari per PLU) */
    const {s:SI,p:PI}=p6Idx();const keys=[...new Set(list.map(p6key))];let n=0;b='';
    keys.forEach(k=>{const a=SI.get(k);if(!a)return;n++;const r=n+1;b+=`<row r="${r}">${p6cN('A'+r,null,n)}${p6cS('B'+r,null,a[0])}${p6cS('I'+r,null,a[1])}${p6cN('K'+r,null,a[2])}${p6cN('N'+r,null,a[3])}${p6cN('P'+r,null,a[4])}${p6cN('Q'+r,null,a[5])}${p6cN('V'+r,null,a[6])}${p6cS('AU'+r,null,a[7])}</row>`});
    zip.file('xl/worksheets/sheet3.xml',tpl.s3.pre.replace('{DIM}','A1:BF'+(n+1))+tpl.s3.hdr+b+tpl.s3.post);
    n=0;b='';const N0=(ref,v)=>p6cN(ref,null,v);
    keys.forEach(k=>{const g=PI.get(k);if(!g)return;n++;const r=n+1;b+=`<row r="${r}">${N0('A'+r,n)}${p6cS('B'+r,null,g[0])}${p6cS('C'+r,null,g[1])}${N0('D'+r,g[2])}${N0('E'+r,g[3])}${p6cS('F'+r,null,g[4])}${N0('G'+r,g[5])}${N0('H'+r,g[6])}${N0('I'+r,g[7])}${p6cS('J'+r,null,g[8])}${N0('K'+r,g[9])}${p6cS('L'+r,null,g[10])}</row>`});
    zip.file('xl/worksheets/sheet4.xml',tpl.s4.pre.replace('{DIM}','A1:L'+(n+1))+tpl.s4.hdr+b+tpl.s4.post);
    /* SURVEI_LAMA: arsip file + isian putaran sebelumnya per PLU, dengan tanggal survei & foto */
    const st=cur.at,old={};
    for(const plu of list)for(const [c] of ST){const e=S.fu[p6id(plu,c)];if(!e)continue;const ent=[...(Array.isArray(e.hist)?e.hist.map(h=>({pcs:h.pcs,ctn:h.ctn,t:h.at,vat:h.vat||h.at,s:h.s,f:h.f})):[])];
      if(p6time(e)&&p6time(e)<st)ent.push({pcs:e.pcs,ctn:e.ctn,t:p6time(e),vat:e.vat,s:e.s,f:e.foto});
      for(const x of ent){const l=p6RoundOf(x.t);const key=l+'|'+plu;const g=old[key]=old[key]||{l,t:x.t,plu,v:{}};if(!g.v[c]||String(x.t)>String(g.v[c].t))g.v[c]=x;if(String(x.t)>String(g.t))g.t=x.t}}
    const L=Object.values(old).sort((a,b)=>{const ra=p6Rounds().findIndex(r=>r.l===a.l),rb=p6Rounds().findIndex(r=>r.l===b.l);return ra-rb||list.indexOf(a.plu)-list.indexOf(b.plu)});
    const T5=tpl.s5,sy=T5.sty,B5=40;let r=T5.next;b='';
    for(const g of L){const any=Object.values(g.v).find(x=>x.s)||{};const s=any.s||[];const [C,D,F,G,H,J,K,M,Nn]=[0,1,2,3,4,5,6,7,8].map(i=>s[i]??null);const o=p6Igr(g.plu);
      const cv={};let Y=null;ST.forEach(([c])=>{const x=g.v[c];const ctn=x?(x.ctn!=null&&x.ctn!==''?+x.ctn:(x.pcs!=null&&x.pcs!==''&&p6n(C)?x.pcs*C:null)):null;cv[c]=ctn;if(ctn!=null&&(Y==null||ctn<Y))Y=ctn});
      let x=`<row r="${r}" ht="15.75" customHeight="1" spans="1:${B5+nE}">`+p6cS('A'+r,sy.A,g.plu)+p6cS('B'+r,sy.B,o.desk)+p6cN('C'+r,sy.C,C)+p6cN('D'+r,sy.D,D)+p6cN('E'+r,sy.E,D!=null&&p6n(C)?D/C:null)+p6cN('F'+r,sy.F,F)+p6cN('G'+r,sy.G,G)+p6cN('H'+r,sy.H,H)+p6cN('I'+r,sy.I,H&&G!=null?(H-G)/H:null)+p6cN('J'+r,sy.J,J)+p6cN('K'+r,sy.K,K)+p6cN('L'+r,sy.L,K&&G!=null?(K-G)/K:null)+p6cN('M'+r,sy.M,M)+p6cN('N'+r,sy.N,Nn);
      P6C.forEach(([c],j)=>{const xx=g.v[c];x+=p6cN(p6col(14+j*2)+r,sy[p6col(14+j*2)],xx&&xx.pcs!==''?xx.pcs:null)+p6cN(p6col(15+j*2)+r,sy[p6col(15+j*2)],cv[c])});
      x+=p6cN('Y'+r,sy.Y,Y)+p6cS('Z'+r,sy.Z,Y==null||Nn==null?'':Nn<=Y?'IGR MURAH':'MAHAL')+p6cN('AA'+r,sy.AA,Y==null||Nn==null?null:Nn-Y)+p6cS('AB'+r,sy.AB,Y==null||G==null?'':Y>=G?'MENDUKUNG':'TDK MENDUKUNG')+p6cN('AC'+r,sy.AC,Y==null||G==null?null:Y-G);
      x+=p6cS('AD'+r,10,g.l);P6C.forEach(([c],j)=>{const xx=g.v[c];x+=p6cS(p6col(30+j)+r,10,xx&&xx.vat?p6dt(xx.vat):'')});
      P6C.forEach(([c],j)=>{const xx=g.v[c];const l=xx&&p6link(xx.f);x+=l?p6cF(p6col(35+j)+r,10,l):p6cS(p6col(35+j)+r,10,'')});
      EX.forEach(([c],j)=>{const xx=g.v[c],C=n=>p6col(B5+j*4+n)+r;x+=p6cN(C(0),13,xx&&xx.pcs!==''?xx.pcs:null)+p6cN(C(1),17,cv[c])+p6cS(C(2),10,xx&&xx.vat?p6dt(xx.vat):'');const l=xx&&p6link(xx.f);x+=l?p6cF(C(3),10,l):p6cS(C(3),10,'')});b+=x+'</row>';r++}
    zip.file('xl/worksheets/sheet5.xml',p6Wide(T5.pre,EX,B5).replace('{DIM}','A1:'+p6col(B5+nE-1)+Math.max(2,r-1))+(EX.length?p6HdrAdd(T5.body,EX,B5).replace(/spans="1:\d+"/g,`spans="1:${B5+nE}"`):T5.body)+b+p6Merge(T5.post,EX,B5));
    const data=await zip.generateAsync({type:'uint8array',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const tag=cur.l.replace(/[^\w ]+/g,'').trim().replace(/\s+/g,'_');await saveFile(`SURVEY_HARGA_SEASONAL_IGR_PKU_${tag}_${iso(new Date()).replace(/-/g,'')}.xlsx`,data);
  }catch(e){console.error(e);toast('Export gagal: '+(e.message||e),5000)}finally{if(btn)btn.disabled=false}}

/* ===== upload: Stok01_IGR, Bahan_POP_MM, atau file SURVEY_HARGA_SEASONAL (daftar PLU + data) ===== */
const p6v=v=>{if(v==null)return'';if(v instanceof Date)return fmtD(v);if(typeof v==='number'&&v>20000&&v<80000){const d=toDate(v);return d?fmtD(d):String(v)}return String(v).trim()};
const p6num=v=>{if(v==null||v==='')return null;const n=typeof v==='number'?v:parseFloat(String(v).replace(/,/g,''));return isNaN(n)?null:Math.round(n*100)/100};
function p6HdrRow(a,res){for(let i=0;i<Math.min(15,a.length);i++){const h=(a[i]||[]).map(v=>U(v).replace(/\s+/g,' '));if(res.every(re=>h.some(x=>re.test(x))))return i}return-1}
function p6ParseStok(a){const hi=p6HdrRow(a,[/^PLUIGR$/,/^ACOST$/]);if(hi<0)return null;const h=(a[hi]||[]).map(v=>U(v).replace(/\s+/g,' '));const ix=re=>h.findIndex(x=>re.test(x));
  const c={plu:ix(/^PLUIGR$/),desk:ix(/^DESKRIPSI$/),frac:ix(/^FRAC$/),acost:ix(/^ACOST$/),jual:ix(/^HRG JUAL$/),promo:ix(/^HRG PROMO$/),stok:ix(/^STOK$/),ppn:ix(/^PPN$/)};if(Object.values(c).some(i=>i<0))return null;
  const rows=[];for(let i=hi+1;i<a.length;i++){const r=a[i];if(!r||r[c.plu]==null||r[c.plu]==='')continue;const k=p6norm(r[c.plu]);if(!k)continue;rows.push([k,String(r[c.desk]??'').trim(),p6num(r[c.frac]),p6num(r[c.acost]),p6num(r[c.jual]),p6num(r[c.promo]),p6num(r[c.stok]),String(r[c.ppn]??'').trim()])}return{rows}}
function p6ParsePop(a){const hi=p6HdrRow(a,[/^PLU ?MM$/,/^NET ?MM$/]);if(hi<0)return null;const h=(a[hi]||[]).map(v=>U(v).replace(/[\s_]+/g,''));const ix=re=>h.findIndex(x=>re.test(x));
  const c={plu:ix(/^PLUMM$/),desk:ix(/^DESK/),nor:ix(/^HRGNORMAL$/),pro:ix(/^HRGPROMO$/),akp:ix(/^AKHIRPRMD$/),hmm:ix(/^HARGAMM$/),qty:ix(/^QTYMM$/),cb:ix(/^CBMM$/),akc:ix(/^AKHIRCB$/),net:ix(/^NETMM$/),tgl:ix(/^TANGGAL$/)};
  if([c.plu,c.nor,c.pro,c.hmm,c.cb,c.net].some(i=>i<0))return null;const g=(r,i)=>i<0?null:r[i];
  const rows=[];for(let i=hi+1;i<a.length;i++){const r=a[i];if(!r||r[c.plu]==null||r[c.plu]==='')continue;const k=p6norm(r[c.plu]);if(!k||!k.endsWith('0'))continue;
    rows.push([k,String(g(r,c.desk)??'').trim(),p6num(r[c.nor]),p6num(r[c.pro]),p6v(g(r,c.akp)),p6num(r[c.hmm]),p6num(g(r,c.qty)),p6num(r[c.cb]),p6v(g(r,c.akc)),p6num(r[c.net]),p6v(g(r,c.tgl))])}return{rows}}
function p6Detect(wb,fname){const N=wb.SheetNames;const sh=n=>aoaOf(wb.Sheets[n]);
  const sv=N.find(n=>/^SURVEI$/i.test(n.trim()));if(sv&&N.some(n=>/DATA_STOK/i.test(n))){const a=sh(sv);const list=[];for(let i=2;i<a.length;i++){const v=a[i]&&a[i][0];const k=p6norm(v);if(k)list.push(k)}
    const ds=N.find(n=>/DATA_STOK/i.test(n)),dp=N.find(n=>/DATA_POP/i.test(n));return{type:'p6file',list,stok:ds?p6ParseStok(sh(ds)):null,pop:dp?p6ParsePop(sh(dp)):null}}
  for(const n of N.slice(0,3)){const a=sh(n);const s=p6ParseStok(a);if(s)return{type:'p6stok',payload:s};const p=p6ParsePop(a);if(p)return{type:'p6pop',payload:p}}return null}
async function p6Import(d,fname,set){const at=new Date().toISOString();
  if(d.type==='p6stok'||d.type==='p6pop'){const l=d.type==='p6stok'?'Stok01_IGR':'Bahan_POP_MM';if(!d.payload.rows.length){set(`${fname}: terbaca sebagai ${l} tapi tidak ada baris.`,'alert red');return}
    set(`${fname}: ${l}, ${fmtN(d.payload.rows.length)} baris. Menyimpan…`);await saveDataset(d.type,{...d.payload,f:fname,at},fname);P6.idx=null;set(`✓ ${fname}: ${l} diperbarui (${fmtN(d.payload.rows.length)} baris) — Project 5 langsung memakai data ini.`);return}
  const parts=[];if(d.list.length){await saveDataset('p6list',{list:d.list,f:fname,at},fname);parts.push(`${d.list.length} PLU`)}
  if(d.stok&&d.stok.rows.length){await saveDataset('p6stok',{...d.stok,f:fname,at},fname);parts.push('DATA_STOK '+fmtN(d.stok.rows.length))}
  if(d.pop&&d.pop.rows.length){await saveDataset('p6pop',{...d.pop,f:fname,at},fname);parts.push('DATA_POP '+fmtN(d.pop.rows.length))}
  P6.idx=null;set(parts.length?`✓ ${fname}: file survey seasonal → ${parts.join(' · ')} (Project 5).`:`${fname}: sheet SURVEI kosong.`,parts.length?null:'alert red')}

/* ===== event ===== */
document.addEventListener('click',e=>{const el=e.target.closest('[data-act^="p6-"]');if(!el)return;const a=el.dataset.act,k=el.dataset.k;const f=F('p6');
  switch(a){
  case'p6-st':f.st=f.st===k?'':k;f.lim=60;rerender();break;
  case'p6-toko':f.toko=k;f.lim=60;try{localStorage.setItem('p6_toko',k)}catch(_){}rerender();break;
  case'p6-more':f.lim=(f.lim||60)+60;rerender();break;
  case'p6-retry':P6.err='';p6Load();rerender();break;
  case'p6-det':p6Detail(k);break;
  case'p6-add':p6AddModal();break;
  case'p6-round':p6RoundModal();break;
  case'p6-tokoadd':p6TokoModal();break;
  case'p6-tokodel':{const nm=p6Nm(k);$$('.modal-bg').forEach(m=>m.remove());modal('Hapus toko dari survey?',`<p>Toko <b>${esc(nm)}</b> disembunyikan untuk seluruh tim dan tidak ikut export. Isian harganya tetap tersimpan; tambahkan lagi dengan nama yang sama untuk memunculkannya kembali.</p>`,{okLbl:'Ya, hapus',ok:async()=>{await saveFU('p6t:'+k,{del:1});if(f.toko===k){f.toko='';try{localStorage.setItem('p6_toko','')}catch(_){}}toast('Toko '+nm+' dihapus dari survey');rerender()}});break}
  case'p6-xls':p6Export();break;
  case'p6-fzip':p6FotoZip();break;
  case'p6-foto':{if(el.dataset.off){toast('Foto label diunggah dari salinan web.',4000);break}const [plu,c]=k.split('|');p6Foto(plu,c);break}
  case'p6-reft':{const [plu,c]=k.split('|');el.closest('.modal-bg')&&el.closest('.modal-bg').remove();p6Pick(plu,c);break}
  case'p6-del':modal('Hapus PLU dari survey?',`<p>PLU <b>${esc(k)}</b> dihapus dari daftar untuk seluruh tim. Isian harganya tetap tersimpan; bisa ditambahkan lagi kapan saja.</p>`,{okLbl:'Ya, hapus',ok:async()=>{$$('.modal-bg').forEach(m=>m.remove());await saveFU('p6x:'+k,{del:1});toast('PLU dihapus dari survey');rerender()}});break;
  }});
document.addEventListener('focusin',e=>{const el=e.target;if(el.classList&&el.classList.contains('p6i'))el.select&&setTimeout(()=>{try{el.select()}catch(_){}},0)});
document.addEventListener('input',e=>{const el=e.target;if(!(el.classList&&el.classList.contains('p6i'))&&!el.dataset.d)return;const n=p6int(el.value);const t=n==null?'':n.toLocaleString('id-ID');if(t!==el.value){el.value=t;try{el.setSelectionRange(t.length,t.length)}catch(_){}}});
document.addEventListener('change',async e=>{const el=e.target;if(!(el.classList&&el.classList.contains('p6i')))return;const plu=el.dataset.plu,c=el.dataset.c;const v=p6int(el.value);const x=p6Row(plu).v[c];if(v===x.ctn)return;
  await p6Save(plu,c,{ctn:v,pcs:null});p6Refresh(plu)});
