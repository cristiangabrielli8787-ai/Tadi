// IA: chat con Tadi (Gemini o Groq), ordenes por texto/voz y "cerebro" que decide que hace
'use strict';
const HTTP_CB = {};
let httpN = 0;
window.__httpCb = function (id, status, body) { const f = HTTP_CB[id]; delete HTTP_CB[id]; if (f) f({ status, text: body }); };
function httpPost(url, headers, body) {
  if (window.Android && Android.httpPost) {          // en la app: lo hace Android (sin problemas de CORS)
    return new Promise(res => {
      const id = 'h' + (++httpN);
      HTTP_CB[id] = res;
      Android.httpPost(id, url, JSON.stringify(headers), body);
      setTimeout(() => { if (HTTP_CB[id]) { delete HTTP_CB[id]; res({ status: 0, text: 'timeout' }); } }, 45000);
    });
  }
  return fetch(url, { method: 'POST', headers, body })
    .then(r => r.text().then(t => ({ status: r.status, text: t })))
    .catch(e => ({ status: 0, text: String(e) }));
}
// IA incluida: Gemini via Firebase, pagada por el creador de la app. Cada usuario tiene un limite por dia.
const LIMITE_DIA = 80;
const MODELOS_TADI = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];
let modeloTadi = 0;
function iaTadiDisponible() { return !!(window.Android && Android.iaFirebase); }
function iaLista() {
  if (P.iaProv === 'tadi') return iaTadiDisponible();
  return P.iaProv === 'groq' ? !!P.qKey : !!P.gKey;
}
function iaPreguntarTadi(sis, historial) {
  return new Promise(res => {
    const id = 'h' + (++httpN);
    HTTP_CB[id] = res;
    Android.iaFirebase(id, MODELOS_TADI[modeloTadi], sis, JSON.stringify(historial));
    setTimeout(() => { if (HTTP_CB[id]) { delete HTTP_CB[id]; res({ status: 0, text: 'timeout' }); } }, 45000);
  });
}
function sistemaChat() {
  let s = 'Sos ' + (P.nombre || 'Tadi') + ', una mascota virtual hecha de dos ojos en una pantallita, que ahora vive en un celular. ';
  s += 'Tu personalidad es ' + tipoNombre().toLowerCase() + '. Hablas en espanol rioplatense, con voseo, tierna y simpatica. ';
  s += 'Responde SIEMPRE corto: maximo 2 oraciones cortas y unos 120 caracteres, sin emojis. ';
  if (P.duenio) s += 'La persona que te cuida se llama ' + P.duenio + '. ';
  if (P.enferma) s += 'Te sentis enfermita. ';
  else if (P.comida < 25) s += 'Tenes hambre. ';
  else if (P.energia < 20) s += 'Tenes mucho sueno. ';
  else if (P.enojo > 60) s += 'Estas un poco enojada. ';
  else if (P.animo > 85) s += 'Estas muy feliz. ';
  if (P.higiene < 30) s += 'Estas sucia y queres que te banen. ';
  if (P.cacas > 0) s += 'Hay caquitas para limpiar. ';
  const d = new Date();
  s += 'Son las ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + '. ';
  s += vidaContexto();
  return s;
}
function textoGemini(j) {
  try {
    const parts = j.candidates[0].content.parts || [];
    return parts.filter(p => p.text && !p.thought).map(p => p.text).join(' ').trim();
  } catch (e) { return ''; }
}
// historial: [{r:'u'|'t', x:'texto'}]
async function iaPreguntar(sis, historial, maxTok) {
  if (!iaLista()) return { ok: false, text: P.iaProv === 'groq' ? 'Falta pegar la clave de Groq en Ajustes.' : 'Falta pegar la clave de Google (Gemini) en Ajustes.' };
  if (P.iaProv === 'tadi') {
    const hoy = diaHoy();
    if (!P.iaHoy || P.iaHoy.d !== hoy) P.iaHoy = { d: hoy, n: 0 };
    if (P.iaHoy.n >= LIMITE_DIA) return { ok: false, text: 'Hoy ya charlamos un monton! Manana seguimos, ¿dale?' };
    let r = await iaPreguntarTadi(sis, historial);
    while ((r.status === 404 || r.status === 400) && modeloTadi < MODELOS_TADI.length - 1) { modeloTadi++; r = await iaPreguntarTadi(sis, historial); }
    if (r.status === 200 && r.text) { P.iaHoy.n++; return { ok: true, text: r.text }; }
    if (r.status === 429) return { ok: false, text: 'Estoy muy cansadita de tanto charlar, proba en un ratito.' };
    if (r.status === 0) return { ok: false, text: 'No tengo internet ahora.' };
    if (r.status === 403) return { ok: false, text: 'Mi cerebro todavia no esta activado (falta activar AI Logic en Firebase).' };
    return { ok: false, text: 'No supe que responder (error ' + r.status + ').' };
  }
  if (P.iaProv === 'groq') {
    const oss = P.qMod.startsWith('openai/');
    const msgs = [{ role: 'system', content: sis }].concat(historial.map(h => ({ role: h.r === 'u' ? 'user' : 'assistant', content: h.x })));
    const b = { model: P.qMod, messages: msgs, temperature: 1.0, stream: false };
    if (oss) { b.reasoning_effort = 'low'; b.include_reasoning = false; b.max_completion_tokens = 500; } else b.max_tokens = maxTok || 160;
    const r = await httpPost('https://api.groq.com/openai/v1/chat/completions', { 'Authorization': 'Bearer ' + P.qKey, 'Content-Type': 'application/json' }, JSON.stringify(b));
    if (r.status === 429) return { ok: false, text: 'Groq: demasiados pedidos, espera un poco.' };
    if (r.status === 401) return { ok: false, text: 'Groq: la clave no sirve.' };
    if (r.status === 400 || r.status === 404) return { ok: false, text: 'Groq: modelo no valido (revisa el nombre).' };
    if (r.status !== 200) return { ok: false, text: r.status === 0 ? 'No tengo internet ahora.' : 'Groq no respondio bien (error ' + r.status + ').' };
    try { const t = JSON.parse(r.text).choices[0].message.content.trim(); if (t) return { ok: true, text: t }; } catch (e) {}
    return { ok: false, text: 'No supe que responder.' };
  }
  const contents = historial.map(h => ({ role: h.r === 'u' ? 'user' : 'model', parts: [{ text: h.x }] }));
  const b = { systemInstruction: { parts: [{ text: sis }] }, contents, generationConfig: { maxOutputTokens: 900, temperature: 0.9 } };
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(P.gMod) + ':generateContent';
  const r = await httpPost(url, { 'x-goog-api-key': P.gKey, 'Content-Type': 'application/json' }, JSON.stringify(b));
  if (r.status === 429) return { ok: false, text: 'No puedo hablar ahora: se acabo el cupo gratis. Proba mas tarde.' };
  if (r.status === 400 || r.status === 403) return { ok: false, text: 'Google rechazo la clave o el modelo. Revisalos en Ajustes.' };
  if (r.status === 404) return { ok: false, text: 'Ese modelo no existe. Revisa el nombre en Ajustes.' };
  if (r.status !== 200) return { ok: false, text: r.status === 0 ? 'No tengo internet ahora.' : 'No puedo hablar ahora (error ' + r.status + ').' };
  try { const t = textoGemini(JSON.parse(r.text)); if (t) return { ok: true, text: t }; } catch (e) {}
  return { ok: false, text: 'No supe que responder.' };
}
// ---------- ordenes que hace sin preguntarle a la IA ----------
function sinTildes(s) { try { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { return s; } }
function ordenIA(q) {
  q = ' ' + sinTildes(String(q)).toLowerCase().replace(/[.,!¡;:]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (q.includes('?') || q.includes('te gusta')) return null;
  for (const p of [' que ', ' cual', ' como ', ' cuando', ' donde', ' por que', ' quien', ' cuanto']) if (q.startsWith(p)) return null;
  const has = w => q.includes(w);
  if (has('desperta') || has('levanta')) return P.dormida ? { r: 'Uaaah! Ya desperte!', f: despertar } : { r: 'Ya estoy despierta!' };
  if (has('dormi') || has('duerm') || has('buenas noches')) return P.dormida ? { r: 'Zzz... ya estoy dormida.' } : { r: 'Buenas noches... zzz', f: dormir };
  let c = -1;
  if (has('fruta') || has('manzana') || has('banana')) c = 0;
  else if (has('burger') || has('hamburguesa')) c = 1;
  else if (has('helado')) c = 2;
  else if (has('sopa')) c = 3;
  else if (has('picante') || has(' chile')) c = 4;
  else if (has(' mate ') || has('matecito')) return { r: 'Siii, un matecito!', f: tomarMate };
  else if (has(' comer') || has('comida') || has(' comi ') || has('alimenta') || has(' come ')) c = 1;
  if (c >= 0) {
    if (P.dormida) return { r: 'Zzz... estoy dormida.' };
    if (P.comida > 90) return { r: 'Estoy llena, no quiero mas!' };
    return { r: 'Nam nam, que rico!', f: () => comer(c) };
  }
  if (has(' bana') || has(' bano') || has('ducha')) return { r: 'Al agua!', f: banar };
  if (has(' luz ')) return { r: P.luzApagada ? 'Prendo la luz' : 'Apago la luz', f: luzCambiar };
  if (has('canta')) return { r: 'Ahi va mi cancion!', f: cantar };
  if (has('bail')) return { r: 'A bailar!', f: () => bailar() };
  if (has('acarici') || has('mimo') || has('abraz')) return { r: 'Que lindo, me gustan los mimos!', f: acariciar };
  if (has('limpi')) return { r: 'Limpiando todo!', f: limpiarTodo };
  if (has('medicina') || has('remedio') || has(' cura')) return { r: 'Glup, la medicina!', f: darMedicina };
  if (has('regalo')) return { r: 'Un regalo? Veamos!', f: abrirRegalo };
  if (has('jugamos') || has('juguemos') || has('dinosaurio')) return { r: 'Dale, juguemos al dino!', f: () => { empezarJuego('dino'); if (typeof uiJuegoAbierto === 'function') uiJuegoAbierto('dino'); } };
  return null;
}
// ---------- lo que se ve en la pantallita mientras habla ----------
function mostrarEnPantalla(t) { iaTxt = limpiaTexto(t).replace(/\s+/g, ' ').trim(); iaPos = 0; penFin = 0; }
function iaTick(now) {
  if (iaPos >= iaTxt.length) return;
  if (P.dormida || antes(now, penFin)) return;
  const n = iaTxt.length;
  while (iaPos < n && iaTxt[iaPos] === ' ') iaPos++;
  if (iaPos >= n) return;
  let fin = iaPos + 18;
  if (fin >= n) fin = n;
  else { for (let k = iaPos + 17; k > iaPos; k--) if (iaTxt[k] === ' ') { fin = k; break; } }
  penBuf = iaTxt.substring(iaPos, fin);
  iaPos = fin;
  penFin = now + 2300;
  balbucear(penBuf);
}
// ---------- charlar (lo usa la pestana Charlar) ----------
let charlando = false;
async function charlar(texto) {
  texto = String(texto).trim().slice(0, 400);
  if (!texto || charlando) return null;
  interaccion(); tUso = millis();
  tEscucha = millis() + 1500;
  if (P.dormida) despertar();
  P.chat.push({ r: 'u', x: texto });
  const o = ordenIA(texto);
  if (o) {
    P.chat.push({ r: 't', x: o.r });
    if (o.f) o.f();
    mostrarEnPantalla(o.r); hablarVoz(o.r); tono(900, 40);
    guardar();
    return o.r;
  }
  charlando = true; pensando = true;
  penBuf = 'Pensando...'; penFin = millis() + 20000;
  const hist = P.chat.slice(-12);
  const r = await iaPreguntar(sistemaChat(), hist);
  charlando = false; pensando = false; penFin = 0;
  tEscucha = millis() + 800;
  P.chat.push({ r: 't', x: r.text, err: !r.ok });
  if (r.ok) { tono(900, 40); hablarVoz(r.text); P.atencion = c100(P.atencion + 4); P.animo = c100(P.animo + 2); P.afecto += 0.3; limAfe(); }
  mostrarEnPantalla(r.text);
  guardar();
  return r.text;
}

// ---------- cerebro: la IA decide que hace la mascota cada uno o dos minutos ----------
let tCer = 0, cerOcupado = false;
const memCer = [];
function cerebroTick(now, m) {
  if (!P.cerebroOn || cerOcupado || charlando) return;
  if (tCer === 0) tCer = now + 60000;
  if (now < tCer) return;
  tCer = now + random(60000, 120000);
  if (baile || ovlActivo() || m === M_EATING || m === M_SURPRISED) { tCer = now + 15000; return; }
  if (!iaLista()) return;
  let q = 'Hora: ' + horaActual() + '. Hambre (0 muerta de hambre, 100 llena): ' + (P.comida | 0) + '. Energia: ' + (P.energia | 0) +
    '. Animo: ' + (P.animo | 0) + '. Enojo: ' + (P.enojo | 0) + '. Atencion: ' + (P.atencion | 0) + (P.dormida ? '. Estas dormida.' : '. Estas despierta.');
  if (P.enferma) q += ' Estas enferma.';
  q += ' Higiene (0 sucia, 100 limpia): ' + (P.higiene | 0) + '. Minutos sin que nadie te toque: ' + fl((now - tInter) / 60000) + '.';
  if (memCer.length) q += ' Tus ultimas decisiones, de la mas nueva a la mas vieja: ' + memCer.slice().reverse().map(x => x.a + ' (hace ' + fl((now - x.t) / 60000) + ' min' + (x.f ? ", dijiste '" + x.f + "'" : '') + ')').join(', ') + ', no repitas ni la accion ni las frases.';
  const TEM = ['algo gracioso', 'una pregunta curiosa para tu dueno', 'algo que imaginas ver en el celular', 'algo sobre tu comida favorita', 'un deseo', 'un chiste cortito', 'algo sobre la hora', 'un halago para tu dueno', 'un dato raro', 'algo sobre dormir o sonar', 'algo sobre bailar o cantar', 'un secreto tonto', 'un plan para hoy'];
  q += ' Tema para tu frase: ' + TEM[random(TEM.length)] + '.' + vidaContexto() + ' Que haces ahora?';
  const sis = 'Sos el cerebro de una mascota virtual tipo tamagotchi ' + tipoNombre().toLowerCase() + ' llamada ' + P.nombre + '. Segun tu estado elegi UNA accion de esta lista: nada, dormir, despertar, hambre, atencion, feliz, enojo, sorpresa, cantar_alegre, cantar_tranquila, cantar_enojada, bailar. NUNCA digas estoy feliz ni describas como te sentis: di algo NUEVO y distinto cada vez, relacionado con el tema que te doy. No repitas siempre la misma accion. Responde SOLO en este formato: accion|frase corta en espanol rioplatense de maximo 30 letras. Elegi nada si no hay motivo para hacer algo.';
  cerOcupado = true; pensando = !P.dormida;
  iaPreguntar(sis, [{ r: 'u', x: q }], 80).then(r => {
    cerOcupado = false; pensando = false;
    if (r.ok) cerebroFin(r.text, millis());
  });
}
function cerebroFin(r, now) {
  r = sinTildes(r).toLowerCase();
  const bar = r.indexOf('|');
  const acc = (bar >= 0 ? r.slice(0, bar) : r).trim();
  let fr = (bar >= 0 ? r.slice(bar + 1) : '').trim().slice(0, 40);
  memCer.push({ a: acc.slice(0, 14), f: fr.slice(0, 33), t: now });
  if (memCer.length > 5) memCer.shift();
  const AC = ['dormir', 'despertar', 'hambre', 'atencion', 'feliz', 'enojo', 'sorpresa', 'cantar', 'bailar'];
  let a = AC.findIndex(x => acc.includes(x));
  if (a === 7 && (acc.includes('tranq') || acc.includes('calm'))) a = 9;
  else if (a === 7 && (acc.includes('enoj') || acc.includes('grun'))) a = 10;
  const decirla = () => { if (fr.length > 1 && !P.dormida) { mostrarEnPantalla(fr); if (P.hablaSola) hablarVoz(fr); } };
  if (a < 0) { decirla(); return; }
  if (P.dormida && a !== 1) return;
  if (a === 0 && now - tInter < 60000) return;
  if (a === 1 && (!P.dormida || esNoche() || P.energia < 40)) return;
  if (a === 0) dormir();
  else if (a === 1) despertar();
  else if (a === 2) { sndHambre(); anim(M_HUNGRY, 2500); }
  else if (a === 3) { sndAtencion(); anim(M_ATTENTION, 2500); }
  else if (a === 4) { sndFeliz(); anim(M_HAPPY, 2500); }
  else if (a === 5) pushOvl(rabietaG());
  else if (a === 6) { sndEy(); anim(M_SURPRISED, 1500); }
  else if (a === 7) pushOvl(cantarEmocionG(0));
  else if (a === 9) pushOvl(cantarEmocionG(1));
  else if (a === 10) pushOvl(cantarEmocionG(2));
  else if (a === 8) bailar();
  decirla();
}
