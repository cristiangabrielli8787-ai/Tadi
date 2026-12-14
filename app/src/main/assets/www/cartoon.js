// Tadi en caricatura: 10 mascotas dibujadas con codigo, con todas las caras de la version de ojos
'use strict';
const CW = 400, CH = 300;          // tamano logico del dibujo
const OL = '#3b2618';              // color del contorno
const LW = 5;

// ---------- ayudas de dibujo ----------
function elip(c, x, y, rx, ry, fill, stroke, rot) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = LW; c.stroke(); }
}
function circ(c, x, y, r, fill, stroke) { elip(c, x, y, r, r, fill, stroke); }
function rrect(c, x, y, w, h, r, fill, stroke, lw) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || LW; c.stroke(); }
}
function trazo(c, pts, color, lw, cerrar, fill) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (cerrar) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (color) { c.strokeStyle = color; c.lineWidth = lw || LW; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
}
function curva(c, x0, y0, cx, cy, x1, y1, color, lw) {
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1);
  c.strokeStyle = color; c.lineWidth = lw || LW; c.lineCap = 'round'; c.stroke();
}
function corazonC(c, x, y, s, fill) {
  c.beginPath(); c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  c.fillStyle = fill; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
}
function estrellaC(c, x, y, r, fill, rot) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
  c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
}
function bigotes(c, x, y, lado, color) {
  for (let k = -1; k <= 1; k++) curva(c, x, y + k * 9, x + lado * 40, y + k * 12 - 4, x + lado * 75, y + k * 16, color || OL, 2.5);
}

// ---------- las 10 mascotas ----------
// cada una: colores, donde van los ojos, tipo de ojo y como se dibuja la cabeza
const ESPECIES = {
  perro: {
    nombre: 'Perrito', emoji: '🐶', piel: '#f2b25c', ojo: { x: 46, y: 148, r: 21, tipo: 'grande', iris: '#5a3216' }, boca: 218,
    atras(c) { elip(c, 200, 290, 115, 60, '#f2b25c', OL); elip(c, 200, 300, 60, 40, '#fbe1b6'); },
    cabeza(c) {
      elip(c, 200, 165, 112, 98, '#f2b25c', OL);
      elip(c, 200, 214, 60, 44, '#fbe1b6');
      c.save(); c.globalAlpha = 0.35; elip(c, 200, 98, 40, 22, '#ffd59a'); c.restore();
    },
    adelante(c, t, est) {
      for (const s of [-1, 1]) {   // orejas caidas
        c.save(); c.translate(200 + s * 104, 150); c.rotate(s * (0.32 + Math.sin(t / 900) * 0.04 + (est.feliz ? -0.12 : 0)));
        elip(c, 0, 30, 34, 72, '#d48a35', OL); c.restore();
      }
      c.beginPath(); c.moveTo(178, 190); c.quadraticCurveTo(200, 180, 222, 190); c.quadraticCurveTo(222, 210, 200, 214); c.quadraticCurveTo(178, 210, 178, 190);
      c.fillStyle = '#2a1a12'; c.fill(); elip(c, 192, 192, 7, 4, '#ffffffaa');
      curva(c, 200, 214, 200, 222, 200, 222, OL, 3);
    },
    lengua: true,
  },
  gato: {
    nombre: 'Gatito', emoji: '🐱', piel: '#a9a49c', ojo: { x: 48, y: 150, r: 23, tipo: 'grande', iris: '#86c05a' }, boca: 212,
    atras(c, t) {
      elip(c, 200, 292, 112, 58, '#a9a49c', OL);
      for (const s of [-1, 1]) {
        const tw = Math.sin(t / 1300 + s) * 0.05;
        c.save(); c.translate(200 + s * 70, 95); c.rotate(s * 0.25 + tw);
        trazo(c, [-38, 30, 0, -62, 38, 30], OL, LW, true, '#a9a49c'); trazo(c, [-20, 22, 0, -36, 20, 22], null, 0, true, '#f2a7b0');
        c.restore();
      }
    },
    cabeza(c) {
      elip(c, 200, 168, 112, 94, '#a9a49c', OL);
      c.save(); c.beginPath(); c.ellipse(200, 168, 110, 92, 0, 0, Math.PI * 2); c.clip();
      for (const dx of [-22, 0, 22]) trazo(c, [200 + dx, 82, 200 + dx * 0.7, 110], '#6c6760', 7);
      for (const s of [-1, 1]) for (const k of [0, 1]) trazo(c, [200 + s * 112, 168 + k * 22, 200 + s * 82, 172 + k * 20], '#6c6760', 7);
      c.restore();
      elip(c, 186, 214, 26, 20, '#f4f0ea'); elip(c, 214, 214, 26, 20, '#f4f0ea');
    },
    adelante(c) {
      trazo(c, [190, 198, 210, 198, 200, 209], OL, 3, true, '#f0919c');
      bigotes(c, 160, 214, -1, '#5a544c'); bigotes(c, 240, 214, 1, '#5a544c');
    },
  },
  conejo: {
    nombre: 'Conejito', emoji: '🐰', piel: '#e4b483', ojo: { x: 46, y: 160, r: 18, tipo: 'boton' }, boca: 222,
    atras(c, t, est) {
      elip(c, 200, 295, 108, 56, '#f8efe4', OL);
      const caida = est.triste ? 0.6 : (est.dormida ? 0.45 : 0);
      for (const s of [-1, 1]) {
        c.save(); c.translate(200 + s * 40, 95); c.rotate(s * (0.18 + caida) + Math.sin(t / 1100 + s) * 0.04);
        elip(c, 0, -62, 30, 78, '#e4b483', OL); elip(c, 0, -58, 15, 58, '#f3b9b9'); c.restore();
      }
    },
    cabeza(c) {
      elip(c, 200, 175, 104, 92, '#e4b483', OL);
      c.save(); c.beginPath(); c.ellipse(200, 175, 102, 90, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 250, 110, 70, '#f8efe4'); trazo(c, [200, 85, 200, 140], '#f8efe4', 14);
      c.restore();
    },
    adelante(c) {
      elip(c, 200, 206, 10, 7, '#e88a9a', OL);
      rrect(c, 191, 228, 18, 16, 3, '#ffffff', OL, 3); trazo(c, [200, 229, 200, 243], OL, 2);
      bigotes(c, 172, 214, -1, '#7a5a40'); bigotes(c, 228, 214, 1, '#7a5a40');
    },
    dientes: true,
  },
  cobayo: {
    nombre: 'Cobayo', emoji: '🐹', piel: '#b8582b', ojo: { x: 56, y: 158, r: 17, tipo: 'boton' }, boca: 226,
    atras(c) {
      elip(c, 200, 292, 125, 58, '#b8582b', OL);
      for (const s of [-1, 1]) elip(c, 200 + s * 98, 96, 26, 20, '#8a3d1c', OL, s * 0.5);
    },
    cabeza(c) {
      elip(c, 200, 172, 122, 98, '#b8582b', OL);
      c.save(); c.beginPath(); c.ellipse(200, 172, 120, 96, 0, 0, Math.PI * 2); c.clip();
      c.beginPath(); c.moveTo(178, 70); c.quadraticCurveTo(200, 110, 222, 70); c.lineTo(250, 280); c.lineTo(150, 280); c.closePath(); c.fillStyle = '#fbf3ea'; c.fill();
      elip(c, 200, 225, 62, 40, '#fbf3ea');
      c.restore();
    },
    adelante(c) { elip(c, 200, 204, 9, 6, '#e39aa3', OL); bigotes(c, 172, 210, -1, '#7a4a30'); bigotes(c, 228, 210, 1, '#7a4a30'); },
  },
  cacatua: {
    nombre: 'Cacatúa', emoji: '🦜', piel: '#f7dc4b', ojo: { x: 48, y: 150, r: 17, tipo: 'boton' }, boca: 0,
    atras(c, t, est) {
      elip(c, 200, 296, 110, 62, '#a9adb5', OL);
      const sube = est.sorpresa ? 1.25 : (est.dormida ? 0.7 : 1);
      for (let k = -2; k <= 2; k++) {
        c.save(); c.translate(200 + k * 10, 92); c.rotate(k * 0.18 + Math.sin(t / 700 + k) * 0.05);
        c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-14, -70 * sube, 6 + k * 3, -95 * sube); c.quadraticCurveTo(4, -60 * sube, 9, 0); c.closePath();
        c.fillStyle = k === 0 ? '#f2d230' : '#f7e36a'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke(); c.restore();
      }
    },
    cabeza(c) {
      elip(c, 200, 172, 104, 98, '#f7dc4b', OL);
      c.save(); c.beginPath(); c.ellipse(200, 172, 102, 96, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 290, 130, 70, '#c9ccd2'); c.restore();
      circ(c, 136, 192, 22, '#f08a3a'); circ(c, 264, 192, 22, '#f08a3a');
    },
    adelante(c, t, est) {    // pico: se abre segun el animo
      const ab = est.bocaAbierta;
      c.beginPath(); c.moveTo(178, 178); c.quadraticCurveTo(200, 164, 222, 178); c.quadraticCurveTo(222, 205, 200, 222 - ab * 4); c.quadraticCurveTo(184, 205, 178, 178);
      c.fillStyle = '#8f949e'; c.fill(); c.strokeStyle = OL; c.lineWidth = 4; c.stroke();
      if (ab > 0) { elip(c, 200, 212 + ab * 6, 14, 4 + ab * 6, '#e06a7a', OL); c.beginPath(); c.moveTo(184, 212 + ab * 6); c.quadraticCurveTo(200, 230 + ab * 10, 216, 212 + ab * 6); c.fillStyle = '#7d828c'; c.fill(); c.stroke(); }
      circ(c, 193, 180, 2.5, OL); circ(c, 207, 180, 2.5, OL);
    },
    pico: true,
  },
  hamster: {
    nombre: 'Hámster', emoji: '🐹', piel: '#efa457', ojo: { x: 50, y: 152, r: 17, tipo: 'boton' }, boca: 222,
    atras(c) {
      elip(c, 200, 292, 118, 60, '#efa457', OL);
      for (const s of [-1, 1]) { circ(c, 200 + s * 78, 86, 28, '#efa457', OL); circ(c, 200 + s * 78, 88, 15, '#f2b4b0'); }
    },
    cabeza(c, t, est) {
      const inf = est.comiendo ? 12 : 0;
      elip(c, 200, 172, 118 + inf, 100, '#efa457', OL);
      c.save(); c.beginPath(); c.ellipse(200, 172, 116 + inf, 98, 0, 0, Math.PI * 2); c.clip();
      elip(c, 200, 236, 92 + inf, 58, '#fff3e3'); elip(c, 200, 150, 22, 50, '#fff3e3');
      c.restore();
    },
    adelante(c) {
      elip(c, 200, 202, 9, 6, '#ee9aa2', OL);
      bigotes(c, 170, 208, -1, '#8a5a30'); bigotes(c, 230, 208, 1, '#8a5a30');
      for (const s of [-1, 1]) { elip(c, 200 + s * 22, 282, 16, 11, '#f7c2c0', OL); }
    },
  },
  huron: {
    nombre: 'Hurón', emoji: '🦦', piel: '#f2e8d8', ojo: { x: 44, y: 156, r: 16, tipo: 'boton' }, boca: 228,
    atras(c) {
      elip(c, 200, 292, 108, 60, '#5a4a40', OL);
      for (const s of [-1, 1]) { circ(c, 200 + s * 84, 90, 26, '#e9dcc6', OL); circ(c, 200 + s * 84, 92, 13, '#c9a9a0'); }
    },
    cabeza(c) {
      elip(c, 200, 172, 100, 104, '#f2e8d8', OL);
      c.save(); c.beginPath(); c.ellipse(200, 172, 98, 102, 0, 0, Math.PI * 2); c.clip();
      for (const s of [-1, 1]) { elip(c, 200 + s * 56, 160, 50, 28, '#5a4a40', null, s * 0.35); elip(c, 200 + s * 110, 230, 40, 90, '#8a7666'); }
      trazo(c, [200, 70, 200, 140], '#5a4a40', 0);
      c.restore();
    },
    adelante(c) { elip(c, 200, 206, 13, 9, '#e8a0a6', OL); trazo(c, [200, 215, 200, 222], OL, 3); bigotes(c, 176, 214, -1, '#5a4a40'); bigotes(c, 224, 214, 1, '#5a4a40'); },
  },
  erizo: {
    nombre: 'Erizo', emoji: '🦔', piel: '#f2dcb8', ojo: { x: 40, y: 168, r: 15, tipo: 'boton' }, boca: 232,
    atras(c, t, est) {
      const er = est.enojada || est.sorpresa ? 1.15 : 1;
      c.save(); c.translate(200, 175); c.scale(er, er);
      for (let i = 0; i < 26; i++) {
        const a = Math.PI * (0.95 + i * 1.1 / 25), r1 = 92, r2 = 150 + (i % 2) * 14;
        const b = a - 0.09, d = a + 0.09;
        trazo(c, [Math.cos(b) * r1, Math.sin(b) * r1, Math.cos(a) * r2, Math.sin(a) * r2, Math.cos(d) * r1, Math.sin(d) * r1], OL, 3, true, i % 2 ? '#7a5634' : '#9a7448');
      }
      elip(c, 0, 0, 140, 118, '#8a6440', OL);
      c.restore();
      elip(c, 200, 296, 112, 56, '#8a6440', OL);
      for (const s of [-1, 1]) circ(c, 200 + s * 86, 110, 18, '#e8c9a0', OL);
    },
    cabeza(c) { elip(c, 200, 188, 92, 82, '#f2dcb8', OL); },
    adelante(c) { circ(c, 200, 212, 11, '#2a1a12'); elip(c, 196, 208, 4, 3, '#ffffffaa'); },
  },
  gecko: {
    nombre: 'Gecko', emoji: '🦎', piel: '#f3c443', ojo: { x: 58, y: 142, r: 26, tipo: 'reptil', iris: '#d9a43a' }, boca: 218,
    atras(c) { elip(c, 200, 294, 120, 58, '#f3c443', OL); },
    cabeza(c) {
      c.beginPath(); c.moveTo(80, 190); c.quadraticCurveTo(70, 90, 200, 84); c.quadraticCurveTo(330, 90, 320, 190); c.quadraticCurveTo(300, 260, 200, 262); c.quadraticCurveTo(100, 260, 80, 190);
      c.fillStyle = '#f3c443'; c.fill(); c.strokeStyle = OL; c.lineWidth = LW; c.stroke();
      c.save(); c.clip();
      const sp = [[150, 100], [235, 105], [200, 120], [120, 210], [280, 215], [170, 240], [235, 245], [300, 160], [100, 160], [260, 125]];
      for (const [x, y] of sp) { circ(c, x, y, 9, '#5a3e1a'); }
      elip(c, 200, 258, 110, 40, '#f8e7b0');
      c.restore();
    },
    adelante(c) { circ(c, 190, 192, 3, OL); circ(c, 210, 192, 3, OL); },
    sonrisaFija: true,
  },
  ajolote: {
    nombre: 'Ajolote', emoji: '🩷', piel: '#f7b9c6', ojo: { x: 66, y: 160, r: 15, tipo: 'boton' }, boca: 214,
    atras(c, t) {
      elip(c, 200, 294, 112, 56, '#f7b9c6', OL);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        c.save(); c.translate(200 + s * 104, 140 + k * 26); c.rotate(s * (-0.7 + k * 0.45) + Math.sin(t / 600 + k) * 0.06);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 70, -8); c.strokeStyle = '#d94a76'; c.lineWidth = 9; c.lineCap = 'round'; c.stroke();
        for (let j = 1; j < 7; j++) { const x = s * j * 10; trazo(c, [x, -6, x + s * 6, -20], '#ee6f97', 4); trazo(c, [x, -2, x + s * 6, 12], '#ee6f97', 4); }
        c.restore();
      }
    },
    cabeza(c) {
      elip(c, 200, 170, 128, 92, '#f7b9c6', OL);
      c.save(); c.globalAlpha = 0.5; for (const [x, y] of [[150, 110], [250, 112], [200, 98], [130, 200], [270, 200]]) circ(c, x, y, 4, '#e98aa2'); c.restore();
    },
    adelante() { },
    sonrisaFija: true,
  },
};
const ESPECIE_ORDEN = ['perro', 'gato', 'conejo', 'cobayo', 'cacatua', 'hamster', 'huron', 'erizo', 'gecko', 'ajolote'];

// ---------- ojos ----------
// v: abierto | feliz | cerrado | x | corazon | estrella | espiral | dinero | apretado | sorpresa
function ojoC(c, cx, cy, r, sp, v, o) {
  const tipo = sp.ojo.tipo;
  if (v === 'feliz') { c.beginPath(); c.arc(cx, cy + r * 0.35, r * 0.85, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = OL; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(); return; }
  if (v === 'cerrado') { c.beginPath(); c.arc(cx, cy - r * 0.3, r * 0.8, Math.PI * 0.15, Math.PI * 0.85); c.strokeStyle = OL; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); return; }
  if (v === 'apretado') { const s = o.lado; trazo(c, [cx - s * r * 0.8, cy - r * 0.6, cx + s * r * 0.5, cy, cx - s * r * 0.8, cy + r * 0.6], OL, 6); return; }
  if (v === 'x') { trazo(c, [cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6], OL, 6); trazo(c, [cx - r * 0.6, cy + r * 0.6, cx + r * 0.6, cy - r * 0.6], OL, 6); return; }
  if (v === 'corazon') { corazonC(c, cx, cy, r * (1 + Math.sin(o.t / 110) * 0.12), '#ff4f7b'); return; }
  if (v === 'estrella') { estrellaC(c, cx, cy, r * 1.2, '#ffd84a', o.t / 400 * o.lado); return; }
  if (v === 'espiral') {
    c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.32 * o.lado + o.t / 150 * o.lado, rr = 1 + i * r / 60; c.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
    c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke(); return;
  }
  if (v === 'dinero') { circ(c, cx, cy, r * 1.05, '#ffd84a', OL); c.fillStyle = '#7a5a00'; c.font = 'bold ' + (r * 1.4 | 0) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', cx, cy + 2); return; }
  const ab = Math.max(0.08, o.abierto);
  const ry = r * ab * (v === 'sorpresa' ? 1.15 : 1), rx = r * (v === 'sorpresa' ? 1.15 : 1);
  c.save();
  if (tipo === 'boton') {
    elip(c, cx + o.px * 0.25 * r, cy + o.py * 0.25 * r, rx * 0.85, ry, '#1d1410');
    if (ab > 0.3) { circ(c, cx + o.px * 0.25 * r - rx * 0.3, cy + o.py * 0.2 * r - ry * 0.35, r * 0.28, '#fff'); circ(c, cx + o.px * 0.25 * r + rx * 0.25, cy + o.py * 0.2 * r + ry * 0.25, r * 0.12, '#fff'); }
  } else {
    elip(c, cx, cy, rx, ry, '#ffffff', OL);
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.clip();
    const ir = r * (v === 'sorpresa' ? 0.38 : 0.68), px = cx + o.px * r * 0.35, py = cy + o.py * r * 0.3;
    circ(c, px, py, ir, sp.ojo.iris || '#4a3020');
    if (tipo === 'reptil' && v !== 'sorpresa') elip(c, px, py, ir * 0.22, ir * 0.85, '#1d1410');
    else circ(c, px, py, ir * 0.55, '#1d1410');
    circ(c, px - ir * 0.35, py - ir * 0.4, ir * 0.3, '#fff'); circ(c, px + ir * 0.35, py + ir * 0.3, ir * 0.13, '#fff');
  }
  c.restore();
  if (o.parpado > 0) {         // parpado de arriba (sueno, aburrida, enojada)
    c.save(); c.beginPath(); c.ellipse(cx, cy, rx + 3, (tipo === 'boton' ? ry : ry) + 3, 0, 0, Math.PI * 2); c.clip();
    c.translate(cx, cy); c.rotate(o.angulo || 0);
    c.fillStyle = sp.piel; c.fillRect(-rx - 12, -ry - 12, rx * 2 + 24, (ry * 2 + 12) * o.parpado + 6);
    c.restore();
    c.save(); c.translate(cx, cy); c.rotate(o.angulo || 0);
    trazo(c, [-rx - 2, -ry + (ry * 2 + 12) * o.parpado - 6, rx + 2, -ry + (ry * 2 + 12) * o.parpado - 6], OL, 4);
    c.restore();
  }
}
// ---------- bocas ----------
function bocaC(c, x, y, v, sp, t) {
  if (sp.pico) return;
  const ancho = sp.sonrisaFija ? 1.6 : 1;
  switch (v) {
    case 'gato':        // la "w" tierna
      c.beginPath(); c.moveTo(x - 16 * ancho, y - 4); c.quadraticCurveTo(x - 8 * ancho, y + 9, x, y); c.quadraticCurveTo(x + 8 * ancho, y + 9, x + 16 * ancho, y - 4);
      c.strokeStyle = OL; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); break;
    case 'sonrisa':
      c.beginPath(); c.moveTo(x - 22 * ancho, y - 4); c.quadraticCurveTo(x, y + 22, x + 22 * ancho, y - 4); c.strokeStyle = OL; c.lineWidth = 4.5; c.lineCap = 'round'; c.stroke(); break;
    case 'grande': case 'risa': {
      const h = v === 'risa' ? 30 + Math.sin(t / 60) * 4 : 26;
      c.beginPath(); c.moveTo(x - 26 * ancho, y - 4); c.quadraticCurveTo(x, y + h * 1.5, x + 26 * ancho, y - 4); c.closePath();
      c.fillStyle = '#8a2a36'; c.fill(); c.strokeStyle = OL; c.lineWidth = 4; c.stroke();
      c.save(); c.clip(); elip(c, x, y + h * 0.75, 16, 10, '#f27a92'); c.restore();
      if (sp.lengua && v === 'grande') { elip(c, x, y + h * 0.8, 13, 16, '#f27a92', OL); trazo(c, [x, y + h * 0.55, x, y + h * 0.95], '#d05a72', 2.5); }
      break;
    }
    case 'o': elip(c, x, y + 6, 9, 11, '#8a2a36', OL); break;
    case 'oChica': elip(c, x, y + 4, 6, 6, '#8a2a36', OL); break;
    case 'triste': c.beginPath(); c.moveTo(x - 18, y + 10); c.quadraticCurveTo(x, y - 6, x + 18, y + 10); c.strokeStyle = OL; c.lineWidth = 4.5; c.lineCap = 'round'; c.stroke(); break;
    case 'enojo':
      trazo(c, [x - 20, y + 8, x - 10, y, x, y + 8, x + 10, y, x + 20, y + 8], OL, 4); break;
    case 'ondas':
      c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(x - 20 + i * 2, y + 4 + Math.sin(i * 0.9 + t / 200) * 4); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); break;
    case 'come': {
      const ab = (fl(t / 200) % 2) ? 10 : 2;
      elip(c, x, y + 4, 14, ab, '#8a2a36', OL); break;
    }
    case 'habla': elip(c, x, y + 4, 10, 3 + (fl(t / 70) % 4) * 2.5, '#8a2a36', OL); break;
    default: trazo(c, [x - 10, y + 2, x + 10, y + 2], OL, 4);
  }
  if (sp.dientes && (v === 'gato' || v === 'sonrisa' || v === 'neutra')) { rrect(c, x - 9, y + 4, 18, 14, 3, '#fff', OL, 3); trazo(c, [x, y + 5, x, y + 17], OL, 2); }
}

// ---------- fondo y extras ----------
function fondoC(c, now, m) {
  const h = new Date().getHours();
  const noche = (h >= 20 || h < 7) || m === M_SLEEPING;
  const g = c.createLinearGradient(0, 0, 0, CH);
  if (P.luzApagada && m === M_SLEEPING) { g.addColorStop(0, '#05051a'); g.addColorStop(1, '#141030'); }
  else if (noche) { g.addColorStop(0, '#1c1a5e'); g.addColorStop(1, '#3b2f7a'); }
  else { g.addColorStop(0, '#8fd8ff'); g.addColorStop(1, '#d7f1ff'); }
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  if (noche) { c.fillStyle = '#fff6'; for (let i = 0; i < 14; i++) { const x = (i * 97) % CW, y = (i * 53) % 120; circ(c, x, y, 1.5 + (i % 3 === 0 && fl(now / 600 + i) % 2 ? 1 : 0), '#ffffffaa'); } circ(c, 52, 44, 20, '#fff4c2'); circ(c, 62, 38, 18, '#262069'); }
  else { c.save(); c.globalAlpha = 0.85; for (const [x, y, s] of [[60, 50, 1], [330, 70, 0.8]]) { const dx = (now / 120) % (CW + 120) - 60; elip(c, (x + dx) % (CW + 100) - 50, y, 34 * s, 14 * s, '#ffffff'); elip(c, (x + dx) % (CW + 100) - 30, y - 10 * s, 22 * s, 14 * s, '#ffffff'); } c.restore(); }
  c.fillStyle = noche ? '#2a2366' : '#9fe08a'; c.fillRect(0, 262, CW, 40);
}
function textoBurbuja(c, t) {
  t = String(t); c.font = 'bold 22px "Trebuchet MS",sans-serif';
  const w = Math.min(CW - 30, c.measureText(t).width + 30), x = (CW - w) / 2, y = 248;
  rrect(c, x, y, w, 40, 18, '#ffffff', OL, 3.5);
  c.fillStyle = '#2a1a10'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, CW / 2, y + 21, w - 20);
}
function extrasC(c, now, m) {
  for (const n of notas) {                                  // notas musicales
    if (!n.on) continue;
    const x = n.x * CW / 128, y = n.y * CH / 64;
    c.fillStyle = ['#ff4f7b', '#7a5cff', '#2bb3ff'][n.t + (fl(x) % 2)] || '#ff4f7b';
    c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(n.t ? '♫' : '♪', x, y);
  }
  for (let i = 0; i < P.cacas; i++) {                       // caquitas
    const x = 30 + i * 42, y = 262;
    elip(c, x, y, 18, 8, '#7a4a22', OL); elip(c, x, y - 10, 13, 7, '#8a5628', OL); elip(c, x, y - 19, 8, 6, '#9a6232', OL);
    if (fl(now / 400 + i) % 2) trazo(c, [x - 6, y - 30, x - 2, y - 40, x - 6, y - 48], '#7bc96f', 2.5);
  }
  if (P.higiene < 30 && !P.dormida) {                       // mosquita
    const fx = 200 + Math.cos(now / 420) * 150, fy = 60 + Math.sin(now / 230) * 25;
    circ(c, fx, fy, 4, '#222'); elip(c, fx - 4, fy - 5, 4, 2.5, '#ffffffcc'); elip(c, fx + 4, fy - 5, 4, 2.5, '#ffffffcc');
  }
  if (alertaOn && fl(now / 500) % 2) { circ(c, 370, 30, 18, '#ff4f4f', OL); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 370, 31); }
  if (!P.dormida && regaloListo() && fl(now / 600) % 2) { rrect(c, 312, 14, 30, 26, 4, '#ff6fb5', OL, 3); trazo(c, [327, 14, 327, 40], '#ffd84a', 5); trazo(c, [312, 25, 342, 25], '#ffd84a', 5); }
  if (typeof comidaVis !== 'undefined' && comidaVis) {       // la comida que le diste
    const tam = 90 * (1 - comidaVis.f * 0.85);
    c.font = (tam | 0) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(['🍎', '🍔', '🍦', '🍲', '🌶️', '🧉'][comidaVis.i] || '🍪', 200, 236);
    for (let k = 0; k < 4; k++) circ(c, 170 + ((now / 7 + k * 23) % 60), 270 - ((now / 9 + k * 11) % 30), 3, '#c98a4a');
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
  let c = c0;
  op = op || {};
  const sp = ESPECIES[P.especie] || ESPECIES.perro;
  const dorm = m === M_SLEEPING;
  c.save();
  if (!op.sinFondo) fondoC(c, now, m);
  else c.clearRect(0, 0, CW, CH);
  if (dorm && P.luzApagada) {
    c.fillStyle = '#fff'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center';
    const yo = (fl(now / 700) % 3) * 8; c.fillText('z', 190, 170 - yo); c.fillText('Z', 220, 140 - yo);
    c.restore(); return;
  }
  // como esta la cara
  const esc_ = !op.sinEscena && escId && m === M_NORMAL && !P.dormida && antes(now, escFin) ? escId : 0;
  const tEsc = now - escIni;
  let vOjo = 'abierto', boca = 'gato', abierto = 1, parpado = 0, angulo = 0, pxv = 0, pyv = 0, ladoD = 0, ladoI = 0, bocaAb = 0;
  let dx = 0, dy = 0, rot = 0, cejas = 0, mejillas = P.animo > 72 || m === M_HAPPY, tinte = null;
  const est = { feliz: false, triste: false, dormida: dorm, sorpresa: false, enojada: false, comiendo: false, bocaAbierta: 0 };
  if (m === M_NORMAL) {
    dx = Math.sin(now / 1400) * 8; dy = Math.sin(now / 1900) * 3;
    const per = P.parpadeo === 0 ? 6500 : (P.parpadeo === 2 ? 2500 : 4200);
    const pest = op.parpadeo !== undefined ? op.parpadeo : (now % per) < 140;
    if (pest) abierto = 0.08;
    const gui = antes(now, winkFin) && !pest;
    let gx = gzX + sacX, gy = gzY + sacY;
    if (idleAct && antes(now, idleFin) && !pest && !op.quieto) {
      let fr = (now - idleIni) / (idleFin - idleIni); fr = fr < 0 ? 0 : (fr > 1 ? 1 : fr);
      const en = fr < 0.2 ? fr / 0.2 : (fr > 0.8 ? (1 - fr) / 0.2 : 1);
      if (idleAct === 1) { gx += idleGX * en; gy += idleGY * en; }
      else if (idleAct === 2) { ladoI = 7 * en; ladoD = -7 * en; }
      else if (idleAct === 3) { gx += Math.cos(fr * 12.5) * 8 * en; gy += Math.sin(fr * 12.5) * 7 * en; }
      else if (idleAct === 4) { parpado = 0.35 * en; gx -= 5 * en; }
      else if (idleAct === 5) { abierto = 1 - Math.sin(Math.PI * fr) * 0.85; boca = 'o'; }
      else if (idleAct === 6) { parpado = 0.45 * en; gx += idleGX * en; gy += 3 * en; }
      else if (idleAct === 7 && ((fr > 0.05 && fr < 0.3) || (fr > 0.5 && fr < 0.75))) abierto = 0.08;
      else if (idleAct === 8) { parpado = (0.5 + 0.5 * Math.sin(fr * 11)) * 0.6 * en; }
      else if (idleAct === 9) { abierto = 1 - 0.5 * en; boca = 'o'; }
      else if (idleAct === 10) { gx -= 7 * en; gy -= 6 * en; }
    }
    const mira = op.mira !== undefined ? op.mira : miraS;
    gx += mira * 9;
    pxv = ci(gx / 10, -1, 1); pyv = ci(gy / 9, -1, 1);
    if (gui) est.guino = true;
    if (P.enferma) boca = 'ondas'; else if (P.enojo > 60) boca = 'triste'; else if (P.comida < 25) boca = 'oChica'; else if (P.animo > 80) boca = 'sonrisa';
  } else if (m === M_SLEEPY) { parpado = 0.55; pyv = 0.5; boca = 'oChica'; dy = 4; }
  else if (dorm) { vOjo = 'cerrado'; boca = 'neutra'; dy = 6 + Math.sin(now / 2700) * 3; mejillas = true; }
  else if (m === M_HUNGRY) { pyv = 0.8; cejas = 1; boca = 'o'; }
  else if (m === M_ATTENTION) { abierto = 1.1; boca = 'grande'; dy = Math.sin(now / 150) * 5; }
  else if (m === M_ANGRY) { parpado = 0.32; angulo = 0.35; cejas = -1; boca = 'enojo'; dx = random(-2, 3); est.enojada = true; tinte = '#ff3b3b22'; }
  else if (m === M_HAPPY || m === M_DANCE) { vOjo = 'feliz'; boca = 'grande'; est.feliz = true; mejillas = true; }
  else if (m === M_EATING) { vOjo = fl(now / 200) % 2 ? 'feliz' : 'abierto'; boca = 'come'; est.comiendo = true; }
  else if (m === M_SURPRISED) { vOjo = 'sorpresa'; boca = 'o'; est.sorpresa = true; dy = -4; }
  else if (m === M_LISTEN) { abierto = 1.12; boca = 'oChica'; dy = -3; }
  else if (m === M_SICK) { parpado = 0.4; pyv = 0.5; boca = 'ondas'; dx = Math.sin(now / 500) * 4; tinte = '#7ad16a33'; cejas = 1; }
  else if (m === M_NOISE) { vOjo = 'apretado'; boca = 'ondas'; dx = random(-3, 4); }
  if (m === M_DANCE) { dx = Math.sin(now / 260) * 18; dy = -12 * pulso; rot = Math.sin(now / 260) * 0.12; pulso *= 0.85; }
  if (hablando && balbSuena && (m === M_NORMAL || m === M_ATTENTION || m === M_LISTEN || m === M_HUNGRY || m === M_SICK)) boca = 'habla';
  if (esc_) {
    if (esc_ === 1) { vOjo = 'corazon'; boca = 'sonrisa'; mejillas = true; }
    else if (esc_ === 2) { vOjo = 'estrella'; boca = 'grande'; }
    else if (esc_ === 3) { vOjo = 'espiral'; boca = 'ondas'; rot = Math.sin(tEsc / 200) * 0.08; }
    else if (esc_ === 4) { vOjo = 'dinero'; boca = 'grande'; }
    else if (esc_ === 5) { boca = 'sonrisa'; }
    else if (esc_ === 6) { vOjo = 'feliz'; boca = 'sonrisa'; }
    else if (esc_ === 7) { vOjo = 'x'; boca = 'ondas'; }
    else if (esc_ === 9) { dy = (tEsc % 700) < 130 ? -18 : 0; boca = 'o'; }
    else if (esc_ === 10) { if (tEsc < 1100) { vOjo = 'apretado'; boca = 'neutra'; } else { boca = 'o'; dy = -6; } }
    else if (esc_ === 11) { vOjo = 'feliz'; boca = 'risa'; dy = Math.sin(tEsc / 55) * 3; mejillas = true; }
    else if (esc_ === 12) { pyv = -0.9; pxv = -0.3; boca = 'oChica'; }
    else if (esc_ === 13) { vOjo = 'feliz'; boca = 'sonrisa'; }
    else if (esc_ === 14) { vOjo = 'feliz'; boca = 'grande'; mejillas = true; }
    else { vOjo = 'abierto'; boca = 'triste'; cejas = 1; pyv = 0.5; est.triste = true; }
  }
  if (aun(now, headNoFin)) { dx = Math.sin((now - (headNoFin - 1000)) / 110) * 14; }
  est.bocaAbierta = { grande: 2, risa: 3, o: 1.5, oChica: 0.8, come: (fl(now / 200) % 2) * 2, habla: (fl(now / 70) % 3) * 0.8, ondas: 0.5 }[boca] || 0;
  if (op.forzar) Object.assign(est, op.forzar);
  // si hay color de animo (enojo, enfermedad) se dibuja en una capa aparte para no tenir el fondo
  let capaC = null;
  if (tinte) { capaC = capaDe(c0); c = capaC.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, capaC.width, capaC.height); c.setTransform(c0.getTransform()); c.save(); }
  // cuerpo y cabeza
  const resp = 1 + Math.sin(now / 1900) * 0.012;
  c.translate(CW / 2 + dx, CH / 2 + dy); c.rotate(rot); c.scale(resp, resp); c.translate(-CW / 2, -CH / 2);
  sp.atras(c, now, est);
  sp.cabeza(c, now, est);
  if (tinte) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = tinte; c.fillRect(0, 0, CW, CH); c.restore(); }
  // mejillas
  if (mejillas && m !== M_ANGRY && m !== M_SICK) { c.save(); c.globalAlpha = 0.55; elip(c, 200 - sp.ojo.x - 20, sp.ojo.y + 38, 18, 10, '#ff8aa8'); elip(c, 200 + sp.ojo.x + 20, sp.ojo.y + 38, 18, 10, '#ff8aa8'); c.restore(); }
  // ojos
  const r = sp.ojo.r * (etapa === 0 ? 1.12 : (etapa === 2 ? 0.95 : 1));
  for (const lado of [-1, 1]) {
    const cx = 200 + lado * sp.ojo.x, cy = sp.ojo.y;
    let v = vOjo, ab = abierto;
    if (lado === 1 && est.guino && v === 'abierto') v = 'feliz';
    ojoC(c, cx, cy, r, sp, v, { t: now - escIni, lado, abierto: ab, px: pxv + (lado < 0 ? ladoI : ladoD) / 10, py: pyv, parpado, angulo: angulo * -lado });
    if (cejas) { const yb = cy - r - 12; trazo(c, [cx - lado * 16, yb + cejas * 6 * 1, cx + lado * 14, yb - cejas * 6], OL, 5); }
  }
  if (esc_ === 5) {                                   // anteojos de sol
    const yy = sp.ojo.y + (tEsc < 450 ? -(450 - tEsc) / 6 : 0);
    for (const lado of [-1, 1]) rrect(c, 200 + lado * sp.ojo.x - 34, yy - 22, 68, 42, 12, '#1d1d2a', OL, 4);
    trazo(c, [200 - sp.ojo.x + 34, yy - 10, 200 + sp.ojo.x - 34, yy - 10], OL, 6);
    for (const lado of [-1, 1]) trazo(c, [200 + lado * sp.ojo.x - 18, yy + 8, 200 + lado * sp.ojo.x - 4, yy - 12], '#ffffff88', 4);
  }
  if (m === M_SURPRISED && !esc_) { c.fillStyle = '#ff4f4f'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('!', 318, 80); c.fillText('!', 340, 95); }
  sp.adelante(c, now, est);
  if (sp.boca) bocaC(c, 200, sp.boca, boca, sp, now);
  // detalles segun el animo
  if (m === M_HUNGRY && fl(now / 900) % 2) elip(c, 214, sp.boca + 22 + (now % 900) / 60, 5, 8, '#8fd8ff', OL);
  if (m === M_SICK || (esc_ === 0 && P.enferma && m === M_NORMAL)) elip(c, 200 + sp.ojo.x + 34, sp.ojo.y - 20 + (fl(now / 300) % 5) * 3, 6, 9, '#8fd8ff', OL);
  if (esc_ >= 0 && (est.triste)) { const ty = sp.ojo.y + 20 + (tEsc / 30) % 60; elip(c, 200 - sp.ojo.x + 8, ty, 6, 9, '#8fd8ff', OL); }
  if (m === M_ANGRY) for (const lado of [-1, 1]) { c.save(); c.globalAlpha = 0.7; const y = 60 - (now / 20) % 30; circ(c, 200 + lado * 120, y, 12, '#ffffff'); circ(c, 200 + lado * 132, y - 10, 9, '#ffffff'); c.restore(); }
  if (esc_ === 3) for (let k = 0; k < 3; k++) { const a = tEsc / 300 + k * 2.1; estrellaC(c, 200 + Math.cos(a) * 110, 70 + Math.sin(a) * 18, 10, '#ffd84a', a); }
  if (esc_ === 10 && tEsc > 1100) for (let k = 0; k < 6; k++) circ(c, 170 + k * 12 + random(-4, 5), sp.boca + 20 + (tEsc - 1100) / 12 + random(0, 8), 3, '#8fd8ff');
  if (esc_ === 11) for (const lado of [-1, 1]) elip(c, 200 + lado * (sp.ojo.x + 26), sp.ojo.y + 18 + (tEsc / 40) % 24, 5, 8, '#8fd8ff', OL);
  if (esc_ === 12) { circ(c, 200, 34, 20, fl(tEsc / 180) % 2 ? '#fff176' : '#ffe14a', OL); rrect(c, 191, 52, 18, 12, 3, '#9a9a9a', OL, 3); }
  if (esc_ === 13) { circ(c, 60, 50, 26, '#ffd84a', OL); for (let k = 0; k < 8; k++) { const a = k * 0.785 + tEsc / 500; trazo(c, [60 + Math.cos(a) * 34, 50 + Math.sin(a) * 34, 60 + Math.cos(a) * 46, 50 + Math.sin(a) * 46], '#f5a623', 5); } }
  if (esc_ === 14) {
    trazo(c, [170, 78, 200, 10, 230, 78], OL, 4, true, '#ff6fb5'); circ(c, 200, 10, 8, '#ffd84a', OL);
    for (let i = 0; i < 18; i++) { c.fillStyle = ['#ff4f7b', '#ffd84a', '#2bb3ff', '#7bc96f'][i % 4]; c.fillRect((i * 83 + tEsc / 6) % CW, (tEsc / 5 + i * 37) % CH, 7, 7); }
  }
  if (esc_ === 9) { c.fillStyle = '#2a1a10'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; if ((tEsc % 700) < 300) c.fillText('hic!', 320, 70); }
  if (dorm && !op.sinExtras) {
    c.fillStyle = '#ffffff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
    const yo = (fl(now / 700) % 3) * 8; c.fillText('z', 300, 90 - yo); c.font = 'bold 44px sans-serif'; c.fillText('Z', 332, 62 - yo / 2);
    if (aun(now, suenoFin)) { circ(c, 82, 62, 40, '#ffffffdd', OL); circ(c, 118, 106, 9, '#ffffffdd', OL); circ(c, 130, 124, 5, '#ffffffdd', OL);
      if (suenoTipo === 0) corazonC(c, 82, 64, 16, '#ff4f7b'); else if (suenoTipo === 1) { c.fillStyle = '#7a5cff'; c.font = 'bold 40px sans-serif'; c.fillText('♪', 82, 76); } else estrellaC(c, 82, 62, 20, '#ffd84a', now / 400); }
  }
  c.restore();
  if (capaC) { c0.save(); c0.setTransform(1, 0, 0, 1, 0, 0); c0.drawImage(capaC, 0, 0); c0.restore(); c0.restore(); c = c0; }
  if (!op.sinExtras) extrasC(c, now, m);
}
// dibuja los pixeles de la pantallita (juegos y animaciones) dentro de la pantalla a color
function dibujarPixeles(c) {
  c.fillStyle = '#0b0a24'; c.fillRect(0, 0, CW, CH);
  const sx = CW / 128, sy = CH / 64;
  c.fillStyle = '#8cebff';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (BUF[y * 128 + x]) c.fillRect(x * sx, y * sy, sx + 0.3, sy + 0.3);
}
