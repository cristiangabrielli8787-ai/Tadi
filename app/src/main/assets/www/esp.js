// Enlace con el Tadi del ESP32 por el WiFi de casa:
// - la misma mascota en los dos (el ESP32 manda: la app copia su estado cada pocos segundos)
// - lo que hacés en la app (darle de comer, banarla...) tambien le pasa al ESP32
// - control remoto, pantalla en vivo y el sensor de temperatura y humedad
'use strict';
const ESP = { pausaHasta: 0, ok: false, datos: null, t: 0, fallas: 0, buscando: false, cola: [], tCola: 0, tPedido: 0, enVuelo: false, pantalla: false, tPant: 0 };
const ESP_COD = { comer: 10, mimos: 20, limpiar: 21, remedio: 22, dormir: 23, regalo: 24, banar: 25, luz: 26, retar: 27, cantar: 1, bailar: 2 };

function espActivo() { return !!(P.espOn && P.espIp); }
function espPedir(id, ruta) {
  if (!P.espIp) return;
  if (window.Android && Android.espGet) { Android.espGet(id, P.espIp, ruta); return; }
  // en una compu (para probar): directo con fetch
  fetch('http://' + P.espIp + '/' + ruta).then(r => ruta[0] === 'p' ? r.arrayBuffer().then(b => {
    let s = ''; new Uint8Array(b).forEach(x => s += String.fromCharCode(x)); window.__onEsp({ id, ok: r.ok, b64: btoa(s) });
  }) : r.text().then(t => window.__onEsp({ id, ok: r.ok, txt: t }))).catch(() => window.__onEsp({ id, ok: false }));
}
// el ESP32 ya tiene la ruta /e (la que usa su pagina web): numeros separados por comas
// comida,energia,animo,atencion,enojo,afecto,hora,mood,etapa,edadHoras,cacas,enferma,climaT,climaEst,tempPieza,humPieza,peso,higiene,disciplina
function espLeer(txt) {
  if (!txt) return null;
  const t = String(txt).trim();
  if (t[0] === '{') { try { return JSON.parse(t); } catch (e) { return null; } }
  const v = t.split(',');
  if (v.length < 16 || isNaN(parseFloat(v[0]))) return null;
  const n = i => parseFloat(v[i]);
  const amb = v[14] !== 'x' && !isNaN(n(14));
  return { tadi: 1, nombre: '', comida: n(0), energia: n(1), animo: n(2), atencion: n(3), enojo: n(4), afecto: n(5), mood: n(7), etapa: n(8),
    cacas: n(10), enferma: n(11), dormida: n(7) === 2 ? 1 : 0, amb: amb ? 1 : 0, temp: amb ? n(14) : 0, hum: amb ? n(15) : 0,
    peso: v.length > 16 ? n(16) : undefined, higiene: v.length > 17 ? n(17) : undefined, disciplina: v.length > 18 ? n(18) : undefined };
}
window.__onEsp = function (o) {
  if (o.id === 'sync') {
    ESP.enVuelo = false;
    const d = espLeer(o.txt);
    if (!o.ok || !d || !d.tadi) {
      if (++ESP.fallas >= 3 && ESP.ok) { ESP.ok = false; uiEsp(); }
      return;
    }
    const antes = ESP.ok;
    ESP.ok = true; ESP.fallas = 0; ESP.datos = d; ESP.t = Date.now();
    if (!ESP.cola.length && Date.now() > ESP.pausaHasta) espAdoptar(d);     // no pisar lo que acabas de hacer
    if (!antes) { uiEsp(); if (typeof toast === 'function') toast('🔗 Enlazada con ' + (d.nombre || 'Tadi') + ' del ESP32'); }
    uiEspDatos();
  } else if (o.id === 'pant') {
    ESP.tPant = 0;
    if (o.ok && o.b64) dibujarPantallaEsp(o.b64);
  } else if (o.id === 'prueba') {
    const d = espLeer(o.txt);
    if (o.ok && d && d.tadi) { P.espOn = true; guardar(); ESP.fallas = 0; window.__onEsp({ id: 'sync', ok: true, txt: o.txt }); }
    else { ESP.ok = false; uiEsp(); if (typeof toast === 'function') toast('No contesta en ' + P.espIp + '. ¿Está prendida y con "Mantener conectada"?', 4500); }
  }
};
// el ESP32 manda: la app copia su estado (salvo lo que es solo de la app: estrellas, armario, crecimiento...)
let espCopiando = false;
function espAdoptar(d) {
  espCopiando = true;
  for (const k of ['comida', 'energia', 'animo', 'atencion', 'enojo', 'higiene', 'disciplina']) if (typeof d[k] === 'number') P[k] = c100(d[k]);
  if (typeof d.afecto === 'number') P.afecto = d.afecto;
  if (typeof d.peso === 'number') P.peso = d.peso;
  if (typeof d.cacas === 'number') P.cacas = Math.max(0, Math.min(3, d.cacas));
  P.enferma = !!d.enferma;
  if (!!d.dormida !== !!P.dormida) { P.dormida = !!d.dormida; if (!P.dormida) P.luzApagada = false; }
  if (typeof d.luz === 'number') P.luzApagada = P.dormida && !!d.luz;
  espCopiando = false;
}
// lo que hacés en la app tambien le pasa al ESP32 (si no esta a mano, queda en fila para cuando vuelvas a casa)
function espAccion(nombre, extra) {
  if (!P.espOn || espCopiando) return;
  let cod = ESP_COD[nombre];
  if (nombre === 'comer') cod = 10 + ci(extra | 0, 0, 4);
  if (!cod) return;
  if (nombre === 'mimos') { if (Date.now() - (ESP.tMimo || 0) < 15000) return; ESP.tMimo = Date.now(); }
  ESP.cola = ESP.cola.filter(x => x !== cod || nombre === 'comer');
  ESP.cola.push(cod);
  if (ESP.cola.length > 8) ESP.cola = ESP.cola.slice(-8);
  P.espCola = ESP.cola.slice();
  ESP.pausaHasta = Date.now() + 7000;
}
function espControl(cod) {
  if (!ESP.ok) { if (typeof toast === 'function') toast('El Tadi del ESP32 no está conectado'); return; }
  espPedir('a', 'a?c=' + cod);
  if (navigator.vibrate) navigator.vibrate(10);
  ESP.tPedido = 0;
}
envolver('comer', i => espAccion('comer', i));
envolver('acariciar', () => espAccion('mimos'));
envolver('limpiarTodo', () => espAccion('limpiar'));
envolver('darMedicina', () => espAccion('remedio'));
envolver('dormirDespertar', () => espAccion('dormir'));
envolver('abrirRegalo', () => espAccion('regalo'));
envolver('banar', () => espAccion('banar'));
envolver('luzCambiar', () => espAccion('luz'));
envolver('retar', () => espAccion('retar'));

// cada 4 segundos le pregunta como esta; las acciones en fila se mandan de a una
function espTick(now) {
  if (!espActivo() || typeof vivo !== 'undefined' && !vivo) return;
  if (!ESP.cola.length && Array.isArray(P.espCola) && P.espCola.length) ESP.cola = P.espCola.slice();
  if (ESP.ok && ESP.cola.length && now - ESP.tCola > 4500) {
    ESP.tCola = now; const cod = ESP.cola.shift(); P.espCola = ESP.cola.slice();
    espPedir('a', 'a?c=' + cod); ESP.tPedido = now - 3000;      // al ratito pregunta como quedo
    ESP.pausaHasta = Date.now() + 7000;
    return;
  }
  if (now - ESP.tPedido > 4000 && (!ESP.enVuelo || now - ESP.tPedido > 9000)) { ESP.tPedido = now; ESP.enVuelo = true; espPedir('sync', 'e'); }
  if (ESP.pantalla && ESP.ok && !ESP.tPant) { ESP.tPant = now; espPedir('pant', 'p'); }
  if (ESP.tPant && now - ESP.tPant > 4000) ESP.tPant = 0;
}
envolver('paso', () => espTick(millis()));

// ---------- buscar el ESP32 en el WiFi ----------
function espBuscar() {
  if (!(window.Android && Android.espBuscar)) { if (typeof toast === 'function') toast('La búsqueda automática funciona en la app instalada. Escribí la dirección a mano.'); return; }
  ESP.buscando = true; uiEsp(); Android.espBuscar();
}
window.__onEspBusqueda = function (o) {
  ESP.buscando = false;
  if (o.ok && o.ip) { P.espIp = o.ip; guardar(); const i = document.getElementById('espIp'); if (i) i.value = o.ip; espProbar(); }
  else if (o.fin || o.ok === false) { if (typeof toast === 'function') toast('No la encontré. Fijate que esté prendida, en el mismo WiFi y con "Mantener conectada". Si no, escribí la dirección que muestra la pantallita.', 6000); }
  uiEsp();
};
function espProbar() { if (P.espIp) espPedir('prueba', 'e'); }

// ---------- pantalla en vivo (los 1024 bytes de la OLED) ----------
function dibujarPantallaEsp(b64) {
  const cv = document.getElementById('espPant'); if (!cv) return;
  const bin = atob(b64); if (bin.length < 1024) return;
  const c = cv.getContext('2d'), img = c.createImageData(128, 64), d = img.data;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
    const on = (bin.charCodeAt(x + (y >> 3) * 128) >> (y & 7)) & 1, j = (y * 128 + x) * 4;
    d[j] = on ? 140 : 4; d[j + 1] = on ? 235 : 6; d[j + 2] = on ? 255 : 18; d[j + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

// ---------- tarjeta en la pestana Telefono ----------
(function armarTarjetaEsp() {
  const g = document.getElementById('espBotones'); if (!g) return;
  [['🎤', 'Cantar', 1, 'b'], ['💃', 'Bailar', 2, 'b'], ['🤗', 'Mimos', 20, 'k'], ['🍎', 'Comer', 10, 'y'], ['🛁', 'Bañar', 25, 'c'], ['🧹', 'Limpiar', 21, 'c'],
   ['💊', 'Remedio', 22, 'k'], ['😴', 'Dormir / despertar', 23, 'p'], ['💡', 'Luz', 26, 'p'], ['🎁', 'Regalo', 24, 'y'], ['😠', 'Retar', 27, 'k']].forEach(([ic, tx, cod, cl]) => {
    const b = document.createElement('button'); b.className = 'mb ' + cl; b.innerHTML = '<i>' + ic + '</i>' + tx;
    b.onclick = () => espControl(cod); g.appendChild(b);
  });
  document.getElementById('espOn').onchange = e => { P.espOn = e.target.checked; guardar(); if (P.espOn) espProbar(); else { ESP.ok = false; } uiEsp(); };
  document.getElementById('espBuscar').onclick = espBuscar;
  const ip = document.getElementById('espIp'); ip.value = P.espIp || '';
  ip.onchange = () => { const v = ip.value.trim(); if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) { if (typeof toast === 'function') toast('Escribila así: 192.168.0.23'); return; } P.espIp = v; guardar(); espProbar(); };
  document.getElementById('espVerPant').onchange = e => { ESP.pantalla = e.target.checked; document.getElementById('espPant').style.display = ESP.pantalla ? 'block' : 'none'; };
})();
function uiEsp() {
  const e = document.getElementById('espEstado'); if (!e) return;
  document.getElementById('espOn').checked = !!P.espOn;
  if (!P.espIp) e.innerHTML = '⚪ Todavía no la encontré';
  else if (!P.espOn) e.innerHTML = '⚪ Enlace apagado · ' + P.espIp;
  else if (ESP.ok) e.innerHTML = '🟢 Conectada · ' + esc_(ESP.datos && ESP.datos.nombre || 'Tadi') + ' · ' + P.espIp;
  else e.innerHTML = '🟠 Sin conexión con ' + P.espIp + (ESP.cola.length ? ' · ' + ESP.cola.length + ' cosas para pasarle' : '');
  if (ESP.buscando) e.innerHTML = '🔎 Buscando en tu WiFi (puede tardar hasta 20 segundos)...';
  document.getElementById('espCtl').style.display = ESP.ok ? 'block' : 'none';
  uiEspDatos();
}
function uiEspDatos() {
  const s = document.getElementById('espSensor'); if (!s) return;
  const d = ESP.datos;
  s.innerHTML = ESP.ok && d && d.amb ? '🌡️ <b>' + Number(d.temp).toFixed(1) + '°C</b> · 💧 <b>' + d.hum + '%</b> en tu pieza' : (ESP.ok ? 'El sensor de temperatura no está respondiendo' : '');
}
function espAmbienteTexto() {
  const d = ESP.datos;
  return ESP.ok && d && d.amb ? ' · 🏠 ' + Number(d.temp).toFixed(0) + '°C ' + d.hum + '%' : '';
}
// la temperatura real de la pieza tambien le da frases
const _climaFraseId = climaFraseId;
climaFraseId = function () {
  const r = _climaFraseId(); if (r) return r;
  const d = ESP.datos;
  if (ESP.ok && d && d.amb) { if (d.temp >= 30) return 8; if (d.temp <= 12) return 9; }
  return 0;
};
