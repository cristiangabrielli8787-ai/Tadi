// Pantallita OLED 128x64 en el celular: mismas primitivas que Adafruit_GFX
'use strict';
const W = 128, H = 64, C_B = 0, C_W = 1, C_I = 2;
const BUF = new Uint8Array(W * H);

let dibMascota = -1;          // >= 0: el cuadro actual es la mascota (en modo caricatura se dibuja a color)
function clearDisplay() { BUF.fill(0); dibMascota = -1; }
function px(x, y, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  if (c === C_I) BUF[i] ^= 1; else BUF[i] = c;
}
function drawPixel(x, y, c) { px(x, y, c); }
function hline(x, y, w, c) { x |= 0; y |= 0; w |= 0; if (w < 0) { x += w + 1; w = -w; } for (let i = 0; i < w; i++) px(x + i, y, c); }
function vline(x, y, h, c) { x |= 0; y |= 0; h |= 0; if (h < 0) { y += h + 1; h = -h; } for (let i = 0; i < h; i++) px(x, y + i, c); }
function fillRect(x, y, w, h, c) {
  x |= 0; y |= 0; w |= 0; h |= 0;
  if (w < 0) { x += w + 1; w = -w; }
  if (h < 0) { y += h + 1; h = -h; }
  for (let i = 0; i < w; i++) vline(x + i, y, h, c);
}
function drawRect(x, y, w, h, c) { hline(x, y, w, c); hline(x, y + h - 1, w, c); vline(x, y, h, c); vline(x + w - 1, y, h, c); }
function drawLine(x0, y0, x1, y1, c) {
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
  const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  let t;
  if (steep) { t = x0; x0 = y0; y0 = t; t = x1; x1 = y1; y1 = t; }
  if (x0 > x1) { t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; }
  const dx = x1 - x0, dy = Math.abs(y1 - y0);
  let err = (dx / 2) | 0;
  const ys = y0 < y1 ? 1 : -1;
  for (; x0 <= x1; x0++) {
    if (steep) px(y0, x0, c); else px(x0, y0, c);
    err -= dy;
    if (err < 0) { y0 += ys; err += dx; }
  }
}
function drawCircle(x0, y0, r, c) {
  x0 |= 0; y0 |= 0; r |= 0;
  let f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r;
  px(x0, y0 + r, c); px(x0, y0 - r, c); px(x0 + r, y0, c); px(x0 - r, y0, c);
  while (x < y) {
    if (f >= 0) { y--; ddy += 2; f += ddy; }
    x++; ddx += 2; f += ddx;
    px(x0 + x, y0 + y, c); px(x0 - x, y0 + y, c); px(x0 + x, y0 - y, c); px(x0 - x, y0 - y, c);
    px(x0 + y, y0 + x, c); px(x0 - y, y0 + x, c); px(x0 + y, y0 - x, c); px(x0 - y, y0 - x, c);
  }
}
function circHelper(x0, y0, r, cn, c) {
  let f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r;
  while (x < y) {
    if (f >= 0) { y--; ddy += 2; f += ddy; }
    x++; ddx += 2; f += ddx;
    if (cn & 4) { px(x0 + x, y0 + y, c); px(x0 + y, y0 + x, c); }
    if (cn & 2) { px(x0 + x, y0 - y, c); px(x0 + y, y0 - x, c); }
    if (cn & 8) { px(x0 - y, y0 + x, c); px(x0 - x, y0 + y, c); }
    if (cn & 1) { px(x0 - y, y0 - x, c); px(x0 - x, y0 - y, c); }
  }
}
function fillCH(x0, y0, r, cn, delta, c) {
  let f = 1 - r, ddx = 1, ddy = -2 * r, x = 0, y = r, ppx = x, ppy = y;
  delta++;
  while (x < y) {
    if (f >= 0) { y--; ddy += 2; f += ddy; }
    x++; ddx += 2; f += ddx;
    if (x < y + 1) {
      if (cn & 1) vline(x0 + x, y0 - y, 2 * y + delta, c);
      if (cn & 2) vline(x0 - x, y0 - y, 2 * y + delta, c);
    }
    if (y !== ppy) {
      if (cn & 1) vline(x0 + ppy, y0 - ppx, 2 * ppx + delta, c);
      if (cn & 2) vline(x0 - ppy, y0 - ppx, 2 * ppx + delta, c);
      ppy = y;
    }
    ppx = x;
  }
}
function fillCircle(x0, y0, r, c) {
  x0 |= 0; y0 |= 0; r |= 0;
  if (r < 0) return;
  vline(x0, y0 - r, 2 * r + 1, c);
  fillCH(x0, y0, r, 3, 0, c);
}
function drawRoundRect(x, y, w, h, r, c) {
  x |= 0; y |= 0; w |= 0; h |= 0; r |= 0;
  if (w <= 0 || h <= 0) return;
  const m = ((w < h ? w : h) / 2) | 0;
  if (r > m) r = m;
  hline(x + r, y, w - 2 * r, c); hline(x + r, y + h - 1, w - 2 * r, c);
  vline(x, y + r, h - 2 * r, c); vline(x + w - 1, y + r, h - 2 * r, c);
  circHelper(x + r, y + r, r, 1, c); circHelper(x + w - r - 1, y + r, r, 2, c);
  circHelper(x + w - r - 1, y + h - r - 1, r, 4, c); circHelper(x + r, y + h - r - 1, r, 8, c);
}
function fillRoundRect(x, y, w, h, r, c) {
  x |= 0; y |= 0; w |= 0; h |= 0; r |= 0;
  if (w <= 0 || h <= 0) return;
  const m = ((w < h ? w : h) / 2) | 0;
  if (r > m) r = m;
  fillRect(x + r, y, w - 2 * r, h, c);
  fillCH(x + w - r - 1, y + r, r, 1, h - 2 * r - 1, c);
  fillCH(x + r, y + r, r, 2, h - 2 * r - 1, c);
}
function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; x2 |= 0; y2 |= 0;
  let t, a, b, y, last;
  if (y0 > y1) { t = y0; y0 = y1; y1 = t; t = x0; x0 = x1; x1 = t; }
  if (y1 > y2) { t = y2; y2 = y1; y1 = t; t = x2; x2 = x1; x1 = t; }
  if (y0 > y1) { t = y0; y0 = y1; y1 = t; t = x0; x0 = x1; x1 = t; }
  if (y0 === y2) {
    a = b = x0;
    if (x1 < a) a = x1; else if (x1 > b) b = x1;
    if (x2 < a) a = x2; else if (x2 > b) b = x2;
    hline(a, y0, b - a + 1, c);
    return;
  }
  const dx01 = x1 - x0, dy01 = y1 - y0, dx02 = x2 - x0, dy02 = y2 - y0, dx12 = x2 - x1, dy12 = y2 - y1;
  let sa = 0, sb = 0;
  last = (y1 === y2) ? y1 : y1 - 1;
  for (y = y0; y <= last; y++) {
    a = x0 + ((sa / dy01) | 0); b = x0 + ((sb / dy02) | 0);
    sa += dx01; sb += dx02;
    if (a > b) { t = a; a = b; b = t; }
    hline(a, y, b - a + 1, c);
  }
  sa = dx12 * (y - y1); sb = dx02 * (y - y0);
  for (; y <= y2; y++) {
    a = x1 + ((sa / dy12) | 0); b = x0 + ((sb / dy02) | 0);
    sa += dx12; sb += dx02;
    if (a > b) { t = a; a = b; b = t; }
    hline(a, y, b - a + 1, c);
  }
}

// ---------- letras 5x7 (propias, estilo pantallita) ----------
const FONT_DATA = [
  [0,0,0,0,0,0,0],
  [4,4,4,4,4,0,4],
  [10,10,10,0,0,0,0],
  [10,10,31,10,31,10,10],
  [4,30,5,14,20,15,4],
  [3,19,8,4,2,25,24],
  [6,9,5,2,21,9,22],
  [4,4,2,0,0,0,0],
  [8,4,2,2,2,4,8],
  [2,4,8,8,8,4,2],
  [0,4,21,14,21,4,0],
  [0,4,4,31,4,4,0],
  [0,0,0,0,6,4,2],
  [0,0,0,31,0,0,0],
  [0,0,0,0,0,6,6],
  [0,16,8,4,2,1,0],
  [14,17,25,21,19,17,14],
  [4,6,4,4,4,4,14],
  [14,17,16,8,4,2,31],
  [31,8,4,8,16,17,14],
  [8,12,10,9,31,8,8],
  [31,1,15,16,16,17,14],
  [12,2,1,15,17,17,14],
  [31,16,8,4,2,2,2],
  [14,17,17,14,17,17,14],
  [14,17,17,30,16,8,6],
  [0,6,6,0,6,6,0],
  [0,6,6,0,6,4,2],
  [8,4,2,1,2,4,8],
  [0,0,31,0,31,0,0],
  [2,4,8,16,8,4,2],
  [14,17,16,8,4,0,4],
  [14,17,16,22,21,21,14],
  [14,17,17,31,17,17,17],
  [15,17,17,15,17,17,15],
  [14,17,1,1,1,17,14],
  [7,9,17,17,17,9,7],
  [31,1,1,15,1,1,31],
  [31,1,1,15,1,1,1],
  [14,17,1,29,17,17,30],
  [17,17,17,31,17,17,17],
  [14,4,4,4,4,4,14],
  [28,8,8,8,8,9,6],
  [17,9,5,3,5,9,17],
  [1,1,1,1,1,1,31],
  [17,27,21,21,17,17,17],
  [17,17,19,21,25,17,17],
  [14,17,17,17,17,17,14],
  [15,17,17,15,1,1,1],
  [14,17,17,17,21,9,22],
  [15,17,17,15,5,9,17],
  [30,1,1,14,16,16,15],
  [31,4,4,4,4,4,4],
  [17,17,17,17,17,17,14],
  [17,17,17,17,17,10,4],
  [17,17,17,21,21,21,10],
  [17,17,10,4,10,17,17],
  [17,17,10,4,4,4,4],
  [31,16,8,4,2,1,31],
  [14,2,2,2,2,2,14],
  [0,1,2,4,8,16,0],
  [14,8,8,8,8,8,14],
  [4,10,17,0,0,0,0],
  [0,0,0,0,0,0,31],
  [2,4,0,0,0,0,0],
  [0,0,14,16,30,17,30],
  [1,1,13,19,17,17,15],
  [0,0,14,1,1,17,14],
  [16,16,22,25,17,17,30],
  [0,0,14,17,31,1,14],
  [12,18,2,7,2,2,2],
  [0,30,17,17,30,16,14],
  [1,1,13,19,17,17,17],
  [4,0,6,4,4,4,14],
  [8,0,12,8,8,9,6],
  [1,1,9,5,3,5,9],
  [6,4,4,4,4,4,14],
  [0,0,11,21,21,17,17],
  [0,0,13,19,17,17,17],
  [0,0,14,17,17,17,14],
  [0,0,15,17,15,1,1],
  [0,0,22,25,30,16,16],
  [0,0,13,19,1,1,1],
  [0,0,14,1,14,16,15],
  [2,2,7,2,2,18,12],
  [0,0,17,17,17,25,22],
  [0,0,17,17,17,10,4],
  [0,0,17,17,21,21,10],
  [0,0,17,10,4,10,17],
  [0,0,17,17,30,16,14],
  [0,0,31,8,4,2,31],
  [8,4,4,2,4,4,8],
  [4,4,4,4,4,4,4],
  [2,4,4,8,4,4,2],
  [0,0,2,21,8,0,0]
];
const FONT = FONT_DATA;
const TX = { x: 0, y: 0, size: 1, color: C_W };
function setCursor(x, y) { TX.x = x | 0; TX.y = y | 0; }
function setTextSize(s) { TX.size = s; }
function setTextColor(c) { TX.color = c; }
function limpiaTexto(s) {
  s = String(s);
  try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  return s.replace(/[¡]/g, '!').replace(/[¿]/g, '?').replace(/[^\x20-\x7e]/g, '');
}
function drawChar(x, y, ch, c, s) {
  const code = ch.charCodeAt(0);
  const g = FONT[code - 32] || FONT[31];
  for (let r = 0; r < 7; r++) {
    const b = g[r];
    if (!b) continue;
    for (let k = 0; k < 5; k++) if (b & (1 << k)) { if (s === 1) px(x + k, y + r, c); else fillRect(x + k * s, y + r * s, s, s, c); }
  }
}
function print(v) {
  const s = limpiaTexto(v);
  for (const ch of s) { drawChar(TX.x, TX.y, ch, TX.color, TX.size); TX.x += 6 * TX.size; }
}
function textLen(s) { return limpiaTexto(s).length; }
function textoCentro(s, y, sz) {
  setTextSize(sz);
  const w = textLen(s) * 6 * sz;
  setCursor(((128 - w) / 2) | 0, y);
  print(s);
}
