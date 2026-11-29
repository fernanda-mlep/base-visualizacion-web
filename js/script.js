const $=s=>document.querySelector(s), W=620, H=340;
const CAPAS=[['palabras','a · Palabras'],['emociones','b · Emociones'],['Argentina','c · Territorio Argentina'],['Chile','d · Territorio Chile']];
const COL={Chile:'#c4553a',Argentina:'#2f6f9f'}, CARA=['','😊','🙂','😐','😟','😣'];
const DIM=['Estado de calles','Cruces y orientación','Ruido','Iluminación','Espacios de descanso'];
const rot={x:58,z:-28,s:1}; let datos=[], sel=null;
const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

document.addEventListener('DOMContentLoaded',()=>{
  const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('on')),{threshold:.15});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
  if($('#pila')) fetch('data/data.json').then(r=>r.json()).then(iniciar);
});

function iniciar(d){
  datos=d;
  [...new Set(d.map(r=>r.f))].sort().forEach(f=>$('#f-dia').add(new Option(f.slice(5).split('-').reverse().join('/'),f)));
  const hs=d.map(r=>r.h), mn=Math.min(...hs), mx=Math.max(...hs);
  ['#h-min','#h-max'].forEach((s,i)=>{const e=$(s);e.min=mn;e.max=mx;e.step=5;e.value=i?mx:mn;e.oninput=dibujar});
  $('#f-dia').onchange=dibujar;
  // capas (contenedores)
  $('#capas').innerHTML=CAPAS.map((c,i)=>`<li><button class="on" data-i="${i}">${c[1]}</button></li>`).join('');
  $('#pila').innerHTML=CAPAS.map(c=>`<div class="capa" data-k="${c[0]}"><b>${c[1]}</b><div class="in"></div></div>`).join('');
  $('#capas').onclick=e=>{const b=e.target.closest('button');if(!b)return;b.classList.toggle('on');
    $('#pila').children[b.dataset.i].classList.toggle('off',!b.classList.contains('on'))};
  // rotación y zoom
  const v=$('#visor'); let p=null;
  v.onpointerdown=e=>{if(e.target.closest('.e,.ficha'))return;p=[e.clientX,e.clientY]};
  addEventListener('pointerup',()=>p=null);
  addEventListener('pointermove',e=>{if(!p)return;rot.z+=(e.clientX-p[0])*.4;rot.x=Math.max(0,Math.min(90,rot.x-(e.clientY-p[1])*.3));p=[e.clientX,e.clientY];vista()});
  v.addEventListener('wheel',e=>{e.preventDefault();rot.s=Math.max(.5,Math.min(2,rot.s-e.deltaY*.001));vista()},{passive:false});
  $('#reset').onclick=()=>{Object.assign(rot,{x:58,z:-28,s:1});vista()};
  dibujar();
}

function vista(){
  const pl=$('#pila'); pl.style.transform=`scale(${rot.s}) rotateX(${rot.x}deg) rotateZ(${rot.z}deg)`;
  [...pl.children].forEach((c,i)=>c.style.transform=`translateZ(${(3-i)*85-130}px)`);
}

function dibujar(){
  const a=+$('#h-min').value, b=+$('#h-max').value, dia=$('#f-dia').value;
  $('#t-hora').textContent=hm(a)+' – '+hm(b);
  const f=datos.filter(r=>r.h>=a&&r.h<=b&&(!dia||r.f===dia));
  const X=r=>40+(r.h-$('#h-min').min)/($('#h-min').max-$('#h-min').min||1)*(W-80);
  const [cp,ce,ca,cc]=[...$('#pila').children].map(c=>c.querySelector('.in'));
  // a. palabras (frecuencia de emociones y aspectos)
  const fr={}; f.forEach(r=>{[r.t,...r.o].filter(Boolean).forEach(w=>fr[w]=(fr[w]||0)+1)});
  const ws=Object.entries(fr).sort((x,y)=>y[1]-x[1]).slice(0,22);
  cp.className='in palabras'; cp.innerHTML=ws.map(([w,n])=>`<span style="font-size:${11+n*3}px" title="${n}">${w}</span>`).join('')||'<span>Sin registros</span>';
  // b. emociones (x=hora, y=dificultad)
  ce.innerHTML=f.map(r=>`<span class="e" data-id="${r.id}" style="--c:${COL[r.p]};left:${X(r)}px;top:${H-30-(r.d-1)*(H-70)/4}px" title="${r.n} · ${hm(r.h)}">${CARA[r.d]}</span>`).join('')
    +`<svg><text x="8" y="14" font-size="9">dificultad 5 ↑</text><text x="${W-90}" y="${H-6}" font-size="9">horario →</text></svg>`;
  ce.onclick=e=>{const s=e.target.closest('.e');if(s)abrir(+s.dataset.id)};
  // c/d. territorios
  [[ca,'Argentina'],[cc,'Chile']].forEach(([el,p])=>{
    el.innerHTML=territorio(p)+f.filter(r=>r.p===p).map(r=>`<i class="pil" style="--c:${COL[p]};left:${X(r)}px;top:${60+(r.id*47%(H-120))}px"></i>`).join('');
  });
  vista();
}

// Esquema territorial (ilustrativo): calles con sentido, paraderos (P), cruces (+), descanso (◆)
function territorio(p){
  const o=p==='Chile'?[[0,90,W,70,'→'],[0,200,W,230,'←'],[140,0,110,H,'↑'],[430,0,470,H,'↓']]:[[0,80,W,80,'→'],[0,190,W,190,'←'],[200,0,200,H,'↑'],[400,0,400,H,'↓']];
  const ln=o.map(([a,b,c,d,s])=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#bbb" stroke-width="10" stroke-linecap="round"/><text x="${(a+c)/2+4}" y="${(b+d)/2+3}" font-size="9">${s}</text>`).join('');
  const pts=[[170,70,'P'],[330,190,'P'],[200,80,'+'],[400,190,'+'],[430,80,'+'],[110,190,'+'],[300,120,'◆'],[500,150,'◆']];
  return `<svg>${ln}${pts.map(([x,y,t])=>`<text x="${x}" y="${y}" font-size="11" font-weight="700" fill="${COL[p]}">${t}</text>`).join('')}
  <text x="8" y="14" font-size="9">${p==='Chile'?'Valparaíso · Barrio Puerto':'Buenos Aires · Plaza Lavalle'} (esquema) · P paradero · + cruce · ◆ descanso</text></svg>`;
}

// Ficha de perfil con diagrama de Venn
function abrir(id){
  const r=datos.find(x=>x.id===id), fi=$('#ficha'), ac=r.a;
  const on=[ac[0]||ac[1], ac[2]||ac[3], ac[4]||r.o.length];
  const C=[[75,75,'Calles y cruces'],[125,75,'Ruido e ilum.'],[100,115,'Descanso y otros']];
  const venn=`<svg class="venn" viewBox="0 0 200 190">${C.map(([x,y,t],i)=>`<circle cx="${x}" cy="${y}" r="52" fill="${COL[r.p]}" fill-opacity="${on[i]?.35:.04}"/>`).join('')}
  <text x="40" y="52">${C[0][2]}</text><text x="125" y="52">${C[1][2]}</text><text x="68" y="172">${C[2][2]}</text></svg>`;
  fi.innerHTML=`<button class="x" id="cerrar" aria-label="Cerrar">×</button><div class="cara">${CARA[r.d]}</div>
   <h3>${r.n}</h3><small>${r.g} · ${r.e} · ${r.p} · ${r.f} ${hm(r.h)}</small>
   <p><b>Movilidad:</b> ${r.m} · <b>Dificultad:</b> ${r.d}/5<br><b>Más difícil:</b> ${r.mx||'—'}<br><b>Más fácil:</b> ${r.mn||'—'}</p>
   <h4>¿Qué motivo te hace sentir así?${r.t?` <small>(${r.t})</small>`:''}</h4>${venn}
   <ul class="venn">${ac.map((v,i)=>v?`<li>● ${DIM[i]}</li>`:'').join('')}${r.o.map(o=>`<li>● ${o}</li>`).join('')}</ul>
   ${r.q?`<blockquote>${r.q}</blockquote>`:''}`;
  fi.classList.add('open'); fi.setAttribute('aria-hidden','false');
  document.querySelectorAll('.e').forEach(e=>e.classList.toggle('sel',+e.dataset.id===id));
  $('#cerrar').onclick=()=>{fi.classList.remove('open');document.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'))};
}
