# Tadi 👀 — mascota virtual para el celular

Versión para Android de la mascota de ojos del ESP32 (`mascota_virtual_dht_vida.ino`):
los mismos ojos, ánimos, comidas, mate, juegos, frases y vida propia, ahora en el celular,
con voz, cámara, mensajes, música y widget.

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

## Tadi y el teléfono

En la pestaña **📱 Teléfono**:
- **Hablale**: órdenes por voz ("sacame una foto", "poné música", "siguiente", "comé", "bailá"...). Sin IA, todo en el celular.
- **Fotos**: selfie o cámara de atrás, con cuenta regresiva. Se guardan en la galería, carpeta *Tadi*.
- **Que te mire**: con la cámara de adelante te sigue con los ojos y reacciona si sonreís (reconocimiento de caras sin internet).
- **Mensajes y música**: con el permiso de acceso a notificaciones, avisa quién te escribió y baila con lo que suena (Spotify, YouTube Music...), con controles de pausa y siguiente.
- **Widget**: su carita en la pantalla de inicio, con botones para darle de comer y mimos.

## Novedades de la versión 4

- **Dos APK**: `Tadi.apk` (completa) y `Tadi-Lite.apk` (sin acceso a notificaciones, para que Play Protect no la bloquee). Las dos se instalan encima de la anterior sin borrar la mascota.
- **Crece según cómo la cuidás**: bebé → joven (1 día bien cuidada) → adulta (3 días). La bebé se ve más chiquita.
- **Logros nuevos** (14 en total) y **estrellas ⭐** que se ganan jugando, cuidándola, con las metas y los logros.
- **Armario**: accesorios (gorritos, corona, galera, anteojos, lentes de sol, auriculares, moño, flor, bufanda, collar) y lugares (jardín, habitación, playa, nieve, arcoíris, espacio).
- **Hora y clima**: de noche tiene sueño, a la mañana saluda, el cielo cambia con la hora y, si elegís tu ciudad, se ve el clima de afuera (lluvia con paraguas, nieve, calor, frío, tormenta). Usa open-meteo.com, gratis y sin claves.
- **Estilos**: dibujo animado, ilustración o foto. En ilustración y foto la mascota respira, parpadea, se duerme, se pone contenta y lleva accesorios.
- **Saludo al desbloquear** (versión completa): un mensajito corto como mucho cada 40 minutos.

## Enlace con el Tadi del ESP32

No hace falta cambiarle nada al ESP32: la app usa la ruta `/e` que ya tiene (la misma de su página web) y lo encuentra recorriendo tu WiFi. En `esp32/` está el código tal cual.
1. Cargale el código de siempre.
2. En la página de ajustes del ESP32 activá **"Mantener conectada (control desde el cel)"** y poné tu WiFi.
3. En la app: Teléfono → **Tadi del ESP32** → Buscar en mi WiFi (o escribí la dirección que muestra la pantallita).

El ESP32 manda el estado; lo que hacés en la app también le pasa a él (si estás fuera de casa, se lo pasa cuando volvés). Hay control remoto, pantalla en vivo y la temperatura y humedad de tu pieza.

## Qué hay en cada parte

| Archivo | Qué hace |
|---|---|
| `app/src/main/assets/www/pet.js` | Toda la lógica y el dibujo de los ojos, portados del .ino |
| `app/src/main/assets/www/gfx.js` | La pantallita 128x64 (mismas funciones que Adafruit_GFX) |
| `app/src/main/assets/www/sound.js` | Pitidos y canciones (el sintetizador), voz del celular |
| `app/src/main/assets/www/telefono.js` | Voz, mensajes, música, cámara, fotos y widget |
| `app/src/main/assets/www/ui.js` | Pantallas del celular |
| `app/src/main/java/.../MainActivity.java` | La app Android: internet, voz, micrófono |
| `app/src/main/java/.../Recordatorios.java` | Notificaciones aunque la app esté cerrada |
| `app/src/main/java/.../Notificaciones.java` | Se entera de mensajes y música |
| `app/src/main/java/.../Camara.java` | Cámara: caras y fotos |
| `app/src/main/java/.../TadiWidget.java` | El widget |

Para probar los cambios rápido sin compilar, abrí `app/src/main/assets/www/index.html` en Chrome de la compu.
