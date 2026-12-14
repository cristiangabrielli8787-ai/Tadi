// TADI - mascota virtual de ojos. Logica portada del ESP32 (mascota_virtual_dht_vida.ino)
'use strict';
const millis = () => Date.now();
const fl = Math.floor;
function random(a, b) { if (b === undefined) return a > 0 ? fl(Math.random() * a) : 0; return b > a ? a + fl(Math.random() * (b - a)) : a; }
const c100 = v => v < 0 ? 0 : (v > 100 ? 100 : v);
const ci = (v, lo, hi) => v < lo ? lo : (v > hi ? hi : v);
const antes = (now, t) => now < t;
const aun = (now, t) => t !== 0 && now < t;
const listo = (now, t) => t === 0 || now >= t;

const M_NORMAL = 0, M_SLEEPY = 1, M_SLEEPING = 2, M_HUNGRY = 3, M_ATTENTION = 4, M_ANGRY = 5, M_HAPPY = 6, M_EATING = 7, M_SURPRISED = 8, M_LISTEN = 9, M_NOISE = 10, M_DANCE = 11, M_SICK = 12;
const T_DORMILONA = 0, T_GLOTONA = 1, T_MIMOSA = 2, T_GRUNONA = 3;
const PESO_MIN = 3;

// ---------- estado que se guarda ----------
const FRASES_DEF = ['Hola!', 'Tengo hambre', 'Tengo sueno', 'Estoy feliz!', 'Estoy enojada', 'Estoy solita', 'Me siento mal', 'Esta lloviendo', 'Que calor!', 'Brrr que frio'];
const DEF = {
  tipo: -1, comida: 70, energia: 80, animo: 70, enojo: 0, atencion: 60, afecto: 0,
  dormida: false, luzApagada: false, recDino: 0, nombre: 'Tadi', duenio: '',
  racha: 0, ultDia: 0, diaMeta: 0, cumples: 0, mDia: [0, 0, 0], metaOk: false,
  ojoTipo: 0, ojoTam: 1, ojoSep: 1, parpadeo: 1, guinoFreq: 1, vida: 1, lucesAnimo: [3, 3, 2, 1],
  volPct: 70, sonidos: true, musicaOn: true, voz: 0, hablar: true, vozTono: 1.4, hablaSola: false, cancionSel: 0,
  dificultad: 1, dificJuegos: 1, horarioOn: true, dormirDesde: 23, dormirHasta: 7, silencioNoche: false,
  edadMin: 0, edadSeg: 0, regaloMin: 0, cacas: 0, tCaca: 0, malestar: 0, enferma: false, dosis: 0,
  peso: 5, higiene: 100, disciplina: 0, cnt: [0, 0, 0, 0, 0, 0], logros: 0, fraseFreq: 1,
  frases: FRASES_DEF.slice(), humor: 0, histHora: new Array(24).fill(0), diario: [],
  iaProv: 'tadi', iaHoy: { d: 0, n: 0 }, gKey: '', gMod: 'gemini-3.1-flash-lite', qKey: '', qMod: 'openai/gpt-oss-20b', cerebroOn: false,
  recs: [
    { h: '10:00', t: 'A tomar agua!', on: false },
    { h: '16:00', t: 'Hace una pausa', on: false },
    { h: '23:00', t: 'A dormir!', on: false },
  ],
  avisoNec: true, chat: [], lastSave: 0,
  notifOn: true, soloMensajes: true, leerNotif: false, leerTexto: false, bailarMusica: true, camOn: false, fotos: 0, especie: '',
  // crecimiento, estrellas, armario, clima y estilo
  crece: -1, ultEnferma: 0, bailes: 0, vioLluvia: false, estrellas: 15, estHoy: { d: 0, n: 0 }, tengo: [],
  acc: { cabeza: '', cara: '', adorno: '', cuello: '' }, fondo: '', estilo: 'dibujo',
  espOn: false, espIp: '', espCola: [], recJ: {}, intentos: 0,
  ciudad: '', climaLat: null, climaLon: null, climaLugar: '', climaOn: true, climaForzar: '', saludoOn: true, saludoVoz: false,
};
let P = JSON.parse(JSON.stringify(DEF));
function cargar() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem('tadi') || 'null'); } catch (e) {}
  let nueva = !s || s.tipo < 0 || s.tipo > 3;
  P = Object.assign(JSON.parse(JSON.stringify(DEF)), s || {});
  if (!Array.isArray(P.frases) || P.frases.length !== 10) P.frases = FRASES_DEF.slice();
  if (!Array.isArray(P.histHora) || P.histHora.length !== 24) P.histHora = new Array(24).fill(0);
  if (nueva) { P.tipo = random(4); P.lastSave = Date.now(); }
  if (P.crece < 0) P.crece = P.edadMin;               // los que ya tenian mascota arrancan con lo que ya crecieron
  if (!P.acc || typeof P.acc !== 'object') P.acc = { cabeza: '', cara: '', adorno: '', cuello: '' };
  if (!Array.isArray(P.tengo)) P.tengo = [];
  if (P.iaProv === 'gemini' && !P.gKey) P.iaProv = 'tadi';   // los que no habian puesto clave pasan a la IA de Tadi
  return nueva;
}
function guardar() {
  P.lastSave = Date.now();
  if (P.chat.length > 40) P.chat = P.chat.slice(-40);
  try { localStorage.setItem('tadi', JSON.stringify(P)); } catch (e) {}
}

// ---------- variables de la sesion ----------
let mH = 1, mE = 1, mA = 1, mEnojo = 1, mCar = 1;
let etapa = 0;
let animMood = M_NORMAL, animFin = 0;
let tInter = 0, tUso = 0, tStats = 0, tGuardar = 0;
let winkFin = 0, headNoFin = 0, transFin = 0;
let miraS = 0, miraT = 0;
let penBuf = '', penFin = 0;
let escId = 0, escIni = 0, escFin = 0;
let idleAct = 0, idleIni = 0, idleFin = 0, idleProx = 0, idleGX = 0, idleGY = 0;
let capricho = false, caprichoFin = 0, alertaOn = false;
let baile = false, pulso = 0, tLuzBeat = 0, luzPaso = 0;
let tEscucha = 0, tRuido = 0;
let iaTxt = '', iaPos = 0, iaUlt = 0, pensando = false;
let tPens = 0;
let habit = 0, tUltCar = 0;
let deseo = 0, deseoSnap = 0, deseoProx = 0, deseoLim = 0, deseoRec = 0, ofendida = false, ofendidaFin = 0, ofSide = 1;
let gzX = 0, gzY = 0, gzTX = 0, gzTY = 0, gzAmt = 0, gzFin = 0, sacX = 0, sacY = 0, sacTX = 0, sacTY = 0, sacProx = 0;
let suenoFin = 0, suenoProx = 0, suenoTipo = 0;
let hablando = false, balbSuena = false, balbTxt = '', balbPos = 0, balbNext = 0;
let secAct = [], secMs = [], secN = 0, secI = 0, secProx = 0, secVence = 0, secT0 = 0;
let humorEst = 0, humorAviso = 0, humorAvisoT = 0;
let histT = 0, visProx = 0, preProx = 0, esperaVisita = false, vidaToque = false, visN = 0, visHoraRef = -1;
let nocheAnt = false, tUltClick = 0, solaProx = 0;
const LEDS = { r: 0, y: 0, g: 0 };
let servoPos = 0, servoFin = 0, servoIni = 0, servoAmpR = 0.8, servoProx = 0;
let tapFlag = false;                 // toque en la pantalla (para el mate y para cortar bailes)
const BTN = { a: false, b: false };
const bA = () => BTN.a, bB = () => BTN.b;

function calcularMults() {
  mH = mE = mA = mEnojo = mCar = 1;
  if (P.tipo === T_DORMILONA) mE = 1.6;
  else if (P.tipo === T_GLOTONA) mH = 1.6;
  else if (P.tipo === T_MIMOSA) mA = 1.6;
  else { mEnojo = 1.6; mCar = 0.6; }
  const fd = P.dificultad === 0 ? 0.6 : (P.dificultad === 2 ? 1.5 : 1.0);
  mH *= fd; mE *= fd; mA *= fd;
}
function limAfe() { if (P.afecto > 100) P.afecto = 100; if (P.afecto < -100) P.afecto = -100; }
const afe = () => P.afecto >= 40 ? 1 : (P.afecto <= -40 ? -1 : 0);
function etapaNombre() { return etapa === 0 ? 'Bebe' : (etapa === 1 ? 'Joven' : 'Adulta'); }
// crece segun cuanto tiempo estuvo bien cuidada (no solo por la edad): 1 dia bien cuidada = joven, 3 dias = adulta
const CRECE_JOVEN = 1440, CRECE_ADULTA = 4320;
function etapaDe() { return P.crece < CRECE_JOVEN ? 0 : (P.crece < CRECE_ADULTA ? 1 : 2); }
function calcEtapa() { etapa = etapaDe(); }
function bienCuidada() { return P.comida >= 25 && P.animo >= 30 && !P.enferma && P.higiene >= 25; }
function creceProgreso() { return etapa === 0 ? P.crece / CRECE_JOVEN : (etapa === 1 ? (P.crece - CRECE_JOVEN) / (CRECE_ADULTA - CRECE_JOVEN) : 1); }
function regaloListo() { return P.edadMin - P.regaloMin >= (P.regaloMin === 0 ? 60 : 1440); }
function tipoNombre() { return ['Dormilona', 'Glotona', 'Mimosa', 'Gruñona'][P.tipo] || 'Mimosa'; }
function anim(m, ms) { animMood = m; animFin = millis() + ms; }
function horaActual(t) { return new Date(t || Date.now()).getHours(); }
function minDia(t) { const d = new Date(t || Date.now()); return d.getHours() * 60 + d.getMinutes(); }
function esNoche(t) {
  if (!P.horarioOn) return false;
  const h = horaActual(t);
  if (P.dormirDesde === P.dormirHasta) return false;
  if (P.dormirDesde < P.dormirHasta) return h >= P.dormirDesde && h < P.dormirHasta;
  return h >= P.dormirDesde || h < P.dormirHasta;
}
function luz(r, y, g) { LEDS.r = r ? 1 : 0; LEDS.y = y ? 1 : 0; LEDS.g = g ? 1 : 0; }
function luzColor(c, on) { luz(on && c === 1, on && c === 2, on && c === 3); }
function cabezaNo() { headNoFin = millis() + 1000; }
function servoGirar(ms) { servoIni = millis(); servoAmpR = 0.8; servoFin = servoIni + ms; }
function interaccion() { tInter = millis(); idleAct = 0; escId = 0; vidaRegistrar(); }

// ---------- frases variadas ----------
const V0 = ['Que haces?', 'Aqui estoy!', 'Todo bien?', 'Holaaa!', 'Mira mira!', 'Estoy aca', 'Que onda?', 'Me miras?'];
const V1 = ['Panza vacia...', 'Quiero comer!', 'Ruge mi panza', 'Algo para picar?', 'Tengo hambrita', 'Me das comida?'];
const V2 = ['Que sueno...', 'Ya bostezo...', 'Quiero dormir', 'Ojos pesados...', 'Hora de siesta?', 'Zzz... casi'];
const V3 = ['Soy feliz!', 'Que dia genial!', 'Me siento super', 'Yupiii!', 'Que alegria!', 'Todo es lindo!'];
const V4 = ['Estoy furiosa!', 'Grrr...', 'Me enoje!', 'No me hables', 'Que bronca!', 'Hmph!'];
const V5 = ['Estoy solita...', 'Donde estas?', 'Nadie me mima', 'Ven a verme', 'Me siento sola', 'Hola? Hola?'];
const V6 = ['Me duele todo', 'Necesito cura', 'Ay, que mal...', 'Estoy mareada', 'Quiero mi cura'];
const V7 = ['Llueve!', 'Plic plic plic', 'Dia de lluvia'];
const V8 = ['Uf, que calor', 'Me derrito...', 'Quiero helado!'];
const V9 = ['Tengo frio...', 'Uy, que frio!', 'Quiero manta'];
const VAR_P = [V0, V1, V2, V3, V4, V5, V6, V7, V8, V9];
const P_BASTA = ['Ya basta!', 'Para, para!', 'Mucho mimo!', 'Ya, ya, ya!', 'Basta, che!'];
const P_EXTRANE = ['Te extrane!', 'Volviste!', 'Cuanto tardaste!', 'Te esperaba!', 'Al fin viniste!'];
const P_JUSTO = ['Justo a tiempo!', 'Llegaste!', 'Te esperaba!', 'Justo ahora!'];
const P_PERDON = ['Ya te perdone', 'Ya paso...', 'Hacemos paces', 'Se me paso'];
const P_PILAS = ['Hoy tengo pilas!', 'Estoy a full!', 'Que energia hoy!', 'Dia genial!'];
const P_GANAS = ['Hoy sin ganas', 'Ando de malas', 'Hoy me cuesta', 'Quiero paz...'];
const P_GRACIAS = ['Siii! Gracias!', 'Eso queria!', 'Sos lo mejor!', 'Que lindo!', 'Gracias gracias!'];
const P_NICASO = ['Hmph... ni caso', 'Me ignoraste', 'Bah, nada...', 'Que mala onda', 'Ya fue...'];
const P_BUENDIA = ['Buen dia!', 'Arriba, arriba!', 'A despertar!', 'Dia nuevo!'];
const P_MAREADA = ['Uy, mareada!', 'Todo da vueltas', 'Cuidado, che!', 'No tan fuerte!'];
const P_MATE_FIN = ['Rico mate!', 'Que rico mate!', 'Gracias, amigo!', 'Mate de amigos!'];
const P_MATE_SOLA = ['Nadie quiere?', 'Mas para mi!', 'Mate solitario'];
const P_SUCIA = ['Estoy sucia...', 'Quiero un bano', 'Huelo feo...', 'Banito?'];
const P_SOLO_X = ['Cuentame algo!', 'Que hacemos?', 'Pss pss, hola', 'Estoy pensando', 'Quiero un mimo'];
const SOLO = ['Me aburro...', 'Que aburrido!', 'Quiero jugar!', 'Hay alguien?', 'Que silencio...', 'Jugamos?'];
const ultVar = {};
function eligeIdx(clave, n) {
  if (n <= 1) return 0;
  let r; const u = ultVar[clave] === undefined ? -1 : ultVar[clave];
  do { r = random(n); } while (r === u);
  ultVar[clave] = r;
  return r;
}
function ELIGE(clave, arr) { return arr[eligeIdx(clave, arr.length)]; }

// ======================= DIBUJO DE LOS OJOS =======================
function esc(v) {
  let k = P.ojoTam === 0 ? 80 : (P.ojoTam === 2 ? 115 : 100);
  k = (k * (etapa === 0 ? 118 : (etapa === 2 ? 94 : 100)) / 100) | 0;
  if (k > 130) k = 130;
  return (v * k / 100) | 0;
}
function ojoLleno(cx, cy, h) {
  const ot = P.ojoTipo;
  let w = 34, hh = h;
  if (ot === 4) { w = 24; hh = (h * 12 / 10) | 0; }
  else if (ot === 5) { w = 40; hh = (h * 7 / 10) | 0; }
  else if (ot === 9) w = 46;
  w = esc(w);
  if (h >= 10) hh = esc(hh); else hh = h;
  if (hh < 10) { fillRoundRect(cx - ((w / 2) | 0), cy - ((hh / 2) | 0), w, hh, 1, C_W); return; }
  const x = cx - ((w / 2) | 0), y = cy - ((hh / 2) | 0);
  const mn = ((w < hh ? w : hh) / 2) | 0;
  switch (ot) {
    case 1: fillRoundRect(x, y, w, hh, 2, C_W); break;
    case 2: case 4: case 5: fillRoundRect(x, y, w, hh, mn, C_W); break;
    case 3: fillRoundRect(x, y, w, hh, mn < 14 ? mn : 14, C_W); break;
    case 6:
      fillRoundRect(x, y, w, hh, 8, C_W);
      drawLine(x + 2, y, x - 2, y - 4, C_W); drawLine(cx, y, cx, y - 5, C_W); drawLine(x + w - 2, y, x + w + 2, y - 4, C_W);
      break;
    case 7: {
      const s = (w / 2) | 0, rc = ((s * 6 / 10) | 0) + 1;
      fillCircle(cx - ((s / 2) | 0), cy - ((s * 3 / 10) | 0), rc, C_W);
      fillCircle(cx + ((s / 2) | 0), cy - ((s * 3 / 10) | 0), rc, C_W);
      fillTriangle(cx - s, cy - ((s / 10) | 0), cx + s, cy - ((s / 10) | 0), cx, cy + s, C_W);
      break;
    }
    case 8:
      fillRect(x, y, w, hh, C_W);
      fillRect(x, y, 3, 3, C_B); fillRect(x + w - 3, y, 3, 3, C_B);
      fillRect(x, y + hh - 3, 3, 3, C_B); fillRect(x + w - 3, y + hh - 3, 3, 3, C_B);
      break;
    case 9: fillRoundRect(x, y, w, hh, mn < 12 ? mn : 12, C_W); break;
    case 10: {
      const s = mn;
      fillTriangle(cx, cy - s, cx - ((s * 9 / 10) | 0), cy + ((s / 2) | 0), cx + ((s * 9 / 10) | 0), cy + ((s / 2) | 0), C_W);
      fillTriangle(cx, cy + s, cx - ((s * 9 / 10) | 0), cy - ((s / 2) | 0), cx + ((s * 9 / 10) | 0), cy - ((s / 2) | 0), C_W);
      break;
    }
    default: fillRoundRect(x, y, w, hh, 8, C_W);
  }
}
function pupila(cx, cy, r) {
  const ot = P.ojoTipo;
  if (ot === 7 || ot === 10) return;
  r = esc(r);
  if (etapa === 0) r += 1;
  if (ot === 9) r = (r * 14 / 10) | 0;
  if (ot === 8) { fillRect(cx - r, cy - r, r * 2, r * 2, C_B); return; }
  if (ot === 3) {
    r += 2;
    fillCircle(cx, cy, r, C_B);
    if (r >= 6) fillCircle(cx - ((r / 3) | 0), cy - ((r / 3) | 0), ((r / 4) | 0) + 1, C_W);
    return;
  }
  fillCircle(cx, cy, r, C_B);
}
function arco(cx, cy) { const rr = esc(15); fillCircle(cx, cy + 4, rr, C_W); fillCircle(cx, cy + 12, rr, C_B); }
function ojoSorpresa(cx, cy) {
  if (P.ojoTipo === 10) {
    fillCircle(cx, cy, esc(17), C_W); fillCircle(cx, cy, esc(13), C_B);
    fillCircle(cx, cy, esc(9), C_W); fillCircle(cx, cy, esc(5), C_B); fillCircle(cx, cy, esc(2), C_W);
  } else { fillCircle(cx, cy, esc(17), C_W); fillCircle(cx, cy, esc(4), C_B); }
}
// ---------- notas musicales ----------
const notas = [];
for (let i = 0; i < 6; i++) notas.push({ x: 0, y: 0, vx: 0, vy: 0, on: false, t: 0 });
function spawnNota() {
  for (const n of notas) {
    if (n.on) continue;
    const z = random(3);
    n.x = z === 0 ? random(3, 12) : (z === 1 ? random(58, 68) : random(114, 122));
    n.y = random(44, 54);
    n.vx = random(-5, 6) / 10; n.vy = -(0.8 + random(0, 8) / 10);
    n.t = random(2); n.on = true;
    return;
  }
}
function dibujarNotas() {
  for (const n of notas) {
    if (!n.on) continue;
    n.x += n.vx; n.y += n.vy;
    if (n.y < -8 || n.x < 0 || n.x > 122) { n.on = false; continue; }
    const x = n.x | 0, y = n.y | 0;
    fillCircle(x, y, 2, C_I);
    vline(x + 2, y - 7, 7, C_I);
    if (n.t === 0) drawLine(x + 2, y - 7, x + 5, y - 4, C_I);
    else { fillCircle(x + 6, y + 1, 2, C_I); vline(x + 8, y - 6, 7, C_I); hline(x + 2, y - 7, 7, C_I); }
  }
}
function dibujarExtras(now, m) {
  if (P.higiene < 30 && !P.dormida) {               // sucia: olorcito y una mosca
    for (let k = 0; k < 2; k++) {
      const x = 4 + k * 118;
      for (let j = 0; j < 4; j++) drawPixel(x + ((fl(now / 200) + j) % 2), 46 - j * 4 - (fl(now / 150) % 4), C_W);
    }
    const fx = 64 + ((44 * Math.cos(now / 420)) | 0), fy = 14 + ((6 * Math.sin(now / 230)) | 0);
    fillCircle(fx, fy, 1, C_W); drawPixel(fx - 1, fy - 2, C_W); drawPixel(fx + 1, fy - 2, C_W);
  }
  if (alertaOn && (fl(now / 500) % 2)) {
    fillRoundRect(102, 0, 11, 11, 2, C_W);
    fillRect(106, 2, 3, 5, C_B); fillRect(106, 8, 3, 2, C_B);
  }
  for (let i = 0; i < P.cacas; i++) {
    const x = 1 + i * 10;
    fillRoundRect(x, 6, 8, 3, 1, C_W); fillRoundRect(x + 1, 3, 6, 3, 1, C_W); fillRect(x + 3, 0, 2, 3, C_W);
  }
  if (!P.dormida && regaloListo() && (fl(now / 600) % 2)) {
    fillRect(116, 4, 11, 7, C_W); vline(121, 4, 7, C_B); hline(116, 6, 11, C_B);
    drawLine(121, 4, 118, 1, C_W); drawLine(122, 4, 125, 1, C_W);
  }
  if (penFin !== 0 && antes(now, penFin) && penBuf) {
    const t = limpiaTexto(penBuf).slice(0, 20);
    const w = t.length * 6 + 8, x = ((128 - w) / 2) | 0;
    fillRoundRect(x, 53, w, 11, 4, C_W);
    setTextColor(C_B); setTextSize(1); setCursor(x + 4, 55); print(t); setTextColor(C_W);
  }
}
// ---------- escenas: los ojos se transforman ----------
function escena(id, ms) {
  escId = id; escIni = millis(); escFin = escIni + ms;
  const tx = { 9: 'Hic!', 10: 'Achu!', 11: 'Jajaja!', 12: 'Se me ocurrio!', 13: 'Buen dia!', 14: 'Feliz cumple!' }[id];
  if (tx) { penBuf = tx; penFin = escFin; }
}
function corazon(cx, cy, s) {
  fillCircle(cx - ((s / 2) | 0), cy - ((s / 4) | 0), ((s / 2) | 0) + 1, C_W);
  fillCircle(cx + ((s / 2) | 0), cy - ((s / 4) | 0), ((s / 2) | 0) + 1, C_W);
  fillTriangle(cx - s - 1, cy - ((s / 8) | 0), cx + s + 1, cy - ((s / 8) | 0), cx, cy + s + 2, C_W);
}
function chispa(cx, cy, r, ang) {
  for (let k = 0; k < 4; k++) {
    const a = ang + k * 1.5708;
    const tx = cx + ((r * Math.cos(a)) | 0), ty = cy + ((r * Math.sin(a)) | 0);
    const ppx = (((r / 4) + 1) * Math.cos(a + 1.5708)) | 0, ppy = (((r / 4) + 1) * Math.sin(a + 1.5708)) | 0;
    fillTriangle(tx, ty, cx + ppx, cy + ppy, cx - ppx, cy - ppy, C_W);
  }
}
function notaG(cx, cy) {
  fillCircle(cx, cy + 7, 4, C_W);
  fillRect(cx + 3, cy - 9, 2, 17, C_W);
  fillTriangle(cx + 5, cy - 9, cx + 11, cy - 4, cx + 5, cy - 3, C_W);
}
function dibujarEscena(now) {
  const t = now - escIni;
  const Lb = P.ojoSep === 0 ? 40 : (P.ojoSep === 2 ? 26 : 32);
  const L = Lb, R = 128 - Lb, cy = 32;
  switch (escId) {
    case 1: { const s = 12 + ((3 * Math.sin(t / 110)) | 0); corazon(L, cy - 2, s); corazon(R, cy - 2, s); break; }
    case 2: {
      const r = 16 + ((2 * Math.sin(t / 130)) | 0);
      chispa(L, cy, r, t / 400); chispa(R, cy, r, -t / 400);
      if (fl(t / 250) % 2) { drawPixel(L + 22, cy - 18, C_W); drawPixel(R - 22, cy - 18, C_W); drawPixel(64, cy + 20, C_W); }
      break;
    }
    case 3: {
      for (let e2 = 0; e2 < 2; e2++) {
        const cx = e2 ? R : L, dir = e2 ? -1 : 1;
        for (let i = 0; i < 70; i++) {
          const th = i * 0.28, an = th * dir + t / 120 * dir;
          fillCircle(cx + (((1 + i * 0.2) * Math.cos(an)) | 0), cy + (((1 + i * 0.2) * Math.sin(an)) | 0), 1, C_W);
        }
      }
      break;
    }
    case 4: {
      setTextSize(2);
      for (let e2 = 0; e2 < 2; e2++) {
        const cx = e2 ? R : L;
        fillCircle(cx, cy, 16, C_W); drawCircle(cx, cy, 12, C_B);
        setTextColor(C_B); setCursor(cx - 5, cy - 7); print('$');
      }
      setTextColor(C_W); setTextSize(1);
      break;
    }
    case 5: {
      const dy = t < 450 ? -(((450 - t) / 12) | 0) : 0;
      fillRoundRect(L - 19, cy - 11 + dy, 38, 22, 6, C_W);
      fillRoundRect(R - 19, cy - 11 + dy, 38, 22, 6, C_W);
      fillRect(L + 18, cy - 8 + dy, R - L - 36, 3, C_W);
      drawLine(L - 19, cy - 6 + dy, 0, cy - 10 + dy, C_W);
      drawLine(R + 19, cy - 6 + dy, 127, cy - 10 + dy, C_W);
      drawLine(L - 10, cy + 7 + dy, L - 2, cy - 7 + dy, C_B); drawLine(L - 7, cy + 7 + dy, L + 1, cy - 7 + dy, C_B);
      drawLine(R - 10, cy + 7 + dy, R - 2, cy - 7 + dy, C_B); drawLine(R - 7, cy + 7 + dy, R + 1, cy - 7 + dy, C_B);
      break;
    }
    case 6:
      notaG(L + ((3 * Math.sin(t / 200)) | 0), cy - 2 + ((5 * Math.sin(t / 170)) | 0));
      notaG(R + ((3 * Math.cos(t / 200)) | 0), cy - 2 + ((5 * Math.cos(t / 170)) | 0));
      break;
    case 7:
      for (let o = -1; o <= 1; o++) {
        drawLine(L - 11 + o, cy - 11, L + 11 + o, cy + 11, C_W); drawLine(L - 11 + o, cy + 11, L + 11 + o, cy - 11, C_W);
        drawLine(R - 11 + o, cy - 11, R + 11 + o, cy + 11, C_W); drawLine(R - 11 + o, cy + 11, R + 11 + o, cy - 11, C_W);
      }
      break;
    case 9: {
      const j = (t % 700) < 130 ? -6 : 0;
      ojoLleno(L, cy + j, 34); ojoLleno(R, cy + j, 34); pupila(L, cy + j, 6); pupila(R, cy + j, 6);
      break;
    }
    case 10:
      if (t < 1100) {
        const sh = t > 800 ? random(-2, 3) : 0;
        for (let o = -1; o <= 1; o++) {
          drawLine(L - 10 + sh, cy - 11 + o, L + 8 + sh, cy + o, C_W); drawLine(L + 8 + sh, cy + o, L - 10 + sh, cy + 11 + o, C_W);
          drawLine(R + 10 + sh, cy - 11 + o, R - 8 + sh, cy + o, C_W); drawLine(R - 8 + sh, cy + o, R + 10 + sh, cy + 11 + o, C_W);
        }
      } else {
        for (let k = 0; k < 6; k++) fillCircle(30 + k * 14 + random(-3, 4), 44 + random(0, 8) + (((t - 1100) / 25) | 0), 1, C_W);
        ojoLleno(L, cy - 4, 20); ojoLleno(R, cy - 4, 20);
      }
      break;
    case 11: {
      const dy2 = (2 * Math.sin(t / 55)) | 0;
      arco(L, cy + dy2); arco(R, cy + dy2);
      fillCircle(L - 20, cy + 8 + fl(t / 60) % 10, 1, C_W);
      fillCircle(R + 20, cy + 8 + fl(t / 60) % 10, 1, C_W);
      break;
    }
    case 12:
      ojoLleno(L, cy + 6, 30); ojoLleno(R, cy + 6, 30); pupila(L, cy + 1, 6); pupila(R, cy + 1, 6);
      fillCircle(64, 9, 6, C_W); fillRect(62, 14, 5, 4, C_W);
      if (fl(t / 180) % 2) {
        drawLine(64, 0, 64, 1, C_W); drawLine(55, 3, 57, 5, C_W); drawLine(73, 3, 71, 5, C_W);
        drawLine(53, 9, 56, 9, C_W); drawLine(72, 9, 75, 9, C_W);
      }
      break;
    case 14:
      arco(L, cy - 10); arco(R, cy - 10);
      fillRect(36, 50, 56, 14, C_W); fillRect(36, 54, 56, 2, C_B);
      for (let k = 0; k < 3; k++) { const x = 48 + k * 16; fillRect(x, 43, 3, 7, C_W); fillCircle(x + 1, 40 - ((fl(t / 130) + k) % 2), 2, C_W); }
      for (let i = 0; i < 10; i++) { const ppx = (i * 41 + fl(t / 14)) % 128, ppy = (fl(t / 11) + i * 19) % 64; drawPixel(ppx, ppy, C_W); drawPixel(ppx + 1, ppy, C_W); }
      break;
    case 13:
      fillCircle(64, 9, 5, C_W);
      for (let k = 0; k < 8; k++) {
        const a = k * 0.7854 + t / 500;
        drawLine(64 + ((8 * Math.cos(a)) | 0), 9 + ((8 * Math.sin(a)) | 0), 64 + ((12 * Math.cos(a)) | 0), 9 + ((12 * Math.sin(a)) | 0), C_W);
      }
      arco(L, cy + 6); arco(R, cy + 6);
      break;
    default: {  // triste con lagrima
      ojoLleno(L, cy + 2, 30); ojoLleno(R, cy + 2, 30);
      fillTriangle(L - 26, cy - 26, L + 26, cy - 26, L - 26, cy + 2, C_B);
      fillTriangle(R + 26, cy - 26, R - 26, cy - 26, R + 26, cy + 2, C_B);
      const ty = cy + 12 + fl(t / 45) % 22;
      fillCircle(L + 14, ty, 2, C_W); drawPixel(L + 14, ty - 3, C_W); drawPixel(L + 14, ty - 4, C_W);
    }
  }
}
function mejillas(cx, cy) {
  for (let dx = -9; dx <= 9; dx++)
    for (let dy = -3; dy <= 3; dy++)
      if ((dx * dx) * 9 + (dy * dy) * 81 <= 729 && (((dx + dy) & 1) === 0)) drawPixel(cx + dx, cy + dy, C_W);
}
function adornos(now, m, L, R, cy) {
  if (P.dormida || m === M_SLEEPING || m === M_SLEEPY || m === M_DANCE || m === M_NOISE || m === M_EATING) return;
  const rub = P.animo > 72 || m === M_HAPPY || (P.afecto > 30 && (now - tInter) < 6000);
  if (rub && m !== M_ANGRY && m !== M_SICK && m !== M_SURPRISED) {
    if (P.ojoTipo === 9) { mejillas(L - 24, cy + 24); mejillas(L + 24, cy + 24); }
    else { mejillas(L - 4, cy + 25); mejillas(R + 4, cy + 25); }
  }
}
function zigzag(mx, my) {
  for (let i = -6; i < 6; i += 3) {
    const a = ((i / 3) | 0) % 2 ? 0 : 3, b = ((i / 3) | 0) % 2 ? 3 : 0;
    drawLine(mx + i, my + a, mx + i + 3, my + b, C_W);
  }
}
function sonrisa(mx, my) { for (let x = -6; x <= 6; x++) { const y = my + 3 - ((x * x / 14) | 0); drawPixel(mx + x, y, C_W); drawPixel(mx + x, y + 1, C_W); } }
function boca(now, m, mx, my) {
  if (hablando && balbSuena && (m === M_NORMAL || m === M_ATTENTION || m === M_LISTEN || m === M_HUNGRY || m === M_SICK)) {
    fillRoundRect(mx - 5, my, 10, 3 + fl(now / 70) % 4, 2, C_W);
    return;
  }
  switch (m) {
    case M_NORMAL:
      if (P.enferma) zigzag(mx, my);
      else if (P.enojo > 60) { drawLine(mx - 6, my + 3, mx, my, C_W); drawLine(mx, my, mx + 6, my + 3, C_W); }
      else if (P.comida < 25) drawCircle(mx, my + 2, 3, C_W);
      else if (P.animo > 80) sonrisa(mx, my);
      else fillRoundRect(mx - 6, my + 1, 12, 3, 1, C_W);
      break;
    case M_SLEEPY: drawCircle(mx, my + 2, 2 + fl(now / 700) % 2, C_W); break;
    case M_SLEEPING: fillRoundRect(mx - 3, my + 1, 6, 2, 1, C_W); break;
    case M_HUNGRY: drawRoundRect(mx - 5, my - 1, 10, 7, 3, C_W); break;
    case M_ATTENTION: sonrisa(mx, my); break;
    case M_ANGRY:
      drawLine(mx - 7, my + 4, mx - 3, my, C_W); drawLine(mx - 3, my, mx + 1, my + 4, C_W);
      drawLine(mx + 1, my + 4, mx + 4, my, C_W); drawLine(mx + 4, my, mx + 7, my + 4, C_W);
      break;
    case M_HAPPY: case M_DANCE: fillCircle(mx, my, 6, C_W); fillRect(mx - 7, my - 7, 15, 7, C_B); break;
    case M_EATING:
      if (fl(now / 200) % 2) { fillCircle(mx, my + 1, 5, C_W); fillRect(mx - 6, my - 5, 13, 5, C_B); }
      else fillRoundRect(mx - 6, my + 1, 12, 3, 1, C_W);
      break;
    case M_SURPRISED: fillRoundRect(mx - 6, my - 2, 12, 8, 3, C_W); break;
    case M_LISTEN: drawCircle(mx, my + 2, 3, C_W); break;
    case M_SICK: case M_NOISE: zigzag(mx, my); break;
  }
}
let mAntDib = M_NORMAL;
function dibujar(now, m) {
  if (m !== mAntDib) { if (m !== M_SLEEPING && mAntDib !== M_SLEEPING) transFin = now + 240; mAntDib = m; }
  if (m === M_NORMAL) vidaMirada(now);
  clearDisplay();
  dibMascota = m;
  if (m === M_SLEEPING && P.luzApagada) {
    const yo = (fl(now / 700) % 3) * 3;
    setTextColor(C_W); setTextSize(1);
    setCursor(58, 34 - yo); print('z');
    setCursor(66, 26 - yo); print('Z');
    return;
  }
  if (escId) {
    if (m === M_NORMAL && !P.dormida && antes(now, escFin)) {
      dibujarEscena(now); dibujarNotas(); dibujarExtras(now, m);
      return;
    }
    if (!antes(now, escFin)) escId = 0;
  }
  let dx = 0, dy = 0;
  if (m === M_NORMAL) dx = (4 * Math.sin(now / 1400)) | 0;
  else if (m === M_ANGRY) dx = random(-1, 2);
  else if (m === M_NOISE) dx = random(-2, 3);
  else if (m === M_ATTENTION) dy = (3 * Math.sin(now / 150)) | 0;
  else if (m === M_DANCE) { dx = (8 * Math.sin(now / 260)) | 0; dy = (6 - 6 * pulso) | 0; pulso *= 0.8; }
  else if (m === M_LISTEN) dy = -2;
  else if (m === M_SLEEPING) dy = 4;
  if (m === M_NORMAL) { dx = (dx * (1 - gzAmt)) | 0; dy += fl(1.4 * Math.sin(now / 1900) + 0.5); }
  else if (m === M_SLEEPING) dy += fl(1.2 * Math.sin(now / 2700) + 0.5);
  const Lb = P.ojoSep === 0 ? 40 : (P.ojoSep === 2 ? 26 : 32);
  let L = Lb + dx, R = 128 - Lb + dx;
  const cy = 32 + dy;
  if (P.ojoTipo === 9) { L = 64 + dx; R = L; }
  const e = esc(18);
  const ew = P.ojoTipo === 9 ? 26 : e;
  switch (m) {
    case M_NORMAL: {
      const per = P.parpadeo === 0 ? 6500 : (P.parpadeo === 2 ? 2500 : 4200);
      const pest = (now % per) < 140;
      const gui = antes(now, winkFin) && !pest;
      let hL = pest ? 4 : 34, hR = gui ? 4 : hL;
      let sx = 0, pxL = 0, pxR = 0, pyL = 0, pyR = 0, cyR = cy, lid = 0;
      if (idleAct && antes(now, idleFin) && !pest) {
        let fr = (now - idleIni) / (idleFin - idleIni);
        fr = fr < 0 ? 0 : (fr > 1 ? 1 : fr);
        const en = fr < 0.2 ? fr / 0.2 : (fr > 0.8 ? (1 - fr) / 0.2 : 1);
        switch (idleAct) {
          case 1: sx = (idleGX * en / 2) | 0; pxL = pxR = (idleGX * en) | 0; pyL = pyR = (idleGY * en) | 0; break;
          case 2: pxL = (7 * en) | 0; pxR = -pxL; break;
          case 3: { const an = fr * 12.5; pxL = pxR = (8 * Math.cos(an) * en) | 0; pyL = pyR = (7 * Math.sin(an) * en) | 0; break; }
          case 4: hR = 34 - ((18 * en) | 0); cyR = cy - ((4 * en) | 0); pxL = pxR = (-5 * en) | 0; break;
          case 5: { const hh = 34 - ((30 * Math.sin(3.1416 * fr)) | 0); hL = hR = hh; break; }
          case 6: lid = ((e + 3) * en) | 0; pxL = pxR = (idleGX * en) | 0; pyL = pyR = (3 * en) | 0; break;
          case 7: if ((fr > 0.05 && fr < 0.3) || (fr > 0.5 && fr < 0.75)) hL = hR = 4; break;
          case 8: { const nod = 0.5 + 0.5 * Math.sin(fr * 11); lid = ((e + 3) * nod * en) | 0; pyL = pyR = (4 * nod * en) | 0; break; }
          case 9: hL = hR = 34 - ((20 * en) | 0); pyL = pyR = (-3 * en) | 0; break;
          case 10: pxL = pxR = (-7 * en) | 0; pyL = pyR = (-6 * en) | 0; sx = (-2 * en) | 0; break;
        }
      }
      pxL += (gzX + sacX) | 0; pxR += (gzX + sacX) | 0;
      pyL += (gzY + sacY) | 0; pyR += (gzY + sacY) | 0;
      sx += (gzX / 3) | 0;
      miraS += (miraT - miraS) * 0.25;
      pxL += (miraS * 9) | 0; pxR += (miraS * 9) | 0; sx += (miraS * 4) | 0;
      pxL = ci(pxL, -12, 12); pxR = ci(pxR, -12, 12);
      pyL = ci(pyL, -10, 10); pyR = ci(pyR, -10, 10);
      ojoLleno(L + sx, cy, hL);
      ojoLleno(R + sx, cyR, hR);
      if (hL >= 14) pupila(L + sx + pxL, cy + pyL, 6);
      if (hR >= 14) pupila(R + sx + pxR, cyR + pyR, 6);
      if (lid > 0) {
        fillRect(L + sx - ew - 2, cy - e - 3, 2 * ew + 4, lid, C_B);
        fillRect(R + sx - ew - 2, cy - e - 3, 2 * ew + 4, lid, C_B);
      }
      break;
    }
    case M_SLEEPY:
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 5, 5); pupila(R, cy + 5, 5);
      fillRect(L - ew - 2, cy - e - 3, 2 * ew + 4, e + 6, C_B);
      fillRect(R - ew - 2, cy - e - 3, 2 * ew + 4, e + 6, C_B);
      break;
    case M_SLEEPING: {
      fillRoundRect(L - 15, cy, 30, 4, 2, C_W);
      fillRoundRect(R - 15, cy, 30, 4, 2, C_W);
      const yo = (fl(now / 700) % 3) * 3;
      setTextColor(C_W);
      setTextSize(1); setCursor(108, 14 - yo); print('z');
      setTextSize(2); setCursor(114, 4 - ((yo / 2) | 0)); print('Z');
      setTextSize(1);
      if (aun(now, suenoFin)) {
        drawCircle(22, 13, 11, C_W); fillCircle(31, 27, 2, C_W); fillCircle(35, 31, 1, C_W);
        if (suenoTipo === 0) corazon(22, 11, 5);
        else if (suenoTipo === 1) notaG(15, 12);
        else chispa(22, 13, 7, now / 400);
      }
      break;
    }
    case M_HUNGRY:
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 8, 6); pupila(R, cy + 8, 6);
      fillTriangle(L - ew, cy - e, L - ew, cy - 2, L + 2, cy - e, C_B);
      fillTriangle(R + ew, cy - e, R + ew, cy - 2, R - 2, cy - e, C_B);
      break;
    case M_ATTENTION:
      ojoLleno(L, cy, 38); ojoLleno(R, cy, 38); pupila(L, cy, 8); pupila(R, cy, 8);
      break;
    case M_ANGRY:
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 3, 6); pupila(R, cy + 3, 6);
      fillTriangle(L + ew, cy - e, L + ew, cy - 2, L - 2, cy - e, C_B);
      fillTriangle(R - ew, cy - e, R - ew, cy - 2, R + 2, cy - e, C_B);
      break;
    case M_HAPPY: case M_DANCE: arco(L, cy); arco(R, cy); break;
    case M_EATING:
      if (fl(now / 200) % 2) { arco(L, cy); arco(R, cy); }
      else { fillRoundRect(L - 15, cy, 30, 4, 2, C_W); fillRoundRect(R - 15, cy, 30, 4, 2, C_W); }
      break;
    case M_SURPRISED: ojoSorpresa(L, cy); ojoSorpresa(R, cy); break;
    case M_LISTEN: ojoLleno(L, cy, 36); ojoLleno(R, cy, 36); pupila(L, cy, 9); pupila(R, cy, 9); break;
    case M_SICK: {
      const wob = (2 * Math.sin(now / 500)) | 0;
      ojoLleno(L + wob, cy, 30); ojoLleno(R + wob, cy, 30);
      pupila(L + wob, cy + 6, 4); pupila(R + wob, cy + 6, 4);
      fillRect(L + wob - ew - 2, cy - e - 3, 2 * ew + 4, 14, C_B);
      fillRect(R + wob - ew - 2, cy - e - 3, 2 * ew + 4, 14, C_B);
      fillCircle(R + ew + 3, cy - 8 + (fl(now / 300) % 5) * 2, 2, C_W);
      break;
    }
    case M_NOISE:
      for (let t = 0; t < 3; t++) {
        drawLine(L - 12 + t, cy - 12, L + 8 + t, cy, C_W); drawLine(L + 8 + t, cy, L - 12 + t, cy + 12, C_W);
        drawLine(R + 12 - t, cy - 12, R - 8 - t, cy, C_W); drawLine(R - 8 - t, cy, R + 12 - t, cy + 12, C_W);
      }
      break;
  }
  if (aun(now, transFin) && m !== M_SLEEPING) {   // parpadeo suave al cambiar de animo
    const fr = 1 - (transFin - now) / 240;
    let c = fr < 0.4 ? fr / 0.4 : (1 - fr) / 0.6;
    c = c < 0 ? 0 : (c > 1 ? 1 : c);
    const hc = (c * (e + 3)) | 0;
    fillRect(0, cy - e - 3, 128, hc, C_B);
    fillRect(0, cy + e + 3 - hc, 128, hc, C_B);
  }
  boca(now, m, 64 + dx, 54 + dy);
  adornos(now, m, L, R, cy);
  dibujarNotas();
  dibujarExtras(now, m);
}

// ======================= ANIMACIONES QUE TOMAN LA PANTALLA =======================
// Cada una es un generador: dibuja un cuadro y hace "yield". Se ejecutan en fila.
let ovl = null;
const ovlQ = [];
function pushOvl(g, opts) { if (opts) Object.assign(g, opts); ovlQ.push(g); }
function luego(fn) { ovlQ.push((function* () { fn(); })()); }
function ovlActivo() { return !!ovl || ovlQ.length > 0; }
function enJuego() { return ovl && ovl.juego; }
function ovlTick() {
  for (let guard = 0; guard < 30; guard++) {
    if (!ovl) { if (!ovlQ.length) return false; ovl = ovlQ.shift(); }
    let r;
    try { r = ovl.next(); } catch (e) { console.error(e); r = { done: true }; }
    if (r.done) { ovl = null; continue; }
    return true;
  }
  return false;
}
function cancelarTodo() { escAnim = null; comidaVis = null; ovl = null; ovlQ.length = 0; pararCancion(); baile = false; luz(0, 0, 0); BTN.a = BTN.b = false; }
function* esperaG(ms, dib) { const t0 = millis(); while (millis() - t0 < ms) { if (dib) dib(); yield; } }
function* msgG(a, b, ms) {
  const t0 = millis();
  if (esAni()) {                 // cartel arriba de la mascota
    while (millis() - t0 < ms) { const n = millis(); aniFrame('msg', { a, b }, antes(n, animFin) ? animMood : (P.dormida ? M_SLEEPING : M_NORMAL)); yield; }
    escAnim = null; return;
  }
  while (millis() - t0 < ms) {
    clearDisplay(); setTextColor(C_W);
    textoCentro(a, 18, textLen(a) <= 10 ? 2 : 1);
    textoCentro(b || '', 42, 1);
    yield;
  }
}
function msg(a, b, ms) { pushOvl(msgG(a, b, ms)); }
function* esperarSoltar() { while (bA() || bB()) yield; yield* esperaG(80); }

function comidaGrande(i, cx, cy) {
  switch (i) {
    case 0:
      fillCircle(cx - 5, cy, 10, C_W); fillCircle(cx + 5, cy, 10, C_W);
      drawLine(cx, cy - 9, cx + 2, cy - 15, C_W); fillTriangle(cx + 2, cy - 14, cx + 9, cy - 17, cx + 6, cy - 10, C_W); break;
    case 1:
      fillRoundRect(cx - 14, cy - 12, 28, 9, 4, C_W); fillRect(cx - 13, cy - 2, 26, 5, C_W); fillRoundRect(cx - 14, cy + 5, 28, 7, 3, C_W);
      hline(cx - 13, cy - 3, 26, C_B); hline(cx - 13, cy + 4, 26, C_B);
      drawPixel(cx - 6, cy - 8, C_B); drawPixel(cx, cy - 9, C_B); drawPixel(cx + 6, cy - 8, C_B); break;
    case 2:
      fillTriangle(cx - 8, cy, cx + 8, cy, cx, cy + 16, C_W);
      fillCircle(cx, cy - 4, 9, C_W); hline(cx - 7, cy + 1, 14, C_B); drawLine(cx - 4, cy + 2, cx + 4, cy + 8, C_B); break;
    case 3:
      fillCircle(cx, cy - 2, 14, C_W); fillRect(cx - 15, cy - 17, 31, 15, C_B);
      hline(cx - 15, cy - 2, 31, C_W); hline(cx - 12, cy - 3, 25, C_W);
      drawLine(cx - 5, cy - 8, cx - 3, cy - 12, C_W); drawLine(cx + 4, cy - 8, cx + 6, cy - 12, C_W); break;
    default:
      fillTriangle(cx - 14, cy - 6, cx + 12, cy + 4, cx - 10, cy + 6, C_W);
      fillCircle(cx - 12, cy, 5, C_W); fillRect(cx - 16, cy - 10, 4, 4, C_W);
  }
}
let comidaVis = null;
function* animComerG(i, asco) {
  sndComer();
  const t0 = millis();
  const bocX = [12, -12, 8, -8, 0], bocY = [-4, 3, 6, -6, 0], bocR = [6, 6, 7, 7, 14];
  while (millis() - t0 < 2600) {
    const n = millis(), f = (n - t0) / 2600;
    if (P.especie && P.especie !== 'ojos') { comidaVis = { i, f }; dibujar(n, asco ? M_NOISE : M_EATING); yield; continue; }
    clearDisplay();
    const bo = (fl(n / 170) % 2) === 0;
    if (asco) { fillRoundRect(16, 14, 30, 4, 2, C_W); fillRoundRect(82, 14, 30, 4, 2, C_W); }
    else if (bo) { ojoLleno(32, 16, 22); ojoLleno(96, 16, 22); pupila(32, 22, 5); pupila(96, 22, 5); }
    else { arco(32, 12); arco(96, 12); }
    comidaGrande(i, 64, 44);
    const nb = (f * 5) | 0;
    for (let k = 0; k < nb && k < 5; k++) fillCircle(64 + bocX[k], 44 + bocY[k], bocR[k], C_B);
    if (f > 0.9) fillCircle(64, 44, 22, C_B);
    for (let k = 0; k < 4; k++) drawPixel(50 + (fl(n / 40) + k * 23) % 30, 56 - (fl(n / 70) + k * 5) % 6, C_W);
    yield;
  }  comidaVis = null;
}
function* animEscobaG(cuantas) {
  const nn = cuantas > 8 ? 8 : cuantas;
  const t0 = millis();
  if (esAni()) { while (millis() - t0 < 2400) { aniFrame('escoba', { f: (millis() - t0) / 2400, n: nn }); yield; } escAnim = null; return; }
  while (millis() - t0 < 2400) {
    const n = millis(), f = (n - t0) / 2400;
    const bx = -14 + ((f * 160) | 0);
    clearDisplay();
    arco(40, 6); arco(88, 6);
    for (let k = 0; k < nn; k++) {
      let x = 14 + k * 14;
      if (bx + 16 > x) x = bx + 16 + k;
      if (x > 128) continue;
      fillRoundRect(x, 46, 8, 3, 1, C_W); fillRoundRect(x + 1, 43, 6, 3, 1, C_W); fillRect(x + 3, 40, 2, 3, C_W);
    }
    drawLine(bx + 10, 20, bx + 4, 42, C_W); drawLine(bx + 11, 20, bx + 5, 42, C_W);
    fillTriangle(bx - 2, 42, bx + 12, 42, bx + 18, 56, C_W);
    fillTriangle(bx - 2, 42, bx + 18, 56, bx - 8, 56, C_W);
    drawLine(bx + 2, 46, bx - 1, 55, C_B); drawLine(bx + 7, 46, bx + 6, 55, C_B);
    for (let k = 0; k < 5; k++) drawPixel(bx - 10 - (fl(n / 30) + k * 7) % 14, 54 - (fl(n / 50) + k * 11) % 10, C_W);
    yield;
  }
}
function* animBanioG() {
  const t0 = millis();
  if (esAni()) { while (millis() - t0 < 3200) { aniFrame('banio', { f: (millis() - t0) / 3200 }, P.tipo === T_GRUNONA && millis() - t0 < 1500 ? M_ANGRY : M_HAPPY); yield; } escAnim = null; return; }
  while (millis() - t0 < 3000) {
    const t = millis() - t0;
    clearDisplay();
    fillRect(58, 0, 12, 3, C_W); fillRoundRect(52, 3, 24, 4, 2, C_W);
    for (let k = 0; k < 7; k++) vline(54 + k * 3, 8 + (fl(t / 18) + k * 7) % 16, 2, C_W);
    arco(36, 30); arco(92, 30);
    for (let k = 0; k < 10; k++) fillCircle(k * 14, 62, 6, C_W);
    for (let k = 0; k < 6; k++) {
      const x = 8 + (k * 23 + fl(t / 40)) % 112, y = 54 - (fl(t / 25) + k * 13) % 40;
      drawCircle(x, y, 2 + k % 3, C_W);
    }
    yield;
  }
}
// ---------- MATE: ella toma, te lo pasa (toca la pantalla), lo cebas y se lo devolves (toca otra vez) ----------
function mateDibujar(cx, cy, nivel, sorbo, now) {
  drawRoundRect(cx - 12, cy - 6, 24, 22, 8, C_W);
  const h = (nivel * 14 / 100) | 0;
  if (h > 0) fillRect(cx - 8, cy + 14 - h, 17, h, C_W);
  fillRoundRect(cx - 10, cy - 10, 20, 5, 2, C_W);
  drawPixel(cx - 6, cy - 8, C_B); drawPixel(cx, cy - 9, C_B); drawPixel(cx + 6, cy - 8, C_B);
  drawLine(cx + 2, cy - 9, cx + 9, cy - 24, C_W); drawLine(cx + 3, cy - 9, cx + 10, cy - 24, C_W);
  fillRoundRect(cx + 8, cy - 27, 6, 3, 1, C_W);
  if (sorbo) {
    for (let k = 0; k < 3; k++) { const t = (fl(now / 45) + k * 5) % 15; fillRect(cx + 3 + ((t * 7 / 15) | 0), cy - 10 - t, 2, 2, C_I); }
  } else if (nivel > 30) {
    for (let k = 0; k < 2; k++) {
      const x = cx - 6 + k * 9 + ((2 * Math.sin(now / 250 + k * 2)) | 0), y = cy - 14 - (fl(now / 90) + k * 7) % 10;
      drawPixel(x, y, C_W); drawPixel(x, y - 1, C_W);
    }
  }
}
function mateOjos(feliz, mx, now) {
  if (feliz || (now % 2800) < 140) { arco(32, 12); arco(96, 12); return; }
  ojoLleno(32, 16, 22); ojoLleno(96, 16, 22);
  pupila(32 + 5 * mx, 22, 5); pupila(96 + 5 * mx, 22, 5);
}
function mateToque() { const r = tapFlag || bB(); tapFlag = false; if (bB()) BTN.b = false; return r; }
// en modo mascota (caricatura) las animaciones dibujan a la mascota elegida con un "decorado"
let escAnim = null;
function esAni() { return !!P.especie && P.especie !== 'ojos'; }
function aniFrame(tipo, datos, mood) { escAnim = Object.assign({ tipo }, datos || {}); dibujar(millis(), mood === undefined ? M_HAPPY : mood); }
function mateAni(feliz, mx, cx, nivel, sorbo, texto) {
  if (!esAni()) return false;
  if (mx) { gzTX = mx * 9; gzTY = 2; gzFin = millis() + 300; }
  aniFrame('mate', { fx: cx === null ? null : cx / 128, nivel, sorbo, texto }, feliz ? M_HAPPY : M_NORMAL);
  return true;
}
function* tomarMateG() {
  tapFlag = false;
  yield* msgG('Mate!', 'Cebando...', 800);
  let nivel = 100, compartidos = 0, tomo = false, sola = false, rendida = false;
  for (let ronda = 0; ronda < 3; ronda++) {
    while (nivel > 6) {                                     // ella toma
      const tEsp = millis() + 700 + random(0, 600);
      while (millis() < tEsp) { const n = millis(); if (!mateAni(false, 0, 64, nivel, false, '')) { clearDisplay(); mateOjos(false, 0, n); mateDibujar(64, 40, nivel, false, n); } yield; }
      const n0 = nivel; let n1 = nivel - 28 - random(0, 10);
      const ultimo = n1 <= 6;
      if (ultimo) n1 = 0;
      for (let i = 0; i < 4; i++) tono(vf(850 + i * 130), 22);
      const t0 = millis(), dur = ultimo ? 1300 : 800;
      let tG = 0;
      while (millis() - t0 < dur) {
        const n = millis();
        nivel = n0 + ((n1 - n0) * ((n - t0) / dur)) | 0;
        if (!mateAni(true, 0, 64, nivel, true, ultimo ? 'SLRRP!' : 'slrp...')) {
          clearDisplay(); setTextSize(1); setTextColor(C_W);
          mateOjos(true, 0, n); mateDibujar(64, 40, nivel, true, n);
          setCursor(88, 44); print(ultimo ? 'SLRRP!' : 'slrp');
        }
        if (ultimo && n - tG > 110) { tG = n; tono(vf(350 + random(0, 600)), 20); }
        yield;
      }
      nivel = n1;
    }
    tomo = true;
    tapFlag = false;
    let r = 0, t0 = millis(), tPip = 0;                   // te lo ofrece
    while (millis() - t0 < 20000) {
      const n = millis();
      if (mateToque()) { r = 1; break; }
      if (n - tPip > 4500) { tPip = n; tono(vf(1500), 30); tono(vf(2000), 40); }
      if (!mateAni(false, 1, 98 + 3 * Math.sin(n / 180), 0, false, 'Toma! (toca la pantalla)')) {
        clearDisplay(); mateOjos(false, 1, n);
        mateDibujar(98 + ((3 * Math.sin(n / 180)) | 0), 40, 0, false, n);
        setTextSize(2); setTextColor(C_W); setCursor(2, 30); print('Toma!');
        setTextSize(1); setCursor(2, 52); print('toca aca');
      }
      yield;
    }
    if (r === 0) { sola = true; break; }
    sndFeliz();
    let t1 = millis();
    while (millis() - t1 < 450) { const f = (millis() - t1) / 450; if (!mateAni(true, 0, 96 + f * 60, 0, false, '')) { clearDisplay(); mateOjos(true, 0, millis()); mateDibujar(96 + ((f * 60) | 0), 40, 0, false, millis()); } yield; }
    let e = 0; t0 = millis(); tapFlag = false;           // vos lo cebas
    while (millis() - t0 < 60000) {
      const n = millis();
      if (n - t0 > 1000 && mateToque()) { e = 1; break; }
      if (!mateAni(false, fl(n / 1500) % 2 ? 1 : -1, null, 0, false, n - t0 > 20000 ? 'Me lo pasas? (toca)' : 'Cebando' + '...'.slice(0, fl(n / 400) % 4))) {
        clearDisplay(); setTextSize(1); setTextColor(C_W);
        mateOjos(false, fl(n / 1500) % 2, n);
        if (n - t0 > 20000) { setCursor(28, 44); print('Me lo pasas?'); }
        else { setCursor(34, 44); print('Cebando' + '...'.slice(0, fl(n / 400) % 4)); }
        setCursor(16, 56); print('(toca la pantalla)');
      }
      yield;
    }
    if (e === 0) { rendida = true; break; }
    compartidos++;
    nivel = 100;
    t1 = millis();
    while (millis() - t1 < 450) { const f = (millis() - t1) / 450; if (!mateAni(true, 0, 160 - f * 96, 100, false, '')) { clearDisplay(); mateOjos(true, 0, millis()); mateDibujar(160 - ((f * 96) | 0), 40, 100, false, millis()); } yield; }
    sndFeliz();
    yield* esperaG(500, () => { if (!mateAni(true, 0, 64, 100, false, 'Gracias!')) { clearDisplay(); setTextSize(1); mateOjos(true, 0, millis()); mateDibujar(64, 40, 100, false, millis()); setCursor(88, 44); print('Gracias!'); } });
  }
  escAnim = null;
  if (tomo) {
    P.cnt[0]++; metaSuma(0);
    P.energia = c100(P.energia + 6 + 3 * compartidos);
    P.animo = c100(P.animo + 4 + 6 * compartidos);
    P.comida = c100(P.comida + 3);
    P.atencion = c100(P.atencion + 4 * compartidos);
    if (compartidos > 0) { P.cnt[5] += compartidos; P.afecto += 1.5 * compartidos; limAfe(); P.enojo = c100(P.enojo - 4); for (let k = 0; k < compartidos; k++) spawnNota(); diario('tomamos mate juntos'); }
  }
  if (rendida) { P.animo = c100(P.animo - 4); decir('Y mi mate?', 3000); sndNo(); anim(M_SURPRISED, 1500); }
  else if (sola) { decir(ELIGE(31, P_MATE_SOLA), 3000); anim(M_NORMAL, 1000); }
  else if (compartidos > 0) { decir(ELIGE(30, P_MATE_FIN), 3500); anim(M_HAPPY, 2500); }
  interaccion(); tUso = millis();
}
function tomarMate() {
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  pushOvl(tomarMateG(), { juego: true, tapB: true });
}

// ---------- cantar y bailar ----------
function alBeat() { pulso = 1; tLuzBeat = millis() + 170; luzPaso++; spawnNota(); }
function* cantarG() {
  penBuf = 'La la la...'; penFin = millis() + 2200;
  const es = [523, 587, 659, 698, 784, 880, 988];
  for (let i = 0; i < 8; i++) {
    const f = es[random(7)];
    spawnNota();
    if (sonidoPermitido(true)) nota(f, 190, SND.ctx.currentTime + 0.01, 1);
    yield* esperaG(215, () => dibujar(millis(), M_HAPPY));
  }
  P.animo = c100(P.animo + 5); P.atencion = c100(P.atencion + 5); P.afecto += 0.5; limAfe();
  anim(M_HAPPY, 1000);
}
function cantar() { if (P.dormida) despertar(); pushOvl(cantarG()); }
function* bailarG(ms) {
  baile = true;
  const sg = P.cancionSel === 0 ? random(N_SONGS) : P.cancionSel - 1;
  const dur = tocarCancion(sg, ms || 14000, alBeat);
  const t0 = millis();
  tapFlag = false;
  while (millis() - t0 < dur) {
    if (tapFlag || bA() || bB()) break;
    const n = millis();
    if (antes(n, tLuzBeat)) { const p = luzPaso % 3; luz(p === 0, p === 1, p === 2); } else luz(0, 0, 0);
    dibujar(n, M_DANCE);
    yield;
  }
  pararCancion();
  baile = false; luz(0, 0, 0); tapFlag = false;
  P.animo = c100(P.animo + 4); P.afecto += 0.5; limAfe();
  anim(M_HAPPY, 1200);
}
function bailar(ms) { if (P.dormida) despertar(); pushOvl(bailarG(ms), { tapB: true }); }
function* cantarEmocionG(emo) {
  if (P.dormida) return;
  const ALE = [3, 5, 6], CAL = [1, 2, 4];
  const sg = emo === 0 ? ALE[random(3)] : (emo === 1 ? CAL[random(3)] : 7);
  const mm = emo === 2 ? M_ANGRY : M_HAPPY;
  const dur = tocarCancion(sg, 7000, spawnNota, emo === 2 ? 0.7 : 1, emo === 2 ? 0.5 : 1);
  yield* esperaG(dur, () => dibujar(millis(), mm));
  pararCancion();
  if (emo === 2) P.enojo = c100(P.enojo - 6);
  else { P.animo = c100(P.animo + (emo === 0 ? 5 : 3)); P.afecto += 0.4; limAfe(); }
  anim(mm, 1200);
}
function* rabietaG() {
  for (let i = 0; i < 4; i++) {
    tono(220 - i * 25, 120); pausa(40); tono(160 - i * 20, 160);
    yield* esperaG(630, () => dibujar(millis(), M_ANGRY));
  }
  P.enojo = c100(P.enojo + 8); P.animo = c100(P.animo - 3);
  anim(M_ANGRY, 2500);
}

// ======================= ACCIONES =======================
const META_N = [2, 5, 2];
let tMetaMimo = 0;
function metaSuma(k) {
  if (k === 1) { if (millis() - tMetaMimo < 4000) return; tMetaMimo = millis(); }
  if (P.mDia[k] < 99) P.mDia[k]++;
  if (!P.metaOk && P.mDia[0] >= META_N[0] && P.mDia[1] >= META_N[1] && P.mDia[2] >= META_N[2]) {
    P.metaOk = true;
    if (typeof ganarEstrellas === 'function') ganarEstrellas(10);
    P.afecto += 3; limAfe();
    P.animo = 100; P.atencion = c100(P.atencion + 20);
    for (let i = 0; i < 6; i++) spawnNota();
    escena(2, 7000);
    penBuf = 'Meta cumplida!'; penFin = millis() + 7000;
    sndFeliz();
    guardar();
  }
}
function despertar() { P.dormida = false; P.luzApagada = false; sndDespertar(); anim(M_SURPRISED, 1200); vidaDespertar(); }
function dormir() { P.dormida = true; sndSueno(); }
const EF = [[20, 2, 3, -2], [45, -5, 5, -5], [10, 8, 20, -10], [30, 5, 2, -15], [15, 0, 5, 10]];
const FAV = [3, 1, 2, 4], ASCO = [4, 0, 4, 3];
const COMIDAS = ['Fruta', 'Burger', 'Helado', 'Sopa', 'Chile'];
function comer(i) {
  interaccion(); tUso = millis();
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  if (P.comida > 90) { msg('Llena!', 'No quiere mas', 800); sndNo(); P.enojo = c100(P.enojo + 2 * mEnojo); return; }
  if (!P.enferma && P.comida > 35 && random(100) < (((100 - P.disciplina) / 6) | 0)) {
    capricho = true; caprichoFin = millis() + 120000;
    msg('No quiere!', 'Esta caprichosa', 1000); cabezaNo(); sndNo();
    return;
  }
  let k = 1;
  const fav = i === FAV[P.tipo], asco = i === ASCO[P.tipo];
  if (fav) k = 1.3; else if (asco) k = 0.5;
  P.comida = c100(P.comida + EF[i][0] * k);
  P.energia = c100(P.energia + EF[i][1]);
  P.animo = c100(P.animo + EF[i][2] * k);
  P.enojo = c100(P.enojo + EF[i][3]);
  P.cnt[0]++; metaSuma(0);
  P.peso += [0.5, 1.5, 2.0, 0.5, 1.0][i]; if (P.peso > 99) P.peso = 99;
  P.higiene = c100(P.higiene - 1);
  if (P.tCaca === 0) P.tCaca = millis() + random(300000, 700000);
  if (fav) {
    P.afecto += 3; limAfe(); P.enojo = c100(P.enojo - 8);
    diario('te dieron tu comida favorita');
    pushOvl(animComerG(i, false)); luego(() => { sndFeliz(); anim(M_HAPPY, 2500); decir('Mi favorita!', 2500); });
  } else if (asco) {
    P.afecto -= 2; limAfe(); P.enojo = c100(P.enojo + 6 * mEnojo);
    diario('te dieron comida que no te gusta');
    pushOvl(animComerG(i, true)); luego(() => { sndNo(); anim(M_NOISE, 1800); decir('Puaj!', 2000); });
  } else {
    P.afecto += 1; limAfe();
    pushOvl(animComerG(i, false)); luego(() => anim(M_EATING, 800));
  }
}
function acariciar() {
  const r = habitFactor();
  const f = r.f;
  P.atencion = c100(P.atencion + 6 * f);
  P.animo = c100(P.animo + 3 * f);
  P.enojo = c100(P.enojo - 2 * f);
  P.afecto += (afe() < 0 ? 0.2 : 0.4) * mCar * f; limAfe();
  if (r.basta) {
    if (millis() - tBasta > 20000) { tBasta = millis(); decir(ELIGE(10, P_BASTA), 2500); cabezaNo(); sndNo(); anim(M_ANGRY, 900); }
    return;
  }
  P.cnt[1]++; metaSuma(1);
  if (f > 1.5) { decir(ELIGE(11, P_EXTRANE), 3500); for (let i = 0; i < 3; i++) spawnNota(); diario('te mimaron tras horas solita'); }
  tono(1800, 30);
  anim(M_HAPPY, 700);
  escena(1, 3200);
  servoGirar(1200);
}
let tBasta = 0;
function cosquillas() {
  if (P.dormida) { despertar(); return; }
  P.animo = c100(P.animo + 4); P.atencion = c100(P.atencion + 4);
  escena(11, 2800);
  tono(vf(1700), 40); tono(vf(2100), 40); tono(vf(1900), 40);
}
function molestar() {
  if (P.dormida) { despertar(); P.enojo = c100(P.enojo + 10 * mEnojo); P.afecto -= 1; limAfe(); return; }
  P.atencion = c100(P.atencion + 3);
  if (afe() > 0) { P.animo = c100(P.animo + 2); sndFeliz(); anim(M_HAPPY, 600); }
  else { P.enojo = c100(P.enojo + 6 * mEnojo); P.afecto -= 0.5; limAfe(); sndEy(); anim(M_SURPRISED, 500); }
}
function truco() {
  if (P.dormida) return;
  for (let i = 0; i < 5; i++) spawnNota();
  tono(1000, 60); tono(1500, 60); tono(2000, 60); tono(1500, 60); tono(2500, 100);
  P.atencion = c100(P.atencion + 10); P.animo = c100(P.animo + 5);
  P.afecto += mCar; limAfe();
  anim(M_HAPPY, 1600);
}
function limpiarTodo() {
  interaccion(); tUso = millis();
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  if (P.cacas === 0) { msg('Limpio!', 'No hay nada', 900); return; }
  const nCacas = P.cacas;
  for (let i = 0; i < 3; i++) tono(900 + i * 300, 50);
  P.cacas = 0; P.animo = c100(P.animo + 6); P.enojo = c100(P.enojo - 3); P.afecto += 0.5; limAfe(); P.cnt[3]++;
  pushOvl(animEscobaG(nCacas));
  msg('Limpito!', 'Todo brilla', 900);
  luego(() => { sndFeliz(); anim(M_HAPPY, 1500); });
}
function banar() {
  interaccion(); tUso = millis();
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  if (P.higiene > 90) { msg('Ya esta limpia', '', 900); return; }
  for (let i = 0; i < 4; i++) tono(vf(1500 - i * 200), 40);
  P.higiene = 100;
  if (P.tipo === T_GRUNONA) { P.enojo = c100(P.enojo + 5); P.animo = c100(P.animo + 2); }
  else P.animo = c100(P.animo + 8);
  P.afecto += 0.5; limAfe();
  diario('te dieron un bano');
  pushOvl(animBanioG());
  msg('Limpita!', 'Huele rico', 900);
  luego(() => { sndFeliz(); anim(M_HAPPY, 1500); });
}
function luzCambiar() {
  interaccion(); tUso = millis();
  if (!P.luzApagada) {
    if (!P.dormida && P.energia > 70 && !esNoche()) { msg('No tengo sueño', 'Deja la luz', 1000); cabezaNo(); return; }
    P.luzApagada = true; sndClick();
    if (!P.dormida) dormir();
  } else {
    P.luzApagada = false; sndClick();
    if (P.dormida) msg('Luz prendida', 'Asi duerme mal', 900);
  }
}
function retar() {
  interaccion(); tUso = millis();
  if (P.dormida) { despertar(); P.enojo = c100(P.enojo + 10 * mEnojo); P.afecto -= 1; limAfe(); return; }
  if (capricho && aun(millis(), caprichoFin)) {
    capricho = false;
    P.disciplina = c100(P.disciplina + 25);
    tono(vf(300), 120);
    msg('Disciplina', '+25', 900);
    luego(() => { decir('Perdon...', 2500); anim(M_SURPRISED, 1200); });
    diario('te retaron por portarte mal');
  } else {
    capricho = false;
    P.afecto -= 3; limAfe();
    P.animo = c100(P.animo - 10); P.enojo = c100(P.enojo + 8 * mEnojo);
    sndNo(); cabezaNo();
    decir('Y yo que hice?', 3000);
    anim(M_ANGRY, 1500);
    diario('te retaron sin motivo');
  }
}
function darMedicina() {
  interaccion(); tUso = millis();
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  if (!P.enferma) { msg('Sana!', 'No necesita', 900); return; }
  if (P.dosis > 1) { P.dosis--; tono(700, 80); tono(900, 80); msg('Una dosis', 'Falta otra mas', 1100); luego(() => anim(M_SICK, 1500)); return; }
  P.enferma = false; P.malestar = 0; P.dosis = 0;
  P.animo = c100(P.animo + 10); P.afecto += 2; limAfe(); P.cnt[4]++;
  diario('te dieron la medicina');
  tono(700, 80); tono(900, 80); tono(1200, 150);
  msg('Curada!', 'Se siente bien', 1100);
  luego(() => { sndFeliz(); anim(M_HAPPY, 2000); });
}
function abrirRegalo() {
  interaccion(); tUso = millis();
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return; }
  if (!regaloListo()) { msg('Sin regalo', 'Vuelve mas tarde', 1100); return; }
  P.regaloMin = P.edadMin;
  diario('te regalaron una sorpresa');
  const r = random(4);
  msg('Un regalo!', '', 700);
  for (let i = 0; i < 6; i++) spawnNota();
  if (r === 0) { P.comida = c100(P.comida + 30); msg('Sorpresa!', 'Un rico snack', 1200); }
  else if (r === 1) { P.animo = 100; msg('Sorpresa!', 'Muy feliz hoy', 1200); }
  else if (r === 2) { P.afecto += 5; limAfe(); msg('Sorpresa!', 'Un abrazo', 1200); }
  else { P.energia = c100(P.energia + 30); msg('Sorpresa!', 'Llena de energia', 1200); }
  sndFeliz(); sndFeliz();
  guardar();
  luego(() => anim(M_HAPPY, 2500));
}
function dormirDespertar() {
  interaccion(); tUso = millis();
  if (P.dormida) despertar(); else dormir();
}
function puntosPor(n) {
  P.cnt[2]++; metaSuma(2);
  P.peso -= 1; if (P.peso < PESO_MIN) P.peso = PESO_MIN;
  P.higiene = c100(P.higiene - 4);
  n = ci(n, 0, 3);
  P.animo = c100(P.animo + 5 * n); P.atencion = c100(P.atencion + 6 * n);
  P.afecto += 0.5 * n; limAfe();
  P.enojo = c100(P.enojo - 3 * n); P.energia = c100(P.energia - 2);
  if (n >= 2) { sndFeliz(); anim(M_HAPPY, 2500); }
  guardar();
}
// ---------- logros ----------
const LOGNOM = ['Come', 'Mimos', 'Game', 'Limpi', 'Doc', 'Mate', 'Amor', 'Gran', 'Semana', 'Sana', 'Fotos', 'Baile', 'Moda', 'Lluvia'];
const LOGDESC = ['10 comidas', '50 caricias', '10 juegos', '10 limpiezas', '3 curas', '3 mates juntos', 'Afecto 80', 'Ya es adulta',
  '7 días de vida', '7 días sin enfermarse', '10 fotos', 'Bailó 10 veces', '3 accesorios', 'Vivió una lluvia'];
const LOGICO = ['🍎', '🤗', '🎮', '🧹', '💊', '🧉', '💖', '🌟', '🎂', '💪', '📸', '💃', '🎀', '☔'];
function chequearLogros() {
  const c = [P.cnt[0] >= 10, P.cnt[1] >= 50, P.cnt[2] >= 10, P.cnt[3] >= 10, P.cnt[4] >= 3, P.cnt[5] >= 3, P.afecto >= 80, etapa >= 2,
    P.edadMin >= 10080, P.edadMin - (P.ultEnferma || 0) >= 10080, (P.fotos || 0) >= 10, (P.bailes || 0) >= 10,
    (P.tengo || []).filter(k => typeof ACCESORIOS !== 'undefined' && ACCESORIOS[k]).length >= 3, !!P.vioLluvia];
  for (let i = 0; i < LOGNOM.length; i++) {
    if (c[i] && !(P.logros & (1 << i))) {
      P.logros |= (1 << i);
      if (typeof ganarEstrellas === 'function') ganarEstrellas(15);
      guardar(); sndFeliz();
      msg('Logro!', LOGDESC[i], 1600);
      luego(() => anim(M_HAPPY, 1500));
    }
  }
}

// ======================= ESTADISTICAS =======================
// dt = segundos que pasaron. silencio = calculo de "mientras la app estaba cerrada"
const OFF_RATE = 0.05;              // con la app cerrada descansa: todo baja 20 veces mas lento
function actualizarStats(dt, silencio, now, dtEdad) {
  now = now || millis();
  if (P.dormida) {
    P.energia = c100(P.energia + (P.luzApagada ? 0.6 : 0.3) * dt);
    if (!P.luzApagada) P.animo = c100(P.animo - 0.02 * dt);
    P.comida = c100(P.comida - 0.01 * mH * dt);
    if (P.energia >= 98 && !esNoche(now)) { if (silencio) { P.dormida = false; P.luzApagada = false; } else despertar(); }
  } else {
    P.comida = c100(P.comida - 0.035 * mH * dt);
    P.energia = c100(P.energia - 0.03 * mE * dt);
    P.atencion = c100(P.atencion - 0.06 * mA * dt);
    P.animo = c100(P.animo - 0.02 * dt);
    if (P.animo > 70) P.animo = c100(P.animo - 0.06 * dt);
  }
  if (P.comida < 20) P.animo = c100(P.animo - 0.05 * dt);
  if (P.atencion < 20) P.animo = c100(P.animo - 0.05 * dt);
  if (P.comida < 10) P.enojo = c100(P.enojo + 0.1 * mEnojo * dt);
  P.enojo = c100(P.enojo - 0.08 * dt);
  if (P.comida < 5 || P.atencion < 5) { P.afecto -= 0.01 * dt; limAfe(); }
  const noche = esNoche(now);
  if (noche && !nocheAnt && !P.dormida && !baile) P.dormida = true;
  if (!noche && nocheAnt && P.dormida) { if (silencio) { P.dormida = false; P.luzApagada = false; } else despertar(); }
  nocheAnt = noche;
  if (!silencio) {
    if (baile) { P.animo = c100(P.animo + 1.5); P.energia = c100(P.energia - 0.4); }
    if (antes(now, tEscucha)) { P.atencion = c100(P.atencion + 3); P.animo = c100(P.animo + 0.2); P.afecto += 0.2 * mCar; limAfe(); }
  }
  // edad y evolucion
  const dtReal = dtEdad === undefined ? dt : dtEdad;
  P.edadSeg += dtReal;
  while (P.edadSeg >= 60) { P.edadSeg -= 60; P.edadMin++; }
  if (bienCuidada()) P.crece += dtReal / 60;
  const et = etapaDe();
  if (et > etapa) {
    etapa = et;
    if (typeof ganarEstrellas === 'function') ganarEstrellas(20);
    if (!silencio) { guardar(); sndFeliz(); sndFeliz(); msg('Crecio!', etapaNombre(), 1800); luego(() => anim(M_HAPPY, 2000)); }
  } else etapa = et;
  // caquitas
  if (P.tCaca !== 0 && now >= P.tCaca && !P.dormida) {
    if (P.cacas < 3) P.cacas++;
    P.tCaca = 0;
    if (!silencio) { tono(200, 60); tono(150, 90); }
  }
  if (P.cacas > 0) P.animo = c100(P.animo - 0.02 * P.cacas * dt);
  if (!P.dormida) P.higiene = c100(P.higiene - (0.004 + 0.003 * P.cacas) * dt);
  if (P.higiene < 30) P.animo = c100(P.animo - 0.02 * dt);
  if (P.comida < 15 && P.peso > PESO_MIN) P.peso -= 0.0005 * dt;
  if (P.peso > 20 + etapa * 8) P.energia = c100(P.energia - 0.01 * dt);
  // enfermedad
  const mal = P.comida < 8 || P.cacas >= 3 || P.energia < 3 || P.higiene < 10;
  if (!P.enferma) {
    if (mal) P.malestar += 0.1 * dt; else if (P.malestar > 0) P.malestar -= 0.2 * dt;
    if (P.malestar < 0) P.malestar = 0;
    if (P.malestar > 100) { P.enferma = true; P.ultEnferma = P.edadMin; P.malestar = 0; P.dosis = 1 + random(2); if (!silencio) sndHambre(); }
  } else {
    P.animo = c100(P.animo - 0.08 * dt);
    P.energia = c100(P.energia - 0.03 * dt);
  }
  if (!silencio) chequearLogros();
  vidaStats(dt, silencio);
}
// lo que paso mientras la app estaba cerrada (hasta 3 dias)
function ponerseAlDia() {
  const ahora = Date.now();
  const last = P.lastSave || ahora;
  let mins = fl((ahora - last) / 60000);
  if (mins <= 0) return 0;
  const total = mins;
  mins = Math.min(mins, 3 * 1440);
  nocheAnt = esNoche(last);
  for (let k = 1; k <= mins; k++) actualizarStats(60 * OFF_RATE, true, last + k * 60000, 60);
  if (P.tCaca === 0 && total > 30 && !P.dormida) P.tCaca = ahora + random(60000, 300000);
  calcEtapa();
  return total;
}
function calcMood(now) {
  if (P.dormida) return M_SLEEPING;
  if (antes(now, animFin)) return animMood;
  if (baile || (typeof bailandoMusica === 'function' && bailandoMusica())) return M_DANCE;
  if (P.enferma) return M_SICK;
  if (antes(now, tRuido)) return M_NOISE;
  if (P.enojo > 60) return M_ANGRY;
  if (antes(now, tEscucha) || pensando) return M_LISTEN;
  if (P.energia < 20) return M_SLEEPY;
  if (P.comida < 25) return M_HUNGRY;
  if (P.atencion < 25) return M_ATTENTION;
  if (P.animo > 93) return M_HAPPY;
  return M_NORMAL;
}
function estadoTexto() {
  if (P.dormida) return 'Durmiendo';
  if (P.enferma) return 'Enfermita';
  if (P.energia < 20) return 'Con sueño';
  if (P.comida < 25) return 'Con hambre';
  if (P.enojo > 60) return 'Enojada';
  if (P.atencion < 25) return 'Quiere mimos';
  if (P.higiene < 30) return 'Sucia';
  if (P.animo > 70) return 'Feliz';
  return 'Bien';
}

// ======================= VIDA PROPIA =======================
function decir(tx, ms) { penBuf = tx; penFin = millis() + ms; balbucear(tx); }
function diario(t) {
  const m = P.edadMin + 1;
  for (const d of P.diario) if (d.t === t && m - d.m < 120) return;
  P.diario.push({ t, m });
  if (P.diario.length > 5) P.diario.shift();
}
function diarioTexto() {
  const s = [];
  for (let k = P.diario.length - 1; k >= 0; k--) {
    const d = P.diario[k], mins = P.edadMin + 1 - d.m;
    s.push(d.t + ' (hace ' + (mins < 90 ? mins + ' min' : (mins < 2880 ? fl(mins / 60) + ' h' : fl(mins / 1440) + ' dias')) + ')');
  }
  return s.join(', ');
}
function vidaContexto() {
  let s = '';
  if (P.humor > 0.35) s += ' Hoy estas de muy buen humor.';
  else if (P.humor < -0.35) s += ' Hoy estas de mal humor y con pocas ganas.';
  if (ofendida && aun(millis(), ofendidaFin)) s += ' Estas ofendida porque te ignoraron.';
  else if (deseo === 1) s += ' Estas esperando que jueguen con vos.';
  else if (deseo === 2) s += ' Estas esperando mimos.';
  else if (deseo === 3) s += ' Estas esperando que te hablen.';
  const dd = diarioTexto();
  if (dd) s += ' Cosas que te pasaron: ' + dd + '.';
  return s;
}
function habitFactor() {
  const now = millis();
  let f = 1, basta = false;
  if (tUltCar !== 0 && now - tUltCar > 7200000) f = 1.8;
  if (tUltCar === 0 && P.lastSave && Date.now() - P.lastSave > 7200000) f = 1.8;
  tUltCar = now;
  habit += 1; if (habit > 12) habit = 12;
  if (habit > 8) { f = 0.3; basta = true; } else if (habit > 4) f = 0.6;
  if (ofendida && aun(now, ofendidaFin)) { f *= 0.4; ofendidaFin -= 60000; }
  return { f, basta };
}
function vMirar(x, y, ms) { gzTX = x; gzTY = y; gzFin = millis() + ms; }
function vidaMirada(now) {
  let tx = 0, ty = 0, act = false;
  if (aun(now, gzFin)) { tx = gzTX; ty = gzTY; act = true; }
  else if (pensando) { tx = -7; ty = -6 + 2 * Math.sin(now / 500); act = true; }
  else if (ofendida && aun(now, ofendidaFin)) { tx = 9 * ofSide; ty = 2; act = true; }
  gzX += (tx - gzX) * 0.2; gzY += (ty - gzY) * 0.2;
  gzAmt += ((act ? 1 : 0) - gzAmt) * 0.2;
  if (listo(now, sacProx)) {
    sacProx = now + random(250, 1100);
    sacTX = random(-2, 3); sacTY = random(-1, 2);
    if (random(6) === 0) sacTX *= 2;
  }
  sacX += (sacTX - sacX) * 0.6; sacY += (sacTY - sacY) * 0.6;
}
function balbucear(tx) {
  balbTxt = limpiaTexto(tx).slice(0, 25);
  balbPos = 0; balbNext = millis(); balbSuena = false;
  hablando = balbTxt.length > 0;
}
function balbTick(now) {
  if (!hablando || now < balbNext) return;
  if (balbSuena) { balbSuena = false; balbNext = now + 14; return; }
  if (balbPos >= balbTxt.length) { hablando = false; return; }
  const c = balbTxt[balbPos++].toLowerCase();
  if (c === ' ') { balbNext = now + 60; return; }
  if (c === ',' || c === ';') { balbNext = now + 110; return; }
  if (c === '.' || c === '!' || c === '?') { balbNext = now + 150; return; }
  balbSuena = true;
  balbNext = now + ('aeiou'.includes(c) ? 85 : 40);
}
function secIniciar(a, t) {
  secAct = a.slice(0, 6); secMs = t.slice(0, 6);
  secN = secAct.length; secI = 0; secProx = millis(); secT0 = millis(); secVence = millis() + 20000;
}
function secTick(now, m) {
  if (!secN) return;
  if (P.dormida || baile || now >= secVence) { secN = 0; return; }
  if (m !== M_NORMAL) return;
  if (idleAct && aun(now, idleFin)) return;
  if (now < secProx) return;
  if (secI >= secN) { secN = 0; return; }
  const a = secAct[secI], ms = secMs[secI];
  secI++;
  idleAct = a; idleIni = now; idleFin = now + ms;
  secProx = idleFin + 150; idleProx = idleFin + 2500;
  idleGX = (random(2) ? 1 : -1) * random(4, 8); idleGY = 0;
  if (a === 5) { tono(600, 50); tono(450, 70); tono(300, 110); }
}
function vidaDespertar() {
  if (P.energia < 80) { P.humor -= 0.3; if (P.energia < 60) diario('te despertaron antes de tiempo'); }
  else P.humor += 0.2;
  P.humor = Math.max(-1, Math.min(1, P.humor));
  suenoFin = 0;
  secIniciar([5, 9, 10, 7], [2200, 1600, 1700, 700]);
  secProx = millis() + 1500;
}
function vidaRegistrar() {
  const now = millis();
  if (now - secT0 > 800) secN = 0;
  vidaToque = true;
  if (P.dormida) return;
  if (histT !== 0 && now - histT < 600000) return;
  histT = now;
  const h = horaActual();
  if (P.histHora[h] < 60) P.histHora[h]++;
  else for (let i = 0; i < 24; i++) if (i !== h && P.histHora[i] > 0) P.histHora[i]--;
}
function vidaStats(dt, silencio) {
  if (!silencio) P.humor += (random(-100, 101) / 100) * 0.007 * Math.sqrt(dt);
  P.humor *= Math.pow(0.99996, dt);
  P.humor = Math.max(-1, Math.min(1, P.humor));
  if (!P.dormida) {
    P.animo = c100(P.animo + P.humor * 0.025 * dt);
    if (P.humor < -0.4) P.enojo = c100(P.enojo - P.humor * 0.03 * mEnojo * dt);
  }
  if (habit > 0) { habit -= 0.03 * dt; if (habit < 0) habit = 0; }
  if (silencio) return;
  let est = humorEst;
  if (P.humor > 0.5) est = 1; else if (P.humor < -0.5) est = -1; else if (Math.abs(P.humor) < 0.25) est = 0;
  if (est !== humorEst) {
    humorEst = est;
    if (est !== 0 && (humorAvisoT === 0 || millis() - humorAvisoT > 10800000)) { humorAviso = est; humorAvisoT = millis(); }
  }
}
function idleTick(now, m) {
  if (P.vida === 0 || m !== M_NORMAL || P.dormida || baile) { idleAct = 0; return; }
  if (escId && antes(now, escFin)) return;
  if (idleAct && !antes(now, idleFin)) idleAct = 0;
  if (idleAct) return;
  if (idleProx === 0) idleProx = now + 5000;
  if (now < idleProx) return;
  idleProx = now + (P.vida === 2 ? random(1800, 4500) : random(3500, 8000));
  const ocio = now - tInter;
  if (ocio < (P.vida === 2 ? 3000 : 6000)) return;
  if (ocio >= 15000 && random(100) < 16) { escena(1 + random(13), random(2600, 4200)); return; }
  const r = random(100);
  let act;
  if (ocio < 20000) act = r < 80 ? 1 : 7;
  else if (r < 35) act = 1;
  else if (r < 47) act = 2;
  else if (r < 59) act = 3;
  else if (r < 70) act = 4;
  else if (r < 80) act = 7;
  else if (r < 90 || ocio < 45000) act = 6;
  else act = 5;
  idleGX = (random(2) ? 1 : -1) * random(5, 9);
  idleGY = random(3) === 0 ? (random(2) ? -5 : 5) : 0;
  let dur = 700;
  if (act === 1) dur = random(1200, 2400);
  else if (act === 2) dur = 1500;
  else if (act === 3) dur = 2000;
  else if (act === 4) dur = 1600;
  else if (act === 5) { dur = 2000; tono(600, 50); tono(450, 70); tono(300, 110); }
  else if (act === 6) { dur = 2600; tono(500, 60); tono(380, 90); }
  idleAct = act; idleIni = millis(); idleFin = idleIni + dur;
}
let proxGuino = 0, proxPecu = 0, proxSon = 0, proxSon2 = 0;
function guinosAzar(now, m) {
  if (P.guinoFreq === 0) return;
  if (proxGuino === 0) proxGuino = now + 20000;
  if (now < proxGuino) return;
  proxGuino = now + (P.guinoFreq === 2 ? random(12000, 25000) : random(40000, 80000));
  if (m === M_NORMAL) winkFin = now + 350;
}
function peculiaridad(now, m) {
  if (proxPecu === 0) proxPecu = now + 40000;
  if (now < proxPecu) return;
  proxPecu = now + random(45000, 90000);
  if (P.dormida || baile || P.enferma || m === M_NOISE) return;
  switch (P.tipo) {
    case T_DORMILONA: sndSueno(); anim(M_SLEEPY, 1800); break;
    case T_GLOTONA: tono(150, 200); tono(110, 300); anim(M_HUNGRY, 1500); break;
    case T_MIMOSA: sndAtencion(); anim(M_ATTENTION, 1800); break;
    default: tono(180, 120); tono(150, 150); anim(M_ANGRY, 900);
  }
}
function decirFrase(tx, ms) { decir(tx, ms || 3500); if (P.hablaSola) hablarVoz(tx); }
function hablarSola(now, m) {
  const k = eligeIdx(40, 6 + 1 + P_SOLO_X.length);
  if (k > 6) { decirFrase(P_SOLO_X[k - 7]); return; }
  if (k === 6) { decir('Fiu fiu fiuu...', 3000); for (let s = 0; s < 3; s++) { tono(1700 + s * 300, 120); tono(2300 - s * 200, 120); } return; }
  decirFrase(SOLO[k]);
}
function sonidosPeriodicos(now, m) {
  if (proxSon2 === 0) proxSon2 = now + 40000;
  if (now >= proxSon2) {
    proxSon2 = now + random(45000, 100000);
    if (m === M_NORMAL && !P.dormida && !baile && P.volPct > 0 && !(P.silencioNoche && esNoche()) && now - tInter > 25000) {
      const r = random(10);
      if (r < 2) { cantar(); return; }
      if (r < 3) { bailar(18000); return; }
      hablarSola(now, m); return;
    }
  }
  if (proxSon === 0) proxSon = now + 15000;
  if (now < proxSon) return;
  proxSon = now + random(12000, 25000);
  switch (m) {
    case M_HUNGRY: sndHambre(); break;
    case M_ATTENTION: sndAtencion(); break;
    case M_ANGRY: sndEnojo(); break;
    case M_SICK: tono(250, 150); tono(200, 250); break;
    case M_SLEEPY: sndSueno(); break;
  }
}
function pensar(now, m) {
  if (P.fraseFreq === 0) return;
  if (iaPos < iaTxt.length) return;
  if (tPens === 0) tPens = now + 20000;
  if (now < tPens) return;
  tPens = now + (P.fraseFreq === 2 ? random(30000, 70000) : random(70000, 160000));
  if (P.dormida || baile || m === M_NOISE || m === M_LISTEN || m === M_SURPRISED) return;
  if (!P.enferma && P.higiene < 30 && random(3) === 0) { decirFrase(ELIGE(41, P_SUCIA)); return; }
  let id = 0;
  if (P.enferma) id = 6;
  else if (P.comida < 25) id = 1;
  else if (P.energia < 20) id = 2;
  else if (P.enojo > 60) id = 4;
  else if (P.animo > 85) id = 3;
  else if (now - tInter > 600000) id = 5;
  if (id === 0 && typeof climaFraseId === 'function' && random(2) === 0) id = climaFraseId();
  if (id === 0 && now - tInter > 120000 && random(2) === 0) { hablarSola(now, m); return; }
  if (!P.frases[id]) return;
  const v = eligeIdx(id, 1 + VAR_P[id].length);
  decirFrase(v === 0 ? P.frases[id] : VAR_P[id][v - 1]);
}
function alertaTick(now) {
  const nec = P.enferma || P.comida < 20 || P.animo < 20 || P.cacas > 0 || P.higiene < 25 || (P.dormida && !P.luzApagada) || (capricho && aun(now, caprichoFin));
  if (nec && !alertaOn && (alertaTick.tSon === undefined || now - alertaTick.tSon > 60000)) { alertaTick.tSon = now; sndAtencion(); }
  alertaOn = nec;
}
let proxDisc = 0;
function disciplinaTick(now, m) {
  if (capricho && !aun(now, caprichoFin)) capricho = false;
  if (proxDisc === 0) proxDisc = now + 600000;
  if (now < proxDisc) return;
  proxDisc = now + random(1200000, 3600000);
  if (P.dormida || baile || P.enferma || m !== M_NORMAL || capricho) return;
  if (P.comida < 50 || P.animo < 50 || P.cacas > 0 || P.higiene < 50) return;
  if (random(100) < P.disciplina) return;
  capricho = true; caprichoFin = now + 300000;
  sndAtencion(); anim(M_ATTENTION, 3000); decir('Ey! Ey! Ey!', 3000);
}
function diaHoy() { const d = new Date(); return fl((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
let tDia = 0, lastHora = -1;
function diaTick(now) {
  if (now - tDia < 20000) return;
  tDia = now;
  if (P.dormida || baile) return;
  const dh = diaHoy();
  if (dh !== P.diaMeta) { P.diaMeta = dh; P.mDia = [0, 0, 0]; P.metaOk = false; guardar(); }
  if (dh !== P.ultDia) {
    const gap = P.ultDia > 0 ? dh - P.ultDia : 0;
    if (gap === 1) P.racha++; else P.racha = 1;
    P.ultDia = dh;
    guardar();
    if (gap >= 3) {
      diario('estuvieron dias sin venir');
      P.afecto += 2; limAfe(); P.animo = c100(P.animo + 20);
      escena(1, 5000);
      penBuf = ELIGE(11, P_EXTRANE); penFin = millis() + 5000;
      sndFeliz();
      return;
    }
    if (P.racha >= 2 && P.racha % 3 === 0) {
      P.afecto += 1; limAfe();
      penBuf = 'Racha: ' + P.racha + ' dias!'; penFin = millis() + 4000;
      escena(2, 4000);
      return;
    }
  }
  const ciclo = fl(P.edadMin / 43200);
  if (ciclo > P.cumples) {
    P.cumples = ciclo;
    diario('fue tu cumpleanos');
    P.afecto += 5; limAfe(); P.animo = 100; P.comida = c100(P.comida + 20);
    for (let i = 0; i < 6; i++) spawnNota();
    escena(14, 8000); penFin = millis() + 8000;
    sndFeliz(); sndFeliz();
    guardar();
  }
}
function horaTick(now) {
  const h = horaActual();
  if (lastHora < 0) { lastHora = h; return; }
  if (h === lastHora) return;
  lastHora = h;
  if (P.dormida || baile) return;
  if (h >= 6 && h <= 10) escena(13, 4000);
  else { penBuf = 'Son las ' + h + ' hs'; penFin = now + 4000; }
}
let ultRecMin = -1;
function recordatorios(now) {
  const mm = minDia();
  if (mm === ultRecMin) return;
  ultRecMin = mm;
  for (const r of P.recs) {
    if (!r.on || !r.h) continue;
    const p = r.h.split(':');
    if (+p[0] * 60 + +p[1] !== mm) continue;
    interaccion(); tUso = millis();
    if (P.dormida) P.dormida = false;
    for (let i = 0; i < 3; i++) { sndAtencion(); pausa(100); }
    msg('Recordatorio', r.t.slice(0, 20), 2500);
    luego(() => { anim(M_ATTENTION, 6000); penBuf = r.t; penFin = millis() + 8000; hablarVoz(r.t); });
    break;
  }
}
// ---------- juega sola cuando esta muy aburrida ----------
function caraChica(x, y, mx, my) {
  fillRoundRect(x - 13, y - 6, 12, 12, 3, C_W); fillRoundRect(x + 1, y - 6, 12, 12, 3, C_W);
  fillCircle(x - 7 + mx, y + my, 2, C_B); fillCircle(x + 7 + mx, y + my, 2, C_B);
}
let solaUlt = -1;
function* jugarSolaG() {
  let juego = random(5);
  if (juego === solaUlt) juego = (juego + 1) % 5;
  solaUlt = juego;
  let x = 20, y = 12, vx = 4, vy = 3, ox = 127, ex = random(15, 113), ey = 0, cx = 64;
  const bx = [], by = [];
  for (let i = 0; i < 4; i++) { bx.push(random(10, 118)); by.push(random(64, 120)); }
  const t0 = millis();
  tapFlag = false;
  if (esAni()) {
    let bx = 60, by = 60, bvx = 5, bvy = 0;
    while (millis() - t0 < 7000) {
      if (bA() || bB() || tapFlag) break;
      bvy += 0.9; bx += bvx; by += bvy;
      if (by > 250) { by = 250; bvy = -(14 + random(0, 6)); tono(900, 25); }
      if (bx < 30 || bx > 370) { bvx = -bvx; bx = ci(bx, 30, 370); }
      gzTX = ci((bx - 200) / 14, -11, 11); gzTY = ci((by - 140) / 14, -8, 8); gzFin = millis() + 200;
      aniFrame('pelota', { x: bx, y: by }, M_NORMAL);
      yield;
    }
    escAnim = null;
  } else
  while (millis() - t0 < 7000) {
    if (bA() || bB() || tapFlag) break;
    clearDisplay();
    let punto = false;
    if (juego === 0 || juego === 3) {
      x += vx; y += vy;
      const borde = juego === 3 ? 10 : 4;
      if (x <= borde || x >= 127 - borde) { vx = -vx; punto = true; }
      if (y <= 4 || y >= 59) { vy = -vy; punto = true; }
      if (juego === 0) {
        const mx = ((x - 64) / 10) | 0, my = ((y - 32) / 8) | 0;
        fillRoundRect(26, 18, 30, 30, 8, C_W); fillRoundRect(72, 18, 30, 30, 8, C_W);
        fillCircle(41 + mx, 33 + my, 6, C_B); fillCircle(87 + mx, 33 + my, 6, C_B);
      } else {
        fillRect(2, y - 9, 3, 18, C_W); fillRect(123, y - 9, 3, 18, C_W);
        caraChica(64, 14, ((x - 64) / 20) | 0, ((y - 14) / 16) | 0);
      }
      fillCircle(x, y, 5, C_B); fillCircle(x, y, 4, C_W);
    } else if (juego === 1) {
      ox -= 4;
      if (ox < -8) { ox = 127; punto = true; }
      const dist = Math.abs(ox - 28);
      const salto = dist < 28 ? 26 - ((dist * dist / 31) | 0) : 0;
      drawLine(0, 58, 127, 58, C_W); fillRect(ox, 46, 7, 12, C_W);
      caraChica(28, 51 - salto, 2, 0);
    } else if (juego === 2) {
      ey += 3;
      if (cx < ex - 3) cx += 4; else if (cx > ex + 3) cx -= 4;
      if (ey >= 46) { punto = true; ey = 0; ex = random(15, 113); }
      drawLine(ex - 4, ey, ex + 4, ey, C_W); drawLine(ex, ey - 4, ex, ey + 4, C_W);
      drawPixel(ex - 2, ey - 2, C_W); drawPixel(ex + 2, ey + 2, C_W); drawPixel(ex - 2, ey + 2, C_W); drawPixel(ex + 2, ey - 2, C_W);
      caraChica(cx, 55, 0, -2);
    } else {
      for (let i = 0; i < 4; i++) {
        by[i] -= 2;
        if (by[i] < 16) { drawCircle(bx[i], by[i], 9, C_W); punto = true; bx[i] = random(10, 118); by[i] = random(64, 100); }
        else drawCircle(bx[i], by[i], 5, C_W);
      }
      caraChica(64, 9, 0, 2);
    }
    if (punto) tono(900, 25);
    yield;
  }
  tapFlag = false;
  P.animo = c100(P.animo + 20); P.atencion = c100(P.atencion + 30); P.energia = c100(P.energia - 3);
  decir('Que divertido!', 2500); anim(M_HAPPY, 2500);
}
function vidaTick(now, m) {
  if (vidaToque) {
    vidaToque = false;
    if (esperaVisita && !P.dormida) {
      esperaVisita = false;
      P.animo = c100(P.animo + 6); P.afecto += 0.5; limAfe();
      spawnNota(); decir(ELIGE(12, P_JUSTO), 3000);
      diario('llegaste a la hora de siempre');
    }
  }
  if (P.dormida) {
    deseo = 0;
    if (suenoProx === 0) suenoProx = now + random(20000, 50000);
    else if (now >= suenoProx) { suenoProx = now + random(30000, 80000); suenoFin = now + 4500; suenoTipo = random(3); balbucear('mmm'); }
    return;
  }
  suenoProx = 0;
  if (ofendida && !aun(now, ofendidaFin)) { ofendida = false; decir(ELIGE(13, P_PERDON), 3000); anim(M_HAPPY, 900); }
  if (humorAviso !== 0 && m === M_NORMAL && now - tInter > 8000) {
    if (humorAviso > 0) { decir(ELIGE(14, P_PILAS), 3500); sndFeliz(); anim(M_HAPPY, 1200); }
    else { decir(ELIGE(15, P_GANAS), 3500); sndSueno(); anim(M_SLEEPY, 1500); }
    humorAviso = 0;
  }
  secTick(now, m);
  const ocio = now - tInter;
  const h = horaActual();
  if (m === M_NORMAL && ocio > 15000 && !secN && !deseo && listo(now, preProx)) {
    let casi = P.energia < 30;
    if (!casi && P.horarioOn && !esNoche()) casi = ((P.dormirDesde * 60 - minDia() + 1440) % 1440) <= 30;
    if (casi) { preProx = now + random(150000, 300000); secIniciar([5, 8, 5], [2000, 2400, 2000]); }
  }
  if (h !== visHoraRef) { visHoraRef = h; visN = 0; esperaVisita = false; }
  let mx = 0;
  for (let i = 0; i < 24; i++) if (P.histHora[i] > mx) mx = P.histHora[i];
  const visita = mx >= 4 && P.histHora[h] >= 3 && P.histHora[h] * 2 >= mx;
  if (m === M_NORMAL && visita && ocio > 1200000 && visN < 3 && listo(now, visProx)) {
    visProx = now + random(60000, 150000);
    visN++; esperaVisita = true;
    vMirar(0, -3, 2500);
    decir(visN === 1 ? 'Ya es la hora...' : 'Ya vienen?', 3500);
    anim(M_ATTENTION, 1500); sndEy();
  }
  if ((m === M_NORMAL || m === M_ATTENTION) && !baile && ocio > 180000 && listo(now, solaProx)
    && (P.atencion < 55 || P.animo < 55) && P.energia > 25 && P.comida > 25 && !(P.silencioNoche && esNoche())) {
    solaProx = now + 480000;
    if (deseo === 1) { deseo = 0; deseoProx = 0; }
    pushOvl(jugarSolaG(), { tapB: true });
    return;
  }
  const D_MSG = [['Jugamos?', 'Quiero jugar!'], ['Mimitos?', 'Quiero mimos'], ['Hablame!', 'Charlemos?']];
  const D_REC = ['Dale, jugamos?', 'Un mimito...', 'Decime algo...'];
  const D_OK = ['jugaron con vos como pediste', 'te dieron mimos como pediste', 'te hablaron como pediste'];
  const D_NO = ['te ignoraron cuando pediste jugar', 'te ignoraron cuando pediste mimos', 'no te hablaron cuando lo pediste'];
  const vEsp = (1 - 0.3 * P.humor);
  if (deseo) {
    const dk = deseo - 1;
    let cumplido;
    if (deseo === 1) cumplido = P.cnt[2] > deseoSnap;
    else if (deseo === 2) cumplido = P.cnt[1] > deseoSnap;
    else cumplido = aun(now, tEscucha) || baile;
    if (cumplido) {
      deseo = 0;
      deseoProx = now + random(1200000, 2400000) * vEsp;
      P.animo = c100(P.animo + 12); P.atencion = c100(P.atencion + 8); P.enojo = c100(P.enojo - 4);
      P.afecto += 1.5; limAfe();
      for (let i = 0; i < 3; i++) spawnNota();
      decir(ELIGE(16, P_GRACIAS), 3000); sndFeliz(); anim(M_HAPPY, 2500);
      diario(D_OK[dk]);
    } else if (now >= deseoLim) {
      deseo = 0;
      deseoProx = now + random(1200000, 2400000) * vEsp;
      P.animo = c100(P.animo - 8); P.enojo = c100(P.enojo + 8 * mEnojo);
      P.afecto -= 0.5; limAfe();
      ofendida = true; ofendidaFin = now + 300000; ofSide = random(2) ? 1 : -1;
      decir(ELIGE(17, P_NICASO), 3500); cabezaNo(); sndNo(); anim(M_ANGRY, 1500);
      diario(D_NO[dk]);
    } else if (m === M_NORMAL && now >= deseoRec) {
      deseoRec = deseoLim;
      decir(D_REC[dk], 3000); anim(M_ATTENTION, 1500); vMirar(0, 0, 3000);
    }
  } else if (m === M_NORMAL && !baile && ocio > 30000 && !ofendida) {
    if (deseoProx === 0) deseoProx = now + random(1200000, 2400000) * vEsp;
    else if (now >= deseoProx) {
      let w1 = 2, w2 = 4; const w3 = 3;
      if (P.tipo === T_MIMOSA) w2 += 3; else if (P.tipo === T_GRUNONA || P.tipo === T_DORMILONA) w1 -= 1;
      const r = random(w1 + w2 + w3);
      deseo = r < w1 ? 1 : (r < w1 + w2 ? 2 : 3);
      deseoSnap = deseo === 1 ? P.cnt[2] : P.cnt[1];
      deseoLim = now + 240000; deseoRec = now + 120000;
      decir(D_MSG[deseo - 1][random(2)], 3500);
      anim(M_ATTENTION, 1800); vMirar(0, 0, 4000);
    }
  }
}
// ---------- semaforo (las tres lucecitas) ----------
function semaforoEstado(m, now) {
  const LA = P.lucesAnimo;
  switch (m) {
    case M_DANCE: if (antes(now, tLuzBeat)) { const p = luzPaso % 3; luz(p === 0, p === 1, p === 2); } else luz(0, 0, 0); break;
    case M_LISTEN: luz(0, 1, 1); break;
    case M_NOISE: luz(1, 0, 0); break;
    case M_ANGRY: luzColor(LA[3], (fl(now / 300) % 2) === 1); break;
    case M_HUNGRY: luzColor(LA[2], true); break;
    case M_ATTENTION: luz(0, (fl(now / 400) % 2) === 1, 0); break;
    case M_SLEEPING: case M_SLEEPY: luz(0, 0, 0); break;
    case M_SURPRISED: luz(1, 1, 1); break;
    case M_SICK: luz(0, (fl(now / 700) % 2) === 1, 0); break;
    case M_HAPPY: case M_EATING: luzColor(LA[1], true); break;
    default: luzColor(LA[0], true);
  }
}
// ---------- "servo": la pantallita se inclina como la cabeza del robot ----------
let servoPrev = 0;
function servoTick(now, m) {
  const a = 1;
  let tg = 0;
  const libre = !P.dormida;
  const animFeliz = antes(now, animFin) && animMood === M_HAPPY;
  if (libre && !ovlActivo() && m === M_NORMAL && !antes(now, servoFin)) {
    if (servoProx === 0) servoProx = now + 10000;
    if (now >= servoProx) { servoProx = now + random(8000, 30000); servoIni = now; servoAmpR = random(40, 100) / 100; servoFin = now + random(2500, 6000); }
  }
  if (libre) {
    if (m === M_DANCE || baile) tg = Math.sin(now / 380) * a;
    else {
      if (animFeliz) tg = Math.sin(now / 300) * a * 0.7;
      if (antes(now, servoFin)) tg += Math.sin((now - servoIni) / 300) * a * servoAmpR;
      if (m === M_NORMAL) {
        tg += miraS * a * 0.9 + gzX * a * 0.06 + Math.sin(now / 2300) * a * 0.12 * (1 - gzAmt);
        if (idleAct && antes(now, idleFin) && idleFin > idleIni) {
          let fr = (now - idleIni) / (idleFin - idleIni); fr = fr < 0 ? 0 : (fr > 1 ? 1 : fr);
          const en = fr < 0.2 ? fr / 0.2 : (fr > 0.8 ? (1 - fr) / 0.2 : 1), sg = idleGX >= 0 ? 1 : -1;
          if (idleAct === 1) tg += sg * en * 0.8; else if (idleAct === 3) tg += Math.cos(fr * 12.5) * 0.8 * en;
          else if (idleAct === 4) tg -= 0.5 * en; else if (idleAct === 6) tg += sg * 0.5 * en; else if (idleAct === 10) tg -= 0.45 * en;
        }
      }
    }
    if (aun(now, headNoFin)) tg = Math.sin((now - (headNoFin - 1000)) / 110) * 0.7;
  }
  tg = Math.max(-1, Math.min(1, tg));
  const dt = Math.min(100, servoPrev ? now - servoPrev : 30);
  servoPrev = now;
  servoPos += (tg - servoPos) * (dt / (dt + 160));
}

// ======================= JUEGOS =======================
function* jugarSemaforo() {
  yield* esperarSoltar();
  let total = 0;
  for (let r = 0; r < 3; r++) {
    yield* msgG('Reflejos', 'Ronda ' + (r + 1) + ' de 3', 900);
    luz(1, 0, 0);
    const espera = random(1500, 4000), t0 = millis();
    let pronto = false;
    while (millis() - t0 < espera) {
      if (bB()) { pronto = true; break; }
      clearDisplay(); textoCentro('Espera el verde', 22, 1); textoCentro('(B cuando prenda)', 36, 1);
      yield;
    }
    if (pronto) { luz(0, 0, 0); tono(200, 300); yield* msgG('Muy pronto!', '0 puntos', 900); yield* esperarSoltar(); continue; }
    luz(0, 0, 1);
    const tv = millis();
    tono(1800, 120);
    while (!bB() && millis() - tv < 1500) { clearDisplay(); textoCentro('YA!', 22, 3); yield; }
    const rt = millis() - tv;
    let pts = 0;
    const fj = P.dificJuegos === 0 ? 1.3 : (P.dificJuegos === 2 ? 0.75 : 1);
    if (rt < 1500) pts = rt < 350 * fj ? 3 : (rt < 600 * fj ? 2 : 1);
    total += pts;
    luz(0, 0, 0);
    yield* msgG('Tiempo', rt + ' ms  +' + pts, 1200);
    yield* esperarSoltar();
  }
  luz(0, 0, 0);
  yield* msgG('Fin', total + ' de 9 puntos', 1500);
  puntosPor(total >= 7 ? 3 : (total >= 5 ? 2 : (total >= 3 ? 1 : 0)));
}
function* mostrarSimon(x) {
  luz(x === 0, 0, x === 1);
  const ms = P.dificJuegos === 0 ? 450 : (P.dificJuegos === 2 ? 230 : 350);
  tono(x ? 1500 : 900, ms);
  yield* esperaG(ms, () => { clearDisplay(); textoCentro(x ? 'B' : 'A', 14, 5); });
  luz(0, 0, 0);
  yield* esperaG(150, () => clearDisplay());
}
function* jugarSimon() {
  yield* esperarSoltar();
  const sec = [];
  let nivel = 0;
  yield* msgG('Simon dice', 'Repeti con A y B', 1500);
  while (sec.length < 12) {
    sec.push(random(2));
    yield* msgG('Mira...', '', 500);
    for (const s of sec) yield* mostrarSimon(s);
    yield* msgG('Tu turno', '', 300);
    let ok = true;
    for (let i = 0; i < sec.length && ok; i++) {
      const t0 = millis();
      while (!bA() && !bB()) { if (millis() - t0 > 5000) { ok = false; break; } clearDisplay(); textoCentro('?', 18, 3); textoCentro((i + 1) + ' de ' + sec.length, 50, 1); yield; }
      if (!ok) break;
      const ch = bA() ? 0 : 1;
      yield* mostrarSimon(ch);
      yield* esperarSoltar();
      if (ch !== sec[i]) ok = false;
    }
    if (!ok) { tono(200, 400); break; }
    nivel = sec.length;
    yield* esperaG(400);
  }
  yield* msgG(nivel >= 12 ? 'Perfecto!' : 'Fin', 'Nivel ' + nivel, 1500);
  puntosPor(nivel >= 8 ? 3 : (nivel >= 5 ? 2 : (nivel >= 3 ? 1 : 0)));
}
function dibujarDino(top, agachado, frame) {
  const x = 12;
  if (!agachado) {
    fillRect(x + 2, top + 4, 8, 8, C_W); fillRect(x + 6, top, 6, 6, C_W); drawPixel(x + 9, top + 1, C_B);
    fillRect(x, top + 6, 3, 3, C_W);
    if (frame) fillRect(x + 3, top + 12, 2, 2, C_W); else fillRect(x + 7, top + 12, 2, 2, C_W);
  } else {
    fillRect(x, top + 2, 12, 5, C_W); fillRect(x + 9, top, 6, 5, C_W); drawPixel(x + 12, top + 1, C_B);
    if (frame) fillRect(x + 2, top + 6, 2, 2, C_W); else fillRect(x + 8, top + 6, 2, 2, C_W);
  }
}
function* jugarDino() {
  yield* esperarSoltar();
  yield* msgG('Dinosaurio', 'B salta  A agacha', 1500);
  const gy = 56;
  const ob = [{ on: false }, { on: false }, { on: false }];
  let dyy = 0, vyy = 0, groundOff = 0, pf = 0, sp = 3, puntos = 0, frame = 0, gap = 80, muerto = false, tF = millis();
  const baseDino = P.dificJuegos === 0 ? 2.5 : (P.dificJuegos === 2 ? 3.6 : 3);
  while (!muerto) {
    if (millis() - tF < 30) { yield; continue; }
    tF = millis();
    const a = bA(), b = bB();
    const ag = a && !b;
    if (b && !a && dyy === 0) { vyy = 7.5; dyy = 0.01; tono(1500, 6); }
    if (dyy > 0) { dyy += vyy; vyy -= 0.8; if (ag) vyy -= 2; if (dyy <= 0) { dyy = 0; vyy = 0; } }
    const agachado = ag && dyy === 0;
    sp = baseDino + puntos / 500; if (sp > 6.5) sp = 6.5;
    pf += sp * 0.1; puntos = fl(pf);
    groundOff += sp; frame++;
    let ultimo = -100;
    for (const o of ob) if (o.on) { o.x -= sp; if (o.x < -20) o.on = false; else if (o.x > ultimo) ultimo = o.x; }
    if (ultimo < 128 - gap) {
      for (const o of ob) if (!o.on) { o.on = true; o.x = 130; o.t = (puntos > 150 && random(100) < 25) ? 3 : random(3); gap = random(60, 110) + ((sp * 8) | 0); break; }
    }
    const dxL = 14, dxR = 23, dh = agachado ? 8 : 14;
    const dTop = gy - dh - (dyy | 0) + 2, dBot = gy - (dyy | 0) - 1;
    for (const o of ob) {
      if (!o.on || muerto) continue;
      let ow = 6, oh = 14;
      if (o.t === 1) { ow = 8; oh = 22; } else if (o.t === 2) { ow = 16; oh = 14; } else if (o.t === 3) { ow = 14; oh = 8; }
      const oTop = o.t === 3 ? 36 : gy - oh, oL = (o.x | 0) + 1, oR = (o.x | 0) + ow - 1, oB = oTop + oh - 1;
      if (oR > dxL && oL < dxR && oB > dTop && oTop < dBot) muerto = true;
    }
    clearDisplay(); setTextSize(1); setTextColor(C_W);
    setCursor(52, 0); print('HI' + String(P.recDino).padStart(5, '0') + ' ' + String(puntos).padStart(5, '0'));
    hline(0, gy + 1, 128, C_W);
    for (let i = 0; i < 6; i++) drawPixel(((i * 23 + 12800 - fl(groundOff)) % 128 + 128) % 128, gy + 4 + (i % 2) * 2, C_W);
    dibujarDino(gy - dh - (dyy | 0), agachado, fl(frame / 4) % 2);
    for (const o of ob) {
      if (!o.on) continue;
      const x = o.x | 0;
      if (o.t === 0) { fillRect(x + 2, gy - 14, 2, 14, C_W); fillRect(x, gy - 10, 6, 2, C_W); }
      else if (o.t === 1) { fillRect(x + 3, gy - 22, 3, 22, C_W); fillRect(x, gy - 14, 8, 3, C_W); fillRect(x, gy - 18, 2, 5, C_W); fillRect(x + 6, gy - 18, 2, 5, C_W); }
      else if (o.t === 2) { fillRect(x + 2, gy - 14, 2, 14, C_W); fillRect(x, gy - 10, 6, 2, C_W); fillRect(x + 11, gy - 14, 2, 14, C_W); fillRect(x + 9, gy - 10, 6, 2, C_W); }
      else {
        fillRect(x + 3, 38, 8, 3, C_W); drawPixel(x, 38, C_W); drawPixel(x + 12, 37, C_W);
        if (fl(frame / 5) % 2) fillRect(x + 4, 36, 5, 2, C_W); else fillRect(x + 4, 41, 5, 2, C_W);
      }
    }
    yield;
  }
  tono(300, 150); tono(200, 300);
  if (puntos > P.recDino) P.recDino = puntos;
  yield* msgG('GAME OVER', 'Puntos ' + puntos, 1800);
  yield* esperarSoltar();
  puntosPor(fl(puntos / 150));
}
function* jugarLado() {
  yield* esperarSoltar();
  yield* msgG('Para que lado?', 'A izq   B der', 1500);
  let ok = 0, r;
  for (r = 0; r < 5; r++) {
    const t0 = millis();
    let p = 0;
    while (!bA() && !bB()) {
      if (millis() - t0 > 30000) { p = 3; break; }
      clearDisplay(); setTextSize(1);
      ojoLleno(32, 30, 34); ojoLleno(96, 30, 34); pupila(32, 30, 6); pupila(96, 30, 6);
      setCursor(0, 0); print((r + 1) + '/5'); setCursor(46, 56); print('A  o  B');
      yield;
    }
    if (p === 3) break;
    yield* esperaG(70);
    p = (bA() ? 1 : 0) + (bB() ? 2 : 0);
    yield* esperarSoltar();
    if (p === 3) break;
    const elegido = p === 1 ? 0 : 1, lado = random(2), dx = lado === 0 ? -9 : 9;
    yield* esperaG(700, () => {
      clearDisplay();
      ojoLleno(32 + ((dx / 3) | 0), 30, 34); ojoLleno(96 + ((dx / 3) | 0), 30, 34);
      pupila(32 + ((dx / 3) | 0) + dx, 30, 6); pupila(96 + ((dx / 3) | 0) + dx, 30, 6);
    });
    clearDisplay();
    if (lado === elegido) { ok++; arco(32, 26); arco(96, 26); textoCentro('Bien!', 52, 1); tono(vf(1500), 60); tono(vf(2000), 90); }
    else { ojoLleno(32, 30, 10); ojoLleno(96, 30, 10); textoCentro('Nooo', 52, 1); tono(vf(250), 250); }
    yield* esperaG(700);
  }
  yield* msgG('Fin', ok + ' de ' + r, 1500);
  puntosPor(ok >= 4 ? 3 : (ok >= 3 ? 2 : (ok >= 2 ? 1 : 0)));
}
const JUEGOS = { reflejos: jugarSemaforo, simon: jugarSimon, dino: jugarDino, lado: jugarLado };
function empezarJuego(nombre) {
  if (P.dormida) { msg('Zzz...', 'Esta dormida', 900); return false; }
  if (P.energia < 10) { msg('Muy cansada', 'Dejala dormir', 1100); return false; }
  cancelarTodo();
  interaccion(); tUso = millis();
  pushOvl(JUEGOS[nombre](), { juego: true });
  return true;
}

// ======================= TOQUES Y BOTONES =======================
const TQ = { on: false, t0: 0, x0: 0, y0: 0, mov: false, tAcar: 0, acar: false };
function toqueInicio(xr, yr) {      // xr, yr de 0 a 1 dentro de la pantalla
  tapFlag = true;
  if (ovlActivo()) {
    if (ovl && ovl.juego && !ovl.tapB) { if (xr < 0.5) BTN.a = true; else BTN.b = true; TQ.juego = true; }
    return;
  }
  TQ.juego = false;
  TQ.on = true; TQ.t0 = millis(); TQ.x0 = xr; TQ.y0 = yr; TQ.mov = false; TQ.acar = false;
  interaccion(); tUso = millis();
}
function toqueMover(xr, yr) {
  if (!TQ.on) return;
  if (Math.abs(xr - TQ.x0) > 0.06 || Math.abs(yr - TQ.y0) > 0.1) TQ.mov = true;
  if (TQ.mov && !P.dormida) miraT = Math.max(-1, Math.min(1, (xr - 0.5) * 2.2));
}
function toqueFin() {
  if (TQ.juego) { BTN.a = BTN.b = false; TQ.juego = false; return; }
  if (!TQ.on) return;
  TQ.on = false; miraT = 0;
  const dur = millis() - TQ.t0;
  if (TQ.mov || TQ.acar || dur >= 350) return;
  if (millis() - tUltClick < 450) cosquillas(); else molestar();
  tUltClick = millis();
}
function toqueTick(now) {           // mantener el dedo = mimos
  if (!TQ.on || TQ.mov) return;
  if (now - TQ.t0 > 350 && now - TQ.tAcar > 600) { TQ.tAcar = now; TQ.acar = true; if (P.dormida) { if (now - TQ.t0 > 2500) despertar(); } else acariciar(); }
}
const BT = { a: 0, b: 0, combo: false, bAcar: 0, usadoB: false };
function botonCambio(cual, apretado) {
  BTN[cual] = apretado;
  if (ovlActivo()) { if (ovl && ovl.tapB && apretado) tapFlag = true; return; }
  const now = millis();
  interaccion(); tUso = millis();
  if (apretado) {
    BT[cual] = now;
    if (cual === 'b') { BT.usadoB = false; BT.bAcar = 0; }
    if (BTN.a && BTN.b && !BT.combo) { BT.combo = true; BT.usadoB = true; truco(); }
  } else {
    if (!BTN.a && !BTN.b) BT.combo = false;
    if (cual === 'a' && !BT.combo && now - BT.a < 400) { winkFin = now + 350; sndClick(); }
    if (cual === 'b' && !BT.usadoB && now - BT.b < 350) {
      if (now - tUltClick < 450) cosquillas(); else molestar();
      tUltClick = now;
    }
  }
}
function botonesTick(now) {
  if (ovlActivo()) return;
  if (!TQ.on) miraT = P.dormida ? 0 : (BTN.a && !BTN.b ? -1 : (BTN.b && !BTN.a ? 1 : (TQ.on ? miraT : 0)));
  if (BTN.b && !BTN.a && now - BT.b > 350 && now - BT.bAcar > 500) { BT.bAcar = now; BT.usadoB = true; if (!P.dormida) acariciar(); }
}
function sacudida() {
  if (ovlActivo()) return;
  if (P.dormida) despertar();
  interaccion(); tUso = millis();
  P.animo = c100(P.animo - 6); P.atencion = c100(P.atencion + 6); P.enojo = c100(P.enojo + 3 * mEnojo);
  diario('te sacudieron fuerte');
  penBuf = ELIGE(20, P_MAREADA); penFin = millis() + 3000;
  sndEy(); escena(3, 2800);
}

// ======================= BUCLE PRINCIPAL =======================
function iniciarMascota() {
  const nueva = cargar();
  calcularMults();
  calcEtapa();
  const fuera = nueva ? 0 : ponerseAlDia();
  calcularMults();
  tStats = tGuardar = tInter = tUso = millis();
  nocheAnt = esNoche();
  if (nueva) { msg('Hola!', 'Soy ' + P.nombre, 1500); msg('Personalidad', tipoNombre(), 1500); }
  else {
    msg('Hola!', P.duenio ? P.duenio : P.nombre, 1000);
    if (fuera > 120 && !P.dormida) luego(() => { escena(1, 3500); penBuf = ELIGE(11, P_EXTRANE); penFin = millis() + 3500; sndFeliz(); });
  }
  guardar();
  return { nueva, fuera };
}
function paso() {
  const now = millis();
  botonesTick(now);
  toqueTick(now);
  if (now - tStats >= 1000) {
    const n = Math.min(30, fl((now - tStats) / 1000));
    tStats += n * 1000;
    for (let k = 0; k < n; k++) actualizarStats(1, false, now);
  }
  if (now - tGuardar >= 30000) { tGuardar = now; guardar(); }
  const m = calcMood(now);
  servoTick(now, m);
  balbTick(now);
  if (ovlTick()) return true;
  semaforoEstado(m, now);
  sonidosPeriodicos(now, m); peculiaridad(now, m); guinosAzar(now, m); idleTick(now, m); vidaTick(now, m);
  horaTick(now); diaTick(now); recordatorios(now); alertaTick(now); disciplinaTick(now, m); pensar(now, m);
  if (typeof iaTick === 'function') iaTick(now);
  if (typeof telefonoTick === 'function') telefonoTick(now);
  if (ovlTick()) return true;
  dibujar(millis(), calcMood(millis()));
  return false;
}
