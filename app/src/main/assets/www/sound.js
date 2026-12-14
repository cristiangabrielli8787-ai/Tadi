// Sonido: el "sintetizador" del ESP32 pasado a WebAudio + voz del celular
'use strict';
const SND = { ctx: null, master: null, wave: null, t: 0, timers: [] };
function audioInit() {
  if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    SND.ctx = new AC();
    SND.master = SND.ctx.createGain();
    SND.master.connect(SND.ctx.destination);
    // misma forma de onda que synTab: fundamental + armonicos
    const real = new Float32Array([0, 0, 0, 0, 0]), imag = new Float32Array([0, 1, 0.45, 0.2, 0.1]);
    SND.wave = SND.ctx.createPeriodicWave(real, imag);
  } catch (e) { SND.ctx = null; }
}
if (typeof document !== 'undefined') {
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, audioInit, { passive: true }));
}
function sonidoPermitido(musica) {
  if (!SND.ctx || P.volPct === 0) return false;
  if (P.silencioNoche && esNoche()) return false;
  return musica ? P.musicaOn : P.sonidos;
}
function nota(f, ms, when, fuerza) {
  const c = SND.ctx;
  if (!c || f <= 0) return;
  if (P.voz === 1) f = f * 3 / 2;
  else if (P.voz === 2) { f = f / 2; if (f < 80) f = 80; }
  else if (P.voz === 3) f = Math.floor(f / 120) * 120 + 60;
  const o = c.createOscillator(), g = c.createGain();
  o.setPeriodicWave(SND.wave);
  o.frequency.value = f;
  const v = (P.volPct / 100) * 0.22 * (fuerza || 1);
  const d = ms / 1000;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(v, when + Math.min(0.012, d / 3));
  g.gain.setValueAtTime(v * 0.8, when + Math.max(0.013, d - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, when + d + 0.04);
  o.connect(g); g.connect(SND.master);
  o.start(when); o.stop(when + d + 0.06);
}
// tono(f, ms) como en el Arduino: los tonos seguidos suenan uno detras del otro
function tono(f, ms) {
  if (!sonidoPermitido(false)) return;
  const c = SND.ctx, t = Math.max(c.currentTime + 0.005, SND.t);
  nota(f, ms, t, 0.7);
  SND.t = t + ms / 1000;
}
function pausa(ms) { if (SND.ctx) SND.t = Math.max(SND.ctx.currentTime, SND.t) + ms / 1000; }
function vf(f) { return (f * (94 + random(13)) / 100) | 0; }
function sndFeliz() { tono(vf(1200), 60); tono(vf(1600), 60); tono(vf(2000), 90); }
function sndComer() { for (let i = 0; i < 3; i++) { tono(600, 40); pausa(40); } }
function sndHambre() { tono(vf(300), 150); pausa(50); tono(vf(250), 200); }
function sndAtencion() { for (let i = 0; i < 4; i++) { tono(vf(1800), 50); tono(vf(2200), 50); } }
function sndEnojo() { tono(vf(220), 120); tono(vf(180), 150); }
function sndNo() { tono(vf(300), 100); tono(vf(200), 200); }
function sndDespertar() { for (let f = 400; f <= 900; f += 100) tono(f, 40); }
function sndSueno() { for (let f = 800; f >= 300; f -= 100) tono(vf(f), 60); }
function sndClick() { tono(2500, 10); }
function sndEy() { tono(vf(1500), 40); tono(vf(2300), 60); }

// ---------- canciones (melodias de dominio publico, del codigo original) ----------
const SONG_A = [[262,3],[262,1],[294,4],[262,4],[349,4],[330,8],[262,3],[262,1],[294,4],[262,4],[392,4],[349,8],[262,3],[262,1],[523,4],[440,4],[349,4],[330,4],[294,8],[466,3],[466,1],[440,4],[349,4],[392,4],[349,8],[0,4]];
const SONG_B = [[659,2],[622,2],[659,2],[622,2],[659,2],[494,2],[587,2],[523,2],[440,4],[0,2],[262,2],[330,2],[440,2],[494,4],[0,2],[330,2],[415,2],[494,2],[523,4],[0,2],[330,2],[659,2],[622,2],[659,2],[622,2],[659,2],[494,2],[587,2],[523,2],[440,4],[0,4]];
const SONG_C = [[330,2],[330,2],[349,2],[392,2],[392,2],[349,2],[330,2],[294,2],[262,2],[262,2],[294,2],[330,2],[330,3],[294,1],[294,4],[330,2],[330,2],[349,2],[392,2],[392,2],[349,2],[330,2],[294,2],[262,2],[262,2],[294,2],[330,2],[294,3],[262,1],[262,4],[0,2]];
const SONG_D = [[262,2],[262,2],[392,2],[392,2],[440,2],[440,2],[392,4],[349,2],[349,2],[330,2],[330,2],[294,2],[294,2],[262,4],[392,2],[392,2],[349,2],[349,2],[330,2],[330,2],[294,4],[392,2],[392,2],[349,2],[349,2],[330,2],[330,2],[294,4],[262,2],[262,2],[392,2],[392,2],[440,2],[440,2],[392,4],[349,2],[349,2],[330,2],[330,2],[294,2],[294,2],[262,4],[0,2]];
const SONG_E = [[330,2],[330,2],[330,4],[330,2],[330,2],[330,4],[330,2],[392,2],[262,3],[294,1],[330,8],[349,2],[349,2],[349,3],[349,1],[349,2],[330,2],[330,2],[330,1],[330,1],[330,2],[294,2],[294,2],[330,2],[294,4],[392,4],[0,2]];
const SONG_F = [[262,1],[262,1],[262,1],[349,3],[440,3],[0,1],[262,1],[262,1],[262,1],[349,3],[440,3],[0,1],[349,2],[349,2],[330,2],[330,2],[294,2],[294,2],[262,6],[0,2]];
const SONG_G = [[587,1],[622,1],[659,1],[1047,3],[659,1],[1047,3],[659,1],[1047,5],[0,1],[1047,1],[988,1],[880,1],[784,1],[698,1],[659,1],[587,1],[523,5],[0,1],[587,1],[622,1],[659,1],[1047,3],[659,1],[1047,3],[659,1],[1047,5],[0,2]];
const SONG_H = [[494,1],[440,1],[415,1],[440,1],[523,4],[587,1],[523,1],[494,1],[523,1],[659,4],[698,1],[659,1],[622,1],[659,1],[988,1],[880,1],[831,1],[880,1],[988,1],[880,1],[831,1],[880,1],[1047,4],[0,2]];
const SONGS = [SONG_A, SONG_B, SONG_C, SONG_D, SONG_E, SONG_F, SONG_G, SONG_H];
const SONG_MS = [140, 150, 165, 165, 150, 140, 110, 115];
const SONG_NOM = ['Al azar', 'Cumple', 'Para Elisa', 'Oda a la alegria', 'Estrellita', 'Jingle Bells', 'La cucaracha', 'Gladiadores', 'Marcha turca'];
const N_SONGS = 8;
// toca una cancion sin frenar nada. onBeat se llama en cada nota. Devuelve la duracion en ms
function tocarCancion(sg, maxMs, onBeat, escalaT, escalaF) {
  pararCancion();
  escalaT = escalaT || 1; escalaF = escalaF || 1;
  const song = SONGS[sg];
  let t = 0;
  const ok = sonidoPermitido(true);
  const c = SND.ctx, base = c ? c.currentTime + 0.05 : 0;
  for (let vuelta = 0; t < maxMs; vuelta++) {
    for (const [f, u] of song) {
      const dur = u * SONG_MS[sg] * escalaT;
      if (t + dur > maxMs) { t = maxMs; break; }
      if (f > 0) {
        if (ok) nota(f * escalaF, dur - 20, base + t / 1000, 1);
        if (onBeat) SND.timers.push(setTimeout(onBeat, t));
      }
      t += dur;
    }
    if (vuelta > 20) break;
  }
  return t;
}
function pararCancion() {
  SND.timers.forEach(clearTimeout); SND.timers = [];
  if (SND.ctx && SND.master) {               // corta lo que quedo programado
    try { SND.master.disconnect(); } catch (e) {}
    SND.master = SND.ctx.createGain(); SND.master.connect(SND.ctx.destination);
    SND.t = 0;
  }
}

// ---------- voz hablada (Android TextToSpeech o la del navegador) ----------
function hablarVoz(txt) {
  if (!P.hablar || P.volPct === 0 || (P.silencioNoche && esNoche())) return;
  txt = String(txt).trim();
  if (!txt) return;
  try {
    if (window.Android && Android.speak) { Android.speak(txt, P.vozTono || 1.3); return; }
    if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'es-AR'; u.pitch = 1.6; u.rate = 1.05;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
  } catch (e) {}
}
