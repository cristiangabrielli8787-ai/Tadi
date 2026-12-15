// El mundo de la mascota: estrellas, armario (accesorios y fondos), hora del dia, clima,
// crecimiento visible y los estilos "ilustracion" y "foto" con parpadeo y gestos encima de la imagen.
'use strict';

// ======================= ESTRELLAS =======================
const FX_EST = [];
function diaHoy() { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); }
// cuidado = true: lo de todos los dias (comer, banar...) suma como mucho 20 por dia
function ganarEstrellas(n, cuidado) {
  n = Math.round(n); if (n <= 0) return;
  if (cuidado) {
    const d = diaHoy();
    if (!P.estHoy || P.estHoy.d !== d) P.estHoy = { d, n: 0 };
    if (P.estHoy.n >= 20) return;
    n = Math.min(n, 20 - P.estHoy.n); P.estHoy.n += n;
  }
  P.estrellas = (P.estrellas || 0) + n;
  FX_EST.push({ t: millis(), n });
  if (typeof pintarArmario === 'function') pintarArmario();
}
function fxEstrellas(c, now) {
  for (let i = FX_EST.length - 1; i >= 0; i--) {
    const f = FX_EST[i], k = (now - f.t) / 1600;
    if (k > 1 || k < 0) { FX_EST.splice(i, 1); continue; }
    c.save(); c.globalAlpha = 1 - k * k;
    c.font = 'bold 26px "Trebuchet MS",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = '#3b2618'; c.strokeText('+' + f.n + ' ⭐', 16, 40 - k * 26); c.fillStyle = '#ffd84a'; c.fillText('+' + f.n + ' ⭐', 16, 40 - k * 26);
    c.restore();
  }
}
// se ganan estrellas cuidandola, jugando y con logros
function envolver(nombre, despues) {
  const f = window[nombre]; if (typeof f !== 'function') return;
  window[nombre] = function () { const r = f.apply(this, arguments); try { despues.apply(this, arguments); } catch (e) { } return r; };
}
let tEstMimo = 0;
envolver('puntosPor', n => ganarEstrellas(1 + ci(n | 0, 0, 3)));
envolver('comer', () => ganarEstrellas(1, true));
envolver('banar', () => ganarEstrellas(1, true));
envolver('limpiarTodo', () => ganarEstrellas(1, true));
envolver('darMedicina', () => ganarEstrellas(1, true));
envolver('acariciar', () => { if (millis() - tEstMimo > 120000) { tEstMimo = millis(); ganarEstrellas(1, true); } });
envolver('bailar', () => { P.bailes = (P.bailes || 0) + 1; });

// ======================= ARMARIO =======================
const ACCESORIOS = {
  gorroFiesta: { n: 'Gorrito de fiesta', ic: '🥳', slot: 'cabeza', $: 10 },
  monio: { n: 'Moño', ic: '🎀', slot: 'adorno', $: 8 },
  flor: { n: 'Flor', ic: '🌸', slot: 'adorno', $: 6 },
  anteojos: { n: 'Anteojos', ic: '👓', slot: 'cara', $: 15 },
  lentesSol: { n: 'Lentes de sol', ic: '🕶️', slot: 'cara', $: 20 },
  gorroLana: { n: 'Gorro de lana', ic: '🧶', slot: 'cabeza', $: 12 },
  auriculares: { n: 'Auriculares', ic: '🎧', slot: 'cabeza', $: 20 },
  galera: { n: 'Galera', ic: '🎩', slot: 'cabeza', $: 25 },
  corona: { n: 'Corona', ic: '👑', slot: 'cabeza', $: 40 },
  bufanda: { n: 'Bufanda', ic: '🧣', slot: 'cuello', $: 12, solo: 'dibujo' },
  collar: { n: 'Collar de perlas', ic: '📿', slot: 'cuello', $: 18, solo: 'dibujo' },
};
const FONDOS = {
  '': { n: 'Su color', ic: '🎨', $: 0 },
  jardin: { n: 'Jardín', ic: '🌳', $: 10 },
  cuarto: { n: 'Habitación', ic: '🛋️', $: 12 },
  playa: { n: 'Playa', ic: '🏖️', $: 15 },
  nieve: { n: 'Nieve', ic: '❄️', $: 20 },
  arcoiris: { n: 'Arcoíris', ic: '🌈', $: 25 },
  espacio: { n: 'Espacio', ic: '🚀', $: 30 },
};
function tiene(k) { return k === '' || (P.tengo || []).includes(k); }
function comprar(k, esFondo) {
  const it = esFondo ? FONDOS[k] : ACCESORIOS[k];
  if (!it) return false;
  if (!tiene(k)) {
    if ((P.estrellas || 0) < it.$) { if (typeof toast === 'function') toast('Te faltan ' + (it.$ - (P.estrellas || 0)) + ' ⭐. Ganalas jugando y cuidándola'); return false; }
    if (!confirm('¿Comprar ' + it.n + ' por ' + it.$ + ' ⭐?')) return false;
    P.estrellas -= it.$; P.tengo.push(k);
    sndFeliz(); anim(M_HAPPY, 2000); decir(esFondo ? '¡Qué lindo lugar!' : '¡Me encanta!', 2500);
  }
  if (esFondo) P.fondo = k;
  else P.acc[it.slot] = P.acc[it.slot] === k ? '' : k;     // tocar de nuevo = sacarselo
  guardar();
  if (typeof carasClave !== 'undefined') carasClave = '';
  if (!esFondo && it.solo === 'dibujo' && P.estilo !== 'dibujo' && P.acc[it.slot] === k && typeof toast === 'function') toast('La ' + it.n.toLowerCase() + ' se ve en el estilo Dibujo animado');
  pintarArmario();
  return true;
}
function pintarArmario() {
  const e = document.getElementById('estrellas'); if (!e) return;
  e.textContent = (P.estrellas || 0) + ' ⭐';
  const item = (k, it, puesto, esFondo) => `<button class="arm${puesto ? ' on' : ''}${tiene(k) ? ' mio' : ''}" data-k="${k}" data-f="${esFondo ? 1 : 0}"><i>${it.ic}</i><b>${it.n}</b><small>${puesto ? 'Puesto ✓' : (tiene(k) ? 'Usar' : it.$ + ' ⭐')}</small></button>`;
  document.getElementById('armAcc').innerHTML = Object.keys(ACCESORIOS).map(k => item(k, ACCESORIOS[k], P.acc[ACCESORIOS[k].slot] === k, false)).join('');
  document.getElementById('armFon').innerHTML = Object.keys(FONDOS).map(k => item(k, FONDOS[k], (P.fondo || '') === k, true)).join('');
  document.querySelectorAll('.arm').forEach(b => b.onclick = () => { if (typeof audioInit === 'function') audioInit(); comprar(b.dataset.k, b.dataset.f === '1'); });
}

// ======================= HORA DEL DIA =======================
function momentoDia(h) {
  if (h >= 6 && h < 8) return 'amanecer';
  if (h >= 18 && h < 20) return 'atardecer';
  if (h >= 21 || h < 6) return 'noche';
  return 'dia';
}
let mundoDormAnt = null, tMundo = 0, flashHasta = 0, flashProx = 0;
function mundoTick(now) {
  if (now - tMundo < 1000) return;
  tMundo = now;
  // pedir el clima cada 30 minutos
  if (P.climaOn && P.climaLat != null && Date.now() - CLIMA.pedido > 30 * 60000) pedirClima();
  const tipo = climaTipo();
  if ((tipo === 'lluvia' || tipo === 'tormenta') && !P.climaForzar && !P.vioLluvia) { P.vioLluvia = true; guardar(); }
  // de noche le da sueno un rato antes de dormirse
  const h = horaActual(), d = diaHoy();
  if (P.horarioOn && !P.dormida && h === (P.dormirDesde + 23) % 24 && P._sueno !== d && !ovlActivo()) {
    P._sueno = d; decir('Ya me está dando sueñito...', 3500); anim(M_SLEEPY, 3000);
  }
  // a la manana te saluda cuando se despierta
  if (mundoDormAnt === true && !P.dormida && h >= 5 && h < 12 && P._buenDia !== d) {
    P._buenDia = d;
    luegoSeguro(() => { decir('¡Buen día' + (P.duenio ? ', ' + P.duenio : '') + '!', 3500); anim(M_HAPPY, 2200); sndFeliz(); }, 1200);
  }
  mundoDormAnt = P.dormida;
  // tormenta: relampagos de vez en cuando
  if (tipo === 'tormenta') {
    if (!flashProx) flashProx = now + random(4000, 9000);
    if (now > flashProx) {
      flashProx = now + random(7000, 16000); flashHasta = now + 160;
      if (!P.dormida && !ovlActivo() && random(2) === 0) { anim(M_SURPRISED, 900); tono(90, 200); }
    }
  }
}
function luegoSeguro(fn, ms) { setTimeout(() => { try { fn(); } catch (e) { } }, ms); }
envolver('paso', () => mundoTick(millis()));

// ======================= CLIMA (open-meteo.com, gratis y sin claves) =======================
const CLIMA = { cod: -1, temp: null, dia: 1, t: 0, pedido: 0 };
try { Object.assign(CLIMA, JSON.parse(localStorage.getItem('tadi_clima') || '{}'), { pedido: 0 }); } catch (e) { }
function httpGet(id, url) {
  if (window.Android && Android.httpGet) { Android.httpGet(id, url); return; }
  fetch(url).then(r => r.text().then(t => window.__onHttp({ id, ok: r.ok, txt: t }))).catch(() => window.__onHttp({ id, ok: false, txt: '' }));
}
window.__onHttp = function (o) {
  let j = null;
  try { j = JSON.parse(o.txt); } catch (e) { }
  if (o.id === 'geo') {
    const r = j && j.results && j.results[0];
    if (!r) { if (typeof toast === 'function') toast('No encontré esa ciudad 😅'); return; }
    P.climaLat = r.latitude; P.climaLon = r.longitude;
    P.climaLugar = [r.name, r.admin1, r.country].filter(Boolean).join(', ');
    guardar(); CLIMA.pedido = 0; pedirClima();
    if (typeof uiClima === 'function') uiClima();
  } else if (o.id === 'clima') {
    const cu = j && j.current;
    if (!cu) return;
    CLIMA.cod = cu.weather_code; CLIMA.temp = cu.temperature_2m; CLIMA.dia = cu.is_day; CLIMA.t = Date.now();
    try { localStorage.setItem('tadi_clima', JSON.stringify(CLIMA)); } catch (e) { }
    if (typeof uiClima === 'function') uiClima();
    if (typeof carasClave !== 'undefined') carasClave = '';
  }
};
function buscarCiudad(nombre) {
  nombre = (nombre || '').trim(); if (!nombre) return;
  httpGet('geo', 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&format=json&name=' + encodeURIComponent(nombre));
}
function pedirClima() {
  if (P.climaLat == null) return;
  CLIMA.pedido = Date.now();
  httpGet('clima', 'https://api.open-meteo.com/v1/forecast?latitude=' + P.climaLat + '&longitude=' + P.climaLon + '&current=temperature_2m,weather_code,is_day&timezone=auto');
}
// '' | sol | nublado | lluvia | tormenta | nieve | niebla | calor | frio
function climaTipo() {
  if (P.climaForzar) return P.climaForzar;
  if (!P.climaOn || CLIMA.cod < 0 || Date.now() - CLIMA.t > 3 * 3600000) return '';
  const c = CLIMA.cod, t = CLIMA.temp;
  if (c >= 95) return 'tormenta';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'nieve';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'lluvia';
  if (c === 45 || c === 48) return 'niebla';
  if (t != null && t >= 30) return 'calor';
  if (t != null && t <= 8) return 'frio';
  if (c === 2 || c === 3) return 'nublado';
  return 'sol';
}
function haceFrio() { const t = climaTipo(); return t === 'frio' || t === 'nieve' || (!P.climaForzar && CLIMA.temp != null && CLIMA.temp <= 10 && Date.now() - CLIMA.t < 3 * 3600000); }
function climaFraseId() { const t = climaTipo(); return t === 'lluvia' || t === 'tormenta' ? 7 : (t === 'calor' ? 8 : (t === 'frio' || t === 'nieve' ? 9 : 0)); }
function climaTexto() {
  if (CLIMA.cod < 0) return P.climaLat == null ? 'Elegí tu ciudad para que Tadi sepa el clima' : 'Buscando el clima...';
  const nom = { 0: 'despejado', 1: 'casi despejado', 2: 'algo nublado', 3: 'nublado', 45: 'niebla', 48: 'niebla' };
  const c = CLIMA.cod;
  const txt = nom[c] || (c >= 95 ? 'tormenta' : (c >= 71 && c <= 86 && c !== 80 && c !== 81 && c !== 82 ? 'nieve' : (c >= 51 ? 'lluvia' : '')));
  const ic = { sol: '☀️', nublado: '☁️', lluvia: '🌧️', tormenta: '⛈️', nieve: '❄️', niebla: '🌫️', calor: '🥵', frio: '🥶' }[climaTipo()] || '🌤️';
  return ic + ' ' + Math.round(CLIMA.temp) + '°C, ' + txt + (P.climaLugar ? ' en ' + P.climaLugar.split(',')[0] : '');
}
// cielo segun el clima (atras de la mascota)
function climaCielo(c, now) {
  const t = climaTipo();
  if (t === 'nublado' || t === 'lluvia' || t === 'tormenta' || t === 'nieve') {
    c.fillStyle = t === 'nublado' ? '#8a96a820' : (t === 'nieve' ? '#dfe8f230' : '#1a2a4a55'); c.fillRect(0, 0, CW, CH);
    c.save(); c.globalAlpha = t === 'nublado' ? 0.75 : 0.9;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 113 + now / (60 + i * 9)) % (CW + 160)) - 80, y = 18 + (i % 3) * 22;
      nube(c, x, y, 1 + (i % 2) * 0.3, t === 'nublado' || t === 'nieve' ? '#eef2f7' : '#7d8898');
    }
    c.restore();
  } else if (t === 'calor' || t === 'sol') {
    const g = c.createRadialGradient(360, 30, 4, 360, 30, t === 'calor' ? 200 : 120);
    g.addColorStop(0, t === 'calor' ? '#fff3a0cc' : '#fff7c066'); g.addColorStop(1, '#fff3a000');
    c.fillStyle = g; c.fillRect(0, 0, CW, CH);
    if (t === 'calor') { c.fillStyle = '#ff8a2a14'; c.fillRect(0, 0, CW, CH); }
  } else if (t === 'niebla') { c.fillStyle = '#e8eef355'; c.fillRect(0, 0, CW, CH); }
}
function nube(c, x, y, s, col) {
  c.fillStyle = col;
  for (const [dx, dy, r] of [[0, 8, 18], [18, 0, 22], [40, 6, 18], [22, 12, 20]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
}
// lluvia, nieve y relampagos (adelante de la mascota)
function climaFrente(c, now) {
  const t = climaTipo();
  if (t === 'lluvia' || t === 'tormenta') {
    c.save(); c.strokeStyle = '#cfe6ffaa'; c.lineWidth = 2; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = (i * 89 + (now / 3) * 0.35) % (CW + 40) - 20, y = (i * 47 + now / 2.4) % (CH + 30) - 30;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 16); c.stroke();
    }
    for (let i = 0; i < 6; i++) { const k = ((now / 500 + i * 0.37) % 1); c.globalAlpha = (1 - k) * 0.6; elip(c, (i * 71 + 30) % CW, 292, 4 + k * 14, 1.5 + k * 3, null, '#dff0ff', 0, 1.5); }
    c.restore();
    if (now < flashHasta) { c.fillStyle = '#ffffffcc'; c.fillRect(0, 0, CW, CH); }
  } else if (t === 'nieve') {
    c.save(); c.fillStyle = '#ffffffdd';
    for (let i = 0; i < 40; i++) {
      const y = (i * 37 + now / 28) % (CH + 10) - 5, x = (i * 97 + Math.sin(now / 900 + i) * 14) % CW;
      c.beginPath(); c.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
}
// sol, amanecer, atardecer y noche
function horaCielo(c, now, m, sinCielo) {
  const h = new Date().getHours(), mom = momentoDia(h);
  const noche = mom === 'noche' || m === M_SLEEPING;
  if (P.luzApagada && m === M_SLEEPING) { c.fillStyle = '#05051aee'; c.fillRect(0, 0, CW, CH); return; }
  if (noche) {
    c.fillStyle = '#0a0a3a88'; c.fillRect(0, 0, CW, CH);
    if (!sinCielo) {
      for (let i = 0; i < 14; i++) circ(c, (i * 97) % CW, (i * 53) % 110, 1.5 + (i % 3 === 0 && fl(now / 600 + i) % 2 ? 1 : 0), '#ffffffcc');
      circ(c, 52, 44, 20, '#fff4c2'); circ(c, 62, 38, 18, '#1c1c5a');
    }
  } else if (mom === 'amanecer' || mom === 'atardecer') {
    const g = c.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, mom === 'amanecer' ? '#ffb36a55' : '#ff6a7a55'); g.addColorStop(0.6, mom === 'amanecer' ? '#ffd9a022' : '#ffa04a33'); g.addColorStop(1, '#00000000');
    c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  }
}

// ======================= FONDOS =======================
const fondoCache = {};
function fondoCanvas(id) {
  if (fondoCache[id]) return fondoCache[id];
  const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600;
  const c = cv.getContext('2d'); c.scale(2, 2);
  PINTA_FONDO[id](c);
  return (fondoCache[id] = cv);
}
function semilla(n) { let s = n; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
function grad(c, y0, y1, cols) { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; }
const PINTA_FONDO = {
  jardin(c) {
    c.fillStyle = grad(c, 0, 220, ['#6ec0ff', '#cfeeff']); c.fillRect(0, 0, CW, CH);
    nube(c, 30, 30, 1.2, '#ffffff'); nube(c, 250, 50, 0.9, '#ffffffee');
    c.fillStyle = '#86c96e'; c.beginPath(); c.moveTo(0, 190); c.quadraticCurveTo(110, 130, 230, 185); c.quadraticCurveTo(320, 150, 400, 175); c.lineTo(400, 300); c.lineTo(0, 300); c.fill();
    c.fillStyle = grad(c, 200, 300, ['#6fbf4e', '#4d9a36']); c.fillRect(0, 205, CW, 95);
    for (let x = 6; x < CW; x += 34) { rrect(c, x, 172, 14, 52, 4, '#fdfdf5', '#b9b59a', 1.5); }
    linea(c, [0, 186, 400, 186], '#e9e6d0', 6); linea(c, [0, 208, 400, 208], '#e9e6d0', 6);
    const r = semilla(7);
    for (let i = 0; i < 26; i++) { const x = r() * CW, y = 228 + r() * 66, col = ['#ff6f91', '#ffd84a', '#ffffff', '#b07cff'][i % 4]; for (let k = 0; k < 5; k++) circ(c, x + Math.cos(k * 1.26) * 4, y + Math.sin(k * 1.26) * 4, 3, col); circ(c, x, y, 2.2, '#ffb020'); }
    for (const [x, y, s] of [[40, 214, 1], [370, 222, 1.2]]) { for (const [dx, dy, rr] of [[0, 0, 22], [20, -8, 20], [36, 2, 18]]) circ(c, x + dx * s, y + dy * s, rr * s, '#3f8f34'); }
  },
  cuarto(c) {
    c.fillStyle = '#f7d9b4'; c.fillRect(0, 0, CW, CH);
    for (let x = 0; x < CW; x += 28) { c.fillStyle = '#f2cd9f'; c.fillRect(x, 0, 12, 232); }
    c.fillStyle = grad(c, 228, 300, ['#c08350', '#93603a']); c.fillRect(0, 228, CW, 72);
    for (let y = 240; y < 300; y += 16) linea(c, [0, y, 400, y], '#7e5230', 1.5);
    for (let i = 0; i < 12; i++) linea(c, [(i * 61) % 400, 228 + (i % 4) * 16, (i * 61) % 400, 244 + (i % 4) * 16], '#7e5230', 1.5);
    rrect(c, 0, 222, 400, 8, 2, '#fff2e0');
    elip(c, 200, 276, 170, 26, '#d65a6a', '#a83a4a', 0, 3); elip(c, 200, 276, 140, 18, null, '#ffd0d6', 0, 2);
    rrect(c, 286, 28, 96, 104, 8, '#ffffff', '#b88a5a', 4);         // ventana (el cielo se pinta en vivo)
    rrect(c, 26, 44, 58, 46, 4, '#ffe7a0', '#8a5a2a', 4); corazonC(c, 55, 68, 10, '#ff6f91');
    rrect(c, 22, 172, 34, 40, 6, '#d9774a', '#8a3a1a', 2); for (const [dx, a] of [[-10, -0.5], [0, 0], [10, 0.5]]) { c.save(); c.translate(39 + dx * 0.4, 172); c.rotate(a); elip(c, 0, -20, 8, 22, '#4caa4a', '#2a6a2a', 0, 2); c.restore(); }
  },
  playa(c) {
    c.fillStyle = grad(c, 0, 160, ['#3fb6ff', '#bfeaff']); c.fillRect(0, 0, CW, CH);
    nube(c, 220, 26, 1, '#ffffff');
    c.fillStyle = grad(c, 140, 210, ['#1781cc', '#4ec3e6']); c.fillRect(0, 146, CW, 70);
    c.fillStyle = grad(c, 200, 300, ['#f7e2b0', '#e8c887']); c.beginPath(); c.moveTo(0, 214); c.quadraticCurveTo(200, 196, 400, 216); c.lineTo(400, 300); c.lineTo(0, 300); c.fill();
    c.save(); c.translate(36, 300); c.rotate(-0.12);
    for (let i = 0; i < 9; i++) rrect(c, -8 + i * 0.6, -26 - i * 24, 16, 26, 6, i % 2 ? '#a0703e' : '#8a5e32');
    for (let k = 0; k < 6; k++) { c.save(); c.translate(4, -236); c.rotate(-2.6 + k * 0.62); elip(c, 46, 0, 46, 10, '#3aa04a', '#256a30', 0, 2); c.restore(); }
    c.restore();
    for (const [x, y] of [[300, 262], [350, 284], [230, 290]]) { elip(c, x, y, 9, 7, '#ffb7a0', '#c4705a', 0, 1.5); }
  },
  nieve(c) {
    c.fillStyle = grad(c, 0, 200, ['#9fc0e6', '#e3eef9']); c.fillRect(0, 0, CW, CH);
    c.fillStyle = '#f4f8fc'; c.beginPath(); c.moveTo(0, 170); c.quadraticCurveTo(120, 110, 220, 165); c.quadraticCurveTo(320, 125, 400, 160); c.lineTo(400, 300); c.lineTo(0, 300); c.fill();
    for (const [x, y, s] of [[40, 200, 1.1], [92, 178, 0.8], [330, 186, 1], [376, 210, 1.2]]) {
      rrect(c, x - 5 * s, y, 10 * s, 18 * s, 2, '#6a4a2a');
      for (let k = 0; k < 3; k++) linea(c, [x - (34 - k * 8) * s, y - k * 24 * s, x, y - (40 + k * 24) * s, x + (34 - k * 8) * s, y - k * 24 * s], '#1e5a3a', 2, true, '#2f7a4e');
      for (let k = 0; k < 3; k++) linea(c, [x - (22 - k * 6) * s, y - (k * 24 + 12) * s, x, y - (40 + k * 24) * s, x + (22 - k * 6) * s, y - (k * 24 + 12) * s], null, 0, true, '#ffffffcc');
    }
    c.fillStyle = grad(c, 220, 300, ['#ffffff', '#dfe9f5']); c.beginPath(); c.moveTo(0, 230); c.quadraticCurveTo(200, 206, 400, 232); c.lineTo(400, 300); c.lineTo(0, 300); c.fill();
  },
  arcoiris(c) {
    c.fillStyle = grad(c, 0, 300, ['#ffd3ef', '#d4ecff']); c.fillRect(0, 0, CW, CH);
    const cols = ['#ff5a6e', '#ff9f43', '#ffe14a', '#6cd66c', '#4ab3ff', '#8a6cff'];
    for (let i = 0; i < cols.length; i++) { c.beginPath(); c.arc(200, 320, 270 - i * 16, Math.PI, 0); c.strokeStyle = cols[i]; c.lineWidth = 16; c.stroke(); }
    nube(c, -10, 250, 1.9, '#ffffff'); nube(c, 320, 250, 1.9, '#ffffff');
    const r = semilla(3); for (let i = 0; i < 10; i++) estrellaC(c, r() * CW, r() * 120, 4 + r() * 4, '#fff7b0', 0);
  },
  espacio(c) {
    c.fillStyle = grad(c, 0, 300, ['#07031f', '#2b0f5e']); c.fillRect(0, 0, CW, CH);
    const r = semilla(11); for (let i = 0; i < 90; i++) circ(c, r() * CW, r() * CH, r() * 1.6 + 0.3, '#ffffff' + ['ff', 'cc', '88'][i % 3]);
    const g = c.createRadialGradient(312, 62, 6, 322, 72, 40); g.addColorStop(0, '#ffc6a0'); g.addColorStop(1, '#c0567a'); circ(c, 322, 72, 34, g);
    c.save(); c.translate(322, 72); c.rotate(-0.3); elip(c, 0, 0, 62, 12, null, '#ffe0b0cc', 0, 4); c.restore();
    circ(c, 60, 230, 70, '#5a4a8a'); circ(c, 40, 210, 10, '#4a3a7a'); circ(c, 84, 250, 14, '#4a3a7a');
  },
};
const ANIM_FONDO = {
  cuarto(c, now) {     // por la ventana se ve el cielo de verdad (dia, noche y clima)
    c.save(); c.beginPath(); c.rect(291, 33, 86, 94); c.clip();
    const mom = momentoDia(new Date().getHours()), t = climaTipo();
    const cols = mom === 'noche' ? ['#0c1240', '#2a2a6a'] : (mom === 'atardecer' ? ['#ff8a6a', '#ffd0a0'] : (mom === 'amanecer' ? ['#ffb07a', '#cfe6ff'] : (t === 'lluvia' || t === 'tormenta' ? ['#55657a', '#8a96a8'] : ['#5ab8ff', '#cfeeff'])));
    c.fillStyle = grad(c, 33, 127, cols); c.fillRect(291, 33, 86, 94);
    if (mom === 'noche') { circ(c, 350, 60, 10, '#fff4c2'); for (let i = 0; i < 6; i++) circ(c, 296 + i * 14, 40 + (i * 23) % 70, 1.2, '#fff'); }
    else if (t === 'lluvia' || t === 'tormenta') { c.strokeStyle = '#dbe8ff'; c.lineWidth = 1.5; for (let i = 0; i < 14; i++) { const x = 291 + (i * 19 + now / 20) % 90, y = 33 + (i * 31 + now / 6) % 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 9); c.stroke(); } }
    else if (t === 'nieve') { for (let i = 0; i < 14; i++) circ(c, 291 + (i * 23) % 86, 33 + (i * 17 + now / 30) % 94, 2, '#fff'); }
    else { circ(c, 360, 54, 12, '#fff3a0'); nube(c, 296 + (now / 200) % 60, 90, 0.6, '#ffffff'); }
    c.restore();
    linea(c, [334, 30, 334, 130], '#b88a5a', 4); linea(c, [288, 80, 380, 80], '#b88a5a', 4);
  },
  jardin(c, now) {     // una mariposa
    const x = 200 + Math.sin(now / 1700) * 150, y = 120 + Math.sin(now / 600) * 30, a = Math.abs(Math.sin(now / 90));
    for (const s of [-1, 1]) elip(c, x + s * 6 * a, y, 6 * a + 1, 8, '#ffb020', '#7a4a00', 0, 1);
    linea(c, [x, y - 6, x, y + 6], '#3b2618', 2);
  },
  playa(c, now) {
    c.save(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 3; c.beginPath();
    for (let x = 0; x <= CW; x += 8) c.lineTo(x, 206 + Math.sin(x / 26 + now / 500) * 3);
    c.stroke(); c.restore();
  },
  espacio(c, now) {
    const k = (now % 9000) / 900;
    if (k < 1) { c.save(); c.globalAlpha = 1 - k; linea(c, [380 - k * 260, 20 + k * 80, 400 - k * 260, 14 + k * 80], '#ffffff', 2.5); c.restore(); }
  },
  nieve(c, now) { for (let i = 0; i < 16; i++) circ(c, (i * 53 + Math.sin(now / 1000 + i) * 8) % CW, (i * 41 + now / 40) % CH, 1.5, '#ffffffcc'); },
};

// el fondo nuevo: lugar elegido + clima + hora del dia (reemplaza al de cartoon.js)
function fondoColor(c, now, sp) {
  const g = c.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, sp.fondo[0]); g.addColorStop(1, sp.fondo[1]);
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  const rg = c.createRadialGradient(200, 150, 20, 200, 150, 220); rg.addColorStop(0, '#ffffff55'); rg.addColorStop(1, '#ffffff00');
  c.fillStyle = rg; c.fillRect(0, 0, CW, CH);
  c.save(); c.globalAlpha = 0.18; for (let i = 0; i < 9; i++) circ(c, (i * 131 + now / 90) % (CW + 60) - 30, 30 + (i * 77) % 230, 10 + (i % 4) * 7, '#ffffff'); c.restore();
}
fondoC = function (c, now, m, sp) {
  const f = P.fondo && FONDOS[P.fondo] && PINTA_FONDO[P.fondo] ? P.fondo : '';
  if (f) { c.drawImage(fondoCanvas(f), 0, 0, CW, CH); if (ANIM_FONDO[f]) ANIM_FONDO[f](c, now); }
  else if (usaImagen()) { const o = imgDe(P.estilo, P.especie); c.drawImage(o.fondo, 0, 0, CW, CH); }
  else fondoColor(c, now, sp);
  if (!f && P.especie === 'ajolote') for (let i = 0; i < 6; i++) { const y = CH - ((now / 25 + i * 60) % (CH + 20)); circ(c, 30 + i * 64 + Math.sin(now / 400 + i) * 6, y, 5 + i % 3 * 2, '#ffffff33', '#ffffff99', 1.5); }
  if (f !== 'cuarto' && f !== 'espacio') climaCielo(c, now);
  horaCielo(c, now, m, f === 'espacio' || f === 'cuarto');
};

// ======================= ACCESORIOS (dibujados) =======================
function accPuesto(slot) { const k = P.acc && P.acc[slot]; return k && ACCESORIOS[k] && tiene(k) ? k : ''; }
// a = { x, y, w, ang } arriba de la cabeza; ojos = [[x, y, r]]; cuello = { x, y, w } o null
function dibujarAccesorios(c, a, ojos, cuello, now, m) {
  const t = climaTipo(), dorm = m === M_SLEEPING;
  let cab = accPuesto('cabeza'), cara = accPuesto('cara'), ador = accPuesto('adorno'), cue = accPuesto('cuello');
  if (!cab && typeof bailandoMusica === 'function' && bailandoMusica()) cab = 'auriculares';
  if (haceFrio()) { if (!cue && cuello) cue = 'bufanda'; if (!cab && !cuello) cab = 'gorroLana'; }
  if (cue && cuello && (cue !== 'bufanda' || true)) ACC_DIB[cue](c, cuello.x, cuello.y, cuello.w, now);
  if (cara && !dorm) ACC_DIB[cara](c, ojos, a, now);
  c.save(); c.translate(a.x, a.y); c.rotate(a.ang || 0);
  if (cab) ACC_DIB[cab](c, a.w, now);
  if (ador) ACC_DIB[ador](c, a.w, now);
  if ((t === 'lluvia' || t === 'tormenta') && !dorm) ACC_DIB.paraguas(c, a.w, now);
  c.restore();
}
function lentes(c, ojos, a, oscuro) {
  if (!ojos || !ojos.length) return;
  const col = oscuro ? '#111' : '#3b2a20';
  if (ojos.length === 1) {       // un solo ojo a la vista: monoculo
    const [x, y, r] = ojos[0], R = r * 1.45;
    circ(c, x, y, R, oscuro ? '#111a' : '#bfe6ff33', col, Math.max(2, r * 0.18));
    curva(c, x + R * 0.7, y + R * 0.7, x + R * 1.2, y + R * 2.2, x + R * 0.6, y + R * 3.4, '#c9a227', 2);
    elip(c, x - R * 0.35, y - R * 0.4, R * 0.25, R * 0.14, '#ffffff88');
    return;
  }
  const [a1, b1] = ojos[0][0] < ojos[1][0] ? ojos : [ojos[1], ojos[0]];
  const ang = Math.atan2(b1[1] - a1[1], b1[0] - a1[0]);
  for (const [x, y, r] of [a1, b1]) {
    const R = r * 1.4;
    c.save(); c.translate(x, y); c.rotate(ang);
    if (oscuro) { rrect(c, -R * 1.1, -R * 0.8, R * 2.2, R * 1.6, R * 0.6, '#14141c', '#000', Math.max(2, r * 0.16)); linea(c, [-R * 0.7, -R * 0.4, -R * 0.2, -R * 0.55], '#ffffff66', Math.max(2, r * 0.12)); }
    else { circ(c, 0, 0, R, '#bfe6ff2a', col, Math.max(2, r * 0.17)); elip(c, -R * 0.35, -R * 0.4, R * 0.25, R * 0.14, '#ffffff88'); }
    c.restore();
  }
  const ra = a1[2] * 1.4, rb = b1[2] * 1.4;
  const p1x = a1[0] + Math.cos(ang) * ra * (oscuro ? 1.1 : 1), p1y = a1[1] + Math.sin(ang) * ra;
  const p2x = b1[0] - Math.cos(ang) * rb * (oscuro ? 1.1 : 1), p2y = b1[1] - Math.sin(ang) * rb;
  curva(c, p1x, p1y, (p1x + p2x) / 2, (p1y + p2y) / 2 - ra * 0.3, p2x, p2y, col, Math.max(2, a1[2] * 0.17));
}
const ACC_DIB = {
  gorroFiesta(c, u, now) {
    c.beginPath(); c.moveTo(-u * 0.22, 0); c.lineTo(u * 0.03, -u * 0.58); c.lineTo(u * 0.22, 0); c.closePath();
    const g = c.createLinearGradient(-u * 0.2, 0, u * 0.2, -u * 0.5); g.addColorStop(0, '#ff4f9a'); g.addColorStop(1, '#8a5cff'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); for (let k = -4; k < 6; k++) linea(c, [-u * 0.4, -k * u * 0.12, u * 0.4, -k * u * 0.12 - u * 0.2], '#ffd84a', u * 0.035); c.restore();
    c.strokeStyle = '#4a1a5a'; c.lineWidth = 2.5; c.stroke();
    for (let k = 0; k < 7; k++) circ(c, u * 0.03 + Math.cos(k * 0.9 + now / 300) * u * 0.04, -u * 0.6 + Math.sin(k * 0.9) * u * 0.04, u * 0.035, k % 2 ? '#ffffff' : '#ffd84a');
  },
  gorroLana(c, u) {
    c.beginPath(); c.ellipse(0, -u * 0.02, u * 0.36, u * 0.32, 0, Math.PI, 0); c.closePath();
    c.fillStyle = gradPiel(c, 0, -u * 0.12, u * 0.36, '#e0413a'); c.fill(); c.strokeStyle = '#7a1a14'; c.lineWidth = 2.5; c.stroke();
    for (let k = -3; k <= 3; k++) curva(c, k * u * 0.09, -u * 0.04, k * u * 0.07, -u * 0.18, k * u * 0.04, -u * 0.3, '#ffffff55', 2);
    rrect(c, -u * 0.39, -u * 0.08, u * 0.78, u * 0.14, u * 0.06, '#f6f1e8', '#9a8a7a', 2);
    for (let k = -8; k <= 8; k++) linea(c, [k * u * 0.044, -u * 0.06, k * u * 0.044, u * 0.04], '#d8cfc2', 1.5);
    peludo(c, 0, -u * 0.36, u * 0.1, u * 0.1, '#f6f1e8', { tufo: 0.08, textura: false, lw: 1.5, borde: '#9a8a7a' });
  },
  corona(c, u) {
    const w = u * 0.26, h = u * 0.24;
    c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -h * 0.55); c.lineTo(-w * 0.55, -h * 0.2); c.lineTo(-w * 0.28, -h); c.lineTo(0, -h * 0.3); c.lineTo(w * 0.28, -h); c.lineTo(w * 0.55, -h * 0.2); c.lineTo(w, -h * 0.55); c.lineTo(w, 0); c.closePath();
    const g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#fff3a0'); g.addColorStop(1, '#e0a400'); c.fillStyle = g; c.fill(); c.strokeStyle = '#8a5a00'; c.lineWidth = 2.5; c.stroke();
    for (const [x, col] of [[-w * 0.55, '#ff3d6e'], [0, '#2bb3ff'], [w * 0.55, '#3ddc84']]) circ(c, x, -h * 0.16, u * 0.03, col, '#6a4a00', 1.5);
    for (const x of [-w * 0.28, w * 0.28]) circ(c, x, -h, u * 0.025, '#fff', '#8a5a00', 1.5);
  },
  galera(c, u) {
    elip(c, 0, 0, u * 0.36, u * 0.07, '#1d1a24', '#000', 0, 2);
    rrect(c, -u * 0.2, -u * 0.42, u * 0.4, u * 0.42, 4, '#26222e', '#000', 2);
    c.fillStyle = '#c62828'; c.fillRect(-u * 0.2, -u * 0.12, u * 0.4, u * 0.08);
    elip(c, 0, -u * 0.42, u * 0.2, u * 0.04, '#36303f', '#000', 0, 2);
    linea(c, [-u * 0.13, -u * 0.38, -u * 0.13, -u * 0.18], '#ffffff33', 4);
  },
  auriculares(c, u) {
    c.beginPath(); c.arc(0, u * 0.3, u * 0.47, Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = '#2a2a3a'; c.lineWidth = u * 0.07; c.lineCap = 'round'; c.stroke();
    c.strokeStyle = '#ff4f9a'; c.lineWidth = u * 0.03; c.stroke();
    for (const s of [-1, 1]) { rrect(c, s * u * 0.47 - u * 0.08, u * 0.18, u * 0.16, u * 0.24, u * 0.06, '#ff4f9a', '#2a2a3a', 2.5); elip(c, s * u * 0.47, u * 0.3, u * 0.04, u * 0.08, '#ffffff55'); }
  },
  monio(c, u) {
    c.save(); c.translate(u * 0.3, u * 0.08); c.rotate(0.3);
    const s = u * 0.12;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(d * s * 1.6, -s * 1.1, d * s * 1.5, 0); c.quadraticCurveTo(d * s * 1.6, s * 1.1, 0, 0); c.fillStyle = '#ff3d7a'; c.fill(); c.strokeStyle = '#8a1040'; c.lineWidth = 2; c.stroke(); }
    circ(c, 0, 0, s * 0.35, '#ff7aa8', '#8a1040', 2);
    c.restore();
  },
  flor(c, u, now) {
    c.save(); c.translate(-u * 0.3, u * 0.06); c.rotate(now / 4000);
    const s = u * 0.06;
    for (let k = 0; k < 5; k++) circ(c, Math.cos(k * 1.257) * s, Math.sin(k * 1.257) * s, s * 0.85, '#ffb3d1', '#c4507a', 1.5);
    circ(c, 0, 0, s * 0.6, '#ffd84a', '#c48a00', 1.5);
    c.restore();
  },
  anteojos(c, ojos, a) { lentes(c, ojos, a, false); },
  lentesSol(c, ojos, a) { lentes(c, ojos, a, true); },
  bufanda(c, x, y, w, now) {
    c.save(); c.translate(x, y);
    rrect(c, -w * 0.5, -w * 0.07, w, w * 0.15, w * 0.07, '#e0413a', '#7a1a14', 2.5);
    c.save(); c.beginPath(); c.rect(-w * 0.5, -w * 0.08, w, w * 0.17); c.clip(); for (let k = -6; k <= 6; k++) linea(c, [k * w * 0.09, -w * 0.08, k * w * 0.09 + w * 0.05, w * 0.09], '#ffffffaa', w * 0.025); c.restore();
    c.save(); c.translate(w * 0.22, w * 0.04); c.rotate(0.12 + Math.sin(now / 700) * 0.05);
    rrect(c, -w * 0.06, 0, w * 0.12, w * 0.3, 6, '#e0413a', '#7a1a14', 2.5);
    for (let k = -2; k <= 2; k++) linea(c, [k * w * 0.02, w * 0.3, k * w * 0.025, w * 0.36], '#e0413a', 3);
    c.restore(); c.restore();
  },
  collar(c, x, y, w) {
    for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.1 + 0.8 * k / 12); circ(c, x + Math.cos(a) * w * 0.42, y - w * 0.12 + Math.sin(a) * w * 0.16, w * 0.028, '#fbf6ee', '#b8a890', 1.2); }
  },
  paraguas(c, u, now) {
    c.save(); c.translate(u * 0.12, -u * 0.42); c.rotate(-0.12 + Math.sin(now / 900) * 0.04);
    const R = u * 0.55;
    linea(c, [0, 0, 0, u * 0.8], '#5a4a3a', 4); curva(c, 0, u * 0.8, u * 0.02, u * 0.91, u * 0.1, u * 0.85, '#5a4a3a', 4);
    const cols = ['#ff4f6e', '#ffd84a', '#2bb3ff', '#6cd66c'];
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(0, -R * 0.05); c.arc(0, R * 0.25, R, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4);
      c.quadraticCurveTo(Math.cos(Math.PI + (i + 0.5) * Math.PI / 4) * R * 0.85, R * 0.25 + Math.sin(Math.PI + (i + 0.5) * Math.PI / 4) * R * 0.6, Math.cos(Math.PI + i * Math.PI / 4) * R, R * 0.25 + Math.sin(Math.PI + i * Math.PI / 4) * R);
      c.closePath(); c.fillStyle = cols[i]; c.fill(); c.strokeStyle = '#3b2618'; c.lineWidth = 2; c.stroke();
    }
    circ(c, 0, R * 0.25 - R, 4, '#3b2618');
    c.restore();
  },
};
// cabeza de cada mascota en caricatura: [centro y, radio x, radio y]
const CAB = { perro: [150, 120, 104], gato: [152, 120, 100], conejo: [162, 112, 98], cobayo: [158, 128, 104], cacatua: [156, 112, 104], hamster: [154, 122, 104], huron: [156, 108, 108], erizo: [178, 98, 86], gecko: [160, 130, 96], ajolote: [160, 134, 96], brasa: [148, 122, 100], escarcha: [148, 122, 100], musgo: [148, 122, 100], lavanda: [148, 122, 100], sol: [148, 122, 100], marea: [148, 122, 100] };
function accCartoon(c, now, m, sp, r) {
  const k = CAB[P.especie] || CAB.perro;
  const top = { x: 200, y: P.especie === 'erizo' ? 62 : k[0] - k[1] * 0.0 - k[2] * 0.9, w: k[1] * 0.95, ang: 0 };
  const ojos = [[200 - sp.ojo.x, sp.ojo.y, r], [200 + sp.ojo.x, sp.ojo.y, r]];
  dibujarAccesorios(c, top, ojos, { x: 200, y: k[0] + k[2] * 0.93, w: k[1] * 1.5 }, now, m);
}
function hayCabeza() { const t = climaTipo(); return !!accPuesto('cabeza') || t === 'lluvia' || t === 'tormenta' || (typeof bailandoMusica === 'function' && bailandoMusica()) || haceFrio(); }
function escalaEtapa() { return [0.82, 0.92, 1][etapa] || 1; }

// ======================= ESTILOS ILUSTRACION Y FOTO =======================
// posiciones de los ojos (x, y, radio, color del parpado, de donde copiar el pelo) y de la cabeza (x, y, ancho, angulo), en fraccion de la imagen
const IMG_DATOS = {"ilus":{"perro":{"ojos":[[0.3463,0.4123,0.092,"#f4a440",[1.92,-1.61]],[0.7313,0.2812,0.0805,"#e58923",[-2.5,-0.0]]],"top":[0.515,0.155,0.5,-0.3],"w":696,"h":832},"gato":{"ojos":[[0.3395,0.4453,0.0984,"#af9183",[2.35,-0.86]],[0.7027,0.5409,0.105,"#bfa08a",[-1.25,2.17]]],"top":[0.544,0.219,0.5,0.25],"w":676,"h":832},"conejo":{"ojos":[[0.3667,0.5355,0.0803,"#eacaa9",[1.25,-2.17]],[0.7652,0.4868,0.0818,"#d0aa67",[-1.65,-2.86]]],"top":[0.5,0.298,0.441,-0.08],"w":660,"h":832},"cobayo":{"ojos":[[0.3731,0.4189,0.0764,"#ac570b",[-2.53,2.12]],[0.7678,0.3792,0.0675,"#912d10",[0.43,-2.46]]],"top":[0.515,0.19,0.588,-0.08],"w":674,"h":832},"cacatua":{"ojos":[[0.5095,0.4579,0.0909,"#f6db59",[2.35,-0.86]]],"top":[0.485,0.321,0.441,0.1],"w":682,"h":832},"hamster":{"ojos":[[0.3976,0.3831,0.0688,"#f1a23f",[2.53,-2.12]],[0.75,0.3489,0.0695,"#f4a954",[-1.45,-2.51]]],"top":[0.5,0.131,0.529,-0.05],"w":698,"h":804},"huron":{"ojos":[[0.4263,0.4117,0.0826,"#806158",[2.35,-0.86]],[0.8156,0.301,0.0752,"#56423b",[-2.4,-0.6]]],"top":[0.515,0.095,0.5,-0.3],"w":678,"h":804},"erizo":{"ojos":[[0.4417,0.5367,0.0705,"#f1d4b6",[2.53,-2.12]],[0.7992,0.4925,0.0682,"#f5ddc2",[-3.1,-1.13]]],"top":[0.515,0.143,0.5,-0.05],"w":660,"h":804},"gecko":{"ojos":[[0.3412,0.3626,0.1365,"#9a8cab",[1.92,-1.61]],[0.8175,0.2121,0.1165,"#1b6a9a",[-3.3,-0.0]]],"top":[0.676,0.107,0.471,-0.35],"w":674,"h":804},"ajolote":{"ojos":[[0.3254,0.5174,0.0661,"#fdced1",[2.35,-0.86]],[0.7572,0.4465,0.0647,"#f9c3d3",[-2.35,-0.86]]],"top":[0.5,0.262,0.5,-0.1],"w":696,"h":804}},"foto":{"perro":{"ojos":[[0.3024,0.34,0.056,"#a57954",[-2.35,-0.86]],[0.7117,0.2594,0.0524,"#e5ba96",[0.43,-2.46]]],"top":[0.485,0.071,0.559,-0.15],"w":678,"h":850},"gato":{"ojos":[[0.3827,0.4133,0.0663,"#847b77",[-1.25,-2.17]],[0.672,0.5263,0.0918,"#867a72",[1.92,-1.61]]],"top":[0.603,0.238,0.412,0.4],"w":686,"h":854},"conejo":{"ojos":[[0.7493,0.4895,0.0297,"#c8ac9f",[-0.43,-2.46]]],"top":[0.5,0.238,0.5,0],"w":674,"h":854},"cobayo":{"ojos":[[0.3396,0.3797,0.044,"#704420",[-0.43,-2.46]],[0.7455,0.3885,0.0448,"#8a5830",[0.5,-2.86]]],"top":[0.515,0.202,0.618,0],"w":670,"h":852},"cacatua":{"ojos":[[0.522,0.3953,0.044,"#c4c0aa",[-0.43,-2.46]]],"top":[0.485,0.286,0.441,0.1],"w":682,"h":850},"hamster":{"ojos":[[0.3665,0.3615,0.0538,"#a9744d",[0.43,-2.46]],[0.722,0.3813,0.0575,"#c8946e",[0.43,-2.46]]],"top":[0.5,0.107,0.588,0],"w":678,"h":834},"huron":{"ojos":[[0.4159,0.4574,0.0504,"#77635b",[2.73,-0.99]],[0.7887,0.292,0.0475,"#cfc7c4",[-1.45,-2.51]]],"top":[0.529,0.06,0.529,-0.3],"w":684,"h":834},"erizo":{"ojos":[[0.4293,0.5521,0.035,"#5a3e2d",[2.5,-0.0]],[0.8192,0.523,0.0327,"#806354",[-2.5,-0.0]]],"top":[0.5,0.095,0.559,0],"w":672,"h":826},"gecko":{"ojos":[[0.3219,0.3892,0.0786,"#bb9667",[3.1,-1.13]],[0.753,0.2597,0.0756,"#2d2418",[1.65,-2.86]]],"top":[0.618,0.226,0.471,-0.2],"w":668,"h":826},"ajolote":{"ojos":[[0.2698,0.465,0.044,"#ccb1c1",[1.45,-2.51]],[0.7669,0.4716,0.0447,"#dfccd5",[0.43,-2.46]]],"top":[0.515,0.238,0.618,0],"w":682,"h":828}}};
const ESTILOS = { dibujo: 'Dibujo animado', ilus: 'Ilustración', foto: 'Foto' };
const IMGS = {};
function imgDe(estilo, esp) {
  const k = estilo + '_' + esp;
  let o = IMGS[k];
  if (!o) {
    o = IMGS[k] = { img: new Image(), ok: false, suave: null, fondo: null, cbs: [] };
    o.img.onload = () => {
      try { prepararImg(o); o.ok = true; } catch (e) { }
      if (estilo === P.estilo && esp === P.especie && typeof carasClave !== 'undefined') carasClave = '';
      o.cbs.forEach(f => f()); o.cbs = [];
    };
    cargarEstilo(estilo, () => { if (window.IMG_B64 && IMG_B64[k]) o.img.src = IMG_B64[k]; });
  }
  return o;
}
// las imagenes van dentro de un .js como data: (si no, el canvas queda "manchado" y no se puede exportar al widget)
const ESTILO_JS = {};
function cargarEstilo(estilo, cb) {
  let e = ESTILO_JS[estilo];
  if (e && e.ok) { cb(); return; }
  if (!e) {
    e = ESTILO_JS[estilo] = { ok: false, cbs: [] };
    const sc = document.createElement('script'); sc.src = 'img/' + estilo + '.js';
    sc.onload = () => { e.ok = true; e.cbs.forEach(f => f()); e.cbs = []; };
    document.head.appendChild(sc);
  }
  e.cbs.push(cb);
}
function precargarEstilo(estilo, cb) {
  if (estilo === 'dibujo') { cb && cb(); return; }
  let falta = 0;
  for (const e of ESPECIE_ORDEN.filter(e => IMG_DATOS[estilo] && IMG_DATOS[estilo][e])) { const o = imgDe(estilo, e); if (!o.ok) { falta++; o.cbs.push(() => { if (--falta === 0 && cb) cb(); }); } }
  if (!falta && cb) cb();
}
// bordes suaves a los costados y arriba, y un fondo borroso para rellenar
function prepararImg(o) {
  const im = o.img, W = im.naturalWidth, H = im.naturalHeight;
  const s = document.createElement('canvas'); s.width = W; s.height = H;
  const c = s.getContext('2d');
  c.drawImage(im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.13, 'rgba(0,0,0,1)'); g.addColorStop(0.87, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const g2 = c.createLinearGradient(0, 0, 0, H); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.1, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = g2; c.fillRect(0, 0, W, H);
  o.suave = s;
  // fondo: los bordes de la imagen estirados hacia los costados y desenfocados, para que no se note el corte
  const t = document.createElement('canvas'); t.width = 200; t.height = 150;
  const tc = t.getContext('2d');
  const ph = 150 * 0.9, pw = ph * W / H, px = (200 - pw) / 2, py = 150 - ph;
  const tira = Math.round(W * 0.05);
  tc.drawImage(im, 0, 0, tira, H, 0, py - 20, px + 4, ph + 20);
  tc.drawImage(im, W - tira, 0, tira, H, px + pw - 4, py - 20, 200 - (px + pw) + 4, ph + 20);
  tc.drawImage(im, 0, 0, W, Math.round(H * 0.05), 0, 0, 200, py + 6);
  tc.drawImage(im, px, py, pw, ph);
  const chico = document.createElement('canvas'); chico.width = 20; chico.height = 15;     // achicar mucho = desenfoque fuerte y barato
  const cc = chico.getContext('2d'); cc.imageSmoothingQuality = 'high'; cc.drawImage(t, 0, 0, 20, 15);
  const f = document.createElement('canvas'); f.width = 200; f.height = 150;
  const fc = f.getContext('2d'); fc.imageSmoothingQuality = 'high';
  try { fc.filter = 'blur(4px)'; } catch (e) { }
  fc.drawImage(chico, -10, -10, 220, 170);
  fc.filter = 'none'; fc.fillStyle = 'rgba(0,0,0,0.10)'; fc.fillRect(0, 0, f.width, f.height);
  o.fondo = f;
}
function usaImagen() {
  if (!P.estilo || P.estilo === 'dibujo' || !IMG_DATOS[P.estilo] || !IMG_DATOS[P.estilo][P.especie]) return false;
  return imgDe(P.estilo, P.especie).ok;
}
// parpado de piel encima del ojo pintado. k: 0 abierto .. 1 cerrado
function parpadoImg(c, ex, ey, er, col, k, tipo, ang, clon, dir) {
  const rx = er * 1.25, ry = er * 1.35, os = clon ? 'rgba(26,16,16,0.75)' : '#2a1810';
  if (k > 0.02) {
    c.save(); c.beginPath(); c.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); c.clip();
    c.translate(ex, ey); c.rotate(ang || 0);
    const h = (ry * 2 + 4) * Math.min(1, k);
    c.beginPath(); c.rect(-rx - 6, -ry - 4, rx * 2 + 12, h + 2); c.clip();     // la parte tapada por el parpado
    const g = c.createLinearGradient(0, -ry - 2, 0, -ry - 2 + h);
    if (clon) {           // en fotos: un pedacito del pelo de arriba del ojo (queda real)
      c.rotate(-(ang || 0)); c.translate(-ex, -ey);
      const ox = (dir ? dir[0] : 0) * er, oy = (dir ? dir[1] : -2.7) * er, bx = ex - rx - 6, by = ey - ry - 6, bw = rx * 2 + 12, bh = ry * 2 + 12;
      c.drawImage(clon.img, clon.sx(bx + ox), clon.sy(by + oy), clon.sw(bw), clon.sh(bh), bx, by, bw, bh);
      c.translate(ex, ey); c.rotate(ang || 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,10,0.28)');
    } else { g.addColorStop(0, tono2(col, 0.06)); g.addColorStop(1, tono2(col, -0.14)); }
    c.fillStyle = g; c.fillRect(-rx - 6, -ry - 4, rx * 2 + 12, h + 2);
    if (k < 0.97) {      // borde del parpado con pestanas
      const y = -ry - 2 + h, w = rx * Math.sqrt(Math.max(0, 1 - (y / ry) * (y / ry)));
      c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + er * 0.18, w, y);
      c.strokeStyle = os; c.lineWidth = Math.max(1.8, er * (clon ? 0.1 : 0.13)); c.lineCap = 'round'; c.stroke();
    }
    c.restore();
    if (!clon) { c.save(); c.globalAlpha = 0.5; elip(c, ex, ey, rx, ry, null, col, 0, 2.5); c.restore(); }
  }
  const lw = clon ? Math.max(1.5, er * 0.1) : Math.max(2, er * 0.16);
  if (tipo === 'dormido' || tipo === 'parpadeo') { c.beginPath(); c.arc(ex, ey - er * 0.35, er * 0.85, Math.PI * 0.18, Math.PI * 0.82); c.strokeStyle = os; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); }
  else if (tipo === 'feliz') { c.beginPath(); c.arc(ex, ey + er * 0.45, er * 0.85, Math.PI * 1.15, Math.PI * 1.85); c.strokeStyle = os; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); }
  else if (tipo === 'apretado') linea(c, [ex - er * 0.7, ey - er * 0.5, ex + er * 0.4, ey, ex - er * 0.7, ey + er * 0.5], os, lw);
  else if (tipo === 'x') { linea(c, [ex - er * 0.5, ey - er * 0.5, ex + er * 0.5, ey + er * 0.5], os, lw); linea(c, [ex - er * 0.5, ey + er * 0.5, ex + er * 0.5, ey - er * 0.5], os, lw); }
}
// la mascota en imagen: respira, parpadea, se mueve, se sonroja, llora, se duerme... y lleva accesorios
function pintarImagen(c, now, m, v) {
  const o = imgDe(P.estilo, P.especie), d = IMG_DATOS[P.estilo][P.especie];
  const foto = P.estilo === 'foto';
  const eg = escalaEtapa();
  const dispH = CH * 0.9 * eg, dispW = dispH * d.w / d.h;
  const resp = 1 + Math.sin(now / 1900) * 0.012;
  c.save(); c.globalAlpha = 0.22; elip(c, 200 + v.dx * 0.5, CH - 6, dispW * 0.42, 10, '#000'); c.restore();
  c.save();
  c.translate(200 + v.dx + v.pxv * 3, CH + 16 + v.dy);
  c.rotate(v.rot * 0.7);
  c.scale(resp * (v.sx || 1) * (v.esc || 1), resp * v.estira * (v.esc || 1));
  c.drawImage(o.suave, -dispW / 2, -dispH, dispW, dispH);
  const X = fx => -dispW / 2 + fx * dispW, Y = fy => -dispH + fy * dispH;
  const ojos = d.ojos.map(e => [X(e[0]), Y(e[1]), e[2] * dispW, e[3], e[4]]);
  // tinte (enojada, enferma) solo sobre la mascota
  if (v.tinte) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = v.tinte; c.fillRect(-dispW, -dispH - 20, dispW * 2, dispH + 40); c.restore(); }
  // mejillas
  if (v.mejillas && m !== M_ANGRY && m !== M_SICK) for (const [ex, ey, er] of ojos) {
    const lado = ex < 0 ? -1 : 1, mx = ex + lado * er * 0.5, my = ey + er * 1.9;
    const g = c.createRadialGradient(mx, my, 1, mx, my, er * 1.3); g.addColorStop(0, foto ? '#ff6a8a55' : '#ff6a8a99'); g.addColorStop(1, '#ff6a8a00');
    elip(c, mx, my, er * 1.3, er * 0.85, g);
  }
  // ojos
  // en fotos no se dibujan ojos de corazon/estrella/plata (quedan raros): se cambian por algo alrededor
  const simb = !foto && ['corazon', 'estrella', 'espiral', 'dinero'].includes(v.vOjo);
  let tipo = { cerrado: 'dormido', feliz: 'feliz', contento: 'feliz', apretado: 'apretado', x: 'x' }[v.vOjo] || '';
  if (foto && v.vOjo === 'x') tipo = 'dormido';
  const im = o.img, clon = { img: im, sx: x => (x + dispW / 2) / dispW * im.naturalWidth, sy: y => Math.max(0, (y + dispH) / dispH * im.naturalHeight), sw: w => w / dispW * im.naturalWidth, sh: h => h / dispH * im.naturalHeight };
  ojos.forEach(([ex, ey, er, col, dir], i) => {
    const lado = ex < 0 ? -1 : 1;
    let t = tipo;
    if (lado === 1 && v.guino && !t) t = 'feliz';
    let k = v.parpado || 0;
    if (v.abierto < 0.5 && !t) { k = 1; t = 'parpadeo'; }
    if (t || simb) k = 1;
    parpadoImg(c, ex, ey, er, col, k, simb ? '' : t, (v.angulo || 0) * -lado, clon, dir);
    if (simb) ojoC(c, ex, ey, er * 1.05, ESPECIES[P.especie] || ESPECIES.perro, v.vOjo, { t: now - escIni, lado, abierto: 1, px: 0, py: 0 });
    else if (!t && k < 0.5 && (v.brillo || v.vOjo === 'suplica')) { estrellaC(c, ex + er * 0.35, ey - er * 0.4, er * 0.28, '#ffffff', now / 500); }
  });
  // lagrimas, gotitas y vapor
  const [e0x, e0y, e0r] = ojos[0];
  if (v.triste) { const ty = e0y + e0r * 1.3 + ((now - escIni) / 30) % (e0r * 4); elip(c, e0x + e0r * 0.3, ty, Math.max(4, e0r * 0.22), Math.max(6, e0r * 0.32), '#9fe2ff', '#4a8ab0', 0, 2); }
  const t0 = d.top, top = { x: X(t0[0]), y: Y(t0[1]), w: t0[2] * dispW, ang: t0[3] };
  if (m === M_SICK || (P.enferma && m === M_NORMAL)) elip(c, top.x + top.w * 0.45, top.y + top.w * 0.25 + (fl(now / 300) % 5) * 3, 6, 9, '#9fe2ff', '#4a8ab0', 0, 2);
  if (m === M_ANGRY) for (const lado of [-1, 1]) { c.save(); c.globalAlpha = 0.8; const y = top.y - ((now / 20) % 30); circ(c, top.x + lado * top.w * 0.5, y, 12, '#ffffff'); circ(c, top.x + lado * top.w * 0.6, y - 10, 9, '#ffffff'); c.restore(); }
  if (foto && v.vOjo === 'corazon') for (let k = 0; k < 3; k++) { const f = ((now / 1400) + k / 3) % 1; c.save(); c.globalAlpha = 1 - f; corazonC(c, top.x + (k - 1) * top.w * 0.35, top.y - f * 50, 10, '#ff5a86'); c.restore(); }
  if (foto && (v.vOjo === 'estrella' || v.vOjo === 'dinero')) for (let k = 0; k < 3; k++) { const f = ((now / 1200) + k / 3) % 1; c.save(); c.globalAlpha = 1 - f; estrellaC(c, top.x + (k - 1) * top.w * 0.4, top.y - f * 46, 10, '#ffd84a', f * 3); c.restore(); }
  if (v.esc === 3) for (let k = 0; k < 3; k++) { const a = (now - escIni) / 300 + k * 2.1; estrellaC(c, top.x + Math.cos(a) * top.w * 0.6, top.y + Math.sin(a) * 14, 11, '#ffd84a', a); }
  if (v.esc === 12) { const g = c.createRadialGradient(top.x, top.y - 50, 2, top.x, top.y - 46, 26); g.addColorStop(0, '#fffbd0'); g.addColorStop(1, '#ffc400'); circ(c, top.x, top.y - 46, 20, g, '#8a6a00'); rrect(c, top.x - 9, top.y - 28, 18, 12, 3, '#9a9a9a', '#555'); }
  if (v.esc === 5) lentes(c, ojos.map(e => e.slice(0, 3)), top, true);
  if (v.esc === 14 && !accPuesto('cabeza')) { c.save(); c.translate(top.x, top.y); c.rotate(top.ang); ACC_DIB.gorroFiesta(c, top.w, now); c.restore(); }
  dibujarAccesorios(c, top, ojos.map(e => e.slice(0, 3)), null, now, m);
  c.restore();
  // cosas de la escena alrededor
  if (m === M_SURPRISED) { c.fillStyle = '#ff4f4f'; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.fillText('!', 330, 70); c.fillText('!', 352, 86); }
  if (v.esc === 14) for (let i = 0; i < 18; i++) { c.fillStyle = ['#ff4f7b', '#ffd84a', '#2bb3ff', '#7bc96f'][i % 4]; c.fillRect((i * 83 + (now - escIni) / 6) % CW, ((now - escIni) / 5 + i * 37) % CH, 7, 7); }
  if (v.esc === 9 && ((now - escIni) % 700) < 300) { c.fillStyle = '#2a1a10'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('hic!', 330, 70); }
  if (m === M_HUNGRY && fl(now / 900) % 2) { circ(c, 336, 60, 28, '#ffffffee', '#3b2618', 2.5); circ(c, 306, 94, 7, '#ffffffee', '#3b2618', 2); c.font = '28px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🍖', 336, 62); }
  if (v.dorm) {
    c.fillStyle = '#ffffff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
    const yo = (fl(now / 700) % 3) * 8; c.fillText('z', 316, 90 - yo); c.font = 'bold 44px sans-serif'; c.fillText('Z', 348, 62 - yo / 2);
  }
}
