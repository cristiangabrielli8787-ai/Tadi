// Juegos a pantalla completa con tu mascota: Viborita, Salto Geométrico y Aventura (plataformas)
'use strict';
const GW = 360, GH = 560;
const JX = { id: null, j: null, s: null, cv: null, c: null, raf: 0, last: 0, keys: {}, cara: null };

function sfx(f, ms, vol) { try { if (!sonidoPermitido(false)) return; nota(f, ms, SND.ctx.currentTime + 0.005, vol || 0.45); } catch (e) { } }

// la carita de tu mascota para usar en los juegos
function hacerCara() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const cc = c.getContext('2d');
  cc.save(); cc.beginPath(); cc.arc(64, 64, 62, 0, Math.PI * 2); cc.clip();
  if (typeof esAnimal === 'function' && esAnimal()) {
    const big = document.createElement('canvas'); big.width = 400; big.height = 300;
    const bc = big.getContext('2d');
    const g = { penFin, escAnim, comidaVis, cf: window.climaFrente, dorm: P.dormida };
    penFin = 0; escAnim = null; comidaVis = null; window.climaFrente = () => { }; P.dormida = false;
    try { dibujarAnimal(bc, 1e6, M_HAPPY, { sinExtras: true, quieto: true, parpadeo: false, mira: 0 }); } catch (e) { }
    penFin = g.penFin; escAnim = g.escAnim; comidaVis = g.comidaVis; window.climaFrente = g.cf; P.dormida = g.dorm;
    const img = typeof usaImagen === 'function' && usaImagen();
    const cx = 200, cy = img ? 150 : 165, r = img ? 105 : 118;
    cc.drawImage(big, cx - r, cy - r, r * 2, r * 2, 0, 0, 128, 128);
  } else {
    cc.fillStyle = '#14103a'; cc.fillRect(0, 0, 128, 128);
    for (const x of [42, 86]) { cc.fillStyle = '#8cebff'; cc.beginPath(); cc.ellipse(x, 64, 16, 24, 0, 0, Math.PI * 2); cc.fill(); }
  }
  cc.restore();
  cc.lineWidth = 5; cc.strokeStyle = '#ffffff'; cc.beginPath(); cc.arc(64, 64, 61, 0, Math.PI * 2); cc.stroke();
  return c;
}
function colorMascota() { const sp = typeof ESPECIES !== 'undefined' && ESPECIES[P.especie]; return sp ? sp.piel : '#8cebff'; }

// ---------- pantalla del juego ----------
function armarPantallaJuego() {
  if (document.getElementById('juego2')) return;
  const d = document.createElement('div'); d.id = 'juego2';
  d.innerHTML = `<div class=j2top><b id=j2tit></b><button id=j2salir>✖</button></div>
    <canvas id=j2cv></canvas>
    <div class=j2ctl id=j2ctl></div>`;
  document.body.appendChild(d);
  JX.cv = document.getElementById('j2cv'); JX.c = JX.cv.getContext('2d');
  document.getElementById('j2salir').onclick = cerrarJuego;
  const cv = JX.cv;
  let p0 = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * GW, y = (e.clientY - r.top) / r.height * GH;
    p0 = { x, y };
    if (JX.s && JX.s.fin) { if (JX.s.fin.listo) reiniciarJuego(); return; }
    if (JX.j.toque) JX.j.toque(JX.s, x, y, true);
  });
  cv.addEventListener('pointerup', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * GW, y = (e.clientY - r.top) / r.height * GH;
    if (p0 && JX.j && !JX.s.fin) {
      const dx = x - p0.x, dy = y - p0.y, lejos = Math.max(Math.abs(dx), Math.abs(dy)) > 22;
      if (lejos && JX.j.desliz) JX.j.desliz(JX.s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'der' : 'izq') : (dy > 0 ? 'aba' : 'arr'));
      else if (!lejos && JX.j.tap) JX.j.tap(JX.s);
    }
    if (JX.j && JX.j.toque && JX.s && !JX.s.fin) JX.j.toque(JX.s, x, y, false);
    p0 = null;
  });
  window.addEventListener('resize', ajustarJuego);
  document.addEventListener('keydown', e => {
    if (!JX.id) return;
    const k = { ArrowLeft: 'izq', ArrowRight: 'der', ArrowUp: 'arr', ArrowDown: 'aba', ' ': 'salto', a: 'izq', d: 'der', w: 'arr', s: 'aba' }[e.key];
    if (!k) return; e.preventDefault();
    if (JX.s.fin) { if (JX.s.fin.listo) reiniciarJuego(); return; }
    if (!JX.keys[k]) { JX.keys[k] = true; if (JX.j.tecla) JX.j.tecla(JX.s, k, true); }
  });
  document.addEventListener('keyup', e => {
    const k = { ArrowLeft: 'izq', ArrowRight: 'der', ArrowUp: 'arr', ArrowDown: 'aba', ' ': 'salto', a: 'izq', d: 'der', w: 'arr', s: 'aba' }[e.key];
    if (k && JX.id) { JX.keys[k] = false; if (JX.j.tecla) JX.j.tecla(JX.s, k, false); }
  });
}
function botonesJuego(tipo) {
  const c = document.getElementById('j2ctl'); c.innerHTML = ''; c.className = 'j2ctl ' + tipo;
  const b = (k, txt, cls) => {
    const e = document.createElement('button'); e.className = 'j2b ' + (cls || ''); e.textContent = txt;
    const dn = ev => { ev.preventDefault(); if (JX.s.fin) { if (JX.s.fin.listo) reiniciarJuego(); return; } JX.keys[k] = true; e.classList.add('on'); if (JX.j.tecla) JX.j.tecla(JX.s, k, true); if (navigator.vibrate) navigator.vibrate(6); };
    const up = ev => { ev.preventDefault(); if (!JX.keys[k]) return; JX.keys[k] = false; e.classList.remove('on'); if (JX.j.tecla) JX.j.tecla(JX.s, k, false); };
    e.addEventListener('pointerdown', dn); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', up);
    e.addEventListener('contextmenu', ev => ev.preventDefault());
    c.appendChild(e); return e;
  };
  if (tipo === 'flechas') { b('arr', '▲', 'arr'); b('izq', '◀', 'izq'); b('aba', '▼', 'aba'); b('der', '▶', 'der'); }
  else if (tipo === 'toque') b('salto', 'SALTAR', 'grande');
  else if (tipo === 'tetris') { b('izq', '◀', 'izq'); b('arr', '⟳', 'gira'); b('der', '▶', 'der'); b('aba', '▼', 'aba'); b('caer', '⤓', 'caer'); }
  else { b('izq', '◀', 'izq'); b('der', '▶', 'der'); b('salto', 'SALTAR', 'salto'); }
}
function ajustarJuego() {
  if (!JX.cv) return;
  const ctl = document.getElementById('j2ctl').offsetHeight, top = 52;
  const disp = window.innerHeight - ctl - top - 16;
  let w = Math.min(window.innerWidth - 16, disp * GW / GH);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  JX.cv.style.width = w + 'px'; JX.cv.style.height = (w * GH / GW) + 'px';
  JX.cv.width = Math.round(w * dpr); JX.cv.height = Math.round(w * GH / GW * dpr);
  JX.c.setTransform(JX.cv.width / GW, 0, 0, JX.cv.height / GH, 0, 0);
}
function abrirJuego(id) {
  if (!JUEGOS2[id]) return;
  if (typeof audioInit === 'function') audioInit();
  if (typeof cancelarTodo === 'function') cancelarTodo();
  armarPantallaJuego();
  JX.id = id; JX.j = JUEGOS2[id]; JX.keys = {};
  JX.cara = hacerCara();
  document.getElementById('j2tit').textContent = JX.j.nombre;
  botonesJuego(JX.j.controles);
  document.getElementById('juego2').classList.add('on');
  ajustarJuego();
  reiniciarJuego();
  JX.last = 0;
  cancelAnimationFrame(JX.raf); JX.raf = requestAnimationFrame(bucleJuego);
}
function reiniciarJuego() { JX.s = JX.j.nuevo(); JX.s.t = 0; JX.keys = {}; document.querySelectorAll('.j2b.on').forEach(b => b.classList.remove('on')); }
function cerrarJuego() {
  cancelAnimationFrame(JX.raf); JX.id = null;
  const d = document.getElementById('juego2'); if (d) d.classList.remove('on');
  if (typeof pintarTodo === 'function') pintarTodo();
}
function bucleJuego(t) {
  if (!JX.id) return;
  JX.raf = requestAnimationFrame(bucleJuego);
  const dt = JX.last ? Math.min(0.05, (t - JX.last) / 1000) : 0.016; JX.last = t;
  const s = JX.s;
  if (!s.fin) { s.t += dt; JX.j.paso(s, dt); }
  else s.fin.tt += dt;
  if (s.fin && s.fin.tt > 0.6) s.fin.listo = true;
  JX.c.save(); JX.j.dibujar(JX.c, s); JX.c.restore();
  if (s.fin) panelFin(JX.c, s.fin);
}
// fin de la partida: record, premio para la mascota y estrellas
function terminar(s, puntos, txt, nivelPremio) {
  if (s.fin) return;
  P.recJ = P.recJ || {};
  const rec = P.recJ[JX.id] || 0, nuevo = puntos > rec;
  if (nuevo) P.recJ[JX.id] = puntos;
  s.fin = { puntos, txt, rec: Math.max(rec, puntos), nuevo, tt: 0, listo: false };
  if (s.t > 4) { if (typeof puntosPor === 'function') puntosPor(nivelPremio); }
  guardar();
  if (nuevo && puntos > 0) { sfx(1200, 80); setTimeout(() => sfx(1600, 80), 90); setTimeout(() => sfx(2000, 140), 180); }
  else sfx(180, 260);
}
function panelFin(c, f) {
  c.save(); c.fillStyle = 'rgba(10,8,40,0.72)'; c.fillRect(0, 0, GW, GH);
  c.fillStyle = '#ffffff'; c.strokeStyle = '#3b2618'; c.lineWidth = 3;
  rrect(c, 40, 170, 280, 210, 22, '#ffffff', '#7b5fe0', 4);
  c.drawImage(JX.cara, 148, 120, 64, 64);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#2a1a10'; c.font = 'bold 26px "Trebuchet MS",sans-serif'; c.fillText(f.txt, 180, 214);
  c.font = 'bold 44px "Trebuchet MS",sans-serif'; c.fillStyle = '#7b5fe0'; c.fillText(f.puntos, 180, 262);
  c.font = 'bold 18px "Trebuchet MS",sans-serif'; c.fillStyle = f.nuevo ? '#e0306a' : '#6a5a8a';
  c.fillText(f.nuevo && f.puntos > 0 ? '¡Récord nuevo!' : 'Récord: ' + f.rec, 180, 304);
  if (f.listo) { c.fillStyle = '#2a1a10'; c.font = 'bold 18px "Trebuchet MS",sans-serif'; c.fillText('Tocá para jugar otra vez', 180, 346); }
  c.restore();
}
function hud(c, izq, der) {
  c.font = 'bold 20px "Trebuchet MS",sans-serif'; c.textBaseline = 'middle';
  c.lineWidth = 4; c.strokeStyle = '#1b1240';
  c.textAlign = 'left'; c.strokeText(izq, 12, 22); c.fillStyle = '#ffffff'; c.fillText(izq, 12, 22);
  if (der) { c.textAlign = 'right'; c.strokeText(der, GW - 12, 22); c.fillText(der, GW - 12, 22); }
}

// =================== VIBORITA ===================
const VC = 20, VCOLS = 18, VFILAS = 26, VTOP = 40;
const FRUTAS = ['🍎', '🍓', '🍌', '🍇', '🍒', '🍊'];
const JUEGOS2 = {};
JUEGOS2.vibora = {
  nombre: '🐍 Viborita', controles: 'flechas',
  nuevo() {
    const s = { t: 0, cuerpo: [{ x: 6, y: 13 }, { x: 5, y: 13 }, { x: 4, y: 13 }], dir: 'der', prox: 'der', acum: 0, vel: 0.16, pts: 0, comida: null, estrella: null, crece: 0 };
    this.ponerComida(s); return s;
  },
  ponerComida(s) {
    let x, y;
    do { x = random(VCOLS); y = random(VFILAS); } while (s.cuerpo.some(p => p.x === x && p.y === y));
    s.comida = { x, y, ic: FRUTAS[random(FRUTAS.length)] };
    if (!s.estrella && random(6) === 0) { let a, b; do { a = random(VCOLS); b = random(VFILAS); } while (s.cuerpo.some(p => p.x === a && p.y === b) || (a === x && b === y)); s.estrella = { x: a, y: b, hasta: s.t + 6 }; }
  },
  girar(s, d) { const op = { izq: 'der', der: 'izq', arr: 'aba', aba: 'arr' }; if (d !== op[s.dir]) s.prox = d; },
  tecla(s, k, dn) { if (dn && k !== 'salto') this.girar(s, k); },
  desliz(s, d) { this.girar(s, d); },
  paso(s, dt) {
    if (s.estrella && s.t > s.estrella.hasta) s.estrella = null;
    s.acum += dt; if (s.acum < s.vel) return; s.acum -= s.vel;
    s.dir = s.prox;
    const h = s.cuerpo[0], n = { x: h.x + (s.dir === 'der' ? 1 : s.dir === 'izq' ? -1 : 0), y: h.y + (s.dir === 'aba' ? 1 : s.dir === 'arr' ? -1 : 0) };
    if (n.x < 0 || n.y < 0 || n.x >= VCOLS || n.y >= VFILAS || s.cuerpo.some((p, i) => i < s.cuerpo.length - 1 && p.x === n.x && p.y === n.y)) {
      terminar(s, s.pts, s.pts >= 10 ? '¡Muy bien!' : '¡Chocaste!', s.pts >= 30 ? 3 : s.pts >= 15 ? 2 : s.pts >= 5 ? 1 : 0); return;
    }
    s.cuerpo.unshift(n);
    if (n.x === s.comida.x && n.y === s.comida.y) { s.pts++; s.crece += 1; sfx(900 + s.pts * 12, 50); s.vel = Math.max(0.07, 0.16 - s.pts * 0.003); this.ponerComida(s); }
    else if (s.estrella && n.x === s.estrella.x && n.y === s.estrella.y) { s.pts += 3; s.crece += 2; s.estrella = null; sfx(1500, 60); sfx(2000, 80); }
    if (s.crece > 0) s.crece--; else s.cuerpo.pop();
  },
  dibujar(c, s) {
    c.fillStyle = '#0f3d24'; c.fillRect(0, 0, GW, GH);
    for (let y = 0; y < VFILAS; y++) for (let x = 0; x < VCOLS; x++) { c.fillStyle = (x + y) % 2 ? '#2f8f4e' : '#38a25a'; c.fillRect(x * VC, VTOP + y * VC, VC, VC); }
    c.font = '18px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s.comida.ic, s.comida.x * VC + 10, VTOP + s.comida.y * VC + 11);
    if (s.estrella && (s.estrella.hasta - s.t > 2 || fl(s.t * 6) % 2)) estrellaC(c, s.estrella.x * VC + 10, VTOP + s.estrella.y * VC + 10, 9, '#ffd84a', s.t * 3);
    const col = colorMascota();
    for (let i = s.cuerpo.length - 1; i >= 1; i--) {
      const p = s.cuerpo[i], k = i / s.cuerpo.length;
      rrect(c, p.x * VC + 1, VTOP + p.y * VC + 1, VC - 2, VC - 2, 6, i % 2 ? col : tono2(col, -0.15), tono2(col, -0.45), 1.5);
      if (k > 0.9) { c.globalAlpha = 0.25; c.fillStyle = '#000'; c.fillRect(p.x * VC + 1, VTOP + p.y * VC + 1, VC - 2, VC - 2); c.globalAlpha = 1; }
    }
    const h = s.cuerpo[0];
    c.drawImage(JX.cara, h.x * VC - 5, VTOP + h.y * VC - 5, VC + 10, VC + 10);
    c.fillStyle = '#0b2a18'; c.fillRect(0, 0, GW, VTOP);
    hud(c, '🍎 ' + s.pts, 'Récord ' + ((P.recJ && P.recJ.vibora) || 0));
  },
};

// =================== SALTO GEOMÉTRICO ===================
const SUELO = 430, LADO = 34, PX = 90;
JUEGOS2.salto = {
  nombre: '🔷 Salto Geométrico', controles: 'toque',
  nuevo() {
    P.intentos = (P.intentos || 0) + 1;
    const s = { y: SUELO - LADO, vy: 0, piso: true, rot: 0, x: 0, vel: 300, obs: [], gen: 520, part: [], muerto: 0, intento: P.intentos, apretado: false, hue: 250 };
    while (s.gen < 2000) this.trozo(s);
    return s;
  },
  // pedacitos de pista que siempre se pueden pasar
  trozo(s) {
    const x = s.gen, t = random(s.x < 1500 ? 3 : 7);
    const pico = (dx) => s.obs.push({ t: 'p', x: x + dx, w: LADO, h: LADO, y: SUELO - LADO });
    const bloque = (dx, w, h) => s.obs.push({ t: 'b', x: x + dx, w, h, y: SUELO - h });
    if (t === 0) { pico(0); s.gen += LADO; }
    else if (t === 1) { pico(0); pico(LADO); s.gen += LADO * 2; }
    else if (t === 2) { bloque(0, 120, 40); s.gen += 120; }
    else if (t === 3) { pico(0); pico(LADO); pico(LADO * 2); s.gen += LADO * 3; }
    else if (t === 4) { bloque(0, 90, 40); bloque(90, 90, 80); s.gen += 180; }
    else if (t === 5) { bloque(0, 150, 40); pico(150 + 60); s.gen += 150 + 60 + LADO; }
    else { bloque(0, 70, 50); pico(70 + 120); pico(70 + 120 + LADO); s.gen += 70 + 120 + LADO * 2; }
    s.gen += 230 + random(200) + Math.min(120, s.vel - 300);
  },
  tecla(s, k, dn) { if (k === 'salto') s.apretado = dn; },
  toque(s, x, y, dn) { s.apretado = dn; },
  paso(s, dt) {
    if (s.muerto) { s.muerto += dt; this.particulas(s, dt); if (s.muerto > 0.8) terminar(s, fl(s.x / 10), 'Intento ' + s.intento, s.x >= 3000 ? 3 : s.x >= 1500 ? 2 : s.x >= 500 ? 1 : 0); return; }
    s.vel = Math.min(440, 300 + s.x / 60);
    s.x += s.vel * dt;
    if (s.apretado && s.piso) { s.vy = -760; s.piso = false; sfx(700, 40, 0.3); }
    s.vy += 2600 * dt; const yAnt = s.y; s.y += s.vy * dt;
    s.piso = false;
    if (s.y >= SUELO - LADO) { s.y = SUELO - LADO; s.vy = 0; s.piso = true; }
    const px = s.x + PX;
    for (const o of s.obs) {
      if (o.x > px + LADO || o.x + o.w < px) continue;
      if (o.t === 'p') {
        const m = 9;   // los picos perdonan un poquito
        if (px + LADO - m > o.x + m && px + m < o.x + o.w - m && s.y + LADO > o.y + m) { this.morir(s); return; }
      } else if (s.y + LADO > o.y && s.y < o.y + o.h) {
        if (yAnt + LADO <= o.y + 6 && s.vy >= 0) { s.y = o.y - LADO; s.vy = 0; s.piso = true; }
        else { this.morir(s); return; }
      }
    }
    if (s.piso) s.rot = Math.round(s.rot / (Math.PI / 2)) * (Math.PI / 2); else s.rot += dt * 7.2;
    if (s.piso && fl(s.t * 30) % 2) s.part.push({ x: px, y: s.y + LADO - 4, vx: -60 - random(60), vy: -random(60), v: 0.4, c: '#ffffffaa' });
    s.obs = s.obs.filter(o => o.x + o.w > s.x - 40);
    while (s.gen < s.x + 1400) this.trozo(s);
    this.particulas(s, dt);
    s.hue = (250 + s.x / 30) % 360;
  },
  morir(s) {
    s.muerto = 0.001; sfx(150, 300);
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 100 + Math.random() * 260; s.part.push({ x: s.x + PX + LADO / 2, y: s.y + LADO / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 0.8, c: colorMascota() }); }
    if (navigator.vibrate) navigator.vibrate(60);
  },
  particulas(s, dt) { for (const p of s.part) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.v -= dt; } s.part = s.part.filter(p => p.v > 0); },
  dibujar(c, s) {
    const g = c.createLinearGradient(0, 0, 0, GH);
    g.addColorStop(0, 'hsl(' + s.hue + ',70%,28%)'); g.addColorStop(1, 'hsl(' + ((s.hue + 40) % 360) + ',70%,14%)');
    c.fillStyle = g; c.fillRect(0, 0, GW, GH);
    c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const x = ((i * 70 - s.x * 0.3) % (GW + 70) + GW + 70) % (GW + 70) - 35; c.strokeRect(x, 120 + (i % 3) * 60, 46, 46); }
    c.fillStyle = 'hsl(' + s.hue + ',60%,10%)'; c.fillRect(0, SUELO, GW, GH - SUELO);
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, SUELO); c.lineTo(GW, SUELO); c.stroke();
    c.save(); c.translate(-s.x, 0);
    for (const o of s.obs) {
      if (o.x - s.x > GW + 40) continue;
      if (o.t === 'p') {
        c.beginPath(); c.moveTo(o.x, SUELO); c.lineTo(o.x + o.w / 2, o.y); c.lineTo(o.x + o.w, SUELO); c.closePath();
        c.fillStyle = '#111'; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke();
      } else {
        c.fillStyle = 'hsl(' + ((s.hue + 180) % 360) + ',80%,45%)'; c.fillRect(o.x, o.y, o.w, o.h);
        c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
        c.strokeStyle = 'rgba(255,255,255,0.3)'; c.strokeRect(o.x + 7, o.y + 7, o.w - 14, o.h - 14);
      }
    }
    c.restore();
    for (const p of s.part) { c.globalAlpha = Math.max(0, p.v); c.fillStyle = p.c; c.fillRect(p.x - s.x - 3, p.y - 3, 6, 6); }
    c.globalAlpha = 1;
    if (!s.muerto) {
      c.save(); c.translate(PX + LADO / 2, s.y + LADO / 2); c.rotate(s.rot);
      c.fillStyle = colorMascota(); c.fillRect(-LADO / 2, -LADO / 2, LADO, LADO);
      c.drawImage(JX.cara, -LADO / 2 + 2, -LADO / 2 + 2, LADO - 4, LADO - 4);
      c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(-LADO / 2, -LADO / 2, LADO, LADO);
      c.restore();
    }
    hud(c, fl(s.x / 10) + ' m', 'Intento ' + s.intento);
    if (s.t < 2.5) { c.save(); c.globalAlpha = Math.min(1, 2.5 - s.t); c.fillStyle = '#fff'; c.font = 'bold 20px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('Tocá (o mantené) para saltar', GW / 2, 200); c.restore(); }
  },
};

// =================== AVENTURA (plataformas) ===================
const T = 30, AFILAS = 17;
JUEGOS2.aventura = {
  nombre: '🏝️ Aventura de ' + (P.nombre || 'Tadi'), controles: 'plataforma',
  nuevo(nivel, prev) {
    nivel = nivel || 1;
    const s = { nivel, vidas: prev ? prev.vidas : 3, monedas: prev ? prev.monedas : 0, x: 2 * T, y: 12 * T, vx: 0, vy: 0, piso: false, dirX: 1, cam: 0, inv: 0, salto: false, aviso: 2.2 };
    this.armarNivel(s); s.ini = { x: s.x, y: s.y };
    return s;
  },
  // nivel hecho al azar pero siempre posible: suelo con pozos, plataformas, cajas regalo, estrellas y bichos
  armarNivel(s) {
    let sem = s.nivel * 9973 + 17; const r = () => { sem = (sem * 1103515245 + 12345) & 0x7fffffff; return sem / 0x7fffffff; };
    const largo = 90 + s.nivel * 30;
    const m = []; for (let y = 0; y < AFILAS; y++) m.push(new Array(largo).fill(0));
    s.estrellas = []; s.bichos = []; s.largo = largo;
    let x = 0;
    const suelo = (a, b) => { for (let i = a; i < b && i < largo; i++) { m[15][i] = 1; m[16][i] = 2; } };
    suelo(0, 10); x = 10;
    while (x < largo - 14) {
      const t = r();
      if (t < 0.25) { x += 2 + (r() < 0.3 + s.nivel * 0.1 ? 1 : 0); }                       // pozo
      const tramo = 6 + fl(r() * 8);
      suelo(x, x + tramo);
      const q = r();
      if (q < 0.35) { const py = 12, px = x + 1 + fl(r() * Math.max(1, tramo - 4)); for (let i = 0; i < 4; i++) m[py][px + i] = 3; if (r() < 0.6) m[py][px + 1] = 4; for (let i = 0; i < 3; i++) s.estrellas.push({ x: (px + i) * T + 15, y: (py - 1) * T + 15 }); }
      else if (q < 0.55) { const ph = 2 + fl(r() * 2), px = x + 2; for (let k = 0; k < ph; k++) { m[14 - k][px] = 5; m[14 - k][px + 1] = 5; } }
      else if (q < 0.75) { const bx = x + 1 + fl(r() * (tramo - 2)); m[11][bx] = 4; }
      if (r() < 0.45 + s.nivel * 0.12 && tramo > 5) s.bichos.push({ x: (x + tramo - 2) * T, y: 14 * T, vx: -40 - s.nivel * 10, vivo: true, min: x * T, max: (x + tramo) * T - 26 });
      for (let i = 0; i < 2; i++) if (r() < 0.5) s.estrellas.push({ x: (x + 1 + fl(r() * (tramo - 1))) * T + 15, y: 13 * T + 15 });
      x += tramo;
    }
    suelo(x, largo); s.meta = (largo - 5) * T;
    s.m = m;
  },
  celda(s, x, y) { const cx = fl(x / T), cy = fl(y / T); if (cx < 0 || cx >= s.largo) return 1; if (cy < 0) return 0; if (cy >= AFILAS) return 0; return s.m[cy][cx]; },
  solido(v) { return v === 1 || v === 2 || v === 3 || v === 4 || v === 5 || v === 6; },
  tecla(s, k, dn) {
    if (k === 'salto' && dn && s.piso) { s.vy = -640; s.piso = false; s.salto = true; sfx(760, 50, 0.3); }
    if (k === 'salto' && !dn && s.vy < -250) s.vy = -250;          // salto cortito si soltás rápido
  },
  paso(s, dt) {
    if (s.aviso > 0) s.aviso -= dt;
    const W = 22, H = 26;
    const ax = (JX.keys.der ? 1 : 0) - (JX.keys.izq ? 1 : 0);
    if (ax) { s.vx += ax * 900 * dt; s.dirX = ax; } else s.vx *= Math.pow(0.0008, dt);
    s.vx = Math.max(-180, Math.min(180, s.vx));
    s.vy = Math.min(900, s.vy + 1800 * dt);
    // movimiento en x
    s.x += s.vx * dt;
    for (const yy of [s.y + 2, s.y + H - 2]) {
      if (this.solido(this.celda(s, s.x + W, yy))) { s.x = fl((s.x + W) / T) * T - W - 0.01; s.vx = 0; }
      if (this.solido(this.celda(s, s.x, yy))) { s.x = (fl(s.x / T) + 1) * T + 0.01; s.vx = 0; }
    }
    // movimiento en y
    s.y += s.vy * dt; s.piso = false;
    for (const xx of [s.x + 3, s.x + W - 3]) {
      if (s.vy > 0 && this.solido(this.celda(s, xx, s.y + H))) { s.y = fl((s.y + H) / T) * T - H; s.vy = 0; s.piso = true; }
      else if (s.vy < 0 && this.solido(this.celda(s, xx, s.y))) {
        const cx = fl(xx / T), cy = fl(s.y / T);
        if (s.m[cy] && s.m[cy][cx] === 4) { s.m[cy][cx] = 6; s.monedas += 3; sfx(1300, 60); sfx(1700, 80); s.brillo = { x: cx * T + 15, y: cy * T - 10, t: 0.8 }; }
        s.y = (cy + 1) * T; s.vy = 0;
      }
    }
    if (s.inv > 0) s.inv -= dt;
    // estrellas
    for (const e of s.estrellas) if (!e.ok && Math.abs(e.x - (s.x + W / 2)) < 18 && Math.abs(e.y - (s.y + H / 2)) < 20) { e.ok = true; s.monedas++; sfx(1500, 40, 0.3); }
    // bichos
    for (const b of s.bichos) {
      if (!b.vivo) { b.aplast = (b.aplast || 0) + dt; continue; }
      b.x += b.vx * dt; if (b.x < b.min || b.x > b.max) { b.vx = -b.vx; b.x = Math.max(b.min, Math.min(b.max, b.x)); }
      if (s.x + W > b.x + 2 && s.x < b.x + 24 && s.y + H > b.y + 4 && s.y < b.y + 26) {
        if (s.vy > 0 && s.y + H - b.y < 16) { b.vivo = false; s.vy = -420; s.monedas += 2; sfx(500, 60); sfx(900, 60); }
        else if (s.inv <= 0) { this.perder(s); return; }
      }
    }
    if (s.y > AFILAS * T + 40) { this.perder(s); return; }
    if (s.x > s.meta) {
      sfx(1200, 80); sfx(1600, 80); sfx(2000, 160);
      if (s.nivel >= 3) { terminar(s, s.monedas + 60, '¡Ganaste todo!', 3); return; }
      const sig = this.nuevo(s.nivel + 1, s); Object.keys(s).forEach(k => delete s[k]); Object.assign(s, sig); s.t = 0.01; return;
    }
    s.cam = Math.max(0, Math.min(s.largo * T - GW, s.x - GW * 0.4));
    if (s.brillo) { s.brillo.t -= dt; if (s.brillo.t <= 0) s.brillo = null; }
  },
  perder(s) {
    s.vidas--; sfx(300, 120); sfx(180, 260); if (navigator.vibrate) navigator.vibrate(80);
    if (s.vidas <= 0) { terminar(s, s.monedas + (s.nivel - 1) * 20, 'Nivel ' + s.nivel, s.nivel >= 3 ? 3 : s.nivel - 1 + (s.monedas >= 20 ? 1 : 0)); return; }
    s.x = s.ini.x; s.y = s.ini.y; s.vx = s.vy = 0; s.inv = 1.5;
  },
  dibujar(c, s) {
    const g = c.createLinearGradient(0, 0, 0, GH); g.addColorStop(0, '#5ec2ff'); g.addColorStop(1, '#c9f0ff'); c.fillStyle = g; c.fillRect(0, 0, GW, GH);
    for (let i = 0; i < 6; i++) { const x = ((i * 160 - s.cam * 0.2) % 960 + 960) % 960 - 120; nube(c, x, 60 + (i % 3) * 40, 1.3, '#ffffff'); }
    for (let i = 0; i < 6; i++) { const x = ((i * 220 - s.cam * 0.45) % 1320 + 1320) % 1320 - 220; c.fillStyle = i % 2 ? '#7fcf6a' : '#6cbf58'; c.beginPath(); c.ellipse(x + 110, 470, 150, 110, 0, Math.PI, 0); c.fill(); }
    c.save(); c.translate(-fl(s.cam), 40);
    const x0 = fl(s.cam / T), x1 = Math.min(s.largo, x0 + fl(GW / T) + 2);
    for (let y = 0; y < AFILAS; y++) for (let x = x0; x < x1; x++) {
      const v = s.m[y][x]; if (!v) continue;
      const px = x * T, py = y * T;
      if (v === 1) { c.fillStyle = '#9a5a2a'; c.fillRect(px, py, T, T); c.fillStyle = '#4caf3a'; c.fillRect(px, py, T, 9); c.fillStyle = '#66c94e'; c.fillRect(px, py, T, 4); }
      else if (v === 2) { c.fillStyle = '#86491f'; c.fillRect(px, py, T, T); c.fillStyle = '#7a4019'; c.fillRect(px + 4, py + 6, 6, 5); c.fillRect(px + 18, py + 16, 7, 5); }
      else if (v === 3) { rrect(c, px + 1, py + 1, T - 2, T - 2, 6, '#c98a4a', '#6a3a16', 2); linea(c, [px + 4, py + 10, px + T - 4, py + 10], '#e8b07a', 2); }
      else if (v === 4) { rrect(c, px + 1, py + 1, T - 2, T - 2, 5, '#ff5fa2', '#8a1050', 2); c.fillStyle = '#ffd84a'; c.fillRect(px + 13, py + 1, 4, T - 2); c.fillRect(px + 1, py + 13, T - 2, 4); }
      else if (v === 5) { rrect(c, px + 1, py, T - 2, T, 3, '#8f9aa8', '#4a5260', 2); linea(c, [px + 6, py + 8, px + 6, py + 22], '#b8c2ce', 3); }
      else if (v === 6) rrect(c, px + 1, py + 1, T - 2, T - 2, 5, '#b9a2b0', '#6a5a66', 2);
    }
    for (const e of s.estrellas) if (!e.ok && e.x > s.cam - 20 && e.x < s.cam + GW + 20) estrellaC(c, e.x, e.y + Math.sin(s.t * 4 + e.x) * 3, 9, '#ffd84a', 0);
    for (const b of s.bichos) {
      if (b.x < s.cam - 40 || b.x > s.cam + GW + 40) continue;
      if (!b.vivo) { if (b.aplast < 0.6) elip(c, b.x + 13, b.y + 22, 14, 5, '#7a4ad0'); continue; }
      const pie = Math.sin(s.t * 12) * 3;
      elip(c, b.x + 13, b.y + 14, 14, 13, '#8a5ae8', '#3a1a7a', 0, 2);
      elip(c, b.x + 6, b.y + 26 + pie * 0.3, 5, 3, '#3a1a7a'); elip(c, b.x + 20, b.y + 26 - pie * 0.3, 5, 3, '#3a1a7a');
      const mira = b.vx < 0 ? -2 : 2;
      for (const d of [-5, 5]) { circ(c, b.x + 13 + d, b.y + 10, 4, '#fff'); circ(c, b.x + 13 + d + mira, b.y + 11, 2, '#111'); }
      linea(c, [b.x + 6, b.y + 4, b.x + 11, b.y + 6], '#3a1a7a', 2); linea(c, [b.x + 20, b.y + 4, b.x + 15, b.y + 6], '#3a1a7a', 2);
    }
    // meta: una casita
    const mx = s.meta + 20, my = 15 * T;
    c.fillStyle = '#fff3d6'; c.fillRect(mx, my - 60, 70, 60); c.strokeStyle = '#6a3a16'; c.lineWidth = 3; c.strokeRect(mx, my - 60, 70, 60);
    linea(c, [mx - 10, my - 58, mx + 35, my - 98, mx + 80, my - 58], '#6a3a16', 3, true, '#e0413a');
    c.fillStyle = '#9a5a2a'; c.fillRect(mx + 26, my - 32, 18, 32);
    corazonC(c, mx + 35, my - 72, 8, '#ff5f8a');
    if (s.brillo) { c.save(); c.globalAlpha = s.brillo.t; c.fillStyle = '#ffd84a'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('+3 ⭐', s.brillo.x, s.brillo.y - (0.8 - s.brillo.t) * 30); c.restore(); }
    // la mascota
    if (!(s.inv > 0 && fl(s.t * 12) % 2)) {
      const W = 22, H = 26, cx = s.x + W / 2, pie = s.piso && Math.abs(s.vx) > 20 ? Math.sin(s.t * 18) * 3 : 0;
      c.fillStyle = colorMascota();
      elip(c, cx, s.y + H - 6, 11, 8, colorMascota(), tono2(colorMascota(), -0.45), 0, 1.5);
      elip(c, cx - 6, s.y + H + pie * 0.4, 5, 3, tono2(colorMascota(), -0.3)); elip(c, cx + 6, s.y + H - pie * 0.4, 5, 3, tono2(colorMascota(), -0.3));
      c.save(); c.translate(cx, s.y + 4); c.scale(s.dirX, 1); c.drawImage(JX.cara, -17, -20, 34, 34); c.restore();
    }
    c.restore();
    hud(c, '⭐ ' + s.monedas + '   Nivel ' + s.nivel, '❤️ ' + s.vidas);
    if (s.aviso > 0) { c.save(); c.globalAlpha = Math.min(1, s.aviso); c.fillStyle = '#1b1240'; c.font = 'bold 22px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('Nivel ' + s.nivel + ': ¡llegá a la casita!', GW / 2, 120); c.font = 'bold 15px "Trebuchet MS",sans-serif'; c.fillText('Saltá arriba de los bichos y pegale a las cajas desde abajo', GW / 2, 148); c.restore(); }
  },
};

// =================== TETRIS ===================
const TC = 23, TCOLS = 10, TFILAS = 20, TX0 = 12, TY0 = 56;
const PIEZAS = {
  I: { c: '#3fd8ff', f: [[0, 1], [1, 1], [2, 1], [3, 1]] }, O: { c: '#ffd84a', f: [[1, 0], [2, 0], [1, 1], [2, 1]] },
  T: { c: '#b06cff', f: [[1, 0], [0, 1], [1, 1], [2, 1]] }, S: { c: '#5fe07a', f: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { c: '#ff5a6e', f: [[0, 0], [1, 0], [1, 1], [2, 1]] }, J: { c: '#4a7cff', f: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { c: '#ff9f43', f: [[2, 0], [0, 1], [1, 1], [2, 1]] },
};
JUEGOS2.tetris = {
  nombre: '🧱 Tetris', controles: 'tetris',
  nuevo() {
    const s = { t: 0, m: [], pts: 0, lineas: 0, nivel: 1, bolsa: [], caida: 0, rep: {}, cara: 'normal', caraT: 0, flash: null };
    for (let y = 0; y < TFILAS; y++) s.m.push(new Array(TCOLS).fill(null));
    s.sig = this.sacar(s); this.nueva(s);
    return s;
  },
  sacar(s) { if (!s.bolsa.length) { s.bolsa = Object.keys(PIEZAS); for (let i = s.bolsa.length - 1; i > 0; i--) { const j = random(i + 1); [s.bolsa[i], s.bolsa[j]] = [s.bolsa[j], s.bolsa[i]]; } } return s.bolsa.pop(); },
  nueva(s) {
    const k = s.sig; s.sig = this.sacar(s);
    s.p = { k, f: PIEZAS[k].f.map(c => c.slice()), x: 3, y: k === 'I' ? -1 : 0 };
    if (!this.libre(s, s.p.f, s.p.x, s.p.y)) terminar(s, s.pts, s.lineas + ' líneas', s.lineas >= 30 ? 3 : s.lineas >= 15 ? 2 : s.lineas >= 5 ? 1 : 0);
  },
  libre(s, f, x, y) { return f.every(([a, b]) => { const cx = x + a, cy = y + b; return cx >= 0 && cx < TCOLS && cy < TFILAS && (cy < 0 || !s.m[cy][cx]); }); },
  mover(s, dx, dy) { if (this.libre(s, s.p.f, s.p.x + dx, s.p.y + dy)) { s.p.x += dx; s.p.y += dy; return true; } return false; },
  girar(s) {
    if (s.p.k === 'O') return;
    const n = s.p.k === 'I' ? 4 : 3;
    const f = s.p.f.map(([a, b]) => [n - 1 - b, a]);
    for (const dx of [0, -1, 1, -2, 2]) for (const dy of [0, -1]) if (this.libre(s, f, s.p.x + dx, s.p.y + dy)) { s.p.f = f; s.p.x += dx; s.p.y += dy; vSfx(1100, 25); return; }
  },
  fijar(s) {
    for (const [a, b] of s.p.f) { const y = s.p.y + b; if (y < 0) { terminar(s, s.pts, s.lineas + ' líneas', s.lineas >= 30 ? 3 : s.lineas >= 15 ? 2 : s.lineas >= 5 ? 1 : 0); return; } s.m[y][s.p.x + a] = PIEZAS[s.p.k].c; }
    const llenas = [];
    for (let y = 0; y < TFILAS; y++) if (s.m[y].every(v => v)) llenas.push(y);
    if (llenas.length) {
      for (const y of llenas) { s.m.splice(y, 1); s.m.unshift(new Array(TCOLS).fill(null)); }
      s.lineas += llenas.length; s.pts += [0, 100, 300, 500, 800][llenas.length] * s.nivel;
      s.nivel = 1 + fl(s.lineas / 10);
      s.cara = llenas.length >= 4 ? 'wow' : 'feliz'; s.caraT = s.t + 1.4; s.flash = { ys: llenas, t: 0.25 };
      if (llenas.length >= 4) { vSfx(1200, 80); vSfx(1600, 80); vSfx(2000, 160); } else { vSfx(1300, 60); vSfx(1700, 90); }
    } else vSfx(300, 30);
    this.nueva(s);
  },
  tecla(s, k, dn) {
    if (!dn) { delete s.rep[k]; return; }
    if (k === 'izq') { this.mover(s, -1, 0); s.rep.izq = s.t + 0.17; }
    else if (k === 'der') { this.mover(s, 1, 0); s.rep.der = s.t + 0.17; }
    else if (k === 'aba') { if (this.mover(s, 0, 1)) s.pts += 1; s.rep.aba = s.t + 0.05; }
    else if (k === 'arr' || k === 'girar') this.girar(s);
    else if (k === 'salto' || k === 'caer') { let n = 0; while (this.mover(s, 0, 1)) n++; s.pts += n * 2; this.fijar(s); }
  },
  tap(s) { this.girar(s); },
  desliz(s, d) { if (d === 'aba') this.tecla(s, 'caer', true); else if (d === 'izq') this.mover(s, -1, 0); else if (d === 'der') this.mover(s, 1, 0); else this.girar(s); },
  paso(s, dt) {
    for (const k of ['izq', 'der', 'aba']) if (s.rep[k] && JX.keys[k] && s.t > s.rep[k]) { if (k === 'aba') { if (this.mover(s, 0, 1)) s.pts += 1; } else this.mover(s, k === 'izq' ? -1 : 1, 0); s.rep[k] = s.t + (k === 'aba' ? 0.04 : 0.055); }
    if (s.flash) { s.flash.t -= dt; if (s.flash.t <= 0) s.flash = null; }
    s.caida += dt;
    const vel = Math.max(0.08, 0.8 - (s.nivel - 1) * 0.07);
    if (s.caida >= vel) { s.caida = 0; if (!this.mover(s, 0, 1)) this.fijar(s); }
    // la mascota se preocupa si se llena
    let alto = TFILAS; for (let y = 0; y < TFILAS; y++) if (s.m[y].some(v => v)) { alto = y; break; }
    if (s.t > s.caraT) s.cara = alto < 6 ? 'miedo' : 'normal';
  },
  bloque(c, x, y, col, a) {
    c.globalAlpha = a || 1;
    c.fillStyle = col; c.fillRect(x + 1, y + 1, TC - 2, TC - 2);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 1, y + 1, TC - 2, 4);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 1, y + TC - 5, TC - 2, 4);
    c.globalAlpha = 1;
  },
  dibujar(c, s) {
    const g = c.createLinearGradient(0, 0, 0, GH); g.addColorStop(0, '#1a1150'); g.addColorStop(1, '#0b0830'); c.fillStyle = g; c.fillRect(0, 0, GW, GH);
    rrect(c, TX0 - 4, TY0 - 4, TCOLS * TC + 8, TFILAS * TC + 8, 8, '#0a0720', '#7b5fe0', 3);
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1;
    for (let x = 1; x < TCOLS; x++) { c.beginPath(); c.moveTo(TX0 + x * TC, TY0); c.lineTo(TX0 + x * TC, TY0 + TFILAS * TC); c.stroke(); }
    for (let y = 0; y < TFILAS; y++) for (let x = 0; x < TCOLS; x++) if (s.m[y][x]) this.bloque(c, TX0 + x * TC, TY0 + y * TC, s.m[y][x]);
    if (s.p && !s.fin) {
      let gy = s.p.y; while (this.libre(s, s.p.f, s.p.x, gy + 1)) gy++;
      for (const [a, b] of s.p.f) if (gy + b >= 0) { c.strokeStyle = PIEZAS[s.p.k].c; c.globalAlpha = 0.45; c.lineWidth = 2; c.strokeRect(TX0 + (s.p.x + a) * TC + 2, TY0 + (gy + b) * TC + 2, TC - 4, TC - 4); c.globalAlpha = 1; }
      for (const [a, b] of s.p.f) if (s.p.y + b >= 0) this.bloque(c, TX0 + (s.p.x + a) * TC, TY0 + (s.p.y + b) * TC, PIEZAS[s.p.k].c);
    }
    if (s.flash) { c.fillStyle = 'rgba(255,255,255,' + (s.flash.t * 3) + ')'; c.fillRect(TX0, TY0, TCOLS * TC, TFILAS * TC); }
    // panel de la derecha
    const px = TX0 + TCOLS * TC + 14, pw = GW - px - 8;
    c.fillStyle = '#c9b8ff'; c.font = 'bold 14px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Sigue', px + pw / 2, TY0 + 8);
    rrect(c, px, TY0 + 20, pw, 64, 10, '#0a0720', '#4a3fb0', 2);
    const fs = PIEZAS[s.sig].f, mnx = Math.min(...fs.map(v => v[0])), mxx = Math.max(...fs.map(v => v[0])), mny = Math.min(...fs.map(v => v[1])), mxy = Math.max(...fs.map(v => v[1]));
    const tc = 16, ox = px + pw / 2 - (mxx - mnx + 1) * tc / 2, oy = TY0 + 52 - (mxy - mny + 1) * tc / 2;
    for (const [a, b] of fs) { c.fillStyle = PIEZAS[s.sig].c; c.fillRect(ox + (a - mnx) * tc + 1, oy + (b - mny) * tc + 1, tc - 2, tc - 2); }
    const dato = (t, v, y) => { c.fillStyle = '#c9b8ff'; c.font = 'bold 13px "Trebuchet MS",sans-serif'; c.fillText(t, px + pw / 2, y); c.fillStyle = '#fff'; c.font = 'bold 20px "Trebuchet MS",sans-serif'; c.fillText(v, px + pw / 2, y + 20); };
    dato('Puntos', s.pts, TY0 + 108); dato('Líneas', s.lineas, TY0 + 160); dato('Nivel', s.nivel, TY0 + 212);
    // la mascota mirando la partida
    const cy = TY0 + 300, r = Math.min(40, pw / 2 - 2);
    const salto = s.cara === 'feliz' || s.cara === 'wow' ? -Math.abs(Math.sin(s.t * 12)) * 10 : (s.cara === 'miedo' ? Math.sin(s.t * 40) * 2 : 0);
    c.drawImage(JX.cara, px + pw / 2 - r, cy - r + salto, r * 2, r * 2);
    const txt = { feliz: '¡Bien!', wow: '¡TETRIS!', miedo: '¡Cuidado!', normal: '' }[s.cara];
    if (txt) { c.fillStyle = s.cara === 'miedo' ? '#ff7a8a' : '#ffd84a'; c.font = 'bold 15px "Trebuchet MS",sans-serif'; c.fillText(txt, px + pw / 2, cy + r + 16); }
    hud(c, '🧱 Tetris', 'Récord ' + ((P.recJ && P.recJ.tetris) || 0));
    if (s.t < 3) { c.save(); c.globalAlpha = Math.min(1, 3 - s.t); c.fillStyle = '#fff'; c.font = 'bold 15px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('Tocá la pantalla para girar', TX0 + TCOLS * TC / 2, TY0 + 200); c.fillText('Deslizá abajo para tirarla', TX0 + TCOLS * TC / 2, TY0 + 222); c.restore(); }
  },
};

// atras cierra el juego
const _onBackJ = window.__onBack;
window.__onBack = function () { if (JX.id) { cerrarJuego(); return true; } return _onBackJ ? _onBackJ() : false; };
