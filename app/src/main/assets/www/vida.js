// Vida propia: la mascota hace cosas sola cuando esta tranquila (pasea, salta, se estira, se sacude,
// da vueltas, mira alrededor, se esconde y se asoma, estornuda, persigue una mariposa, se acerca a mirarte,
// se acuesta, cabecea...). Tambien reacciona si sacudis o inclinas el celular.
'use strict';
const VIDA = { act: null, ini: 0, fin: 0, prox: 0, posX: 0, posObj: 0, mareo: 0, incl: 0, inclS: 0, sacud: [], txt: null, polvo: [], bicho: null, ultimas: [] };

function vSfx(f, ms) { try { if (!sonidoPermitido(false)) return; nota(f, ms, SND.ctx.currentTime + 0.005, 0.35); } catch (e) { } }
const suave = k => k < 0 ? 0 : (k > 1 ? 1 : k * k * (3 - 2 * k));
const entraSale = (fr, a, b) => fr < a ? suave(fr / a) : (fr > 1 - b ? suave((1 - fr) / b) : 1);

// cada conducta: cuanto dura, cuando conviene y que le hace al cuerpo y la cara
const esDragon = () => typeof ESPECIES !== 'undefined' && ESPECIES[P.especie] && ESPECIES[P.especie].dragon;
const CONDUCTAS = {
  // solo dragones: despega, da vueltas por la pantalla y aterriza
  volar: {
    dur: () => random(4500, 6500), peso: () => esDragon() ? 5 : 0,
    empezar(v) { v.x0 = VIDA.posX; VIDA.posObj = VIDA.posX; v.lado = random(2) ? 1 : -1; vSfx(500, 60); vSfx(700, 80); },
    hacer(fr, v, now) {
      let dx = 0, dy, rot = 0;
      if (fr < 0.15) { dy = -suave(fr / 0.15) * 80; }
      else if (fr < 0.85) {
        const k = (fr - 0.15) / 0.7, a = k * Math.PI * 2;
        dx = Math.sin(a) * 135 * v.lado - v.x0 * suave(Math.min(1, k * 3)); dy = -80 + Math.sin(a * 2) * 40; rot = Math.cos(a) * 0.2 * v.lado;
      } else { const k = suave((fr - 0.85) / 0.15); dx = -v.x0; dy = -80 * (1 - k); if (fr > 0.98 && !v.ya) { v.ya = 1; polvo(); vSfx(300, 60); } }
      return { dx, dy, rot, vOjo: fr > 0.2 && fr < 0.8 ? 'feliz' : null, boca: 'grande', vuelo: 1, mej: true };
    },
    terminar() { VIDA.posX = 0; VIDA.posObj = 0; },
  },
  volarAlto: {
    dur: () => 5200, peso: () => esDragon() ? 2 : 0,
    hacer(fr, v, now) {
      let dy;
      if (fr < 0.3) dy = -suave(fr / 0.3) * 420;
      else if (fr < 0.5) dy = -420;
      else dy = -420 * (1 - suave((fr - 0.5) / 0.4));
      if (fr > 0.5 && !v.ya) { v.ya = 1; vSfx(900, 60); vSfx(1200, 80); }
      if (fr > 0.88 && !v.txt) { v.txt = 1; VIDA.txt = { t: '¡Llegué!', fin: millis() + 1300 }; polvo(); }
      return { dy, rot: Math.sin(now / 300) * 0.06, vOjo: fr > 0.85 ? 'feliz' : null, boca: 'abierta', vuelo: 1, pyv: fr < 0.5 ? -0.8 : 0.5 };
    },
  },
  pasear: {
    dur: () => random(2200, 3400),
    peso: () => 3,
    empezar(v) { let o; do { o = random(-105, 106); } while (Math.abs(o - VIDA.posX) < 50); v.desde = VIDA.posX; v.hacia = o; },
    hacer(fr, v, now) {
      const k = suave(fr); VIDA.posX = v.desde + (v.hacia - v.desde) * k;
      const paso = Math.abs(Math.sin(fr * Math.PI * 7));
      const dir = Math.sign(v.hacia - v.desde);
      if (fr > 0.98) VIDA.posObj = v.hacia;
      return { dy: -paso * 7 * (fr < 0.95 ? 1 : 0), rot: Math.sin(fr * Math.PI * 7) * 0.05, pxv: dir * 0.9, est: 1 + (1 - paso) * 0.03 };
    },
  },
  saltitos: {
    dur: () => 1900, peso: () => P.animo > 60 ? 3 : 1,
    hacer(fr, v, now) {
      const f = (fr * 3) % 1, alto = Math.sin(f * Math.PI);
      if (f < 0.05 && !v['s' + fl(fr * 3)]) { v['s' + fl(fr * 3)] = 1; vSfx(900 + fl(fr * 3) * 200, 50); }
      if (f > 0.95 && !v['p' + fl(fr * 3)]) { v['p' + fl(fr * 3)] = 1; polvo(); }
      const aplasta = f < 0.12 || f > 0.88 ? 0.9 : 1.08;
      return { dy: -alto * 34, est: aplasta, vOjo: 'feliz', boca: 'grande', mej: true };
    },
  },
  estirarse: {
    dur: () => 2600, peso: () => P.energia < 60 ? 3 : 1,
    hacer(fr) {
      const e = entraSale(fr, 0.35, 0.3);
      return { est: 1 + e * 0.13, dy: -e * 12, vOjo: e > 0.4 ? 'apretado' : null, boca: e > 0.3 ? 'bostezo' : null, rot: Math.sin(fr * Math.PI * 2) * 0.03 * e };
    },
  },
  sacudirse: {
    dur: () => 1300, peso: () => 1.5,
    empezar() { vSfx(500, 40); },
    hacer(fr, v, now) {
      const e = entraSale(fr, 0.1, 0.25);
      return { dx: Math.sin(now / 26) * 13 * e, rot: Math.sin(now / 26) * 0.12 * e, vOjo: 'apretado', boca: 'ondas', est: 1 - 0.04 * e };
    },
  },
  vuelta: {
    dur: () => 1500, peso: () => P.animo > 55 ? 2 : 0.5,
    hacer(fr) {
      const a = suave(fr) * Math.PI * 2;
      return { sx: Math.cos(a), dy: -Math.sin(fr * Math.PI) * 22, vOjo: fr > 0.15 && fr < 0.85 ? 'feliz' : null, boca: 'abierta' };
    },
  },
  mirarAlrededor: {
    dur: () => 3600, peso: () => 2.5,
    hacer(fr) {
      const e = entraSale(fr, 0.1, 0.12);
      const seq = fr < 0.33 ? -1 : (fr < 0.66 ? 1 : 0);
      const up = fr >= 0.66 ? -0.8 : 0;
      if (fr > 0.75 && !VIDA.txt) VIDA.txt = { t: '?', fin: millis() + 900 };
      return { pxv: seq * e, pyv: up * e, rot: seq * 0.09 * e + (fr > 0.66 ? 0.1 * e : 0), ceja: 0.3 };
    },
  },
  esconderse: {
    dur: () => 4200, peso: () => P.atencion < 50 ? 2 : 0.8,
    hacer(fr, v, now) {
      // se va para abajo, espera, y se asoma despacito mirando
      let dy;
      if (fr < 0.2) dy = suave(fr / 0.2) * 260;
      else if (fr < 0.45) dy = 260;
      else if (fr < 0.7) dy = 260 - suave((fr - 0.45) / 0.25) * 150;
      else if (fr < 0.85) dy = 110 + Math.sin(now / 120) * 4;
      else dy = 110 * (1 - suave((fr - 0.85) / 0.15));
      if (fr > 0.85 && !v.boo) { v.boo = 1; VIDA.txt = { t: '¡Bu!', fin: millis() + 1100 }; vSfx(1300, 60); vSfx(1700, 90); }
      return { dy, pxv: fr > 0.45 && fr < 0.85 ? Math.sin(now / 500) : 0, pyv: -0.4, vOjo: fr > 0.85 ? 'feliz' : null, boca: fr > 0.85 ? 'grande' : 'oChica' };
    },
  },
  estornudo: {
    dur: () => 2000, peso: () => P.enferma ? 4 : 0.7,
    hacer(fr, v) {
      if (fr < 0.6) { const e = suave(fr / 0.6); return { dy: -e * 8, rot: -e * 0.1, vOjo: e > 0.5 ? 'apretado' : null, boca: 'o', est: 1 + e * 0.05, ceja: 0.6 }; }
      if (!v.ya) { v.ya = 1; VIDA.txt = { t: '¡Achís!', fin: millis() + 1200 }; vSfx(1600, 40); vSfx(700, 120); polvo(); }
      const e = 1 - suave((fr - 0.6) / 0.4);
      return { dy: e * 12, rot: e * 0.12, vOjo: 'apretado', boca: 'abierta', est: 1 - e * 0.06 };
    },
  },
  mariposa: {
    dur: () => 5200, peso: () => 1.6,
    empezar(v) { VIDA.bicho = { t0: millis(), lado: random(2) ? 1 : -1 }; },
    hacer(fr, v, now) {
      const b = VIDA.bicho; if (!b) return {};
      const t = (now - b.t0) / 1000, bx = 200 + b.lado * (150 - t * 30) + Math.sin(t * 2.3) * 60, by = 60 + Math.sin(t * 3.1) * 30;
      b.x = bx; b.y = by;
      if (fr > 0.8 && !v.salto) { v.salto = 1; vSfx(900, 60); }
      const salto = fr > 0.8 ? Math.sin((fr - 0.8) / 0.2 * Math.PI) : 0;
      if (fr > 0.9) b.va = true;
      return { pxv: ci((bx - 200) / 120, -1, 1), pyv: ci((by - 150) / 90, -1, 1), dy: -salto * 40, est: 1 + salto * 0.06, boca: fr > 0.8 ? 'abierta' : 'oChica', vOjo: fr > 0.8 ? 'feliz' : null };
    },
    terminar() { VIDA.bicho = null; },
  },
  acercarse: {
    dur: () => 3200, peso: () => P.atencion < 60 ? 2.5 : 1,
    hacer(fr, v, now) {
      const e = entraSale(fr, 0.3, 0.25);
      if (fr > 0.4 && fr < 0.42 && !v.ya) { v.ya = 1; VIDA.txt = { t: '¿Hola?', fin: millis() + 1100 }; }
      return { esc: 1 + e * 0.22, dy: e * 30, pxv: 0, pyv: 0.1, rot: Math.sin(now / 600) * 0.05 * e, brillo: true, ceja: 0.4 };
    },
  },
  acostarse: {
    dur: () => 5000, peso: () => P.energia < 45 ? 3 : 0.4,
    hacer(fr, v, now) {
      const e = entraSale(fr, 0.2, 0.2);
      return { dy: e * 40, est: 1 - e * 0.1, parpado: e * 0.55, boca: 'neutra', rot: e * 0.05, pyv: 0.4 * e };
    },
  },
  cantito: {
    dur: () => 3500, peso: () => P.animo > 65 ? 1.5 : 0.3,
    hacer(fr, v, now) {
      const e = entraSale(fr, 0.1, 0.1);
      if (!v.n || now > v.n) { v.n = now + 420; vSfx([1046, 1175, 1318, 1568][random(4)], 110); VIDA.notas = (VIDA.notas || []).concat([{ t: now, x: 260 + random(40), y: 100 }]); }
      return { rot: Math.sin(now / 230) * 0.08 * e, dx: Math.sin(now / 460) * 8 * e, vOjo: 'contento', boca: 'o', mej: true };
    },
  },
};

function elegirConducta() {
  const ks = Object.keys(CONDUCTAS).filter(k => !VIDA.ultimas.includes(k));
  let tot = 0; const pesos = ks.map(k => { const p = Math.max(0, CONDUCTAS[k].peso()); tot += p; return p; });
  let r = Math.random() * tot;
  for (let i = 0; i < ks.length; i++) { r -= pesos[i]; if (r <= 0) return ks[i]; }
  return ks[0];
}
function polvo() { for (let i = 0; i < 8; i++) VIDA.polvo.push({ x: 200 + VIDA.posX + (i - 4) * 14, y: 292, vx: (i - 4) * 18, v: 1 }); }
function vidaLibre(m) {
  return m === M_NORMAL && !P.dormida && !(typeof ovlActivo === 'function' && ovlActivo()) && !escId && !(typeof hablando !== 'undefined' && hablando)
    && !(typeof JX !== 'undefined' && JX.id) && !(typeof tUltCar !== 'undefined' && tUltCar && millis() - tUltCar < 3000);
}
// se llama en cada cuadro: devuelve los cambios para el cuerpo y la cara (o null)
function vidaPropia(now, m) {
  const r = { dx: 0, dy: 0, rot: 0, est: 1, sx: 1, esc: 1 };
  // mareo por sacudir el celular
  if (now < VIDA.mareo) {
    const k = (VIDA.mareo - now) / 2600;
    return Object.assign(r, { rot: Math.sin(now / 90) * 0.2 * k, dx: Math.sin(now / 140) * 16 * k + VIDA.posX, vOjo: 'espiral', boca: 'ondas' });
  }
  const libre = vidaLibre(m);
  if (VIDA.act && (!libre || now > VIDA.fin)) {
    const c = CONDUCTAS[VIDA.act]; if (c.terminar) c.terminar(VIDA.v);
    VIDA.act = null; VIDA.prox = now + random(3500, 9000);
  }
  if (!VIDA.act && libre && now > VIDA.prox) {
    if (!VIDA.prox) { VIDA.prox = now + 5000; }
    else {
      const k = elegirConducta(), c = CONDUCTAS[k];
      VIDA.act = k; VIDA.ini = now; VIDA.fin = now + c.dur(); VIDA.v = {};
      VIDA.ultimas = [k].concat(VIDA.ultimas).slice(0, 3);
      if (k !== 'pasear' && Math.random() < 0.35) VIDA.posObj = 0;      // a veces vuelve al medio
      if (c.empezar) c.empezar(VIDA.v);
    }
  }
  // si no hace nada, de a poco vuelve al centro
  if (VIDA.act !== 'pasear') VIDA.posX += (VIDA.posObj - VIDA.posX) * 0.02;
  r.dx = VIDA.posX;
  // los dragones flotan aleteando
  let aleteoObj = 0;
  if (esDragon() && m !== M_SLEEPING && m !== M_SICK) { aleteoObj = 0.3; r.dy += -14 + Math.sin(now / 650) * 7; r.rot += Math.sin(now / 1300) * 0.03; }
  if (VIDA.act) {
    const fr = (now - VIDA.ini) / (VIDA.fin - VIDA.ini);
    const o = CONDUCTAS[VIDA.act].hacer(Math.min(1, Math.max(0, fr)), VIDA.v, now) || {};
    if (o.dx) r.dx += o.dx;
    for (const k of ['dy', 'rot']) if (o[k]) r[k] += o[k];
    for (const k of ['est', 'sx', 'esc']) if (o[k] !== undefined) r[k] = o[k];
    for (const k of ['vOjo', 'boca', 'pxv', 'pyv', 'ceja', 'parpado', 'brillo']) if (o[k] !== undefined && o[k] !== null) r[k] = o[k];
    if (o.mej) r.mej = true;
    if (o.vuelo) aleteoObj = o.vuelo;
  }
  VIDA.aleteo = (VIDA.aleteo || 0) + (aleteoObj - (VIDA.aleteo || 0)) * 0.08;
  VIDA.altura = -r.dy;
  // inclinar el celular: se resbala para el lado que baja
  if (Math.abs(VIDA.inclS) > 12 && m !== M_SLEEPING) { const k = ci((Math.abs(VIDA.inclS) - 12) / 30, 0, 1) * Math.sign(VIDA.inclS); r.dx += k * 45; r.rot += k * 0.12; if (Math.abs(k) > 0.6 && !r.vOjo) r.vOjo = 'sorpresa'; }
  return r;
}
// cosas que dibuja la vida propia: mariposa, notitas, polvo y globitos de texto
function vidaExtras(c, now) {
  const b = VIDA.bicho;
  if (b && b.x !== undefined && !b.va) {
    const a = Math.abs(Math.sin(now / 70));
    for (const s of [-1, 1]) elip(c, b.x + s * 7 * a, b.y, 7 * a + 1, 9, s < 0 ? '#ff8ad1' : '#ffb3e3', '#8a2a6a', 0, 1.2);
    linea(c, [b.x, b.y - 7, b.x, b.y + 7], '#3b2618', 2);
  }
  for (const p of VIDA.polvo) { p.x += p.vx * 0.03; p.v -= 0.04; c.save(); c.globalAlpha = Math.max(0, p.v) * 0.6; circ(c, p.x, p.y - (1 - p.v) * 10, 7 + (1 - p.v) * 8, '#ffffff'); c.restore(); }
  VIDA.polvo = VIDA.polvo.filter(p => p.v > 0);
  if (VIDA.notas) {
    for (const n of VIDA.notas) { const k = (now - n.t) / 1400; if (k > 1) continue; c.save(); c.globalAlpha = 1 - k; c.fillStyle = '#3b2618'; c.font = 'bold 26px sans-serif'; c.fillText('♪', n.x + Math.sin(k * 6) * 8, n.y - k * 60); c.restore(); }
    VIDA.notas = VIDA.notas.filter(n => now - n.t < 1400);
  }
  if (VIDA.txt) {
    if (millis() > VIDA.txt.fin) VIDA.txt = null;
    else {
      const x = Math.max(70, Math.min(330, 200 + VIDA.posX + 70)), y = 52;
      c.save(); c.font = 'bold 22px "Trebuchet MS",sans-serif'; const w = c.measureText(VIDA.txt.t).width + 26;
      rrect(c, x - w / 2, y - 20, w, 38, 18, '#ffffff', '#3b2618', 2.5);
      c.fillStyle = '#3b2618'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(VIDA.txt.t, x, y);
      c.restore();
    }
  }
}

// ---- sacudir e inclinar el celular ----
let ultMov = null, tMov = 0;
window.addEventListener('devicemotion', e => {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const now = millis();
  if (ultMov) {
    const d = Math.abs(a.x - ultMov.x) + Math.abs(a.y - ultMov.y) + Math.abs(a.z - ultMov.z);
    if (d > 28) { VIDA.sacud.push(now); VIDA.sacud = VIDA.sacud.filter(t => now - t < 900); }
    if (VIDA.sacud.length >= 4 && now > VIDA.mareo && !P.dormida && now - tMov > 4000) {
      tMov = now; VIDA.mareo = now + 2600; VIDA.sacud = [];
      VIDA.txt = { t: '¡Me mareo!', fin: now + 1800 }; vSfx(500, 80); vSfx(400, 80); vSfx(300, 120);
      if (typeof P !== 'undefined') { P.atencion = c100(P.atencion + 4); }
    }
  }
  ultMov = { x: a.x, y: a.y, z: a.z };
});
window.addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  VIDA.incl = e.gamma;
  VIDA.inclS += (VIDA.incl - VIDA.inclS) * 0.15;
});
