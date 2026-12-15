// Tadi en caricatura estilo ilustracion: 10 mascotas dibujadas con codigo, con muchas expresiones y gestos de vida
'use strict';
const CW = 400, CH = 300;

// ---------- colores ----------
function hx(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
function tono2(h, k) {            // k > 0 aclara, k < 0 oscurece
  const [r, g, b] = hx(h), f = v => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}
// ---------- ayudas de dibujo ----------
function elip(c, x, y, rx, ry, fill, stroke, rot, lw) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function circ(c, x, y, r, fill, stroke, lw) { elip(c, x, y, r, r, fill, stroke, 0, lw); }
function rrect(c, x, y, w, h, r, fill, stroke, lw) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.stroke(); }
}
function linea(c, pts, color, lw, cerrar, fill) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (cerrar) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (color) { c.strokeStyle = color; c.lineWidth = lw || 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
}
function curva(c, x0, y0, cx, cy, x1, y1, color, lw) {
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1);
  c.strokeStyle = color; c.lineWidth = lw || 3; c.lineCap = 'round'; c.stroke();
}
function gradPiel(c, x, y, r, base) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.45, r * 0.05, x, y, r * 1.15);
  g.addColorStop(0, tono2(base, 0.32)); g.addColorStop(0.55, base); g.addColorStop(1, tono2(base, -0.28));
  return g;
}
// forma peluda: un ovalo con mechones en el borde, sombreado y contorno suave
function peludo(c, x, y, rx, ry, base, op) {
  op = op || {};
  const n = op.n || 46, tu = op.tufo === undefined ? 0.045 : op.tufo, rot = op.rot || 0;
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  const nn = tu > 0 ? Math.max(14, Math.round(n * 0.62)) : 40;
  for (let i = 0; i <= nn; i++) {             // borde de mechones suaves (como nubecitas)
    const a = i / nn * Math.PI * 2, px = Math.cos(a) * rx * (1 - tu * 0.35), py = Math.sin(a) * ry * (1 - tu * 0.35);
    if (i === 0) { c.moveTo(px, py); continue; }
    const am = (i - 0.5) / nn * Math.PI * 2, k = 1 + tu * 1.15;
    c.quadraticCurveTo(Math.cos(am) * rx * k, Math.sin(am) * ry * k, px, py);
  }
  c.closePath();
  c.fillStyle = op.plano ? base : gradPiel(c, 0, 0, Math.max(rx, ry), base); c.fill();
  c.strokeStyle = op.borde || tono2(base, -0.42); c.lineWidth = op.lw || 2.2; c.lineJoin = 'round'; c.stroke();
  if (tu > 0 && op.textura !== false) {        // pelitos finos (siempre iguales para que no titilen)
    c.save(); c.clip();
    let sem = (rx * 73 + ry * 31) | 0;
    const rnd = () => { sem = (sem * 1103515245 + 12345) & 0x7fffffff; return sem / 0x7fffffff; };
    const nPel = Math.min(260, (rx * ry) / 38 | 0);
    for (let i = 0; i < nPel; i++) {
      const a2 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()), px2 = Math.cos(a2) * rx * d, py2 = Math.sin(a2) * ry * d;
      const ang = Math.atan2(py2 / ry, px2 / rx) + (rnd() - 0.5) * 0.6, L = 6 + rnd() * 8;
      c.strokeStyle = rnd() < 0.5 ? tono2(base, 0.28) : tono2(base, -0.18); c.globalAlpha = 0.28 + rnd() * 0.25; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(px2, py2); c.lineTo(px2 + Math.cos(ang) * L, py2 + Math.sin(ang) * L); c.stroke();
    }
    c.restore(); c.globalAlpha = 1;
  }
  if (!op.sinMechones && tu > 0) {
    c.globalAlpha = 0.5;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      curva(c, Math.cos(a) * rx * 0.8, Math.sin(a) * ry * 0.8, Math.cos(a + 0.05) * rx * 0.88, Math.sin(a + 0.05) * ry * 0.88, Math.cos(a + 0.03) * rx * 0.94, Math.sin(a + 0.03) * ry * 0.94, tono2(base, -0.22), 2);
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
function corazonC(c, x, y, s, fill) {
  c.beginPath(); c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  c.fillStyle = fill; c.fill(); c.strokeStyle = '#7a1030'; c.lineWidth = 2.5; c.stroke();
  elip(c, x - s * 0.4, y - s * 0.3, s * 0.22, s * 0.14, '#ffffffaa');
}
function estrellaC(c, x, y, r, fill, rot) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
  c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = '#8a5a00'; c.lineWidth = 2.5; c.stroke();
}
function bigotes(c, x, y, lado, color, largo) {
  largo = largo || 70;
  for (let k = -1; k <= 1; k++) curva(c, x, y + k * 8, x + lado * largo * 0.5, y + k * 10 - 4, x + lado * largo, y + k * 15, color, 1.8);
}
function narizC(c, x, y, w, h, color) {
  c.beginPath(); c.moveTo(x - w / 2, y - h * 0.3); c.quadraticCurveTo(x, y - h * 0.75, x + w / 2, y - h * 0.3);
  c.quadraticCurveTo(x + w / 2, y + h * 0.35, x, y + h * 0.5); c.quadraticCurveTo(x - w / 2, y + h * 0.35, x - w / 2, y - h * 0.3);
  const g = c.createRadialGradient(x - w * 0.15, y - h * 0.2, 1, x, y, w * 0.7);
  g.addColorStop(0, tono2(color, 0.35)); g.addColorStop(1, color);
  c.fillStyle = g; c.fill(); c.strokeStyle = tono2(color, -0.4); c.lineWidth = 2; c.stroke();
  elip(c, x - w * 0.18, y - h * 0.25, w * 0.16, h * 0.12, '#ffffffbb');
}
function pata(c, x, y, color, rot) {
  peludo(c, x, y, 22, 15, color, { tufo: 0.03, rot: rot || 0, sinMechones: true });
  for (const d of [-8, 0, 8]) curva(c, x + d, y + 2, x + d, y + 8, x + d, y + 12, tono2(color, -0.4), 2);
}

// ---------- las 10 mascotas ----------
const ESPECIES = {
  perro: {
    nombre: 'Perrito', emoji: '🐶', piel: '#e5a04a', fondo: ['#2c7be0', '#93d4ff'],
    ojo: { x: 50, y: 138, r: 27, iris: '#7a4417' }, nariz: { y: 182, w: 52, h: 36, c: '#2a1a14' }, boca: 206, ceja: '#9c6526',
    atras(c, t) {
      peludo(c, 200, 300, 122, 74, '#e5a04a');
      c.save(); c.beginPath(); c.ellipse(200, 252, 92, 22, 0, 0, Math.PI); c.lineWidth = 16; c.strokeStyle = '#d32f2f'; c.stroke(); c.restore();
      const by = 276 + Math.sin(t / 300) * 2;
      c.save(); c.translate(200, by); c.rotate(Math.sin(t / 500) * 0.12);
      for (const s of [-1, 1]) { circ(c, s * 16, -5, 8, '#f6ead2', '#8a6a3a', 2); circ(c, s * 16, 5, 8, '#f6ead2', '#8a6a3a', 2); }
      rrect(c, -16, -7, 32, 14, 5, '#f6ead2'); c.restore();
    },
    cabeza(c) {
      peludo(c, 200, 150, 120, 104, '#e5a04a', { tufo: 0.05 });
      elip(c, 200, 118, 46, 30, '#f3c27c66');
      peludo(c, 200, 200, 70, 48, '#f6dcb0', { tufo: 0.03, sinMechones: true, lw: 2 });
    },
    frente(c, t, est) {
      for (const s of [-1, 1]) {
        const o = (est.oreja * s > 0 ? est.oreja * s : 0) * 0.25;
        c.save(); c.translate(200 + s * 110, 92); c.rotate(-s * (0.18 + o + Math.sin(t / 900 + s) * 0.03 + (est.feliz ? 0.08 : 0) - (est.triste ? 0.12 : 0)));
        peludo(c, 0, 62, 28, 78, '#b86f26', { tufo: 0.03 }); c.restore();
      }
    },
    lengua: true,
  },
  gato: {
    nombre: 'Gatito', emoji: '🐱', piel: '#aaa59e', fondo: ['#7a3fe0', '#c9a3ff'],
    ojo: { x: 52, y: 142, r: 29, iris: '#3fae2a' }, nariz: { y: 184, w: 20, h: 14, c: '#e98a96' }, boca: 196, ceja: '#5a554f',
    atras(c, t, est) {
      peludo(c, 200, 300, 118, 70, '#aaa59e');
      c.save(); c.beginPath(); c.ellipse(200, 250, 86, 20, 0, 0, Math.PI); c.lineWidth = 12; c.strokeStyle = '#d32f2f'; c.stroke(); c.restore();
      const g = c.createRadialGradient(196, 268, 2, 200, 272, 16); g.addColorStop(0, '#fff3a0'); g.addColorStop(1, '#d9a400');
      circ(c, 200, 272, 14, g, '#8a6500', 2.5); linea(c, [192, 276, 208, 276], '#8a6500', 2.5); circ(c, 200, 280, 2.5, '#6a4a00');
      for (const s of [-1, 1]) {
        const tw = Math.sin(t / 1300 + s) * 0.04 + (est.oreja * s > 0 ? -0.2 * est.oreja * s : 0) + (est.triste ? 0.35 : 0);
        c.save(); c.translate(200 + s * 72, 78); c.rotate(s * 0.28 + tw * s);
        linea(c, [-40, 34, 0, -64, 40, 34], '#5a554f', 3, true, gradPiel(c, 0, 0, 50, '#aaa59e'));
        linea(c, [-22, 26, 0, -38, 22, 26], null, 0, true, '#f2a7b0');
        for (const d of [-6, 0, 6]) curva(c, d, 26, d * 1.5, 8, d * 2, -4, '#ffffffcc', 1.5);
        c.restore();
      }
    },
    cabeza(c) {
      peludo(c, 200, 152, 120, 100, '#aaa59e', { tufo: 0.055 });
      c.save(); c.beginPath(); c.ellipse(200, 152, 118, 98, 0, 0, Math.PI * 2); c.clip();
      for (const dx of [-24, 0, 24]) linea(c, [200 + dx, 56, 200 + dx * 0.75, 96], '#4d4944', 8);
      for (const s of [-1, 1]) for (const k of [0, 1, 2]) linea(c, [200 + s * 124, 140 + k * 22, 200 + s * 88, 146 + k * 20], '#4d4944', 7);
      c.restore();
      peludo(c, 200, 200, 66, 42, '#f6f3ee', { tufo: 0.04, sinMechones: true, lw: 1.5, borde: '#cfc9c0' });
    },
    frente(c) { bigotes(c, 158, 198, -1, '#ffffff', 82); bigotes(c, 242, 198, 1, '#ffffff', 82); },
    hocicoGato: true,
  },
  conejo: {
    nombre: 'Conejito', emoji: '🐰', piel: '#e6bd8e', fondo: ['#63a32a', '#dbe86e'],
    ojo: { x: 50, y: 150, r: 26, iris: '#5a3418' }, nariz: { y: 190, w: 18, h: 13, c: '#f08f9f' }, boca: 202, ceja: '#a8794a',
    atras(c, t, est) {
      peludo(c, 200, 302, 112, 68, '#f7eee2');
      const caida = est.triste ? 0.55 : (est.dormida ? 0.45 : 0);
      for (const s of [-1, 1]) {
        const o = (est.oreja * s > 0 ? est.oreja * s : 0) * 0.25;
        c.save(); c.translate(200 + s * 42, 80); c.rotate(s * (0.16 + caida - o) + Math.sin(t / 1100 + s) * 0.04);
        peludo(c, 0, -64, 30, 82, '#e6bd8e', { tufo: 0.03 }); elip(c, 0, -60, 15, 62, '#f4a8b2');
        c.restore();
      }
    },
    cabeza(c) {
      peludo(c, 200, 162, 112, 98, '#e6bd8e', { tufo: 0.05 });
      c.save(); c.beginPath(); c.ellipse(200, 162, 110, 96, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 236, 120, 74, '#fbf3ea'); linea(c, [200, 70, 200, 128], '#fbf3ea', 16);
      c.restore();
      for (const s of [-1, 1]) peludo(c, 200 + s * 34, 206, 34, 26, '#fbf3ea', { tufo: 0.04, sinMechones: true, lw: 1.5, borde: '#e0d2c0' });
    },
    frente(c) { bigotes(c, 170, 202, -1, '#8a6a4a', 64); bigotes(c, 230, 202, 1, '#8a6a4a', 64); },
    dientes: true,
  },
  cobayo: {
    nombre: 'Cobayo', emoji: '🐹', piel: '#a8501e', fondo: ['#ee7410', '#ffc45c'],
    ojo: { x: 58, y: 146, r: 24, iris: '#3a2010' }, nariz: { y: 192, w: 22, h: 15, c: '#f2a0aa' }, boca: 206, ceja: '#6a2e10',
    atras(c, t, est) {
      peludo(c, 200, 300, 128, 72, '#a8501e');
      for (const s of [-1, 1]) { const o = est.oreja * s > 0 ? 0.3 * est.oreja * s : 0; peludo(c, 200 + s * 100, 84, 30, 20, '#7a3510', { rot: s * (0.6 - o), tufo: 0.03 }); }
    },
    cabeza(c) {
      peludo(c, 200, 158, 128, 104, '#a8501e', { tufo: 0.05 });
      c.save(); c.beginPath(); c.ellipse(200, 158, 126, 102, 0, 0, Math.PI * 2); c.clip();
      c.beginPath(); c.moveTo(176, 50); c.quadraticCurveTo(200, 100, 224, 50); c.lineTo(262, 290); c.lineTo(138, 290); c.closePath(); c.fillStyle = '#fbf4ec'; c.fill();
      elip(c, 200, 222, 72, 44, '#fbf4ec');
      c.restore();
    },
    frente(c) { bigotes(c, 168, 200, -1, '#7a4a30', 60); bigotes(c, 232, 200, 1, '#7a4a30', 60); },
  },
  cacatua: {
    nombre: 'Cacatúa', emoji: '🦜', piel: '#f7d73c', fondo: ['#1872d6', '#93d2ff'],
    ojo: { x: 46, y: 140, r: 24, iris: '#2a1a10' }, boca: 0, ceja: '#c9a21a',
    atras(c, t, est) {
      peludo(c, 200, 300, 120, 76, '#aaadb6', { tufo: 0.03 });
      for (const s of [-1, 1]) peludo(c, 200 + s * 104, 284, 40, 70, '#8c8f99', { rot: s * 0.4, tufo: 0.02 });
      const sube = est.sorpresa ? 1.25 : (est.dormida ? 0.65 : 1 + est.oreja * 0.08);
      for (let k = -3; k <= 3; k++) {
        c.save(); c.translate(200 + k * 9, 64); c.rotate(k * 0.16 + 0.25 + Math.sin(t / 700 + k) * 0.05);
        c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-14, -66 * sube, 10 + k * 2, -100 * sube); c.quadraticCurveTo(2, -60 * sube, 8, 0); c.closePath();
        c.fillStyle = k % 2 ? '#f9e45a' : '#f2cc1c'; c.fill(); c.strokeStyle = '#b8920c'; c.lineWidth = 2; c.stroke(); c.restore();
      }
    },
    cabeza(c) {
      peludo(c, 200, 156, 112, 104, '#f7d73c', { tufo: 0.035 });
      c.save(); c.beginPath(); c.ellipse(200, 156, 110, 102, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 290, 140, 80, '#c3c6cf'); c.restore();
      for (const s of [-1, 1]) { const g = c.createRadialGradient(200 + s * 70, 184, 4, 200 + s * 70, 186, 30); g.addColorStop(0, '#ffa040'); g.addColorStop(1, '#f06a1a'); circ(c, 200 + s * 70, 186, 28, g); }
    },
    frente(c, t, est) {
      const ab = est.bocaAbierta;
      c.beginPath(); c.moveTo(176, 168); c.quadraticCurveTo(200, 152, 224, 168); c.quadraticCurveTo(230, 196, 206, 216 - ab * 4); c.quadraticCurveTo(196, 222, 192, 210); c.quadraticCurveTo(176, 196, 176, 168);
      const g = c.createLinearGradient(176, 160, 224, 216); g.addColorStop(0, '#e8b4a6'); g.addColorStop(0.5, '#a2a7b1'); g.addColorStop(1, '#6e737e');
      c.fillStyle = g; c.fill(); c.strokeStyle = '#4a4e58'; c.lineWidth = 2.5; c.stroke();
      if (ab > 0) elip(c, 200, 214 + ab * 5, 14, 3 + ab * 5, '#e86a82', '#4a4e58', 0, 2);
      circ(c, 192, 170, 2.5, '#4a4e58'); circ(c, 208, 170, 2.5, '#4a4e58');
      elip(c, 192, 176, 6, 3, '#ffffff88');
    },
    pico: true,
  },
  hamster: {
    nombre: 'Hámster', emoji: '🐹', piel: '#ea9a43', fondo: ['#139a8e', '#83dccf'],
    ojo: { x: 50, y: 142, r: 24, iris: '#3a2010' }, nariz: { y: 182, w: 18, h: 13, c: '#f2a0aa' }, boca: 194, ceja: '#a8611c',
    atras(c, t, est) {
      peludo(c, 200, 300, 122, 72, '#ea9a43');
      peludo(c, 200, 310, 80, 60, '#fff4e6', { tufo: 0.04, sinMechones: true, lw: 1.5, borde: '#e8d6c0' });
      for (const s of [-1, 1]) { const o = est.oreja * s > 0 ? 6 * est.oreja * s : 0; peludo(c, 200 + s * 84, 64 - o, 30, 30, '#ea9a43', { tufo: 0.03 }); circ(c, 200 + s * 84, 66 - o, 17, '#f5b2b0'); }
    },
    cabeza(c, t, est) {
      const inf = est.comiendo ? 14 : 0;
      peludo(c, 200, 154, 122 + inf, 104, '#ea9a43', { tufo: 0.05 });
      c.save(); c.beginPath(); c.ellipse(200, 154, 120 + inf, 102, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 222, 100 + inf, 62, '#fff4e6'); elip(c, 200, 128, 20, 56, '#fff4e6');
      c.restore();
    },
    frente(c, t, est) {
      bigotes(c, 166, 190, -1, '#8a5a30', 60); bigotes(c, 234, 190, 1, '#8a5a30', 60);
      if (!est.comiendo) {   // semilla de girasol entre las patitas
        c.save(); c.translate(200, 258 + Math.sin(t / 600) * 2); c.rotate(-0.15);
        elip(c, 0, 0, 13, 28, '#2a2a2e', '#111', 0, 2); for (const d of [-6, 0, 6]) linea(c, [d, -24, d * 0.8, 24], '#d8d8de', 1.6); c.restore();
      }
      for (const s of [-1, 1]) peludo(c, 200 + s * 20, 266, 18, 14, '#f8c7c2', { tufo: 0.03, sinMechones: true, rot: s * -0.4 });
    },
  },
  huron: {
    nombre: 'Hurón', emoji: '🦦', piel: '#f2e8d8', fondo: ['#6a3cc4', '#ba98f2'],
    ojo: { x: 48, y: 146, r: 24, iris: '#4a2a14' }, nariz: { y: 188, w: 28, h: 18, c: '#f2a0aa' }, boca: 204, ceja: '#3a2c26',
    atras(c, t, est) {
      peludo(c, 200, 300, 112, 72, '#3e322c');
      c.beginPath(); c.moveTo(118, 244); c.quadraticCurveTo(200, 268, 282, 244); c.lineTo(214, 296); c.lineTo(186, 296); c.closePath();
      c.fillStyle = '#d32f2f'; c.fill(); c.strokeStyle = '#8a1a1a'; c.lineWidth = 2.5; c.stroke();
      linea(c, [130, 248, 186, 262], '#b71c1c', 2); linea(c, [270, 248, 214, 262], '#b71c1c', 2);
      for (const s of [-1, 1]) { const o = est.oreja * s > 0 ? 5 * est.oreja * s : 0; peludo(c, 200 + s * 88, 76 - o, 28, 26, '#efe3cf', { tufo: 0.03 }); circ(c, 200 + s * 88, 78 - o, 14, '#d9aaa6'); }
    },
    cabeza(c) {
      peludo(c, 200, 156, 108, 108, '#f2e8d8', { tufo: 0.045 });
      c.save(); c.beginPath(); c.ellipse(200, 156, 106, 106, 0, 0, Math.PI * 2); c.clip();
      for (const s of [-1, 1]) { elip(c, 200 + s * 56, 146, 56, 30, '#4a3a33', null, s * 0.3); elip(c, 200 + s * 118, 220, 44, 96, '#6a5648'); }
      linea(c, [200, 54, 200, 120], '#6a5648', 10);
      c.restore();
    },
    frente(c) { bigotes(c, 172, 196, -1, '#3a2c26', 66); bigotes(c, 228, 196, 1, '#3a2c26', 66); },
    lengua: true,
  },
  erizo: {
    nombre: 'Erizo', emoji: '🦔', piel: '#f1dbb6', fondo: ['#4a9a26', '#acdc70'],
    ojo: { x: 44, y: 158, r: 23, iris: '#2a1a10' }, nariz: { y: 198, w: 24, h: 18, c: '#2a1a14' }, boca: 214, ceja: '#8a6440',
    atras(c, t, est) {
      const er = est.enojada || est.sorpresa ? 1.12 : 1 + Math.sin(t / 900) * 0.01;
      c.save(); c.translate(200, 168); c.scale(er, er);
      for (let capa = 0; capa < 2; capa++) for (let i = 0; i < 30; i++) {
        const a = Math.PI * (0.92 + i * 1.16 / 29) + capa * 0.05, r1 = 88, r2 = 150 + ((i + capa) % 2) * 16 - capa * 14;
        const b = a - 0.07, d = a + 0.07;
        linea(c, [Math.cos(b) * r1, Math.sin(b) * r1, Math.cos(a) * r2, Math.sin(a) * r2, Math.cos(d) * r1, Math.sin(d) * r1], '#4a321c', 1.5, true, capa ? '#6e4c2c' : '#8f6a42');
        linea(c, [Math.cos(a) * (r2 - 18), Math.sin(a) * (r2 - 18), Math.cos(a) * r2, Math.sin(a) * r2], '#f3e2c0', 3);
      }
      elip(c, 0, 0, 140, 120, '#7a5634', '#4a321c', 0, 2.5);
      c.restore();
      peludo(c, 200, 304, 114, 62, '#7a5634', { tufo: 0.06 });
      for (const s of [-1, 1]) { peludo(c, 200 + s * 82, 100, 20, 18, '#e8c79a', { tufo: 0.02 }); circ(c, 200 + s * 82, 101, 10, '#d9a09a'); }
    },
    cabeza(c) { peludo(c, 200, 178, 98, 86, '#f1dbb6', { tufo: 0.05 }); },
    frente(c) { for (const s of [-1, 1]) pata(c, 200 + s * 58, 272, '#f2b8b0', s * 0.2); },
  },
  gecko: {
    nombre: 'Gecko', emoji: '🦎', piel: '#f5c632', fondo: ['#1a6fc6', '#83c6f2'],
    ojo: { x: 62, y: 128, r: 33, iris: '#5a3410', aro: '#f0b42c' }, boca: 196, ceja: '#b8860b',
    atras(c) {
      peludo(c, 200, 300, 124, 66, '#f5c632', { tufo: 0 });
      for (const s of [-1, 1]) { c.save(); c.translate(200 + s * 110, 276); c.rotate(s * 0.3); peludo(c, 0, 0, 26, 18, '#f5c632', { tufo: 0 }); for (const d of [-14, -4, 6, 16]) circ(c, d * s, 14, 6, '#f8d65a', '#b8860b', 1.5); c.restore(); }
    },
    cabeza(c) {
      c.beginPath(); c.moveTo(74, 170); c.quadraticCurveTo(60, 70, 200, 64); c.quadraticCurveTo(340, 70, 326, 170); c.quadraticCurveTo(306, 252, 200, 254); c.quadraticCurveTo(94, 252, 74, 170);
      c.fillStyle = gradPiel(c, 200, 160, 140, '#f5c632'); c.fill(); c.strokeStyle = '#8a6208'; c.lineWidth = 3; c.stroke();
      c.save(); c.clip();
      for (const [x, y, r] of [[150, 84, 9], [240, 88, 11], [196, 104, 7], [108, 196, 10], [292, 200, 9], [160, 232, 8], [246, 236, 9], [306, 140, 8], [92, 140, 9], [262, 112, 6], [128, 112, 6]]) circ(c, x, y, r, '#5c3a12');
      elip(c, 200, 252, 120, 40, '#fae49a');
      c.restore();
    },
    frente(c) { circ(c, 188, 168, 3, '#6a4a0a'); circ(c, 212, 168, 3, '#6a4a0a'); },
    sonrisaAncha: true, lengua: true,
  },
  ajolote: {
    nombre: 'Ajolote', emoji: '🩷', piel: '#f6b3c3', fondo: ['#0e8db2', '#86dbec'],
    ojo: { x: 66, y: 150, r: 20, iris: '#1a1012' }, boca: 196, ceja: '#d97a94',
    atras(c, t) {
      peludo(c, 200, 300, 116, 64, '#f6b3c3', { tufo: 0 });
      for (const s of [-1, 1]) pata(c, 200 + s * 86, 284, '#f6b3c3', s * 0.4);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        c.save(); c.translate(200 + s * 112, 110 + k * 30); c.rotate(s * (-0.75 + k * 0.42) + Math.sin(t / 600 + k) * 0.07);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 74, -6); c.strokeStyle = '#d63f72'; c.lineWidth = 10; c.lineCap = 'round'; c.stroke();
        for (let j = 1; j < 8; j++) { const x = s * j * 9.5; curva(c, x, -5, x + s * 3, -16, x + s * 8, -24, '#f0709a', 4); curva(c, x, -1, x + s * 3, 10, x + s * 8, 18, '#f0709a', 4); }
        c.restore();
      }
    },
    cabeza(c) {
      peludo(c, 200, 160, 134, 96, '#f6b3c3', { tufo: 0 });
      c.save(); c.globalAlpha = 0.45; for (const [x, y] of [[150, 98], [250, 100], [200, 84], [124, 196], [276, 196], [180, 110], [226, 116]]) circ(c, x, y, 3.5, '#e07894'); c.restore();
    },
    frente() { },
    sonrisaAncha: true,
  },
};
const ESPECIE_ORDEN = ['perro', 'gato', 'conejo', 'cobayo', 'cacatua', 'hamster', 'huron', 'erizo', 'gecko', 'ajolote'];
// ---------- dragones (disenos propios) ----------
function cuernos(c, tipo, col) {
  const os = tono2(col, -0.45);
  for (const s of [-1, 1]) {
    c.save();
    if (tipo === 'curvos') {
      c.beginPath(); c.moveTo(200 + s * 32, 76); c.quadraticCurveTo(200 + s * 62, 34, 200 + s * 106, 8); c.quadraticCurveTo(200 + s * 100, 58, 200 + s * 78, 84); c.closePath();
    } else if (tipo === 'rectos') {
      c.beginPath(); c.moveTo(200 + s * 38, 72); c.lineTo(200 + s * 66, 4); c.lineTo(200 + s * 64, 80); c.closePath();
    } else if (tipo === 'cristal') {
      c.beginPath(); c.moveTo(200 + s * 36, 74); c.lineTo(200 + s * 52, 24); c.lineTo(200 + s * 72, 2); c.lineTo(200 + s * 76, 38); c.lineTo(200 + s * 66, 80); c.closePath();
    } else {   // carnero: espiral al costado
      c.lineCap = 'round';
      c.beginPath(); for (let i = 0; i <= 40; i++) { const a = -1.6 + i / 40 * 4.6, r = 40 - i * 0.62; const x = 200 + s * (104 + Math.cos(a) * r), y = 96 + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = os; c.lineWidth = 24; c.stroke(); c.strokeStyle = col; c.lineWidth = 19; c.stroke();
      for (let i = 4; i < 36; i += 5) { const a = -1.6 + i / 40 * 4.6, r = 40 - i * 0.62; const x = 200 + s * (104 + Math.cos(a) * r), y = 96 + Math.sin(a) * r; circ(c, x, y, 3, tono2(col, -0.2)); }
      c.restore(); continue;
    }
    const g = c.createLinearGradient(200 + s * 40, 80, 200 + s * 90, 0); g.addColorStop(0, tono2(col, -0.1)); g.addColorStop(1, tono2(col, 0.25));
    c.fillStyle = g; c.fill(); c.strokeStyle = os; c.lineWidth = 3; c.stroke();
    if (tipo === 'cristal') { linea(c, [200 + s * 52, 24, 200 + s * 60, 76], '#ffffffaa', 2); elip(c, 200 + s * 62, 34, 4, 10, '#ffffffcc'); }
    else for (const k of [0.3, 0.5, 0.7]) { const x = 200 + s * (44 + k * (tipo === 'rectos' ? 22 : 50)), y = 74 - k * 62; curva(c, x - 8, y + 4, x, y + 8, x + 8, y + 2, os, 2); }
    c.restore();
  }
}
function cresta(c, tipo, col, t) {
  const os = tono2(col, -0.4);
  if (tipo === 'crin') { for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.27; peludo(c, 200 + Math.cos(a) * 112, 150 + Math.sin(a) * 100, 24, 22, col, { tufo: 0.08, textura: false, lw: 2 }); } return; }
  if (tipo === 'aletas') {
    for (const s of [-1, 1]) {
      c.save(); c.translate(200 + s * 112, 138); c.rotate(s * (0.15 + Math.sin(t / 500) * 0.06));
      c.beginPath(); c.moveTo(0, 30); for (let k = 0; k <= 4; k++) { const a = -1.3 + k * 0.32; c.quadraticCurveTo(s * Math.cos(a - 0.16) * 70, Math.sin(a - 0.16) * 70, s * Math.cos(a) * 62, Math.sin(a) * 62); }
      c.lineTo(0, 30); c.fillStyle = col + 'cc'; c.fill(); c.strokeStyle = os; c.lineWidth = 2.5; c.stroke();
      for (let k = 0; k <= 4; k++) { const a = -1.3 + k * 0.32; linea(c, [0, 28, s * Math.cos(a) * 58, Math.sin(a) * 58], os, 2); }
      c.restore();
    }
    return;
  }
  for (let i = 0; i < 7; i++) {
    const a = -2.55 + i * 0.32, x = 200 + Math.cos(a) * 104, y = 150 + Math.sin(a) * 92;
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
    if (tipo === 'hojas') { elip(c, 0, -20, 11, 24, col, os, 0, 2.5); linea(c, [0, -2, 0, -38], os, 1.5); }
    else { c.beginPath(); c.moveTo(-13, 4); c.lineTo(0, -26 - (i % 2) * 6); c.lineTo(13, 4); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = os; c.lineWidth = 2.5; c.stroke(); }
    c.restore();
  }
}
function alitas(c, col, t) {
  const os = tono2(col, -0.45), mem = tono2(col, -0.12);
  const a = typeof VIDA !== 'undefined' ? (VIDA.aleteo || 0) : 0;       // 0 quieto .. 1 volando
  const bate = Math.sin(t / (420 - 330 * a)) * (0.12 + 0.55 * a), tam = 1 + 0.45 * a;
  for (const s of [-1, 1]) {
    c.save(); c.translate(200 + s * 120, 262 - 20 * a); c.rotate(s * (-0.35 - 0.35 * a + bate)); c.scale(s * tam, tam);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(20, -70); c.quadraticCurveTo(46, -60, 62, -40); c.quadraticCurveTo(54, -30, 58, -14); c.quadraticCurveTo(44, -12, 40, 2); c.quadraticCurveTo(24, -2, 16, 12); c.closePath();
    c.fillStyle = mem; c.fill(); c.strokeStyle = os; c.lineWidth = 3; c.stroke();
    linea(c, [0, 0, 20, -70], os, 4); linea(c, [6, -20, 58, -14], os, 2); linea(c, [8, -10, 40, 2], os, 2);
    c.restore();
  }
}
function dragon(o) {
  const os = tono2(o.piel, -0.42), hocico = o.hocico;
  return {
    nombre: o.nombre, emoji: '🐉', piel: o.piel, fondo: o.fondo,
    ojo: { x: 58, y: 140, r: 32, iris: o.iris, aro: o.aro }, boca: 232, ceja: tono2(o.piel, -0.4), sonrisaAncha: true, lengua: true, dragon: true,
    atras(c, t) {
      alitas(c, o.piel, t);
      peludo(c, 200, 300, 118, 64, o.piel, { tufo: 0, textura: false, borde: os, lw: 3 });
      elip(c, 200, 300, 58, 52, hocico, os, 0, 2); for (const y of [262, 276, 290]) curva(c, 152, y, 200, y + 8, 248, y, tono2(hocico, -0.25), 2);
      cresta(c, o.cresta, o.crestaC, t);
      cuernos(c, o.cuernos, o.cuernoC);
      for (const s of [-1, 1]) for (const k of [0, 1]) { c.save(); c.translate(200 + s * (116 - k * 6), 168 + k * 26); c.rotate(s * (1.2 + k * 0.3)); c.beginPath(); c.moveTo(-10, 0); c.lineTo(0, -24); c.lineTo(10, 0); c.closePath(); c.fillStyle = o.crestaC; c.fill(); c.strokeStyle = tono2(o.crestaC, -0.4); c.lineWidth = 2; c.stroke(); c.restore(); }
    },
    cabeza(c) {
      peludo(c, 200, 148, 122, 100, o.piel, { tufo: 0, textura: false, borde: os, lw: 3 });
      c.save(); c.beginPath(); c.ellipse(200, 148, 120, 98, 0, 0, Math.PI * 2); c.clip();
      for (let y = 66; y < 130; y += 16) for (let x = 120 + ((y / 16) % 2) * 12; x < 290; x += 24) { if (Math.abs(x - 200) < 30 && y > 100) continue; curva(c, x - 9, y, x, y + 7, x + 9, y, tono2(o.piel, -0.14), 2); }
      if (o.manchas) for (const [x, y, r] of [[104, 120, 8], [298, 116, 9], [120, 96, 5], [280, 92, 6]]) circ(c, x, y, r, o.manchas);
      c.restore();
      const g = c.createRadialGradient(200, 196, 10, 200, 208, 90); g.addColorStop(0, tono2(hocico, 0.15)); g.addColorStop(1, hocico);
      elip(c, 200, 208, 82, 46, g, os, 0, 3);
    },
    frente(c, t, est) {
      for (const s of [-1, 1]) { elip(c, 200 + s * 16, 194, 6, 4, tono2(o.piel, -0.55), null, s * 0.4); }
      if (o.bigotes) for (const s of [-1, 1]) { curva(c, 200 + s * 60, 214, 200 + s * 120, 224, 200 + s * 150, 270 + Math.sin(t / 500) * 6, tono2(o.crestaC, -0.2), 4); }
      // a veces le sale humito (o una llamita si esta contenta)
      const f = (t % 7000) / 1000;
      if (!est.dormida && f < 1.3) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const kk = f / 1.3 + k * 0.18; if (kk > 1) continue;
        c.save(); c.globalAlpha = (1 - kk) * 0.7;
        if (est.feliz && o.fuego) { elip(c, 200 + s * (16 + kk * 18), 186 - kk * 50, 5 + kk * 5, 8 + kk * 6, kk < 0.4 ? '#ffd84a' : '#ff7a2a'); }
        else circ(c, 200 + s * (16 + kk * 22), 186 - kk * 46, 5 + kk * 9, '#e8e8f0');
        c.restore();
      }
    },
  };
}
Object.assign(ESPECIES, {
  brasa: dragon({ nombre: 'Dragón Brasa', piel: '#ff7a3d', hocico: '#ffd6a0', iris: '#7a2a00', aro: '#ffb020', cuernos: 'curvos', cuernoC: '#fff0d0', cresta: 'pinchos', crestaC: '#ffcf3a', fondo: ['#6a1a3a', '#ff9a5a'], fuego: true }),
  escarcha: dragon({ nombre: 'Dragón Escarcha', piel: '#8fd3ff', hocico: '#eef9ff', iris: '#2a4a9a', aro: '#bfe6ff', cuernos: 'cristal', cuernoC: '#e8fbff', cresta: 'pinchos', crestaC: '#ffffff', fondo: ['#1b3a7a', '#9fd8ff'] }),
  musgo: dragon({ nombre: 'Dragón Musgo', piel: '#7ccf6a', hocico: '#eaf7b8', iris: '#6a3a10', aro: '#f2c94c', cuernos: 'rectos', cuernoC: '#c9a26a', cresta: 'hojas', crestaC: '#3f9a4a', fondo: ['#1f5a3a', '#a8e6a0'], manchas: '#5aa84a' }),
  lavanda: dragon({ nombre: 'Dragona Lavanda', piel: '#c8a2ff', hocico: '#fbe9ff', iris: '#6a2a8a', aro: '#ff9ad5', cuernos: 'curvos', cuernoC: '#fff2fa', cresta: 'crin', crestaC: '#ff9ccd', fondo: ['#4a2a7a', '#f0c0ff'] }),
  sol: dragon({ nombre: 'Dragón Sol', piel: '#ffd24a', hocico: '#fff3c4', iris: '#8a4a00', aro: '#ff8a2a', cuernos: 'carnero', cuernoC: '#c97a2a', cresta: 'crin', crestaC: '#ff9a3a', fondo: ['#b8460a', '#ffe08a'], bigotes: true, fuego: true }),
  marea: dragon({ nombre: 'Dragón Marea', piel: '#3fc9b8', hocico: '#d8fff4', iris: '#1a4a6a', aro: '#7ae0ff', cuernos: 'rectos', cuernoC: '#e0fff8', cresta: 'aletas', crestaC: '#2a8fd0', fondo: ['#0a4a6a', '#7ae6e0'], manchas: '#2aa89a' }),
});
ESPECIE_ORDEN.push('brasa', 'escarcha', 'musgo', 'lavanda', 'sol', 'marea');


// ---------- ojos brillantes ----------
// v: abierto | sorpresa | suplica | feliz | contento | cerrado | apretado | x | corazon | estrella | espiral | dinero
function ojoC(c, cx, cy, r, sp, v, o) {
  const os = '#2a1610';
  if (v === 'feliz' || v === 'contento') {
    c.beginPath(); c.arc(cx, cy + r * 0.45, r * 0.85, Math.PI * 1.12, Math.PI * 1.88); c.strokeStyle = os; c.lineWidth = 6; c.lineCap = 'round'; c.stroke();
    if (v === 'contento') { const s = o.lado; curva(c, cx + s * r * 0.75, cy + r * 0.05, cx + s * r * 0.95, cy - r * 0.12, cx + s * r * 1.08, cy - r * 0.08, os, 3); }
    return;
  }
  if (v === 'cerrado') { c.beginPath(); c.arc(cx, cy - r * 0.25, r * 0.8, Math.PI * 0.18, Math.PI * 0.82); c.strokeStyle = os; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); const s = o.lado; curva(c, cx + s * r * 0.7, cy + r * 0.3, cx + s * r * 0.9, cy + r * 0.45, cx + s * r * 1.0, cy + r * 0.38, os, 2.5); return; }
  if (v === 'apretado') { const s = o.lado; linea(c, [cx - s * r * 0.8, cy - r * 0.55, cx + s * r * 0.5, cy, cx - s * r * 0.8, cy + r * 0.55], os, 6); return; }
  if (v === 'x') { linea(c, [cx - r * 0.55, cy - r * 0.55, cx + r * 0.55, cy + r * 0.55], os, 6); linea(c, [cx - r * 0.55, cy + r * 0.55, cx + r * 0.55, cy - r * 0.55], os, 6); return; }
  if (v === 'corazon') { corazonC(c, cx, cy, r * (1 + Math.sin(o.t / 110) * 0.12), '#ff3d6e'); return; }
  if (v === 'estrella') { estrellaC(c, cx, cy, r * 1.25, '#ffd84a', o.t / 400 * o.lado); return; }
  if (v === 'espiral') { c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.32 * o.lado + o.t / 150 * o.lado, rr = 1 + i * r / 60; c.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } c.strokeStyle = os; c.lineWidth = 3.5; c.stroke(); return; }
  if (v === 'dinero') { circ(c, cx, cy, r * 1.05, '#ffd84a', '#8a5a00'); c.fillStyle = '#7a5a00'; c.font = 'bold ' + (r * 1.4 | 0) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', cx, cy + 2); return; }
  const grande = v === 'sorpresa' ? 1.12 : (v === 'suplica' ? 1.1 : 1);
  const ab = Math.max(0.07, o.abierto);
  const rx = r * 0.9 * grande, ry = r * 1.04 * grande * ab;
  c.save();
  elip(c, cx, cy, rx, ry, '#ffffff');
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.clip();
  const ir = r * (v === 'sorpresa' ? 0.55 : 0.8), px = cx + o.px * r * 0.3, py = cy + o.py * r * 0.26 + r * 0.06;
  const g = c.createRadialGradient(px, py + ir * 0.35, ir * 0.1, px, py, ir);
  g.addColorStop(0, tono2(sp.ojo.iris, 0.45)); g.addColorStop(0.7, sp.ojo.iris); g.addColorStop(1, tono2(sp.ojo.iris, -0.55));
  circ(c, px, py, ir, g);
  if (sp.ojo.aro) circ(c, px, py, ir, null, sp.ojo.aro, 3);
  const pu = ir * (v === 'sorpresa' ? 0.35 : (o.dilata ? 0.62 : 0.5));
  circ(c, px, py, pu, '#140a06');
  elip(c, px - ir * 0.38, py - ir * 0.42, ir * 0.34, ir * 0.28, '#ffffff');
  circ(c, px + ir * 0.36, py + ir * 0.34, ir * 0.13, '#ffffff');
  if (o.brillo || v === 'suplica') { estrellaC(c, px + ir * 0.3, py - ir * 0.45, ir * 0.18, '#ffffff', 0); elip(c, px, py + ir * 0.62, ir * 0.55, ir * 0.12, '#ffffff66'); }
  c.restore();
  if (o.parpado > 0) {
    c.save(); c.beginPath(); c.ellipse(cx, cy, rx + 2, ry + 2, 0, 0, Math.PI * 2); c.clip();
    c.translate(cx, cy); c.rotate(o.angulo || 0);
    const hp = (ry * 2 + 10) * o.parpado;
    c.fillStyle = sp.piel; c.fillRect(-rx - 14, -ry - 14, rx * 2 + 28, hp + 10);
    c.restore();
    c.save(); c.translate(cx, cy); c.rotate(o.angulo || 0); linea(c, [-rx, -ry + (ry * 2 + 10) * o.parpado - 4, rx, -ry + (ry * 2 + 10) * o.parpado - 4], os, 4); c.restore();
  } else {
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = os; c.lineWidth = 4.5; c.stroke();
    const s = o.lado; curva(c, cx + s * rx * 0.82, cy - ry * 0.55, cx + s * rx * 1.05, cy - ry * 0.75, cx + s * rx * 1.15, cy - ry * 0.68, os, 3);
  }
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.2, Math.PI * 0.8); c.strokeStyle = '#2a161055'; c.lineWidth = 2; c.stroke();
}
function cejaC(c, cx, cy, lado, ang, alto, color) {
  // ang > 0: preocupada (la punta de adentro sube); ang < 0: enojada (baja)
  const xi = cx - lado * 4, xo = cx + lado * 22;
  c.save(); c.globalAlpha = 0.9;
  curva(c, xi, cy - alto - ang * 9, (xi + xo) / 2, cy - alto - 5, xo, cy - alto + ang * 4, color, 5.5);
  c.restore();
}
// ---------- bocas ----------
function bocaC(c, x, y, v, sp, t, lenguaFuera) {
  if (sp.pico) return;
  const an = sp.sonrisaAncha ? 1.7 : 1, os = '#3a1a12';
  const gato = () => { c.beginPath(); c.moveTo(x - 15 * an, y - 3); c.quadraticCurveTo(x - 7 * an, y + 9, x, y); c.quadraticCurveTo(x + 7 * an, y + 9, x + 15 * an, y - 3); c.strokeStyle = os; c.lineWidth = 3.5; c.lineCap = 'round'; c.stroke(); };
  const abierta = (h, w, lengua) => {
    c.beginPath(); c.moveTo(x - w * an, y - 2); c.quadraticCurveTo(x, y + h * 1.6, x + w * an, y - 2); c.quadraticCurveTo(x, y + 4, x - w * an, y - 2); c.closePath();
    c.fillStyle = '#7a1e2a'; c.fill(); c.strokeStyle = os; c.lineWidth = 3.5; c.stroke();
    c.save(); c.clip(); elip(c, x, y + h * 0.95, w * 0.62 * an, h * 0.5, '#f0728c'); c.restore();
    if (lengua && sp.lengua) { const g = c.createLinearGradient(x, y, x, y + h * 1.6); g.addColorStop(0, '#f27a92'); g.addColorStop(1, '#e0506e'); c.beginPath(); c.ellipse(x, y + h * 0.95, 14, h * 0.75, 0, 0, Math.PI); c.fillStyle = g; c.fill(); c.strokeStyle = os; c.lineWidth = 2.5; c.stroke(); linea(c, [x, y + h * 0.75, x, y + h * 1.4], '#c04060', 2); }
  };
  switch (v) {
    case 'gato': gato(); break;
    case 'sonrisa': if (sp.hocicoGato) gato(); else { c.beginPath(); c.moveTo(x - 20 * an, y - 3); c.quadraticCurveTo(x, y + 16, x + 20 * an, y - 3); c.strokeStyle = os; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); } break;
    case 'abierta': abierta(20, 20, true); break;
    case 'grande': abierta(26, 26, true); break;
    case 'risa': abierta(28 + Math.sin(t / 60) * 4, 28, false); break;
    case 'bostezo': elip(c, x, y + 14, 16 * an, 22, '#7a1e2a', os, 0, 3.5); elip(c, x, y + 26, 10, 7, '#f0728c'); break;
    case 'o': elip(c, x, y + 8, 10, 12, '#7a1e2a', os, 0, 3); break;
    case 'oChica': elip(c, x, y + 5, 6, 6, '#7a1e2a', os, 0, 3); break;
    case 'triste': c.beginPath(); c.moveTo(x - 16, y + 10); c.quadraticCurveTo(x, y - 4, x + 16, y + 10); c.strokeStyle = os; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); break;
    case 'puchero': c.beginPath(); c.moveTo(x - 9, y + 6); c.quadraticCurveTo(x, y - 2, x + 9, y + 6); c.strokeStyle = os; c.lineWidth = 4; c.stroke(); elip(c, x, y + 3, 5, 3, '#e07a8a'); break;
    case 'enojo': linea(c, [x - 18, y + 8, x - 9, y + 1, x, y + 8, x + 9, y + 1, x + 18, y + 8], os, 4); break;
    case 'ondas': c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(x - 18 + i * 1.8, y + 4 + Math.sin(i * 0.9 + t / 200) * 3.5); c.strokeStyle = os; c.lineWidth = 3.5; c.stroke(); break;
    case 'come': { const ab = (fl(t / 180) % 2) ? 12 : 3; elip(c, x, y + 5, 14 * an, ab, '#7a1e2a', os, 0, 3); break; }
    case 'habla': { const h = 4 + (fl(t / 70) % 4) * 3; elip(c, x, y + 5, 11 * an, h, '#7a1e2a', os, 0, 3); elip(c, x, y + 5 + h * 0.5, 7, h * 0.35, '#f0728c'); break; }
    default: linea(c, [x - 9, y + 3, x + 9, y + 3], os, 3.5);
  }
  if (lenguaFuera && (v === 'sonrisa' || v === 'gato')) { elip(c, x + 3, y + 9, 8, 9, '#f0728c', os, 0, 2.5); linea(c, [x + 3, y + 3, x + 3, y + 13], '#c04060', 1.5); }
  if (sp.dientes && (v === 'sonrisa' || v === 'gato' || v === 'abierta' || v === 'grande')) { rrect(c, x - 9, y + 2, 18, 15, 3, '#ffffff', os, 2.5); linea(c, [x, y + 3, x, y + 16], os, 1.5); }
}

// ---------- gestos de vida (orejas, olfateo, ladeo, lengüita...) ----------
const VIVO = { oreja: 0, orejaFin: 0, orejaProx: 0, orejaLado: 1, olf: 0, olfFin: 0, olfProx: 0, ladeo: 0, ladeoFin: 0, ladeoProx: 0, ladeoLado: 1, blep: 0, blepProx: 0, sonrisaFin: 0, sonrisaProx: 0, corazones: [], tCor: 0 };
function vidaAnimal(now, m) {
  const V = VIVO, quieta = m === M_SLEEPING;
  if (!V.orejaProx) { V.orejaProx = now + 2500; V.olfProx = now + 4000; V.ladeoProx = now + 9000; V.blepProx = now + 20000; V.sonrisaProx = now + 7000; }
  if (!quieta && now > V.orejaProx) { V.orejaProx = now + random(2500, 7000); V.orejaFin = now + 450; V.orejaLado = random(2) ? 1 : -1; }
  V.oreja = now < V.orejaFin ? V.orejaLado * Math.abs(Math.sin((V.orejaFin - now) / 450 * Math.PI * 3)) : 0;
  if (!quieta && now > V.olfProx) { V.olfProx = now + random(5000, 12000); V.olfFin = now + 900; }
  V.olf = now < V.olfFin ? Math.sin(now / 45) * 2.5 : 0;
  if (!quieta && m === M_NORMAL && now > V.ladeoProx) { V.ladeoProx = now + random(12000, 26000); V.ladeoFin = now + 2200; V.ladeoLado = random(2) ? 1 : -1; }
  const k = V.ladeoFin > now ? Math.min(1, (V.ladeoFin - now) / 400, (2200 - (V.ladeoFin - now)) / 400) : 0;
  V.ladeo = Math.max(0, k) * 0.16 * V.ladeoLado;
  if (!quieta && m === M_NORMAL && now > V.blepProx) { V.blepProx = now + random(25000, 60000); V.blep = now + 1600; }
  if (!quieta && m === M_NORMAL && now > V.sonrisaProx) { V.sonrisaProx = now + random(8000, 20000); V.sonrisaFin = now + 1800; }
  V.corazones = V.corazones.filter(h => now - h.t < 1800);
}
function corazonesMimo(now) {
  if (now - VIVO.tCor < 280 || VIVO.corazones.length >= 6) return;
  VIVO.tCor = now; VIVO.corazones.push({ t: now, x: 120 + random(0, 160), s: random(8, 14) });
}

// ---------- fondo y extras ----------
function fondoC(c, now, m, sp) {
  const g = c.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, sp.fondo[0]); g.addColorStop(1, sp.fondo[1]);
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  const rg = c.createRadialGradient(200, 150, 20, 200, 150, 220); rg.addColorStop(0, '#ffffff55'); rg.addColorStop(1, '#ffffff00');
  c.fillStyle = rg; c.fillRect(0, 0, CW, CH);
  c.save(); c.globalAlpha = 0.18; for (let i = 0; i < 9; i++) circ(c, (i * 131 + now / 90) % (CW + 60) - 30, 30 + (i * 77) % 230, 10 + (i % 4) * 7, '#ffffff'); c.restore();
  if (P.especie === 'ajolote') for (let i = 0; i < 6; i++) { const y = CH - ((now / 25 + i * 60) % (CH + 20)); circ(c, 30 + i * 64 + Math.sin(now / 400 + i) * 6, y, 5 + i % 3 * 2, '#ffffff33', '#ffffff99', 1.5); }
  const h = new Date().getHours();
  const noche = (h >= 21 || h < 7) || m === M_SLEEPING;
  if (P.luzApagada && m === M_SLEEPING) { c.fillStyle = '#05051aee'; c.fillRect(0, 0, CW, CH); }
  else if (noche) {
    c.fillStyle = '#0a0a3a88'; c.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 14; i++) circ(c, (i * 97) % CW, (i * 53) % 110, 1.5 + (i % 3 === 0 && fl(now / 600 + i) % 2 ? 1 : 0), '#ffffffcc');
    circ(c, 52, 44, 20, '#fff4c2'); circ(c, 62, 38, 18, tono2(sp.fondo[0], -0.45));
  }
}
function textoBurbuja(c, t, yArriba) {
  t = String(t); c.font = 'bold 22px "Trebuchet MS",sans-serif';
  const w = Math.min(CW - 30, c.measureText(t).width + 30), x = (CW - w) / 2, y = yArriba === undefined ? 250 : yArriba;
  c.save(); c.shadowColor = '#0006'; c.shadowBlur = 8; c.shadowOffsetY = 3;
  rrect(c, x, y, w, 40, 18, '#ffffff'); c.restore();
  rrect(c, x, y, w, 40, 18, null, '#3b2618', 2.5);
  c.fillStyle = '#2a1a10'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, CW / 2, y + 21, w - 20);
}
function extrasC(c, now, m) {
  for (const n of notas) {
    if (!n.on) continue;
    const x = n.x * CW / 128, y = n.y * CH / 64;
    c.fillStyle = ['#ff4f7b', '#7a5cff', '#ffd84a'][(n.t + (fl(x) % 3)) % 3];
    c.font = 'bold 32px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeStyle = '#3b2618'; c.lineWidth = 3; c.strokeText(n.t ? '♫' : '♪', x, y); c.fillText(n.t ? '♫' : '♪', x, y);
  }
  for (const h of VIVO.corazones) { const k = (now - h.t) / 1800; c.save(); c.globalAlpha = Math.max(0, 1 - k); corazonC(c, h.x + Math.sin(k * 8) * 8, 200 - k * 150, h.s, '#ff5a86'); c.restore(); }
  for (let i = 0; i < P.cacas; i++) {
    const x = 34 + i * 44, y = 282;
    elip(c, x, y, 19, 8, '#7a4a22', '#3b2010', 0, 2); elip(c, x, y - 10, 14, 7, '#8a5628', '#3b2010', 0, 2); elip(c, x, y - 19, 8, 6, '#9a6232', '#3b2010', 0, 2);
    if (fl(now / 400 + i) % 2) linea(c, [x - 6, y - 30, x - 2, y - 40, x - 6, y - 48], '#7bc96f', 2.5);
  }
  if (P.higiene < 30 && !P.dormida) {
    const fx = 200 + Math.cos(now / 420) * 150, fy = 60 + Math.sin(now / 230) * 25;
    circ(c, fx, fy, 4, '#222'); elip(c, fx - 4, fy - 5, 4, 2.5, '#ffffffcc'); elip(c, fx + 4, fy - 5, 4, 2.5, '#ffffffcc');
  }
  if (alertaOn && fl(now / 500) % 2) { circ(c, 370, 30, 18, '#ff4f4f', '#7a1010'); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 370, 31); }
  if (!P.dormida && regaloListo() && fl(now / 600) % 2) { rrect(c, 312, 14, 30, 26, 4, '#ff6fb5', '#7a1040'); linea(c, [327, 14, 327, 40], '#ffd84a', 5); linea(c, [312, 25, 342, 25], '#ffd84a', 5); }
  if (typeof comidaVis !== 'undefined' && comidaVis) {
    const tam = 90 * (1 - comidaVis.f * 0.85);
    c.font = (tam | 0) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(['🍎', '🍔', '🍦', '🍲', '🌶️', '🧉'][comidaVis.i] || '🍪', 200, 236);
    for (let k = 0; k < 4; k++) circ(c, 170 + ((now / 7 + k * 23) % 60), 270 - ((now / 9 + k * 11) % 30), 3, '#c98a4a');
  }
  if (deseo && !P.dormida && m === M_NORMAL) {
    circ(c, 330, 56, 30, '#ffffffee', '#3b2618', 2.5); circ(c, 300, 92, 7, '#ffffffee', '#3b2618', 2); circ(c, 290, 106, 4, '#ffffffee', '#3b2618', 1.5);
    c.font = '30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['', '⚽', '🤗', '💬'][deseo] || '💭', 330, 58);
  }
  if (penFin !== 0 && antes(now, penFin) && penBuf) textoBurbuja(c, penBuf);
}

// ---------- la mascota entera ----------
let capaCanvas = null;
function capaDe(c0) {
  if (!capaCanvas) capaCanvas = document.createElement('canvas');
  if (capaCanvas.width !== c0.canvas.width || capaCanvas.height !== c0.canvas.height) { capaCanvas.width = c0.canvas.width; capaCanvas.height = c0.canvas.height; }
  return capaCanvas;
}
function dibujarAnimal(c0, now, m, op) {
  op = op || {};
  let c = c0;
  const sp = ESPECIES[P.especie] || ESPECIES.perro;
  const dorm = m === M_SLEEPING;
  if (!op.quieto) vidaAnimal(now, m);
  const V = op.quieto ? { oreja: 0, olf: 0, ladeo: 0, blep: 0, sonrisaFin: 0 } : VIVO;
  c0.save();
  fondoC(c0, now, m, sp);
  if (dorm && P.luzApagada) {
    c0.fillStyle = '#fff'; c0.font = 'bold 40px sans-serif'; c0.textAlign = 'center';
    const yo = (fl(now / 700) % 3) * 8; c0.fillText('z', 190, 170 - yo); c0.fillText('Z', 220, 140 - yo);
    c0.restore(); return;
  }
  const esc_ = !op.sinEscena && escId && m === M_NORMAL && !P.dormida && antes(now, escFin) ? escId : 0;
  const tEsc = now - escIni;
  let vOjo = 'abierto', boca = 'sonrisa', abierto = 1, parpado = 0, angulo = 0, pxv = 0, pyv = 0, ladoD = 0, ladoI = 0;
  let dx = 0, dy = 0, rot = 0, ceja = 0, cejaAlto = 0, mejillas = P.animo > 72 || m === M_HAPPY, tinte = null, brillo = false, dilata = false, estira = 1;
  const est = { feliz: false, triste: false, dormida: dorm, sorpresa: false, enojada: false, comiendo: false, bocaAbierta: 0, oreja: V.oreja };
  const mimado = !op.quieto && tUltCar && now - tUltCar < 2600 && !dorm;
  if (m === M_NORMAL) {
    dx = Math.sin(now / 1400) * 6; dy = Math.sin(now / 1900) * 3;
    const per = P.parpadeo === 0 ? 6500 : (P.parpadeo === 2 ? 2500 : 4200);
    const pest = op.parpadeo !== undefined ? op.parpadeo : (now % per) < 140;
    if (pest) abierto = 0.07;
    const gui = antes(now, winkFin) && !pest;
    let gx = gzX + sacX, gy = gzY + sacY;
    if (idleAct && antes(now, idleFin) && !pest && !op.quieto) {
      let fr = (now - idleIni) / (idleFin - idleIni); fr = fr < 0 ? 0 : (fr > 1 ? 1 : fr);
      const en = fr < 0.2 ? fr / 0.2 : (fr > 0.8 ? (1 - fr) / 0.2 : 1);
      if (idleAct === 1) { gx += idleGX * en; gy += idleGY * en; rot = idleGX * 0.006 * en; }
      else if (idleAct === 2) { ladoI = 7 * en; ladoD = -7 * en; boca = 'oChica'; }
      else if (idleAct === 3) { gx += Math.cos(fr * 12.5) * 8 * en; gy += Math.sin(fr * 12.5) * 7 * en; }
      else if (idleAct === 4) { parpado = 0.35 * en; gx -= 5 * en; ceja = -0.6 * en; boca = 'puchero'; }
      else if (idleAct === 5) { vOjo = en > 0.4 ? 'apretado' : 'abierto'; boca = 'bostezo'; dy -= 4 * en; estira = 1 + 0.04 * en; }
      else if (idleAct === 6) { parpado = 0.45 * en; gx += idleGX * en; gy += 3 * en; boca = 'neutra'; ceja = 0.4 * en; }
      else if (idleAct === 7 && ((fr > 0.05 && fr < 0.3) || (fr > 0.5 && fr < 0.75))) abierto = 0.07;
      else if (idleAct === 8) { parpado = (0.5 + 0.5 * Math.sin(fr * 11)) * 0.6 * en; dy += 5 * en; }
      else if (idleAct === 9) { vOjo = 'contento'; boca = 'o'; estira = 1 + 0.06 * en; dy -= 8 * en; }
      else if (idleAct === 10) { gx -= 7 * en; gy -= 7 * en; boca = 'puchero'; ceja = 0.5 * en; rot = -0.06 * en; }
    }
    const mira = op.mira !== undefined ? op.mira : miraS;
    gx += mira * 9;
    pxv = ci(gx / 10, -1, 1); pyv = ci(gy / 9, -1, 1);
    if (gui) est.guino = true;
    if (now < V.sonrisaFin && boca === 'sonrisa') boca = 'abierta';
    if (P.enferma) boca = 'ondas'; else if (P.enojo > 60) { boca = 'triste'; ceja = -0.5; } else if (P.comida < 25) { boca = 'oChica'; ceja = 0.5; } else if (P.animo > 82 && boca === 'sonrisa') boca = 'abierta';
    if (P.humor < -0.35) ceja = Math.max(ceja, 0.4);
    if (!op.quieto && deseo) { vOjo = 'suplica'; ceja = 0.8; brillo = true; }
    if (!op.quieto && ofendida && aun(now, ofendidaFin)) { pxv = ofSide; pyv = 0.2; ceja = -0.4; boca = 'puchero'; mejillas = true; rot = -ofSide * 0.08; }
    if (!op.quieto && antes(now, tEscucha)) { rot = 0.12; est.oreja = 0.8; abierto = 1.08; brillo = true; }
    rot += V.ladeo;
  } else if (m === M_SLEEPY) { parpado = 0.58; pyv = 0.5; boca = 'oChica'; dy = 5; ceja = 0.3; }
  else if (dorm) { vOjo = 'cerrado'; boca = 'neutra'; dy = 6 + Math.sin(now / 2700) * 3; mejillas = true; }
  else if (m === M_HUNGRY) { pyv = 0.85; ceja = 0.9; boca = 'oChica'; brillo = true; }
  else if (m === M_ATTENTION) { abierto = 1.08; boca = 'abierta'; dy = Math.sin(now / 150) * 5; ceja = 0.4; cejaAlto = 6; brillo = true; dilata = true; }
  else if (m === M_ANGRY) { parpado = 0.3; angulo = 0.3; ceja = -1; boca = 'enojo'; dx = random(-2, 3); est.enojada = true; tinte = '#ff2a2a26'; }
  else if (m === M_HAPPY || m === M_DANCE) { vOjo = 'feliz'; boca = 'grande'; est.feliz = true; mejillas = true; cejaAlto = 5; }
  else if (m === M_EATING) { vOjo = fl(now / 220) % 3 ? 'contento' : 'abierto'; boca = 'come'; est.comiendo = true; mejillas = true; }
  else if (m === M_SURPRISED) { vOjo = 'sorpresa'; boca = 'o'; est.sorpresa = true; dy = -5; cejaAlto = 10; est.oreja = 1; }
  else if (m === M_LISTEN) { abierto = 1.1; boca = 'oChica'; dy = -3; rot = 0.13; est.oreja = 0.8; brillo = true; }
  else if (m === M_SICK) { parpado = 0.42; pyv = 0.5; boca = 'ondas'; dx = Math.sin(now / 500) * 4; tinte = '#6ad15a30'; ceja = 0.8; }
  else if (m === M_NOISE) { vOjo = 'apretado'; boca = 'ondas'; dx = random(-3, 4); ceja = -0.6; }
  if (m === M_DANCE) { dx = Math.sin(now / 260) * 18; dy = -12 * pulso; rot = Math.sin(now / 260) * 0.12; pulso *= 0.85; }
  if (mimado && m !== M_ANGRY) { vOjo = 'contento'; boca = 'sonrisa'; mejillas = true; rot = Math.sin(now / 300) * 0.05; corazonesMimo(now); }
  if (hablando && balbSuena && (m === M_NORMAL || m === M_ATTENTION || m === M_LISTEN || m === M_HUNGRY || m === M_SICK)) boca = 'habla';
  if (esc_) {
    if (esc_ === 1) { vOjo = 'corazon'; boca = 'abierta'; mejillas = true; }
    else if (esc_ === 2) { vOjo = 'estrella'; boca = 'grande'; }
    else if (esc_ === 3) { vOjo = 'espiral'; boca = 'ondas'; rot = Math.sin(tEsc / 200) * 0.1; }
    else if (esc_ === 4) { vOjo = 'dinero'; boca = 'grande'; }
    else if (esc_ === 5) { boca = 'sonrisa'; }
    else if (esc_ === 6) { vOjo = 'feliz'; boca = 'abierta'; }
    else if (esc_ === 7) { vOjo = 'x'; boca = 'ondas'; }
    else if (esc_ === 9) { dy = (tEsc % 700) < 130 ? -18 : 0; boca = 'o'; vOjo = (tEsc % 700) < 130 ? 'sorpresa' : 'abierto'; }
    else if (esc_ === 10) { if (tEsc < 1100) { vOjo = 'apretado'; boca = 'o'; dy = -tEsc / 120; } else { vOjo = 'contento'; boca = 'abierta'; dy = 8; } }
    else if (esc_ === 11) { vOjo = 'feliz'; boca = 'risa'; dy = Math.sin(tEsc / 55) * 3; mejillas = true; }
    else if (esc_ === 12) { pyv = -0.9; pxv = -0.3; boca = 'o'; ceja = 0.3; cejaAlto = 8; }
    else if (esc_ === 13) { vOjo = 'feliz'; boca = 'abierta'; }
    else if (esc_ === 14) { vOjo = 'feliz'; boca = 'grande'; mejillas = true; }
    else { vOjo = 'abierto'; boca = 'triste'; ceja = 1; pyv = 0.5; est.triste = true; brillo = true; }
  }
  if (aun(now, headNoFin)) { dx = Math.sin((now - (headNoFin - 1000)) / 110) * 14; ceja = -0.5; boca = 'puchero'; }
  // vida propia: cosas que hace sola (pasear, saltar, estirarse, esconderse...)
  let sxV = 1, escV = 1;
  if (!op.quieto && typeof vidaPropia === 'function') {
    const v = vidaPropia(now, m);
    if (v) {
      dx += v.dx; dy += v.dy; rot += v.rot; estira *= v.est; sxV = v.sx; escV = v.esc;
      if (v.vOjo) vOjo = v.vOjo; if (v.boca) boca = v.boca;
      if (v.pxv !== undefined) pxv = v.pxv; if (v.pyv !== undefined) pyv = v.pyv;
      if (v.ceja !== undefined) ceja = v.ceja; if (v.parpado !== undefined) parpado = Math.max(parpado, v.parpado);
      if (v.brillo) brillo = true; if (v.mej) mejillas = true;
    }
  }
  est.bocaAbierta = { grande: 2.2, abierta: 1.6, risa: 3, bostezo: 3, o: 1.5, oChica: 0.8, come: (fl(now / 180) % 2) * 2, habla: (fl(now / 70) % 3) * 0.8, ondas: 0.5 }[boca] || 0;
  est.feliz = est.feliz || vOjo === 'feliz' || vOjo === 'contento';
  if (tinte) { const cc = capaDe(c0); c = cc.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cc.width, cc.height); c.setTransform(c0.getTransform()); }
  c.save();
  if (typeof usaImagen === 'function' && usaImagen()) {      // estilo ilustracion o foto
    pintarImagen(c, now, m, { sx: sxV, esc: escV, vOjo, abierto, parpado, angulo, dx, dy, rot, estira, mejillas, tinte, brillo, pxv, triste: est.triste, guino: est.guino, esc: esc_, dorm });
  } else {
  // cuerpo y cabeza
  const resp = 1 + Math.sin(now / 1900) * 0.012;
  { const alto = Math.max(0, -dy), k = Math.max(0.25, 1 - alto / 180); c.save(); c.globalAlpha = 0.22 * k; elip(c, 200 + dx * 0.5, 296, 130 * k, 14 * k, '#000'); c.restore(); }
  if (typeof escalaEtapa === 'function') {                    // bebe mas chiquita; con gorro baja un poco para que entre
    const eg = escalaEtapa(); c.translate(200, 318); c.scale(eg, eg); c.translate(-200, -318);
    if (hayCabeza()) c.translate(0, 14);
  }
  c.translate(CW / 2 + dx, CH / 2 + dy + 40); c.rotate(rot); c.scale(resp * sxV * escV, resp * estira * escV); c.translate(-CW / 2, -CH / 2 - 40);
  sp.atras(c, now, est);
  sp.cabeza(c, now, est);
  if (tinte) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = tinte; c.fillRect(-50, -50, CW + 100, CH + 100); c.restore(); }
  if (mejillas && m !== M_ANGRY && m !== M_SICK) {
    for (const lado of [-1, 1]) { const mx = 200 + lado * (sp.ojo.x + 22), my = sp.ojo.y + 40; const g = c.createRadialGradient(mx, my, 2, mx, my, 24); g.addColorStop(0, '#ff7a9acc'); g.addColorStop(1, '#ff7a9a00'); elip(c, mx, my, 24, 15, g); }
  }
  const r = sp.ojo.r * (etapa === 0 ? 1.1 : (etapa === 2 ? 0.95 : 1));
  for (const lado of [-1, 1]) {
    const cx = 200 + lado * sp.ojo.x, cy = sp.ojo.y;
    let v = vOjo;
    if (lado === 1 && est.guino && v === 'abierto') v = 'contento';
    ojoC(c, cx, cy, r, sp, v, { t: now - escIni, lado, abierto, px: pxv + (lado < 0 ? ladoI : ladoD) / 10, py: pyv, parpado, angulo: angulo * -lado, brillo, dilata });
    if (!['corazon', 'estrella', 'dinero', 'espiral'].includes(v)) cejaC(c, cx, cy - r * 1.05, lado, ceja, 10 + cejaAlto + (v === 'sorpresa' ? 6 : 0), sp.ceja);
  }
  if (esc_ === 5) {
    const yy = sp.ojo.y + (tEsc < 450 ? -(450 - tEsc) / 6 : 0);
    for (const lado of [-1, 1]) rrect(c, 200 + lado * sp.ojo.x - 36, yy - 24, 72, 46, 14, '#1d1d2a', '#000', 3);
    linea(c, [200 - sp.ojo.x + 36, yy - 10, 200 + sp.ojo.x - 36, yy - 10], '#000', 6);
    for (const lado of [-1, 1]) linea(c, [200 + lado * sp.ojo.x - 18, yy + 8, 200 + lado * sp.ojo.x - 4, yy - 12], '#ffffff88', 4);
  }
  if (sp.nariz) narizC(c, 200 + V.olf, sp.nariz.y - Math.abs(V.olf) * 0.4, sp.nariz.w, sp.nariz.h, sp.nariz.c);
  if (sp.boca) bocaC(c, 200, sp.boca, boca, sp, now, now < V.blep);
  sp.frente(c, now, est);
  if (typeof accCartoon === 'function') accCartoon(c, now, m, sp, r);
  if (m === M_SURPRISED && !esc_) { c.fillStyle = '#ff4f4f'; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.fillText('!', 318, 70); c.fillText('!', 342, 86); }
  const by = sp.boca || 210;
  if (m === M_HUNGRY && fl(now / 900) % 2) elip(c, 216, by + 22 + (now % 900) / 60, 5, 8, '#9fe2ff', '#4a8ab0', 0, 2);
  if (m === M_SICK || (!esc_ && P.enferma && m === M_NORMAL)) elip(c, 200 + sp.ojo.x + 36, sp.ojo.y - 22 + (fl(now / 300) % 5) * 3, 6, 9, '#9fe2ff', '#4a8ab0', 0, 2);
  if (est.triste) { const ty = sp.ojo.y + 22 + (tEsc / 30) % 60; elip(c, 200 - sp.ojo.x + 8, ty, 6, 9, '#9fe2ff', '#4a8ab0', 0, 2); }
  if (!op.quieto && idleAct === 5 && antes(now, idleFin) && m === M_NORMAL) elip(c, 200 - sp.ojo.x - 18, sp.ojo.y + 10, 4, 6, '#9fe2ff', '#4a8ab0', 0, 1.5);
  if (m === M_ANGRY) for (const lado of [-1, 1]) { c.save(); c.globalAlpha = 0.75; const y = 60 - (now / 20) % 30; circ(c, 200 + lado * 120, y, 12, '#ffffff'); circ(c, 200 + lado * 132, y - 10, 9, '#ffffff'); c.restore(); }
  if (esc_ === 3) for (let k = 0; k < 3; k++) { const a = tEsc / 300 + k * 2.1; estrellaC(c, 200 + Math.cos(a) * 110, 60 + Math.sin(a) * 16, 11, '#ffd84a', a); }
  if (esc_ === 10 && tEsc > 1100) for (let k = 0; k < 6; k++) circ(c, 170 + k * 12 + random(-4, 5), by + 20 + (tEsc - 1100) / 12 + random(0, 8), 3, '#9fe2ff');
  if (esc_ === 11) for (const lado of [-1, 1]) elip(c, 200 + lado * (sp.ojo.x + 28), sp.ojo.y + 18 + (tEsc / 40) % 24, 5, 8, '#9fe2ff', '#4a8ab0', 0, 2);
  if (esc_ === 12) { const g = c.createRadialGradient(200, 30, 2, 200, 34, 26); g.addColorStop(0, '#fffbd0'); g.addColorStop(1, fl(tEsc / 180) % 2 ? '#ffe14a' : '#ffc400'); circ(c, 200, 34, 20, g, '#8a6a00'); rrect(c, 191, 52, 18, 12, 3, '#9a9a9a', '#555'); }
  if (esc_ === 13) { circ(c, 60, 50, 26, '#ffd84a', '#c48a00'); for (let k = 0; k < 8; k++) { const a = k * 0.785 + tEsc / 500; linea(c, [60 + Math.cos(a) * 34, 50 + Math.sin(a) * 34, 60 + Math.cos(a) * 46, 50 + Math.sin(a) * 46], '#f5a623', 5); } }
  if (esc_ === 14) {
    linea(c, [168, 66, 200, -4, 232, 66], '#8a1050', 3, true, '#ff6fb5'); circ(c, 200, -4, 9, '#ffd84a', '#8a6a00');
    for (let i = 0; i < 18; i++) { c.fillStyle = ['#ff4f7b', '#ffd84a', '#2bb3ff', '#7bc96f'][i % 4]; c.fillRect((i * 83 + tEsc / 6) % CW, (tEsc / 5 + i * 37) % CH, 7, 7); }
  }
  if (esc_ === 9 && (tEsc % 700) < 300) { c.fillStyle = '#2a1a10'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('hic!', 320, 70); }
  if (dorm) {
    c.fillStyle = '#ffffff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
    const yo = (fl(now / 700) % 3) * 8; c.fillText('z', 300, 90 - yo); c.font = 'bold 44px sans-serif'; c.fillText('Z', 332, 62 - yo / 2);
    if (!op.sinExtras && aun(now, suenoFin)) {
      circ(c, 82, 62, 40, '#ffffffdd', '#3b2618', 2); circ(c, 118, 106, 9, '#ffffffdd', '#3b2618', 2); circ(c, 130, 124, 5, '#ffffffdd', '#3b2618', 1.5);
      if (suenoTipo === 0) corazonC(c, 82, 64, 16, '#ff4f7b'); else if (suenoTipo === 1) { c.fillStyle = '#7a5cff'; c.font = 'bold 40px sans-serif'; c.fillText('♪', 82, 76); } else estrellaC(c, 82, 62, 20, '#ffd84a', now / 400);
    }
  }
  }  // fin del dibujo animado
  c.restore();
  if (tinte) { c0.save(); c0.setTransform(1, 0, 0, 1, 0, 0); c0.drawImage(capaCanvas, 0, 0); c0.restore(); }
  c0.restore();
  if (typeof climaFrente === 'function') climaFrente(c0, now);
  if (!op.quieto && typeof vidaExtras === 'function') vidaExtras(c0, now);
  if (typeof escAnim !== 'undefined' && escAnim && !op.quieto) escAnimC(c0, now, sp);
  if (!op.sinExtras) { extrasC(c0, now, m); if (typeof fxEstrellas === 'function') fxEstrellas(c0, now); }
}
function dibujarPixeles(c) {
  c.fillStyle = '#0b0a24'; c.fillRect(0, 0, CW, CH);
  const sx = CW / 128, sy = CH / 64;
  c.fillStyle = '#8cebff';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (BUF[y * 128 + x]) c.fillRect(x * sx, y * sy, sx + 0.3, sy + 0.3);
}

// ---------- decorados de las animaciones (bano, escoba, mate, carteles, fotos, pelota) ----------
function cacaC(c, x, y) {
  elip(c, x, y, 19, 8, '#7a4a22', '#3b2010', 0, 2); elip(c, x, y - 10, 14, 7, '#8a5628', '#3b2010', 0, 2); elip(c, x, y - 19, 8, 6, '#9a6232', '#3b2010', 0, 2);
}
function mateC(c, x, y, sorbo, nivel, now) {
  c.save(); c.translate(x, y);
  // bombilla
  linea(c, [4, -20, 26, -84], '#8e939c', 7); linea(c, [4, -20, 26, -84], '#e8ebf0', 2.5); rrect(c, 19, -92, 15, 9, 3, '#b8bcc4', '#6a6f78', 2);
  if (sorbo) for (let k = 0; k < 3; k++) { const t = ((now / 40 + k * 9) % 26) / 26; circ(c, 4 + 22 * t, -20 - 64 * t, 2.5, '#8bc34a'); }
  // calabaza
  const g = c.createRadialGradient(-12, -2, 4, 0, 12, 46); g.addColorStop(0, '#d8b77a'); g.addColorStop(1, '#6e4f22');
  c.beginPath(); c.moveTo(-28, -18); c.bezierCurveTo(-46, 10, -30, 46, 0, 46); c.bezierCurveTo(30, 46, 46, 10, 28, -18); c.closePath();
  c.fillStyle = g; c.fill(); c.strokeStyle = '#4a3010'; c.lineWidth = 2.5; c.stroke();
  for (const d of [-14, 0, 14]) curva(c, d, -12, d * 1.3, 14, d * 0.9, 40, '#5a3c1688', 1.5);
  elip(c, 0, -18, 30, 9, '#d7dbe2', '#6a6f78', 0, 2.5);
  elip(c, 0, -19, 24, 6, nivel > 10 ? '#5f9426' : '#8aa860');
  elip(c, -12, 4, 6, 12, '#ffffff33');
  if (!sorbo && nivel > 30) { c.save(); c.globalAlpha = 0.5; for (let k = 0; k < 2; k++) { const t = ((now / 30 + k * 40) % 80) / 80; curva(c, -8 + k * 14, -26 - t * 30, -2 + k * 14 + Math.sin(now / 200 + k) * 6, -36 - t * 30, -8 + k * 14, -48 - t * 30, '#ffffff', 3); } c.restore(); }
  c.restore();
}
function escAnimC(c, now, sp) {
  const e = escAnim;
  if (e.tipo === 'banio') {
    linea(c, [360, -10, 360, 26, 262, 26], '#8e939c', 11); linea(c, [360, -10, 360, 26, 262, 26], '#c9ced6', 4);
    elip(c, 250, 38, 40, 14, '#c9ced6', '#6a6f78', 0, 2.5);
    c.save(); c.globalAlpha = 0.75;
    for (let i = 0; i < 26; i++) { const x = 210 + ((i * 37) % 90) - 45 + Math.sin(i) * 30 - 40 * ((i * 13 % 7) / 7); const y = 50 + ((now / 2.2 + i * 53) % 230); linea(c, [x, y, x - 3, y + 12], '#5ab8ff', 3); }
    c.restore();
    for (let i = 0; i < 12; i++) { const x = i * 36 + Math.sin(now / 300 + i) * 4; circ(c, x, 292, 24 + (i % 3) * 6, '#ffffff', '#cfe8ff', 2); }
    for (let k = 0; k < 8; k++) { const x = 20 + (k * 53 + now / 30) % 360, y = 280 - ((now / 12 + k * 41) % 220); circ(c, x, y, 5 + k % 3 * 3, '#ffffff55', '#ffffffcc', 1.5); elip(c, x - 2, y - 2, 2, 1.5, '#fff'); }
  } else if (e.tipo === 'escoba') {
    const x = -90 + e.f * 580;
    for (let k = 0; k < e.n; k++) { const cx = Math.max(34 + k * 44, x + 70 + k * 30); if (cx < 430) cacaC(c, cx, 282); }
    c.save(); c.globalAlpha = 0.5; for (let k = 0; k < 6; k++) circ(c, x - 30 - ((now / 20 + k * 17) % 60), 280 - ((now / 30 + k * 11) % 26), 6 + k % 3 * 3, '#c8b8a0'); c.restore();
    c.save(); c.translate(x, 0); c.rotate(-0.25 + Math.sin(now / 90) * 0.12);
    linea(c, [10, 120, 0, 258], '#8a5a2a', 9); linea(c, [10, 120, 0, 258], '#c08a50', 3);
    c.beginPath(); c.moveTo(-18, 254); c.lineTo(18, 254); c.lineTo(36, 300); c.lineTo(-36, 300); c.closePath(); c.fillStyle = '#f0c040'; c.fill(); c.strokeStyle = '#8a6a10'; c.lineWidth = 2.5; c.stroke();
    for (let d = -28; d <= 28; d += 8) linea(c, [d * 0.5, 258, d, 298], '#c89a20', 1.5);
    rrect(c, -20, 248, 40, 10, 3, '#d94a4a', '#7a1a1a', 2);
    c.restore();
  } else if (e.tipo === 'mate') {
    if (e.fx !== null && e.fx !== undefined) {
      if (e.fx <= 0.56) mateC(c, 178, 256, e.sorbo, e.nivel, now);
      else mateC(c, Math.min(CW + 60, e.fx * CW), 222 + Math.sin(now / 200) * 4, false, e.nivel, now);
    }
    if (e.texto) textoBurbuja(c, e.texto, 12);
  } else if (e.tipo === 'msg') {
    c.save(); c.shadowColor = '#0006'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    const h = e.b ? 86 : 58; rrect(c, 40, 14, 320, h, 22, '#ffffff'); c.restore();
    rrect(c, 40, 14, 320, h, 22, null, '#3b2618', 2.5);
    c.fillStyle = '#2a1a10'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 30px "Trebuchet MS",sans-serif'; c.fillText(e.a, 200, 14 + (e.b ? 30 : 29), 300);
    if (e.b) { c.fillStyle = '#6a4a3a'; c.font = 'bold 19px "Trebuchet MS",sans-serif'; c.fillText(e.b, 200, 74, 300); }
  } else if (e.tipo === 'cuenta') {
    c.save(); c.shadowColor = '#0006'; c.shadowBlur = 12; circ(c, 330, 70, 50, '#ffffff'); c.restore();
    circ(c, 330, 70, 50, null, '#3b2618', 3);
    c.fillStyle = '#ff3d6e'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.n, 330, 74);
    c.font = '34px sans-serif'; c.fillText('📸', 70, 60);
  } else if (e.tipo === 'flash') {
    c.fillStyle = '#ffffffee'; c.fillRect(0, 0, CW, CH);
  } else if (e.tipo === 'pelota') {
    const sh = Math.max(0.3, 1 - (290 - e.y) / 260);
    c.save(); c.globalAlpha = 0.25; elip(c, e.x, 292, 26 * sh, 6 * sh, '#000'); c.restore();
    c.save(); c.translate(e.x, e.y); c.rotate(now / 150);
    circ(c, 0, 0, 24, '#ff4f4f');
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 24, 0, Math.PI * 2 / 3); c.closePath(); c.fillStyle = '#ffffff'; c.fill();
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 24, Math.PI * 4 / 3, Math.PI * 2); c.closePath(); c.fillStyle = '#2b8bff'; c.fill();
    circ(c, 0, 0, 24, null, '#3b2618', 2.5); circ(c, 0, 0, 5, '#ffd84a', '#3b2618', 1.5); elip(c, -8, -10, 6, 4, '#ffffffaa');
    c.restore();
  }
}
