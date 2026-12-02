/* Repositorio de videos - guarda los videos en IndexedDB del navegador */
const NOMBRE={computo:'Cómputo',bilingue:'Bilingüe'};
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('repoVideos',1);r.onupgradeneeded=()=>r.result.createObjectStore('videos',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function tx(mode,fn){const db=await idb();return new Promise((ok,no)=>{const t=db.transaction('videos',mode);const q=fn(t.objectStore('videos'));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})}
const addVideo=v=>tx('readwrite',s=>s.add(v));
const delVideo=id=>tx('readwrite',s=>s.delete(id));
async function getVideos({sem,group}={}){const l=await tx('readonly',s=>s.getAll())||[];return l.filter(v=>(!sem||v.sem==sem)&&(!group||v.group==group)).sort((a,b)=>b.date-a.date)}
const memTxt=v=>[v.team?`🏷️ Equipo: ${esc(v.team)}`:'',(v.members&&v.members.length)?`👥 ${v.members.length} integrante${v.members.length>1?'s':''}: ${esc(v.members.join(', '))}`:''].filter(Boolean).join(' · ');
const memLine=v=>[v.team?`🏷️ Equipo: ${esc(v.team)}`:'',(v.members&&v.members.length)?`👥 ${v.members.length}: ${esc(v.members.join(', '))}`:''].filter(Boolean).map(x=>'<br>'+x).join('');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function play(v){
  const url=URL.createObjectURL(v.blob);
  const o=document.createElement('div');o.className='ov';
  o.innerHTML=`<button class="ov-x">✕</button><div class="clap"><div class="clap-top"></div><div class="clap-body"><b>🎬 ${esc(v.title)}</b>ESCENA 1 · TOMA 1<br>${NOMBRE[v.group]} · Semestre ${v.sem}${memLine(v)}</div><div class="accion">¡ACCIÓN!</div></div>`;
  document.body.appendChild(o);
  const close=()=>{URL.revokeObjectURL(url);o.remove()};
  o.querySelector('.ov-x').onclick=close;
  setTimeout(()=>{if(!o.isConnected)return;o.querySelector('.clap').remove();
    const vid=document.createElement('video');vid.src=url;vid.controls=true;vid.autoplay=true;
    const h=document.createElement('p');h.textContent=v.title;h.style.margin=0;
    o.append(vid,h)},2300);
}

function carousel(el,list){
  clearInterval(el._t);
  if(!list.length){el.innerHTML='<div class="empty">Aún no hay videos aquí 🎞️</div>';return}
  let i=0;
  const auto=()=>{clearInterval(el._t);if(list.length>1)el._t=setInterval(()=>{if(document.querySelector('.ov'))return;i=(i+1)%list.length;draw()},6000)};
  const draw=()=>{const v=list[i];
    el.innerHTML=`<div class="car"><button data-d="-1">‹</button><div class="slide"><small>${NOMBRE[v.group]} · Semestre ${v.sem}</small><h3>${esc(v.title)}</h3><p>${esc(v.desc)}</p><small class="mem">${memTxt(v)}</small><button class="btn" id="go">▶ Reproducir</button></div><button data-d="1">›</button></div><div class="dots">${list.map((_,k)=>`<i class="${k==i?'on':''}"></i>`).join('')}</div>`;
    el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{i=(i+ +b.dataset.d+list.length)%list.length;draw();auto()});
    el.querySelector('#go').onclick=()=>play(v)};
  el.onmouseenter=()=>clearInterval(el._t);
  el.onmouseleave=auto;
  draw();auto();
}

function tickets(el,list,refresh){
  if(!list.length){el.innerHTML='<div class="empty">Todavía no hay funciones 🎟️</div>';return}
  el.innerHTML=list.map((v,k)=>`<article class="ticket" style="--i:${k}"><div class="stub"><span>SEM</span><b>${v.sem}</b><span>${NOMBRE[v.group]}</span></div><div class="tbody"><h4>${esc(v.title)}</h4><p>${esc(v.desc)}</p><p class="mem">${memTxt(v)}</p><button class="pl" data-p="${v.id}">▶ Ver</button><button class="del" data-x="${v.id}">Eliminar</button></div></article>`).join('');
  el.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>play(list.find(v=>v.id==b.dataset.p)));
  el.querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{if(confirm('¿Eliminar este video?')){await delVideo(+b.dataset.x);refresh()}});
}

document.addEventListener('DOMContentLoaded',()=>{
  const d=document.body.dataset;
  const car=document.getElementById('carousel'),tk=document.getElementById('tickets');
  const refresh=async()=>{
    const q=d.page=='repo'?{}:{sem:d.sem,group:d.group};
    if(car)carousel(car,await getVideos(q));
    if(tk){const l=await getVideos({sem:d.sem});const c=document.getElementById('count');if(c)c.textContent=l.length;tickets(tk,l,refresh)}};
  refresh();
  const f=document.getElementById('upload');
  if(f)f.onsubmit=async e=>{e.preventDefault();
    const m=document.getElementById('msg'),file=f.video.files[0];
    if(!file||!file.type.startsWith('video/')){m.style.color='#ff8a80';m.textContent='Elige un archivo de video.';return}
    try{await addVideo({team:f.team.value.trim(),members:[...f.querySelectorAll('[name=m]')].map(i=>i.value.trim()),title:f.title.value.trim(),desc:f.desc.value.trim(),sem:f.sem.value,group:f.group.value,blob:file,date:Date.now()});
      m.style.color='#8fd48f';m.textContent=`✔ Enviado a ${f.group.value}${f.sem.value}.html`;f.reset();refresh()}
    catch(err){m.style.color='#ff8a80';m.textContent='No se pudo guardar: '+err.message}};
});

/* Zona de arrastre del formulario */
document.addEventListener('DOMContentLoaded',()=>{
  const f=document.getElementById('upload');if(!f)return;
  const dz=document.getElementById('drop'),inp=f.video,nm=document.getElementById('fname'),base=nm.textContent;
  const show=()=>{const a=inp.files[0];nm.textContent=a?`✔ ${a.name} (${(a.size/1048576).toFixed(1)} MB)`:base;dz.classList.toggle('ok',!!a)};
  inp.addEventListener('change',show);
  f.addEventListener('reset',()=>setTimeout(show));
  ['dragenter','dragover'].forEach(e=>dz.addEventListener(e,x=>{x.preventDefault();dz.classList.add('hot')}));
  ['dragleave','drop'].forEach(e=>dz.addEventListener(e,x=>{x.preventDefault();dz.classList.remove('hot')}));
  dz.addEventListener('drop',x=>{if(x.dataTransfer.files.length){inp.files=x.dataTransfer.files;show()}});
});

/* Integrantes dinámicos */
document.addEventListener('DOMContentLoaded',()=>{
  const f=document.getElementById('upload');if(!f)return;
  const n=document.getElementById('n'),box=document.getElementById('names');
  const draw=()=>{const k=Math.min(10,Math.max(1,parseInt(n.value)||1));const old=[...box.querySelectorAll('input')].map(i=>i.value);
    box.innerHTML=Array.from({length:k},(_,i)=>`<div class="fld"><input name="m" required maxlength="60" placeholder=" " value="${esc(old[i]||'')}"><label>Integrante ${i+1}</label></div>`).join('')};
  n.addEventListener('input',draw);
  f.addEventListener('reset',()=>{box.innerHTML='';setTimeout(draw)});
  draw();
});

/* Menú de navegación con submenús */
document.addEventListener('DOMContentLoaded',()=>{
  const nav=document.getElementById('menu');if(!nav)return;
  const d=document.body.dataset,page=location.pathname.split('/').pop()||'index.html';
  const A=(h,t)=>`<a href="${h}" class="${page==h?'on':''}">${t}</a>`;
  const sub=n=>`<div class="dd"><button class="ddb${d.sem==n?' on':''}" type="button">Semestre ${n} ▾</button><div class="ddm">${A(`semestre${n}.html`,'📋 Todos los videos')}${A(`computo${n}.html`,'💻 Cómputo')}${A(`bilingue${n}.html`,'🌎 Bilingüe')}</div></div>`;
  nav.innerHTML=`<a class="brand" href="index.html">🎬 Videoteca</a><button class="burger" type="button" aria-label="Menú">☰</button><div class="links">${A('repositorio.html','🏠 Inicio')}${[1,3,5].map(sub).join('')}</div>`;
  nav.querySelector('.burger').onclick=()=>nav.classList.toggle('open');
  nav.querySelectorAll('.ddb').forEach(b=>b.onclick=e=>{e.stopPropagation();const p=b.parentNode,o=p.classList.contains('open');nav.querySelectorAll('.dd').forEach(x=>x.classList.remove('open'));if(!o)p.classList.add('open')});
  document.addEventListener('click',()=>nav.querySelectorAll('.dd').forEach(x=>x.classList.remove('open')));
});

/* Telón rojo entre páginas */
(function(){
  const K='telon',de=document.documentElement;
  let go=false;try{if(sessionStorage.getItem(K)){sessionStorage.removeItem(K);go=true}}catch(_){}
  if(go)de.classList.add('tin');
  const mk=()=>{const t=document.createElement('div');t.className='telon';t.innerHTML='<i></i><i></i>';document.body.appendChild(t);return t};
  document.addEventListener('DOMContentLoaded',()=>{
    if(!go)return;
    const t=mk();t.classList.add('shut');de.classList.remove('tin');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{t.classList.remove('shut');setTimeout(()=>t.remove(),1800)}));
  });
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a||a.target||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    const u=new URL(a.href,location.href);
    if(u.protocol!==location.protocol||u.host!==location.host||u.pathname===location.pathname)return;
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    e.preventDefault();
    const t=mk();t.classList.add('closing');void t.offsetWidth;t.classList.add('shut');
    setTimeout(()=>{try{sessionStorage.setItem(K,1)}catch(_){}location.href=a.href},1000);
  });
  addEventListener('pageshow',e=>{if(e.persisted)document.querySelectorAll('.telon').forEach(t=>t.remove())});
})();

/* Pie de página con créditos */
document.addEventListener('DOMContentLoaded',()=>{
  if(document.body.classList.contains('intro')||document.querySelector('.foot'))return;
  const f=document.createElement('footer');f.className='foot';
  f.innerHTML='<div class="foot-line"></div><span>Un proyecto de</span><b>Franco Renato Zea Magaña</b><em>5to · Cómputo</em><small>Dirección · Programación · Diseño &nbsp;|&nbsp; HTML · CSS · JavaScript</small>';
  document.body.appendChild(f);
});
