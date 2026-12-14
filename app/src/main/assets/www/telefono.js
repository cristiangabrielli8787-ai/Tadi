// Tadi y el telefono: ordenes por voz, mensajes, musica, camara, fotos y widget (sin IA)
'use strict';
const esAndroid = () => !!(window.Android && Android.novedades);
function sinTildes(s) { try { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { return s; } }

// ---------- texto en la pantallita, de a pedacitos ----------
function mostrarEnPantalla(t) { iaTxt = limpiaTexto(t).replace(/\s+/g, ' ').trim(); iaPos = 0; penFin = 0; }
function iaTick(now) {
  if (iaPos >= iaTxt.length || antes(now, penFin)) return;
  const n = iaTxt.length;
  while (iaPos < n && iaTxt[iaPos] === ' ') iaPos++;
  if (iaPos >= n) return;
  let fin = iaPos + 18;
  if (fin >= n) fin = n;
  else { for (let k = iaPos + 17; k > iaPos; k--) if (iaTxt[k] === ' ') { fin = k; break; } }
  penBuf = iaTxt.substring(iaPos, fin); iaPos = fin; penFin = now + 2300;
  balbucear(penBuf);
}
function responder(t) { mostrarEnPantalla(t); hablarVoz(t); }

// ---------- ordenes por voz ----------
const NO_ENTIENDO = ['Mmm... no entendi', 'Que dijiste?', 'Otra vez?', 'Eh? Jaja', 'No te entendi, pero te quiero'];
function ordenVoz(q) {
  q = ' ' + sinTildes(String(q)).toLowerCase().replace(/[.,!¡?¿;:]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const has = (...w) => w.some(x => q.includes(x));
  if (has('foto', 'selfie', 'sacame', 'retrato')) return { r: 'Sonrei!', f: () => sacarFoto(has('atras', 'trasera', 'paisaje')) };
  if (has('pausa', 'para la musica', 'pará la musica', 'apaga la musica', 'silencio')) return { r: 'Listo, pausa', f: () => musica('pausa') };
  if (has('siguiente', 'otra cancion', 'saltea', 'proxima')) return { r: 'Va la que sigue!', f: () => musica('siguiente') };
  if (has('anterior', 'la de antes')) return { r: 'Volvemos a la anterior', f: () => musica('anterior') };
  if (has('pone musica', 'pon musica', 'play', 'reproduci', 'segui la musica')) return { r: 'A sonar!', f: () => musica('play') };
  if (has('que suena', 'que cancion', 'que tema')) return { r: MUS.hay ? 'Suena ' + MUS.titulo + (MUS.artista ? ' de ' + MUS.artista : '') : 'No suena nada ahora' };
  if (has('mirame', 'mira me', 'me ves', 'camara')) return { r: 'Te estoy mirando!', f: () => ponerMirar(true) };
  if (has('no me mires', 'deja de mirar', 'cerra los ojos')) return { r: 'Bueno, no miro', f: () => ponerMirar(false) };
  if (has('mensaje', 'quien me escribio', 'me escribieron')) return { r: AVISOS.length ? 'Te escribio ' + AVISOS[0].titulo + ' por ' + AVISOS[0].app : 'No te escribio nadie' };
  if (has('desperta', 'levanta')) return P.dormida ? { r: 'Uaaah! Ya desperte!', f: despertar } : { r: 'Ya estoy despierta!' };
  if (has('dormi', 'duerm', 'buenas noches')) return P.dormida ? { r: 'Zzz...' } : { r: 'Buenas noches... zzz', f: dormir };
  let c = -1;
  if (has('fruta', 'manzana', 'banana')) c = 0;
  else if (has('burger', 'hamburguesa')) c = 1;
  else if (has('helado')) c = 2;
  else if (has('sopa')) c = 3;
  else if (has('picante', ' chile ')) c = 4;
  else if (has(' mate ', 'matecito')) return { r: 'Siii, un matecito!', f: tomarMate };
  else if (has(' comer', 'comida', ' comi ', 'alimenta', ' come ', 'hambre')) c = 1;
  if (c >= 0) {
    if (P.dormida) return { r: 'Zzz... estoy dormida.' };
    if (P.comida > 90) return { r: 'Estoy llena, no quiero mas!' };
    return { r: 'Nam nam, que rico!', f: () => comer(c) };
  }
  if (has(' bana', ' bano', 'ducha')) return { r: 'Al agua!', f: banar };
  if (has(' luz ')) return { r: P.luzApagada ? 'Prendo la luz' : 'Apago la luz', f: luzCambiar };
  if (has('canta')) return { r: 'Ahi va mi cancion!', f: cantar };
  if (has('bail')) return { r: 'A bailar!', f: () => bailar() };
  if (has('acarici', 'mimo', 'abraz', 'te quiero', 'te amo')) return { r: 'Yo tambien te quiero!', f: acariciar };
  if (has('limpi', 'caca')) return { r: 'Limpiando todo!', f: limpiarTodo };
  if (has('medicina', 'remedio', ' cura')) return { r: 'Glup, la medicina!', f: darMedicina };
  if (has('regalo')) return { r: 'Un regalo? Veamos!', f: abrirRegalo };
  if (has('dinosaurio', 'dino')) return { r: 'Dale, al dino!', f: () => { if (empezarJuego('dino') && typeof uiJuegoAbierto === 'function') uiJuegoAbierto('dino'); } };
  if (has('como estas', 'que tal', 'todo bien')) return { r: { 'Feliz': 'Re bien!', 'Bien': 'Bien, tranqui', 'Con hambre': 'Con hambre...', 'Con sueño': 'Con sueñito', 'Enojada': 'Enojada, hmph', 'Quiere mimos': 'Necesito mimos', 'Sucia': 'Medio sucia jaja', 'Enfermita': 'Me siento mal', 'Durmiendo': 'Zzz' }[estadoTexto()] || 'Bien!' };
  if (has('hola', 'buen dia', 'buenas')) return { r: 'Hola' + (P.duenio ? ' ' + P.duenio : '') + '!', f: () => { sndFeliz(); anim(M_HAPPY, 1500); } };
  if (has('chiste')) return { r: ELIGE(50, ['Que le dice un pixel a otro? Nos vemos en pantalla!', 'Soy tan chiquita que mi casa es un widget', 'Mi comida favorita? Los bytes!']) };
  return null;
}
function escucharOrden(texto) {
  texto = String(texto || '').trim();
  if (!texto) { toastSiHay('No te escuché'); return; }
  interaccion(); tUso = millis(); tEscucha = millis() + 1500;
  if (P.dormida && !/despert|levant/.test(sinTildes(texto.toLowerCase()))) despertar();
  P.atencion = c100(P.atencion + 3);
  // primero: ordenes para manejar el telefono (abrir apps, WhatsApp, llamar, Spotify, alarmas, linterna...)
  let tel = '';
  try { if (window.Android && Android.ordenTelefono) tel = Android.ordenTelefono(texto); } catch (e) { }
  if (tel) { responder(tel); tono(900, 40); anim(M_HAPPY, 1500); if (typeof uiOrden === 'function') uiOrden(texto, tel); return; }
  const o = ordenVoz(texto);
  if (o) { responder(o.r); tono(900, 40); if (o.f) o.f(); }
  else { anim(M_SURPRISED, 800); responder(ELIGE(51, NO_ENTIENDO)); }
  if (typeof uiOrden === 'function') uiOrden(texto, o ? o.r : null);
}
function toastSiHay(t) { if (typeof toast === 'function') toast(t); }

// ---------- mensajes y avisos ----------
const AVISOS = [];
let tUltAviso = 0;
window.__onNotif = function (o) {
  if (!o || !P.notifOn) return;
  if (P.soloMensajes && !o.msg) return;
  AVISOS.unshift(o); if (AVISOS.length > 15) AVISOS.pop();
  if (typeof uiAvisos === 'function') uiAvisos();
  const now = millis();
  if (now - tUltAviso < 4000) return;                       // si llegan muchos juntos, reacciona una vez
  tUltAviso = now;
  if (P.dormida && esNoche()) return;                        // de noche no se despierta por mensajes
  const quien = o.titulo || o.app;
  const txt = o.msg ? 'Te escribio ' + quien + (o.app && o.app !== quien ? ' por ' + o.app : '') : 'Aviso de ' + o.app + ': ' + quien;
  if (P.dormida) { P.dormida = false; P.luzApagada = false; }
  if (!ovlActivo()) { anim(M_SURPRISED, 900); vMirar(0, -4, 2000); }
  sndAtencion();
  mostrarEnPantalla(txt);
  if (P.leerNotif) hablarVoz(txt + (P.leerTexto && o.texto ? '. Dice: ' + o.texto : ''));
};

// ---------- musica (Spotify, YouTube Music, etc.) ----------
let MUS = { hay: false, sonando: false };
let tBeatMus = 0, musAntTitulo = '';
window.__onMusica = function (o) {
  MUS = o || { hay: false };
  if (MUS.sonando && MUS.titulo && MUS.titulo !== musAntTitulo && P.bailarMusica) {
    musAntTitulo = MUS.titulo;
    if (!P.dormida || !esNoche()) mostrarEnPantalla('♪ ' + MUS.titulo + (MUS.artista ? ' - ' + MUS.artista : ''));
  }
  if (typeof uiMusica === 'function') uiMusica();
};
function bailandoMusica() { return MUS.sonando && P.bailarMusica && !P.dormida; }
function musicaTick(now) {                                    // baila al ritmo (unos 120 golpes por minuto)
  if (!bailandoMusica()) return;
  if (now >= tBeatMus) { tBeatMus = now + 430 + random(0, 140); alBeat(); }
  if (fl(now / 1000) % 10 === 0) { P.animo = c100(P.animo + 0.02); }
}
function musica(cmd) {
  if (!esAndroid()) return;
  if (!Android.notifHabilitado()) { toastSiHay('Primero activá el permiso de notificaciones en la pestaña Teléfono'); return; }
  Android.musica(cmd);
}

// ---------- camara: te mira ----------
let CARA = { hay: false }, tCara = 0, tSinCara = 0, tSonrisa = 0, tVisto = 0, tAtencionCara = 0;
window.__onCara = function (o) {
  const now = millis();
  CARA = o || { hay: false };
  if (!CARA.hay) { if (!tSinCara) tSinCara = now; return; }
  const ausente = tSinCara && now - tSinCara > 30000;
  tSinCara = 0; tCara = now;
  if (P.dormida) return;
  gzTX = ci((CARA.x - 0.5) * 22, -11, 11); gzTY = ci((CARA.y - 0.45) * 16, -8, 8); gzFin = now + 700;
  if (ausente || !tVisto) {
    tVisto = now;
    if (!ovlActivo()) { decir(P.duenio ? 'Hola ' + P.duenio + '!' : 'Te veo!', 2500); sndFeliz(); anim(M_HAPPY, 1500); interaccion(); }
  }
  if (CARA.sonrisa > 0.75 && now - tSonrisa > 25000 && !ovlActivo()) {
    tSonrisa = now;
    escena(1, 2500); P.animo = c100(P.animo + 3); P.afecto += 0.3; limAfe();
    decir(ELIGE(52, ['Que linda sonrisa!', 'Me hiciste feliz!', 'Jeje, sonreiste']), 2500);
  }
  if (now - tAtencionCara > 10000) { tAtencionCara = now; P.atencion = c100(P.atencion + 1.5); tInter = now; }
};
window.__onCamaraError = function (e) { toastSiHay('La cámara no anduvo: ' + e); };
let permisoCb = null;
window.__onPermiso = function (tipo, ok) {
  if (tipo === 'camara') {
    const f = permisoCb; permisoCb = null;
    if (!ok) { toastSiHay('Sin permiso de cámara, Tadi no puede verte'); P.camOn = false; guardar(); if (typeof uiTelefono === 'function') uiTelefono(); return; }
    if (f) f();
  }
  if (tipo === 'contactos') toastSiHay(ok ? 'Listo, ya puedo buscar en tus contactos. Repetime la orden' : 'Sin permiso a los contactos: te abro WhatsApp para que elijas el chat');
};
function conCamara(f) {
  if (!esAndroid()) { toastSiHay('La cámara funciona en la app instalada'); return; }
  if (Android.camaraPermiso()) { f(); return; }
  permisoCb = f; Android.pedirCamara();
}
function ponerMirar(si) {
  P.camOn = si; guardar();
  if (!esAndroid()) return;
  if (si) conCamara(() => Android.mirar(true));
  else { Android.mirar(false); CARA = { hay: false }; }
  if (typeof uiTelefono === 'function') uiTelefono();
}

// ---------- fotos ----------
let fotoLista = false, ultFoto = '', P_fotoTrasera = false;
window.__onCamaraLista = function () { fotoLista = true; };
window.__onFoto = function (ok, dato) {
  if (ok) {
    ultFoto = dato; P.fotos = (P.fotos || 0) + 1; guardar();
    sndFeliz(); anim(M_HAPPY, 2000); escena(2, 2500);
    decir(ELIGE(53, ['Que linda foto!', 'Salio hermosa!', 'Guardada!']), 3000);
    if (typeof uiFoto === 'function') uiFoto(dato);
  } else { decir('Uy, no salio...', 2500); anim(M_SURPRISED, 1200); toastSiHay('No se pudo sacar la foto: ' + dato); }
};
function* fotoG(trasera) {
  fotoLista = false;
  Android.prepararFoto(!!trasera);
  yield* msgG(trasera ? 'Foto!' : 'Selfie!', trasera ? 'apunta con la camara' : 'mira el celu', 1000);
  const ani = esAni();
  for (const n of ['3', '2', '1']) {
    tono(1200, 80);
    yield* esperaG(750, () => { if (ani) aniFrame('cuenta', { n }, M_HAPPY); else { clearDisplay(); textoCentro(n, 10, 5); } });
  }
  const t0 = millis();
  while (!fotoLista && millis() - t0 < 3000) { if (ani) aniFrame('cuenta', { n: '...' }, M_HAPPY); else { clearDisplay(); textoCentro('...', 24, 2); } yield; }
  tono(2200, 60); tono(1600, 120);
  Android.sacarFoto();
  yield* esperaG(250, () => { if (ani) aniFrame('flash', {}, M_HAPPY); else fillRect(0, 0, 128, 64, C_W); });   // flash
  yield* esperaG(400, () => { if (ani) aniFrame('', {}, M_HAPPY); else { clearDisplay(); arco(40, 30); arco(88, 30); } });
  escAnim = null;
}
function sacarFoto(trasera) {
  conCamara(() => { cancelarTodo(); interaccion(); pushOvl(fotoG(trasera), { tapB: true }); });
}

// ---------- widget: le pasa a Android las caritas y el estado ----------
function empacar() {
  const b = new Uint8Array(1024);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (BUF[y * 128 + x]) b[x + (y >> 3) * 128] |= 1 << (y & 7);
  let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
function exportarCarasAnimal() {
  const cvs = document.createElement('canvas'); cvs.width = 600; cvs.height = 450;
  const cc = cvs.getContext('2d');
  const g = { idleAct, escId, gzX, gzY, sacX, sacY, miraS, pulso, penFin, hablando, alertaOn, winkFin, cv: comidaVis };
  idleAct = 0; escId = 0; gzX = gzY = sacX = sacY = 0; penFin = 0; hablando = false; alertaOn = false; winkFin = 0; comidaVis = null; const ea = escAnim; escAnim = null;
  const dorm = P.dormida, luzA = P.luzApagada; P.luzApagada = false;
  const C = {};
  const foto = (nom, m, op, now) => {
    P.dormida = m === M_SLEEPING;
    cc.setTransform(1, 0, 0, 1, 0, 0); cc.clearRect(0, 0, 600, 450); cc.setTransform(600 / CW, 0, 0, 450 / CH, 0, 0);
    dibujarAnimal(cc, now || 1e6, m, Object.assign({ sinExtras: true, parpadeo: false, quieto: true, mira: 0 }, op || {}));
    C[nom] = 'png:' + cvs.toDataURL('image/jpeg', 0.9).split(',')[1];
  };
  foto('normal', M_NORMAL); foto('izq', M_NORMAL, { mira: -1 }); foto('der', M_NORMAL, { mira: 1 }); foto('parpadeo', M_NORMAL, { parpadeo: true });
  foto('feliz', M_HAPPY); foto('hambre', M_HUNGRY); foto('sueno', M_SLEEPY); foto('durmiendo', M_SLEEPING);
  foto('enojada', M_ANGRY); foto('enferma', M_SICK); foto('atencion', M_ATTENTION); foto('sorpresa', M_SURPRISED);
  pulso = 1; foto('baile1', M_DANCE, {}, 1e6); pulso = 0; foto('baile2', M_DANCE, {}, 1e6 + 800);
  P.dormida = dorm; P.luzApagada = luzA;
  idleAct = g.idleAct; escId = g.escId; gzX = g.gzX; gzY = g.gzY; sacX = g.sacX; sacY = g.sacY; miraS = g.miraS; pulso = g.pulso; penFin = g.penFin; hablando = g.hablando; alertaOn = g.alertaOn; winkFin = g.winkFin; comidaVis = g.cv; escAnim = ea;
  return C;
}
function exportarCaras() {
  const g = { BUF: BUF.slice(), escId, idleAct, penFin, penBuf, gzX, gzY, sacX, sacY, gzAmt, miraS, miraT, hablando, alertaOn, transFin, winkFin, pulso, suenoFin, mAntDib };
  const nOn = notas.map(n => n.on);
  notas.forEach(n => n.on = false);
  escId = 0; idleAct = 0; penFin = 0; hablando = false; alertaOn = false; winkFin = 0; suenoFin = 0;
  gzX = gzY = sacX = sacY = gzAmt = 0; gzFin = 0;
  const dorm = P.dormida, luzA = P.luzApagada;
  P.luzApagada = false;
  const per = P.parpadeo === 0 ? 6500 : (P.parpadeo === 2 ? 2500 : 4200);
  const base = fl(Date.now() / per) * per + per - 600;          // un momento con los ojos abiertos
  const C = {};
  const foto = (nom, m, ms, mira, now) => { miraS = miraT = mira || 0; mAntDib = m; transFin = 0; pulso = ms || 0; P.dormida = m === M_SLEEPING; dibujar(now || base, m); C[nom] = empacar(); };
  foto('normal', M_NORMAL); foto('izq', M_NORMAL, 0, -1); foto('der', M_NORMAL, 0, 1);
  foto('parpadeo', M_NORMAL, 0, 0, base + 600 + 20);
  foto('feliz', M_HAPPY); foto('hambre', M_HUNGRY); foto('sueno', M_SLEEPY); foto('durmiendo', M_SLEEPING);
  foto('enojada', M_ANGRY); foto('enferma', M_SICK); foto('atencion', M_ATTENTION); foto('sorpresa', M_SURPRISED);
  foto('baile1', M_DANCE, 1, 0, base); foto('baile2', M_DANCE, 0, 0, base + 650);
  P.dormida = dorm; P.luzApagada = luzA;
  Object.assign(window, {});
  BUF.set(g.BUF); escId = g.escId; idleAct = g.idleAct; penFin = g.penFin; penBuf = g.penBuf; gzX = g.gzX; gzY = g.gzY; sacX = g.sacX; sacY = g.sacY;
  gzAmt = g.gzAmt; miraS = g.miraS; miraT = g.miraT; hablando = g.hablando; alertaOn = g.alertaOn; transFin = g.transFin; winkFin = g.winkFin; pulso = g.pulso; suenoFin = g.suenoFin; mAntDib = g.mAntDib;
  notas.forEach((n, i) => n.on = nOn[i]);
  return C;
}
let tWidget = 0, carasClave = '';
function actualizarWidget(forzar) {
  if (!esAndroid() || !Android.widget) return;
  const now = millis();
  if (!forzar && now - tWidget < 20000) return;
  tWidget = now;
  const est = { nombre: P.nombre, duenio: P.duenio, vozTono: P.vozTono, emoji: (typeof ESPECIES !== 'undefined' && ESPECIES[P.especie] ? ESPECIES[P.especie].emoji : '🐾'), comida: P.comida, energia: P.energia, animo: P.animo, atencion: P.atencion, enojo: P.enojo, higiene: P.higiene,
    enferma: P.enferma, dormida: P.dormida, mH, mA, mE, horarioOn: P.horarioOn, dormirDesde: P.dormirDesde, dormirHasta: P.dormirHasta, t: Date.now() };
  const clave = [P.especie, P.ojoTipo, P.ojoTam, P.ojoSep, etapa, P.cacas, P.higiene < 30, P.enferma, P.estilo, JSON.stringify(P.acc), P.fondo, typeof climaTipo === 'function' ? climaTipo() : '', typeof momentoDia === 'function' ? momentoDia(new Date().getHours()) : ''].join(',');
  let caras = '';
  if (clave !== carasClave || forzar === 'caras') { carasClave = clave; caras = JSON.stringify(P.especie && P.especie !== 'ojos' && typeof ESPECIES !== 'undefined' && ESPECIES[P.especie] ? exportarCarasAnimal() : exportarCaras()); }
  Android.widget(JSON.stringify(est), caras);
}
// lo que paso mientras la app estaba cerrada (botones del widget, mensajes, musica)
function leerNovedades() {
  if (!esAndroid()) return;
  let o;
  try { o = JSON.parse(Android.novedades()); } catch (e) { return; }
  const pend = o.pend || [];
  let comidas = 0, mimos = 0;
  for (const a of pend) {
    if (typeof espAccion === 'function' && (a.a === 'comer' || a.a === 'mimos')) espAccion(a.a, 0);
    if (a.a === 'comer') { comidas++; P.comida = c100(P.comida + 20); P.animo = c100(P.animo + 3); P.cnt[0]++; metaSuma(0); P.peso += 1; }
    else if (a.a === 'dormir') { if (!P.dormida) { P.dormida = true; } }
    else if (a.a === 'despertar') { if (P.dormida) { P.dormida = false; P.luzApagada = false; } }
    else if (a.a === 'mimos') { mimos++; P.atencion = c100(P.atencion + 6); P.animo = c100(P.animo + 3); P.afecto += 0.4; limAfe(); P.cnt[1]++; }
  }
  if (comidas || mimos) { decir(comidas ? 'Gracias por la comida!' : 'Gracias por los mimos!', 3000); escena(1, 2500); guardar(); }
  if (o.musica) window.__onMusica(o.musica);
  try { const orden = Android.ordenPendiente ? Android.ordenPendiente() : ''; if (orden) setTimeout(() => escucharOrden(orden), 900); } catch (e) {}
  if (o.ultNotif && o.ultNotif.t && !AVISOS.some(a => a.t === o.ultNotif.t)) { AVISOS.unshift(o.ultNotif); }
  P._notifOk = !!o.notif;
}
function telefonoTick(now) {
  musicaTick(now);
  if (P.camOn && tCara && now - tCara > 1500 && !CARA.hay) { gzFin = 0; }
  actualizarWidget(false);
}
