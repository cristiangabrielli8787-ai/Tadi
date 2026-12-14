# Tadi 👀 — mascota virtual para el celular

Versión para Android de la mascota de ojos del ESP32 (`mascota_virtual_dht_vida.ino`):
los mismos ojos, ánimos, comidas, mate, juegos, frases y vida propia, ahora en el celular,
con charla por IA, voz y notificaciones.

## Cómo sacar el APK con GitHub (sin instalar nada)

1. Creá un repositorio nuevo en GitHub (puede ser privado).
2. Subí **todo el contenido de esta carpeta** (incluida la carpeta oculta `.github`).
   - Desde la web: *Add file → Upload files* y arrastrá todo. Si la web no sube la carpeta `.github`,
     creá a mano el archivo `.github/workflows/apk.yml` con *Add file → Create new file* y pegá su contenido.
3. Entrá a la pestaña **Actions**: arranca solo "Compilar APK de Tadi" (tarda ~4 minutos).
4. Cuando termina (✅), entrá a la ejecución y bajá **Tadi-apk** (abajo, en *Artifacts*). Es un .zip con `Tadi.apk` adentro.
5. Pasalo al celular, abrilo y aceptá "instalar apps de fuentes desconocidas".

Cada vez que cambies algo y hagas *commit*, se vuelve a compilar. Si querés que quede publicado en
**Releases**, creá una etiqueta que empiece con `v` (por ejemplo `v1`).

> La app se firma siempre con `app/tadi.keystore`, así las versiones nuevas se instalan encima
> sin borrar a Tadi. Si tu repositorio es público, cualquiera podría firmar con esa clave;
> para una mascota no es grave, pero si preferís, dejalo privado.

## La IA

En **Ajustes → Inteligencia artificial** pegá una clave gratis:
- Google Gemini: aistudio.google.com/apikey
- Groq: console.groq.com/keys

Los modelos vienen como en tu código del ESP32 y se pueden cambiar ahí mismo. Con la clave puesta:
- **Charlar**: le escribís o le hablás con el 🎤, y te contesta en voz alta.
- Órdenes directas sin gastar IA: "comé una fruta", "bailá", "cantá", "andá a dormir", "bañate", "tomemos mate"...
- **Cerebro IA** (opcional): cada 1 o 2 minutos la IA decide qué hace Tadi.

## Qué hay en cada parte

| Archivo | Qué hace |
|---|---|
| `app/src/main/assets/www/pet.js` | Toda la lógica y el dibujo de los ojos, portados del .ino |
| `app/src/main/assets/www/gfx.js` | La pantallita 128x64 (mismas funciones que Adafruit_GFX) |
| `app/src/main/assets/www/sound.js` | Pitidos y canciones (el sintetizador), voz del celular |
| `app/src/main/assets/www/ia.js` | Gemini / Groq, órdenes y cerebro |
| `app/src/main/assets/www/ui.js` | Pantallas del celular |
| `app/src/main/java/.../MainActivity.java` | La app Android: internet, voz, micrófono |
| `app/src/main/java/.../Recordatorios.java` | Notificaciones aunque la app esté cerrada |

Para probar los cambios rápido sin compilar, abrí `app/src/main/assets/www/index.html` en Chrome de la compu.
