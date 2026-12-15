// Interfaz del celular
'use strict';
const $ = id => document.getElementById(id);
iniciarMascota();             // primero se carga Tadi, despues se arma la pantalla
const esApp = () => !!(window.Android);
const esLite = () => { try { return esApp() && Android.version && Android.version() === 'lite'; } catch (e) { return false; } };
document.body.classList.toggle('lite', esLite());
function toast(t, ms) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), ms || 2200);
}

// ---------- pantallita ----------
const cv = $('oled'), cx = cv.getContext('2d'), img = cx.createImageData(128, 64);
const ON = [140, 235, 255], OFF = [4, 6, 18];
const tele = $('tele'), tctx = tele.getContext('2d');
function ajustarTele() {
  const r = tele.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.max(200, Math.round(r.width * dpr)), h = Math.round(w * 0.75);
  if (tele.width !== w || tele.height !== h) { tele.width = w; tele.height = h; }
  tctx.setTransform(w / CW, 0, 0, h / CH, 0, 0);
}
window.addEventListener('resize', () => setTimeout(ajustarTele, 100));
function esAnimal() { return !!P.especie && P.especie !== 'ojos' && !!ESPECIES[P.especie]; }
function display() {
  if (esAnimal()) {
    if (tele.width < 10 || !tele.clientWidth) { ajustarTele(); }
    if (dibMascota >= 0) dibujarAnimal(tctx, millis(), dibMascota); else dibujarPixeles(tctx);
    return;
  }
  const d = img.data;
  for (let i = 0, j = 0; i < 8192; i++, j += 4) {
    const c = BUF[i] ? ON : OFF;
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
}
const LR = $('lr'), LY = $('ly'), LG = $('lg'), CUERPO = $('cuerpo');
let ledAnt = '', tiltAnt = 0;
function dibujarLeds() {
  const k = '' + LEDS.r + LEDS.y + LEDS.g;
  if (k !== ledAnt) { ledAnt = k; LR.classList.toggle('on', !!LEDS.r); LY.classList.toggle('on', !!LEDS.y); LG.classList.toggle('on', !!LEDS.g); }
  const t = Math.round(servoPos * 40) / 10;
  if (t !== tiltAnt) { tiltAnt = t; CUERPO.style.transform = 'rotate(' + (t * 1.2).toFixed(2) + 'deg) translateX(' + (t * 2).toFixed(1) + 'px)'; }
}

// ---------- toques en la pantalla ----------
function relXY(el, e) { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
for (const el of [cv, $('tele')]) {
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); const [x, y] = relXY(el, e); toqueInicio(x, y); });
  el.addEventListener('pointermove', e => { const [x, y] = relXY(el, e); toqueMover(x, y); });
  el.addEventListener('pointerup', () => toqueFin());
  el.addEventListener('pointercancel', () => toqueFin());
}
function botonFisico(el, cual) {
  const dn = e => { e.preventDefault(); el.classList.add('on'); botonCambio(cual, true); if (navigator.vibrate) navigator.vibrate(8); };
  const up = e => { e.preventDefault(); if (!el.classList.contains('on')) return; el.classList.remove('on'); botonCambio(cual, false); };
  el.addEventListener('pointerdown', dn);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
botonFisico($('ba'), 'a'); botonFisico($('bb'), 'b');
document.addEventListener('keydown', e => { if (e.repeat) return; if (e.key === 'a' || e.key === 'ArrowLeft') botonCambio('a', true); if (e.key === 'b' || e.key === 'ArrowRight' || e.key === ' ') botonCambio('b', true); });
document.addEventListener('keyup', e => { if (e.key === 'a' || e.key === 'ArrowLeft') botonCambio('a', false); if (e.key === 'b' || e.key === 'ArrowRight' || e.key === ' ') botonCambio('b', false); });
// sacudir el celular = se marea
let shakeT = 0, shakeN = 0, shakeCool = 0;
window.addEventListener('devicemotion', e => {
  const a = e.acceleration || {};
  const g = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
  if (g < 28) return;
  const now = Date.now();
  if (now - shakeT > 800) shakeN = 0;
  shakeT = now; shakeN++;
  if (shakeN >= 4 && now > shakeCool) { shakeN = 0; shakeCool = now + 6000; sacudida(); }
});

// ---------- pestanas ----------
let tabAct = 'cuidar';
function irTab(t) {
  tabAct = t;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 't-' + t));
  $('main').scrollTop = 0;
  if (t === 'tel') uiTelefono();
  if (t === 'jugar') { pintarJugar(); pintarArmario(); }
  if (t === 'avisos') pintarRecs();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => irTab(b.dataset.t));

// ---------- Cuidar ----------
const BARRAS = [['comida', '🍔 Comida', '#ffb020'], ['animo', '😊 Felicidad', '#ff6fb5'], ['energia', '⚡ Energía', '#35b8ff'], ['atencion', '👀 Atención', '#3de0a0'], ['enojo', '💢 Enojo', '#ff5a5a'], ['higiene', '🛁 Higiene', '#7ee0ff'], ['disciplina', '📏 Disciplina', '#c9a2ff']];
$('barras').innerHTML = BARRAS.map(b => `<div class=row><span class=l>${b[1]}</span><div class=bar><div id=b-${b[0]} style="background:${b[2]}"></div></div><em id=v-${b[0]}>-</em></div>`).join('');
function boton(ic, txt, cls, fn, id) {
  const b = document.createElement('button');
  b.className = 'mb ' + cls; b.innerHTML = '<i>' + ic + '</i>' + txt;
  if (id) b.id = id;
  b.onclick = () => {
    audioInit();
    if (enJuego()) { toast('Primero salí del juego'); return; }
    if (ovlActivo()) cancelarTodo();      // corta el baile o la animacion que estaba haciendo
    fn(); pintarTodo();
  };
  return b;
}
const gC = $('g-comida'), gK = $('g-cuidado'), gD = $('g-diver');
[['🍎', 'Fruta'], ['🍔', 'Burger'], ['🍦', 'Helado'], ['🍲', 'Sopa'], ['🌶️', 'Chile']].forEach((c, i) => gC.appendChild(boton(c[0], c[1], 'y', () => comer(i))));
gC.appendChild(boton('🧉', 'Mate', 'g', () => { tomarMate(); toast('Tocá la pantalla para agarrar el mate y para devolvérselo', 3500); }));
gK.appendChild(boton('🧹', 'Limpiar', 'c', limpiarTodo));
gK.appendChild(boton('🛁', 'Bañar', 'c', banar));
gK.appendChild(boton('💊', 'Remedio', 'k', darMedicina));
gK.appendChild(boton('💡', 'Luz', 'p', luzCambiar, 'bLuz'));
gK.appendChild(boton('😴', 'Dormir', 'p', dormirDespertar, 'bDormir'));
gK.appendChild(boton('🎁', 'Regalo', 'y', abrirRegalo));
gK.appendChild(boton('😠', 'Retar', 'k', retar));
gK.appendChild(boton('🤗', 'Mimos', 'k', () => { interaccion(); acariciar(); }));
gD.appendChild(boton('🎤', 'Cantar', 'b', () => { interaccion(); cantar(); }));
gD.appendChild(boton('💃', 'Bailar', 'b', () => { interaccion(); bailar(); }));
gD.appendChild(boton('✨', 'Truco', 'b', () => { interaccion(); truco(); }));
gD.appendChild(boton('😂', 'Cosquillas', 'b', () => { interaccion(); cosquillas(); }));
gD.appendChild(boton('📸', 'Selfie', 'g', () => sacarFoto(false)));
gD.appendChild(boton('🎤', 'Hablarle', 'g', () => $('mic').click()));
gD.appendChild(boton('🎵', 'Música ⏯', 'g', () => musica('playpausa')));
gD.appendChild(boton('👀', 'Mirame', 'g', () => { ponerMirar(!P.camOn); toast(P.camOn ? 'Tadi te mira con la cámara 👀' : 'Cámara apagada'); }));
function pintarCuidar() {
  for (const b of BARRAS) {
    const v = Math.round(P[b[0]]);
    $('b-' + b[0]).style.width = v + '%'; $('v-' + b[0]).textContent = v;
  }
  const dias = fl(P.edadMin / 1440), hs = fl((P.edadMin % 1440) / 60);
  $('info').innerHTML = `Edad: <b>${dias} d ${hs} h</b> · ${etapaNombre()} · Peso: <b>${P.peso.toFixed(1)} g</b><br>Afecto: <b>${Math.round(P.afecto)}</b> (${afe() > 0 ? 'cariñosa' : (afe() < 0 ? 'distante' : 'neutral')}) · Caquitas: <b>${P.cacas}</b>${typeof espAmbienteTexto === 'function' ? espAmbienteTexto() : ''}${P.enferma ? ' · <b style="color:#ff9a9a">Enferma (' + P.dosis + ' dosis)</b>' : ''}${regaloListo() ? ' · 🎁 <b>¡Hay regalo!</b>' : ''}`;
  const prog = Math.round(creceProgreso() * 100);
  $('crece').innerHTML = etapa >= 2 ? '🌳 <b>Ya es adulta</b> · bien cuidada ' + fl(P.crece / 1440) + ' días' :
    (etapa === 0 ? '🍼 Bebé' : '🌱 Joven') + ' · creciendo hacia <b>' + (etapa === 0 ? 'Joven' : 'Adulta') + '</b>: ' + prog + '%' +
    '<div class=creceBar><div style="width:' + prog + '%"></div></div><small>Crece mientras está bien cuidada (comida, felicidad, higiene y sana).</small>';
  $('bDormir').innerHTML = P.dormida ? '<i>☀️</i>Despertar' : '<i>😴</i>Dormir';
  $('bLuz').innerHTML = P.luzApagada ? '<i>💡</i>Prender' : '<i>🌙</i>Apagar luz';
}
function pintarCabecera() {
  $('nom').textContent = (P.nombre || 'Tadi').toUpperCase();
  $('sub').textContent = etapaNombre() + ' · ' + tipoNombre() + (P.duenio ? ' · de ' + P.duenio : '');
  const e = estadoTexto(), ch = $('estado');
  ch.textContent = e;
  ch.className = 'chip' + (P.dormida ? ' zz' : (['Enfermita', 'Con hambre', 'Enojada', 'Sucia', 'Quiere mimos', 'Con sueño'].includes(e) ? ' mal' : ''));
}

// ---------- Jugar ----------
const JG = [['vibora', '🐍', 'Viborita', 'Comé frutas y no te choques'], ['salto', '🔷', 'Salto Geométrico', 'Saltá los picos al ritmo'], ['aventura', '🏝️', 'Aventura', 'Plataformas: llegá a la casita'], ['tetris', '🧱', 'Tetris', 'Armá líneas completas'], ['reflejos', '🚦', 'Reflejos', 'Apretá B cuando se prenda la luz verde'], ['simon', '🔵', 'Simón dice', 'Repetí la secuencia con A y B'], ['dino', '🦖', 'Dino', 'B salta, A se agacha'], ['lado', '👀', '¿Para qué lado?', 'Adiviná para dónde va a mirar']];
$('juegos').innerHTML = JG.map(j => `<button class=jg data-j=${j[0]}><i>${j[1]}</i><b>${j[2]}</b><small>${j[3]}</small></button>`).join('');
document.querySelectorAll('.jg').forEach(b => b.onclick = () => { audioInit(); if (typeof JUEGOS2 !== 'undefined' && JUEGOS2[b.dataset.j]) { abrirJuego(b.dataset.j); return; } if (empezarJuego(b.dataset.j)) uiJuegoAbierto(b.dataset.j); });
function uiJuegoAbierto(j) { document.body.classList.add('jugando'); toast(j === 'dino' ? 'B salta · A se agacha (o tocá los costados de la pantalla)' : 'Usá los botones A y B (o los costados de la pantalla)', 3000); }
$('salirJuego').onclick = () => { cancelarTodo(); document.body.classList.remove('jugando'); };
function pintarJugar() {
  const nm = ['🍽️ Comer', '🤗 Mimos', '🎮 Jugar'];
  let h = '';
  for (let k = 0; k < 3; k++) {
    const v = Math.min(P.mDia[k], META_N[k]);
    h += `<div class=row><span class=l>${nm[k]}</span><div class=bar><div style="width:${v * 100 / META_N[k]}%;background:#ffd84a"></div></div><em>${v}/${META_N[k]}</em></div>`;
  }
  const faltan = 30 - fl((P.edadMin % 43200) / 1440);
  const rj = P.recJ || {};
  h += `<div class=inf>${P.metaOk ? '✅ ¡Metas completas!' : 'Completá las 3 para un premio.'} · Racha: <b>${P.racha || 0} días</b> · Cumple en <b>${faltan} días</b><br>Récords: dino <b>${P.recDino}</b> · viborita <b>${rj.vibora || 0}</b> · salto <b>${rj.salto || 0} m</b> · aventura <b>${rj.aventura || 0}</b> · tetris <b>${rj.tetris || 0}</b></div>`;
  $('metas').innerHTML = h;
  $('logros').innerHTML = LOGNOM.map((n, i) => `<div class="lg${(P.logros & (1 << i)) ? ' ok' : ''}"><i>${LOGICO[i]}</i>${(P.logros & (1 << i)) ? n : LOGDESC[i]}</div>`).join('');
}

// ---------- Telefono ----------
let escuchando = false;
window.__onListen = function (t) { escuchando = false; $('mic').classList.remove('on'); escucharOrden(t); };
$('mic').onclick = () => {
  audioInit();
  interaccion(); tEscucha = millis() + 6000;
  if (esApp() && Android.listen) { escuchando = true; $('mic').classList.add('on'); Android.listen(); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Este celular no tiene reconocimiento de voz'); return; }
  const r = new SR(); r.lang = 'es-AR';
  r.onresult = e => window.__onListen(e.results[0][0].transcript);
  r.onerror = () => window.__onListen('');
  $('mic').classList.add('on'); r.start();
};
function uiOrden(dicho, resp) { $('ultOrden').innerHTML = 'Dijiste: <b>"' + esc_(dicho) + '"</b>' + (resp ? ' → ' + esc_(resp) : ' → no entendió 😅'); }
$('fotoSelfie').onclick = () => { audioInit(); sacarFoto(false); window.scrollTo(0, 0); $('main').scrollTop = 0; };
$('fotoAtras').onclick = () => { audioInit(); sacarFoto(true); };
$('verFoto').onclick = () => { if (ultFoto && esApp()) Android.verFoto(ultFoto); };
function uiFoto() { $('verFoto').style.display = 'block'; }
$('camOn').onchange = e => ponerMirar(e.target.checked);
['notifOn', 'soloMensajes', 'leerNotif', 'leerTexto', 'bailarMusica'].forEach(k => { $(k).onchange = e => { P[k] = e.target.checked; guardar(); }; });
$('darPermiso').onclick = () => { if (esApp()) Android.abrirPermisoNotif(); else toast('Esto funciona en la app instalada'); };
$('infoApp').onclick = () => { if (esApp()) Android.abrirInfoApp(); };
document.querySelectorAll('.ctl button').forEach(b => b.onclick = () => musica(b.dataset.m));
function uiMusica() {
  const d = $('musAhora');
  if (!MUS.hay || !MUS.titulo) { d.textContent = 'No suena nada'; return; }
  d.innerHTML = (MUS.sonando ? '▶️ ' : '⏸️ ') + '<b>' + esc_(MUS.titulo) + '</b><small>' + esc_(MUS.artista || '') + (MUS.app ? ' · ' + esc_(MUS.app) : '') + '</small>';
}
function uiAvisos() {
  $('listaAvisos').innerHTML = AVISOS.slice(0, 6).map(a => '<div class=av><b>' + esc_(a.titulo || a.app) + '</b> · ' + esc_(a.app) + '<small>' + esc_((a.texto || '').slice(0, 90)) + '</small></div>').join('');
}
function sincronizarSaludo() { try { if (esApp() && Android.ajustesSaludo) Android.ajustesSaludo(!!P.saludoOn, !!P.saludoVoz); } catch (e) { } }
['saludoOn', 'saludoVoz'].forEach(k => { $(k).onchange = e => { P[k] = e.target.checked; guardar(); sincronizarSaludo(); }; });
function uiTelefono() {
  const ok = esApp() && Android.notifHabilitado && Android.notifHabilitado();
  $('cardPermiso').style.display = ok || esLite() ? 'none' : 'block';
  ['saludoOn', 'saludoVoz'].forEach(k => $(k).checked = !!P[k]);
  $('camOn').checked = !!P.camOn;
  ['notifOn', 'soloMensajes', 'leerNotif', 'leerTexto', 'bailarMusica'].forEach(k => $(k).checked = !!P[k]);
  if (ultFoto) uiFoto();
  uiMusica(); uiAvisos();
  if (typeof uiEsp === 'function') uiEsp();
}
function esc_(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------- Avisos ----------
function sincronizarAvisos() {
  guardar();
  if (!esApp() || !Android.setReminders) return;
  const l = P.recs.filter(r => r.on && /^\d\d:\d\d$/.test(r.h)).map(r => ({ h: +r.h.slice(0, 2), m: +r.h.slice(3, 5), t: r.t || 'Recordatorio' }));
  Android.setReminders(JSON.stringify(l), P.nombre || 'Tadi');
}
function pintarRecs() {
  const c = $('recs'); c.innerHTML = '';
  P.recs.forEach((r, i) => {
    const d = document.createElement('div'); d.className = 'rec';
    d.innerHTML = `<input type=time value="${esc_(r.h)}"><input maxlength=40 value="${esc_(r.t)}" placeholder="Qué te avisa"><input type=checkbox ${r.on ? 'checked' : ''}><button>🗑️</button>`;
    const [hi, ti, oi, bi] = d.children;
    hi.onchange = () => { r.h = hi.value; sincronizarAvisos(); };
    ti.onchange = () => { r.t = ti.value.trim(); sincronizarAvisos(); };
    oi.onchange = () => { r.on = oi.checked; if (r.on && esApp() && Android.pedirPermisos) Android.pedirPermisos(); sincronizarAvisos(); };
    bi.onclick = () => { P.recs.splice(i, 1); sincronizarAvisos(); pintarRecs(); };
    c.appendChild(d);
  });
  $('avisoNec').checked = P.avisoNec;
}
$('addRec').onclick = () => { if (P.recs.length >= 12) return; P.recs.push({ h: '12:00', t: 'A tomar agua!', on: true }); sincronizarAvisos(); pintarRecs(); };
$('avisoNec').onchange = e => { P.avisoNec = e.target.checked; guardar(); };
// cuando cerras la app: calcula cuando te va a necesitar
function programarNecesidad() {
  if (!esApp() || !Android.scheduleNeed) return;
  Android.cancelNeed();
  if (!P.avisoNec || P.dormida) return;
  const op = [];
  if (P.comida > 25) op.push([(P.comida - 25) / (0.035 * mH * 60 * OFF_RATE), 'tiene hambre', 'Entrá a darle algo de comer 🍔']);
  else op.push([20, 'tiene hambre', 'Entrá a darle algo de comer 🍔']);
  if (P.atencion > 25) op.push([(P.atencion - 25) / (0.06 * mA * 60 * OFF_RATE), 'quiere mimos', 'Hace rato que nadie la mira 🥺']);
  op.sort((a, b) => a[0] - b[0]);
  let [mins, q, txt] = op[0];
  mins = Math.max(15, Math.round(mins));
  // si cae de noche, que espere a la manana
  const cuando = Date.now() + mins * 60000;
  if (P.horarioOn && esNoche(cuando)) return;
  if (mins > 24 * 60) return;
  Android.scheduleNeed(mins * 60, (P.nombre || 'Tadi') + ' ' + q, txt);
}

// ---------- Ajustes ----------
const AJ = $('ajustes');
function seccion(titulo, abierta, id) {
  const d = document.createElement('details'); d.className = 'card'; if (abierta) d.open = true; if (id) d.id = id;
  d.innerHTML = '<summary>' + titulo + '</summary>';
  AJ.appendChild(d); return d;
}
function campo(sec, key, tipo, etq, opts) {
  opts = opts || {};
  let el;
  const wrap = document.createElement('div');
  if (tipo === 'check') {
    wrap.innerHTML = `<label class=sw><input type=checkbox> ${etq}</label>`;
    el = wrap.querySelector('input'); el.checked = !!P[key];
    el.onchange = () => { P[key] = el.checked; aplicar(key); };
  } else if (tipo === 'select') {
    wrap.innerHTML = `<label>${etq}</label><select>${opts.lista.map((o, i) => `<option value=${i}>${o}</option>`).join('')}</select>`;
    el = wrap.querySelector('select'); el.value = P[key];
    el.onchange = () => { P[key] = +el.value; aplicar(key); };
  } else if (tipo === 'range') {
    wrap.innerHTML = `<label>${etq}: <span></span></label><input type=range min=${opts.min} max=${opts.max} step=${opts.step || 1}>`;
    el = wrap.querySelector('input'); const sp = wrap.querySelector('span');
    el.value = P[key]; sp.textContent = P[key];
    el.oninput = () => { P[key] = +el.value; sp.textContent = el.value; };
    el.onchange = () => aplicar(key);
  } else {
    wrap.innerHTML = `<label>${etq}</label><input ${tipo === 'pass' ? 'type=password autocomplete=off' : ''} maxlength=${opts.max || 60} placeholder="${opts.ph || ''}">`;
    el = wrap.querySelector('input'); el.value = P[key] || '';
    el.onchange = () => { P[key] = el.value.trim(); aplicar(key); };
  }
  if (opts.ayuda) { const a = document.createElement('div'); a.className = 'inf'; a.innerHTML = opts.ayuda; wrap.appendChild(a); }
  sec.appendChild(wrap);
  return el;
}
function aplicar(key) {
  if (key === 'nombre' && !P.nombre) P.nombre = 'Tadi';
  calcularMults(); guardar(); pintarTodo();
  if (key === 'nombre') sincronizarAvisos();
}
const HORAS = Array.from({ length: 24 }, (_, i) => i + ':00');
let s = seccion('🪪 Identidad', true);
{ const bE = document.createElement('button'); bE.className = 'bk'; bE.textContent = '🐾 Cambiar de mascota'; bE.onclick = abrirElegir; s.appendChild(bE); }
{
  const w = document.createElement('div');
  w.innerHTML = '<label>Estilo de la mascota</label><select id=selEstilo>' + Object.keys(ESTILOS).map(k => `<option value="${k}">${ESTILOS[k]}</option>`).join('') + '</select>';
  const el = w.querySelector('select'); el.value = P.estilo || 'dibujo';
  el.onchange = () => cambiarEstilo(el.value);
  s.appendChild(w);
}
campo(s, 'nombre', 'text', 'Nombre de la mascota', { max: 12 });
campo(s, 'duenio', 'text', 'Tu nombre (para saludarte)', { max: 12 });
campo(s, 'tipo', 'select', 'Personalidad', { lista: ['Dormilona', 'Glotona', 'Mimosa', 'Gruñona'] });
s = seccion('🔊 Sonido y voz');
campo(s, 'sonidos', 'check', 'Pitidos y sonidos');
campo(s, 'musicaOn', 'check', 'Música al cantar y bailar');
campo(s, 'volPct', 'range', 'Volumen', { min: 0, max: 100, step: 5 });
campo(s, 'voz', 'select', 'Voz de los pitidos', { lista: ['Normal', 'Aguda', 'Grave', 'Robot'] });
campo(s, 'cancionSel', 'select', 'Canción para bailar', { lista: SONG_NOM });
campo(s, 'hablar', 'check', 'Que hable en voz alta (respuestas y avisos)');
campo(s, 'vozTono', 'range', 'Tono de la voz', { min: 0.6, max: 2, step: 0.1 });
campo(s, 'hablaSola', 'check', 'Que diga en voz alta lo que piensa sola');
s = seccion('👀 Ojos (solo para Ojitos)');
campo(s, 'ojoTipo', 'select', 'Estilo', { lista: ['Redondeados', 'Cuadrados', 'Circulares', 'Kawaii', 'Ovalados altos', 'Ovalados anchos', 'Con pestañas', 'Corazones', 'Robot', 'Cíclope', 'Estrellas'] });
campo(s, 'ojoTam', 'select', 'Tamaño', { lista: ['Chicos', 'Medianos', 'Grandes'] });
campo(s, 'ojoSep', 'select', 'Separación', { lista: ['Cerca', 'Normal', 'Lejos'] });
campo(s, 'parpadeo', 'select', 'Parpadeo', { lista: ['Lento', 'Normal', 'Rápido'] });
campo(s, 'guinoFreq', 'select', 'Guiños', { lista: ['Nunca', 'A veces', 'Seguido'] });
campo(s, 'vida', 'select', 'Vida de los ojos (mira, se aburre, hace caras)', { lista: ['Quieta', 'Normal', 'Mucha'] });
campo(s, 'fraseFreq', 'select', 'Cada cuánto dice frases', { lista: ['Nunca', 'A veces', 'Seguido'] });
s = seccion('🌦️ Clima');
{
  const w = document.createElement('div');
  w.innerHTML = `<div class=climaAhora id=climaAhora></div><label>Tu ciudad</label><div class=dos><input id=ciudad maxlength=40 placeholder="Ej: Rosario"><button class=bk id=buscarCiudad style="margin:0;flex:0 0 34%">Buscar</button></div>
    <label class=sw><input type=checkbox id=climaOn> Que el clima de afuera se vea en Tadi (lluvia, sol, frío...)</label>
    <label>Probar un clima</label><select id=climaForzar><option value="">Automático (el de verdad)</option><option value=sol>☀️ Sol</option><option value=nublado>☁️ Nublado</option><option value=lluvia>🌧️ Lluvia</option><option value=tormenta>⛈️ Tormenta</option><option value=nieve>❄️ Nieve</option><option value=calor>🥵 Calor</option><option value=frio>🥶 Frío</option><option value=niebla>🌫️ Niebla</option></select>
    <div class=inf>Usa el pronóstico gratis de open-meteo.com: solo se manda la ciudad, nada tuyo. Además, de noche le da sueño, a la mañana te saluda y el cielo cambia con la hora.</div>`;
  s.appendChild(w);
  $('ciudad').value = P.ciudad || '';
  $('buscarCiudad').onclick = () => { P.ciudad = $('ciudad').value.trim(); guardar(); buscarCiudad(P.ciudad); $('climaAhora').textContent = 'Buscando...'; };
  $('ciudad').onkeydown = e => { if (e.key === 'Enter') $('buscarCiudad').click(); };
  $('climaOn').checked = !!P.climaOn; $('climaOn').onchange = e => { P.climaOn = e.target.checked; guardar(); carasClave = ''; };
  $('climaForzar').value = P.climaForzar || ''; $('climaForzar').onchange = e => { P.climaForzar = e.target.value; guardar(); carasClave = ''; };
}
function uiClima() { const e = $('climaAhora'); if (e) e.textContent = climaTexto(); }
uiClima();
s = seccion('🌙 Horario y dificultad');
campo(s, 'horarioOn', 'check', 'Que duerma de noche');
campo(s, 'dormirDesde', 'select', 'Se duerme a las', { lista: HORAS });
campo(s, 'dormirHasta', 'select', 'Se despierta a las', { lista: HORAS });
campo(s, 'silencioNoche', 'check', 'Silencio total de noche');
campo(s, 'dificultad', 'select', 'Hambre y cansancio', { lista: ['Fácil', 'Normal', 'Difícil'] });
campo(s, 'dificJuegos', 'select', 'Juegos', { lista: ['Fácil', 'Normal', 'Difícil'] });
s = seccion('💬 Frases propias');
['Normal', 'Hambre', 'Sueño', 'Feliz', 'Enojo', 'Solita', 'Enferma'].forEach((n, i) => {
  const w = document.createElement('div');
  w.innerHTML = `<label>Cuando está: ${n}</label><input maxlength=16>`;
  const el = w.querySelector('input'); el.value = P.frases[i];
  el.onchange = () => { P.frases[i] = el.value.slice(0, 16); guardar(); };
  s.appendChild(w);
});
s = seccion('🗑️ Datos');
const bR = document.createElement('button'); bR.className = 'rd'; bR.textContent = 'Reiniciar estadísticas';
bR.onclick = () => { if (!confirm('¿Seguro?')) return; Object.assign(P, { comida: 70, energia: 80, animo: 70, atencion: 60, enojo: 0, afecto: 0, peso: 5, higiene: 100, disciplina: 0, enferma: false, cacas: 0 }); guardar(); pintarTodo(); };
const bN = document.createElement('button'); bN.className = 'rd'; bN.textContent = 'Nueva mascota (borra todo)';
bN.onclick = () => { if (!confirm('Se borra todo y nace una mascota nueva. ¿Seguro?')) return; localStorage.removeItem('tadi'); location.reload(); };
s.appendChild(bR); s.appendChild(bN);

// ---------- elegir mascota ----------
function cambiarEstilo(k) {
  P.estilo = k; guardar(); carasClave = '';
  if ($('selEstilo')) $('selEstilo').value = k;
  precargarEstilo(k, () => { carasClave = ''; if ($('elegir').classList.contains('on')) abrirElegir(); });
  pintarTodo();
}
function abrirElegir() {
  $('estilos').innerHTML = Object.keys(ESTILOS).map(k => `<button data-k="${k}" class="${(P.estilo || 'dibujo') === k ? 'on' : ''}">${ESTILOS[k]}</button>`).join('');
  $('estilos').querySelectorAll('button').forEach(b => b.onclick = () => cambiarEstilo(b.dataset.k));
  if (P.estilo && P.estilo !== 'dibujo') precargarEstilo(P.estilo, () => { });
  const cont = $('especies'); cont.innerHTML = '';
  const ant = P.especie;
  for (const k of ESPECIE_ORDEN.concat(['ojos'])) {
    const b = document.createElement('button'); b.className = 'esp' + (k === ant ? ' on' : '');
    const cvs = document.createElement('canvas'); cvs.width = 240; cvs.height = 180;
    const cc = cvs.getContext('2d');
    if (k === 'ojos') {
      P.especie = 'ojos'; const g = BUF.slice(); dibujar(1e6, M_NORMAL);
      const id = cc.createImageData(128, 64);
      for (let i = 0; i < 8192; i++) { const on = BUF[i]; id.data[i * 4] = on ? 140 : 4; id.data[i * 4 + 1] = on ? 235 : 6; id.data[i * 4 + 2] = on ? 255 : 18; id.data[i * 4 + 3] = 255; }
      const tmp = document.createElement('canvas'); tmp.width = 128; tmp.height = 64; tmp.getContext('2d').putImageData(id, 0, 0);
      cc.fillStyle = '#04060f'; cc.fillRect(0, 0, 240, 180); cc.imageSmoothingEnabled = false; cc.drawImage(tmp, 0, 30, 240, 120);
      BUF.set(g);
    } else {
      P.especie = k; cc.setTransform(240 / CW, 0, 0, 180 / CH, 0, 0);
      const ps = penFin, ea = escAnim; penFin = 0; escAnim = null; dibujarAnimal(cc, 1e6, M_HAPPY, { sinExtras: true }); penFin = ps; escAnim = ea;
    }
    b.appendChild(cvs);
    b.appendChild(document.createTextNode(k === 'ojos' ? '👀 Ojitos (original)' : ESPECIES[k].emoji + ' ' + ESPECIES[k].nombre));
    b.onclick = () => { audioInit(); elegirEspecie(k); };
    cont.appendChild(b);
  }
  P.especie = ant;
  $('elegir').classList.add('on');
}
function elegirEspecie(k) {
  P.especie = k; guardar();
  $('elegir').classList.remove('on');
  document.body.classList.toggle('animal', esAnimal());
  setTimeout(ajustarTele, 30);
  carasClave = ''; actualizarWidget('caras');
  sndFeliz(); anim(M_HAPPY, 2000); escena(1, 2500);
  decir(k === 'ojos' ? 'Hola!' : 'Soy tu ' + ESPECIES[k].nombre.toLowerCase() + '!', 3000);
  pintarTodo();
}

// ---------- bucle ----------
function pintarTodo() { pintarCabecera(); if (tabAct === 'cuidar') pintarCuidar(); if (tabAct === 'jugar') pintarJugar(); }
let tPint = 0, tFr = 0, vivo = true;
function bucle(t) {
  requestAnimationFrame(bucle);
  if (!vivo || t - tFr < 30) return;
  tFr = t;
  paso();
  display();
  dibujarLeds();
  if (!enJuego() && document.body.classList.contains('jugando')) { document.body.classList.remove('jugando'); pintarJugar(); }
  if (t - tPint > 700) { tPint = t; pintarTodo(); }
}
function alVolver() {
  if (vivo) return;
  vivo = true;
  if (esApp() && Android.cancelNeed) Android.cancelNeed();
  const fuera = ponerseAlDia();
  tStats = millis();
  if (fuera > 120 && !P.dormida && !ovlActivo()) { escena(1, 3500); penBuf = ELIGE(11, P_EXTRANE); penFin = millis() + 3500; sndFeliz(); }
  leerNovedades();
  if (P.camOn && esApp()) ponerMirar(true);
  if (P.climaOn && P.climaLat != null && Date.now() - CLIMA.pedido > 20 * 60000) pedirClima();
  guardar(); pintarTodo(); if (tabAct === 'tel') uiTelefono();
}
function alIrse() { if (!vivo) return; guardar(); actualizarWidget(true); programarNecesidad(); vivo = false; BTN.a = BTN.b = false; }
document.addEventListener('visibilitychange', () => { if (document.hidden) alIrse(); else alVolver(); });
window.__onPause = alIrse;
window.__onResume = alVolver;
window.__onBack = function () {
  if (enJuego()) { cancelarTodo(); document.body.classList.remove('jugando'); return true; }
  if (tabAct !== 'cuidar') { irTab('cuidar'); return true; }
  return false;
};
document.body.classList.toggle('animal', esAnimal());
setTimeout(ajustarTele, 50);
if (!P.especie) setTimeout(abrirElegir, 300);
pintarTodo(); pintarRecs();
if (esApp() && Android.pedirPermisos) setTimeout(() => Android.pedirPermisos(), 1500);
sincronizarAvisos();
sincronizarSaludo();
if (P.estilo && P.estilo !== 'dibujo') precargarEstilo(P.estilo);
if (P.climaOn && P.climaLat != null) setTimeout(pedirClima, 2500);
leerNovedades();
setTimeout(() => { actualizarWidget('caras'); if (P.camOn && esApp()) ponerMirar(true); }, 1200);
requestAnimationFrame(bucle);
