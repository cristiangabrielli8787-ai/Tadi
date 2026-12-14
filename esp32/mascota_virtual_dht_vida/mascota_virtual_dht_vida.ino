// MASCOTA VIRTUAL v5 + IA LOCAL (celular) - ESP32 + OLED SSD1306 + INMP441 + semaforo + buzzer + WiFi casa
// A=18 menu/siguiente  B=19 interactuar/elegir  BUZZ=25  R=26 Y=27 G=33  MIC INMP441 SD=35 SCK=14 WS=16
#include <soc/rtc_io_reg.h>
#include <soc/sens_reg.h>
#include <Wire.h>
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  #include <driver/i2s_std.h>
#else
  #include <driver/i2s.h>
#endif
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Preferences.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>            // para que la app del celular encuentre a Tadi sola en el WiFi
#include <WiFiClientSecure.h>
#include <time.h>
#include <esp_partition.h>
#include <time.h>

#define VSLOT 0x8000UL          // 32 KB por voz (unos 2,7 segundos): entran el doble de voces
#define VCAP (VSLOT - 64UL)    // audio maximo por voz
#define NVOZ 41                // 21 originales + 20 variantes con voz (ids 21 a 40)
struct VHead { unsigned long magic; unsigned long len; char txt[56]; };

#define OLED_ADDR 0x3C
#define PIN_SDA 21
#define PIN_SCL 22
#define BTN_A 18
#define BTN_B 19
#define BUZZ 25
#define PIN_TILT 32
#define PIN_SERVO 13        // servo de rotacion continua (senal)
#define PIN_IR 34           // sensor infrarrojo de obstaculo (OUT)
#define SERVO_GIRO_US 1700  // >1500 = gira en un sentido, <1500 = en el otro. Mas lejos de 1500 = mas rapido
#define SERVO_AZAR_MIN_MS 8000   // cada cuanto se mueve sola (minimo y maximo, en milisegundos)
#define SERVO_AZAR_MAX_MS 30000
#define SERVO_CONTINUO 0   // 0 = servo comun de 180 grados (se mueve de un lado al otro y vuelve) | 1 = servo de rotacion continua
#define SERVO_AMPL_US 320  // solo servo comun: cuanto se mueve a cada lado del centro (mas = mas angulo)
#define SERVO_SUAVE_MS 160   // solo servo comun: mas alto = movimientos mas suaves y lentos
#define SERVO_VMAX 0.85f      // velocidad maxima (microsegundos de pulso por milisegundo). Mas bajo = mas lento
#define SERVO_SENTIDO 1      // 1 o -1: invierte hacia que lado mira el servo cuando los ojos miran a un lado
#define SERVO_CH 4          // canal LEDC del servo (solo core 2.x)
#define DUTY_MAX 28    // fuerza de los pitidos (1 a 128). Mas bajo = pitidos mas suaves
#define PICO_VOZ 118    // fuerza de la voz (1 a 120). Mas alto = voz mas fuerte
#define LED_R 26
#define LED_Y 27
#define LED_G 33
#define PIN_MIC 35          // SD del microfono INMP441
#define PIN_SCK 14
#define PIN_WS 16
#define PIN_DHT 23          // sensor de temperatura y humedad KY-015 / DHT11 (senal)
#define AMB_CALOR 29        // desde estos grados tiene calor
#define AMB_FRIO 15         // desde estos grados para abajo tiene frio
#define AMB_HUMEDO 75       // % de humedad
#define AMB_SECO 30

// Umbrales del microfono (se ajustan en Ver estado -> pagina Sonido)
int uVoz = 500, uBeat = 700, uAp = 8000, uSusto = 40000;
#define UMB_VOZ uVoz
#define UMB_BEAT uBeat
#define UMB_APLAUSO uAp
#define UMB_SUSTO uSusto

#define C_W SSD1306_WHITE
#define C_B SSD1306_BLACK
#define C_I SSD1306_INVERSE

Adafruit_SSD1306 d(128, 64, &Wire, -1);
Preferences pref;

enum Mood { M_NORMAL, M_SLEEPY, M_SLEEPING, M_HUNGRY, M_ATTENTION, M_ANGRY, M_HAPPY, M_EATING, M_SURPRISED, M_LISTEN, M_NOISE, M_DANCE, M_SICK };
enum Pantalla { P_OJOS, P_MENU, P_ESTADO, P_CARACTER, P_SONIDO, P_LOGROS, P_METAS, P_TAMA };
enum Tipo { T_DORMILONA, T_GLOTONA, T_MIMOSA, T_GRUNONA };

// ---------- estado ----------
int tipo = 0;
float comida = 70, energia = 80, animo = 70, enojo = 0, atencion = 60, afecto = 0;
float mH = 1, mE = 1, mA = 1, mEnojo = 1, mCar = 1;
bool dormida = false;
int recDino = 0;
char nombre[12] = "";
char duenio[12] = "";                 // nombre de quien la cuida
int racha = 0, ultDia = 0, diaMeta = 0, cumples = 0;
int mDia[3] = { 0, 0, 0 };            // metas de hoy: comidas, mimos, juegos
bool metaOk = false;
float miraS = 0, miraT = 0;           // ojos que siguen el dedo
// ---- personalizacion (se cambia desde la pagina WiFi) ----
int ojoTipo = 0;     // 0 redond,1 cuad,2 circ,3 kawaii,4 alto,5 ancho,6 pestanas,7 corazon,8 robot,9 ciclope,10 estrella
int ojoTam = 1, ojoSep = 1, parpadeo = 1, guinoFreq = 1;
int lucesAnimo[4] = { 3, 3, 2, 1 };   // normal, feliz, hambre, enojo: 0 apag,1 roja,2 amar,3 verde
int volPct = 70;
bool pitidos = false, sonMusica = false, musicaOn = true;   // pitidos de avisos (apagados) / musica (siempre suena)
int volumen = 2, voz = 0, sensib = 1, dificultad = 1, dificJuegos = 1;
bool silencioNoche = false, horarioOn = false, modoFiesta = false;
int dormirDesde = 23, dormirHasta = 7;
char saludo[13] = "";
bool horaOk = false;
unsigned long milBase = 0, winkFin = 0;
int minBase = 0;
// ---- cuidado, edad y extras ----
unsigned long edadMin = 0, regaloMin = 0;
int edadSeg = 0, etapa = 0;            // etapa 0 bebe, 1 joven, 2 adulta
int cacas = 0;
unsigned long tCaca = 0;
float malestar = 0;
bool enferma = false;
// ---- estilo Tamagotchi: peso, higiene, disciplina y luz ----
#define PESO_MIN 3.0f
float peso = 5, higiene = 100, disciplina = 0;
int dosis = 0;                          // dosis de medicina que faltan para curarse
bool luzApagada = false, alertaOn = false;
bool capricho = false;                  // se porto mal (llamado falso o no quiso comer): se la puede retar
unsigned long caprichoFin = 0;
int cnt[6] = { 0, 0, 0, 0, 0, 0 };      // comidas, caricias, juegos, limpiezas, curas, secretos
byte logros = 0;
int secreto = 2;                        // ritmo del aplauso secreto (3 bits)
unsigned long apT[6] = { 0, 0, 0, 0, 0, 0 }, tEnsena = 0;
int fraseFreq = 1;
char frases[10][17];   // normal, hambre, sueno, feliz, enojo, solita, enferma, lluvia, calor, frio
char penBuf[17] = "";
unsigned long tPens = 0, penFin = 0, tReconoce = 0;
// ---- WiFi de casa (solo para poner la hora) ----
char wifiSsid[33] = "", wifiPass[64] = "";
int tzHoras = -3;
bool wifiNuevo = false, wifiSiempre = false, climaOn = true, wifiOn = false;
char latS[10] = "-34.60", lonS[10] = "-58.38";
int climaT = 99;                        // 99 = sin dato
byte climaEst = 0;                      // 0 normal, 1 lluvia, 2 calor, 3 frio
// ---- sensor de temperatura y humedad ----
float ambT = 0;
int ambH = 0;
bool ambOk = false, dhtOn = true;
byte climaNet = 0;                      // clima de internet
void aplicarClima() {
  if (ambOk && ambT >= AMB_CALOR) climaEst = 2;
  else if (ambOk && ambT <= AMB_FRIO) climaEst = 3;
  else if (!climaOn) climaEst = 0;
  else climaEst = (ambOk && climaNet != 1) ? 0 : climaNet;
}
void dhtTick(unsigned long now);
char gKey[100] = "", gMod[40] = "gemini-3.1-flash-lite";   // IA Gemini
bool gVoz = true;
char qKey[100] = "";           // IA GROQ: clave
char qMod[48] = "openai/gpt-oss-20b";
bool iaGroq = false;
bool cerebroOn = false;         // la IA decide el comportamiento de la mascota
bool iaCer = false;
String iaSisCer = "";
unsigned long tCer = 0;
byte cerFallos = 0;
char gTts[48] = "gemini-3.8-flash-lite-tts", gVc[16] = "Kore";
String iaTxt = "";
unsigned int iaPos = 0;
unsigned long iaUlt = 0;
int rMin[4] = { -1, -1, -1, -1 }, rTipo[4] = { 0, 0, 0, 0 };   // recordatorios
void guardar();
void actualizarStats();
bool servoOn = true, irOn = true;   // se activan o apagan desde la pagina web (Servo e IR)
void servoStop();
void servoTick(unsigned long now, Mood m);
void teclaVoz();
void jugarSola();
void vozTick(unsigned long now, Mood m);
// ---- vida de los ojos (cuando nadie la toca) ----
int vida = 1;                       // 0 quieta, 1 normal, 2 mucha
unsigned long tInter = 0, idleIni = 0, idleFin = 0, idleProx = 0;
byte idleAct = 0;                   // 0 nada,1 mira,2 bizca,3 gira,4 sospecha,5 bosteza,6 aburrida,7 doble parpadeo
int idleGX = 0, idleGY = 0;
byte escId = 0;
unsigned long escIni = 0, escFin = 0;
// ======================= VIDA PROPIA (v6) =======================
// humor de fondo, habitos, deseos, suenos, balbuceo, diario, mirada, cerebro IA en otra tarea
#define VIDA_PRUEBA 0            // 1 = tiempos cortos para probar rapido (deseos cada ~1 min)
#if VIDA_PRUEBA
  #define V_DESEO_MIN 40000L
  #define V_DESEO_MAX 80000L
  #define V_DESEO_ESPERA 60000UL
  #define V_OFENDIDA 60000UL
  #define V_VISITA_OCIO 60000UL
  #define V_HIST_MIN 1
  #define V_HIST_MAX 2
#else
  #define V_DESEO_MIN 1200000L       // pide cosas cada 20 a 40 minutos
  #define V_DESEO_MAX 2400000L
  #define V_DESEO_ESPERA 240000UL
  #define V_OFENDIDA 300000UL
  #define V_VISITA_OCIO 1200000UL
  #define V_HIST_MIN 3
  #define V_HIST_MAX 4
#endif
float humor = 0;                 // -1 de malas ... +1 con pilas. Cambia de a poco, durante horas
int humorEst = 0;
signed char humorAviso = 0;
unsigned long humorAvisoT = 0;
byte histHora[24];               // en que horas del dia la tocan (aprende su rutina)
unsigned long histT = 0, visProx = 0, preProx = 0;
bool esperaVisita = false, vidaToque = false;
byte visN = 0;
int visHoraRef = -1;
float habit = 0;                 // habituacion: sube con cada caricia, baja con el tiempo
unsigned long tUltCar = 0;
byte deseo = 0;                  // 0 nada, 1 jugar, 2 mimos, 3 que le hablen o canten
int deseoSnap = 0;
unsigned long deseoProx = 0, deseoLim = 0, deseoRec = 0, ofendidaFin = 0;
bool ofendida = false;
int ofSide = 1;
float gzX = 0, gzY = 0, gzTX = 0, gzTY = 0, gzAmt = 0, sacX = 0, sacY = 0, sacTX = 0, sacTY = 0;
unsigned long gzFin = 0, sacProx = 0, transFin = 0, suenoFin = 0, suenoProx = 0;
byte suenoTipo = 0;
bool hablando = false, balbSuena = false;
char balbTxt[26];
byte balbPos = 0, balbLen = 0;
unsigned long balbNext = 0;
byte secAct[6];
unsigned int secMs[6];
byte secN = 0, secI = 0;
unsigned long secProx = 0, secVence = 0, secT0 = 0;
#define DIA_N 5
char diaTxt[DIA_N][40];
unsigned long diaT[DIA_N];
byte diaPos = 0;
volatile bool cerOcupado = false, cerListo = false, cerOk = false;   // cerebro IA corriendo en otra tarea
String cerRes = "", cerQ = "";
unsigned long cerIni = 0;
TaskHandle_t cerTaskH = NULL;
bool aun(unsigned long now, unsigned long t) { return t != 0 && (long)(now - t) < 0; }
bool listo(unsigned long now, unsigned long t) { return t == 0 || (long)(now - t) >= 0; }
byte relojMin = 15;                    // minutos sin usarla para pasar a modo inactivo (se cambia desde la web)
bool relojAuto = true;                 // modo inactivo automatico si/no
const byte RELOJ_OPC[7] = { 1, 2, 5, 10, 15, 30, 60 };
#define RELOJ_ESPERA_MS ((unsigned long)relojMin * 60000UL)
#define RELOJ_PAG_MS 6000UL           // cada cuanto cambia entre las dos pantallas
bool relojModo = false;
unsigned long tUso = 0;                // ultima vez que alguien la uso de verdad (botones, toque, mano, web, aplauso)
unsigned long relojT0 = 0, relojIni = 0, relojProx = 0;
#define RELOJ_BRILLO 90                // brillo en modo reloj (0-255). Si se ve poco, subilo
void relojBrillo(bool tenue) { d.ssd1306_command(0x81); d.ssd1306_command(tenue ? RELOJ_BRILLO : 0xCF); }   // 0xCF = brillo normal
void luz(bool r, bool y, bool g);
void relojSalir() { relojModo = false; relojBrillo(false); relojProx = millis() + RELOJ_ESPERA_MS; }
void relojManual() {                    // desde el menu: pasa a reloj/temperatura ya
  relojModo = true; relojT0 = tUso; relojIni = millis();
  relojBrillo(true); luz(0, 0, 0); servoStop();
}
// ---- alarma: melodia a eleccion + dice la hora y la temperatura ----
bool alOn = false, alHabla = true, alSuena = false;
int alMin = 420;                       // hora de la alarma en minutos (420 = 07:00)
byte alDias = 0, alMel = 0;            // dias (0 todos, 1 lun-vie, 2 fin de semana) y melodia (0..7)
unsigned long alIni = 0, alT0 = 0;
byte alDiTry = 0, alSelG = 0;
bool alMusG = false, alNocheG = false;
int alVolG = 70, alUltMin = -1;
void alarmaIniciar();
void alarmaParar(bool usuario);
void dibujarAlarma(unsigned long now);
unsigned long headNoFin = 0;
void cabezaNo() { headNoFin = millis() + 1000UL; }   // sacude la cabeza 1 s
void vMirar(int x, int y, unsigned long ms) { gzTX = x; gzTY = y; gzFin = millis() + ms; }
void vidaRegistrar();
void vidaMirada(unsigned long now);
void balbucear(const char* tx);
void decir(const char* tx, unsigned long ms);
String vidaContexto();
void diario(const char* t);
float habitFactor(bool &basta);
void vidaDespertar();
void vidaGuardar();
void vidaStats();
void interaccion() { tInter = millis(); idleAct = 0; escId = 0; vidaRegistrar(); }
Pantalla pantalla = P_OJOS;
int menuId = 0, sel = 0;
unsigned long tStats = 0, tGuardar = 0, tMenu = 0;
Mood animMood = M_NORMAL;
unsigned long animFin = 0;

// ---------- sonido ----------
int ruidoBase = 0, vol = 0, picoSnd = 0;
float env = 0, envL = 0, volMed = 0;
unsigned long tMute = 0;
unsigned long tBeat = 0, tUltBeat = 0, tBaile = 0, tLuzBeat = 0;
unsigned long beats[6] = {0, 0, 0, 0, 0, 0};
int bi = 0, luzPaso = 0;
bool baile = false, bailaManual = false;
float pulso = 0;
int nAp = 0;
unsigned long tUltAp = 0, tEdge = 0, tVoz = 0, tFuerte = 0, tEscucha = 0, tRuido = 0;
bool enAp = false, esperaPico = false;
float picoClap = 0;

// ---------- notas musicales ----------
struct Nota { float x, y, vx, vy; bool on; byte t; };
Nota notas[6];

// ---------- utilidades ----------
float c100(float v) { return v < 0 ? 0 : (v > 100 ? 100 : v); }
void limAfe() { if (afecto > 100) afecto = 100; if (afecto < -100) afecto = -100; }
bool antes(unsigned long now, unsigned long t) { return (long)(now - t) < 0; }
int afe() { return afecto >= 40 ? 1 : (afecto <= -40 ? -1 : 0); }
const char* etapaNombre() { return etapa == 0 ? "Bebe" : (etapa == 1 ? "Joven" : "Adulta"); }
bool regaloListo() { return edadMin - regaloMin >= (regaloMin == 0 ? 60UL : 1440UL); }
void defaultFrases() {
  strcpy(frases[0], "Hola!");
  strcpy(frases[1], "Tengo hambre");
  strcpy(frases[2], "Tengo sueno");
  strcpy(frases[3], "Estoy feliz!");
  strcpy(frases[4], "Estoy enojada");
  strcpy(frases[5], "Estoy solita");
  strcpy(frases[6], "Me siento mal");
  strcpy(frases[7], "Esta lloviendo");
  strcpy(frases[8], "Que calor!");
  strcpy(frases[9], "Brrr que frio");
}

// ---------- FRASES VARIADAS (no repite la ultima y elige entre varias) ----------
// Maximo 16 letras por frase, sin acentos ni enie. Se pueden agregar o quitar frases libremente.
#define NV(a) ((int)(sizeof(a) / sizeof((a)[0])))
const char* const V0[] = { "Que haces?", "Aqui estoy!", "Todo bien?", "Holaaa!", "Mira mira!", "Estoy aca", "Que onda?", "Me miras?" };
const char* const V1[] = { "Panza vacia...", "Quiero comer!", "Ruge mi panza", "Algo para picar?", "Tengo hambrita", "Me das comida?" };
const char* const V2[] = { "Que sueno...", "Ya bostezo...", "Quiero dormir", "Ojos pesados...", "Hora de siesta?", "Zzz... casi" };
const char* const V3[] = { "Soy feliz!", "Que dia genial!", "Me siento super", "Yupiii!", "Que alegria!", "Todo es lindo!" };
const char* const V4[] = { "Estoy furiosa!", "Grrr...", "Me enoje!", "No me hables", "Que bronca!", "Hmph!" };
const char* const V5[] = { "Estoy solita...", "Donde estas?", "Nadie me mima", "Ven a verme", "Me siento sola", "Hola? Hola?" };
const char* const V6[] = { "Me duele todo", "Necesito cura", "Ay, que mal...", "Estoy mareada", "Quiero mi cura" };
const char* const V7[] = { "Llueve!", "Plic plic plic", "Dia de lluvia", "Cae agua afuera", "Me mojo?" };
const char* const V8[] = { "Uf, que calor", "Me derrito...", "Hace calorcito", "Quiero helado!", "Que sofoco!" };
const char* const V9[] = { "Tengo frio...", "Uy, que frio!", "Quiero manta", "Me congelo!", "Brrr..." };
const char* const* const VAR_P[10] = { V0, V1, V2, V3, V4, V5, V6, V7, V8, V9 };
const byte VAR_N[10] = { NV(V0), NV(V1), NV(V2), NV(V3), NV(V4), NV(V5), NV(V6), NV(V7), NV(V8), NV(V9) };
// frases sueltas de situaciones puntuales
const char* const P_BASTA[]   = { "Ya basta!", "Para, para!", "Mucho mimo!", "Ya, ya, ya!", "Basta, che!" };
const char* const P_EXTRANE[] = { "Te extrane!", "Volviste!", "Cuanto tardaste!", "Te esperaba!", "Al fin viniste!" };
const char* const P_JUSTO[]   = { "Justo a tiempo!", "Llegaste!", "Te esperaba!", "Justo ahora!" };
const char* const P_PERDON[]  = { "Ya te perdone", "Ya paso...", "Hacemos paces", "Se me paso" };
const char* const P_PILAS[]   = { "Hoy tengo pilas!", "Estoy a full!", "Que energia hoy!", "Dia genial!" };
const char* const P_GANAS[]   = { "Hoy sin ganas", "Ando de malas", "Hoy me cuesta", "Quiero paz..." };
const char* const P_GRACIAS[] = { "Siii! Gracias!", "Eso queria!", "Sos lo mejor!", "Que lindo!", "Gracias gracias!" };
const char* const P_NICASO[]  = { "Hmph... ni caso", "Me ignoraste", "Bah, nada...", "Que mala onda", "Ya fue..." };
const char* const P_BUENDIA[] = { "Buen dia!", "Arriba, arriba!", "A despertar!", "Dia nuevo!" };
const char* const P_LINDODIA[]= { "Que lindo dia!", "Que clima lindo", "Hoy esta lindo", "Ahora si, bien" };
const char* const P_MAREADA[] = { "Uy, mareada!", "Todo da vueltas", "Cuidado, che!", "No tan fuerte!" };
const char* const P_MATE_FIN[] = { "Rico mate!", "Que rico mate!", "Gracias, amigo!", "Mate de amigos!" };
const char* const P_MATE_SOLA[] = { "Nadie quiere?", "Mas para mi!", "Mate solitario" };
const char* const P_SUCIA[]   = { "Estoy sucia...", "Quiero un ba\xA4o", "Huelo feo...", "Ba\xA4ito?" };
const char* const P_SOLO_X[]  = { "Cuentame algo!", "Que hacemos?", "Pss pss, hola", "Estoy pensando", "Quiero un mimo" };
byte ultVar[48];   // ultima frase usada de cada grupo (para no repetir seguida)
// elige una al azar distinta de la anterior; devuelve el indice (0..n-1)
int vozVarId(int id, int vi) { return (id >= 0 && id < 10 && vi >= 0 && vi < 2 && vi < VAR_N[id]) ? 21 + id * 2 + vi : -1; }
int eligeIdx(int clave, int n) {
  if (n <= 1) return 0;
  int r, u = (int)ultVar[clave] - 1;
  do { r = random(n); } while (r == u);
  ultVar[clave] = (byte)(r + 1);
  return r;
}
const char* eligeTx(int clave, const char* const* p, int n) { return p[eligeIdx(clave, n)]; }
#define ELIGE(clave, arr) eligeTx(clave, arr, NV(arr))
const char* tipoNombre() {
  switch (tipo) {
    case T_DORMILONA: return "Dormilona";
    case T_GLOTONA: return "Glotona";
    case T_MIMOSA: return "Mimosa";
    default: return "Gru\xA4ona";
  }
}
void calcularMults() {
  mH = mE = mA = mEnojo = mCar = 1;
  if (tipo == T_DORMILONA) mE = 1.6f;
  else if (tipo == T_GLOTONA) mH = 1.6f;
  else if (tipo == T_MIMOSA) mA = 1.6f;
  else { mEnojo = 1.6f; mCar = 0.6f; }
  float fd = (dificultad == 0) ? 0.6f : (dificultad == 2 ? 1.5f : 1.0f);
  mH *= fd; mE *= fd; mA *= fd;
}
void anim(Mood m, unsigned long ms) { animMood = m; animFin = millis() + ms; }
int horaActual() {
  if (!horaOk) return -1;
  unsigned long mins = (millis() - milBase) / 60000UL;
  return (int)(((unsigned long)minBase + mins) / 60 % 24);
}
bool esNoche() {
  if (!horarioOn) return false;
  int h = horaActual();
  if (h < 0 || dormirDesde == dormirHasta) return false;
  if (dormirDesde < dormirHasta) return h >= dormirDesde && h < dormirHasta;
  return h >= dormirDesde || h < dormirHasta;
}
int ci(int v, int lo, int hi);
int micNivel = 5;                    // sensibilidad manual del microfono: 1 (poca) a 10 (mucha)
void aplicarSens() {
  float f = (sensib == 0) ? 1.5f : (sensib == 2 ? 0.6f : 1.0f);
  static const float NIV[10] = { 4.0f, 3.0f, 2.2f, 1.5f, 1.0f, 0.7f, 0.5f, 0.35f, 0.24f, 0.16f };
  f *= NIV[ci(micNivel, 1, 10) - 1];
  uVoz = (int)(500 * f); uBeat = (int)(700 * f); uAp = (int)(8000 * f); uSusto = (int)(40000 * f);
}

// ---------- buzzer ----------
void buzzInit() {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BUZZ, 2000, 8);
#else
  ledcSetup(0, 2000, 8);
  ledcAttachPin(BUZZ, 0);
#endif
}
void dacRampa(int a, int b) {           // sube o baja suave: evita el "click" y el ruido final
  int paso = a < b ? 1 : -1;
  for (int v = a; v != b; v += paso) { dacWrite(BUZZ, v); delayMicroseconds(350); }
  dacWrite(BUZZ, b);
}

// ===== sintetizador de musica por DAC (suena a instrumento, no a buzzer) =====
#define SYN_HZ 20000
int8_t synTab[256];
volatile uint32_t synPh = 0, synInc = 0;
volatile int synEnv = 0, synG = 0;
volatile bool synRel = true, synAtk = false;
bool synEng = false, synOkTab = false;
unsigned long synUlt = 0;
hw_timer_t *synTm = NULL;
void IRAM_ATTR synISR() {
  synPh += synInc;
  int w = synTab[synPh >> 24];
  if (synRel) { synEnv -= 800; if (synEnv < 0) synEnv = 0; }
  else if (synAtk) { synEnv += 1800; if (synEnv >= 65535) { synEnv = 65535; synAtk = false; } }
  else if (synEnv > 22000) synEnv -= synEnv >> 11;
  int x = ((w * (synEnv >> 8)) >> 8) * synG / 150;
  SET_PERI_REG_BITS(RTC_IO_PAD_DAC1_REG, RTC_IO_PDAC1_DAC, 128 + x, RTC_IO_PDAC1_DAC_S);
}
void synStop() {
  if (!synEng) return;
  synRel = true;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  timerEnd(synTm);
#else
  timerEnd(synTm);
#endif
  synTm = NULL;
  dacRampa(128, 0);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BUZZ, 2000, 8);
#else
  ledcAttachPin(BUZZ, 0);
#endif
  synEng = false;
}
void synNota(int f, int pct) {
  if (!synOkTab) {
    for (int i = 0; i < 256; i++) {
      float a = 6.2831853f * i / 256.0f;
      float v = sinf(a) + 0.45f * sinf(2 * a) + 0.2f * sinf(3 * a) + 0.1f * sinf(4 * a);
      synTab[i] = (int8_t)(v * 127.0f / 1.6f);
    }
    synOkTab = true;
  }
  if (!synEng) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    ledcDetach(BUZZ);
#else
    ledcDetachPin(BUZZ);
#endif
    dacWrite(BUZZ, 0);
    dacRampa(0, 128);
    synRel = true; synEnv = 0; synG = 0;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    synTm = timerBegin(1000000);
    timerAttachInterrupt(synTm, &synISR);
    timerAlarm(synTm, 1000000 / SYN_HZ, true, 0);
#else
    synTm = timerBegin(0, 80, true);
    timerAttachInterrupt(synTm, &synISR, true);
    timerAlarmWrite(synTm, 1000000 / SYN_HZ, true);
    timerAlarmEnable(synTm);
#endif
    synEng = true;
  }
  synG = ((volPct * (200 - volPct)) / 100) * pct / 100;
  synInc = (uint32_t)((float)f * (4294967296.0f / SYN_HZ));
  synAtk = true;
  synRel = false;
}
void synServicio() {
  if (synEng && synRel && millis() - synUlt > 600) synStop();
}
void tonoOn(int f) {
  if (volPct == 0 || (silencioNoche && esNoche())) return;
  if (!pitidos && !(sonMusica && musicaOn)) return;
  if (voz == 1) f = f * 3 / 2;
  else if (voz == 2) { f = f / 2; if (f < 80) f = 80; }
  else if (voz == 3) f = (f / 120) * 120 + 60;
  synNota(f, (sonMusica && musicaOn) ? 100 : 50);
  return;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteTone(BUZZ, f);
  if (volPct < 100) ledcWrite(BUZZ, 1 + (volPct * volPct * (DUTY_MAX - 1)) / 10000);
#else
  ledcWriteTone(0, f);
  if (volPct < 100) ledcWrite(0, 1 + (volPct * volPct * (DUTY_MAX - 1)) / 10000);
#endif
}
void tonoOff() {
  if (synEng) { synRel = true; synUlt = millis(); tMute = millis() + 350; return; }
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteTone(BUZZ, 0);
#else
  ledcWriteTone(0, 0);
#endif
  tMute = millis() + 350;
}
void tono(int f, int ms) { tonoOn(f); delay(ms); tonoOff(); }
int vf(int f) { return f * (94 + (int)random(13)) / 100; }   // cada pitido suena un poco distinto
void sndFeliz() { tono(vf(1200), 60); tono(vf(1600), 60); tono(vf(2000), 90); }
void sndComer() { for (int i = 0; i < 3; i++) { tono(600, 40); delay(40); } }
void sndHambre() { tono(vf(300), 150); delay(50); tono(vf(250), 200); }
void sndAtencion() { for (int i = 0; i < 4; i++) { tono(vf(1800), 50); tono(vf(2200), 50); } }
void sndEnojo() { tono(vf(220), 120); tono(vf(180), 150); }
void sndNo() { tono(vf(300), 100); tono(vf(200), 200); }
void sndDespertar() { for (int f = 400; f <= 900; f += 100) tono(f, 40); }
void sndSueno() { for (int f = 800; f >= 300; f -= 100) tono(vf(f), 60); }
void sndClick() { tono(2500, 10); }
void sndEy() { tono(vf(1500), 40); tono(vf(2300), 60); }

// ---------- semaforo ----------
void luz(bool r, bool y, bool g) {
  digitalWrite(LED_R, r ? HIGH : LOW);
  digitalWrite(LED_Y, y ? HIGH : LOW);
  digitalWrite(LED_G, g ? HIGH : LOW);
}
void luzColor(int c, bool on) { luz(on && c == 1, on && c == 2, on && c == 3); }
void semaforoEstado(Mood m, unsigned long now) {
  switch (m) {
    case M_DANCE: {
      if (antes(now, tLuzBeat)) { int p = luzPaso % 3; luz(p == 0, p == 1, p == 2); }
      else luz(0, 0, 0);
      break;
    }
    case M_LISTEN: luz(envL > UMB_VOZ * 4, envL > UMB_VOZ * 2, envL > UMB_VOZ); break;
    case M_NOISE: luz(1, 0, 0); break;
    case M_ANGRY: luzColor(lucesAnimo[3], ((now / 300) % 2) == 1); break;
    case M_HUNGRY: luzColor(lucesAnimo[2], true); break;
    case M_ATTENTION: luz(0, ((now / 400) % 2) == 1, 0); break;
    case M_SLEEPING: case M_SLEEPY: luz(0, 0, 0); break;
    case M_SURPRISED: luz(1, 1, 1); break;
    case M_SICK: luz(0, ((now / 700) % 2) == 1, 0); break;
    case M_HAPPY: case M_EATING: luzColor(lucesAnimo[1], true); break;
    default: luzColor(lucesAnimo[0], true); break;
  }
}

// ---------- notas ----------
void spawnNota() {
  for (int i = 0; i < 6; i++) {
    if (!notas[i].on) {
      int z = random(3);
      notas[i].x = (z == 0) ? random(3, 12) : (z == 1 ? random(58, 68) : random(114, 122));
      notas[i].y = random(44, 54);
      notas[i].vx = (random(-5, 6)) / 10.0f;
      notas[i].vy = -(0.8f + random(0, 8) / 10.0f);
      notas[i].t = random(2);
      notas[i].on = true;
      return;
    }
  }
}
void dibujarNotas() {
  for (int i = 0; i < 6; i++) {
    if (!notas[i].on) continue;
    notas[i].x += notas[i].vx;
    notas[i].y += notas[i].vy;
    if (notas[i].y < -8 || notas[i].x < 0 || notas[i].x > 122) { notas[i].on = false; continue; }
    int x = (int)notas[i].x, y = (int)notas[i].y;
    d.fillCircle(x, y, 2, C_I);
    d.drawFastVLine(x + 2, y - 7, 7, C_I);
    if (notas[i].t == 0) {
      d.drawLine(x + 2, y - 7, x + 5, y - 4, C_I);
    } else {
      d.fillCircle(x + 6, y + 1, 2, C_I);
      d.drawFastVLine(x + 8, y - 6, 7, C_I);
      d.drawFastHLine(x + 2, y - 7, 7, C_I);
    }
  }
}

// ---------- texto ----------
void textoCentro(const char* s, int y, int sz) {
  d.setTextSize(sz);
  int w = strlen(s) * 6 * sz;
  d.setCursor((128 - w) / 2, y);
  d.print(s);
}
void msg(const char* a, const char* b, int ms) {
  d.clearDisplay();
  d.setTextColor(C_W);
  textoCentro(a, 18, strlen(a) <= 10 ? 2 : 1);
  textoCentro(b, 42, 1);
  d.display();
  delay(ms);
}

// ---------- ojos ----------
int esc(int v) {
  int k = (ojoTam == 0 ? 80 : (ojoTam == 2 ? 115 : 100));
  k = k * (etapa == 0 ? 118 : (etapa == 2 ? 94 : 100)) / 100;
  if (k > 130) k = 130;
  return v * k / 100;
}
void ojoLleno(int cx, int cy, int h) {
  int w = 34, hh = h;
  if (ojoTipo == 4) { w = 24; hh = h * 12 / 10; }
  else if (ojoTipo == 5) { w = 40; hh = h * 7 / 10; }
  else if (ojoTipo == 9) { w = 46; }
  w = esc(w);
  if (h >= 10) hh = esc(hh); else hh = h;
  if (hh < 10) { d.fillRoundRect(cx - w / 2, cy - hh / 2, w, hh, 1, C_W); return; }
  int x = cx - w / 2, y = cy - hh / 2;
  int mn = (w < hh ? w : hh) / 2;
  switch (ojoTipo) {
    case 1: d.fillRoundRect(x, y, w, hh, 2, C_W); break;
    case 2: case 4: case 5: d.fillRoundRect(x, y, w, hh, mn, C_W); break;
    case 3: d.fillRoundRect(x, y, w, hh, mn < 14 ? mn : 14, C_W); break;
    case 6:
      d.fillRoundRect(x, y, w, hh, 8, C_W);
      d.drawLine(x + 2, y, x - 2, y - 4, C_W);
      d.drawLine(cx, y, cx, y - 5, C_W);
      d.drawLine(x + w - 2, y, x + w + 2, y - 4, C_W);
      break;
    case 7: {
      int s = w / 2, rc = s * 6 / 10 + 1;
      d.fillCircle(cx - s / 2, cy - s * 3 / 10, rc, C_W);
      d.fillCircle(cx + s / 2, cy - s * 3 / 10, rc, C_W);
      d.fillTriangle(cx - s, cy - s / 10, cx + s, cy - s / 10, cx, cy + s, C_W);
      break;
    }
    case 8:
      d.fillRect(x, y, w, hh, C_W);
      d.fillRect(x, y, 3, 3, C_B); d.fillRect(x + w - 3, y, 3, 3, C_B);
      d.fillRect(x, y + hh - 3, 3, 3, C_B); d.fillRect(x + w - 3, y + hh - 3, 3, 3, C_B);
      break;
    case 9: d.fillRoundRect(x, y, w, hh, mn < 12 ? mn : 12, C_W); break;
    case 10: {
      int s = mn;
      d.fillTriangle(cx, cy - s, cx - s * 9 / 10, cy + s / 2, cx + s * 9 / 10, cy + s / 2, C_W);
      d.fillTriangle(cx, cy + s, cx - s * 9 / 10, cy - s / 2, cx + s * 9 / 10, cy - s / 2, C_W);
      break;
    }
    default: d.fillRoundRect(x, y, w, hh, 8, C_W); break;
  }
}
void pupila(int cx, int cy, int r) {
  if (ojoTipo == 7 || ojoTipo == 10) return;
  r = esc(r);
  if (etapa == 0) r += 1;
  if (ojoTipo == 9) r = r * 14 / 10;
  if (ojoTipo == 8) { d.fillRect(cx - r, cy - r, r * 2, r * 2, C_B); return; }
  if (ojoTipo == 3) {
    r += 2;
    d.fillCircle(cx, cy, r, C_B);
    if (r >= 6) d.fillCircle(cx - r / 3, cy - r / 3, r / 4 + 1, C_W);
    return;
  }
  d.fillCircle(cx, cy, r, C_B);
}
void arco(int cx, int cy) { int rr = esc(15); d.fillCircle(cx, cy + 4, rr, C_W); d.fillCircle(cx, cy + 12, rr, C_B); }
void ojoSorpresa(int cx, int cy) {
  if (ojoTipo == 10) {
    d.fillCircle(cx, cy, esc(17), C_W); d.fillCircle(cx, cy, esc(13), C_B);
    d.fillCircle(cx, cy, esc(9), C_W); d.fillCircle(cx, cy, esc(5), C_B); d.fillCircle(cx, cy, esc(2), C_W);
  } else {
    d.fillCircle(cx, cy, esc(17), C_W);
    d.fillCircle(cx, cy, esc(4), C_B);
  }
}

void dibujarExtras(unsigned long now, Mood m) {
  if (higiene < 30 && !dormida) {               // sucia: olorcito y una mosca
    for (int k = 0; k < 2; k++) {
      int x = 4 + k * 118;
      for (int j = 0; j < 4; j++) d.drawPixel(x + (int)(((now / 200) + j) % 2), 46 - j * 4 - (int)((now / 150) % 4), C_W);
    }
    int fx = 64 + (int)(44 * cosf(now / 420.0f)), fy = 14 + (int)(6 * sinf(now / 230.0f));
    d.fillCircle(fx, fy, 1, C_W); d.drawPixel(fx - 1, fy - 2, C_W); d.drawPixel(fx + 1, fy - 2, C_W);
  }
  if (alertaOn && ((now / 500) % 2)) {          // icono de atencion
    d.fillRoundRect(102, 0, 11, 11, 2, C_W);
    d.fillRect(106, 2, 3, 5, C_B); d.fillRect(106, 8, 3, 2, C_B);
  }
  for (int i = 0; i < cacas; i++) {
    int x = 1 + i * 10;
    d.fillRoundRect(x, 6, 8, 3, 1, C_W);
    d.fillRoundRect(x + 1, 3, 6, 3, 1, C_W);
    d.fillRect(x + 3, 0, 2, 3, C_W);
  }
  if (!dormida && regaloListo() && ((now / 600) % 2)) {
    d.fillRect(116, 4, 11, 7, C_W);
    d.drawFastVLine(121, 4, 7, C_B);
    d.drawFastHLine(116, 6, 11, C_B);
    d.drawLine(121, 4, 118, 1, C_W); d.drawLine(122, 4, 125, 1, C_W);
  }
  if (climaEst == 1 && !dormida) {
    for (int k = 0; k < 4; k++) {
      int x = 40 + k * 22 + ((k & 1) ? 5 : 0);
      int y = (int)((now / 55 + k * 9) % 14);
      d.drawFastVLine(x, y, 3, C_W);
    }
  }
  if (climaEst == 2 && !dormida && m == M_NORMAL) {
    int y = 22 + (int)((now / 350) % 8);
    d.fillCircle(124, y, 1, C_W); d.drawPixel(124, y - 2, C_W);
  }
  if (penFin != 0 && antes(now, penFin) && penBuf[0]) {
    int w = strlen(penBuf) * 6 + 8;
    int x = (128 - w) / 2;
    d.fillRoundRect(x, 53, w, 11, 4, C_W);
    d.setTextColor(C_B); d.setTextSize(1);
    d.setCursor(x + 4, 55); d.print(penBuf);
    d.setTextColor(C_W);
  }
}

// ---------- escenas estilo EMO: los ojos se transforman ----------
void escena(byte id, unsigned long ms) {
  escId = id; escIni = millis(); escFin = escIni + ms;
  const char* tx = NULL;
  if (id == 9) tx = "Hic!";
  else if (id == 10) tx = "Achu!";
  else if (id == 11) tx = "Jajaja!";
  else if (id == 12) tx = "Se me ocurrio!";
  else if (id == 13) tx = "Buen dia!";
  else if (id == 14) tx = "Feliz cumple!";
  if (tx) { strncpy(penBuf, tx, 16); penBuf[16] = 0; penFin = escFin; }
}
void corazon(int cx, int cy, int s) {
  d.fillCircle(cx - s / 2, cy - s / 4, s / 2 + 1, C_W);
  d.fillCircle(cx + s / 2, cy - s / 4, s / 2 + 1, C_W);
  d.fillTriangle(cx - s - 1, cy - s / 8, cx + s + 1, cy - s / 8, cx, cy + s + 2, C_W);
}
void chispa(int cx, int cy, int r, float ang) {
  for (int k = 0; k < 4; k++) {
    float a = ang + k * 1.5708f;
    int tx = cx + (int)(r * cosf(a)), ty = cy + (int)(r * sinf(a));
    int px = (int)((r / 4.0f + 1) * cosf(a + 1.5708f)), py = (int)((r / 4.0f + 1) * sinf(a + 1.5708f));
    d.fillTriangle(tx, ty, cx + px, cy + py, cx - px, cy - py, C_W);
  }
}
void nota(int cx, int cy) {
  d.fillCircle(cx, cy + 7, 4, C_W);
  d.fillRect(cx + 3, cy - 9, 2, 17, C_W);
  d.fillTriangle(cx + 5, cy - 9, cx + 11, cy - 4, cx + 5, cy - 3, C_W);
}
void dibujarEscena(unsigned long now) {
  int t = (int)(now - escIni);
  int Lb = (ojoSep == 0) ? 40 : (ojoSep == 2 ? 26 : 32);
  int L = Lb, R = 128 - Lb, cy = 32;
  switch (escId) {
    case 1: {  // ojos de corazon latiendo
      int s = 12 + (int)(3 * sinf(t / 110.0f));
      corazon(L, cy - 2, s); corazon(R, cy - 2, s);
      break;
    }
    case 2: {  // estrellas brillantes
      int r = 16 + (int)(2 * sinf(t / 130.0f));
      chispa(L, cy, r, t / 400.0f); chispa(R, cy, r, -t / 400.0f);
      if ((t / 250) % 2) { d.drawPixel(L + 22, cy - 18, C_W); d.drawPixel(R - 22, cy - 18, C_W); d.drawPixel(64, cy + 20, C_W); }
      break;
    }
    case 3: {  // mareada: espirales
      for (int e2 = 0; e2 < 2; e2++) {
        int cx = e2 ? R : L;
        float dir = e2 ? -1.0f : 1.0f;
        for (int i = 0; i < 70; i++) {
          float th = i * 0.28f;
          float an = th * dir + t / 120.0f * dir;
          d.fillCircle(cx + (int)((1 + i * 0.2f) * cosf(an)), cy + (int)((1 + i * 0.2f) * sinf(an)), 1, C_W);
        }
      }
      break;
    }
    case 4: {  // ojos moneda
      d.setTextSize(2);
      for (int e2 = 0; e2 < 2; e2++) {
        int cx = e2 ? R : L;
        d.fillCircle(cx, cy, 16, C_W);
        d.drawCircle(cx, cy, 12, C_B);
        d.setTextColor(C_B); d.setCursor(cx - 5, cy - 7); d.print("$");
      }
      d.setTextColor(C_W); d.setTextSize(1);
      int gx = (t / 8) % 60 - 10;
      d.drawLine(L - 12 + gx / 4, cy - 14, L - 4 + gx / 4, cy - 6, C_B);
      break;
    }
    case 5: {  // anteojos de sol
      int dy = (t < 450) ? -(450 - t) / 12 : 0;
      d.fillRoundRect(L - 19, cy - 11 + dy, 38, 22, 6, C_W);
      d.fillRoundRect(R - 19, cy - 11 + dy, 38, 22, 6, C_W);
      d.fillRect(L + 18, cy - 8 + dy, R - L - 36, 3, C_W);
      d.drawLine(L - 19, cy - 6 + dy, 0, cy - 10 + dy, C_W);
      d.drawLine(R + 19, cy - 6 + dy, 127, cy - 10 + dy, C_W);
      d.drawLine(L - 10, cy + 7 + dy, L - 2, cy - 7 + dy, C_B); d.drawLine(L - 7, cy + 7 + dy, L + 1, cy - 7 + dy, C_B);
      d.drawLine(R - 10, cy + 7 + dy, R - 2, cy - 7 + dy, C_B); d.drawLine(R - 7, cy + 7 + dy, R + 1, cy - 7 + dy, C_B);
      break;
    }
    case 6: {  // notas musicales
      nota(L + (int)(3 * sinf(t / 200.0f)), cy - 2 + (int)(5 * sinf(t / 170.0f)));
      nota(R + (int)(3 * cosf(t / 200.0f)), cy - 2 + (int)(5 * cosf(t / 170.0f)));
      break;
    }
    case 7: {  // ojos X
      for (int o = -1; o <= 1; o++) {
        d.drawLine(L - 11 + o, cy - 11, L + 11 + o, cy + 11, C_W); d.drawLine(L - 11 + o, cy + 11, L + 11 + o, cy - 11, C_W);
        d.drawLine(R - 11 + o, cy - 11, R + 11 + o, cy + 11, C_W); d.drawLine(R - 11 + o, cy + 11, R + 11 + o, cy - 11, C_W);
      }
      break;
    }
    case 9: {  // hipo
      int j = ((t % 700) < 130) ? -6 : 0;
      ojoLleno(L, cy + j, 34); ojoLleno(R, cy + j, 34);
      pupila(L, cy + j, 6); pupila(R, cy + j, 6);
      break;
    }
    case 10: {  // estornudo
      if (t < 1100) {
        int sh = (t > 800) ? (int)random(-2, 3) : 0;
        for (int o = -1; o <= 1; o++) {
          d.drawLine(L - 10 + sh, cy - 11 + o, L + 8 + sh, cy + o, C_W); d.drawLine(L + 8 + sh, cy + o, L - 10 + sh, cy + 11 + o, C_W);
          d.drawLine(R + 10 + sh, cy - 11 + o, R - 8 + sh, cy + o, C_W); d.drawLine(R - 8 + sh, cy + o, R + 10 + sh, cy + 11 + o, C_W);
        }
      } else {
        for (int k = 0; k < 6; k++) d.fillCircle(30 + k * 14 + (int)random(-3, 4), 44 + (int)random(0, 8) + (t - 1100) / 25, 1, C_W);
        ojoLleno(L, cy - 4, 20); ojoLleno(R, cy - 4, 20);
      }
      break;
    }
    case 11: {  // risa
      int dy2 = (int)(2 * sinf(t / 55.0f));
      arco(L, cy + dy2); arco(R, cy + dy2);
      d.fillCircle(L - 20, cy + 8 + (t / 60) % 10, 1, C_W);
      d.fillCircle(R + 20, cy + 8 + (t / 60) % 10, 1, C_W);
      break;
    }
    case 12: {  // idea
      ojoLleno(L, cy + 6, 30); ojoLleno(R, cy + 6, 30);
      pupila(L, cy + 1, 6); pupila(R, cy + 1, 6);
      d.fillCircle(64, 9, 6, C_W); d.fillRect(62, 14, 5, 4, C_W);
      if ((t / 180) % 2) {
        d.drawLine(64, 0, 64, 1, C_W); d.drawLine(55, 3, 57, 5, C_W); d.drawLine(73, 3, 71, 5, C_W);
        d.drawLine(53, 9, 56, 9, C_W); d.drawLine(72, 9, 75, 9, C_W);
      }
      break;
    }
    case 14: {  // cumpleanios: torta con velitas y confeti
      arco(L, cy - 10); arco(R, cy - 10);
      d.fillRect(36, 50, 56, 14, C_W);
      d.fillRect(36, 54, 56, 2, C_B);
      for (int k = 0; k < 3; k++) {
        int x = 48 + k * 16;
        d.fillRect(x, 43, 3, 7, C_W);
        d.fillCircle(x + 1, 40 - (((t / 130) + k) % 2), 2, C_W);
      }
      for (int i = 0; i < 10; i++) {
        int px = (i * 41 + t / 14) % 128, py = (t / 11 + i * 19) % 64;
        d.drawPixel(px, py, C_W); d.drawPixel(px + 1, py, C_W);
      }
      break;
    }
    case 13: {  // buen dia: sol
      d.fillCircle(64, 9, 5, C_W);
      for (int k = 0; k < 8; k++) {
        float a = k * 0.7854f + t / 500.0f;
        d.drawLine(64 + (int)(8 * cosf(a)), 9 + (int)(8 * sinf(a)), 64 + (int)(12 * cosf(a)), 9 + (int)(12 * sinf(a)), C_W);
      }
      arco(L, cy + 6); arco(R, cy + 6);
      break;
    }
    default: {  // triste con lagrima
      ojoLleno(L, cy + 2, 30); ojoLleno(R, cy + 2, 30);
      d.fillTriangle(L - 26, cy - 26, L + 26, cy - 26, L - 26, cy + 2, C_B);
      d.fillTriangle(R + 26, cy - 26, R - 26, cy - 26, R + 26, cy + 2, C_B);
      int ty = cy + 12 + (t / 45) % 22;
      d.fillCircle(L + 14, ty, 2, C_W); d.drawPixel(L + 14, ty - 3, C_W); d.drawPixel(L + 14, ty - 4, C_W);
      break;
    }
  }
}

void ceja(int cx, int yb, bool izq, int incl) {
  int xo = izq ? cx - 10 : cx + 10, xi = izq ? cx + 10 : cx - 10;
  int yo = yb + incl, yi = yb - incl;
  d.drawLine(xo, yo, xi, yi, C_W); d.drawLine(xo, yo + 1, xi, yi + 1, C_W);
}
void mejillas(int cx, int cy) {
  for (int dx = -9; dx <= 9; dx++)
    for (int dy = -3; dy <= 3; dy++)
      if ((dx * dx) * 9 + (dy * dy) * 81 <= 729 && (((dx + dy) & 1) == 0)) d.drawPixel(cx + dx, cy + dy, C_W);
}
void adornos(unsigned long now, Mood m, int L, int R, int cy) {
  if (dormida || m == M_SLEEPING || m == M_SLEEPY || m == M_DANCE || m == M_NOISE || m == M_EATING) return;
  int e = esc(18);
  int yb = cy - e - 6;
  int iL = 99, iR = 99, yL = yb, yR = yb;     // 99 = sin ceja
  if (m == M_NORMAL) {
    if (atencion < 35 && animo > 60) { iL = 3; iR = 0; yR = yb - 3; }       // mezcla: mimosa y contenta
    else if (animo > 75) { iL = iR = 0; yL = yR = yb - 2; }
    else if (animo < 30) { iL = iR = 4; }
    else if (enojo > 35) { iL = iR = -3; }
  } else if (m == M_HAPPY) { iL = iR = 0; yL = yR = cy - 20; }
  else if (m == M_SURPRISED) { iL = iR = 0; yL = yR = yb - 4; }
  else if (m == M_HUNGRY || m == M_SICK) { iL = iR = 4; }
  else if (m == M_ATTENTION || m == M_LISTEN) { iL = iR = 0; yL = yR = yb - 3; }
  else if (m == M_ANGRY) { iL = iR = -5; }
  bool rub = animo > 72 || m == M_HAPPY || (afecto > 30 && (now - tInter) < 6000UL);
  if (rub && m != M_ANGRY && m != M_SICK && m != M_SURPRISED) {
    if (ojoTipo == 9) { mejillas(L - 24, cy + 24); mejillas(L + 24, cy + 24); }
    else { mejillas(L - 4, cy + 25); mejillas(R + 4, cy + 25); }
  }
}
// ---------- boca (se dibuja entre y debajo de los ojos, sea cual sea el estilo de ojos) ----------
void boca(unsigned long now, Mood m, int mx, int my) {
  if (hablando && balbSuena && (m == M_NORMAL || m == M_ATTENTION || m == M_LISTEN || m == M_HUNGRY || m == M_SICK)) {
    d.fillRoundRect(mx - 5, my, 10, 3 + (int)((now / 70) % 4), 2, C_W);   // abre y cierra la boca al hablar
    return;
  }
  switch (m) {
    case M_NORMAL:
      if (enferma) { for (int i = -6; i < 6; i += 3) d.drawLine(mx + i, my + ((i / 3) % 2 ? 0 : 3), mx + i + 3, my + ((i / 3) % 2 ? 3 : 0), C_W); }
      else if (enojo > 60) { d.drawLine(mx - 6, my + 3, mx, my, C_W); d.drawLine(mx, my, mx + 6, my + 3, C_W); }
      else if (comida < 25) d.drawCircle(mx, my + 2, 3, C_W);
      else if (animo > 80) { for (int x = -6; x <= 6; x++) { int y = my + 3 - (x * x) / 14; d.drawPixel(mx + x, y, C_W); d.drawPixel(mx + x, y + 1, C_W); } }
      else d.fillRoundRect(mx - 6, my + 1, 12, 3, 1, C_W);
      break;
    case M_SLEEPY: d.drawCircle(mx, my + 2, 2 + (int)((now / 700) % 2), C_W); break;
    case M_SLEEPING: d.fillRoundRect(mx - 3, my + 1, 6, 2, 1, C_W); break;
    case M_HUNGRY: d.drawRoundRect(mx - 5, my - 1, 10, 7, 3, C_W); break;
    case M_ATTENTION:
      for (int x = -6; x <= 6; x++) { int y = my + 3 - (x * x) / 14; d.drawPixel(mx + x, y, C_W); d.drawPixel(mx + x, y + 1, C_W); }
      break;
    case M_ANGRY:
      d.drawLine(mx - 7, my + 4, mx - 3, my, C_W); d.drawLine(mx - 3, my, mx + 1, my + 4, C_W);
      d.drawLine(mx + 1, my + 4, mx + 4, my, C_W); d.drawLine(mx + 4, my, mx + 7, my + 4, C_W);
      break;
    case M_HAPPY: case M_DANCE:
      d.fillCircle(mx, my, 6, C_W);
      d.fillRect(mx - 7, my - 7, 15, 7, C_B);
      break;
    case M_EATING:
      if ((now / 200) % 2) { d.fillCircle(mx, my + 1, 5, C_W); d.fillRect(mx - 6, my - 5, 13, 5, C_B); }
      else d.fillRoundRect(mx - 6, my + 1, 12, 3, 1, C_W);
      break;
    case M_SURPRISED: d.fillRoundRect(mx - 6, my - 2, 12, 8, 3, C_W); break;
    case M_LISTEN: d.drawCircle(mx, my + 2, 3, C_W); break;
    case M_SICK:
      for (int i = -6; i < 6; i += 3) d.drawLine(mx + i, my + ((i / 3) % 2 ? 0 : 3), mx + i + 3, my + ((i / 3) % 2 ? 3 : 0), C_W);
      break;
    case M_NOISE:
      for (int i = -6; i < 6; i += 3) d.drawLine(mx + i, my + ((i / 3) % 2 ? 0 : 3), mx + i + 3, my + ((i / 3) % 2 ? 3 : 0), C_W);
      break;
  }
}
void dibujar(unsigned long now, Mood m) {
  static Mood mAnt = M_NORMAL;
  if (m != mAnt) { if (m != M_SLEEPING && mAnt != M_SLEEPING) transFin = now + 240UL; mAnt = m; }   // parpadeo al cambiar de animo
  if (m == M_NORMAL) vidaMirada(now);
  if (m == M_SLEEPING && luzApagada) {          // luz apagada: pantalla negra con zzz
    d.clearDisplay();
    int yo = (int)((now / 700) % 3) * 3;
    d.setTextColor(C_W); d.setTextSize(1);
    d.setCursor(58, 34 - yo); d.print("z");
    d.setCursor(66, 26 - yo); d.print("Z");
    d.display();
    return;
  }
  d.clearDisplay();
  if (escId) {
    if (m == M_NORMAL && !dormida && antes(now, escFin)) {
      dibujarEscena(now);
      dibujarNotas();
      dibujarExtras(now, m);
      d.display();
      return;
    }
    if (!antes(now, escFin)) escId = 0;
  }
  int dx = 0, dy = 0;
  if (m == M_NORMAL) dx = (int)(4 * sinf(now / 1400.0f)) + (climaEst == 3 ? (int)random(-1, 2) : 0);
  else if (m == M_ANGRY) dx = (int)random(-1, 2);
  else if (m == M_NOISE) dx = (int)random(-2, 3);
  else if (m == M_ATTENTION) dy = (int)(3 * sinf(now / 150.0f));
  else if (m == M_DANCE) { dx = (int)(8 * sinf(now / 260.0f)); dy = (int)(6 - 6 * pulso); pulso *= 0.8f; }
  else if (m == M_LISTEN) dy = -2;
  else if (m == M_SLEEPING) dy = 4;
  if (m == M_NORMAL) { dx = (int)(dx * (1.0f - gzAmt)); dy += (int)floorf(1.4f * sinf(now / 1900.0f) + 0.5f); }   // respira
  else if (m == M_SLEEPING) dy += (int)floorf(1.2f * sinf(now / 2700.0f) + 0.5f);
  int Lb = (ojoSep == 0) ? 40 : (ojoSep == 2 ? 26 : 32);
  int L = Lb + dx, R = 128 - Lb + dx, cy = 32 + dy;
  if (ojoTipo == 9) { L = 64 + dx; R = L; }
  int e = esc(18);
  int ew = (ojoTipo == 9) ? 26 : e;

  switch (m) {
    case M_NORMAL: {
      unsigned long per = (parpadeo == 0) ? 6500UL : (parpadeo == 2 ? 2500UL : 4200UL);
      bool pest = (now % per) < 140;
      bool gui = antes(now, winkFin) && !pest;
      int hL = pest ? 4 : 34, hR = gui ? 4 : hL;
      int sx = 0, pxL = 0, pxR = 0, pyL = 0, pyR = 0, cyR = cy, lid = 0;
      if (idleAct && antes(now, idleFin) && !pest) {
        float fr = (float)(now - idleIni) / (float)(idleFin - idleIni);
        if (fr < 0) fr = 0;
        if (fr > 1) fr = 1;
        float en = fr < 0.2f ? fr / 0.2f : (fr > 0.8f ? (1.0f - fr) / 0.2f : 1.0f);
        switch (idleAct) {
          case 1:  // mira para los costados
            sx = (int)(idleGX * en / 2); pxL = pxR = (int)(idleGX * en); pyL = pyR = (int)(idleGY * en); break;
          case 2:  // bizca
            pxL = (int)(7 * en); pxR = -pxL; break;
          case 3: {  // gira los ojos
            float an = fr * 12.5f;
            pxL = pxR = (int)(8 * cosf(an) * en); pyL = pyR = (int)(7 * sinf(an) * en); break;
          }
          case 4:  // sospecha: un ojo mas chico y levantado
            hR = 34 - (int)(18 * en); cyR = cy - (int)(4 * en); pxL = pxR = (int)(-5 * en); break;
          case 5: {  // bostezo
            int hh = 34 - (int)(30 * sinf(3.1416f * fr));
            hL = hR = hh; break;
          }
          case 6:  // aburrida: parpados caidos y mirada al costado
            lid = (int)((e + 3) * en); pxL = pxR = (int)(idleGX * en); pyL = pyR = (int)(3 * en); break;
          case 7:  // doble parpadeo
            if ((fr > 0.05f && fr < 0.3f) || (fr > 0.5f && fr < 0.75f)) hL = hR = 4;
            break;
          case 8: {  // cabeceo de sueno
            float nod = 0.5f + 0.5f * sinf(fr * 11.0f);
            lid = (int)((e + 3) * nod * en); pyL = pyR = (int)(4 * nod * en); break;
          }
          case 9:  // se estira
            hL = hR = 34 - (int)(20 * en); pyL = pyR = (int)(-3 * en); break;
          case 10:  // piensa: mira arriba a un costado
            pxL = pxR = (int)(-7 * en); pyL = pyR = (int)(-6 * en); sx = (int)(-2 * en); break;
        }
      }
      pxL += (int)(gzX + sacX); pxR += (int)(gzX + sacX);          // mirada dirigida + microsacadas
      pyL += (int)(gzY + sacY); pyR += (int)(gzY + sacY);
      sx += (int)(gzX / 3);
      miraS += (miraT - miraS) * 0.25f;
      pxL += (int)(miraS * 9); pxR += (int)(miraS * 9); sx += (int)(miraS * 4);
      pxL = constrain(pxL, -12, 12); pxR = constrain(pxR, -12, 12);
      pyL = constrain(pyL, -10, 10); pyR = constrain(pyR, -10, 10);
      ojoLleno(L + sx, cy, hL);
      ojoLleno(R + sx, cyR, hR);
      if (hL >= 14) pupila(L + sx + pxL, cy + pyL, 6);
      if (hR >= 14) pupila(R + sx + pxR, cyR + pyR, 6);
      if (lid > 0) {
        d.fillRect(L + sx - ew - 2, cy - e - 3, 2 * ew + 4, lid, C_B);
        d.fillRect(R + sx - ew - 2, cy - e - 3, 2 * ew + 4, lid, C_B);
      }
      break;
    }
    case M_SLEEPY: {
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 5, 5); pupila(R, cy + 5, 5);
      d.fillRect(L - ew - 2, cy - e - 3, 2 * ew + 4, e + 6, C_B);
      d.fillRect(R - ew - 2, cy - e - 3, 2 * ew + 4, e + 6, C_B);
      break;
    }
    case M_SLEEPING: {
      d.fillRoundRect(L - 15, cy, 30, 4, 2, C_W);
      d.fillRoundRect(R - 15, cy, 30, 4, 2, C_W);
      int yo = (int)((now / 700) % 3) * 3;
      d.setTextColor(C_W);
      d.setTextSize(1); d.setCursor(108, 14 - yo); d.print("z");
      d.setTextSize(2); d.setCursor(114, 4 - yo / 2); d.print("Z");
      if (aun(now, suenoFin)) {                 // esta sonando
        d.drawCircle(22, 13, 11, C_W); d.fillCircle(31, 27, 2, C_W); d.fillCircle(35, 31, 1, C_W);
        if (suenoTipo == 0) corazon(22, 11, 5);
        else if (suenoTipo == 1) nota(15, 12);
        else chispa(22, 13, 7, now / 400.0f);
      }
      break;
    }
    case M_HUNGRY: {
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 8, 6); pupila(R, cy + 8, 6);
      d.fillTriangle(L - ew, cy - e, L - ew, cy - 2, L + 2, cy - e, C_B);
      d.fillTriangle(R + ew, cy - e, R + ew, cy - 2, R - 2, cy - e, C_B);
      break;
    }
    case M_ATTENTION: {
      ojoLleno(L, cy, 38); ojoLleno(R, cy, 38);
      pupila(L, cy, 8); pupila(R, cy, 8);
      break;
    }
    case M_ANGRY: {
      ojoLleno(L, cy, 34); ojoLleno(R, cy, 34);
      pupila(L, cy + 3, 6); pupila(R, cy + 3, 6);
      d.fillTriangle(L + ew, cy - e, L + ew, cy - 2, L - 2, cy - e, C_B);
      d.fillTriangle(R - ew, cy - e, R - ew, cy - 2, R + 2, cy - e, C_B);
      break;
    }
    case M_HAPPY: case M_DANCE: {
      arco(L, cy); arco(R, cy);
      break;
    }
    case M_EATING: {
      if ((now / 200) % 2) { arco(L, cy); arco(R, cy); }
      else { d.fillRoundRect(L - 15, cy, 30, 4, 2, C_W); d.fillRoundRect(R - 15, cy, 30, 4, 2, C_W); }
      break;
    }
    case M_SURPRISED: {
      ojoSorpresa(L, cy); ojoSorpresa(R, cy);
      break;
    }
    case M_LISTEN: {
      ojoLleno(L, cy, 36); ojoLleno(R, cy, 36);
      pupila(L, cy, 9); pupila(R, cy, 9);
      break;
    }
    case M_SICK: {
      int wob = (int)(2 * sinf(now / 500.0f));
      ojoLleno(L + wob, cy, 30); ojoLleno(R + wob, cy, 30);
      pupila(L + wob, cy + 6, 4); pupila(R + wob, cy + 6, 4);
      d.fillRect(L + wob - ew - 2, cy - e - 3, 2 * ew + 4, 14, C_B);
      d.fillRect(R + wob - ew - 2, cy - e - 3, 2 * ew + 4, 14, C_B);
      d.fillCircle(R + ew + 3, cy - 8 + (int)((now / 300) % 5) * 2, 2, C_W);
      break;
    }
    case M_NOISE: {
      for (int t = 0; t < 3; t++) {
        d.drawLine(L - 12 + t, cy - 12, L + 8 + t, cy, C_W);
        d.drawLine(L + 8 + t, cy, L - 12 + t, cy + 12, C_W);
        d.drawLine(R + 12 - t, cy - 12, R - 8 - t, cy, C_W);
        d.drawLine(R - 8 - t, cy, R + 12 - t, cy + 12, C_W);
      }
      break;
    }
  }
  if (aun(now, transFin) && m != M_SLEEPING) {   // parpadeo suave al cambiar de animo
    float fr = 1.0f - (float)(long)(transFin - now) / 240.0f;
    float c = fr < 0.4f ? fr / 0.4f : (1.0f - fr) / 0.6f;
    if (c < 0) c = 0;
    if (c > 1) c = 1;
    int hc = (int)(c * (e + 3));
    d.fillRect(0, cy - e - 3, 128, hc, C_B);
    d.fillRect(0, cy + e + 3 - hc, 128, hc, C_B);
  }
  boca(now, m, 64 + dx, 54 + dy);
  adornos(now, m, L, R, cy);
  dibujarNotas();
  dibujarExtras(now, m);
  d.display();
}

// ---------- acciones ----------
const int META_N[3] = { 2, 5, 2 };
void metaSuma(int k) {
  if (k == 1) { static unsigned long tm = 0; if (millis() - tm < 4000UL) return; tm = millis(); }
  if (mDia[k] < 99) mDia[k]++;
  if (!metaOk && mDia[0] >= META_N[0] && mDia[1] >= META_N[1] && mDia[2] >= META_N[2]) {
    metaOk = true;
    afecto += 3; limAfe();
    animo = 100; atencion = c100(atencion + 20);
    for (int i = 0; i < 6; i++) spawnNota();
    escena(2, 7000);
    strncpy(penBuf, "Meta cumplida!", 16); penBuf[16] = 0; penFin = millis() + 7000UL;
    sndFeliz();
    guardar();
  }
}
void despertar() {
  dormida = false;
  luzApagada = false;
  sndDespertar();
  anim(M_SURPRISED, 1200);
  vidaDespertar();
}
void dormir() {
  dormida = true;
  sndSueno();
}
const int EF[5][4] = { {20, 2, 3, -2}, {45, -5, 5, -5}, {10, 8, 20, -10}, {30, 5, 2, -15}, {15, 0, 5, 10} };
const int FAV[4] = { 3, 1, 2, 4 };
const int ASCO[4] = { 4, 0, 4, 3 };
// ---------- comida visible y escoba ----------
void comidaGrande(int i, int cx, int cy) {
  switch (i) {
    case 0:
      d.fillCircle(cx - 5, cy, 10, C_W); d.fillCircle(cx + 5, cy, 10, C_W);
      d.drawLine(cx, cy - 9, cx + 2, cy - 15, C_W); d.fillTriangle(cx + 2, cy - 14, cx + 9, cy - 17, cx + 6, cy - 10, C_W); break;
    case 1:
      d.fillRoundRect(cx - 14, cy - 12, 28, 9, 4, C_W);
      d.fillRect(cx - 13, cy - 2, 26, 5, C_W);
      d.fillRoundRect(cx - 14, cy + 5, 28, 7, 3, C_W);
      d.drawFastHLine(cx - 13, cy - 3, 26, C_B); d.drawFastHLine(cx - 13, cy + 4, 26, C_B);
      d.drawPixel(cx - 6, cy - 8, C_B); d.drawPixel(cx, cy - 9, C_B); d.drawPixel(cx + 6, cy - 8, C_B); break;
    case 2:
      d.fillTriangle(cx - 8, cy, cx + 8, cy, cx, cy + 16, C_W);
      d.fillCircle(cx, cy - 4, 9, C_W); d.drawFastHLine(cx - 7, cy + 1, 14, C_B);
      d.drawLine(cx - 4, cy + 2, cx + 4, cy + 8, C_B); break;
    case 3:
      d.fillCircle(cx, cy - 2, 14, C_W); d.fillRect(cx - 15, cy - 17, 31, 15, C_B);
      d.drawFastHLine(cx - 15, cy - 2, 31, C_W); d.drawFastHLine(cx - 12, cy - 3, 25, C_W);
      d.drawLine(cx - 5, cy - 8, cx - 3, cy - 12, C_W); d.drawLine(cx + 4, cy - 8, cx + 6, cy - 12, C_W); break;
    default:
      d.fillTriangle(cx - 14, cy - 6, cx + 12, cy + 4, cx - 10, cy + 6, C_W);
      d.fillCircle(cx - 12, cy, 5, C_W); d.fillRect(cx - 16, cy - 10, 4, 4, C_W); break;
  }
}
void animComer(int i, bool asco) {
  sndComer();
  unsigned long t0 = millis();
  const int bocX[5] = { 12, -12, 8, -8, 0 }, bocY[5] = { -4, 3, 6, -6, 0 }, bocR[5] = { 6, 6, 7, 7, 14 };
  while (millis() - t0 < 2600UL) {
    float f = (millis() - t0) / 2600.0f;
    d.clearDisplay(); d.setTextColor(C_W);
    bool boca = ((millis() / 170) % 2) == 0;
    if (asco) { d.fillRoundRect(16, 14, 30, 4, 2, C_W); d.fillRoundRect(82, 14, 30, 4, 2, C_W); }
    else if (boca) { ojoLleno(32, 16, 22); ojoLleno(96, 16, 22); pupila(32, 22, 5); pupila(96, 22, 5); }
    else { arco(32, 12); arco(96, 12); }
    comidaGrande(i, 64, 44);
    int nb = (int)(f * 5.0f);
    for (int k = 0; k < nb && k < 5; k++) d.fillCircle(64 + bocX[k], 44 + bocY[k], bocR[k], C_B);
    if (f > 0.9f) d.fillCircle(64, 44, 22, C_B);
    for (int k = 0; k < 4; k++) d.drawPixel(50 + (int)((millis() / 40 + k * 23) % 30), 56 - (int)((millis() / 70 + k * 5) % 6), C_W);
    d.display();
    delay(20);
  }
}
void animEscoba() {
  int n = cacas > 8 ? 8 : cacas;
  unsigned long t0 = millis();
  while (millis() - t0 < 2400UL) {
    float f = (millis() - t0) / 2400.0f;
    int bx = -14 + (int)(f * 160.0f);
    d.clearDisplay(); d.setTextColor(C_W);
    arco(40, 6); arco(88, 6);
    for (int k = 0; k < n; k++) {
      int x = 14 + k * 14;
      if (bx + 16 > x) x = bx + 16 + k;
      if (x > 128) continue;
      d.fillRoundRect(x, 46, 8, 3, 1, C_W); d.fillRoundRect(x + 1, 43, 6, 3, 1, C_W); d.fillRect(x + 3, 40, 2, 3, C_W);
    }
    d.drawLine(bx + 10, 20, bx + 4, 42, C_W); d.drawLine(bx + 11, 20, bx + 5, 42, C_W);
    d.fillTriangle(bx - 2, 42, bx + 12, 42, bx + 18, 56, C_W);
    d.fillTriangle(bx - 2, 42, bx + 18, 56, bx - 8, 56, C_W);
    d.drawLine(bx + 2, 46, bx - 1, 55, C_B); d.drawLine(bx + 7, 46, bx + 6, 55, C_B);
    for (int k = 0; k < 5; k++) d.drawPixel(bx - 10 - (int)((millis() / 30 + k * 7) % 14), 54 - (int)((millis() / 50 + k * 11) % 10), C_W);
    d.display();
    delay(20);
  }
}
void comer(int i) {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  if (comida > 90) {
    msg("Llena!", "No quiere mas", 800);
    sndNo();
    enojo = c100(enojo + 2 * mEnojo);
    return;
  }
  if (!enferma && comida > 35 && (int)random(100) < (int)((100 - disciplina) / 6)) {   // caprichosa: se la puede retar
    capricho = true; caprichoFin = millis() + 120000UL;
    msg("No quiere!", "Esta caprichosa", 1000);
    cabezaNo(); sndNo();
    return;
  }
  float k = 1.0f;
  bool fav = (i == FAV[tipo]), asco = (i == ASCO[tipo]);
  if (fav) k = 1.3f; else if (asco) k = 0.5f;
  comida = c100(comida + EF[i][0] * k);
  energia = c100(energia + EF[i][1]);
  animo = c100(animo + EF[i][2] * k);
  enojo = c100(enojo + EF[i][3]);
  cnt[0]++; metaSuma(0);
  { static const float PC[5] = { 0.5f, 1.5f, 2.0f, 0.5f, 1.0f }; peso += PC[i]; if (peso > 99) peso = 99; higiene = c100(higiene - 1); }
  if (tCaca == 0) tCaca = millis() + (unsigned long)random(300000, 700000);
  if (fav) {
    afecto += 3; limAfe(); enojo = c100(enojo - 8);
    diario("te dieron tu comida favorita");
    animComer(i, false); sndFeliz(); anim(M_HAPPY, 2500);
  } else if (asco) {
    afecto -= 2; limAfe(); enojo = c100(enojo + 6 * mEnojo);
    diario("te dieron comida que no te gusta");
    animComer(i, true); sndNo(); anim(M_NOISE, 1800);
  } else {
    afecto += 1; limAfe();
    animComer(i, false); anim(M_EATING, 800);
  }
}

// ---------- MATE: ella toma, te lo pasa vacio (mano al infrarrojo = lo aceptas), lo cebas y se lo devolves (infrarrojo otra vez) ----------
#define MATE_RONDAS 3
void resetBotones();
bool mateLib[2] = { false, false };
unsigned long mateT[2] = { 0, 0 };
bool mateIR() { return irOn && digitalRead(PIN_IR) == LOW; }
// true cuando pasan la mano por el infrarrojo (o aprietan B). Cada toque cuenta una sola vez: hay que sacar la mano para el proximo.
bool mateToque() {
  bool p[2] = { mateIR(), digitalRead(BTN_B) == LOW };
  unsigned long now = millis();
  bool r = false;
  for (int k = 0; k < 2; k++) {
    if (!p[k]) { mateLib[k] = true; mateT[k] = 0; continue; }
    if (!mateLib[k]) continue;
    if (mateT[k] == 0) mateT[k] = now;
    if (now - mateT[k] >= (k == 0 ? 120UL : 40UL)) { mateLib[k] = false; mateT[k] = 0; r = true; }
  }
  return r;
}
bool mateCancela() { return digitalRead(BTN_A) == LOW; }
void mateDibujar(int cx, int cy, int nivel, bool sorbo, unsigned long now) {
  d.drawRoundRect(cx - 12, cy - 6, 24, 22, 8, C_W);                 // calabaza
  int h = nivel * 14 / 100;
  if (h > 0) d.fillRect(cx - 8, cy + 14 - h, 17, h, C_W);           // yerba mojada: baja cuando toma
  d.fillRoundRect(cx - 10, cy - 10, 20, 5, 2, C_W);                 // monticulo de yerba
  d.drawPixel(cx - 6, cy - 8, C_B); d.drawPixel(cx, cy - 9, C_B); d.drawPixel(cx + 6, cy - 8, C_B);
  d.drawLine(cx + 2, cy - 9, cx + 9, cy - 24, C_W);                 // bombilla
  d.drawLine(cx + 3, cy - 9, cx + 10, cy - 24, C_W);
  d.fillRoundRect(cx + 8, cy - 27, 6, 3, 1, C_W);
  if (sorbo) {                                                      // el liquido sube por la bombilla
    for (int k = 0; k < 3; k++) {
      int t = (int)((now / 45UL + (unsigned long)k * 5UL) % 15UL);
      d.fillRect(cx + 3 + t * 7 / 15, cy - 10 - t, 2, 2, C_I);
    }
  } else if (nivel > 30) {                                          // vapor
    for (int k = 0; k < 2; k++) {
      int x = cx - 6 + k * 9 + (int)(2 * sinf(now / 250.0f + k * 2));
      int y = cy - 14 - (int)((now / 90UL + (unsigned long)k * 7UL) % 10UL);
      d.drawPixel(x, y, C_W); d.drawPixel(x, y - 1, C_W);
    }
  }
}
void mateOjos(bool feliz, int mx, unsigned long now) {
  if (feliz || (now % 2800UL) < 140UL) { arco(32, 12); arco(96, 12); return; }
  ojoLleno(32, 16, 22); ojoLleno(96, 16, 22);
  pupila(32 + 5 * mx, 22, 5); pupila(96 + 5 * mx, 22, 5);
}
// ella toma hasta vaciarlo. false = cancelaron con el boton A
bool mateBeber(int &nivel) {
  while (nivel > 6) {
    unsigned long tEsp = millis() + 1100UL + (unsigned long)random(0, 900);
    while (millis() < tEsp) {
      if (mateCancela()) return false;
      unsigned long now = millis();
      d.clearDisplay(); d.setTextColor(C_W);
      mateOjos(false, 0, now);
      mateDibujar(64, 40, nivel, false, now);
      d.display(); delay(20);
    }
    int n0 = nivel, n1 = nivel - 16 - (int)random(0, 8);
    bool ultimo = n1 <= 6;
    if (ultimo) n1 = 0;
    for (int i = 0; i < 4; i++) tono(vf(850 + i * 130), 22);        // slrrp
    unsigned long t0 = millis(), tG = 0, dur = ultimo ? 1500UL : 900UL;
    while (millis() - t0 < dur) {
      if (mateCancela()) return false;
      unsigned long now = millis();
      nivel = n0 + (int)((n1 - n0) * ((now - t0) / (float)dur));
      d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
      mateOjos(true, 0, now);
      mateDibujar(64, 40, nivel, true, now);
      d.setCursor(88, 44); d.print(ultimo ? "SLRRP!" : "slrp");
      d.display();
      if (ultimo && now - tG > 110UL) { tG = now; tono(vf(350 + (int)random(0, 600)), 20); }   // el ruidito del final del mate
      delay(20);
    }
    nivel = n1;
  }
  return true;
}
void mateDeslizar(bool sale, int nivel) {
  unsigned long t0 = millis();
  while (millis() - t0 < 450UL) {
    float f = (millis() - t0) / 450.0f;
    int x = sale ? 96 + (int)(f * 60) : 160 - (int)(f * 96);
    d.clearDisplay(); d.setTextColor(C_W);
    mateOjos(true, 0, millis());
    mateDibujar(x, 40, nivel, false, millis());
    d.display(); delay(20);
  }
}
// te lo ofrece vacio. 1 = lo aceptaste, 0 = nadie lo agarro, -1 = cancelaron con A
int mateOfrecer() {
  unsigned long t0 = millis(), tPip = 0;
  while (millis() - t0 < 20000UL) {
    unsigned long now = millis();
    if (mateCancela()) return -1;
    if (mateToque()) return 1;
    if (now - tPip > 4500UL) { tPip = now; tono(vf(1500), 30); tono(vf(2000), 40); }
    d.clearDisplay(); d.setTextColor(C_W);
    mateOjos(false, 1, now);
    mateDibujar(98 + (int)(3 * sinf(now / 180.0f)), 40, 0, false, now);
    d.setTextSize(2); d.setCursor(2, 30); d.print("Toma!");
    d.setTextSize(1); d.setCursor(2, 52); d.print("mano al IR");
    d.display(); delay(20);
  }
  return 0;
}
// vos lo cebas; ella espera. 1 = te lo devolvieron, 0 = se canso de esperar, -1 = cancelaron con A
int mateEsperar() {
  unsigned long t0 = millis();
  while (millis() - t0 < 60000UL) {
    unsigned long now = millis();
    if (mateCancela()) return -1;
    if (now - t0 > 1000UL && mateToque()) return 1;     // el primer segundo no cuenta (es la mano del toque anterior)
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    mateOjos(false, ((now / 1500UL) % 2) ? 1 : 0, now);
    if (now - t0 > 20000UL) { d.setCursor(28, 44); d.print("Me lo pasas?"); }
    else { d.setCursor(34, 44); d.print("Cebando"); for (int k = 0; k < (int)((now / 400UL) % 4); k++) d.print('.'); }
    d.setCursor(22, 56); d.print("(mano al IR)");
    d.display(); delay(20);
  }
  return 0;
}
void tomarMate() {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  { unsigned long t = millis(); while ((digitalRead(BTN_A) == LOW || digitalRead(BTN_B) == LOW) && millis() - t < 2000UL) delay(10); delay(80); }
  mateLib[0] = mateLib[1] = false; mateT[0] = mateT[1] = 0;       // hasta soltar la mano / el boton no cuenta un toque
  msg("Mate!", "Cebando...", 800);
  int nivel = 100, compartidos = 0;
  bool tomo = false, sola = false, rendida = false;
  for (int ronda = 0; ronda < MATE_RONDAS; ronda++) {
    if (!mateBeber(nivel)) break;
    tomo = true;
    int r = mateOfrecer();
    if (r < 0) break;
    if (r == 0) { sola = true; break; }                // nadie lo agarro
    sndFeliz();
    mateDeslizar(true, 0);                             // te lo lleva la mano: vos lo cebas
    int e = mateEsperar();
    if (e < 0) break;
    if (e == 0) { rendida = true; break; }
    compartidos++;
    nivel = 100;
    mateDeslizar(false, 100);                          // te lo devolvio cebado
    sndFeliz();
    unsigned long tg = millis();
    while (millis() - tg < 500UL) {
      d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
      mateOjos(true, 0, millis()); mateDibujar(64, 40, 100, false, millis());
      d.setCursor(88, 44); d.print("Gracias!");
      d.display(); delay(20);
    }
  }
  while (digitalRead(BTN_A) == LOW || digitalRead(BTN_B) == LOW) delay(10);
  delay(80); resetBotones();
  if (tomo) {
    cnt[0]++; metaSuma(0);
    energia = c100(energia + 6 + 3 * compartidos);
    animo = c100(animo + 4 + 6 * compartidos);
    comida = c100(comida + 3);
    atencion = c100(atencion + 4 * compartidos);
    if (compartidos > 0) { afecto += 1.5f * compartidos; limAfe(); enojo = c100(enojo - 4); for (int k = 0; k < compartidos; k++) spawnNota(); diario("tomamos mate juntos"); }
  }
  if (rendida) { animo = c100(animo - 4); decir("Y mi mate?", 3000); sndNo(); anim(M_SURPRISED, 1500); }
  else if (sola) { decir(ELIGE(31, P_MATE_SOLA), 3000); anim(M_NORMAL, 1000); }
  else if (compartidos > 0) { decir(ELIGE(30, P_MATE_FIN), 3500); anim(M_HAPPY, 2500); }
  interaccion(); tUso = millis();
}
void acariciar() {
  bool basta = false;
  float f = habitFactor(basta);          // <1 si la acarician sin parar, >1 si hace horas que nadie viene
  atencion = c100(atencion + 6 * f);
  animo = c100(animo + 3 * f);
  enojo = c100(enojo - 2 * f);
  afecto += (afe() < 0 ? 0.2f : 0.4f) * mCar * f; limAfe();
  if (basta) {
    static unsigned long tBasta = 0;
    if (millis() - tBasta > 20000UL) { tBasta = millis(); decir(ELIGE(10, P_BASTA), 2500); cabezaNo(); sndNo(); anim(M_ANGRY, 900); }
    return;
  }
  cnt[1]++; metaSuma(1);
  if (f > 1.5f) {
    decir(ELIGE(11, P_EXTRANE), 3500);
    for (int i = 0; i < 3; i++) spawnNota();
    diario("te mimaron tras horas solita");
  }
  tono(1800, 30);
  anim(M_HAPPY, 700);
  escena(1, 3200);
}
unsigned long tUltClickB = 0;
int lastHora = -1;
void cosquillas() {
  if (dormida) { despertar(); return; }
  animo = c100(animo + 4);
  atencion = c100(atencion + 4);
  escena(11, 2800);
}
void horaTick(unsigned long now) {
  int h = horaActual();
  if (h < 0) return;
  if (lastHora < 0) { lastHora = h; return; }
  if (h == lastHora) return;
  lastHora = h;
  if (dormida || baile || pantalla != P_OJOS) return;
  if (h >= 6 && h <= 10) escena(13, 4000);
  else {
    snprintf(penBuf, 17, "Son las %d hs", h);
    penFin = now + 4000UL;
  }
}
void molestar() {
  if (dormida) {
    despertar();
    enojo = c100(enojo + 10 * mEnojo);
    afecto -= 1; limAfe();
    return;
  }
  atencion = c100(atencion + 3);
  if (afe() > 0) { animo = c100(animo + 2); sndFeliz(); anim(M_HAPPY, 600); }
  else {
    enojo = c100(enojo + 6 * mEnojo);
    afecto -= 0.5f; limAfe();
    sndEy(); anim(M_SURPRISED, 500);
  }
}
void guino() {
  afecto += 2; limAfe();
  animo = c100(animo + 4);
  sndFeliz();
  anim(M_HAPPY, 1500);
}
void truco() {
  if (dormida) return;
  for (int i = 0; i < 5; i++) spawnNota();
  tono(1000, 60); tono(1500, 60); tono(2000, 60); tono(1500, 60); tono(2500, 100);
  atencion = c100(atencion + 10);
  animo = c100(animo + 5);
  afecto += 1 * mCar; limAfe();
  anim(M_HAPPY, 1600);
}

void limpiarTodo() {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  if (cacas == 0) { msg("Limpio!", "No hay nada", 900); return; }
  for (int i = 0; i < 3; i++) tono(900 + i * 300, 50);
  animEscoba();
  cacas = 0;
  animo = c100(animo + 6);
  enojo = c100(enojo - 3);
  afecto += 0.5f; limAfe();
  cnt[3]++;
  msg("Limpito!", "Todo brilla", 900);
  sndFeliz();
  anim(M_HAPPY, 1500);
}
void animBanio() {
  unsigned long t0 = millis();
  while (millis() - t0 < 3000UL) {
    unsigned long t = millis() - t0;
    d.clearDisplay(); d.setTextColor(C_W);
    d.fillRect(58, 0, 12, 3, C_W); d.fillRoundRect(52, 3, 24, 4, 2, C_W);        // ducha
    for (int k = 0; k < 7; k++) d.drawFastVLine(54 + k * 3, 8 + (int)((t / 18 + k * 7) % 16), 2, C_W);
    arco(36, 30); arco(92, 30);                                                  // ojitos contentos
    for (int k = 0; k < 10; k++) d.fillCircle(k * 14, 62, 6, C_W);               // espuma
    for (int k = 0; k < 6; k++) {                                                // burbujas
      int x = 8 + (int)((k * 23 + t / 40) % 112);
      int y = 54 - (int)((t / 25 + k * 13) % 40);
      d.drawCircle(x, y, 2 + k % 3, C_W);
    }
    d.display();
    delay(20);
  }
}
void banar() {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  if (higiene > 90) { msg("Ya esta limpia", "", 900); return; }
  for (int i = 0; i < 4; i++) tono(vf(1500 - i * 200), 40);
  animBanio();
  higiene = 100;
  if (tipo == T_GRUNONA) { enojo = c100(enojo + 5); animo = c100(animo + 2); }   // a la grunona no le gusta el agua
  else animo = c100(animo + 8);
  afecto += 0.5f; limAfe();
  diario("te dieron un bano");
  msg("Limpita!", "Huele rico", 900);
  sndFeliz();
  anim(M_HAPPY, 1500);
}
void luzCambiar() {
  if (!luzApagada) {
    if (!dormida && energia > 70 && !esNoche()) { msg("No tengo sue\xA4o", "Deja la luz", 1000); cabezaNo(); return; }
    luzApagada = true;
    sndClick();
    if (!dormida) dormir();
  } else {
    luzApagada = false;
    sndClick();
    if (dormida) msg("Luz prendida", "Asi duerme mal", 900);
  }
}
void retar() {
  if (dormida) { despertar(); enojo = c100(enojo + 10 * mEnojo); afecto -= 1; limAfe(); return; }
  if (capricho && aun(millis(), caprichoFin)) {      // se lo merecia
    capricho = false;
    disciplina = c100(disciplina + 25);
    tono(vf(300), 120);
    msg("Disciplina", "+25", 900);
    decir("Perdon...", 2500);
    anim(M_SURPRISED, 1200);
    diario("te retaron por portarte mal");
  } else {                                           // la retaron sin motivo
    capricho = false;
    afecto -= 3; limAfe();
    animo = c100(animo - 10); enojo = c100(enojo + 8 * mEnojo);
    sndNo(); cabezaNo();
    decir("Y yo que hice?", 3000);
    anim(M_ANGRY, 1500);
    diario("te retaron sin motivo");
  }
}
void darMedicina() {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  if (!enferma) { msg("Sana!", "No necesita", 900); return; }
  if (dosis > 1) { dosis--; tono(700, 80); tono(900, 80); msg("Una dosis", "Falta otra mas", 1100); anim(M_SICK, 1500); return; }
  enferma = false; malestar = 0; dosis = 0;
  animo = c100(animo + 10);
  afecto += 2; limAfe();
  cnt[4]++;
  diario("te dieron la medicina");
  tono(700, 80); tono(900, 80); tono(1200, 150);
  msg("Curada!", "Se siente bien", 1100);
  sndFeliz();
  anim(M_HAPPY, 2000);
}
void abrirRegalo() {
  if (dormida) { msg("Zzz...", "Esta dormida", 900); return; }
  if (!regaloListo()) { msg("Sin regalo", "Vuelve mas tarde", 1100); return; }
  regaloMin = edadMin;
  diario("te regalaron una sorpresa");
  int r = (int)random(4);
  msg("Un regalo!", "", 700);
  for (int i = 0; i < 6; i++) spawnNota();
  if (r == 0) { comida = c100(comida + 30); msg("Sorpresa!", "Un rico snack", 1200); }
  else if (r == 1) { animo = 100; msg("Sorpresa!", "Muy feliz hoy", 1200); }
  else if (r == 2) { afecto += 5; limAfe(); msg("Sorpresa!", "Un abrazo", 1200); }
  else { energia = c100(energia + 30); msg("Sorpresa!", "Llena de energia", 1200); }
  sndFeliz(); sndFeliz();
  guardar();
  anim(M_HAPPY, 2500);
}
void aplausoSecreto() {
  if (dormida) dormida = false;
  int mel[6] = { 784, 988, 1175, 988, 1175, 1568 };
  for (int i = 0; i < 6; i++) {
    spawnNota();
    tonoOn(mel[i]);
    luz(i % 3 == 0, i % 3 == 1, i % 3 == 2);
    unsigned long t0 = millis();
    while (millis() - t0 < 150) dibujar(millis(), M_HAPPY);
    tonoOff();
  }
  luz(0, 0, 0);
  animo = c100(animo + 10);
  afecto += 3; limAfe();
  cnt[5]++;
  anim(M_HAPPY, 2500);
}
void reconoce(unsigned long now) {
  tReconoce = now + 600000UL;
  interaccion();
  atencion = c100(atencion + 25);
  animo = c100(animo + 8);
  afecto += 1; limAfe();
  if (duenio[0]) snprintf(penBuf, 17, "Hola %s!", duenio);
  else { strncpy(penBuf, saludo[0] ? saludo : "Hola!", 16); penBuf[16] = 0; }
  penFin = millis() + 3500;
  sndFeliz();
  balbucear(penBuf);
  anim(M_HAPPY, 2500);
}

// ---------- botones directos para juegos ----------
bool bA() { return digitalRead(BTN_A) == LOW; }
bool bB() { return digitalRead(BTN_B) == LOW; }
void esperarSoltar() { while (bA() || bB()) delay(10); delay(80); }
void puntosPor(int n) {
  cnt[2]++; metaSuma(2);
  peso -= 1.0f; if (peso < PESO_MIN) peso = PESO_MIN;
  higiene = c100(higiene - 4);
  if (n < 0) n = 0;
  if (n > 3) n = 3;
  animo = c100(animo + 5 * n);
  atencion = c100(atencion + 6 * n);
  afecto += 0.5f * n; limAfe();
  enojo = c100(enojo - 3 * n);
  energia = c100(energia - 2);
  if (n >= 2) { sndFeliz(); anim(M_HAPPY, 2500); }
}

// ---------- sonido: motor (microfono digital INMP441 por I2S) ----------
// VDD->3V3  GND->GND  L/R->GND  SD->35  SCK->14  WS->16
#if ESP_ARDUINO_VERSION_MAJOR >= 3
i2s_chan_handle_t micCanal = NULL;
void micIni() {
  i2s_chan_config_t cc = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
  i2s_new_channel(&cc, NULL, &micCanal);
  i2s_std_config_t cf = {
    .clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(16000),
    .slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO),
    .gpio_cfg = { .mclk = I2S_GPIO_UNUSED, .bclk = (gpio_num_t)PIN_SCK, .ws = (gpio_num_t)PIN_WS,
                  .dout = I2S_GPIO_UNUSED, .din = (gpio_num_t)PIN_MIC, .invert_flags = { false, false, false } },
  };
  cf.slot_cfg.slot_mask = I2S_STD_SLOT_LEFT;
  i2s_channel_init_std_mode(micCanal, &cf);
  i2s_channel_enable(micCanal);
}
int micBytes(int32_t* b, int bytes) {
  size_t n = 0;
  i2s_channel_read(micCanal, b, bytes, &n, 0);
  return (int)n;
}
#else
void micIni() {
  i2s_config_t cf = {};
  cf.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  cf.sample_rate = 16000;
  cf.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  cf.channel_format = I2S_CHANNEL_FMT_ONLY_LEFT;   // si el nivel queda en 0, probar ONLY_RIGHT
  cf.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cf.dma_buf_count = 8;
  cf.dma_buf_len = 256;
  i2s_driver_install(I2S_NUM_0, &cf, 0, NULL);
  i2s_pin_config_t p = {};
  p.mck_io_num = I2S_PIN_NO_CHANGE;
  p.bck_io_num = PIN_SCK;
  p.ws_io_num = PIN_WS;
  p.data_out_num = I2S_PIN_NO_CHANGE;
  p.data_in_num = PIN_MIC;
  i2s_set_pin(I2S_NUM_0, &p);
}
int micBytes(int32_t* b, int bytes) {
  size_t n = 0;
  i2s_read(I2S_NUM_0, b, bytes, &n, 0);
  return (int)n;
}
#endif
int32_t micBuf[256];
bool micOk = false;                 // si el microfono hace fallar la placa, arranca sin el
int micPP = 0, micHz = 0;          // volumen (pico a pico) y tono aproximado del ultimo bloque
unsigned long micBloque = 0;       // cuenta los bloques nuevos
int micMuestra(int i) {            // muestra de 16 bits, amplificada x4
  long v = micBuf[i] >> 14;
  return v > 32767 ? 32767 : (v < -32768 ? -32768 : (int)v);
}
int micLeer() { return micOk ? micBytes(micBuf, sizeof(micBuf)) / 4 : 0; }
void micVaciar() { for (int i = 0; i < 12; i++) if (micLeer() == 0) break; }
int medirAmp() {
  int mn = 32767, mx = -32768, cruces = 0, total = 0;
  long media = 0;
  bool arriba = false;
  for (int k = 0; k < 10; k++) {
    int n = micLeer();
    if (n <= 0) break;
    long s = 0;
    for (int i = 0; i < n; i++) s += micMuestra(i);
    media = s / n;
    for (int i = 0; i < n; i++) {
      int v = micMuestra(i);
      if (v < mn) mn = v;
      if (v > mx) mx = v;
      int h = (mx - mn) / 10;
      if (!arriba && v > media + h) { arriba = true; cruces++; }
      else if (arriba && v < media - h) arriba = false;
    }
    total += n;
  }
  if (total >= 128) {
    micPP = mx - mn;
    micHz = (int)((long)cruces * 16000L / total);
    micBloque++;
  }
  return micPP;
}
void calibrarMic() {
  long suma = 0;
  micVaciar();
  for (int i = 0; i < 30; i++) { delay(20); suma += medirAmp(); }
  ruidoBase = (int)(suma / 30);
}
void leerSonido(unsigned long now) {
  int v = medirAmp() - ruidoBase;
  if (v < 0) v = 0;
  if (antes(now, tMute)) v = 0;
  vol = v;
  if (v > picoSnd) picoSnd = v;
  if (v > env) env = v; else env *= 0.95f;
  if (v > envL) envL = v; else envL *= 0.985f;
  volMed = volMed * 0.98f + v * 0.02f;
}
void registrarBeat(unsigned long now) { beats[bi] = now; bi = (bi + 1) % 6; }
bool musica(unsigned long now) {
  int n = 0;
  for (int i = 0; i < 6; i++) if (beats[i] != 0 && (now - beats[i]) < 2500) n++;
  return n >= 4;
}
bool esRitmico(unsigned long now) {
  unsigned long t[5];
  for (int k = 0; k < 5; k++) {
    int idx = (bi - 5 + k + 12) % 6;
    t[k] = beats[idx];
    if (t[k] == 0 || (now - t[k]) > 3000) return false;
  }
  float iv[4], mean = 0;
  for (int k = 0; k < 4; k++) {
    iv[k] = (float)(t[k + 1] - t[k]);
    if (iv[k] < 250 || iv[k] > 1000) return false;
    mean += iv[k];
  }
  mean /= 4;
  for (int k = 0; k < 4; k++) {
    float df = iv[k] - mean;
    if (df < 0) df = -df;
    if (df > 0.3f * mean) return false;
  }
  return true;
}
void alBeat(unsigned long now) {
  pulso = 1.0f;
  tLuzBeat = now + 170;
  luzPaso++;
  tUltBeat = now;
  spawnNota();
}

// ---------- canciones para bailar (melodias de dominio publico) ----------
const int SONG_A[][2] = { {262,3},{262,1},{294,4},{262,4},{349,4},{330,8},{262,3},{262,1},{294,4},{262,4},{392,4},{349,8},{262,3},{262,1},{523,4},{440,4},{349,4},{330,4},{294,8},{466,3},{466,1},{440,4},{349,4},{392,4},{349,8},{0,4} };
const int SONG_B[][2] = { {659,2},{622,2},{659,2},{622,2},{659,2},{494,2},{587,2},{523,2},{440,4},{0,2},{262,2},{330,2},{440,2},{494,4},{0,2},{330,2},{415,2},{494,2},{523,4},{0,2},{330,2},{659,2},{622,2},{659,2},{622,2},{659,2},{494,2},{587,2},{523,2},{440,4},{0,4} };
const int SONG_C[][2] = { {330,2},{330,2},{349,2},{392,2},{392,2},{349,2},{330,2},{294,2},{262,2},{262,2},{294,2},{330,2},{330,3},{294,1},{294,4},{330,2},{330,2},{349,2},{392,2},{392,2},{349,2},{330,2},{294,2},{262,2},{262,2},{294,2},{330,2},{294,3},{262,1},{262,4},{0,2} };
const int SONG_D[][2] = { {262,2},{262,2},{392,2},{392,2},{440,2},{440,2},{392,4},{349,2},{349,2},{330,2},{330,2},{294,2},{294,2},{262,4},{392,2},{392,2},{349,2},{349,2},{330,2},{330,2},{294,4},{392,2},{392,2},{349,2},{349,2},{330,2},{330,2},{294,4},{262,2},{262,2},{392,2},{392,2},{440,2},{440,2},{392,4},{349,2},{349,2},{330,2},{330,2},{294,2},{294,2},{262,4},{0,2} };
const int SONG_E[][2] = { {330,2},{330,2},{330,4},{330,2},{330,2},{330,4},{330,2},{392,2},{262,3},{294,1},{330,8},{349,2},{349,2},{349,3},{349,1},{349,2},{330,2},{330,2},{330,1},{330,1},{330,2},{294,2},{294,2},{330,2},{294,4},{392,4},{0,2} };
const int SONG_F[][2] = { {262,1},{262,1},{262,1},{349,3},{440,3},{0,1},{262,1},{262,1},{262,1},{349,3},{440,3},{0,1},{349,2},{349,2},{330,2},{330,2},{294,2},{294,2},{262,6},{0,2} };
const int SONG_G[][2] = { {587,1},{622,1},{659,1},{1047,3},{659,1},{1047,3},{659,1},{1047,5},{0,1},{1047,1},{988,1},{880,1},{784,1},{698,1},{659,1},{587,1},{523,5},{0,1},{587,1},{622,1},{659,1},{1047,3},{659,1},{1047,3},{659,1},{1047,5},{0,2} };
const int SONG_H[][2] = { {494,1},{440,1},{415,1},{440,1},{523,4},{587,1},{523,1},{494,1},{523,1},{659,4},{698,1},{659,1},{622,1},{659,1},{988,1},{880,1},{831,1},{880,1},{988,1},{880,1},{831,1},{880,1},{1047,4},{0,2} };
const int* const SONGS[] = { &SONG_A[0][0], &SONG_B[0][0], &SONG_C[0][0], &SONG_D[0][0], &SONG_E[0][0], &SONG_F[0][0], &SONG_G[0][0], &SONG_H[0][0] };
const int SONG_LEN[] = { (int)(sizeof(SONG_A) / sizeof(SONG_A[0])), (int)(sizeof(SONG_B) / sizeof(SONG_B[0])), (int)(sizeof(SONG_C) / sizeof(SONG_C[0])), (int)(sizeof(SONG_D) / sizeof(SONG_D[0])), (int)(sizeof(SONG_E) / sizeof(SONG_E[0])), (int)(sizeof(SONG_F) / sizeof(SONG_F[0])), (int)(sizeof(SONG_G) / sizeof(SONG_G[0])), (int)(sizeof(SONG_H) / sizeof(SONG_H[0])) };
const int SONG_MS[] = { 140, 150, 165, 165, 150, 140, 110, 115 };
const char* const SONG_NOM[] = { "Al azar", "Cumple", "Elisa", "Oda alegria", "Estrellita", "Jingle Bells", "Cucaracha", "Gladiadores", "Marcha turca" };
#define N_SONGS 8
int cSong = 0, cPos = 0;
byte cancionSel = 0;     // 0 = al azar, 1..5 = una en particular
unsigned long cFin = 0, cNext = 0;
bool cSuena = false;
// ---------- registro de ruidos (1 susto, 2 ruido fuerte, 3 te hablaron, 4 musica, 5 aplausos) ----------
#define N_EV 12
byte evTipo[N_EV];
unsigned long evT[N_EV];
byte evPos = 0;
void evNuevo(byte t) { evTipo[evPos] = t; evT[evPos] = millis(); evPos = (evPos + 1) % N_EV; }
int evCuenta(byte t, unsigned long ms) {
  int n = 0;
  unsigned long ahora = millis();
  for (int i = 0; i < N_EV; i++) if (evTipo[i] == t && evT[i] != 0 && ahora - evT[i] < ms) n++;
  return n;
}
void cancionReset() { cSong = cancionSel == 0 ? random(N_SONGS) : cancionSel - 1; cPos = 0; cFin = 0; cNext = 0; cSuena = false; }
void cancionTick(unsigned long now) {
  if (cSuena && (long)(now - cFin) >= 0) { tonoOff(); cSuena = false; cNext = now + 25UL; }
  if (cSuena || (long)(now - cNext) < 0) return;
  if (cPos >= SONG_LEN[cSong]) { cSong = cancionSel == 0 ? (cSong + 1) % N_SONGS : cSong; cPos = 0; }
  int f = SONGS[cSong][cPos * 2];
  int u = SONGS[cSong][cPos * 2 + 1];
  unsigned long dur = (unsigned long)u * SONG_MS[cSong];
  cPos++;
  if (f > 0) { sonMusica = true; tonoOn(f); sonMusica = false; alBeat(now); }
  cSuena = true;
  cFin = now + dur - 20UL;
}
void empezarBaile(bool manual) {
  if (!manual) evNuevo(4);
  if (dormida) { dormida = false; }
  baile = true;
  bailaManual = manual;
  tBaile = millis();
  tUltBeat = millis();
  cancionReset();
  pantalla = P_OJOS;
}
void terminarBaile() {
  tonoOff();
  cSuena = false;
  baile = false;
  luz(0, 0, 0);
  animo = c100(animo + 4);
  afecto += 0.5f; limAfe();
  anim(M_HAPPY, 1200);
}
void susto(unsigned long now) {
  if (relojModo) return;                // en modo reloj los ruidos no la asustan
  interaccion();
  nAp = 0;
  if (dormida) dormida = false;
  animo = c100(animo - 6);
  atencion = c100(atencion + 8);
  enojo = c100(enojo + 3 * mEnojo);
  afecto -= 0.3f; limAfe();
  evNuevo(1);
  if (cerebroOn) tCer = millis() + 4000UL;
  if (evCuenta(1, 600000UL) >= 3) { sndNo(); enojo = c100(enojo + 6 * mEnojo); anim(M_ANGRY, 2000); }
  else { sndEy(); anim(M_SURPRISED, 1800); }
}
int codigoAplauso() {
  int c = 0;
  for (int i = 0; i < 3; i++) if (apT[i + 1] - apT[i] >= 380) c |= (1 << i);
  return c;
}
void resolverAplausos(unsigned long now) {
  interaccion(); tUso = millis();
  evNuevo(5);
  if (antes(now, tEnsena)) {
    if (nAp == 4) {
      secreto = codigoAplauso();
      tEnsena = 0; animFin = 0;
      guardar();
      sndFeliz();
      msg("Guardado!", "Tu aplauso secreto", 1200);
    } else sndNo();
    nAp = 0;
    return;
  }
  if (nAp == 4 && codigoAplauso() == secreto) {
    aplausoSecreto();
    nAp = 0;
    return;
  }
  if (nAp == 1) {
    if (dormida) {
      despertar();
      if (tipo == T_DORMILONA) enojo = c100(enojo + 8 * mEnojo);
    } else {
      atencion = c100(atencion + 15);
      sndAtencion();
      anim(M_ATTENTION, 1500);
    }
  } else if (nAp == 2) {
    if (dormida) despertar(); else empezarBaile(true);
  } else if (nAp == 3) {
    if (dormida) despertar(); else jugarSola();
  } else {
    if (dormida) despertar(); else dormir();
  }
  nAp = 0;
}
void procesarSonido(unsigned long now) {
  bool mus = musica(now);
  // golpes de ritmo
  if (vol > UMB_BEAT && vol > 1.6f * volMed && (now - tBeat) > 220) {
    tBeat = now;
    registrarBeat(now);
    if (baile) alBeat(now);
    else if (!dormida && (modoFiesta || esRitmico(now))) { empezarBaile(false); alBeat(now); }
  }
  if (baile) {
    if (bailaManual) {
      if (now - tBaile > 60000UL) terminarBaile();
      else cancionTick(now);
    } else if (now - tUltBeat > 6000) terminarBaile();
    return;
  }
  // aplausos y susto
  if (!esperaPico) {
    if (env > UMB_APLAUSO && !enAp && !mus) { enAp = true; esperaPico = true; tEdge = now; picoClap = env; }
  } else {
    if (env > picoClap) picoClap = env;
    if (now - tEdge >= 40) {
      esperaPico = false;
      if (picoClap > UMB_SUSTO) susto(now);
      else { if (nAp < 6) apT[nAp] = now; nAp++; tUltAp = now; }
    }
  }
  if (enAp && !esperaPico && env < UMB_APLAUSO / 2) enAp = false;
  if (nAp > 0 && !esperaPico && (now - tUltAp) > 650) resolverAplausos(now);
  // escuchando
  if (!mus && envL > UMB_VOZ && envL < UMB_APLAUSO) {
    if (tVoz == 0) tVoz = now;
    if (now - tVoz > 500) {
      tEscucha = now + 700;
      { static unsigned long tEvV = 0; if (now - tEvV > 30000UL) { tEvV = now; evNuevo(3); } }
      if ((long)(now - tInter) > 1800000L && !antes(now, tReconoce)) reconoce(now);
    }
  } else tVoz = 0;
  // ruido fuerte sostenido
  if (!mus && envL > UMB_APLAUSO) {
    if (tFuerte == 0) tFuerte = now;
    if (now - tFuerte > 2000) {
      if (!antes(now, tRuido)) { sndEnojo(); evNuevo(2); enojo = c100(enojo + 2 * mEnojo); anim(M_ANGRY, 1500); if (cerebroOn) tCer = millis() + 4000UL; }
      tRuido = millis() + 1500;
    }
  } else tFuerte = 0;
}

// ---------- juegos ----------
void jugarSemaforo() {
  esperarSoltar();
  int total = 0;
  char buf[24];
  for (int r = 0; r < 3; r++) {
    snprintf(buf, 24, "Ronda %d de 3", r + 1);
    msg("Reflejos", buf, 900);
    luz(1, 0, 0);
    d.clearDisplay(); d.setTextColor(C_W);
    textoCentro("Espera el verde", 28, 1);
    d.display();
    unsigned long espera = random(1500, 4000), t0 = millis();
    bool pronto = false;
    while (millis() - t0 < espera) { if (bB()) { pronto = true; break; } delay(2); }
    if (pronto) {
      luz(0, 0, 0); tono(200, 300);
      msg("Muy pronto!", "0 puntos", 900);
      esperarSoltar();
      continue;
    }
    luz(0, 0, 1);
    d.clearDisplay(); textoCentro("YA!", 22, 3); d.display();
    unsigned long tv = millis();
    tonoOn(1800);
    while (!bB() && millis() - tv < 1500) delay(1);
    unsigned long rt = millis() - tv;
    tonoOff();
    int pts = 0;
    float fj = (dificJuegos == 0) ? 1.3f : (dificJuegos == 2 ? 0.75f : 1.0f);
    if (rt < 1500) pts = rt < 350 * fj ? 3 : (rt < 600 * fj ? 2 : 1);
    total += pts;
    snprintf(buf, 24, "%lu ms  +%d", rt, pts);
    luz(0, 0, 0);
    msg("Tiempo", buf, 1200);
    esperarSoltar();
  }
  luz(0, 0, 0);
  snprintf(buf, 24, "%d de 9 puntos", total);
  msg("Fin", buf, 1500);
  puntosPor(total >= 7 ? 3 : (total >= 5 ? 2 : (total >= 3 ? 1 : 0)));
}

void mostrarSimon(int x) {
  d.clearDisplay(); d.setTextColor(C_W);
  textoCentro(x ? "B" : "A", 14, 5);
  d.display();
  luz(x == 0, 0, x == 1);
  tono(x ? 1500 : 900, dificJuegos == 0 ? 450 : (dificJuegos == 2 ? 230 : 350));
  luz(0, 0, 0);
  delay(150);
}
void jugarSimon() {
  esperarSoltar();
  byte sec[12];
  int n = 0, nivel = 0;
  char buf[24];
  msg("Simon dice", "Repeti con A y B", 1500);
  while (n < 12) {
    sec[n] = random(2);
    n++;
    msg("Mira...", "", 500);
    for (int i = 0; i < n; i++) mostrarSimon(sec[i]);
    msg("Tu turno", "", 300);
    bool ok = true;
    for (int i = 0; i < n && ok; i++) {
      unsigned long t0 = millis();
      while (!bA() && !bB()) {
        if (millis() - t0 > 5000) { ok = false; break; }
        delay(2);
      }
      if (!ok) break;
      int ch = bA() ? 0 : 1;
      mostrarSimon(ch);
      esperarSoltar();
      if (ch != sec[i]) ok = false;
    }
    if (!ok) { tono(200, 400); break; }
    nivel = n;
    delay(400);
  }
  snprintf(buf, 24, "Nivel %d", nivel);
  msg(nivel >= 12 ? "Perfecto!" : "Fin", buf, 1500);
  puntosPor(nivel >= 8 ? 3 : (nivel >= 5 ? 2 : (nivel >= 3 ? 1 : 0)));
}

bool vozGuardada(int i);
bool vozSonar(int i);
// canciones (las melodias de dominio publico de arriba) segun la emocion: 0 alegre, 1 tranquila, 2 enojada
void cantarEmocion(int emo) {
  if (dormida) return;
  static const int ALE[3] = { 3, 5, 6 };
  static const int CAL[3] = { 1, 2, 4 };
  int sg = (emo == 0) ? ALE[random(3)] : (emo == 1) ? CAL[random(3)] : 7;
  Mood mm = (emo == 2) ? M_ANGRY : M_HAPPY;
  unsigned long ini = millis();
  int n = SONG_LEN[sg];
  for (int i = 0; i < n && millis() - ini < 7000UL; i++) {
    int f = SONGS[sg][i * 2];
    unsigned long dur = (unsigned long)SONGS[sg][i * 2 + 1] * (unsigned long)SONG_MS[sg] * (emo == 2 ? 70UL : 100UL) / 100UL;
    if (f > 0) { spawnNota(); sonMusica = true; tonoOn(emo == 2 ? f / 2 : f); sonMusica = false; }
    unsigned long t0 = millis();
    while (millis() - t0 < dur) {
      dibujar(millis(), mm);
      if (bB()) { i = n; break; }
    }
    tonoOff();
    delay(20);
  }
  tonoOff();
  if (emo == 2) { enojo = c100(enojo - 6); }
  else { animo = c100(animo + (emo == 0 ? 5 : 3)); afecto += 0.4f; limAfe(); }
  anim(mm, 1200);
}
void rabieta() {
  if (dormida) return;
  for (int i = 0; i < 4; i++) {
    tono(220 - i * 25, 120);
    delay(40);
    tono(160 - i * 20, 160);
    unsigned long t0 = millis();
    while (millis() - t0 < 350) dibujar(millis(), M_ANGRY);
    if (bB()) break;
  }
  enojo = c100(enojo + 8);
  animo = c100(animo - 3);
  anim(M_ANGRY, 2500);
}
void cantar() {
  if (vozGuardada(14)) {
    strncpy(penBuf, "La la la...", 16); penBuf[16] = 0;
    penFin = millis() + 4000UL;
    dibujar(millis(), M_HAPPY);
    vozSonar(14);
  }
  int esc[7] = { 523, 587, 659, 698, 784, 880, 988 };
  for (int i = 0; i < 8; i++) {
    int f = esc[random(7)];
    spawnNota();
    sonMusica = true; tonoOn(f); sonMusica = false;
    unsigned long t0 = millis();
    while (millis() - t0 < 190) dibujar(millis(), M_HAPPY);
    tonoOff();
    delay(25);
  }
  animo = c100(animo + 5);
  atencion = c100(atencion + 5);
  afecto += 0.5f; limAfe();
  anim(M_HAPPY, 1000);
}


struct Obs { float x; byte t; bool on; };
void dibujarDino(int top, bool agachado, int frame) {
  int x = 12;
  if (!agachado) {
    d.fillRect(x + 2, top + 4, 8, 8, C_W);
    d.fillRect(x + 6, top, 6, 6, C_W);
    d.drawPixel(x + 9, top + 1, C_B);
    d.fillRect(x, top + 6, 3, 3, C_W);
    if (frame) d.fillRect(x + 3, top + 12, 2, 2, C_W); else d.fillRect(x + 7, top + 12, 2, 2, C_W);
  } else {
    d.fillRect(x, top + 2, 12, 5, C_W);
    d.fillRect(x + 9, top, 6, 5, C_W);
    d.drawPixel(x + 12, top + 1, C_B);
    if (frame) d.fillRect(x + 2, top + 6, 2, 2, C_W); else d.fillRect(x + 8, top + 6, 2, 2, C_W);
  }
}
void jugarDino() {
  esperarSoltar();
  msg("Dinosaurio", "B salta  A agacha", 1500);
  const int gy = 56;
  Obs ob[3];
  for (int i = 0; i < 3; i++) ob[i].on = false;
  float dyy = 0, vyy = 0, groundOff = 0, pf = 0, sp = 3.0f;
  float baseDino = (dificJuegos == 0) ? 2.5f : (dificJuegos == 2 ? 3.6f : 3.0f);
  long puntos = 0;
  int frame = 0, gap = 80;
  unsigned long tSalir = 0;
  char buf[24];
  bool muerto = false;
  while (!muerto) {
    unsigned long tf = millis();
    bool a = bA(), b = bB();
    if (a && b) {
      if (tSalir == 0) tSalir = millis();
      if (millis() - tSalir > 1200) break;
    } else tSalir = 0;
    bool ag = a && !b;
    if (b && !a && dyy == 0) { vyy = 7.5f; dyy = 0.01f; tono(1500, 6); }
    if (dyy > 0) {
      dyy += vyy;
      vyy -= 0.8f;
      if (ag) vyy -= 2.0f;
      if (dyy <= 0) { dyy = 0; vyy = 0; }
    }
    bool agachado = ag && dyy == 0;
    sp = baseDino + puntos / 500.0f;
    if (sp > 6.5f) sp = 6.5f;
    pf += sp * 0.1f;
    puntos = (long)pf;
    groundOff += sp;
    frame++;
    // mover y generar obstaculos
    float ultimo = -100;
    for (int i = 0; i < 3; i++) {
      if (ob[i].on) {
        ob[i].x -= sp;
        if (ob[i].x < -20) ob[i].on = false;
        else if (ob[i].x > ultimo) ultimo = ob[i].x;
      }
    }
    if (ultimo < 128 - gap) {
      for (int i = 0; i < 3; i++) {
        if (!ob[i].on) {
          ob[i].on = true;
          ob[i].x = 130;
          int r = random(100);
          if (puntos > 150 && r < 25) ob[i].t = 3;
          else ob[i].t = random(3);
          gap = random(60, 110) + (int)(sp * 8);
          break;
        }
      }
    }
    // colision
    int dxL = 12 + 2, dxR = 12 + 11;
    int dh = agachado ? 8 : 14;
    int dTop = gy - dh - (int)dyy + 2;
    int dBot = gy - (int)dyy - 1;
    for (int i = 0; i < 3 && !muerto; i++) {
      if (!ob[i].on) continue;
      int ow = 6, oh = 14, oTop;
      if (ob[i].t == 1) { ow = 8; oh = 22; }
      else if (ob[i].t == 2) { ow = 16; oh = 14; }
      else if (ob[i].t == 3) { ow = 14; oh = 8; }
      oTop = (ob[i].t == 3) ? 36 : gy - oh;
      int oL = (int)ob[i].x + 1, oR = (int)ob[i].x + ow - 1;
      int oB = oTop + oh - 1;
      if (oR > dxL && oL < dxR && oB > dTop && oTop < dBot) muerto = true;
    }
    // dibujo
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    snprintf(buf, 24, "HI%05d %05ld", recDino, puntos);
    d.setCursor(52, 0); d.print(buf);
    d.drawFastHLine(0, gy + 1, 128, C_W);
    for (int i = 0; i < 6; i++) {
      int gx = (int)((i * 23 + 12800L - (long)groundOff) % 128);
      d.drawPixel(gx, gy + 4 + (i % 2) * 2, C_W);
    }
    dibujarDino(gy - dh - (int)dyy, agachado, (frame / 4) % 2);
    for (int i = 0; i < 3; i++) {
      if (!ob[i].on) continue;
      int x = (int)ob[i].x;
      if (ob[i].t == 0) { d.fillRect(x + 2, gy - 14, 2, 14, C_W); d.fillRect(x, gy - 10, 6, 2, C_W); }
      else if (ob[i].t == 1) { d.fillRect(x + 3, gy - 22, 3, 22, C_W); d.fillRect(x, gy - 14, 8, 3, C_W); d.fillRect(x, gy - 18, 2, 5, C_W); d.fillRect(x + 6, gy - 18, 2, 5, C_W); }
      else if (ob[i].t == 2) {
        d.fillRect(x + 2, gy - 14, 2, 14, C_W); d.fillRect(x, gy - 10, 6, 2, C_W);
        d.fillRect(x + 11, gy - 14, 2, 14, C_W); d.fillRect(x + 9, gy - 10, 6, 2, C_W);
      } else {
        d.fillRect(x + 3, 38, 8, 3, C_W); d.drawPixel(x, 38, C_W);
        d.drawPixel(x + 12, 37, C_W);
        if ((frame / 5) % 2) d.fillRect(x + 4, 36, 5, 2, C_W); else d.fillRect(x + 4, 41, 5, 2, C_W);
      }
    }
    d.display();
    while (millis() - tf < 30) delay(1);
  }
  if (muerto) {
    tono(300, 150); tono(200, 300);
    if (puntos > recDino) recDino = (int)puntos;
    snprintf(buf, 24, "Puntos %ld", puntos);
    msg("GAME OVER", buf, 1800);
  }
  esperarSoltar();
  puntosPor((int)(puntos / 150));
}


void pasoTiempo() {
  unsigned long n = millis();
  if (n - tStats >= 1000) { tStats = n; actualizarStats(); }
}
bool cuentaAtras(const char* titulo, unsigned long ms) {
  unsigned long ini = millis(), tSalir = 0;
  luz(0, 0, 0);
  while (millis() - ini < ms) {
    unsigned long now = millis();
    pasoTiempo();
    bool a = bA(), b = bB();
    if (a && b) { if (tSalir == 0) tSalir = now; if (now - tSalir > 1200) return false; }
    else tSalir = 0;
    unsigned long rest = (ms - (now - ini)) / 1000UL;
    char buf[8]; snprintf(buf, 8, "%02lu:%02lu", rest / 60UL, rest % 60UL);
    d.clearDisplay(); d.setTextColor(C_W);
    textoCentro(titulo, 0, 1);
    textoCentro(buf, 11, 3);
    d.drawRoundRect(8, 38, 112, 6, 2, C_W);
    d.fillRoundRect(8, 38, (int)(112UL * (now - ini) / ms), 6, 2, C_W);
    bool pest = (now % 4000UL) < 150UL;
    int eh = pest ? 2 : 11;
    d.fillRoundRect(34, 56 - eh / 2, 20, eh, 4, C_W);
    d.fillRoundRect(74, 56 - eh / 2, 20, eh, 4, C_W);
    if (!pest) { d.fillCircle(44, 57, 2, C_B); d.fillCircle(84, 57, 2, C_B); }
    d.display();
    delay(100);
  }
  return true;
}
void modoFoco() {
  esperarSoltar();
  msg("Foco 25 min", "A+B = salir", 1500);
  if (!cuentaAtras("A estudiar!", 1500000UL)) { msg("Cancelado", "", 900); esperarSoltar(); return; }
  for (int i = 0; i < 3; i++) { sndFeliz(); luz(i == 0, i == 1, i == 2); delay(80); }
  luz(0, 0, 0);
  animo = c100(animo + 10); atencion = c100(atencion + 10);
  afecto += 2; limAfe();
  msg("Muy bien!", "Descansa 5 min", 1500);
  if (cuentaAtras("Descanso", 300000UL)) { sndAtencion(); msg("Se acabo", "el descanso", 1200); }
  esperarSoltar();
  anim(M_HAPPY, 1500);
}

// ---------- WiFi de casa: hora ----------
bool conectarCasa(unsigned long ms) {
  if (!wifiSsid[0]) return false;
  WiFi.mode(WIFI_STA);
  WiFi.begin(wifiSsid, wifiPass);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < ms) delay(100);
  return WiFi.status() == WL_CONNECTED;
}
void desconectarCasa() { WiFi.disconnect(true); WiFi.mode(WIFI_OFF); }
bool sincronizarHora() {
  if (!wifiSsid[0]) return false;
  if (!conectarCasa(9000)) { desconectarCasa(); return false; }
  configTime((long)tzHoras * 3600L, 0, "pool.ntp.org", "time.google.com");
  struct tm ti;
  bool ok = false;
  for (int i = 0; i < 30 && !ok; i++) ok = getLocalTime(&ti, 300);
  if (ok) { minBase = ti.tm_hour * 60 + ti.tm_min; milBase = millis(); horaOk = true; }
  desconectarCasa();
  return ok;
}
// ---------- WiFi: pagina de configuracion ----------
void guardar();
Mood calcMood(unsigned long now);
WebServer web(80);
int pedido = 0;
int ci(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }
String limpiar(String t, unsigned int mx) {
  String o = "";
  for (unsigned int i = 0; i < t.length() && o.length() < mx; i++) {
    char c = t[i];
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == ' ') o += c;
  }
  return o;
}
String asciiRaw(String t, unsigned int mx) {
  String o = "";
  for (unsigned int i = 0; i < t.length() && o.length() < mx; i++) {
    char c = t[i];
    if (c >= 32 && c <= 126) o += c;
  }
  return o;
}
String hs(const char* s) {
  String o = "";
  for (; *s; s++) {
    char c = *s;
    if (c == '&') o += "&amp;";
    else if (c == '<') o += "&lt;";
    else if (c == '>') o += "&gt;";
    else if (c == '\'') o += "&#39;";
    else if (c == '"') o += "&quot;";
    else o += c;
  }
  return o;
}
String opcion(int v, int actual, String txt) {
  String o = "<option value=";
  o += String(v);
  o += (v == actual) ? " selected>" : ">";
  o += txt;
  o += "</option>";
  return o;
}
String selec(const char* nm, const char* etq, int actual, String lista) {
  String h = "<label>";
  h += etq;
  h += "</label><select name=";
  h += nm;
  h += ">";
  int idx = 0;
  unsigned int ini = 0;
  for (unsigned int k = 0; k <= lista.length(); k++) {
    if (k == lista.length() || lista[k] == '|') {
      h += opcion(idx, actual, lista.substring(ini, k));
      idx++;
      ini = k + 1;
    }
  }
  h += "</select>";
  return h;
}
const char PG_A[] PROGMEM = R"rawliteral(<!DOCTYPE html><html><head><meta charset='utf-8'><meta name=viewport content='width=device-width,initial-scale=1'><link rel=manifest href='/manifest.json'><meta name=theme-color content='#14103a'><meta name=mobile-web-app-capable content=yes><style>
*{box-sizing:border-box}
body{margin:0;font-family:'Trebuchet MS',Verdana,sans-serif;color:#fff;background:linear-gradient(#1b1464,#2a1a7a 55%,#16124d);min-height:100vh}
.w{max-width:480px;margin:0 auto;padding:12px 12px 100px;position:relative;z-index:1}
.cl{position:fixed;background:#3f58cf;opacity:.7;clip-path:polygon(0 100%,0 60%,15% 60%,15% 40%,35% 40%,35% 0,65% 0,65% 40%,85% 40%,85% 60%,100% 60%,100% 100%);z-index:0}
.gr{position:fixed;left:0;right:0;bottom:0;height:34px;background:#1f8a6e;opacity:.55;clip-path:polygon(0 40%,6% 40%,6% 0,12% 0,12% 50%,24% 50%,24% 20%,30% 20%,30% 60%,46% 60%,46% 10%,52% 10%,52% 50%,70% 50%,70% 0,76% 0,76% 40%,100% 40%,100% 100%,0 100%);z-index:0}
.top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ib{width:52px;height:52px;border-radius:14px;border:3px solid #9a7cf5;background:#2b2370;font-size:24px;padding:0;margin:0;color:#fff;flex:none}
.tt{text-align:center;flex:1;min-width:0}
.tt b{display:block;font-size:clamp(26px,9vw,40px);letter-spacing:2px;color:#ffd84a;-webkit-text-stroke:2px #2a1a00;paint-order:stroke fill;text-shadow:0 4px 0 #b8650a;line-height:1.1;overflow-wrap:anywhere}
.sub{display:inline-block;margin-top:6px;padding:4px 12px;border:2px solid #9a7cf5;border-radius:20px;background:#1d1759;font-size:11px;font-weight:bold;letter-spacing:1px;color:#e6dcff}
.mas{text-align:center;position:relative;margin-top:14px}
@keyframes bo{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.mas svg{animation:bo 1.6s ease-in-out infinite}
.bub{position:absolute;right:12%;top:0;background:#fff;border-radius:16px;padding:4px 10px;font-size:26px}
.mood{display:inline-block;margin-top:-4px;padding:6px 26px;border-radius:20px;border:3px solid #8cf05a;background:#5fd33a;color:#12400a;font-weight:bold;font-size:20px;box-shadow:0 3px 0 #2d8a1c}
.mg{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0 10px}
.mb{border:0;border-radius:18px;padding:12px 2px;font-size:15px;font-weight:bold;color:#1d1450;font-family:inherit;box-shadow:0 4px 0 rgba(0,0,0,.35),inset 0 2px 0 rgba(255,255,255,.5);margin:0;display:flex;flex-direction:column;align-items:center;gap:2px}
.mb i{font-style:normal;font-size:30px;line-height:1.1}
.y{background:linear-gradient(#ffd85a,#f5a623)}.p{background:linear-gradient(#c9a2ff,#9a64f0)}.c{background:linear-gradient(#8fe9ff,#45c4f0)}
.b{background:linear-gradient(#7fb6ff,#4a8af0)}.k{background:linear-gradient(#ff9ac8,#f0568f)}.l{background:linear-gradient(#d9c4ff,#b293f0)}
.qr{display:flex;gap:10px}
.qr button{flex:1;margin:0;padding:11px;font-size:16px;font-weight:bold;font-family:inherit;color:#fff;border:3px solid #9a7cf5;border-radius:16px;background:#2b2370}
.cg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:10px}
.cg button{margin:0;padding:10px 0;font-size:24px;border:3px solid #9a7cf5;border-radius:14px;background:#2b2370;color:#fff}
.st{border:3px solid #7b5fe0;border-radius:18px;background:#1a1553;padding:12px 14px;margin-top:16px}
.st h4{margin:0 0 6px;font-size:20px}
.row{display:flex;align-items:center;gap:8px;margin:9px 0;font-size:15px}
.row .l{width:104px;flex:none}
.bar{flex:1;height:16px;background:#2f3a86;border-radius:10px;overflow:hidden;border:2px solid #121040}
.bar div{height:100%;width:0;border-radius:10px;transition:width .6s}
.row em{width:44px;text-align:right;font-style:normal;font-weight:bold}
.inf{font-size:13px;color:#b9a8ff;margin-top:8px}
.pn{display:none;background:#1a1553;border:3px solid #7b5fe0;border-radius:18px;padding:12px 14px;margin-top:16px}
.pn h3{margin:0 0 6px;font-size:22px;color:#ffd84a}
label{display:block;margin-top:10px;color:#b9a8ff;font-size:14px;font-weight:bold}
input,select{width:100%;font-size:17px;padding:10px;margin:4px 0;border-radius:12px;border:2px solid #6a4fd8;background:#241c6b;color:#fff;font-family:inherit}
.bk,.rd{width:100%;display:block;margin:14px 0 0;padding:12px;font-size:17px;font-weight:bold;font-family:inherit;border:0;border-radius:14px;color:#fff;background:#4a3fb0}
.rd{background:linear-gradient(#ff8a8a,#e03a3a)}
.sv{position:fixed;left:0;right:0;bottom:0;padding:10px 14px;background:rgba(20,15,70,.96);display:none;z-index:5}
.sv button{width:100%;max-width:456px;display:block;margin:0 auto;padding:14px;font-size:20px;font-weight:bold;font-family:inherit;border:0;border-radius:16px;background:linear-gradient(#8cf05a,#3eb21f);color:#0f3a05;box-shadow:0 4px 0 #2a7d14}
</style></head><body>
<div class=cl style='left:4%;top:230px;width:90px;height:44px'></div><div class=cl style='right:4%;top:280px;width:70px;height:36px'></div><div class=gr></div>
<div class=w><div class=top><button type=button class=ib onclick="go('')">&#127968;</button><div class=tt><b>)rawliteral";

const char PG_B[] PROGMEM = R"rawliteral(</b><span class=sub>&#9829; TU MASCOTA VIRTUAL &#9829;</span></div><button type=button class=ib onclick="go('p7')">&#9881;&#65039;</button></div>
<div id=home>
<div class=mas><div class=bub id=bu>&#128172;</div>
<svg viewBox='0 0 220 190' width=210><ellipse cx=110 cy=176 rx=80 ry=10 fill='#120d45'/>
<g stroke='#2a1a00' stroke-width=5 stroke-linejoin=round>
<polygon points='40,74 66,38 98,58 72,88' fill='#f0a020'/>
<polygon points='52,70 80,44 184,44 164,70' fill='#d98a12'/>
<rect x=52 y=70 width=112 height=96 rx=10 fill='#ffc93c'/>
<polygon points='52,70 40,58 40,150 52,166' fill='#e8920f'/></g>
<g id=e1><circle cx=88 cy=112 r=6 fill='#2a1a00'/><circle cx=128 cy=112 r=6 fill='#2a1a00'/></g>
<g id=e2 style='display:none' fill=none stroke='#2a1a00' stroke-width=4 stroke-linecap=round><path d='M80 114q8-12 16 0'/><path d='M120 114q8-12 16 0'/></g>
<path d='M98 126q10 14 20 0z' fill='#e5334f' stroke='#2a1a00' stroke-width=3 stroke-linejoin=round/>
<circle cx=76 cy=128 r=6 fill='#ff8fb0' opacity=.8/><circle cx=140 cy=128 r=6 fill='#ff8fb0' opacity=.8/></svg><br>
<span class=mood id=mt>...</span></div>
<div class=mg>
<button type=button class='mb y' onclick="go('p1')"><i>&#129706;</i>Identidad</button>
<button type=button class='mb p' onclick="go('p2')"><i>&#128064;</i>Ojos</button>
<button type=button class='mb c' onclick="go('p3')"><i>&#128678;</i>Luces</button>
<button type=button class='mb b' onclick="go('p4')"><i>&#128266;</i>Sonido</button>
<button type=button class='mb k' onclick="go('p5')"><i>&#127769;</i>Horario</button>
<button type=button class='mb l' onclick="go('p6')"><i>&#127918;</i>Dificultad</button>
<button type=button class='mb c' onclick="go('p8')"><i>&#128172;</i>Frases</button>
<button type=button class='mb y' onclick="go('p9')"><i>&#128339;</i>WiFi</button>
<button type=button class='mb k' onclick="go('p10')"><i>&#128276;</i>Avisos</button>
<button type=button class='mb y' onclick="go('p12')"><i>&#9200;</i>Reloj y alarma</button>
<button type=button class='mb p' onclick="location='/ia'"><i>&#129302;</i>Hablar IA</button>
<button type=button class='mb c' onclick="go('p11')"><i>&#9881;&#65039;</i>Servo e IR</button></div>
<div class=qr><button type=button onclick='a("/cantar")'>&#127908; Cantar</button><button type=button onclick='a("/bailar")'>&#128131; Bailar</button></div>
<div class=cg><button type=button onclick='a("/a?c=10")'>&#127822;</button><button type=button onclick='a("/a?c=11")'>&#127828;</button><button type=button onclick='a("/a?c=12")'>&#127846;</button><button type=button onclick='a("/a?c=13")'>&#127858;</button><button type=button onclick='a("/a?c=14")'>&#127798;&#65039;</button>
<button type=button onclick='a("/a?c=20")'>&#9995;</button><button type=button onclick='a("/a?c=21")'>&#129529;</button><button type=button onclick='a("/a?c=22")'>&#128138;</button><button type=button onclick='a("/a?c=23")'>&#128564;</button><button type=button onclick='a("/a?c=24")'>&#127873;</button>
<button type=button onclick='a("/a?c=25")'>&#128705;</button><button type=button onclick='a("/a?c=26")'>&#128161;</button><button type=button onclick='a("/a?c=27")'>&#128544;</button></div>
<div class=st><h4>&#128250; Pantalla</h4><canvas id=cv width=128 height=64 style='width:100%;image-rendering:pixelated;background:#000;border-radius:8px'></canvas></div>
<div class=st><h4>&#128062; Estado de )rawliteral";

const char PG_C[] PROGMEM = R"rawliteral(</h4>
<div class=row><span class=l>&#127860; Comida</span><div class=bar><div id=b0 style='background:#ffb020'></div></div><em id=v0>-</em></div>
<div class=row><span class=l>&#128522; Felicidad</span><div class=bar><div id=b1 style='background:#ff6fb5'></div></div><em id=v1>-</em></div>
<div class=row><span class=l>&#9889; Energia</span><div class=bar><div id=b2 style='background:#35b8ff'></div></div><em id=v2>-</em></div>
<div class=row><span class=l>&#128064; Atencion</span><div class=bar><div id=b3 style='background:#3de0a0'></div></div><em id=v3>-</em></div>
<div class=row><span class=l>&#128162; Enojo</span><div class=bar><div id=b4 style='background:#ff5a5a'></div></div><em id=v4>-</em></div>
<div class=row><span class=l>&#128705; Higiene</span><div class=bar><div id=b5 style='background:#7ee0ff'></div></div><em id=v5>-</em></div>
<div class=row><span class=l>&#128207; Disciplina</span><div class=bar><div id=b6 style='background:#c9a2ff'></div></div><em id=v6>-</em></div>
<div class=inf>Afecto: <b id=af></b> &nbsp;&middot;&nbsp; Hora: <b id=hr></b></div>
<div class=inf>Etapa: <b id=et></b> &nbsp;&middot;&nbsp; Caquitas: <b id=ck></b></div>
<div class=inf>Clima: <b id=cl></b> &nbsp;&middot;&nbsp; Peso: <b id=pe>-</b></div></div>
<div class=st><h4>&#127777;&#65039; Ambiente</h4><div class=inf style='font-size:20px'>Temperatura: <b id=tp>-</b><br>Humedad: <b id=hu>-</b></div></div>
</div>
<form action=/g><input type=hidden name=hm id=hm value=-1>
)rawliteral";

const char PG_D[] PROGMEM = R"rawliteral(<div class=sv id=sv><button>&#128190; Guardar</button></div></form></div>
<script>
var PH=['Todo bien!','Tengo sue\u00f1o...','Zzz...','Tengo hambre!','Mirame!','Estoy enojada!','Estoy feliz!','Nam nam!','Que susto!','Te escucho...','Que ruido!','A bailar!','Estoy enfermita...'];
var IC=['\ud83d\udcac','\ud83d\ude34','\ud83d\udca4','\ud83c\udf54','\ud83d\udc40','\ud83d\udca2','\u2764\ufe0f','\ud83d\ude0b','\u2757','\ud83d\udc42','\ud83d\udd0a','\ud83c\udfb5','\ud83e\udd12'];
function g(i){return document.getElementById(i);}
function a(u){fetch(u);}
function go(p){g('home').style.display=p?'none':'block';var q=document.querySelectorAll('.pn');for(var i=0;i<q.length;i++){q[i].style.display=(q[i].id==p)?'block':'none';}g('sv').style.display=(p&&p!='p7')?'block':'none';window.scrollTo(0,0);}
function pn(){if(g('home').style.display=='none')return;fetch('/p').then(function(r){return r.arrayBuffer();}).then(function(b){var a=new Uint8Array(b),c=g('cv').getContext('2d'),im=c.createImageData(128,64);for(var x=0;x<128;x++)for(var y=0;y<64;y++){var on=(a[x+(y>>3)*128]>>(y&7))&1,i=(y*128+x)*4;im.data[i]=on?150:5;im.data[i+1]=on?240:5;im.data[i+2]=on?255:20;im.data[i+3]=255;}c.putImageData(im,0,0);});}
function e(){fetch('/e').then(function(r){return r.text();}).then(function(t){var v=t.split(',');for(var i=0;i<5;i++){g('b'+i).style.width=v[i]+'%';g('v'+i).innerText=v[i]+'%';}
var m=parseInt(v[7]);g('mt').innerText=PH[m];g('bu').innerText=IC[m];var h=(m==2||m==6||m==7||m==11);g('e1').style.display=h?'none':'inline';g('e2').style.display=h?'inline':'none';
g('af').innerText=v[5];g('hr').innerText=(v[6]<0?'sin hora':v[6]+' h');g('et').innerText=['Bebe','Joven','Adulta'][v[8]]+' ('+v[9]+' h)';g('ck').innerText=v[10];g('cl').innerText=(v[12]==99?'sin dato':v[12]+' C '+['','lluvia','calor','frio'][v[13]]);g('tp').innerText=(v[14]=='x'?'sin sensor':v[14]+' \u00b0C');g('hu').innerText=(v[15]=='x'?'sin sensor':v[15]+' %');if(v.length>18){g('pe').innerText=v[16]+' g';for(var j=5;j<7;j++){g('b'+j).style.width=v[12+j]+'%';g('v'+j).innerText=v[12+j]+'%';}}});}
setInterval(e,2000);e();setInterval(pn,600);var f=new Date();g('hm').value=f.getHours()*60+f.getMinutes();
</script></body></html>)rawliteral";

void paginaWeb() {
  String SN = "No|Si", LUZ = "Apagada|Roja|Amarilla|Verde", DIF = "Facil|Normal|Dificil", horas = "";
  for (int i = 0; i < 24; i++) { horas += String(i); if (i < 23) horas += "|"; }
  String nm = nombre[0] ? String(nombre) : String("Mascota");
  String nm2 = nm;
  nm.toUpperCase();
  const char* VOLVER = "<button type=button class=bk onclick=\"go('')\">&#11013; Volver al inicio</button></div>";
  String h;
  h.reserve(28000);
  h += PG_A;
  h += nm;
  h += PG_B;
  h += nm2;
  h += PG_C;
  // ---- Identidad ----
  h += "<div class=pn id=p1><h3>&#129706; Identidad</h3><label>Nombre</label><input name=n maxlength=10 value='";
  h += nombre;
  h += "'><label>Mensaje de bienvenida</label><input name=s maxlength=12 value='";
  h += saludo;
  h += "'><label>Tu nombre (para saludarte)</label><input name=u maxlength=10 value='";
  h += duenio;
  h += "'>";
  h += selec("t", "Personalidad", tipo, "Dormilona|Glotona|Mimosa|Gruniona");
  h += VOLVER;
  // ---- Ojos ----
  h += "<div class=pn id=p2><h3>&#128064; Ojos</h3>";
  h += selec("o", "Estilo", ojoTipo, "Redondeados|Cuadrados|Circulares|Kawaii|Ovalados altos|Ovalados anchos|Con pestanas|Corazones|Robot|Ciclope|Estrellas");
  h += selec("z", "Tamano", ojoTam, "Chicos|Medianos|Grandes");
  h += selec("p", "Separacion", ojoSep, "Cerca|Normal|Lejos");
  h += selec("b", "Parpadeo", parpadeo, "Lento|Normal|Rapido");
  h += selec("g", "Guinos", guinoFreq, "Nunca|A veces|Seguido");
  h += selec("vi", "Vida de los ojos (mira, se aburre, hace caras)", vida, "Quieta|Normal|Mucha");
  h += VOLVER;
  // ---- Luces ----
  h += "<div class=pn id=p3><h3>&#128678; Semaforo</h3>";
  h += selec("l0", "Luz normal", lucesAnimo[0], LUZ);
  h += selec("l1", "Luz feliz", lucesAnimo[1], LUZ);
  h += selec("l2", "Luz hambre", lucesAnimo[2], LUZ);
  h += selec("l3", "Luz enojo", lucesAnimo[3], LUZ);
  h += VOLVER;
  // ---- Sonido ----
  h += "<div class=pn id=p4><h3>&#128266; Sonido</h3>";
  h += selec("pi", "Pitidos de avisos", pitidos ? 1 : 0, "No|Si");
  h += selec("mu", "Musica al bailar y cantar (notas)", musicaOn ? 1 : 0, "No|Si");
  h += selec("ca", "Cancion para bailar", cancionSel, "Al azar|Cumpleanos|Para Elisa|Oda a la alegria|Estrellita|Jingle Bells|La cucaracha|Gladiadores|Marcha turca");
  h += "<label>Volumen: 0 a 100</label><input type=range name=v min=0 max=100 value='";
  h += String(volPct);
  h += "'>";
  h += selec("x", "Voz del buzzer", voz, "Normal|Aguda|Grave|Robot");
  h += selec("se", "Sensibilidad del microfono", sensib, "Baja|Normal|Alta");
  h += selec("fi", "Modo fiesta (baila con cualquier sonido)", modoFiesta ? 1 : 0, SN);
  h += VOLVER;
  // ---- Horario ----
  h += "<div class=pn id=p5><h3>&#127769; Horario</h3>";
  h += selec("ho", "Dormir y callarse de noche", horarioOn ? 1 : 0, SN);
  h += selec("hd", "Se duerme a las", dormirDesde, horas);
  h += selec("hh", "Se despierta a las", dormirHasta, horas);
  h += selec("sn", "Silencio total de noche", silencioNoche ? 1 : 0, SN);
  h += VOLVER;
  // ---- Dificultad ----
  h += "<div class=pn id=p6><h3>&#127918; Dificultad</h3>";
  h += selec("di", "Hambre y cansancio", dificultad, DIF);
  h += selec("dj", "Juegos", dificJuegos, DIF);
  h += VOLVER;
  // ---- Frases ----
  const char* FN[10] = { "Normal", "Hambre", "Sueno", "Feliz", "Enojo", "Solita", "Enferma", "Lluvia", "Calor", "Frio" };
  h += "<div class=pn id=p8><h3>&#128172; Frases</h3>";
  h += selec("ff", "Cada cuanto habla", fraseFreq, "Nunca|A veces|Seguido");
  for (int i = 0; i < 10; i++) {
    h += "<label>Cuando esta: ";
    h += FN[i];
    h += "</label><input name=f";
    h += String(i);
    h += " maxlength=16 value='";
    h += hs(frases[i]);
    h += "'>";
  }
  h += "<div class=inf>Maximo 16 letras. Sin tildes ni enie.</div>";
  h += VOLVER;
  // ---- WiFi de casa ----
  h += "<div class=pn id=p9><h3>&#128339; WiFi de casa</h3><div class=inf>Sirve para poner la hora sola, ver el clima y, si la dejas conectada, controlarla desde tu WiFi sin pasar por la red Mascota. Mantene B al prender para que no se conecte.</div>";
  h += "<label>WiFi de casa (nombre)</label><input name=ws maxlength=32 value='";
  h += hs(wifiSsid);
  h += "'><label>Clave del WiFi (vacio = no cambiar)</label><input name=wp type=password maxlength=63>";
  h += selec("wsi", "Mantener conectada (control desde el cel)", wifiSiempre ? 1 : 0, SN);
  h += "<label>Zona horaria (Argentina = -3)</label><input name=tz type=number min=-12 max=14 value=";
  h += String(tzHoras);
  h += ">";
  h += selec("cli", "Reaccionar al clima", climaOn ? 1 : 0, SN);
  h += "<label>Latitud de tu ciudad</label><input name=lat maxlength=9 value='";
  h += hs(latS);
  h += "'><label>Longitud</label><input name=lon maxlength=9 value='";
  h += hs(lonS);
  h += "'><div class=inf>Por defecto Buenos Aires. Si estas en otra ciudad, busca sus coordenadas en el mapa del celular. Si la dejas conectada, la direccion aparece en su pantalla al prender y en Mas > WiFi.</div>";
  h += VOLVER;
  // ---- Recordatorios ----
  h += "<div class=pn id=p10><h3>&#128276; Recordatorios</h3><div class=inf>Pone la hora y elegi que avisa. Hora vacia = apagado. Necesita tener la hora (WiFi de casa o guardar desde esta pagina).</div>";
  for (int r = 0; r < 4; r++) {
    char hh[8] = "";
    if (rMin[r] >= 0) snprintf(hh, 8, "%02d:%02d", rMin[r] / 60, rMin[r] % 60);
    String nmT = String("r") + String(r) + "t";
    h += "<label>Recordatorio ";
    h += String(r + 1);
    h += "</label><input type=time name=r";
    h += String(r);
    h += "h value='";
    h += hh;
    h += "'>";
    h += selec(nmT.c_str(), "Avisa", rTipo[r], "Tomar agua|Hacer una pausa|Ir a dormir|Estudiar (foco)");
  }
  h += VOLVER;
  // ---- Servo e infrarrojo ----
  h += "<div class=pn id=p11><h3>&#9881; Servo e infrarrojo</h3>";
  h += selec("sv", "Servo (gira cuando esta contenta o baila)", servoOn ? 1 : 0, SN);
  h += selec("ir", "Sensor infrarrojo (saludo y mimos con la mano)", irOn ? 1 : 0, SN);
  h += selec("dh", "Sensor de temperatura y humedad", dhtOn ? 1 : 0, SN);
  h += VOLVER;
  // ---- Reloj y alarma ----
  h += "<div class=pn id=p12><h3>&#9200; Reloj y alarma</h3><div class=inf>Despues de un rato sin usarla, la pantalla muestra fecha, hora y temperatura. Se apaga al tocarla o pasar la mano.</div>";
  h += selec("rl", "Reloj automatico cuando no se usa", relojAuto ? 1 : 0, SN);
  int ridx = 4;
  for (int q = 0; q < 7; q++) if (RELOJ_OPC[q] == relojMin) ridx = q;
  h += selec("rlm", "Pasa a reloj despues de", ridx, "1 minuto|2 minutos|5 minutos|10 minutos|15 minutos|30 minutos|1 hora");
  h += "<button type=button class=bk onclick='a(\"/a?c=30\")'>&#9200; Activar reloj ahora</button>";
  h += "<div class=inf style='margin-top:14px'><b>&#128276; Alarma</b>: suena la melodia y te dice la hora y la temperatura. Necesita la hora (WiFi de casa). Para que lo diga hablando, activa la voz de Google en Hablar IA; si no, lo muestra en pantalla.</div>";
  h += selec("al", "Alarma", alOn ? 1 : 0, SN);
  char ah[8];
  snprintf(ah, 8, "%02d:%02d", alMin / 60, alMin % 60);
  h += "<label>Hora de la alarma</label><input type=time name=alh value='";
  h += ah;
  h += "'>";
  h += selec("ald", "Dias", alDias, "Todos los dias|Lunes a viernes|Fines de semana");
  h += selec("alc", "Melodia", alMel, "Cumple|Elisa|Oda alegria|Estrellita|Jingle Bells|Cucaracha|Gladiadores|Marcha turca");
  h += selec("alv", "Decir la hora y la temperatura", alHabla ? 1 : 0, SN);
  h += "<button type=button class=bk onclick='a(\"/a?c=31\")'>&#128266; Probar alarma (guarda antes los cambios)</button>";
  h += VOLVER;
  // ---- Ajustes (engranaje) ----
  h += "<div class=pn id=p7><h3>&#9881; Ajustes</h3>";
  h += "<button type=button class=rd onclick='if(confirm(\"Seguro?\"))a(\"/rs\")'>Reiniciar estadisticas</button>";
  h += "<button type=button class=rd onclick='if(confirm(\"Seguro?\"))a(\"/rr\")'>Borrar record del dino</button>";
  h += VOLVER;
  h += PG_D;
  web.send(200, "text/html", h);
}
void guardarWeb() {
  if (web.hasArg("u")) { String u = limpiar(web.arg("u"), 10); u.toCharArray(duenio, 12); }
  if (web.hasArg("n")) { String n = limpiar(web.arg("n"), 10); n.toCharArray(nombre, 12); }
  if (web.hasArg("s")) { String n = limpiar(web.arg("s"), 12); n.toCharArray(saludo, 13); }
  if (web.hasArg("t")) tipo = ci(web.arg("t").toInt(), 0, 3);
  if (web.hasArg("o")) ojoTipo = ci(web.arg("o").toInt(), 0, 10);
  if (web.hasArg("z")) ojoTam = ci(web.arg("z").toInt(), 0, 2);
  if (web.hasArg("p")) ojoSep = ci(web.arg("p").toInt(), 0, 2);
  if (web.hasArg("b")) parpadeo = ci(web.arg("b").toInt(), 0, 2);
  if (web.hasArg("vi")) vida = ci(web.arg("vi").toInt(), 0, 2);
  if (web.hasArg("g")) guinoFreq = ci(web.arg("g").toInt(), 0, 2);
  if (web.hasArg("l0")) lucesAnimo[0] = ci(web.arg("l0").toInt(), 0, 3);
  if (web.hasArg("l1")) lucesAnimo[1] = ci(web.arg("l1").toInt(), 0, 3);
  if (web.hasArg("l2")) lucesAnimo[2] = ci(web.arg("l2").toInt(), 0, 3);
  if (web.hasArg("l3")) lucesAnimo[3] = ci(web.arg("l3").toInt(), 0, 3);
  if (web.hasArg("v")) volPct = ci(web.arg("v").toInt(), 0, 100);
  if (web.hasArg("pi")) pitidos = web.arg("pi").toInt() == 1;
  if (web.hasArg("mu")) musicaOn = web.arg("mu").toInt() == 1;
  if (web.hasArg("ca")) { int c = web.arg("ca").toInt(); cancionSel = (c >= 0 && c <= N_SONGS) ? c : 0; }
  if (web.hasArg("x")) voz = ci(web.arg("x").toInt(), 0, 3);
  if (web.hasArg("se")) sensib = ci(web.arg("se").toInt(), 0, 2);
  if (web.hasArg("fi")) modoFiesta = web.arg("fi").toInt() == 1;
  if (web.hasArg("ho")) horarioOn = web.arg("ho").toInt() == 1;
  if (web.hasArg("hd")) dormirDesde = ci(web.arg("hd").toInt(), 0, 23);
  if (web.hasArg("hh")) dormirHasta = ci(web.arg("hh").toInt(), 0, 23);
  if (web.hasArg("sn")) silencioNoche = web.arg("sn").toInt() == 1;
  if (web.hasArg("di")) dificultad = ci(web.arg("di").toInt(), 0, 2);
  if (web.hasArg("dj")) dificJuegos = ci(web.arg("dj").toInt(), 0, 2);
  if (web.hasArg("ff")) fraseFreq = ci(web.arg("ff").toInt(), 0, 2);
  for (int i = 0; i < 10; i++) {
    String k = String("f") + String(i);
    if (web.hasArg(k.c_str())) { String s = asciiRaw(web.arg(k.c_str()), 16); s.toCharArray(frases[i], 17); }
  }
  if (web.hasArg("ws")) { String s = asciiRaw(web.arg("ws"), 32); if (s != String(wifiSsid)) wifiNuevo = true; s.toCharArray(wifiSsid, 33); }
  if (web.hasArg("wp") && web.arg("wp").length() > 0) { String s = asciiRaw(web.arg("wp"), 63); s.toCharArray(wifiPass, 64); wifiNuevo = true; }
  if (web.hasArg("tz")) tzHoras = ci(web.arg("tz").toInt(), -12, 14);
  if (web.hasArg("wsi")) { bool v = web.arg("wsi").toInt() == 1; if (v != wifiSiempre) wifiNuevo = true; wifiSiempre = v; }
  if (web.hasArg("cli")) climaOn = web.arg("cli").toInt() == 1;
  if (web.hasArg("sv")) servoOn = web.arg("sv").toInt() == 1;
  if (web.hasArg("ir")) irOn = web.arg("ir").toInt() == 1;
  if (web.hasArg("rl")) relojAuto = web.arg("rl").toInt() == 1;
  if (web.hasArg("rlm")) relojMin = RELOJ_OPC[ci(web.arg("rlm").toInt(), 0, 6)];
  if (web.hasArg("al")) alOn = web.arg("al").toInt() == 1;
  if (web.hasArg("alh")) { String v = web.arg("alh"); if (v.length() >= 5) alMin = ci(v.substring(0, 2).toInt(), 0, 23) * 60 + ci(v.substring(3, 5).toInt(), 0, 59); }
  if (web.hasArg("ald")) alDias = (byte)ci(web.arg("ald").toInt(), 0, 2);
  if (web.hasArg("alc")) alMel = (byte)ci(web.arg("alc").toInt(), 0, N_SONGS - 1);
  if (web.hasArg("alv")) alHabla = web.arg("alv").toInt() == 1;
  if (web.hasArg("dh")) { dhtOn = web.arg("dh").toInt() == 1; if (!dhtOn) ambOk = false; }
  if (web.hasArg("lat")) { String s = web.arg("lat"), o = ""; for (unsigned int q = 0; q < s.length() && o.length() < 9; q++) { char c = s[q]; if ((c >= '0' && c <= '9') || c == '.' || c == '-') o += c; } if (o.length() > 0) o.toCharArray(latS, 10); }
  if (web.hasArg("lon")) { String s = web.arg("lon"), o = ""; for (unsigned int q = 0; q < s.length() && o.length() < 9; q++) { char c = s[q]; if ((c >= '0' && c <= '9') || c == '.' || c == '-') o += c; } if (o.length() > 0) o.toCharArray(lonS, 10); }
  for (int r = 0; r < 4; r++) {
    String kh = String("r") + String(r) + "h";
    if (web.hasArg(kh.c_str())) {
      String v = web.arg(kh.c_str());
      rMin[r] = (v.length() >= 5) ? ci(v.substring(0, 2).toInt(), 0, 23) * 60 + ci(v.substring(3, 5).toInt(), 0, 59) : -1;
    }
    String kt = String("r") + String(r) + "t";
    if (web.hasArg(kt.c_str())) rTipo[r] = ci(web.arg(kt.c_str()).toInt(), 0, 3);
  }
  if (web.hasArg("hm")) {
    int hm = web.arg("hm").toInt();
    if (hm >= 0 && hm < 1440) { minBase = hm; milBase = millis(); horaOk = true; }
  }
  calcularMults();
  aplicarSens();
  guardar();
  web.send(200, "text/html", "<html><head><meta name=viewport content='width=device-width,initial-scale=1'></head><body style='font-family:sans-serif;background:#111;color:#fff;padding:30px'><h2>Guardado!</h2><a style='color:#2d9cff;font-size:22px' href='/'>Volver</a></body></html>");
}
void hEstado() {
  String t = String((int)comida) + "," + String((int)energia) + "," + String((int)animo) + "," + String((int)atencion) + "," + String((int)enojo) + "," + String((int)afecto) + "," + String(horaActual()) + "," + String((int)calcMood(millis())) + "," + String(etapa) + "," + String((int)(edadMin / 60UL)) + "," + String(cacas) + "," + String(enferma ? 1 : 0) + "," + String(climaT) + "," + String((int)climaEst);
  t += "," + (ambOk ? String(ambT, 1) : String("x")) + "," + (ambOk ? String(ambH) : String("x"));
  t += "," + String(peso, 1) + "," + String((int)higiene) + "," + String((int)disciplina);
  web.send(200, "text/plain", t);
}
// enlace con la app del celular: todo el estado y el sensor en JSON
void hSync() {
  String j = "{\"tadi\":1,\"nombre\":\"";
  for (int i = 0; nombre[i] && i < 11; i++) { char c = nombre[i]; if (c >= 32 && c != '"' && c != '\\') j += c; }
  j += "\",\"comida\":" + String((int)comida) + ",\"energia\":" + String((int)energia) + ",\"animo\":" + String((int)animo);
  j += ",\"atencion\":" + String((int)atencion) + ",\"enojo\":" + String((int)enojo) + ",\"afecto\":" + String(afecto, 1);
  j += ",\"higiene\":" + String((int)higiene) + ",\"disciplina\":" + String((int)disciplina) + ",\"peso\":" + String(peso, 1);
  j += ",\"cacas\":" + String(cacas) + ",\"enferma\":" + String(enferma ? 1 : 0) + ",\"dormida\":" + String(dormida ? 1 : 0);
  j += ",\"luz\":" + String(luzApagada ? 1 : 0) + ",\"edadMin\":" + String(edadMin) + ",\"etapa\":" + String((int)etapa);
  j += ",\"mood\":" + String((int)calcMood(millis()));
  j += ",\"amb\":" + String(ambOk ? 1 : 0) + ",\"temp\":" + (ambOk ? String(ambT, 1) : String("0")) + ",\"hum\":" + String(ambOk ? ambH : 0);
  j += "}";
  web.sendHeader("Access-Control-Allow-Origin", "*");
  web.send(200, "application/json", j);
}
void hCantar() { pedido = 1; web.send(200, "text/plain", "ok"); }
void hBailar() { pedido = 2; web.send(200, "text/plain", "ok"); }
void hReset() {
  comida = 70; energia = 80; animo = 70; atencion = 60; enojo = 0; afecto = 0;
  peso = 5; higiene = 100; disciplina = 0;
  guardar();
  web.send(200, "text/plain", "ok");
}
void hAccion() { pedido = web.arg("c").toInt(); web.sendHeader("Access-Control-Allow-Origin", "*"); web.send(200, "text/plain", "ok"); }
void hPantalla() { web.sendHeader("Access-Control-Allow-Origin", "*"); web.send_P(200, "application/octet-stream", (const char*)d.getBuffer(), 1024); }
void hRecord() { recDino = 0; guardar(); web.send(200, "text/plain", "ok"); }
void pantallaWifi() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0); d.print("1) WiFi: Mascota");
  d.setCursor(0, 12); d.print("   clave: 12345678");
  d.setCursor(0, 26); d.print("2) Abri en el cel:");
  d.setCursor(0, 38); d.print("   192.168.4.1");
  d.setCursor(0, 54); d.print("B = salir");
  d.display();
}
void bailarWeb() {
  unsigned long fin = millis() + 14000UL;
  cancionReset();
  while (millis() < fin && !bB()) {
    unsigned long now = millis();
    cancionTick(now);
    semaforoEstado(M_DANCE, now);
    servoTick(now, M_DANCE);
    dibujar(now, M_DANCE);
  }
  tonoOff();
  cSuena = false;
  luz(0, 0, 0);
  animo = c100(animo + 4);
}

bool enRed();
// ---------- IA (Google Gemini) ----------
void utf8Add(String &o, unsigned int cp) {
  if (cp < 0x80) o += (char)cp;
  else if (cp < 0x800) { o += (char)(0xC0 | (cp >> 6)); o += (char)(0x80 | (cp & 0x3F)); }
  else if (cp < 0xD800 || cp > 0xDFFF) { o += (char)(0xE0 | (cp >> 12)); o += (char)(0x80 | ((cp >> 6) & 0x3F)); o += (char)(0x80 | (cp & 0x3F)); }
}
String iaAscii(String t) {
  String o = "";
  for (unsigned int i = 0; i < t.length() && o.length() < 600; i++) {
    unsigned char c = (unsigned char)t[i];
    if (c >= 32 && c <= 126) { o += (char)c; continue; }
    if (c == 10 || c == 13 || c == 9) { o += ' '; continue; }
    if (c == 0xC3 && i + 1 < t.length()) {
      unsigned char e = (unsigned char)t[++i];
      char r = 0;
      if (e == 0xA1) r = 'a'; else if (e == 0xA9) r = 'e'; else if (e == 0xAD) r = 'i'; else if (e == 0xB3) r = 'o'; else if (e == 0xBA || e == 0xBC) r = 'u';
      else if (e == 0xB1) r = 'n'; else if (e == 0x81) r = 'A'; else if (e == 0x89) r = 'E'; else if (e == 0x8D) r = 'I'; else if (e == 0x93) r = 'O';
      else if (e == 0x9A) r = 'U'; else if (e == 0x91) r = 'N';
      if (r) o += r;
    }
  }
  while (o.indexOf("  ") >= 0) o.replace("  ", " ");
  o.trim();
  return o;
}
String jsonEsc(String t) {
  String o = "";
  for (unsigned int i = 0; i < t.length(); i++) {
    char c = t[i];
    if (c == '"' || c == '\\') { o += '\\'; o += c; }
    else if ((unsigned char)c >= 32) o += c;
  }
  return o;
}
// ---- IA LOCAL: el celular corre llama-server (Termux) y la mascota le pregunta por tu WiFi ----
String jsonLeerTexto(const String &r, int a) {   // a = posicion despues de los dos puntos
  a = r.indexOf('"', a);
  if (a < 0) return "";
  a++;
  String o = "";
  for (unsigned int i = a; i < r.length() && o.length() < 700; i++) {
    char c = r[i];
    if (c == '"') break;
    if (c == '\\' && i + 1 < r.length()) {
      char e = r[++i];
      if (e == 'n' || e == 'r' || e == 't') o += ' ';
      else if (e == 'u' && i + 4 < r.length()) {
        unsigned int cp = 0;
        for (int h = 1; h <= 4; h++) {
          char hc = r[i + h];
          int hv = (hc >= '0' && hc <= '9') ? hc - '0' : ((hc >= 'a' && hc <= 'f') ? hc - 'a' + 10 : ((hc >= 'A' && hc <= 'F') ? hc - 'A' + 10 : 0));
          cp = cp * 16 + (unsigned int)hv;
        }
        utf8Add(o, cp);
        i += 4;
      } else o += e;
    } else o += c;
  }
  o.trim();
  return o;
}
String iaGroqPreguntar(String sis, String q, bool &ok) {
  ok = false;
  if (!qKey[0]) return "Falta pegar la clave de Groq (abajo).";
  WiFiClientSecure cl;
  cl.setInsecure();
  if (!cl.connect("api.groq.com", 443)) return "No pude conectar con Groq.";
  bool oss = String(qMod).startsWith("openai/");
  String body = "{\"model\":\"";
  body += qMod;
  body += "\",\"messages\":[{\"role\":\"system\",\"content\":\"";
  body += jsonEsc(sis);
  body += "\"},{\"role\":\"user\",\"content\":\"";
  body += jsonEsc(q);
  body += "\"}],\"temperature\":1.0,\"stream\":false,";
  if (oss) body += "\"reasoning_effort\":\"low\",\"include_reasoning\":false,\"max_completion_tokens\":400}";
  else body += "\"max_tokens\":120}";
  String rq = "POST /openai/v1/chat/completions HTTP/1.0\r\nHost: api.groq.com\r\nAuthorization: Bearer ";
  rq += qKey;
  rq += "\r\nContent-Type: application/json\r\nContent-Length: ";
  rq += String((int)body.length());
  rq += "\r\nConnection: close\r\n\r\n";
  rq += body;
  cl.write((const uint8_t*)rq.c_str(), rq.length());
  String r = "";
  unsigned long t1 = millis();
  while ((cl.connected() || cl.available()) && millis() - t1 < 20000UL && r.length() < 9000) {
    while (cl.available() && r.length() < 9000) r += (char)cl.read();
    delay(2);
  }
  cl.stop();
  int st = 0;
  if (r.startsWith("HTTP/")) st = r.substring(9, 12).toInt();
  if (st == 429) return "Groq: demasiados pedidos, espera un poco.";
  if (st == 401) return "Groq: la clave no sirve.";
  if (st == 400 || st == 404) return "Groq: modelo no valido (revisa el nombre).";
  if (st != 200) return String("Groq no respondio bien (error ") + String(st) + ").";
  int m = r.indexOf("\"message\"");
  int a = (m >= 0) ? r.indexOf("\"content\":", m) : -1;
  if (a < 0) return "No supe que responder.";
  a += 10;
  while (a < (int)r.length() && r[a] == ' ') a++;
  if (a >= (int)r.length() || r[a] != '"') return "No supe que responder.";
  String o = jsonLeerTexto(r, a);
  if (o.length() == 0) return "No supe que responder.";
  ok = true;
  return o;
}
// Devuelve la respuesta (UTF-8) o un mensaje de error. ok = true si hubo respuesta de la IA
String iaPreguntar(String q, bool &ok) {
  ok = false;
  if (!iaGroq && !gKey[0]) return "Falta pegar la clave de Google (abajo).";
  if (!enRed()) return "No tengo internet ahora.";
  bool esCer = iaCer || (cerTaskH != NULL && xTaskGetCurrentTaskHandle() == cerTaskH);
  if (!esCer && cerOcupado) return "Esperame un poquito y proba de nuevo.";
  if (!esCer) {
    if (iaUlt != 0 && (long)(millis() - iaUlt) < 2500L) return "Esperame un poquito y proba de nuevo.";
    iaUlt = millis();
    strncpy(penBuf, "Pensando...", 16); penBuf[16] = 0;
    penFin = millis() + 9000UL;
    dibujar(millis(), M_ATTENTION);
  }
  String sis = "Sos ";
  sis += nombre[0] ? nombre : "Mascota";
  sis += ", una mascota virtual con dos ojos en una pantallita. Hablas en espanol rioplatense, con voseo, tierno y simpatico. Responde SIEMPRE corto: maximo 2 oraciones cortas y 100 caracteres, sin emojis.";
  if (duenio[0]) { sis += "La persona que te cuida se llama "; sis += duenio; sis += ". "; }
  if (enferma) sis += "Te sentis enfermita. ";
  else if (comida < 25) sis += "Tenes hambre. ";
  else if (energia < 20) sis += "Tenes mucho sueno. ";
  else if (enojo > 60) sis += "Estas un poco enojada. ";
  else if (animo > 85) sis += "Estas muy feliz. ";
  if (higiene < 30) sis += "Estas sucia y queres que te banen. ";
  if (ambOk) { sis += "En tu cuarto hay "; sis += String(ambT, 1); sis += " grados y "; sis += String(ambH); sis += " por ciento de humedad. "; }
  if (!esCer) sis += vidaContexto();
  if (esCer) sis = iaSisCer;
  if (iaGroq) return iaGroqPreguntar(sis, q, ok);
  String body = "{\"systemInstruction\":{\"parts\":[{\"text\":\"";
  body += jsonEsc(sis);
  body += "\"}]},\"contents\":[{\"role\":\"user\",\"parts\":[{\"text\":\"";
  body += jsonEsc(q);
  body += "\"}]}],\"generationConfig\":{\"maxOutputTokens\":900,\"temperature\":0.9}}";
  WiFiClientSecure cl;
  cl.setInsecure();
  if (!cl.connect("generativelanguage.googleapis.com", 443)) return "No pude conectar con Google.";
  String rq = "POST /v1beta/models/";
  rq += gMod;
  rq += ":generateContent HTTP/1.0\r\nHost: generativelanguage.googleapis.com\r\nx-goog-api-key: ";
  rq += gKey;
  rq += "\r\nContent-Type: application/json\r\nContent-Length: ";
  rq += String((int)body.length());
  rq += "\r\nConnection: close\r\n\r\n";
  rq += body;
  cl.write((const uint8_t*)rq.c_str(), rq.length());
  String r = "";
  unsigned long t1 = millis();
  while ((cl.connected() || cl.available()) && millis() - t1 < 20000UL && r.length() < 7000) {
    while (cl.available() && r.length() < 7000) r += (char)cl.read();
    delay(5);
  }
  cl.stop();
  int st = 0;
  if (r.startsWith("HTTP/")) st = r.substring(9, 12).toInt();
  if (st == 429) return "No puedo hablar ahora: se acabo el cupo gratis. Proba mas tarde.";
  if (st == 400 || st == 403) return "Google rechazo la clave o el modelo. Revisalos.";
  if (st == 404) return "Ese modelo no existe. Revisa el nombre.";
  if (st != 200) return String("No puedo hablar ahora (error ") + String(st) + ").";
  int a = r.indexOf("\"text\":");
  if (a < 0) return "No supe que responder.";
  a = r.indexOf('"', a + 7);
  if (a < 0) return "No supe que responder.";
  a++;
  String o = "";
  for (unsigned int i = a; i < r.length() && o.length() < 700; i++) {
    char c = r[i];
    if (c == '"') break;
    if (c == '\\' && i + 1 < r.length()) {
      char e = r[++i];
      if (e == 'n' || e == 'r' || e == 't') o += ' ';
      else if (e == 'u' && i + 4 < r.length()) {
        unsigned int cp = 0;
        for (int h = 1; h <= 4; h++) {
          char hc = r[i + h];
          int hv = (hc >= '0' && hc <= '9') ? hc - '0' : ((hc >= 'a' && hc <= 'f') ? hc - 'a' + 10 : ((hc >= 'A' && hc <= 'F') ? hc - 'A' + 10 : 0));
          cp = cp * 16 + (unsigned int)hv;
        }
        utf8Add(o, cp);
        i += 4;
      } else o += e;
    } else o += c;
  }
  o.trim();
  if (o.length() == 0) return "No supe que responder.";
  ok = true;
  return o;
}
void iaTick(unsigned long now) {
  if (iaPos >= iaTxt.length()) return;
  if (dormida || antes(now, penFin)) return;
  unsigned int n = iaTxt.length();
  while (iaPos < n && iaTxt[iaPos] == ' ') iaPos++;
  if (iaPos >= n) return;
  unsigned int fin = iaPos + 16;
  if (fin >= n) fin = n;
  else {
    int sp = -1;
    for (unsigned int k = iaPos + 15; k > iaPos; k--) { if (iaTxt[k] == ' ') { sp = (int)k; break; } }
    if (sp > 0) fin = (unsigned int)sp;
  }
  String ch = iaTxt.substring(iaPos, fin);
  ch.toCharArray(penBuf, 17);
  iaPos = fin;
  penFin = now + 2300UL;
  if (!(gVoz && gKey[0])) balbucear(penBuf);   // sin voz de Google: balbucea
}

// ---------- voz por el parlante (Gemini TTS -> DAC pin 25) ----------
#define AUD_MAX 64000
String ttsPre = "";
String ttsMsg = "";
unsigned int audCap = 64000;
uint8_t* audBuf = NULL;
unsigned int audN = 0;
int audPh = 0, audLo = 0, audNs = 0;
long audSum = 0;
int b64v(char c) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= 'a' && c <= 'z') return c - 'a' + 26;
  if (c >= '0' && c <= '9') return c - '0' + 52;
  if (c == '+') return 62;
  if (c == '/') return 63;
  return -1;
}
void audByte(int b) {
  if (audPh == 0) { audLo = b; audPh = 1; return; }
  audPh = 0;
  int sm = (int)(short)((b << 8) | audLo);
  audSum += sm; audNs++;
  if (audNs == 2) {                       // 24 kHz -> 12 kHz (promedio de 2)
    int v = (int)(audSum / 2) / 128;
    audSum = 0; audNs = 0;
    if (v > 127) v = 127;
    if (v < -128) v = -128;
    if (audN < audCap) audBuf[audN++] = (uint8_t)(128 + v);
  }
}
void audNormalizar() {
  int pk = 1;
  for (unsigned int i = 0; i < audN; i++) { int v = (int)audBuf[i] - 128; if (v < 0) v = -v; if (v > pk) pk = v; }
  int esc = (PICO_VOZ * 256) / pk;         // pico final de la voz
  if (esc > 2048) esc = 2048;
  for (unsigned int i = 0; i < audN; i++) {
    int v = (((int)audBuf[i] - 128) * esc) / 256;
    if (v > 127) v = 127;
    if (v < -128) v = -128;
    audBuf[i] = (uint8_t)(128 + v);
  }
}
void audReproducir() {
  if (audN < 400) return;
  synStop();
  audNormalizar();
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcDetach(BUZZ);
#else
  ledcDetachPin(BUZZ);
#endif
  int g = (volPct * (200 - volPct)) / 100;  // 0..100, sube rapido al principio
  dacRampa(0, 128);
  unsigned long t0 = micros();
  int prev = 0;
  for (unsigned int i = 0; i < audN; i++) {
    int x = ((int)audBuf[i] - 128) * g / 100;
    int o = (x + prev) / 2;                 // suaviza
    prev = x;
    dacWrite(BUZZ, 128 + o);
    unsigned long tg = t0 + (unsigned long)(i + 1) * 83UL;
    while ((long)(micros() - tg) < 0) { }
    if ((i & 511) == 0) { yield(); if (bB()) break; }
  }
  dacRampa(128, 0);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BUZZ, 2000, 8);
#else
  ledcAttachPin(BUZZ, 0);
#endif
  tonoOff();
  tMute = millis() + 700;
}
void silbar() {
  if (volPct == 0 || (silencioNoche && esNoche())) return;
  synStop();
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcDetach(BUZZ);
#else
  ledcDetachPin(BUZZ);
#endif
  int g = (volPct * (200 - volPct)) / 100;
  float ph = 0;
  dacRampa(0, 128);
  for (int seg = 0; seg < 3; seg++) {
    float f0 = (seg == 1) ? 2300.0f : 1700.0f;
    float f1 = (seg == 0) ? 2300.0f : ((seg == 1) ? 1800.0f : 2600.0f);
    unsigned long t0 = micros();
    bool corta = false;
    for (int i = 0; i < 2800 && !corta; i++) {
      float f = f0 + (f1 - f0) * (float)i / 2800.0f;
      ph += 6.2831853f * f / 16000.0f;
      if (ph > 6.2831853f) ph -= 6.2831853f;
      float env = (i < 300) ? (float)i / 300.0f : ((i > 2500) ? (float)(2800 - i) / 300.0f : 1.0f);
      int x = (int)(sinf(ph) * (PICO_VOZ * 0.6f) * env) * g / 100;
      dacWrite(BUZZ, 128 + x);
      unsigned long tg = t0 + (unsigned long)(i + 1) * 62UL;
      while ((long)(micros() - tg) < 0) { }
      if ((i & 511) == 0) { yield(); if (bB()) corta = true; }
    }
    dacWrite(BUZZ, 128);
    if (corta) break;
    delay(70);
  }
  dacRampa(128, 0);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BUZZ, 2000, 8);
#else
  ledcAttachPin(BUZZ, 0);
#endif
  tonoOff();
  tMute = millis() + 700;
}
bool ttsPedir(String txt) {
  ttsMsg = "";
  if (cerOcupado) { ttsMsg = "la IA esta pensando, proba de nuevo"; return false; }
  if (!gKey[0]) { ttsMsg = "falta la clave de Google"; return false; }
  if (!enRed()) { ttsMsg = "sin internet"; return false; }
  if (txt.length() > 220) txt = txt.substring(0, 220);
  audBuf = NULL;
  audN = 0; audPh = 0; audNs = 0; audSum = 0;
  WiFiClientSecure cl;
  cl.setInsecure();
  if (!cl.connect("generativelanguage.googleapis.com", 443)) { ttsMsg = "no conecta con Google (poca memoria o WiFi)"; return false; }
  String body = "{\"contents\":[{\"parts\":[{\"text\":\"";
  body += ttsPre;
  body += jsonEsc(txt);
  body += "\"}]}],\"generationConfig\":{\"responseModalities\":[\"AUDIO\"],\"speechConfig\":{\"voiceConfig\":{\"prebuiltVoiceConfig\":{\"voiceName\":\"";
  body += gVc;
  body += "\"}}}}}";
  String rq = "POST /v1beta/models/";
  rq += gTts;
  rq += ":generateContent HTTP/1.0\r\nHost: generativelanguage.googleapis.com\r\nx-goog-api-key: ";
  rq += gKey;
  rq += "\r\nContent-Type: application/json\r\nContent-Length: ";
  rq += String((int)body.length());
  rq += "\r\nConnection: close\r\n\r\n";
  rq += body;
  cl.write((const uint8_t*)rq.c_str(), rq.length());
  unsigned long t1 = millis();
  String hd = "";
  bool finH = false;
  while (!finH && millis() - t1 < 30000UL && (cl.connected() || cl.available())) {
    if (!cl.available()) { delay(2); continue; }
    hd += (char)cl.read();
    if (hd.indexOf("\r\n\r\n") >= 0) finH = true;
    if (hd.length() > 700) break;
  }
  int st = finH ? (int)hd.substring(9, 12).toInt() : 0;
  if (st != 200) {
    cl.stop();
    ttsMsg = String("Google respondio ") + String(st) + String(st == 404 ? " (el modelo de voz no existe)" : (st == 429 ? " (se acabo el cupo)" : ((st == 400 || st == 403) ? " (clave o modelo)" : (st == 503 ? " (saturado, proba luego)" : ""))));
    return false;
  }
  audCap = AUD_MAX;
  audBuf = (uint8_t*)malloc(audCap);
  if (!audBuf) { audCap = 32000; audBuf = (uint8_t*)malloc(audCap); }
  if (!audBuf) { audCap = 20000; audBuf = (uint8_t*)malloc(audCap); }
  if (!audBuf) { cl.stop(); ttsMsg = "sin memoria RAM"; return false; }
  {
    char w[10] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 };
    bool inData = false;
    unsigned long acc = 0;
    int nacc = 0;
    while (millis() - t1 < 40000UL && (cl.connected() || cl.available()) && audN < audCap) {
      if (!cl.available()) { delay(1); continue; }
      int ci = cl.read();
      if (ci < 0) continue;
      char c = (char)ci;
      if (!inData) {
        for (int k = 0; k < 8; k++) w[k] = w[k + 1];
        w[8] = c;
        if (strcmp(w, "\"data\": \"") == 0 || strcmp(w + 1, "\"data\":\"") == 0) inData = true;
      } else {
        if (c == '"') break;
        int v = b64v(c);
        if (v < 0) continue;
        acc = (acc << 6) | (unsigned long)v;
        nacc++;
        if (nacc == 4) {
          audByte((int)((acc >> 16) & 255));
          audByte((int)((acc >> 8) & 255));
          audByte((int)(acc & 255));
          acc = 0; nacc = 0;
        }
      }
    }
  }
  cl.stop();
  if (audN >= 400) return true;
  free(audBuf);
  audBuf = NULL;
  audN = 0;
  ttsMsg = "Google no mando audio";
  return false;
}
void audLiberar() { if (audBuf) free(audBuf); audBuf = NULL; audN = 0; }
// El buffer de audio guarda ~5 s. Una respuesta larga se corta, asi que se habla en trozos de ~55 letras
void iaHablar(String txt) {
  ttsMsg = "";
  if (!gVoz) ttsMsg = "esta apagado 'Que hable la mascota por el parlante'";
  else if (volPct == 0) ttsMsg = "el volumen de la mascota esta en 0";
  else if (silencioNoche && esNoche()) ttsMsg = "modo silencio de noche";
  if (!gVoz || volPct == 0 || (silencioNoche && esNoche())) return;
  txt.trim();
  if (txt.length() > 400) txt = txt.substring(0, 400);
  unsigned int n = txt.length(), pos = 0;
  bool primero = true;
  while (pos < n) {
    unsigned int fin = pos + 65;
    if (fin >= n) fin = n;
    else {
      int cut = -1;
      for (unsigned int k = fin; k > pos + 20 && cut < 0; k--) {
        char c = txt[k - 1];
        if (c == '.' || c == '!' || c == '?' || c == ',' || c == ';') cut = (int)k;
      }
      for (unsigned int k = fin; k > pos + 20 && cut < 0; k--) if (txt[k] == ' ') cut = (int)k;
      if (cut > 0) fin = (unsigned int)cut;
      while (fin < n && (((unsigned char)txt[fin]) & 0xC0) == 0x80) fin++;
    }
    String ch = txt.substring(pos, fin);
    pos = fin;
    ch.trim();
    if (ch.length() < 2) continue;
    bool okT = ttsPedir(ch);
    for (int rt = 0; !okT && rt < 2 && !bB() && ttsMsg.indexOf("Google") >= 0 && ttsMsg.indexOf("429") < 0; rt++) { delay(rt == 0 ? 1200 : 3000); okT = ttsPedir(ch); }
    if (!okT) break;
    if (primero) { primero = false; iaPos = 0; penFin = 0; iaTick(millis()); }
    dibujar(millis(), M_ATTENTION);
    audReproducir();
    audLiberar();
    ttsMsg = "OK, se reprodujo el audio. Si no se oye: revisa volumen y parlante.";
    if (bB()) break;
  }
}
// ---- voces guardadas en la memoria (frases) ----
extern const char* RECNOM[4];
const char* SOLO[6] = { "Me aburro...", "Que aburrido!", "Quiero jugar!", "Hay alguien?", "Que silencio...", "Jugamos?" };
String vozTexto(int i) {
  if (i >= 0 && i < 10) return String(frases[i]);
  if (i >= 10 && i < 14) return String(RECNOM[i - 10]);
  if (i == 14) return String("La la la, que lindo dia!");
  if (i >= 15 && i < 21) return String(SOLO[i - 15]);
  if (i >= 21 && i < NVOZ) {                       // las 2 primeras variantes de cada frase tienen voz
    int k = i - 21, id = k / 2, vi = k % 2;
    if (id < 10 && vi < VAR_N[id]) return String(VAR_P[id][vi]);
  }
  return String("");
}
// Almacen de voces en la memoria flash (particion de datos), 32 KB por voz
#define VMAGIC 0x56303033UL
const esp_partition_t* vPart = NULL;
bool fsListo() {
  static bool probado = false;
  if (!probado) {
    probado = true;
    vPart = esp_partition_find_first(ESP_PARTITION_TYPE_DATA, ESP_PARTITION_SUBTYPE_DATA_SPIFFS, NULL);
  }
  return vPart != NULL;
}
bool vozLeerCab(int i, VHead &h) {
  if (!fsListo()) return false;
  if ((unsigned long)(i + 1) * VSLOT > vPart->size) return false;
  if (esp_partition_read(vPart, (size_t)i * VSLOT, &h, sizeof(VHead)) != ESP_OK) return false;
  return h.magic == VMAGIC && h.len >= 400 && h.len <= VCAP;
}
bool vozGuardada(int i) {
  String tx = vozTexto(i);
  if (tx.length() == 0 || tx.length() > 54) return false;
  VHead h;
  if (!vozLeerCab(i, h)) return false;
  h.txt[55] = 0;
  return String(h.txt) == tx;
}
bool vozDescargar(int i) {
  String tx = vozTexto(i);
  if (tx.length() == 0 || tx.length() > 54) { ttsMsg = "texto vacio o muy largo"; return false; }
  if (!fsListo()) { ttsMsg = "esta placa no tiene memoria de datos (elegi el esquema Default)"; return false; }
  if ((unsigned long)(i + 1) * VSLOT > vPart->size) { ttsMsg = String("no hay lugar en la memoria para la voz ") + String(i + 1); return false; }
  if (vozGuardada(i)) return true;
  ttsPre = "";
  bool okT = ttsPedir(tx);
  ttsPre = "";
  if (!okT) return false;
  if (audN > VCAP) { audLiberar(); ttsMsg = "frase muy larga para una voz (max 2,7 s)"; return false; }
  while ((audN & 3) != 0 && audN < VCAP) audBuf[audN++] = 128;
  VHead h;
  memset(&h, 0, sizeof(VHead));
  h.magic = VMAGIC;
  h.len = audN;
  strncpy(h.txt, tx.c_str(), 54);
  size_t off = (size_t)i * VSLOT;
  bool ok = esp_partition_erase_range(vPart, off, VSLOT) == ESP_OK;
  if (ok) ok = esp_partition_write(vPart, off + 64, audBuf, audN) == ESP_OK;
  if (ok) ok = esp_partition_write(vPart, off, &h, sizeof(VHead)) == ESP_OK;
  audLiberar();
  if (!ok) ttsMsg = "no pude escribir en la memoria";
  return ok;
}
bool vozSonar(int i) {
  if (!gVoz || volPct == 0 || (silencioNoche && esNoche()) || !vozGuardada(i)) return false;
  VHead h;
  if (!vozLeerCab(i, h)) return false;
  unsigned int n = (unsigned int)h.len;
  audBuf = (uint8_t*)malloc(n);
  if (!audBuf) return false;
  if (esp_partition_read(vPart, (size_t)i * VSLOT + 64, audBuf, n) != ESP_OK) { audLiberar(); return false; }
  audN = n;
  audReproducir();
  audLiberar();
  return true;
}
void hIaGv() {
  int i = web.arg("i").toInt();
  if (i < 0 || i >= NVOZ || vozTexto(i).length() == 0) { web.send(200, "text/plain", "ya"); return; }
  if (vozGuardada(i)) { web.send(200, "text/plain", "ya"); return; }
  web.send(200, "text/plain", vozDescargar(i) ? String("ok") : (ttsMsg.length() ? ttsMsg : String("fallo desconocido")));
}
// Ordenes por texto o voz: la mascota las hace sin pasar por la IA
bool ordenIA(String q, String &resp) {
  q = iaAscii(q);
  q.toLowerCase();
  q.trim();
  if (q.indexOf('?') >= 0 || q.indexOf("te gusta") >= 0) return false;
  const char* pre[] = { "que ", "cual", "como ", "cuando", "donde", "por que", "quien", "cuanto" };
  for (int i = 0; i < 8; i++) if (q.startsWith(pre[i])) return false;
  if (q.indexOf("desperta") >= 0 || q.indexOf("levanta") >= 0) {
    if (dormida) { pedido = 23; resp = "Uaaah! Ya desperte!"; } else resp = "Ya estoy despierta!";
    return true;
  }
  if (q.indexOf("dormi") >= 0 || q.indexOf("duerm") >= 0 || q.indexOf("buenas noches") >= 0) {
    if (dormida) resp = "Zzz... ya estoy dormida.";
    else { pedido = 23; resp = "Buenas noches... zzz"; }
    return true;
  }
  int c = -1;
  if (q.indexOf("fruta") >= 0 || q.indexOf("manzana") >= 0 || q.indexOf("banana") >= 0) c = 10;
  else if (q.indexOf("burger") >= 0 || q.indexOf("hamburguesa") >= 0) c = 11;
  else if (q.indexOf("helado") >= 0) c = 12;
  else if (q.indexOf("sopa") >= 0) c = 13;
  else if (q.indexOf("picante") >= 0 || q.indexOf("chile") >= 0) c = 14;
  else if (q.indexOf("comer") >= 0 || q.indexOf("comida") >= 0 || q.indexOf("comi ") >= 0 || q.endsWith("comi") || q.indexOf("alimenta") >= 0) c = 11;
  if (c >= 0) {
    if (dormida) resp = "Zzz... estoy dormida.";
    else if (comida > 90) resp = "Estoy llena, no quiero mas!";
    else { pedido = c; resp = "Nam nam, que rico!"; }
    return true;
  }
  if (q.indexOf("bana") >= 0 || q.indexOf("bano") >= 0 || q.indexOf("ducha") >= 0) { pedido = 25; resp = "Al agua!"; return true; }
  if (q.indexOf("luz") >= 0) { pedido = 26; resp = luzApagada ? "Prendo la luz" : "Apago la luz"; return true; }
  if (q.indexOf("canta") >= 0) { pedido = 1; resp = "Ahi va mi cancion!"; return true; }
  if (q.indexOf("bail") >= 0) { pedido = 2; resp = "A bailar!"; return true; }
  if (q.indexOf("acarici") >= 0 || q.indexOf("mimo") >= 0 || q.indexOf("abraz") >= 0) { pedido = 20; resp = "Que lindo, me gustan los mimos!"; return true; }
  if (q.indexOf("limpi") >= 0) { pedido = 21; resp = "Limpiando todo!"; return true; }
  if (q.indexOf("medicina") >= 0 || q.indexOf("remedio") >= 0 || q.indexOf("cura") >= 0) { pedido = 22; resp = "Glup, la medicina!"; return true; }
  if (q.indexOf("regalo") >= 0) { pedido = 24; resp = "Un regalo? Veamos!"; return true; }
  return false;
}
void hIaQ() {
  String q = web.arg("q");
  if (q.length() > 300) q = q.substring(0, 300);
  if (q.length() < 1) { web.send(200, "text/plain", "Decime algo!"); return; }
  String orden;
  if (ordenIA(q, orden)) {
    interaccion(); tUso = millis();
    iaTxt = iaAscii(orden);
    iaPos = 0;
    penFin = 0;
    tono(900, 40);
    web.send(200, "text/plain", orden);
    return;
  }
  bool ok = false;
  String r = iaPreguntar(q, ok);
  interaccion(); tUso = millis();
  if (dormida) despertar();
  iaTxt = iaAscii(r);
  iaPos = 0;
  penFin = 0;
  if (ok) tono(900, 40);
  web.send(200, "text/plain", r);
  if (ok) iaHablar(r); else ttsMsg = "la IA no dio respuesta";
}
void hIaK() {
  if (web.hasArg("k") && web.arg("k").length() > 5) { String k = asciiRaw(web.arg("k"), 99); k.trim(); k.toCharArray(gKey, 100); }
  if (web.hasArg("m")) { String m = asciiRaw(web.arg("m"), 39); m.trim(); if (m.length() >= 3) m.toCharArray(gMod, 40); }
  if (web.hasArg("v")) gVoz = web.arg("v").toInt() == 1;
  if (web.hasArg("t")) { String m = asciiRaw(web.arg("t"), 47); m.trim(); if (m.length() >= 3) m.toCharArray(gTts, 48); }
  if (web.hasArg("c")) { String m = asciiRaw(web.arg("c"), 15); m.trim(); if (m.length() >= 3) m.toCharArray(gVc, 16); }
  if (web.hasArg("qk") && web.arg("qk").length() > 5) { String k = asciiRaw(web.arg("qk"), 99); k.trim(); k.toCharArray(qKey, 100); }
  if (web.hasArg("qm")) { String m = asciiRaw(web.arg("qm"), 47); m.trim(); if (m.length() >= 3) m.toCharArray(qMod, 48); }
  if (web.hasArg("qe")) iaGroq = web.arg("qe").toInt() == 1;
  if (web.hasArg("cb")) cerebroOn = web.arg("cb").toInt() == 1;
  guardar();
  web.send(200, "text/plain", "ok");
}
void hIaE() { web.send(200, "text/plain", String(gKey[0] ? "1" : "0") + "|" + String(gMod) + "|" + String(gVoz ? 1 : 0) + "|" + String(gTts) + "|" + String(gVc) + "|" + String(qKey[0] ? "1" : "0") + "|" + String(qMod) + "|" + String(iaGroq ? 1 : 0) + "|" + String(cerebroOn ? 1 : 0)); }
// subir una voz propia (grabada o de un archivo) desde el celular, en pedazos
void hIaSv() {
  int i = web.arg("i").toInt();
  long o = web.arg("o").toInt();
  bool fin = web.arg("f").toInt() == 1;
  String b = web.arg("plain");
  String tx = (i >= 0 && i < NVOZ) ? vozTexto(i) : String("");
  if (tx.length() == 0 || tx.length() > 54) { web.send(200, "text/plain", "frase invalida"); return; }
  if (!fsListo()) { web.send(200, "text/plain", "sin memoria de datos (esquema Default)"); return; }
  size_t off = (size_t)i * VSLOT;
  if ((unsigned long)(i + 1) * VSLOT > vPart->size) { web.send(200, "text/plain", "no hay lugar"); return; }
  if (o == 0) {
    if (esp_partition_erase_range(vPart, off, VSLOT) != ESP_OK) { web.send(200, "text/plain", "no pude borrar"); return; }
  }
  unsigned int cap = (b.length() / 4) * 3 + 3;
  uint8_t* buf = (uint8_t*)malloc(cap);
  if (!buf) { web.send(200, "text/plain", "sin memoria"); return; }
  unsigned int n = 0; int acc = 0, bits = 0;
  for (unsigned int k = 0; k < b.length(); k++) {
    int v = b64v(b[k]);
    if (v < 0) continue;
    acc = ((acc << 6) | v) & 0xFFFFFF; bits += 6;
    if (bits >= 8) { bits -= 8; if (n < cap) buf[n++] = (uint8_t)((acc >> bits) & 0xFF); }
  }
  long total = o + (long)n;
  if (total > (long)VCAP) { free(buf); web.send(200, "text/plain", "audio muy largo"); return; }
  bool ok = true;
  if (n > 0) ok = esp_partition_write(vPart, off + 64 + (size_t)o, buf, n) == ESP_OK;
  free(buf);
  if (ok && fin) {
    long tl = total & ~3L;
    if (tl < 400) { web.send(200, "text/plain", "audio muy corto"); return; }
    VHead h;
    memset(&h, 0, sizeof(VHead));
    h.magic = VMAGIC;
    h.len = (uint32_t)tl;
    strncpy(h.txt, tx.c_str(), 54);
    ok = esp_partition_write(vPart, off, &h, sizeof(VHead)) == ESP_OK;
  }
  web.send(200, "text/plain", ok ? "ok" : "error al escribir");
}
void hIaVt() {
  String r = "";
  for (int i = 0; i < NVOZ; i++) { r += vozTexto(i); r += (i < NVOZ - 1 ? "|" : ""); }
  web.send(200, "text/plain", r);
}
const uint8_t PG_IA[] PROGMEM = {   // pagina comprimida (gzip) para que ocupe menos
31,139,8,0,0,0,0,0,2,255,165,89,123,115,218,184,22,255,63,159,194,153,206,214,246,2,14,16,210,166,24,211,
201,166,221,221,206,236,163,55,105,119,230,78,39,115,71,200,50,104,177,45,71,146,157,176,132,239,126,207,145,109,176,9,
180,123,247,118,218,130,173,163,243,250,157,151,196,228,244,221,239,215,159,254,253,241,189,181,208,73,60,157,84,255,51,18,
78,39,9,211,196,162,11,34,21,211,129,157,235,168,119,105,87,111,83,146,176,160,224,236,33,19,82,91,84,164,154,165,
64,243,192,67,189,8,66,86,112,202,122,230,161,203,83,174,57,137,123,138,146,152,5,3,96,16,243,116,105,73,22,7,
9,73,121,196,148,182,22,146,69,129,125,86,63,123,127,42,145,182,36,233,5,75,88,143,138,88,200,157,176,23,131,209,
160,127,78,90,132,137,152,241,24,68,179,89,143,100,89,143,146,140,204,98,182,221,179,98,106,58,81,122,21,179,233,201,
76,132,171,117,4,11,189,136,36,60,94,141,21,73,85,79,49,201,35,127,70,232,114,46,69,158,134,227,74,138,111,132,
143,95,68,81,228,39,68,206,121,58,238,251,25,9,67,158,206,199,131,97,246,184,57,33,235,138,230,53,165,163,40,218,
188,136,231,235,5,227,243,133,30,95,12,139,133,47,10,38,163,88,60,140,73,174,69,91,4,27,92,94,188,242,103,66,
134,76,246,36,9,121,174,12,211,157,132,62,60,84,114,241,187,213,223,156,120,201,186,122,243,10,95,108,105,47,225,201,
208,31,224,151,144,199,18,151,241,229,197,119,190,177,94,241,191,216,120,0,44,54,94,190,110,106,53,12,223,208,173,181,
189,152,69,218,104,190,241,178,22,89,20,209,55,231,180,246,207,144,12,72,31,149,147,235,144,171,44,38,171,113,20,179,
71,127,78,50,84,115,195,211,44,215,95,244,42,3,80,217,163,190,235,54,94,100,68,169,7,208,249,110,141,91,198,131,
150,127,247,173,217,25,8,64,180,13,241,19,208,183,180,18,52,153,229,90,139,116,221,228,101,13,70,205,221,135,56,55,
12,60,191,160,163,203,86,0,52,196,93,34,242,33,196,31,143,85,5,71,79,139,108,92,74,248,159,49,222,196,100,198,
226,173,235,102,177,160,203,26,119,196,181,111,157,195,142,134,252,17,202,159,156,149,49,61,57,43,19,23,67,123,58,33,
117,94,217,211,151,47,6,131,254,224,220,183,254,16,49,68,225,228,140,64,142,159,227,235,225,155,243,254,208,183,126,134,
52,33,38,183,44,157,91,9,81,84,104,2,236,206,167,39,147,144,23,22,15,131,120,14,252,225,123,245,134,198,128,86,
32,167,19,3,160,181,69,20,73,239,45,208,158,178,133,136,193,214,192,126,175,168,228,51,110,9,43,87,196,98,177,149,
112,42,5,24,33,172,16,158,52,3,94,161,176,65,236,99,204,210,57,84,144,243,126,31,172,48,192,33,63,160,55,186,
190,126,211,191,244,39,103,229,66,147,96,46,112,189,63,24,53,151,43,101,141,71,91,106,210,5,163,203,153,120,196,157,
90,43,203,60,179,112,106,253,194,152,180,98,2,197,73,101,57,20,34,80,54,181,10,241,151,69,98,244,70,201,105,235,
16,40,92,198,237,129,221,192,3,225,169,34,133,16,172,77,181,203,202,16,193,125,52,130,26,148,39,128,234,202,88,117,
57,124,13,200,124,184,26,163,79,11,166,192,41,214,79,66,204,161,110,173,172,159,164,184,7,120,43,242,111,89,115,207,
166,214,103,5,64,226,54,203,73,242,149,37,73,198,67,210,181,230,146,104,174,220,157,21,229,231,53,138,52,18,141,160,
231,236,235,164,52,236,151,109,96,231,106,249,31,207,243,44,7,144,84,204,74,208,103,146,0,55,227,62,215,222,74,249,
85,0,208,226,107,98,182,161,147,180,69,136,140,165,132,159,205,51,221,19,74,245,134,253,153,253,92,247,171,143,31,190,
165,250,158,230,31,217,156,0,208,132,146,191,171,252,215,148,78,190,9,76,86,76,173,127,229,204,90,152,118,4,146,171,
20,179,160,127,98,70,100,68,198,4,122,212,62,60,199,248,209,89,201,15,56,125,184,2,102,41,251,147,33,31,42,18,
236,200,208,208,160,221,25,135,55,100,57,148,132,196,26,90,196,26,65,10,166,207,98,97,135,18,196,252,87,237,213,219,
61,127,124,157,178,160,64,153,53,83,85,45,167,63,229,68,134,68,110,51,213,154,168,140,152,197,37,180,231,51,124,128,
143,108,127,103,88,76,223,49,24,35,228,28,2,188,16,180,204,20,40,67,86,36,137,98,234,0,191,176,197,15,114,177,
204,194,118,62,170,89,59,31,77,149,177,110,243,25,151,224,38,101,101,82,100,28,164,148,34,29,197,211,42,61,221,102,
98,102,135,139,129,61,125,31,179,57,71,24,140,150,38,17,103,68,67,220,114,10,32,133,2,86,4,64,135,68,121,106,
145,60,228,101,89,164,44,206,161,38,123,214,187,28,194,114,65,176,28,13,187,23,16,171,115,104,40,66,121,165,139,74,
223,255,136,188,183,64,40,96,71,141,255,85,92,171,85,246,195,65,191,255,93,123,168,56,208,252,218,221,20,107,88,201,
112,43,237,10,149,60,4,123,4,195,23,138,37,209,51,216,243,105,233,81,210,136,200,3,136,169,163,136,97,19,201,64,
135,40,79,169,230,192,117,238,112,119,45,153,206,101,106,133,130,230,9,132,188,55,103,26,28,142,95,127,88,125,8,129,
194,223,236,118,128,221,14,237,106,119,93,64,4,65,116,212,155,168,100,128,72,181,207,177,161,98,219,174,31,122,166,197,
253,134,99,165,157,88,118,135,194,43,140,235,235,106,152,212,254,220,177,227,185,237,122,48,106,2,146,215,11,30,135,78,
232,110,95,131,198,34,142,63,137,44,120,131,127,252,90,215,166,74,11,211,120,29,208,137,71,206,41,236,132,134,4,91,
171,150,244,244,116,250,192,1,236,7,79,101,140,209,197,237,42,133,81,88,65,29,47,121,249,104,72,30,164,236,193,186,
109,19,124,214,154,73,146,82,6,172,253,220,131,226,50,15,108,166,122,87,55,182,191,199,203,163,72,23,59,238,179,5,
120,38,75,39,111,249,144,165,5,7,133,75,31,234,0,52,190,7,125,11,18,231,204,211,146,39,192,6,45,209,181,134,
77,130,192,182,125,196,192,206,109,64,193,40,255,16,152,23,153,221,181,161,147,128,219,79,34,166,233,194,177,207,248,253,
219,251,192,238,176,148,66,89,250,124,243,225,26,75,91,138,0,105,215,245,64,195,212,169,149,114,228,54,16,164,129,8,
148,216,236,211,60,186,235,135,22,126,143,126,229,252,71,215,175,133,234,196,254,39,188,153,187,6,59,149,198,205,13,9,
54,84,199,49,68,142,195,158,158,108,172,27,33,209,2,224,5,6,200,131,18,20,186,101,178,175,159,253,155,176,178,60,
100,85,140,152,225,108,151,59,158,109,184,156,128,220,185,0,185,34,165,49,167,203,160,196,167,118,187,72,151,108,5,241,
147,6,77,93,1,32,230,193,66,0,179,25,200,146,182,91,163,234,111,252,19,132,229,246,38,168,2,175,140,171,27,70,
197,28,79,114,34,125,122,170,86,224,144,181,228,250,217,186,143,42,193,196,214,208,169,97,34,198,198,237,205,17,119,189,
87,80,23,83,104,234,115,152,7,165,5,141,25,234,125,14,39,80,15,167,154,163,147,35,184,162,10,182,141,81,94,150,
9,113,3,230,200,118,228,75,80,9,134,187,60,214,193,30,118,187,24,101,94,73,161,190,244,239,224,47,4,53,156,11,
77,237,241,155,94,66,86,76,74,33,155,214,29,180,170,134,49,199,193,172,101,3,140,31,223,180,108,99,252,121,200,87,
198,51,128,4,230,141,177,12,106,208,158,171,15,237,220,223,234,30,100,143,130,181,92,173,165,7,125,71,154,160,47,195,
21,210,104,179,105,100,41,251,71,9,83,213,224,34,208,80,100,98,14,69,247,201,54,133,51,217,226,80,124,25,220,225,
155,172,216,213,195,192,41,190,12,239,192,132,65,69,173,27,228,231,134,188,160,141,87,35,243,234,158,181,57,188,110,112,
160,179,246,218,101,99,237,190,169,204,171,59,200,225,3,211,40,86,187,157,82,251,5,60,136,72,172,88,73,211,191,59,
69,154,151,47,81,131,211,154,156,70,152,40,192,55,208,50,103,152,211,136,119,88,28,78,31,116,26,15,224,192,91,151,
99,85,2,205,167,163,190,9,191,80,237,35,249,11,87,90,156,238,82,228,32,17,20,42,172,83,188,51,112,59,54,142,
85,163,129,9,171,26,230,121,241,150,67,49,230,255,16,107,208,16,3,111,69,108,248,222,233,248,10,233,24,120,198,170,
86,196,178,94,97,250,19,79,152,200,181,163,186,175,251,253,126,69,120,216,182,247,152,128,88,97,181,191,57,84,80,143,
111,66,27,161,160,178,71,32,44,43,169,42,243,186,182,184,208,255,79,96,147,118,96,71,66,58,53,116,124,66,188,242,
152,235,131,193,101,69,36,95,248,157,139,151,84,60,133,24,64,74,113,116,58,17,25,10,2,166,162,138,77,14,223,154,
6,86,40,122,224,22,228,139,145,172,226,189,41,69,184,232,48,127,215,214,103,175,70,208,232,141,238,10,179,191,173,113,
190,211,56,184,28,188,25,186,170,19,220,66,183,79,231,94,36,69,114,13,119,132,215,208,165,81,68,188,114,210,60,142,
187,185,167,242,25,145,146,172,28,222,229,29,179,203,173,71,160,153,22,196,81,85,251,82,249,241,88,143,112,192,32,152,
34,56,90,98,73,54,211,69,84,150,218,231,208,182,199,232,12,230,17,38,69,163,61,28,220,245,81,226,100,191,45,165,
101,15,9,77,19,249,17,164,222,192,157,10,195,170,47,195,99,53,95,29,171,249,49,222,40,64,61,39,146,46,120,33,
76,57,55,108,98,65,194,125,99,175,174,235,166,107,6,108,195,236,81,239,245,219,230,146,137,20,66,141,166,87,215,160,
225,9,161,94,200,112,96,50,100,239,136,38,14,136,43,27,90,119,43,110,150,131,3,141,153,105,240,43,209,11,15,78,
131,142,249,66,25,143,113,217,11,115,188,47,16,233,247,131,33,38,97,247,220,124,148,161,89,10,116,42,181,126,143,34,
184,209,101,95,81,249,0,133,235,12,186,105,183,228,93,58,92,5,130,86,161,254,67,30,69,76,222,138,92,194,248,10,
83,169,55,51,47,2,248,128,7,72,147,20,14,35,142,64,83,21,100,140,209,19,201,202,78,133,12,97,205,60,220,64,
192,51,12,83,231,64,46,151,135,0,137,71,6,8,96,96,26,27,127,85,86,102,203,160,239,245,251,131,46,55,185,80,
230,65,216,202,220,50,209,141,223,200,76,57,33,38,49,134,39,153,102,75,23,246,147,106,30,41,7,244,207,60,213,151,
87,38,33,106,54,238,87,89,23,37,107,115,127,232,192,53,81,7,5,156,101,75,132,4,102,122,120,8,138,73,255,109,
127,236,20,211,225,197,197,91,248,55,46,220,74,166,138,131,58,239,77,149,232,102,66,129,156,189,57,190,206,50,158,6,
14,16,116,94,13,70,163,105,80,103,187,251,118,0,183,163,72,64,23,65,35,159,129,178,187,13,155,122,91,119,187,171,
49,195,171,178,109,168,184,99,191,20,240,5,137,237,151,112,39,217,1,145,221,53,220,219,47,68,56,182,63,254,126,251,
201,238,46,76,158,169,241,218,174,210,168,247,9,206,148,246,216,198,128,57,131,235,27,158,218,155,46,222,109,142,177,90,
209,133,123,104,198,175,42,204,227,215,42,244,9,118,157,211,170,235,28,46,36,187,198,82,215,14,212,61,64,75,17,98,
80,255,200,206,3,237,246,57,17,30,133,241,236,15,2,26,24,131,132,239,225,128,126,182,245,100,199,254,206,246,43,160,
252,35,253,77,253,221,254,118,178,99,228,159,108,186,223,228,2,205,25,162,51,129,19,11,14,226,49,22,52,6,26,99,
69,243,44,40,153,51,98,78,36,73,118,222,181,146,17,94,98,60,144,162,58,149,248,166,232,144,240,74,153,128,47,19,
218,137,220,122,154,93,30,175,248,51,56,108,31,62,246,53,167,67,112,205,203,2,200,156,189,1,17,35,22,215,244,113,
22,186,201,131,30,165,219,205,145,72,119,207,42,97,205,89,178,22,70,103,213,98,115,152,172,23,239,143,91,179,155,47,
77,217,192,55,203,237,155,89,39,128,205,203,227,155,151,251,155,247,246,30,223,218,216,185,155,227,151,246,223,206,71,236,
242,156,154,178,123,6,63,39,61,60,244,48,80,122,185,140,75,121,225,54,77,159,37,159,9,182,101,243,62,160,101,74,
245,98,249,44,26,203,43,195,16,19,203,196,23,254,228,81,222,7,193,29,146,249,181,227,204,252,114,249,95,249,127,76,
130,207,28,0,0,
};
void hIaP() { web.sendHeader("Content-Encoding", "gzip"); web.send_P(200, "text/html", (const char*)PG_IA, sizeof(PG_IA)); }
bool rutasOk = false;
void rutasWeb() {
  if (rutasOk) return;
  rutasOk = true;
  web.on("/", paginaWeb);
  web.on("/manifest.json", []() { web.send(200, "application/manifest+json", "{\"name\":\"Mi mascota\",\"short_name\":\"Mascota\",\"start_url\":\"/\",\"display\":\"standalone\",\"background_color\":\"#14103a\",\"theme_color\":\"#14103a\",\"icons\":[{\"src\":\"/icono.svg\",\"sizes\":\"any\",\"type\":\"image/svg+xml\",\"purpose\":\"any\"}]}"); });
  web.on("/icono.svg", []() { web.send(200, "image/svg+xml", "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='22' fill='#14103a'/><ellipse cx='33' cy='46' rx='13' ry='18' fill='#fff'/><ellipse cx='67' cy='46' rx='13' ry='18' fill='#fff'/><circle cx='36' cy='50' r='7' fill='#14103a'/><circle cx='64' cy='50' r='7' fill='#14103a'/></svg>"); });
  web.on("/g", guardarWeb);
  web.on("/e", hEstado);
  web.on("/sync", hSync);
  web.on("/p", hPantalla);
  web.on("/a", hAccion);
  web.on("/cantar", hCantar);
  web.on("/bailar", hBailar);
  web.on("/rs", hReset);
  web.on("/rr", hRecord);
  web.on("/ia", hIaP);
  web.on("/iq", hIaQ);
  web.on("/tm", []() { web.send(200, "text/plain", ttsMsg); });
  web.on("/ik", HTTP_POST, hIaK);
  web.on("/ie", hIaE);
  web.on("/sv", HTTP_POST, hIaSv);
  web.on("/vt", hIaVt);
  web.on("/gv", hIaGv);
}
void atenderPedido() {
  int p = pedido;
  if (p == 0) return;
  pedido = 0;
  interaccion(); tUso = millis();
  if (p == 1) { if (dormida) despertar(); cantar(); }
  else if (p == 2) bailarWeb();
  else if (p >= 10 && p <= 14) comer(p - 10);
  else if (p == 20) acariciar();
  else if (p == 21) limpiarTodo();
  else if (p == 22) darMedicina();
  else if (p == 23) { if (dormida) despertar(); else dormir(); }
  else if (p == 24) abrirRegalo();
  else if (p == 30) { pantalla = P_OJOS; relojManual(); }
  else if (p == 31) alarmaIniciar();
  else if (p == 25) banar();
  else if (p == 26) luzCambiar();
  else if (p == 27) retar();
}
bool enRed() { return wifiOn && WiFi.status() == WL_CONNECTED; }
void leerClima() {
  if (!climaOn || !enRed()) return;
  WiFiClientSecure cl;
  cl.setInsecure();
  if (!cl.connect("api.open-meteo.com", 443)) return;
  String u = "GET /v1/forecast?latitude=";
  u += latS;
  u += "&longitude=";
  u += lonS;
  u += "&current=temperature_2m,weather_code HTTP/1.0\r\nHost: api.open-meteo.com\r\nConnection: close\r\n\r\n";
  cl.write((const uint8_t*)u.c_str(), u.length());
  String r = "";
  unsigned long t1 = millis();
  while ((cl.connected() || cl.available()) && millis() - t1 < 6000UL && r.length() < 2500) {
    while (cl.available() && r.length() < 2500) r += (char)cl.read();
    delay(5);
  }
  cl.stop();
  {
    int c = r.indexOf("\"current\":{");
    if (c >= 0) {
      int a = r.indexOf("\"temperature_2m\":", c);
      int b = r.indexOf("\"weather_code\":", c);
      if (a > 0 && b > 0) {
        float t = r.substring(a + 17).toFloat();
        int w = r.substring(b + 15).toInt();
        climaT = (int)(t + (t >= 0 ? 0.5f : -0.5f));
        bool lluvia = (w >= 51 && w <= 67) || (w >= 80 && w <= 82) || w >= 95;
        climaNet = lluvia ? 1 : (t >= 30 ? 2 : (t <= 8 ? 3 : 0));
        aplicarClima();
      }
    }
  }
}
bool wifiIniciar() {
  if (!wifiSsid[0]) return false;
  WiFi.mode(WIFI_STA);
  WiFi.begin(wifiSsid, wifiPass);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 9000UL) delay(100);
  if (WiFi.status() != WL_CONNECTED) { desconectarCasa(); return false; }
  WiFi.setSleep(false);
  configTime((long)tzHoras * 3600L, 0, "pool.ntp.org", "time.google.com");
  struct tm ti;
  bool ok = false;
  for (int i = 0; i < 30 && !ok; i++) ok = getLocalTime(&ti, 300);
  if (ok) { minBase = ti.tm_hour * 60 + ti.tm_min; milBase = millis(); horaOk = true; }
  rutasWeb();
  web.begin();
  if (MDNS.begin("tadi")) MDNS.addService("tadi", "tcp", 80);     // se anuncia como "tadi" en tu WiFi
  return true;
}
void conectarSiempre() {
  msg("Buscando WiFi", "de casa...", 200);
  wifiOn = wifiIniciar();
  aplicarSens();
  if (wifiOn) {
    calibrarMic();
    String ip = WiFi.localIP().toString();
    msg("En tu WiFi", ip.c_str(), 2500);
  } else msg("Sin WiFi", "Revisa nombre/clave", 1500);
}
void wifiTick(unsigned long now) {
  static unsigned long tH = 0, tC = 0;
  if (WiFi.status() != WL_CONNECTED) return;
  if (tH == 0 || (long)(now - tH) > 900000L) {
    tH = now;
    struct tm ti;
    if (getLocalTime(&ti, 50)) { minBase = ti.tm_hour * 60 + ti.tm_min; milBase = millis(); horaOk = true; }
  }
  if (climaOn && (tC == 0 || (long)(now - tC) > 1800000L)) { tC = now; leerClima(); }
}
const char* RECNOM[4] = { "A tomar agua!", "Hace una pausa", "A dormir!", "A estudiar!" };
void sonarRecordatorio(int tipo) {
  interaccion(); tUso = millis();
  if (dormida) dormida = false;
  for (int i = 0; i < 3; i++) { sndAtencion(); delay(100); }
  msg("Recordatorio", RECNOM[tipo], 2500);
  vozSonar(10 + tipo);
  anim(M_ATTENTION, 6000);
  strncpy(penBuf, RECNOM[tipo], 16); penBuf[16] = 0;
  penFin = millis() + 8000;
  if (tipo == 2) dormir();
  else if (tipo == 3) {
    msg("B = empezar foco", "A = ahora no", 100);
    unsigned long t0 = millis();
    while (millis() - t0 < 12000UL) {
      if (bB()) { esperarSoltar(); modoFoco(); break; }
      if (bA()) { esperarSoltar(); break; }
      delay(10);
    }
  }
}
void recordatorios(unsigned long now) {
  static int ult = -1;
  if (!horaOk) return;
  int mm = (int)((((unsigned long)minBase + (now - milBase) / 60000UL)) % 1440UL);
  if (mm == ult) return;
  ult = mm;
  for (int r = 0; r < 4; r++) if (rMin[r] == mm) { sonarRecordatorio(rTipo[r]); break; }
}
void pantallaIP() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0); d.print("En tu WiFi de casa");
  d.setCursor(0, 14); d.print(wifiSsid);
  d.setCursor(0, 30); d.print("Abri en el cel:");
  String ip = WiFi.localIP().toString();
  d.setCursor(0, 42); d.print(ip.c_str());
  d.setCursor(0, 56); d.print("B = salir");
  d.display();
}
void modoWifi() {
  esperarSoltar();
  if (enRed()) {
    pantallaIP();
    unsigned long t0 = millis();
    while (!bB() && millis() - t0 < 300000UL) {
      web.handleClient();
      dhtTick(millis());
      if (pedido) { atenderPedido(); pantallaIP(); }
      delay(5);
    }
    esperarSoltar();
    return;
  }
  if (wifiOn) { web.stop(); wifiOn = false; aplicarSens(); }
  WiFi.mode(WIFI_AP);
  WiFi.softAP("Mascota", "12345678");
  rutasWeb();
  web.begin();
  pantallaWifi();
  unsigned long t0 = millis();
  while (!bB() && millis() - t0 < 300000UL) {
    web.handleClient();
    dhtTick(millis());
    if (pedido) { atenderPedido(); pantallaWifi(); }
    delay(5);
  }
  web.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_OFF);
  esperarSoltar();
  if (wifiSiempre && wifiSsid[0]) { wifiNuevo = false; conectarSiempre(); }
  else if (wifiNuevo) {
    wifiNuevo = false;
    msg("Conectando", "a tu WiFi...", 200);
    bool okh = sincronizarHora();
    msg(okh ? "Hora lista" : "Sin WiFi", okh ? "Todo bien" : "Revisa nombre/clave", 1500);
  }
  msg("Listo!", nombre[0] ? nombre : tipoNombre(), 1000);
}

// ---------- juegos nuevos: piedra papel tijera y en que mano ----------
void manoPPT(int k, int cx, int cy, int r, int c) {
  if (k == 0) { d.fillCircle(cx, cy, r, c); }
  else if (k == 1) {
    d.drawRoundRect(cx - r * 3 / 4, cy - r, r * 3 / 2, r * 2, 2, c);
    d.drawFastHLine(cx - r / 3, cy - r / 3, r * 2 / 3, c);
    d.drawFastHLine(cx - r / 3, cy + r / 4, r * 2 / 3, c);
  } else {
    d.drawLine(cx - r, cy + r, cx + r / 2, cy - r, c); d.drawLine(cx - r + 1, cy + r, cx + r / 2 + 1, cy - r, c);
    d.drawLine(cx + r, cy + r, cx - r / 2, cy - r, c); d.drawLine(cx + r - 1, cy + r, cx - r / 2 - 1, cy - r, c);
  }
}
int pulsar() {    // 1 = A, 2 = B, 3 = A+B (o se canso de esperar)
  unsigned long t0 = millis();
  while (!bA() && !bB()) {
    pasoTiempo();
    if (millis() - t0 > 30000UL) return 3;
    delay(10);
  }
  delay(70);
  int r = (bA() ? 1 : 0) + (bB() ? 2 : 0);
  esperarSoltar();
  return r;
}
const char* PPTN[3] = { "Piedra", "Papel", "Tijera" };
void manoCerrada(int cx, int cy, bool abierta, bool premio) {
  if (!abierta) { d.fillCircle(cx, cy, 14, C_W); d.fillRect(cx - 6, cy - 2, 12, 2, C_B); }
  else {
    d.drawCircle(cx, cy, 14, C_W);
    if (premio) corazon(cx, cy - 2, 6);
  }
}


// ---------- juego Tamagotchi: adivina para que lado va a mirar ----------
void jugarLado() {
  esperarSoltar();
  msg("Para que lado?", "A izq   B der", 1500);
  int ok = 0, r;
  for (r = 0; r < 5; r++) {
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    ojoLleno(32, 30, 34); ojoLleno(96, 30, 34);
    pupila(32, 30, 6); pupila(96, 30, 6);
    d.setCursor(0, 0); d.print(r + 1); d.print("/5");
    d.setCursor(46, 56); d.print("A  o  B");
    d.display();
    int p = pulsar();
    if (p == 3) break;                       // A+B o se canso de esperar
    int elegido = (p == 1) ? 0 : 1;
    int lado = (int)random(2);
    int dx = (lado == 0) ? -9 : 9;
    unsigned long t0 = millis();
    while (millis() - t0 < 700UL) {
      d.clearDisplay();
      ojoLleno(32 + dx / 3, 30, 34); ojoLleno(96 + dx / 3, 30, 34);
      pupila(32 + dx / 3 + dx, 30, 6); pupila(96 + dx / 3 + dx, 30, 6);
      d.display(); delay(20);
    }
    d.clearDisplay(); d.setTextColor(C_W);
    if (lado == elegido) { ok++; arco(32, 26); arco(96, 26); textoCentro("Bien!", 52, 1); d.display(); tono(vf(1500), 60); tono(vf(2000), 90); }
    else { ojoLleno(32, 30, 10); ojoLleno(96, 30, 10); textoCentro("Nooo", 52, 1); d.display(); tono(vf(250), 250); }
    delay(700);
  }
  char buf[24];
  snprintf(buf, 24, "%d de %d", ok, r);
  msg("Fin", buf, 1500);
  puntosPor(ok >= 4 ? 3 : (ok >= 3 ? 2 : (ok >= 2 ? 1 : 0)));
}

// ---------- menus ----------
const char* MENU0[] = { "Info", "Comer", "Juego", "Cuida", "Canta", "Baila", "Mas", "Salir" };
const char* MENU1[] = { "Fruta", "Burger", "Helado", "Sopa", "Chile", "Mate", "Atras" };
const char* MENU2[] = { "Luces", "Simon", "Dino", "Lado", "Atras" };
const char* MENU3[] = { "Caca", "Ba\xA4" "o", "Cura", "Caja", "Luz", "Reta", "Atras" };
const char* MENU4[] = { "Reloj", "Foco", "Secre", "Logro", "Metas", "WiFi", "Volum", "Tema", "Atras" };
const byte ICO0[] = { 0, 17, 2, 19, 3, 4, 18, 7 };
const byte ICO1[] = { 1, 8, 9, 10, 11, 34, 12 };
const byte ICO2[] = { 13, 14, 16, 38, 12 };
const byte ICO3[] = { 19, 35, 20, 21, 36, 37, 12 };
const byte ICO4[] = { 33, 22, 23, 24, 27, 6, 26, 4, 12 };
int nItems() { return menuId == 0 ? 8 : (menuId == 1 ? 7 : (menuId == 2 ? 5 : (menuId == 4 ? 9 : 7))); }
const char* itemTxt(int i) {
  switch (menuId) {
    case 0: return MENU0[i];
    case 1: return MENU1[i];
    case 2: return MENU2[i];
    case 3: return MENU3[i];
    default: return MENU4[i];
  }
}
byte itemIco(int i) {
  switch (menuId) {
    case 0: return ICO0[i];
    case 1: return ICO1[i];
    case 2: return ICO2[i];
    case 3: return ICO3[i];
    default: return ICO4[i];
  }
}

// ---------- botones ----------
bool aEst = false, bEst = false, aRaw = false, bRaw = false;
unsigned long aT = 0, bT = 0, aDown = 0, bDown = 0, tAcar = 0;
bool pa = false, pb = false, ra = false, rb = false;
bool aUsada = false, bUsado = false, comboHecho = false, bAcar = false;

void resetBotones() {
  aEst = bEst = aRaw = bRaw = false;
  pa = pb = ra = rb = false;
  aUsada = bUsado = true;
  comboHecho = false;
  bAcar = false;
}
void ajustarVolumen() {
  esperarSoltar();
  unsigned long t0 = millis();
  while (millis() - t0 < 12000UL) {
    bool a = bA(), b = bB();
    if (a && b) break;
    if (a || b) {
      t0 = millis();
      volPct = ci(volPct + (b ? 5 : -5), 0, 100);
      tono(880, 40);
    }
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    d.setCursor(34, 2); d.print("VOLUMEN");
    d.drawRect(10, 22, 108, 14, C_W);
    d.fillRect(12, 24, (volPct * 104) / 100, 10, C_W);
    d.setTextSize(2);
    d.setCursor(volPct >= 100 ? 40 : (volPct >= 10 ? 46 : 52), 42);
    d.print(volPct);
    d.setTextSize(1);
    d.setCursor(0, 56); d.print("A-"); d.setCursor(104, 56); d.print("B+");
    d.setCursor(40, 56); d.print("A+B sale");
    d.display();
    delay(a || b ? 110 : 20);
  }
  guardar();
  esperarSoltar();
}
void elegir() {
  servoStop();
  if (menuId == 0) {
    if (sel == 0) { pantalla = P_ESTADO; }
    else if (sel == 1) { menuId = 1; sel = 0; }
    else if (sel == 2) { menuId = 2; sel = 0; }
    else if (sel == 3) { menuId = 3; sel = 0; }
    else if (sel == 4) { pantalla = P_OJOS; menuId = 0; if (dormida) despertar(); cantar(); }
    else if (sel == 5) { menuId = 0; empezarBaile(true); }
    else if (sel == 6) { menuId = 4; sel = 0; }
    else { pantalla = P_OJOS; menuId = 0; }
  } else if (menuId == 1) {
    if (sel < 5) { pantalla = P_OJOS; menuId = 0; comer(sel); }
    else if (sel == 5) { pantalla = P_OJOS; menuId = 0; tomarMate(); }
    else { menuId = 0; sel = 1; }
  } else if (menuId == 2) {
    if (sel == 0) { jugarSemaforo(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 1) { jugarSimon(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 2) { jugarDino(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 3) { jugarLado(); pantalla = P_OJOS; menuId = 0; }
    else { menuId = 0; sel = 2; }
  } else if (menuId == 3) {
    if (sel == 0) { pantalla = P_OJOS; menuId = 0; limpiarTodo(); }
    else if (sel == 1) { pantalla = P_OJOS; menuId = 0; banar(); }
    else if (sel == 2) { pantalla = P_OJOS; menuId = 0; darMedicina(); }
    else if (sel == 3) { pantalla = P_OJOS; menuId = 0; abrirRegalo(); }
    else if (sel == 4) { pantalla = P_OJOS; menuId = 0; luzCambiar(); }
    else if (sel == 5) { pantalla = P_OJOS; menuId = 0; retar(); }
    else { menuId = 0; sel = 3; }
  } else {
    if (sel == 0) { pantalla = P_OJOS; menuId = 0; relojManual(); }          // modo inactivo a mano
    else if (sel == 1) { modoFoco(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 2) {
      pantalla = P_OJOS; menuId = 0;
      msg("Aplaude 4 veces", "a tu ritmo", 1600);
      nAp = 0; tEnsena = millis() + 15000UL;
      anim(M_LISTEN, 15000);
    }
    else if (sel == 3) { pantalla = P_LOGROS; menuId = 0; }
    else if (sel == 4) { pantalla = P_METAS; menuId = 0; }
    else if (sel == 5) { modoWifi(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 6) { ajustarVolumen(); pantalla = P_OJOS; menuId = 0; }
    else if (sel == 7) {
      cancionSel = (cancionSel + 1) % (N_SONGS + 1);
      guardar();
      msg("Cancion:", SONG_NOM[cancionSel], 1300);
    }
    else { menuId = 0; sel = 6; }
  }
  luz(0, 0, 0);
  resetBotones();
}
void botones() {
  unsigned long now = millis();
  bool a = digitalRead(BTN_A) == LOW, b = digitalRead(BTN_B) == LOW;
  if (a != aRaw) { aRaw = a; aT = now; }
  if (b != bRaw) { bRaw = b; bT = now; }
  if (a != aEst && now - aT >= 50) { aEst = a; if (a) pa = true; else ra = true; }
  if (b != bEst && now - bT >= 50) { bEst = b; if (b) pb = true; else rb = true; }
  bool PA = pa, PB = pb, RA = ra, RB = rb;
  pa = pb = ra = rb = false;
  miraT = (pantalla == P_OJOS && !dormida) ? ((aEst && !bEst) ? -1.0f : ((bEst && !aEst) ? 1.0f : 0.0f)) : 0.0f;
  if (PA || PB) { interaccion(); tUso = millis(); }    // uso real (no ruido ni vibraciones)
  if ((PA || PB) && alSuena) { alarmaParar(true); aUsada = bUsado = true; return; }   // el toque apaga la alarma
  if ((PA || PB) && relojModo) { relojSalir(); aUsada = bUsado = true; return; }   // el primer toque solo despierta la pantalla

  if (PA) { aDown = now; aUsada = false; }
  if (PB) { bDown = now; bUsado = false; bAcar = false; }
  if (!aEst && !bEst) comboHecho = false;

  if ((PA || PB) && baile) {
    terminarBaile();
    aUsada = bUsado = true;
    return;
  }
  // combo A+B = truco
  if (aEst && bEst && !comboHecho && pantalla == P_OJOS) {
    comboHecho = true;
    aUsada = bUsado = true;
    truco();
    return;
  }
  // B mantenido = acariciar
  if (bEst && !bUsado && !aEst && pantalla == P_OJOS && now - bDown > 350) {
    if (now - tAcar > 500) { tAcar = now; bAcar = true; acariciar(); }
  }
  // A mantenido = hablarle / juegos de voz
  if (aEst && !bEst && !aUsada && pantalla == P_OJOS && now - aDown > 800) {
    aUsada = true;
    teclaVoz();
    return;
  }
  if (RA && !aUsada) {
    if (pantalla == P_OJOS) { pantalla = P_MENU; menuId = 0; sel = 0; tMenu = millis(); sndClick(); }
    else if (pantalla == P_MENU) { sel = (sel + 1) % nItems(); tMenu = millis(); sndClick(); }
    else {
      if (pantalla == P_ESTADO) pantalla = P_TAMA;
      else if (pantalla == P_TAMA) pantalla = P_CARACTER;
      else if (pantalla == P_CARACTER) pantalla = P_METAS;
      else if (pantalla == P_METAS) pantalla = P_LOGROS;
      else if (pantalla == P_LOGROS) { pantalla = P_SONIDO; picoSnd = 0; }
      else pantalla = P_ESTADO;
      tMenu = millis(); sndClick();
    }
  }
  if (RB && !bUsado) {
    unsigned long held = now - bDown;
    if (pantalla == P_OJOS) {
      if (held > 3000) guino();
      else if (!bAcar && held < 350) {
        if (millis() - tUltClickB < 450UL) cosquillas(); else molestar();
        tUltClickB = millis();
      }
    } else if (pantalla == P_MENU) {
      elegir();
      tMenu = millis();
    } else if (pantalla == P_SONIDO) {      // B cambia la sensibilidad
      micNivel = micNivel >= 10 ? 1 : micNivel + 1;
      aplicarSens();
      pref.begin("mascota", false);
      pref.putInt("msn", micNivel);
      pref.end();
      tMenu = millis();
    } else {
      pantalla = P_MENU; menuId = 0; sel = 0; tMenu = millis();
    }
  }
}

// ---------- guardado ----------
void guardar() {
  pref.begin("mascota", false);
  pref.putInt("tipo", tipo);
  pref.putFloat("afe", afecto);
  pref.putFloat("com", comida);
  pref.putFloat("ene", energia);
  pref.putFloat("ani", animo);
  pref.putFloat("ate", atencion);
  pref.putInt("rd", recDino);
  pref.putString("nom", nombre);
  pref.putString("sal", saludo);
  pref.putString("dun", duenio);
  pref.putInt("rac", racha); pref.putInt("udi", ultDia); pref.putInt("dme", diaMeta);
  pref.putInt("mc0", mDia[0]); pref.putInt("mc1", mDia[1]); pref.putInt("mc2", mDia[2]);
  pref.putInt("mok", metaOk ? 1 : 0); pref.putInt("cum", cumples);
  pref.putInt("ojo", ojoTipo);
  pref.putInt("tam", ojoTam);
  pref.putInt("sep", ojoSep);
  pref.putInt("par", parpadeo);
  pref.putInt("gui", guinoFreq);
  pref.putInt("lz", lucesAnimo[0] + lucesAnimo[1] * 4 + lucesAnimo[2] * 16 + lucesAnimo[3] * 64);
  pref.putInt("vp", volPct);
  pref.putInt("pit2", pitidos ? 1 : 0);
  pref.putInt("mus3", musicaOn ? 1 : 0);
  pref.putInt("can", cancionSel);
  pref.putInt("voz", voz);
  pref.putInt("sno", silencioNoche ? 1 : 0);
  pref.putInt("hor", horarioOn ? 1 : 0);
  pref.putInt("hd", dormirDesde);
  pref.putInt("hh", dormirHasta);
  pref.putInt("sen", sensib);
  pref.putInt("dif", dificultad);
  pref.putInt("djg", dificJuegos);
  pref.putInt("fie", modoFiesta ? 1 : 0);
  pref.putInt("vid", vida);
  pref.putULong("edm", edadMin);
  pref.putULong("rgm", regaloMin);
  pref.putInt("cac", cacas);
  pref.putInt("enf", enferma ? 1 : 0);
  pref.putFloat("pes", peso); pref.putFloat("hig", higiene); pref.putFloat("dis", disciplina); pref.putInt("dos", dosis);
  pref.putInt("log", (int)logros);
  pref.putInt("sec", secreto);
  for (int i = 0; i < 6; i++) { char k[4]; snprintf(k, 4, "c%d", i); pref.putInt(k, cnt[i]); }
  pref.putInt("ffr", fraseFreq);
  for (int i = 0; i < 10; i++) { char k[4]; snprintf(k, 4, "p%d", i); pref.putString(k, frases[i]); }
  pref.putString("wss", wifiSsid);
  pref.putString("wpw", wifiPass);
  pref.putString("gk", gKey);
  pref.putString("gm2", gMod);
  pref.putInt("gv", gVoz ? 1 : 0);
  pref.putString("gt2", gTts);
  pref.putString("gc", gVc);
  pref.putString("qky", qKey);
  pref.putString("qmo", qMod);
  pref.putInt("qgq", iaGroq ? 1 : 0);
  pref.putInt("cer", cerebroOn ? 1 : 0);
  pref.putInt("tz", tzHoras);
  pref.putInt("wsi", wifiSiempre ? 1 : 0);
  pref.putInt("svo", servoOn ? 1 : 0); pref.putInt("iro", irOn ? 1 : 0);
  pref.putInt("dht", dhtOn ? 1 : 0);
  pref.putInt("cli", climaOn ? 1 : 0);
  pref.putString("lat", latS);
  pref.putString("lon", lonS);
  for (int i = 0; i < 4; i++) { char k[5]; snprintf(k, 5, "r%dm", i); pref.putInt(k, rMin[i]); snprintf(k, 5, "r%dt", i); pref.putInt(k, rTipo[i]); }
  vidaGuardar();
  pref.end();
}
bool cargar(bool nuevo) {
  pref.begin("mascota", false);
  int t = pref.getInt("tipo", -1);
  recDino = pref.getInt("rd", 0);
  ojoTipo = pref.getInt("ojo", 0);
  ojoTam = pref.getInt("tam", 1);
  ojoSep = pref.getInt("sep", 1);
  parpadeo = pref.getInt("par", 1);
  guinoFreq = pref.getInt("gui", 1);
  int lz = pref.getInt("lz", 3 + 3 * 4 + 2 * 16 + 1 * 64);
  lucesAnimo[0] = lz % 4; lucesAnimo[1] = (lz / 4) % 4; lucesAnimo[2] = (lz / 16) % 4; lucesAnimo[3] = (lz / 64) % 4;
  volPct = pref.getInt("vp", 70);
  pitidos = pref.getInt("pit2", 0) == 1;
  musicaOn = pref.getInt("mus3", 1) == 1;
  cancionSel = pref.getInt("can", 0);
  if (cancionSel > N_SONGS) cancionSel = 0;
  voz = pref.getInt("voz", 0);
  silencioNoche = pref.getInt("sno", 0) == 1;
  horarioOn = pref.getInt("hor", 0) == 1;
  dormirDesde = pref.getInt("hd", 23);
  dormirHasta = pref.getInt("hh", 7);
  sensib = pref.getInt("sen", 1);
  dificultad = pref.getInt("dif", 1);
  dificJuegos = pref.getInt("djg", 1);
  modoFiesta = pref.getInt("fie", 0) == 1;
  vida = pref.getInt("vid", 1);
  String dd = pref.getString("dun", "");
  dd.toCharArray(duenio, 12);
  racha = pref.getInt("rac", 0); ultDia = pref.getInt("udi", 0); diaMeta = pref.getInt("dme", 0);
  mDia[0] = pref.getInt("mc0", 0); mDia[1] = pref.getInt("mc1", 0); mDia[2] = pref.getInt("mc2", 0);
  metaOk = pref.getInt("mok", 0) == 1;
  String nn = pref.getString("nom", "");
  nn.toCharArray(nombre, 12);
  String ss = pref.getString("sal", "");
  ss.toCharArray(saludo, 13);
  fraseFreq = pref.getInt("ffr", 1);
  for (int i = 0; i < 10; i++) { char k[4]; snprintf(k, 4, "p%d", i); String f = pref.getString(k, frases[i]); f.toCharArray(frases[i], 17); }
  String w1 = pref.getString("wss", ""); w1.toCharArray(wifiSsid, 33);
  String w2 = pref.getString("wpw", ""); w2.toCharArray(wifiPass, 64);
  String g1 = pref.getString("gk", ""); g1.toCharArray(gKey, 100);
  String g2 = pref.getString("gm2", "gemini-3.1-flash-lite"); if (g2.length() < 3) g2 = "gemini-3.1-flash-lite"; g2.toCharArray(gMod, 40);
  gVoz = pref.getInt("gv", 1) == 1;
  String g3 = pref.getString("gt2", "gemini-3.8-flash-lite-tts"); if (g3.length() < 3) g3 = "gemini-3.8-flash-lite-tts"; g3.toCharArray(gTts, 48);
  String g4 = pref.getString("gc", "Kore"); if (g4.length() < 3) g4 = "Kore"; g4.toCharArray(gVc, 16);
  String q1 = pref.getString("qky", ""); q1.toCharArray(qKey, 100);
  String q2 = pref.getString("qmo", "openai/gpt-oss-20b"); if (q2.length() < 3) q2 = "openai/gpt-oss-20b"; q2.toCharArray(qMod, 48);
  iaGroq = pref.getInt("qgq", 0) == 1;
  cerebroOn = pref.getInt("cer", 0) == 1;
  tzHoras = pref.getInt("tz", -3);
  wifiSiempre = pref.getInt("wsi", 0) == 1;
  servoOn = pref.getInt("svo", 1) == 1; irOn = pref.getInt("iro", 1) == 1;
  dhtOn = pref.getInt("dht", 1) == 1;
  climaOn = pref.getInt("cli", 1) == 1;
  String la = pref.getString("lat", "-34.60"); la.toCharArray(latS, 10);
  String lo = pref.getString("lon", "-58.38"); lo.toCharArray(lonS, 10);
  for (int i = 0; i < 4; i++) { char k[5]; snprintf(k, 5, "r%dm", i); rMin[i] = pref.getInt(k, -1); snprintf(k, 5, "r%dt", i); rTipo[i] = pref.getInt(k, 0); }
  secreto = pref.getInt("sec", 2);
  bool crear = nuevo || t < 0 || t > 3;
  if (crear) {
    tipo = (int)random(4);
    afecto = 0; comida = 70; energia = 80; animo = 70; atencion = 60;
    edadMin = 0; regaloMin = 0; cacas = 0; enferma = false; logros = 0;
    peso = 5; higiene = 100; disciplina = 0; dosis = 0;
    for (int i = 0; i < 6; i++) cnt[i] = 0;
  } else {
    edadMin = pref.getULong("edm", 0);
    regaloMin = pref.getULong("rgm", 0);
    cacas = pref.getInt("cac", 0);
    enferma = pref.getInt("enf", 0) == 1;
    peso = pref.getFloat("pes", 5); higiene = pref.getFloat("hig", 100); disciplina = pref.getFloat("dis", 0);
    dosis = pref.getInt("dos", 0); if (enferma && dosis < 1) dosis = 1;
    logros = (byte)pref.getInt("log", 0);
    for (int i = 0; i < 6; i++) { char k[4]; snprintf(k, 4, "c%d", i); cnt[i] = pref.getInt(k, 0); }
    tipo = t;
    afecto = pref.getFloat("afe", 0);
    comida = pref.getFloat("com", 70);
    energia = pref.getFloat("ene", 80);
    animo = pref.getFloat("ani", 70);
    atencion = pref.getFloat("ate", 60);
  }
  cumples = pref.getInt("cum", (int)(edadMin / 43200UL));
  pref.end();
  if (crear) guardar();
  return crear;
}

// ---------- estadisticas ----------
const char* LOGNOM[8] = { "Come", "Mimos", "Game", "Limpi", "Doc", "Secre", "Amor", "Gran" };
const char* LOGDESC[8] = { "10 comidas", "50 caricias", "10 juegos", "10 limpiezas", "3 curas", "Aplauso secreto", "Afecto 80", "Ya es adulta" };
void chequearLogros() {
  bool c[8] = { cnt[0] >= 10, cnt[1] >= 50, cnt[2] >= 10, cnt[3] >= 10, cnt[4] >= 3, cnt[5] >= 1, afecto >= 80, etapa >= 2 };
  for (int i = 0; i < 8; i++) {
    if (c[i] && !(logros & (1 << i))) {
      logros |= (byte)(1 << i);
      guardar();
      sndFeliz();
      msg("Logro!", LOGDESC[i], 1600);
      anim(M_HAPPY, 1500);
    }
  }
}
void actualizarStats() {
  if (dormida) {
    energia = c100(energia + (luzApagada ? 0.6f : 0.3f));      // con la luz prendida descansa la mitad
    if (!luzApagada) animo = c100(animo - 0.02f);
    comida = c100(comida - 0.01f * mH);
    if (energia >= 98 && !esNoche()) despertar();
  } else {
    comida = c100(comida - 0.035f * mH);
    energia = c100(energia - 0.03f * mE);
    atencion = c100(atencion - 0.06f * mA);
    animo = c100(animo - 0.02f);
    if (animo > 70) animo = c100(animo - 0.06f);
  }
  if (comida < 20) animo = c100(animo - 0.05f);
  if (atencion < 20) animo = c100(animo - 0.05f);
  if (comida < 10) enojo = c100(enojo + 0.1f * mEnojo);
  enojo = c100(enojo - 0.08f);
  if (comida < 5 || atencion < 5) { afecto -= 0.01f; limAfe(); }
  static bool nocheAnt = false;
  bool noche = esNoche();
  if (noche && !nocheAnt && !dormida && !baile) dormida = true;
  if (!noche && nocheAnt && dormida) despertar();
  nocheAnt = noche;
  unsigned long now = millis();
  if (baile) { animo = c100(animo + 1.5f); energia = c100(energia - 0.4f); }
  if (antes(now, tEscucha)) { atencion = c100(atencion + 3); animo = c100(animo + 0.2f); afecto += 0.2f * mCar; limAfe(); }
  if (antes(now, tRuido)) { enojo = c100(enojo + 4 * mEnojo); animo = c100(animo - 2); }
  // edad y evolucion
  edadSeg++;
  if (edadSeg >= 60) { edadSeg = 0; edadMin++; }
  int et = (edadMin < 1440UL) ? 0 : (edadMin < 4320UL ? 1 : 2);
  if (et != etapa) {
    etapa = et;
    guardar();
    sndFeliz(); sndFeliz();
    msg("Crecio!", etapaNombre(), 1800);
    anim(M_HAPPY, 2000);
  }
  if (climaEst == 1) animo = c100(animo - 0.01f);
  if (climaEst == 2) energia = c100(energia - 0.01f);
  // caquitas
  if (tCaca != 0 && !antes(now, tCaca) && !dormida) {
    if (cacas < 3) cacas++;
    tCaca = 0;
    tono(200, 60); tono(150, 90);
  }
  if (cacas > 0) animo = c100(animo - 0.02f * cacas);
  if (!dormida) higiene = c100(higiene - 0.004f - 0.003f * cacas);   // se ensucia de a poco (mas rapido con caquitas)
  if (higiene < 30) animo = c100(animo - 0.02f);
  if (comida < 15 && peso > PESO_MIN) peso -= 0.0005f;
  if (peso > 20 + etapa * 8) energia = c100(energia - 0.01f);        // gordita: se cansa mas
  // enfermedad
  bool mal = (comida < 8) || (cacas >= 3) || (energia < 3) || (higiene < 10);
  if (!enferma) {
    if (mal) malestar += 0.1f; else if (malestar > 0) malestar -= 0.2f;
    if (malestar < 0) malestar = 0;
    if (malestar > 100) { enferma = true; malestar = 0; dosis = 1 + (int)random(2); sndHambre(); }
  } else {
    animo = c100(animo - 0.08f);
    energia = c100(energia - 0.03f);
  }
  chequearLogros();
  vidaStats();
}
Mood calcMood(unsigned long now) {
  if (dormida) return M_SLEEPING;
  if (baile) return M_DANCE;
  if (antes(now, animFin)) return animMood;
  if (enferma) return M_SICK;
  if (antes(now, tRuido)) return M_NOISE;
  if (enojo > 60) return M_ANGRY;
  if (antes(now, tEscucha)) return M_LISTEN;
  if (energia < 20) return M_SLEEPY;
  if (comida < 25) return M_HUNGRY;
  if (atencion < 25) return M_ATTENTION;
  if (animo > 93) return M_HAPPY;
  return M_NORMAL;
}
void hablarSola(unsigned long now, Mood m);
void sonidosPeriodicos(unsigned long now, Mood m) {
  static unsigned long prox2 = 0;
  if (prox2 == 0) prox2 = now + 40000UL;
  if ((long)(now - prox2) >= 0) {
    prox2 = now + (unsigned long)random(45000, 100000);
    if (m == M_NORMAL && !dormida && !baile && pantalla == P_OJOS && volPct > 0 && !(silencioNoche && esNoche()) && (now - tInter) > 25000UL) {
      int r = (int)random(10);
      if (r < 2) { cantar(); return; }
      if (r < 4) { empezarBaile(true); tBaile = millis() - 42000UL; return; }
      hablarSola(now, m); return;
    }
  }
  static unsigned long prox = 0;
  if (prox == 0) prox = now + 15000;
  if ((long)(now - prox) < 0) return;
  prox = now + (unsigned long)random(12000, 25000);
  switch (m) {
    case M_HUNGRY: sndHambre(); break;
    case M_ATTENTION: sndAtencion(); break;
    case M_ANGRY: sndEnojo(); break;
    case M_SICK: tono(250, 150); tono(200, 250); break;
    case M_SLEEPY: sndSueno(); break;
    default: break;
  }
}
void guinosAzar(unsigned long now, Mood m) {
  static unsigned long prox = 0;
  if (guinoFreq == 0) return;
  if (prox == 0) prox = now + 20000;
  if ((long)(now - prox) < 0) return;
  prox = now + (unsigned long)(guinoFreq == 2 ? random(12000, 25000) : random(40000, 80000));
  if (m == M_NORMAL) winkFin = now + 350;
}
void peculiaridad(unsigned long now, Mood m) {
  static unsigned long prox = 0;
  if (prox == 0) prox = now + 40000;
  if ((long)(now - prox) < 0) return;
  prox = now + (unsigned long)random(45000, 90000);
  if (dormida || baile || enferma || m == M_NOISE) return;
  switch (tipo) {
    case T_DORMILONA: sndSueno(); anim(M_SLEEPY, 1800); break;
    case T_GLOTONA: tono(150, 200); tono(110, 300); anim(M_HUNGRY, 1500); break;
    case T_MIMOSA: sndAtencion(); anim(M_ATTENTION, 1800); break;
    default: tono(180, 120); tono(150, 150); anim(M_ANGRY, 900); break;
  }
}

void hablarSola(unsigned long now, Mood m) {
  int k = eligeIdx(40, 6 + 1 + NV(P_SOLO_X));      // 0-5 con voz guardada, 6 silbido, 7.. frases nuevas
  if (k > 6) {
    strncpy(penBuf, P_SOLO_X[k - 7], 16); penBuf[16] = 0;
    penFin = now + 3500UL;
    balbucear(penBuf);
    return;
  }
  if (k == 6) {
    strncpy(penBuf, "Fiu fiu fiuu...", 16); penBuf[16] = 0;
    penFin = now + 3000UL;
    dibujar(millis(), M_HAPPY);
    silbar();
    penFin = millis() + 1500UL;
    return;
  }
  static unsigned long proxJugar = 0;
  if (k == 2 || k == 5) {               // "Quiero jugar!" / "Jugamos?": como mucho cada 20 minutos
    if (listo(now, proxJugar)) proxJugar = now + 1200000UL;
    else k = 4;
  }
  strncpy(penBuf, SOLO[k], 16); penBuf[16] = 0;
  penFin = now + 3500UL;
  if (gVoz && vozGuardada(15 + k)) {
    dibujar(millis(), m);
    vozSonar(15 + k);
    penFin = millis() + 2500UL;
  } else balbucear(penBuf);
}
void pensar(unsigned long now, Mood m) {
  if (fraseFreq == 0) return;
  if (iaPos < iaTxt.length()) return;
  if (tPens == 0) tPens = now + 20000;
  if (antes(now, tPens)) return;
  tPens = now + (unsigned long)(fraseFreq == 2 ? random(30000, 70000) : random(70000, 160000));
  if (dormida || baile || m == M_NOISE || m == M_LISTEN || m == M_SURPRISED) return;
  if (!enferma && higiene < 30 && random(3) == 0) { decir(ELIGE(41, P_SUCIA), 3500); return; }
  int id = 0;
  if (enferma) id = 6;
  else if (comida < 25) id = 1;
  else if (energia < 20) id = 2;
  else if (enojo > 60) id = 4;
  else if (climaEst == 1 && random(3) == 0) id = 7;
  else if (climaEst == 2 && random(3) == 0) id = 8;
  else if (climaEst == 3 && random(3) == 0) id = 9;
  else if (animo > 85) id = 3;
  else if ((long)(now - tInter) > 600000L) id = 5;
  if (id == 0 && (long)(now - tInter) > 120000L && random(2) == 0) { hablarSola(now, m); return; }
  if (!frases[id][0]) return;
  int v = eligeIdx(id, 1 + VAR_N[id]);      // 0 = la frase propia (la de la voz guardada), 1.. = variantes
  if (v == 0) strncpy(penBuf, frases[id], 16); else strncpy(penBuf, VAR_P[id][v - 1], 16);
  penBuf[16] = 0;
  penFin = now + 3500;
  int vid = (v == 0) ? id : vozVarId(id, v - 1);      // id de la voz guardada (propia o de la variante)
  if (vid >= 0 && gVoz && vozGuardada(vid)) {
    dibujar(millis(), m);
    vozSonar(vid);
    penFin = millis() + 2500UL;
  } else balbucear(penBuf);
}
// ---------- cerebro: la IA decide que hace la mascota ----------
unsigned long tVozCer = 0;
char memAcc[5][14];
char memFr[5][34];
unsigned long memT[5];
byte memPos = 0;
// la frase de la IA se dice en voz alta, como mucho una vez por minuto (y 30 min de pausa si se acaba el cupo de Google)
void cerHablar(String fr, unsigned long now) {
  if (fr.length() < 2 || !gVoz || dormida) return;
  if (gKey[0] && !antes(now, tVozCer)) {
    iaHablar(fr);
    bool bien = ttsMsg.startsWith("OK");
    tVozCer = millis() + (ttsMsg.indexOf("429") >= 0 ? 1800000UL : 30000UL);
    if (bien) return;
  }
  // si Google no puede dar la voz, dice una de las guardadas
  int id = 15 + (int)random(6);
  static unsigned long proxJugarV = 0;
  if (id == 17 || id == 20) {           // las voces que piden jugar: como mucho cada 20 minutos
    if (listo(millis(), proxJugarV)) proxJugarV = millis() + 1200000UL;
    else id = 19;
  }
  if (vozGuardada(id)) {
    strncpy(penBuf, SOLO[id - 15], 16); penBuf[16] = 0;
    penFin = millis() + 3500UL;
    dibujar(millis(), M_HAPPY);
    vozSonar(id);
    penFin = millis() + 2000UL;
  }
}
void cerebroFin(String r, unsigned long now, Mood m);
void cerLanzar(const String &q);
void cerebroTick(unsigned long now, Mood m) {
  if (!cerebroOn) return;
  if (cerListo) {                       // la tarea ya trajo la respuesta
    cerListo = false; cerOcupado = false;
    if (!cerOk) { if (cerFallos < 9) cerFallos++; return; }
    cerFallos = 0;
    cerebroFin(cerRes, now, m);
    return;
  }
  if (cerOcupado) {                     // sigue pensando (ojos vivos). Si se cuelga, se la corta
    if (now - cerIni > 70000UL) { if (cerTaskH) { vTaskDelete(cerTaskH); cerTaskH = NULL; } cerOcupado = false; if (cerFallos < 9) cerFallos++; }
    return;
  }
  if (tCer == 0) tCer = now + 60000UL;
  if (antes(now, tCer)) return;
  tCer = now + (unsigned long)random(60000, 120000);
  if (baile || m == M_NOISE || m == M_LISTEN || m == M_DANCE || m == M_EATING || m == M_SURPRISED) { tCer = now + 15000UL; return; }
  if (!enRed()) return;
  if (!(iaGroq ? qKey[0] != 0 : gKey[0] != 0)) return;
  if (iaUlt != 0 && (long)(now - iaUlt) < 10000L) return;
  int h = horaActual();
  String q = "Hora: ";
  q += (h >= 0) ? String(h) : String("?");
  q += ". Hambre (0 muerta de hambre, 100 llena): ";
  q += String((int)comida);
  q += ". Energia: ";
  q += String((int)energia);
  q += ". Animo: ";
  q += String((int)animo);
  q += ". Enojo: ";
  q += String((int)enojo);
  q += ". Atencion: ";
  q += String((int)atencion);
  q += dormida ? ". Estas dormida." : ". Estas despierta.";
  if (ambOk) { q += " Temperatura del cuarto: "; q += String(ambT, 1); q += " grados, humedad "; q += String(ambH); q += "%."; }
  if (enferma) q += " Estas enferma.";
  q += " Higiene (0 sucia, 100 limpia): "; q += String((int)higiene); q += ".";
  q += " Minutos sin que nadie te toque: ";
  q += String((long)((now - tInter) / 60000UL));
  q += ". Ruidos en los ultimos 10 min: sustos ";
  q += String(evCuenta(1, 600000UL));
  q += ", ruido fuerte ";
  q += String(evCuenta(2, 600000UL));
  q += ", te hablaron ";
  q += String(evCuenta(3, 600000UL));
  q += ", musica ";
  q += String(evCuenta(4, 600000UL));
  q += ", aplausos ";
  q += String(evCuenta(5, 600000UL));
  q += ".";
  {
    String hist = "";
    for (int k = 1; k <= 5; k++) {
      int ix = (memPos + 5 - k) % 5;
      if (memT[ix] == 0) continue;
      hist += memAcc[ix];
      hist += " (hace ";
      hist += String((long)((now - memT[ix]) / 60000UL));
      hist += " min";
      if (memFr[ix][0]) { hist += ", dijiste '"; hist += memFr[ix]; hist += "'"; }
      hist += "), ";
    }
    if (hist.length()) { q += " Tus ultimas decisiones, de la mas nueva a la mas vieja: "; q += hist; q += "no repitas ni la accion ni las frases."; }
  }
  {
    const char* TEM[] = { "algo gracioso", "una pregunta curiosa para tu dueno", "algo que imaginas ver en la casa", "algo sobre tu comida favorita", "un deseo", "un chiste cortito", "algo sobre el clima o la hora", "un halago para tu dueno", "un dato raro", "algo sobre dormir o sonar", "algo sobre bailar o cantar", "un secreto tonto", "algo sobre los ruidos que escuchaste", "un plan para hoy" };
    q += " Tema para tu frase: ";
    q += TEM[random(14)];
    q += ".";
  }
  q += vidaContexto();
  q += " Que haces ahora?";
  iaSisCer = "Sos el cerebro de una mascota virtual tipo tamagotchi";
  iaSisCer += (tipo == T_DORMILONA) ? " dormilona" : (tipo == T_GLOTONA ? " glotona" : (tipo == T_MIMOSA ? " mimosa" : " grunona"));
  iaSisCer += ". Segun tu estado elegi UNA accion de esta lista: nada, dormir, despertar, hambre, atencion, feliz, enojo, sorpresa, cantar_alegre, cantar_tranquila, cantar_enojada, bailar. NUNCA digas 'estoy feliz' ni describas como te sentis: di algo NUEVO y distinto cada vez, relacionado con el tema que te doy. Elegi la accion que combine con tu emocion y los ruidos que escuchaste (muchos sustos te enojan o te asustan, la musica te da ganas de bailar o cantar, que te hablen te alegra). No repitas siempre la misma. Responde SOLO en este formato: accion|frase corta en espanol rioplatense de maximo 30 letras. Elegi 'nada' si no hay motivo para hacer algo. Si te pasaron cosas hace poco, a veces podes mencionarlas.";
  cerLanzar(q);                         // el pedido a la IA corre en otra tarea: no frena la animacion
}
// segunda mitad del cerebro: decide y actua cuando ya llego la respuesta
void cerebroFin(String r, unsigned long now, Mood m) {
  r.toLowerCase();
  r = iaAscii(r);
  int bar = r.indexOf('|');
  String acc = (bar >= 0) ? r.substring(0, bar) : r;
  String fr = (bar >= 0) ? r.substring(bar + 1) : String("");
  acc.trim(); fr.trim();
  { strncpy(memAcc[memPos], acc.c_str(), 13); memAcc[memPos][13] = 0; strncpy(memFr[memPos], fr.c_str(), 33); memFr[memPos][33] = 0; memT[memPos] = now; memPos = (memPos + 1) % 5; }
  if (fr.length() > 40) fr = fr.substring(0, 40);
  const char* AC[] = { "dormir", "despertar", "hambre", "atencion", "feliz", "enojo", "sorpresa", "cantar", "bailar" };
  int a = -1;
  for (int i = 0; i < 9 && a < 0; i++) if (acc.indexOf(AC[i]) >= 0) a = i;
  if (a == 7 && (acc.indexOf("tranq") >= 0 || acc.indexOf("calm") >= 0)) a = 9;
  else if (a == 7 && (acc.indexOf("enoj") >= 0 || acc.indexOf("grun") >= 0)) a = 10;
  if (a < 0) {
    if (fr.length() > 1 && !dormida) { iaTxt = fr; iaPos = 0; penFin = 0; cerHablar(fr, now); }
    return;
  }
  if (dormida && a != 1) return;
  if (a == 0 && (long)(now - tInter) < 60000L) return;
  if (a == 1 && !dormida) return;
  if (a == 1 && (esNoche() || energia < 40)) return;
  int vid = (a == 2) ? 1 : (a == 3) ? 5 : (a == 4) ? 3 : (a == 5) ? 4 : -1;
  bool conVoz = (fr.length() < 2 && vid >= 0 && gVoz && vozGuardada(vid));
  if (!conVoz && fr.length() > 1) { iaTxt = fr; iaPos = 0; penFin = 0; }
  if (a == 0 || a == 1) pedido = 23;
  else if (a == 2) { sndHambre(); anim(M_HUNGRY, 2500); }
  else if (a == 3) { sndAtencion(); anim(M_ATTENTION, 2500); }
  else if (a == 4) { sndFeliz(); anim(M_HAPPY, 2500); }
  else if (a == 5) rabieta();
  else if (a == 6) { sndEy(); anim(M_SURPRISED, 1500); }
  else if (a == 7) cantarEmocion(0);
  else if (a == 9) cantarEmocion(1);
  else if (a == 10) cantarEmocion(2);
  else if (a == 8) pedido = 2;
  if (!conVoz) cerHablar(fr, now);
  if (conVoz && frases[vid][0]) {
    strncpy(penBuf, frases[vid], 16); penBuf[16] = 0;
    penFin = millis() + 3500UL;
    dibujar(millis(), m);
    vozSonar(vid);
    penFin = millis() + 2500UL;
  }
}
void idleTick(unsigned long now, Mood m) {
  if (vida == 0 || m != M_NORMAL || dormida || baile) { idleAct = 0; return; }
  if (escId && antes(now, escFin)) return;
  if (idleAct && !antes(now, idleFin)) idleAct = 0;
  if (idleAct) return;
  if (idleProx == 0) idleProx = now + 5000;
  if (antes(now, idleProx)) return;
  idleProx = now + (unsigned long)(vida == 2 ? random(1800, 4500) : random(3500, 8000));
  unsigned long ocio = now - tInter;
  if (ocio < (vida == 2 ? 3000UL : 6000UL)) return;
  if (ocio >= 15000UL && random(100) < 16) { escena((byte)(1 + random(13)), (unsigned long)random(2600, 4200)); return; }
  int r = random(100);
  byte act;
  unsigned long dur = 1700;
  if (ocio < 20000UL) act = (r < 80) ? 1 : 7;                       // poco rato: mira y parpadea
  else if (r < 35) act = 1;
  else if (r < 47) act = 2;
  else if (r < 59) act = 3;
  else if (r < 70) act = 4;
  else if (r < 80) act = 7;
  else if (r < 90 || ocio < 45000UL) act = 6;
  else act = 5;
  idleGX = (random(2) ? 1 : -1) * (int)random(5, 9);
  idleGY = (random(3) == 0) ? (random(2) ? -5 : 5) : 0;
  if (act == 1) dur = random(1200, 2400);
  else if (act == 2) dur = 1500;
  else if (act == 3) dur = 2000;
  else if (act == 4) dur = 1600;
  else if (act == 5) { dur = 2000; tono(600, 50); tono(450, 70); tono(300, 110); }
  else if (act == 6) { dur = 2600; tono(500, 60); tono(380, 90); }
  else dur = 700;
  idleAct = act;
  idleIni = millis();
  idleFin = idleIni + dur;
}

// ---------- pantallas ----------
void icono(int id, int cx, int cy, int c) {
  int dc = (c == C_W) ? C_B : C_W;
  switch (id) {
    case 33:
      d.drawCircle(cx, cy, 7, c); d.drawLine(cx, cy, cx, cy - 5, c); d.drawLine(cx, cy, cx + 3, cy + 1, c); break;
    case 0:
      d.fillRect(cx - 6, cy + 1, 3, 5, c); d.fillRect(cx - 1, cy - 3, 3, 9, c); d.fillRect(cx + 4, cy - 6, 3, 12, c); break;
    case 1:
      d.fillCircle(cx - 2, cy + 1, 4, c); d.fillCircle(cx + 2, cy + 1, 4, c);
      d.drawLine(cx, cy - 4, cx + 2, cy - 7, c); d.drawLine(cx + 1, cy - 4, cx + 3, cy - 7, c); break;
    case 2:
      d.fillRoundRect(cx - 7, cy - 3, 14, 8, 3, c);
      d.fillRect(cx - 5, cy, 4, 1, dc); d.fillRect(cx - 4, cy - 1, 1, 3, dc);
      d.drawPixel(cx + 3, cy, dc); d.drawPixel(cx + 5, cy + 1, dc); break;
    case 3:
      d.fillCircle(cx - 2, cy + 4, 3, c); d.drawFastVLine(cx + 1, cy - 6, 10, c); d.drawFastVLine(cx + 2, cy - 6, 10, c);
      d.drawLine(cx + 2, cy - 6, cx + 6, cy - 3, c); break;
    case 4:
      d.fillTriangle(cx, cy - 7, cx - 6, cy + 3, cx + 6, cy + 3, c);
      d.fillTriangle(cx, cy + 7, cx - 6, cy - 3, cx + 6, cy - 3, c); break;
    case 5:
      d.fillCircle(cx - 1, cy, 6, c); d.fillCircle(cx + 2, cy - 2, 5, dc); break;
    case 6:
      d.fillCircle(cx, cy + 5, 1, c);
      d.drawLine(cx - 3, cy + 1, cx, cy - 2, c); d.drawLine(cx, cy - 2, cx + 3, cy + 1, c);
      d.drawLine(cx - 6, cy - 2, cx, cy - 8, c); d.drawLine(cx, cy - 8, cx + 6, cy - 2, c); break;
    case 7:
      d.fillTriangle(cx - 7, cy, cx, cy - 7, cx + 7, cy, c); d.fillRect(cx - 5, cy, 10, 7, c);
      d.fillRect(cx - 1, cy + 2, 3, 5, dc); break;
    case 8:
      d.fillRoundRect(cx - 6, cy - 7, 12, 5, 2, c); d.fillRect(cx - 7, cy - 1, 14, 2, c); d.fillRoundRect(cx - 6, cy + 3, 12, 4, 2, c); break;
    case 9:
      d.fillTriangle(cx - 4, cy, cx + 4, cy, cx, cy + 8, c); d.fillCircle(cx, cy - 3, 5, c); break;
    case 10:
      d.fillCircle(cx, cy, 7, c); d.fillRect(cx - 8, cy - 8, 16, 8, dc);
      d.drawFastVLine(cx - 3, cy - 7, 4, c); d.drawFastVLine(cx + 3, cy - 7, 4, c); break;
    case 11:
      d.fillTriangle(cx - 6, cy - 5, cx + 6, cy - 1, cx - 2, cy + 6, c); d.drawLine(cx - 6, cy - 5, cx - 8, cy - 8, c); break;
    case 12:
      d.drawLine(cx + 6, cy, cx - 6, cy, c); d.drawLine(cx + 6, cy + 1, cx - 6, cy + 1, c);
      d.drawLine(cx - 6, cy, cx - 1, cy - 5, c); d.drawLine(cx - 6, cy, cx - 1, cy + 5, c); break;
    case 13:
      d.fillRoundRect(cx - 4, cy - 7, 8, 14, 2, c);
      d.fillCircle(cx, cy - 4, 1, dc); d.fillCircle(cx, cy, 1, dc); d.fillCircle(cx, cy + 4, 1, dc); break;
    case 14:
      d.fillRect(cx - 7, cy - 4, 6, 8, c); d.drawRect(cx + 1, cy - 4, 6, 8, c); break;
    case 15:
      d.fillRect(cx - 7, cy - 7, 6, 3, c); d.fillRect(cx + 1, cy - 7, 6, 3, c);
      d.fillRect(cx, cy, 2, 2, c); d.fillRect(cx - 5, cy + 6, 10, 2, c); break;
    case 17:
      d.fillCircle(cx - 3, cy - 2, 4, c); d.fillCircle(cx + 3, cy - 2, 4, c);
      d.fillTriangle(cx - 7, cy, cx + 7, cy, cx, cy + 7, c); break;
    case 18:
      d.fillCircle(cx - 6, cy, 2, c); d.fillCircle(cx, cy, 2, c); d.fillCircle(cx + 6, cy, 2, c); break;
    case 19:
      d.fillTriangle(cx, cy - 8, cx - 5, cy + 1, cx + 5, cy + 1, c); d.fillCircle(cx, cy + 2, 5, c);
      d.fillCircle(cx - 2, cy + 2, 1, dc); break;
    case 20:
      d.fillRoundRect(cx - 2, cy - 7, 5, 15, 1, c); d.fillRoundRect(cx - 7, cy - 2, 15, 5, 1, c); break;
    case 21:
      d.fillRect(cx - 6, cy - 2, 13, 9, c); d.fillRect(cx - 7, cy - 5, 15, 4, c);
      d.fillRect(cx, cy - 5, 2, 12, dc);
      d.drawLine(cx, cy - 5, cx - 3, cy - 8, c); d.drawLine(cx + 1, cy - 5, cx + 4, cy - 8, c); break;
    case 22:
      d.drawCircle(cx, cy, 7, c); d.drawCircle(cx, cy, 6, c);
      d.drawLine(cx, cy, cx, cy - 4, c); d.drawLine(cx, cy, cx + 3, cy + 1, c); break;
    case 23:
      d.fillCircle(cx - 4, cy - 2, 4, c); d.fillCircle(cx - 4, cy - 2, 1, dc);
      d.fillRect(cx - 1, cy - 3, 9, 2, c); d.fillRect(cx + 4, cy - 1, 2, 4, c); break;
    case 24:
      d.fillRoundRect(cx - 5, cy - 7, 11, 8, 2, c); d.fillRect(cx - 1, cy + 1, 3, 4, c); d.fillRect(cx - 5, cy + 5, 11, 2, c);
      d.drawCircle(cx - 7, cy - 4, 2, c); d.drawCircle(cx + 7, cy - 4, 2, c); break;
    case 25:
      d.drawCircle(cx, cy, 7, c); d.fillCircle(cx, cy, 3, c); break;
    case 26:
      d.fillRect(cx - 7, cy - 2, 4, 5, c); d.fillTriangle(cx - 3, cy - 2, cx + 2, cy - 6, cx + 2, cy + 6, c); d.fillTriangle(cx - 3, cy + 2, cx - 3, cy - 2, cx + 2, cy + 6, c);
      d.drawLine(cx + 5, cy - 3, cx + 5, cy + 3, c); d.drawLine(cx + 7, cy - 5, cx + 7, cy + 5, c); break;
    case 27:
      d.drawRect(cx - 6, cy - 6, 12, 12, c); d.drawLine(cx - 3, cy, cx - 1, cy + 3, c); d.drawLine(cx - 1, cy + 3, cx + 4, cy - 4, c); break;
    case 28:
      d.fillCircle(cx - 5, cy + 2, 4, c); d.drawLine(cx + 1, cy - 6, cx + 7, cy + 5, c); d.drawLine(cx + 7, cy - 6, cx + 1, cy + 5, c); break;
    case 30:
      d.drawLine(cx + 2, cy - 7, cx - 3, cy + 1, c); d.drawLine(cx + 3, cy - 7, cx - 2, cy + 1, c);
      d.drawLine(cx - 3, cy + 1, cx + 3, cy + 1, c); d.drawLine(cx + 3, cy + 1, cx - 2, cy + 8, c); d.drawLine(cx + 4, cy + 1, cx - 1, cy + 8, c); break;
    case 31:
      d.fillRect(cx - 7, cy + 2, 4, 4, c); d.fillRect(cx - 3, cy + 2, 4, 4, c); d.fillRect(cx - 3, cy - 2, 4, 4, c);
      d.fillRect(cx + 1, cy - 2, 4, 4, c); d.fillRect(cx + 1, cy - 6, 4, 4, c); d.fillRect(cx + 5, cy - 6, 3, 4, c); break;
    case 32:
      d.drawRoundRect(cx - 7, cy + 1, 14, 7, 2, c); d.fillCircle(cx, cy - 4, 3, c); break;
    case 29:
      d.fillCircle(cx - 4, cy, 5, c); d.drawCircle(cx + 5, cy, 5, c); break;
    case 34:
      d.fillRoundRect(cx - 6, cy - 2, 12, 9, 4, c); d.fillRect(cx - 5, cy - 4, 10, 3, c);
      d.drawLine(cx + 1, cy - 4, cx + 6, cy - 9, c); d.drawLine(cx + 2, cy - 4, cx + 7, cy - 9, c);
      d.drawPixel(cx - 2, cy - 3, dc); d.drawPixel(cx + 2, cy - 3, dc); break;
    case 35:   // banera con burbujas
      d.fillRoundRect(cx - 7, cy, 14, 6, 2, c); d.drawFastHLine(cx - 8, cy, 17, c);
      d.drawCircle(cx - 3, cy - 4, 2, c); d.drawCircle(cx + 3, cy - 6, 1, c); d.drawCircle(cx + 2, cy - 2, 1, c); break;
    case 36:   // foco
      d.fillCircle(cx, cy - 2, 5, c); d.fillRect(cx - 2, cy + 3, 5, 4, c); d.drawFastHLine(cx - 2, cy + 5, 5, dc); break;
    case 37:   // cara retando
      d.drawCircle(cx, cy, 7, c);
      d.drawLine(cx - 4, cy - 4, cx - 1, cy - 2, c); d.drawLine(cx + 4, cy - 4, cx + 1, cy - 2, c);
      d.fillRoundRect(cx - 3, cy + 1, 6, 4, 1, c); break;
    case 38:   // flechas izquierda y derecha
      d.fillTriangle(cx - 8, cy, cx - 3, cy - 5, cx - 3, cy + 5, c); d.fillTriangle(cx + 8, cy, cx + 3, cy - 5, cx + 3, cy + 5, c); break;
    default:
      d.fillRect(cx - 1, cy - 7, 3, 14, c); d.fillRect(cx - 5, cy - 3, 4, 2, c); d.fillRect(cx - 5, cy - 5, 2, 4, c);
      d.fillRect(cx + 2, cy - 1, 4, 2, c); d.fillRect(cx + 4, cy - 3, 2, 4, c); break;
  }
}
void dibujarMenu() {
  d.clearDisplay(); d.setTextSize(1);
  int tot = nItems();
  int base = (sel / 8) * 8;               // si hay mas de 8 opciones, se pasa de pagina
  int n = tot - base > 8 ? 8 : tot - base;
  int cols = (tot > 6) ? 4 : 3;
  int cw = 128 / cols, ch = 32;
  for (int k = 0; k < n; k++) {
    int i = base + k;
    int x = (k % cols) * cw, y = (k / cols) * ch;
    bool s = (i == sel);
    int c = s ? C_B : C_W;
    if (s) d.fillRoundRect(x + 1, y + 1, cw - 2, ch - 2, 6, C_W);
    else d.drawRoundRect(x + 1, y + 1, cw - 2, ch - 2, 6, C_W);
    int ic = itemIco(i);
    icono(ic, x + cw / 2, y + 11, c);
    const char* t = itemTxt(i);
    int w = strlen(t) * 6;
    d.setTextColor(c);
    d.setCursor(x + (cw - w) / 2, y + 21);
    d.print(t);
  }
  d.setTextColor(C_W);
  d.display();
}
const char* estadoTexto() {
  if (dormida) return "Zzz";
  if (energia < 20) return "Sueno";
  if (comida < 25) return "Hambre";
  if (enojo > 60) return "Enojo";
  if (atencion < 25) return "Mimos";
  if (animo > 70) return "Feliz";
  return "Bien";
}
void iconoMini(int k, int x, int y) {
  switch (k) {
    case 0: d.fillCircle(x + 4, y + 4, 3, C_W); d.drawPixel(x + 5, y, C_W); break;
    case 1: d.drawCircle(x + 4, y + 4, 3, C_W); d.drawPixel(x + 3, y + 3, C_W); d.drawPixel(x + 5, y + 3, C_W); d.drawPixel(x + 3, y + 5, C_W); d.drawPixel(x + 4, y + 6, C_W); d.drawPixel(x + 5, y + 5, C_W); break;
    case 2: d.drawLine(x + 5, y, x + 2, y + 4, C_W); d.drawLine(x + 2, y + 4, x + 6, y + 4, C_W); d.drawLine(x + 6, y + 4, x + 3, y + 8, C_W); break;
    case 3: d.fillRect(x + 3, y, 2, 5, C_W); d.fillRect(x + 3, y + 6, 2, 2, C_W); break;
    default: d.drawCircle(x + 4, y + 4, 3, C_W); d.drawLine(x + 1, y + 1, x + 3, y + 2, C_W); d.drawLine(x + 7, y + 1, x + 5, y + 2, C_W); break;
  }
}
void barra(int y, int k, float v) {
  iconoMini(k, 1, y);
  d.drawRoundRect(14, y, 92, 8, 3, C_W);
  int w = (int)(88 * v / 100.0f);
  if (w > 0) d.fillRoundRect(16, y + 2, w, 4, 1, C_W);
  d.setCursor(110, y); d.print((int)v);
}
void dibujarEstado() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0); d.print((char)3); d.print(" "); d.print(nombre[0] ? nombre : tipoNombre());
  const char* e = estadoTexto();
  d.setCursor(128 - strlen(e) * 6, 0); d.print(e);
  barra(12, 0, comida);
  barra(22, 1, animo);
  barra(32, 2, energia);
  barra(42, 3, atencion);
  barra(52, 4, enojo);
  d.display();
}
void dibujarCaracter() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 1); d.print(nombre[0] ? nombre : "Sin nombre"); d.print(" "); d.print(tipoNombre());
  d.setCursor(0, 13); d.print("Afecto "); d.print((int)afecto); d.print(" "); d.print(afe() > 0 ? "Carinosa" : (afe() < 0 ? "Distante" : "Neutral"));
  d.setCursor(0, 25); d.print(etapaNombre()); d.print(" "); d.print((int)(edadMin / 1440UL)); d.print("d "); d.print((int)((edadMin % 1440UL) / 60UL)); d.print("h");
  d.setCursor(0, 37); d.print("Record dino: "); d.print(recDino);
  d.setCursor(0, 49);
  if (enferma) d.print("Esta enfermita!");
  else { d.print("Caquitas: "); d.print(cacas); if (regaloListo()) d.print("  Regalo!"); }
  if (ambOk) { d.setCursor(0, 57); d.print("Temp "); d.print((int)(ambT + 0.5f)); d.print("C Hum "); d.print(ambH); d.print("%"); }
  d.display();
}
static const uint8_t PROGMEM HRT1[] = { 0x66, 0xFF, 0xFF, 0xFF, 0x7E, 0x3C, 0x18 };
static const uint8_t PROGMEM HRT0[] = { 0x66, 0x99, 0x81, 0x81, 0x42, 0x24, 0x18 };
void corazones(int y, const char* et, float v) {
  d.setCursor(0, y); d.print(et);
  int n = (int)((v + 12.5f) / 25.0f);
  if (n > 4) n = 4;
  for (int k = 0; k < 4; k++) d.drawBitmap(62 + k * 12, y, k < n ? HRT1 : HRT0, 8, 7, C_W);
}
void dibujarTama() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0);
  d.print("Edad "); d.print((int)(edadMin / 1440UL)); d.print("d  Peso "); d.print((int)(peso + 0.5f)); d.print("g");
  corazones(12, "Hambre", comida);
  corazones(23, "Feliz", animo);
  corazones(34, "Limpieza", higiene);
  d.setCursor(0, 47); d.print("Discip");
  d.drawRect(40, 47, 86, 8, C_W);
  d.fillRect(42, 49, (int)(82 * disciplina / 100.0f), 4, C_W);
  if (enferma) { d.setCursor(0, 57); d.print("Enferma: "); d.print(dosis); d.print(" dosis"); }
  d.display();
}
void dibujarLogros() {
  d.clearDisplay();
  for (int i = 0; i < 8; i++) {
    int x = (i % 4) * 32, y = (i / 4) * 32;
    bool ok = (logros & (1 << i)) != 0;
    d.setTextSize(1);
    if (ok) {
      d.fillRoundRect(x + 1, y + 1, 30, 30, 6, C_W);
      icono(24, x + 16, y + 11, C_B);
      d.setTextColor(C_B);
    } else {
      d.drawRoundRect(x + 1, y + 1, 30, 30, 6, C_W);
      d.setTextColor(C_W);
      d.setCursor(x + 13, y + 7); d.print("?");
    }
    const char* t = ok ? LOGNOM[i] : "---";
    d.setCursor(x + (32 - (int)strlen(t) * 6) / 2, y + 21);
    d.print(t);
  }
  d.setTextColor(C_W);
  d.display();
}
void dibujarSonido() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0); d.print("Base "); d.print(ruidoBase);
  d.setCursor(0, 11); d.print("Ahora "); d.print(vol); d.print(" Pico "); d.print(picoSnd);
  d.setCursor(0, 22); d.print("V"); d.print(UMB_VOZ); d.print(" A"); d.print(UMB_APLAUSO); d.print(" S"); d.print(UMB_SUSTO);
  d.setCursor(0, 31); d.print("Sens "); d.print(micNivel); d.print("/10  B cambia");
  d.drawRect(0, 40, 128, 10, C_W);
  float e = envL > 40000 ? 40000 : envL;
  d.fillRect(1, 41, (int)(126 * e / 40000.0f), 8, C_W);
  d.drawFastVLine(UMB_VOZ * 128 / 40000, 52, 6, C_W);
  d.drawFastVLine(UMB_APLAUSO * 128 / 40000, 52, 6, C_W);
  d.drawFastVLine(UMB_SUSTO * 128 / 40000, 52, 6, C_W);
  d.display();
}

// ---------- servo de rotacion continua (gira siempre en el mismo sentido) + sensor infrarrojo ----------
// Servo: cable naranja/amarillo a GPIO 13, rojo a 5V, marron a GND. Infrarrojo FC-51: OUT a GPIO 34, VCC a 3V3, GND a GND.
bool servoGira = false;
unsigned long servoDet = 0, servoIni = 0;
int servoUltP = -1;
float servoPos = 0, servoAmpR = 0.8f;
unsigned long servoFin = 0;
void servoPulso(int us) {            // us = 0 -> sin pulsos: el servo queda quieto, sin vibrar
  uint32_t duty = us ? (uint32_t)us * 65536UL / 20000UL : 0;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(PIN_SERVO, duty);
#else
  ledcWrite(SERVO_CH, duty);
#endif
}
void servoInit() {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(PIN_SERVO, 50, 16);
#else
  ledcSetup(SERVO_CH, 50, 16);
  ledcAttachPin(PIN_SERVO, SERVO_CH);
#endif
  servoPulso(0);
  pinMode(PIN_IR, INPUT);
}
void servoStop() {
  servoGira = false; servoFin = 0;
#if SERVO_CONTINUO
  servoPulso(0);
#else
  servoPos = 0; servoPulso(1500); servoUltP = 1500;   // vuelve al centro
#endif
}
void servoGirar(unsigned long ms) { if (servoOn) { servoIni = millis(); servoAmpR = 0.8f; servoFin = servoIni + ms; } }
int servoUs = SERVO_GIRO_US;
// Servo comun: se mueve suave hacia un objetivo. El objetivo sale de lo que hacen los ojos (mirar a un lado, bizcar, girar...),
// de los botones A/B (los ojos siguen el dedo), del baile, de la alegria y de movimientos al azar.
bool servoSuave(unsigned long now, Mood m, bool libre, bool animFeliz) {
  static unsigned long tPrev = 0, tQuieto = 0;
  float a = SERVO_AMPL_US, tg = 0;
  if (libre) {
    if (m == M_DANCE) tg = sinf(now / 380.0f) * a;
    else {
      if (animFeliz) tg = sinf(now / 300.0f) * a * 0.7f;
      if (antes(now, servoFin)) tg += sinf((float)(now - servoIni) / 300.0f) * a * servoAmpR;
      if (m == M_NORMAL && pantalla == P_OJOS) {
        tg += miraS * a * 0.9f;
        tg += gzX * a * 0.06f;                                 // la cabeza sigue a la mirada dirigida (pensando, te espera, ofendida)
        tg += sinf(now / 2300.0f) * a * 0.12f * (1.0f - gzAmt);   // vaiven suave de fondo, a tono con los ojos
        if (idleAct && antes(now, idleFin) && idleFin > idleIni) {
          float fr = (float)(now - idleIni) / (float)(idleFin - idleIni);
          if (fr < 0) fr = 0;
          if (fr > 1) fr = 1;
          float en = fr < 0.2f ? fr / 0.2f : (fr > 0.8f ? (1.0f - fr) / 0.2f : 1.0f);
          float sg = idleGX >= 0 ? 1.0f : -1.0f;
          switch (idleAct) {
            case 1: tg += sg * en * a * 0.8f; break;                       // mira a un costado
            case 2: tg += sinf(fr * 20.0f) * a * 0.15f * en; break;        // bizca: temblorcito
            case 3: tg += cosf(fr * 12.5f) * a * 0.8f * en; break;         // gira los ojos
            case 4: tg += -a * 0.5f * en; break;
            case 10: tg += -a * 0.45f * en; break;                         // piensa: gira la cabeza                           // sospecha
            case 6: tg += sg * a * 0.5f * en; break;                       // aburrida
            default: break;
          }
        }
      }
    }
  }
  if (libre && aun(now, headNoFin)) tg = sinf((float)(now - (headNoFin - 1000UL)) / 110.0f) * a * 0.7f;   // dice que no con la cabeza
  if (tg > a) tg = a;
  if (tg < -a) tg = -a;
  tg *= SERVO_SENTIDO;
  unsigned long dt = tPrev ? now - tPrev : 20UL;
  tPrev = now;
  if (dt > 100UL) dt = 100UL;
  float k = (float)dt / ((float)dt + SERVO_SUAVE_MS);
  float paso = (tg - servoPos) * k;
  float lim = SERVO_VMAX * (float)dt;
  if (paso > lim) paso = lim;
  if (paso < -lim) paso = -lim;
  servoPos += paso;
  bool mueve = fabsf(tg - servoPos) > 2.0f || fabsf(paso) > 0.3f;
  if (mueve || fabsf(servoPos) > 1.5f) {
    tQuieto = 0;
    int p = 1500 + (int)servoPos;
    if (p != servoUltP) { servoUltP = p; servoPulso(p); }
  } else {
    if (tQuieto == 0) { tQuieto = now; servoPulso(1500); servoUltP = 1500; }
    else if (now - tQuieto > 700UL && servoUltP != 0) { servoPulso(0); servoUltP = 0; }   // se suelta: no vibra ni gasta
  }
  return mueve;
}
void servoTick(unsigned long now, Mood m) {
  static unsigned long prox = 0;
  bool animFeliz = antes(now, animFin) && animMood == M_HAPPY;
  bool libre = servoOn && !dormida && !(silencioNoche && esNoche());
  // movimiento espontaneo: de vez en cuando se mueve un rato, con amplitud y duracion al azar
  if (libre && pantalla == P_OJOS && m == M_NORMAL && !servoGira && !antes(now, servoFin)) {
    if (prox == 0) prox = now + 10000UL;
    if ((long)(now - prox) >= 0) {
      prox = now + (unsigned long)random(SERVO_AZAR_MIN_MS, SERVO_AZAR_MAX_MS);
      servoIni = now;
      servoAmpR = random(40, 100) / 100.0f;
#if SERVO_CONTINUO
      servoFin = now + (unsigned long)random(500, 2600);
#else
      servoFin = now + (unsigned long)random(2500, 6000);
#endif
    }
  }
  bool activo = false;
#if SERVO_CONTINUO
  bool quiere = libre && (m == M_DANCE || animFeliz || antes(now, servoFin));
  if (quiere != servoGira) {
    servoGira = quiere;
    if (quiere) servoUs = SERVO_GIRO_US + (int)random(-70, 90);   // velocidad distinta cada vez (siempre el mismo sentido)
    servoPulso(quiere ? servoUs : 0);
  }
  activo = quiere;
#else
  activo = servoSuave(now, m, libre, animFeliz);
  servoGira = activo;
#endif
  if (activo && !(baile && !bailaManual)) tMute = now + 150;   // el ruido del motor no debe confundir al microfono
}
// Infrarrojo: pasar la mano rapido = saludo; dejarla adelante = mimos
void irTick(unsigned long now) {
  if (!irOn) return;
  static unsigned long tIni = 0, tCar = 0, tSalu = 0;
  static bool pres = false, largo = false;
  bool v = digitalRead(PIN_IR) == LOW;      // FC-51: LOW = hay algo adelante
  if (v && !pres) { pres = true; largo = false; tIni = now; if (relojModo) relojSalir(); if (!dormida) vMirar(0, 0, 2500); return; }   // primero mira, despues reacciona
  if (!v && pres) {
    pres = false;
    unsigned long dur = now - tIni;
    if (!largo && dur >= 60UL && dur < 1200UL && !dormida) {
      interaccion(); tUso = millis();
      if (cerebroOn) tCer = millis() + 3000UL;
      if ((long)(now - tSalu) > 10000L) { tSalu = now; reconoce(now); servoGirar(1500); }
      else { atencion = c100(atencion + 3); animo = c100(animo + 1); }
    }
    return;
  }
  if (v && pres) {
    unsigned long dur = now - tIni;
    if (dur > 20000UL) return;               // tapado o con sol directo: se ignora
    if (dur > 1200UL && (!largo || now - tCar > 2500UL)) {
      largo = true; tCar = now; interaccion(); tUso = millis();
      if (dormida) { if (dur > 3000UL) despertar(); return; }
      acariciar(); servoGirar(1200);
      if (cerebroOn) tCer = millis() + 3000UL;
    }
  }
}

// ---------- setup / loop ----------
// ---------- sensor de inclinacion SW-520D (GPIO32 a GND) ----------
bool tiltPrev = false;
int tiltCnt = 0;
unsigned long tiltIni = 0, tiltDeb = 0, tiltCool = 0;
void sacudida() {
  if (dormida) despertar();
  interaccion(); tUso = millis();
  animo = c100(animo - 6);
  atencion = c100(atencion + 6);
  enojo = c100(enojo + 3 * mEnojo);
  diario("te sacudieron fuerte");
  strncpy(penBuf, ELIGE(20, P_MAREADA), 16); penBuf[16] = 0;
  penFin = millis() + 3000UL;
  sndEy();
  escena(3, 2800);
}
// ---------- toque en la cabeza: un cable pelado (o papel de aluminio) al GPIO 4 ----------
#define PIN_TACTIL 4
void tactilTick(unsigned long now) {
  static unsigned long tLect = 0, tIni = 0, tUlt = 0, tCar = 0;
  static float base = 0;
  static int nBase = 0, nTap = 0;
  static bool tocando = false, largo = false;
  if (now - tLect < 25) return;
  tLect = now;
  float v = (float)touchRead(PIN_TACTIL);
  if (nBase < 20) { base = (base * nBase + v) / (nBase + 1); nBase++; return; }
#if CONFIG_IDF_TARGET_ESP32S3
  bool t = v > base * 1.35f;
#else
  bool t = v < base * 0.7f;
#endif
  if (!t && !tocando) base += (v - base) * 0.02f;
  if (t && !tocando) { tocando = true; largo = false; tIni = now; }
  else if (t && tocando) {
    if (!largo && now - tIni > 1200UL) { largo = true; interaccion(); tUso = millis(); acariciar(); tCar = now; if (cerebroOn) tCer = millis() + 3000UL; }
    else if (largo && now - tCar > 2500UL) { tCar = now; acariciar(); }
  } else if (!t && tocando) {
    tocando = false;
    if (!largo && now - tIni > 40UL && now - tIni < 600UL) {
      if (now - tUlt > 1500UL) nTap = 0;
      nTap++;
      tUlt = now;
    }
  }
  if (nTap > 0 && !tocando && now - tUlt > 700UL) {
    interaccion(); tUso = millis();
    if (nTap >= 3) molestar(); else acariciar();
    if (cerebroOn) tCer = millis() + 3000UL;
    nTap = 0;
  }
}
void inclinacion(unsigned long now) {
  bool v = digitalRead(PIN_TILT) == LOW;
  if (v != tiltPrev && (long)(now - tiltDeb) > 25) {
    tiltPrev = v;
    tiltDeb = now;
    if (tiltCnt == 0 || (long)(now - tiltIni) > 1500) { tiltIni = now; tiltCnt = 0; }
    tiltCnt++;
    if (tiltCnt >= 6 && (long)(now - tiltCool) > 0) {
      tiltCnt = 0;
      tiltCool = now + 6000UL;
      sacudida();
    }
  }
  if (tiltCnt > 0 && tiltCnt < 6 && (long)(now - tiltIni) > 1500) {
    interaccion();                       // la movieron un poco: cuenta como atencion
    atencion = c100(atencion + 1);
    tiltCnt = 0;
  }
}

// ---------- temperatura y humedad (DHT11 sin libreria) ----------
int dhtEspera(int nivel) {              // microsegundos que dura el nivel, -1 si se pasa
  unsigned long t0 = micros();
  while (digitalRead(PIN_DHT) == nivel) if (micros() - t0 > 120UL) return -1;
  return (int)(micros() - t0);
}
bool dhtLeer(float &t, int &h) {
  static portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
  byte b[5] = { 0, 0, 0, 0, 0 };
  pinMode(PIN_DHT, OUTPUT);
  digitalWrite(PIN_DHT, LOW);
  delay(20);
  bool ok = true;
  portENTER_CRITICAL(&mux);
  pinMode(PIN_DHT, INPUT_PULLUP);
  delayMicroseconds(10);
  if (dhtEspera(HIGH) < 0 || dhtEspera(LOW) < 0 || dhtEspera(HIGH) < 0) ok = false;
  for (int i = 0; i < 40 && ok; i++) {
    int bajo = dhtEspera(LOW);
    int alto = dhtEspera(HIGH);
    if (bajo < 0 || alto < 0) ok = false;
    else if (alto > 45) b[i / 8] |= (byte)(0x80 >> (i % 8));
  }
  portEXIT_CRITICAL(&mux);
  if (!ok || (byte)(b[0] + b[1] + b[2] + b[3]) != b[4]) return false;
  h = b[0];
  t = b[2] + (b[3] & 0x7F) * 0.1f;
  if (b[3] & 0x80) t = -t;
  return h > 0 && h <= 100;
}
bool soplido = false;
void dhtTick(unsigned long now) {
  static unsigned long tL = 0, tBien = 0;
  static int hAnt = -1;
  if (!dhtOn || now - tL < 5000UL) return;
  tL = now;
  float t; int h;
  if (dhtLeer(t, h)) {
    if (hAnt >= 0 && h - hAnt >= 8) soplido = true;
    hAnt = h;
    ambT = t; ambH = h; ambOk = true; tBien = now;
  } else if (now - tBien > 60000UL) { ambOk = false; hAnt = -1; }
  aplicarClima();
}
// Reacciones: cuando cambia el ambiente avisa, y despues lo recuerda cada 5 minutos
void ambienteTick(unsigned long now, Mood m) {
  static byte ant = 0;
  static unsigned long tAviso = 0;
  if (!ambOk || dormida || baile || m == M_NOISE || m == M_LISTEN) { soplido = false; return; }
  if (soplido) {
    soplido = false;
    interaccion();
    atencion = c100(atencion + 8); animo = c100(animo + 3);
    strncpy(penBuf, "Me soplaste?", 16); penBuf[16] = 0;
    penFin = millis() + 3500UL;
    sndEy(); escena(11, 2800);
    return;
  }
  byte est = 0;
  if (ambT >= AMB_CALOR) est = 1;
  else if (ambT <= AMB_FRIO) est = 2;
  else if (ambH >= AMB_HUMEDO) est = 3;
  else if (ambH <= AMB_SECO) est = 4;
  if (est == 0) {
    if (ant == 1 || ant == 2) { strncpy(penBuf, ELIGE(19, P_LINDODIA), 16); penBuf[16] = 0; penFin = millis() + 3500UL; anim(M_HAPPY, 1500); }
    ant = 0;
    return;
  }
  if (est == ant && now - tAviso < 300000UL) return;
  if (tAviso != 0 && now - tAviso < 30000UL) return;
  ant = est; tAviso = now;
  int id = est == 1 ? 8 : (est == 2 ? 9 : -1);        // frases guardadas de calor y frio
  static const char* const P_HUM[] = { "Cuanta humedad!", "Todo esta mojado", "Aire pesado..." };
  static const char* const P_SEC[] = { "Aire muy seco!", "Piel reseca...", "Falta humedad..." };
  int vv = id >= 0 ? eligeIdx(id, 1 + VAR_N[id]) : 0;   // 0 = frase propia con voz
  const char* tx = id >= 0 ? (vv == 0 ? frases[id] : VAR_P[id][vv - 1]) : (est == 3 ? ELIGE(21, P_HUM) : ELIGE(22, P_SEC));
  strncpy(penBuf, tx, 16); penBuf[16] = 0;
  penFin = millis() + 4000UL;
  anim(est == 2 ? M_SURPRISED : M_SICK, 1800);
  int vid2 = id >= 0 ? (vv == 0 ? id : vozVarId(id, vv - 1)) : -1;
  if (vid2 >= 0 && gVoz && vozGuardada(vid2)) {
    dibujar(millis(), m);
    vozSonar(vid2);
    penFin = millis() + 2500UL;
  } else sndEy();
}

// ---------- icono de atencion y caprichos (disciplina) ----------
void alertaTick(unsigned long now) {
  static unsigned long tSon = 0;
  bool nec = enferma || comida < 20 || animo < 20 || cacas > 0 || higiene < 25 || (dormida && !luzApagada) || (capricho && aun(now, caprichoFin));
  if (nec && !alertaOn && (tSon == 0 || now - tSon > 60000UL)) { tSon = now; sndAtencion(); }
  alertaOn = nec;
}
void disciplinaTick(unsigned long now, Mood m) {
  static unsigned long prox = 0;
  if (capricho && !aun(now, caprichoFin)) capricho = false;          // ya paso el momento de retarla
  if (prox == 0) prox = now + 600000UL;
  if ((long)(now - prox) < 0) return;
  prox = now + (unsigned long)random(1200000, 3600000);              // lo intenta cada 20 a 60 minutos
  if (dormida || baile || enferma || m != M_NORMAL || capricho) return;
  if (comida < 50 || animo < 50 || cacas > 0 || higiene < 50) return; // si de verdad necesita algo, no es capricho
  if ((int)random(100) < (int)disciplina) return;                   // mas disciplina = menos caprichos
  capricho = true; caprichoFin = now + 300000UL;                     // 5 minutos para retarla
  sndAtencion();
  anim(M_ATTENTION, 3000);
  decir("Ey! Ey! Ey!", 3000);
}

// ---------- dias, racha y cumpleanios ----------
long diaHoy() {
  if (!horaOk) return -1;
  time_t t = time(nullptr);
  if (t < 1600000000L) return -1;
  return (long)(((long)t + (long)tzHoras * 3600L) / 86400L);
}
void diaTick(unsigned long now) {
  static unsigned long t0 = 0;
  if ((long)(now - t0) < 0 || now - t0 < 20000UL) return;
  t0 = now;
  if (dormida || baile) return;
  long dh = diaHoy();
  int clave = dh >= 0 ? (int)dh : -1 - (int)(edadMin / 1440UL);
  if (clave != diaMeta) { diaMeta = clave; mDia[0] = mDia[1] = mDia[2] = 0; metaOk = false; guardar(); }
  if (dh >= 0 && (int)dh != ultDia) {
    int gap = ultDia > 0 ? (int)dh - ultDia : 0;
    if (gap == 1) racha++; else racha = 1;
    ultDia = (int)dh;
    guardar();
    if (gap >= 3) {
      diario("estuvieron dias sin venir");
      afecto += 2; limAfe(); animo = c100(animo + 20);
      escena(1, 5000);
      strncpy(penBuf, ELIGE(11, P_EXTRANE), 16); penBuf[16] = 0; penFin = millis() + 5000UL;
      sndFeliz();
      return;
    }
    if (racha >= 2 && racha % 3 == 0) {
      afecto += 1; limAfe();
      snprintf(penBuf, 17, "Racha: %d dias!", racha); penFin = millis() + 4000UL;
      escena(2, 4000);
      return;
    }
  }
  int ciclo = (int)(edadMin / 43200UL);
  if (ciclo > cumples) {
    cumples = ciclo;
    diario("fue tu cumpleanos");
    afecto += 5; limAfe(); animo = 100; comida = c100(comida + 20);
    for (int i = 0; i < 6; i++) spawnNota();
    escena(14, 8000);
    penFin = millis() + 8000UL;
    sndFeliz(); sndFeliz();
    guardar();
  }
}
void dibujarMetas() {
  d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
  d.setCursor(0, 0); d.print(metaOk ? "METAS: COMPLETAS!" : "METAS DE HOY");
  const char* nm[3] = { "Comer", "Mimos", "Juego" };
  for (int k = 0; k < 3; k++) {
    int y = 11 + k * 10;
    d.setCursor(0, y); d.print(nm[k]);
    d.drawRect(38, y, 60, 8, C_W);
    int v = mDia[k] > META_N[k] ? META_N[k] : mDia[k];
    d.fillRect(40, y + 2, (56 * v) / META_N[k], 4, C_W);
    d.setCursor(104, y); d.print(mDia[k] > META_N[k] ? META_N[k] : mDia[k]); d.print("/"); d.print(META_N[k]);
  }
  d.setCursor(0, 43); d.print("Racha: ");
  if (racha > 0) { d.print(racha); d.print(racha == 1 ? " dia" : " dias"); } else d.print("--");
  d.setCursor(0, 54);
  int faltan = 30 - (int)((edadMin % 43200UL) / 1440UL);
  d.print("Cumple en "); d.print(faltan); d.print(" dias");
  d.display();
}

// ======================= VIDA PROPIA: funciones =======================
int minDia() {
  if (!horaOk) return -1;
  return (int)(((unsigned long)minBase + (millis() - milBase) / 60000UL) % 1440UL);
}
void decir(const char* tx, unsigned long ms) {      // frase en pantalla + balbuceo
  strncpy(penBuf, tx, 16); penBuf[16] = 0;
  penFin = millis() + ms;
  balbucear(penBuf);
}
// ---- diario: los ultimos hechos importantes (se guarda en la memoria flash) ----
void diario(const char* t) {
  for (int i = 0; i < DIA_N; i++)
    if (diaT[i] != 0 && strcmp(diaTxt[i], t) == 0 && edadMin + 1 - diaT[i] < 120UL) return;
  strncpy(diaTxt[diaPos], t, 39); diaTxt[diaPos][39] = 0;
  diaT[diaPos] = edadMin + 1;
  diaPos = (diaPos + 1) % DIA_N;
}
String diarioTexto() {
  String s = "";
  for (int k = 1; k <= DIA_N; k++) {
    int i = (diaPos + DIA_N - k) % DIA_N;
    if (diaT[i] == 0) continue;
    unsigned long mins = edadMin + 1 - diaT[i];
    if (s.length()) s += ", ";
    s += diaTxt[i];
    s += " (hace ";
    if (mins < 90) { s += String((long)mins); s += " min"; }
    else if (mins < 2880) { s += String((long)(mins / 60)); s += " h"; }
    else { s += String((long)(mins / 1440)); s += " dias"; }
    s += ")";
  }
  return s;
}
String vidaContexto() {              // lo que se le pasa a la IA para que "se acuerde"
  String s = "";
  if (humor > 0.35f) s += " Hoy estas de muy buen humor.";
  else if (humor < -0.35f) s += " Hoy estas de mal humor y con pocas ganas.";
  if (ofendida && aun(millis(), ofendidaFin)) s += " Estas ofendida porque te ignoraron.";
  else if (deseo == 1) s += " Estas esperando que jueguen con vos.";
  else if (deseo == 2) s += " Estas esperando mimos.";
  else if (deseo == 3) s += " Estas esperando que te hablen o te canten.";
  String dd = diarioTexto();
  if (dd.length()) { s += " Cosas que te pasaron: "; s += dd; s += "."; }
  return s;
}
// ---- habituacion: si la acarician sin parar reacciona menos; si hace horas que nadie viene, reacciona de mas ----
float habitFactor(bool &basta) {
  unsigned long now = millis();
  float f = 1.0f;
  basta = false;
  if (tUltCar != 0 && now - tUltCar > 7200000UL) f = 1.8f;
  tUltCar = now;
  habit += 1.0f;
  if (habit > 12) habit = 12;
  if (habit > 8) { f = 0.3f; basta = true; }
  else if (habit > 4) f = 0.6f;
  if (ofendida && aun(now, ofendidaFin)) { f *= 0.4f; ofendidaFin -= 60000UL; }   // cada mimo acorta el enojo
  return f;
}
// ---- mirada dirigida y microsacadas (se llama desde dibujar) ----
void vidaMirada(unsigned long now) {
  float tx = 0, ty = 0;
  bool act = false;
  if (aun(now, gzFin)) { tx = gzTX; ty = gzTY; act = true; }
  else if (cerOcupado) { tx = -7; ty = -6 + 2.0f * sinf(now / 500.0f); act = true; }    // pensando: mira arriba a un costado
  else if (ofendida && aun(now, ofendidaFin)) { tx = 9.0f * ofSide; ty = 2; act = true; }   // ofendida: mira para otro lado
  gzX += (tx - gzX) * 0.2f; gzY += (ty - gzY) * 0.2f;
  gzAmt += ((act ? 1.0f : 0.0f) - gzAmt) * 0.2f;
  if (listo(now, sacProx)) {
    sacProx = now + (unsigned long)random(250, 1100);
    sacTX = (float)random(-2, 3); sacTY = (float)random(-1, 2);
    if (random(6) == 0) sacTX *= 2;
  }
  sacX += (sacTX - sacX) * 0.6f; sacY += (sacTY - sacY) * 0.6f;
}
// ---- balbuceo: convierte el texto en "habla" (una nota por letra), sin frenar los ojos ----
void balbucear(const char* tx) {
  strncpy(balbTxt, tx, 25); balbTxt[25] = 0;
  balbLen = (byte)strlen(balbTxt);
  balbPos = 0; balbNext = millis(); balbSuena = false;
  hablando = balbLen > 0;
}
void balbTick(unsigned long now) {
  if (!hablando) return;
  if ((long)(now - balbNext) < 0) return;
  if (balbSuena) { balbSuena = false; balbNext = now + 14; return; }
  if (balbPos >= balbLen) { hablando = false; return; }
  char c = balbTxt[balbPos++];
  if (c >= 'A' && c <= 'Z') c += 32;
  if (c == ' ') { balbNext = now + 60; return; }
  if (c == ',' || c == ';') { balbNext = now + 110; return; }
  if (c == '.' || c == '!' || c == '?') { balbNext = now + 150; return; }
  bool vocal = (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u');
  unsigned long dur = vocal ? 85 : 40;   // solo mueve la boca, sin pitidos
  balbSuena = true;
  balbNext = now + dur;
}
// ---- secuencias encadenadas (despertar, cabeceo antes de dormir) usando los gestos de idleAct ----
void secIniciar(const byte* a, const unsigned int* t, byte n) {
  if (n > 6) n = 6;
  for (byte i = 0; i < n; i++) { secAct[i] = a[i]; secMs[i] = t[i]; }
  secN = n; secI = 0; secProx = millis(); secT0 = millis(); secVence = millis() + 20000UL;
}
void secTick(unsigned long now, Mood m) {
  if (!secN) return;
  if (dormida || baile || (long)(now - secVence) >= 0) { secN = 0; return; }
  if (m != M_NORMAL) return;
  if (idleAct && aun(now, idleFin)) return;            // espera a que termine el gesto anterior
  if ((long)(now - secProx) < 0) return;
  if (secI >= secN) { secN = 0; return; }
  byte a = secAct[secI];
  unsigned int ms = secMs[secI];
  secI++;
  idleAct = a; idleIni = now; idleFin = now + ms;
  secProx = idleFin + 150UL;
  idleProx = idleFin + 2500UL;                         // idleTick no se mete en el medio
  idleGX = (random(2) ? 1 : -1) * (int)random(4, 8); idleGY = 0;
  if (a == 5) { tono(600, 50); tono(450, 70); tono(300, 110); }
}
// ---- modo inactivo: dos pantallas, fecha y hora / temperatura ----
void dibujarReloj(unsigned long now) {
  static const char* DS[7] = { "Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab" };
  static const char* MS[12] = { "Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic" };
  int ox = (int)((now / 60000UL) % 5) - 2;       // se corre de a poco: cuida la pantalla OLED
  int oy = (int)((now / 300000UL) % 3) - 1;
  bool pag2 = ((now - relojIni) / RELOJ_PAG_MS) % 2 == 1;
  char b[28];
  d.clearDisplay();
  d.setTextColor(C_W);
  if (!pag2) {
    int hh = -1, mm = 0;
    struct tm tmv;
    bool fechaOk = false;
    time_t t = time(nullptr);
    if (horaOk && t > 1600000000L) {
      time_t tl = t + (long)tzHoras * 3600L;
      gmtime_r(&tl, &tmv);
      hh = tmv.tm_hour; mm = tmv.tm_min; fechaOk = true;
    } else if (horaOk) {
      unsigned long mins = ((unsigned long)minBase + (millis() - milBase) / 60000UL) % 1440UL;
      hh = (int)(mins / 60); mm = (int)(mins % 60);
    }
    d.setTextSize(3);
    if (hh >= 0) snprintf(b, sizeof(b), "%02d%c%02d", hh, ((now / 500UL) % 2) ? ' ' : ':', mm);
    else snprintf(b, sizeof(b), "--:--");
    d.setCursor((128 - (int)strlen(b) * 18) / 2 + ox, 10 + oy);
    d.print(b);
    d.setTextSize(1);
    if (fechaOk) snprintf(b, sizeof(b), "%s %d %s %d", DS[tmv.tm_wday], tmv.tm_mday, MS[tmv.tm_mon], tmv.tm_year + 1900);
    else snprintf(b, sizeof(b), "Sin hora (WiFi)");
    d.setCursor((128 - (int)strlen(b) * 6) / 2 + ox, 46 + oy);
    d.print(b);
  } else {
    if (ambOk) {
      snprintf(b, sizeof(b), "%.1f", ambT);
      int w = (int)strlen(b) * 18;
      int x = (128 - (w + 28)) / 2 + ox;
      d.setTextSize(3);
      d.setCursor(x, 10 + oy); d.print(b);
      d.drawCircle(x + w + 4, 13 + oy, 3, C_W);          // simbolo de grado
      d.setCursor(x + w + 10, 10 + oy); d.print("C");
      d.setTextSize(1);
      snprintf(b, sizeof(b), "Humedad %d%%", ambH);
      d.setCursor((128 - (int)strlen(b) * 6) / 2 + ox, 46 + oy);
      d.print(b);
    } else {
      d.setTextSize(2);
      d.setCursor((128 - 10 * 12) / 2 + ox, 18 + oy); d.print("Sin sensor");
      d.setTextSize(1);
      d.setCursor((128 - 14 * 6) / 2 + ox, 44 + oy); d.print("de temperatura");
    }
  }
  if (!pag2) { d.fillCircle(60, 60, 1, C_W); d.drawCircle(68, 60, 1, C_W); }   // indicador de pantalla
  else { d.drawCircle(60, 60, 1, C_W); d.fillCircle(68, 60, 1, C_W); }
  d.display();
}
void vidaDespertar() {
  if (energia < 80) { humor -= 0.3f; if (energia < 60) diario("te despertaron antes de tiempo"); }
  else humor += 0.2f;
  if (humor > 1.0f) humor = 1.0f;
  if (humor < -1.0f) humor = -1.0f;
  suenoFin = 0;
  static const byte A[4] = { 5, 9, 10, 7 };
  static const unsigned int T[4] = { 2200, 1600, 1700, 700 };
  secIniciar(A, T, 4);
  secProx = millis() + 1500UL;                         // espera a que pase la sorpresa
}
// ---- se llama cada vez que alguien la toca o interactua (interaccion()) ----
void vidaRegistrar() {
  unsigned long now = millis();
  if (now - secT0 > 800UL) secN = 0;                   // si la tocan, se corta la rutina
  vidaToque = true;
  if (!horaOk || dormida) return;
  if (histT != 0 && now - histT < 600000UL) return;    // una marca cada 10 min como maximo
  histT = now;
  int h = horaActual();
  if (h < 0) return;
  if (histHora[h] < 60) histHora[h]++;
  else for (int i = 0; i < 24; i++) if (i != h && histHora[i] > 0) histHora[i]--;
}
// ---- cada segundo (desde actualizarStats) ----
void vidaStats() {
  humor += (float)random(-100, 101) / 100.0f * 0.007f;   // paseo aleatorio...
  humor *= 0.99996f;                                     // ...que vuelve al centro en unas 7 horas
  if (humor > 1.0f) humor = 1.0f;
  if (humor < -1.0f) humor = -1.0f;
  if (!dormida) {
    animo = c100(animo + humor * 0.025f);
    if (humor < -0.4f) enojo = c100(enojo - humor * 0.03f * mEnojo);
  }
  if (habit > 0) { habit -= 0.03f; if (habit < 0) habit = 0; }
  int est = humorEst;
  if (humor > 0.5f) est = 1; else if (humor < -0.5f) est = -1; else if (fabsf(humor) < 0.25f) est = 0;
  if (est != humorEst) {
    humorEst = est;
    if (est != 0 && (humorAvisoT == 0 || millis() - humorAvisoT > 10800000UL)) { humorAviso = (signed char)est; humorAvisoT = millis(); }
  }
}
// ---- cerebro IA en otra tarea (core 0): los ojos siguen vivos mientras "piensa" ----
void cerTarea(void *p) {
  cerTaskH = xTaskGetCurrentTaskHandle();
  bool ok = false;
  String r = iaPreguntar(cerQ, ok);
  cerRes = r;
  cerOk = ok;
  cerTaskH = NULL;
  cerListo = true;
  vTaskDelete(NULL);
}
void cerLanzar(const String &q) {
  if (cerOcupado) return;
  cerQ = q; cerRes = ""; cerOk = false; cerListo = false;
  cerOcupado = true;
  cerIni = millis();
  if (xTaskCreatePinnedToCore(cerTarea, "cerebro", 12288, NULL, 1, NULL, 0) != pdPASS) {
    cerOcupado = false;
    if (cerFallos < 9) cerFallos++;
  }
}
// ---- juega sola cuando esta muy aburrida ----
#define SOLA_ABURRIDA 55          // juega si atencion o animo bajan de este numero
#define SOLA_OCIO 180000UL        // ...y hace 3 minutos que nadie la toca
#define SOLA_PAUSA 480000UL       // como mucho una vez cada 8 minutos
unsigned long solaProx = 0;
void caraChica(int x, int y, int mx, int my) {   // dos ojitos que miran hacia (mx, my)
  d.fillRoundRect(x - 13, y - 6, 12, 12, 3, C_W);
  d.fillRoundRect(x + 1, y - 6, 12, 12, 3, C_W);
  d.fillCircle(x - 7 + mx, y + my, 2, C_B);
  d.fillCircle(x + 7 + mx, y + my, 2, C_B);
}
void jugarSola() {
  static int ultimo = -1;
  int juego = (int)random(5);
  if (juego == ultimo) juego = (juego + 1) % 5;    // nunca el mismo dos veces seguidas
  ultimo = juego;
  int x = 20, y = 12, vx = 4, vy = 3;              // pelota
  int ox = 127;                                    // obstaculo
  int ex = random(15, 113), ey = 0, cx = 64;       // estrella y canasta
  int bx[4], by[4];                                // burbujas
  for (int i = 0; i < 4; i++) { bx[i] = random(10, 118); by[i] = random(64, 120); }
  unsigned long t0 = millis();
  while (millis() - t0 < 7000UL) {
    if (bA() || bB()) break;                       // si tocas un boton, deja de jugar
    d.clearDisplay();
    bool punto = false;
    if (juego == 0 || juego == 3) {                // pelota que rebota / ping-pong
      x += vx; y += vy;
      int borde = (juego == 3) ? 10 : 4;
      if (x <= borde || x >= 127 - borde) { vx = -vx; punto = true; }
      if (y <= 4 || y >= 59) { vy = -vy; punto = true; }
      if (juego == 0) {
        int mx = (x - 64) / 10, my = (y - 32) / 8;
        d.fillRoundRect(26, 18, 30, 30, 8, C_W);
        d.fillRoundRect(72, 18, 30, 30, 8, C_W);
        d.fillCircle(41 + mx, 33 + my, 6, C_B);
        d.fillCircle(87 + mx, 33 + my, 6, C_B);
      } else {
        d.fillRect(2, y - 9, 3, 18, C_W);
        d.fillRect(123, y - 9, 3, 18, C_W);
        caraChica(64, 14, (x - 64) / 20, (y - 14) / 16);
      }
      d.fillCircle(x, y, 5, C_B);
      d.fillCircle(x, y, 4, C_W);
    } else if (juego == 1) {                       // salta obstaculos
      ox -= 4;
      if (ox < -8) { ox = 127; punto = true; }
      int dist = abs(ox - 28);
      int salto = (dist < 28) ? 26 - (dist * dist) / 31 : 0;
      d.drawLine(0, 58, 127, 58, C_W);
      d.fillRect(ox, 46, 7, 12, C_W);
      caraChica(28, 51 - salto, 2, 0);
    } else if (juego == 2) {                       // atrapa estrellas
      ey += 3;
      if (cx < ex - 3) cx += 4; else if (cx > ex + 3) cx -= 4;
      if (ey >= 46) { punto = true; ey = 0; ex = random(15, 113); }
      d.drawLine(ex - 4, ey, ex + 4, ey, C_W);
      d.drawLine(ex, ey - 4, ex, ey + 4, C_W);
      d.drawPixel(ex - 2, ey - 2, C_W); d.drawPixel(ex + 2, ey + 2, C_W);
      d.drawPixel(ex - 2, ey + 2, C_W); d.drawPixel(ex + 2, ey - 2, C_W);
      caraChica(cx, 55, 0, -2);
    } else {                                       // revienta burbujas
      for (int i = 0; i < 4; i++) {
        by[i] -= 2;
        if (by[i] < 16) { d.drawCircle(bx[i], by[i], 9, C_W); punto = true; bx[i] = random(10, 118); by[i] = random(64, 100); }
        else d.drawCircle(bx[i], by[i], 5, C_W);
      }
      caraChica(64, 9, 0, 2);
    }
    d.display();
    if (punto) tono(900, 25);
    delay(20);
  }
  animo = c100(animo + 20);
  atencion = c100(atencion + 30);
  energia = c100(energia - 3);
  decir("Que divertido!", 2500);
  anim(M_HAPPY, 2500);
}

// ---- el corazon de la "vida propia" ----
void vidaTick(unsigned long now, Mood m) {
  // alguien llego justo cuando lo esperaba
  if (vidaToque) {
    vidaToque = false;
    if (esperaVisita && !dormida) {
      esperaVisita = false;
      animo = c100(animo + 6); afecto += 0.5f; limAfe();
      spawnNota();
      decir(ELIGE(12, P_JUSTO), 3000);
      diario("llegaste a la hora de siempre");
    }
  }
  // dormida: a veces suena (burbuja con corazon, nota o estrella)
  if (dormida) {
    deseo = 0;
    if (suenoProx == 0) suenoProx = now + (unsigned long)random(20000, 50000);
    else if ((long)(now - suenoProx) >= 0) {
      suenoProx = now + (unsigned long)random(30000, 80000);
      suenoFin = now + 4500UL;
      suenoTipo = (byte)random(3);
      balbucear("mmm");
    }
    return;
  }
  suenoProx = 0;
  if (ofendida && !aun(now, ofendidaFin)) {
    ofendida = false;
    decir(ELIGE(13, P_PERDON), 3000);
    anim(M_HAPPY, 900);
  }
  if (humorAviso != 0 && m == M_NORMAL && (now - tInter) > 8000UL) {
    if (humorAviso > 0) { decir(ELIGE(14, P_PILAS), 3500); sndFeliz(); anim(M_HAPPY, 1200); }
    else { decir(ELIGE(15, P_GANAS), 3500); sndSueno(); anim(M_SLEEPY, 1500); }
    humorAviso = 0;
  }
  secTick(now, m);
  unsigned long ocio = now - tInter;
  int h = horaActual();
  // se va quedando dormida: bosteza y cabecea
  if (m == M_NORMAL && ocio > 15000UL && !secN && !deseo && listo(now, preProx)) {
    bool casi = energia < 30;
    if (!casi && horarioOn && h >= 0 && !esNoche()) {
      int falta = (dormirDesde * 60 - minDia() + 1440) % 1440;
      casi = falta <= 30;
    }
    if (casi) {
      preProx = now + (unsigned long)random(150000, 300000);
      static const byte A[3] = { 5, 8, 5 };
      static const unsigned int T[3] = { 2000, 2400, 2000 };
      secIniciar(A, T, 3);
    }
  }
  // aprendio a que hora suelen venir: se asoma y los espera
  if (h >= 0 && horaOk) {
    if (h != visHoraRef) { visHoraRef = h; visN = 0; esperaVisita = false; }
    byte mx = 0;
    for (int i = 0; i < 24; i++) if (histHora[i] > mx) mx = histHora[i];
    bool visita = mx >= V_HIST_MAX && histHora[h] >= V_HIST_MIN && histHora[h] * 2 >= mx;
    if (m == M_NORMAL && visita && ocio > V_VISITA_OCIO && visN < 3 && listo(now, visProx)) {
      visProx = now + (unsigned long)random(60000, 150000);
      visN++;
      esperaVisita = true;
      vMirar(0, -3, 2500);
      decir(visN == 1 ? "Ya es la hora..." : "Ya vienen?", 3500);
      anim(M_ATTENTION, 1500);
      sndEy();
    }
  }
  // muy aburrida: juega sola (no cuenta para tus metas ni logros)
  if ((m == M_NORMAL || m == M_ATTENTION) && !baile && ocio > SOLA_OCIO && listo(now, solaProx)
      && (atencion < SOLA_ABURRIDA || animo < SOLA_ABURRIDA) && energia > 25 && comida > 25 && !(silencioNoche && esNoche())) {
    solaProx = now + SOLA_PAUSA;
    if (deseo == 1) { deseo = 0; deseoProx = 0; }
    jugarSola();
    return;
  }
  // deseos propios
  static const char* D_MSG[3][2] = { { "Jugamos?", "Quiero jugar!" }, { "Mimitos?", "Quiero mimos" }, { "Hablame!", "Cantame algo!" } };
  static const char* D_REC[3] = { "Dale, jugamos?", "Un mimito...", "Decime algo..." };
  static const char* D_OK[3] = { "jugaron con vos como pediste", "te dieron mimos como pediste", "te hablaron como pediste" };
  static const char* D_NO[3] = { "te ignoraron cuando pediste jugar", "te ignoraron cuando pediste mimos", "no te hablaron cuando lo pediste" };
  if (deseo) {
    int dk = deseo - 1;
    bool cumplido;
    if (deseo == 1) cumplido = cnt[2] > deseoSnap;
    else if (deseo == 2) cumplido = cnt[1] > deseoSnap;
    else cumplido = aun(now, tEscucha) || baile;
    if (cumplido) {
      deseo = 0;
      deseoProx = now + (unsigned long)(random(V_DESEO_MIN, V_DESEO_MAX) * (1.0f - 0.3f * humor));
      animo = c100(animo + 12); atencion = c100(atencion + 8); enojo = c100(enojo - 4);
      afecto += 1.5f; limAfe();
      for (int i = 0; i < 3; i++) spawnNota();
      decir(ELIGE(16, P_GRACIAS), 3000);
      sndFeliz();
      anim(M_HAPPY, 2500);
      diario(D_OK[dk]);
    } else if ((long)(now - deseoLim) >= 0) {
      deseo = 0;
      deseoProx = now + (unsigned long)(random(V_DESEO_MIN, V_DESEO_MAX) * (1.0f - 0.3f * humor));
      animo = c100(animo - 8); enojo = c100(enojo + 8 * mEnojo);
      afecto -= 0.5f; limAfe();
      ofendida = true; ofendidaFin = now + V_OFENDIDA; ofSide = random(2) ? 1 : -1;
      decir(ELIGE(17, P_NICASO), 3500); cabezaNo();
      sndNo();
      anim(M_ANGRY, 1500);
      diario(D_NO[dk]);
    } else if (m == M_NORMAL && (long)(now - deseoRec) >= 0) {
      deseoRec = deseoLim;
      decir(D_REC[dk], 3000);
      anim(M_ATTENTION, 1500);
      vMirar(0, 0, 3000);
    }
  } else if (m == M_NORMAL && !baile && ocio > 30000UL && !ofendida) {
    if (deseoProx == 0) deseoProx = now + (unsigned long)(random(V_DESEO_MIN, V_DESEO_MAX) * (1.0f - 0.3f * humor));
    else if ((long)(now - deseoProx) >= 0) {
      int w1 = 2, w2 = 4, w3 = 3;          // w1 = jugar (pide jugar menos que otras cosas)
      if (tipo == T_MIMOSA) w2 += 3; else if (tipo == T_GRUNONA || tipo == T_DORMILONA) w1 -= 1;
      int r = random(w1 + w2 + w3);
      deseo = (byte)(r < w1 ? 1 : (r < w1 + w2 ? 2 : 3));
      deseoSnap = (deseo == 1) ? cnt[2] : cnt[1];
      deseoLim = now + V_DESEO_ESPERA;
      deseoRec = now + 120000UL;           // un solo recordatorio, a los 2 minutos
      decir(D_MSG[deseo - 1][random(2)], 3500);
      anim(M_ATTENTION, 1800);
      vMirar(0, 0, 4000);
    }
  }
}
// ---- alarma ----
String alTexto() {
  int mm = minDia();
  if (mm < 0) mm = alMin;
  int h = mm / 60, m = mm % 60;
  int h12 = (h % 12 == 0) ? 12 : h % 12;
  String t = "Hola";
  if (duenio[0]) { t += " "; t += duenio; }
  t += ". ";
  t += (h12 == 1) ? "Es la 1" : (String("Son las ") + String(h12));
  if (m == 0) t += " en punto"; else { t += " y "; t += String(m); }
  t += (h < 12) ? " de la manana." : (h < 19 ? " de la tarde." : " de la noche.");
  if (ambOk) {
    int g = (int)lroundf(ambT);
    t += " Hay ";
    if (g < 0) { t += "menos "; g = -g; }
    t += String(g);
    t += " grados.";
  }
  return t;
}
void alHablar() {
  if (!(gVoz && gKey[0] && enRed())) return;      // necesita la voz de Google
  tonoOff(); cSuena = false;                      // calla la melodia mientras habla
  String t = alTexto();
  iaTxt = t; iaPos = 0; penFin = 0;
  iaHablar(t);
  cNext = millis() + 500UL;                       // y retoma la melodia
}
void alarmaIniciar() {
  if (alSuena) return;
  if (relojModo) relojSalir();
  if (baile) terminarBaile();
  dormida = false;
  pantalla = P_OJOS; menuId = 0;
  tUso = millis(); alT0 = tUso;
  interaccion();
  alSelG = cancionSel; alMusG = musicaOn; alNocheG = silencioNoche; alVolG = volPct;
  cancionSel = (byte)(alMel + 1); cancionReset();
  musicaOn = true; silencioNoche = false;
  if (volPct < 50) volPct = 50;
  secN = 0; deseo = 0;
  alSuena = true; alIni = millis(); alDiTry = 0;
}
void alarmaParar(bool usuario) {
  tonoOff(); cSuena = false;
  cancionSel = alSelG; musicaOn = alMusG; silencioNoche = alNocheG; volPct = alVolG;
  alSuena = false;
  alUltMin = minDia();                            // no se repite dentro del mismo minuto
  if (usuario) { animo = c100(animo + 3); decir(ELIGE(18, P_BUENDIA), 2500); anim(M_HAPPY, 1500); }
}
void alarmaTick(unsigned long now) {
  if (alSuena) {
    cancionTick(now);
    if (tUso != alT0) { alarmaParar(true); return; }              // la tocaron: se apaga
    if (now - alIni > 90000UL) { alarmaParar(false); return; }    // a los 90 s se apaga sola
    if (alHabla && alDiTry < 3 && now - alIni >= 6000UL + (unsigned long)alDiTry * 30000UL) { alDiTry++; alHablar(); }
    return;
  }
  if (!alOn || !horaOk) return;
  int mm = minDia();
  if (mm == alUltMin) return;
  alUltMin = mm;
  if (mm != alMin) return;
  time_t t = time(nullptr);
  if (alDias != 0 && t > 1600000000L) {
    int wd = (int)((((long)t + (long)tzHoras * 3600L) / 86400L + 4) % 7);   // 0 = domingo
    bool finde = (wd == 0 || wd == 6);
    if (alDias == 1 && finde) return;
    if (alDias == 2 && !finde) return;
  }
  alarmaIniciar();
}
void dibujarAlarma(unsigned long now) {
  char b[28];
  int mm = minDia();
  d.clearDisplay();
  d.setTextColor(C_W);
  d.setTextSize(1);
  if ((now / 400UL) % 2) { d.setCursor((128 - 10 * 6) / 2, 0); d.print("* ALARMA *"); }
  d.setTextSize(3);
  if (mm >= 0) snprintf(b, sizeof(b), "%02d:%02d", mm / 60, mm % 60); else snprintf(b, sizeof(b), "--:--");
  d.setCursor((128 - 5 * 18) / 2, 12);
  d.print(b);
  d.setTextSize(1);
  if (ambOk) snprintf(b, sizeof(b), "%.1fC  Hum %d%%", ambT, ambH); else snprintf(b, sizeof(b), "Sin temperatura");
  d.setCursor((128 - (int)strlen(b) * 6) / 2, 44);
  d.print(b);
  d.setCursor((128 - 15 * 6) / 2, 56);
  d.print("Toca para parar");
  d.display();
}
// ---- memoria en flash ----
void vidaGuardar() {                 // se llama dentro de guardar(), con "pref" ya abierto
  pref.putInt("hum", (int)(humor * 100.0f));
  pref.putBytes("hst", histHora, 24);
  for (int i = 0; i < DIA_N; i++) {
    char k[5];
    snprintf(k, 5, "dg%d", i); pref.putString(k, diaTxt[i]);
    snprintf(k, 5, "dt%d", i); pref.putULong(k, diaT[i]);
  }
  pref.putInt("dgp", diaPos);
  pref.putInt("rlm", relojMin); pref.putInt("rla", relojAuto ? 1 : 0);
  pref.putInt("alo", alOn ? 1 : 0); pref.putInt("alm", alMin); pref.putInt("ald", alDias); pref.putInt("alc", alMel); pref.putInt("alh", alHabla ? 1 : 0);
}
void vidaCargar(bool creada) {
  memset(histHora, 0, sizeof(histHora));
  memset(diaTxt, 0, sizeof(diaTxt));
  memset(diaT, 0, sizeof(diaT));
  humor = 0; diaPos = 0;
  relojMin = 15; relojAuto = true; alOn = false; alMin = 420; alDias = 0; alMel = 0; alHabla = true;
  if (creada) return;
  pref.begin("mascota", true);
  humor = pref.getInt("hum", 0) / 100.0f;
  pref.getBytes("hst", histHora, 24);
  for (int i = 0; i < DIA_N; i++) {
    char k[5];
    snprintf(k, 5, "dg%d", i);
    String s = pref.getString(k, "");
    s.toCharArray(diaTxt[i], 40);
    snprintf(k, 5, "dt%d", i);
    diaT[i] = pref.getULong(k, 0);
  }
  diaPos = (byte)(pref.getInt("dgp", 0) % DIA_N);
  relojMin = (byte)ci(pref.getInt("rlm", 15), 1, 120); relojAuto = pref.getInt("rla", 1) == 1;
  alOn = pref.getInt("alo", 0) == 1; alMin = ci(pref.getInt("alm", 420), 0, 1439); alDias = (byte)ci(pref.getInt("ald", 0), 0, 2);
  alMel = (byte)ci(pref.getInt("alc", 0), 0, N_SONGS - 1); alHabla = pref.getInt("alh", 1) == 1;
  pref.end();
}

// ======================= MICROFONO: reacciones, juegos y voz =======================
bool botonSale() { return bA() || bB(); }
void micFin() {                      // despues de un juego o animacion: que no reaccione a lo que quedo
  vol = 0; env = 0; envL = 0; nAp = 0; esperaPico = false; enAp = false;
  micVaciar();
  tMute = millis() + 600;
  interaccion(); tUso = millis();
  resetBotones();
}
int escuchar(int ms) {               // volumen maximo durante ms milisegundos
  int mx = 0;
  unsigned long t0 = millis();
  while (millis() - t0 < (unsigned long)ms) {
    delay(20);
    int v = medirAmp() - ruidoBase;
    if (v > mx) mx = v;
  }
  return mx;
}
// graba a 8 kHz y 8 bits dentro de audBuf. Devuelve el volumen maximo
int grabar(int ms, const char* titulo) {
  tonoOff(); synStop();
  audLiberar();
  unsigned int cap = (unsigned int)ms * 8;
  audBuf = (uint8_t*)malloc(cap);
  audN = 0;
  if (!audBuf) { msg("Sin memoria", "proba de nuevo", 1000); return 0; }
  if (titulo) {
    d.clearDisplay(); d.setTextColor(C_W);
    textoCentro(titulo, 12, 1);
    d.fillCircle(46, 42, 9, C_W); d.fillCircle(82, 42, 9, C_W);
    d.display();
  }
  micVaciar();
  int mn = 32767, mx = -32768;
  unsigned long t0 = millis(), tLuz = 0;
  bool luzOn = false;
  while (audN < cap && millis() - t0 < (unsigned long)ms + 500UL) {
    if (!titulo && millis() - tLuz > 200) { tLuz = millis(); luzOn = !luzOn; luz(luzOn, 0, 0); }   // sin texto: titila la luz roja
    int n = micLeer();
    for (int i = 0; i + 1 < n && audN < cap; i += 2) {
      int v = (micMuestra(i) + micMuestra(i + 1)) / 2;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
      int c = v / 16;                              // la voz usa poco del rango: se amplifica
      if (c > 127) c = 127;
      if (c < -128) c = -128;
      audBuf[audN++] = (uint8_t)(128 + c);
    }
    delay(2);
  }
  if (!titulo) luz(0, 0, 0);
  return mx > mn ? mx - mn : 0;
}
// ---------- reacciones ----------
void ecoArdilla() {
  int pico = grabar(2500, "Decime algo...");
  if (pico > uVoz * 2) { msg("Eco!", "", 200); audReproducir(); }
  else msg("No escuche", "habla mas fuerte", 900);
  audLiberar();
  micFin();
}
void velitas() {                     // velitas que se apagan
  for (int f = 0; f < 45; f++) {
    d.clearDisplay();
    d.fillRoundRect(24, 8, 28, 10, 4, C_W);        // ojitos cerrados por el viento
    d.fillRoundRect(76, 8, 28, 10, 4, C_W);
    for (int i = 0; i < 3; i++) {
      int x = 34 + i * 30;
      d.fillRect(x - 3, 44, 6, 18, C_W);
      if (f < 12 + i * 10) d.fillTriangle(x - 3, 40, x + 3, 40, x + 8, 30 + (f % 3), C_W);
      else d.drawCircle(x + 6 + (f % 4), 34 - (f % 8), 2, C_W);
    }
    d.display();
    delay(60);
  }
  msg("Uff!", "Que viento!", 900);
  animo = c100(animo + 6); atencion = c100(atencion + 8);
  anim(M_HAPPY, 1500);
  micFin();
}
void silbido(bool agudo) {
  atencion = c100(atencion + 10);
  if (agudo) {
    if (dormida) despertar();
    decir("Aca estoy!", 2000);
    anim(M_SURPRISED, 1200);
    silbar();
  } else {
    enojo = c100(enojo - 20);
    decir("Que paz...", 2000);
    anim(M_HAPPY, 1500);
  }
  micFin();
}
// ---------- juegos con la voz ----------
void gritoRecord() {
  pref.begin("mascota", false);
  int rec = pref.getInt("grito", 0);
  pref.end();
  msg("Grito record", "a la cuenta de 3", 1000);
  msg("1  2  3", "", 700);
  d.clearDisplay(); textoCentro("GRITA!", 24, 2); d.display();
  micVaciar();
  int p = (int)(escuchar(2500) / 600);
  if (p > 100) p = 100;
  char b[24];
  snprintf(b, 24, "Record: %d", p > rec ? p : rec);
  char a[12];
  snprintf(a, 12, "%d", p);
  msg(a, b, 1800);
  if (p > rec) {
    pref.begin("mascota", false);
    pref.putInt("grito", p);
    pref.end();
    msg("Nuevo record!", "", 900);
  }
  puntosPor(p > 60 ? 2 : 1);
  micFin();
}
void juegoSilencio() {
  msg("Silencio...", "no hagas ruido", 1500);
  micVaciar(); delay(200);
  unsigned long t0 = millis();
  while (millis() - t0 < 30000UL && !botonSale()) {
    delay(30);
    if (medirAmp() - ruidoBase > uVoz * 3) break;
    d.clearDisplay(); d.setTextColor(C_W);
    textoCentro("Shhh...", 8, 2);
    char b[8]; snprintf(b, 8, "%d s", (int)((millis() - t0) / 1000));
    textoCentro(b, 36, 2);
    d.display();
  }
  int s = (int)((millis() - t0) / 1000);
  char b[24]; snprintf(b, 24, "Aguantaste %d s", s);
  msg(s >= 30 ? "Ganaste!" : "Te escuche!", b, 1800);
  puntosPor(s >= 30 ? 3 : (s >= 15 ? 2 : 1));
  micFin();
}
bool oirAplauso(unsigned long limite, unsigned long &cuando) {
  while (millis() < limite && !botonSale()) {
    delay(15);
    if (medirAmp() > uAp) { cuando = millis(); delay(180); micVaciar(); return true; }
  }
  return false;
}
void juegoCopiame() {
  msg("Copiame", "aplaudi como yo", 1500);
  int aciertos = 0;
  for (int r = 0; r < 3; r++) {
    int largo[3];
    for (int i = 0; i < 3; i++) largo[i] = random(2) ? 400 : 800;
    msg("Escucha", "", 500);
    for (int i = 0; i < 4; i++) {
      d.clearDisplay(); d.fillCircle(64, 32, 20, C_W); d.display();
      luz(0, 1, 0); tono(1200, 90); luz(0, 0, 0);
      d.clearDisplay(); d.display();
      if (i < 3) delay(largo[i] - 90);
    }
    delay(500);
    msg("Tu turno!", "4 aplausos", 100);
    micVaciar();
    unsigned long t[4];
    int n = 0;
    while (n < 4 && oirAplauso(millis() + 4000UL, t[n])) n++;
    bool bien = (n == 4);
    for (int i = 0; bien && i < 3; i++)
      if (abs((long)(t[i + 1] - t[i]) - largo[i]) > 220) bien = false;
    if (bien) { aciertos++; msg("Bien!", "", 700); }
    else msg("Casi!", "", 700);
    if (botonSale()) break;
  }
  puntosPor(aciertos);
  micFin();
}
void juegoVolar() {
  msg("Volar", "habla para subir", 1500);
  micVaciar();
  float y = 40;
  int ox = 127, hueco = 32, puntos = 0;
  while (!botonSale()) {
    delay(25);
    int v = medirAmp() - ruidoBase;
    y += (v > uVoz) ? -2.5f : 1.8f;
    if (y < 4) y = 4;
    if (y > 59) y = 59;
    ox -= 2;
    if (ox < -8) { ox = 127; hueco = random(18, 47); puntos++; }
    if (ox < 30 && ox + 8 > 18 && ((int)y - 4 < hueco - 15 || (int)y + 4 > hueco + 15)) break;
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    d.fillRect(ox, 0, 8, hueco - 15, C_W);
    d.fillRect(ox, hueco + 15, 8, 64 - hueco - 15, C_W);
    caraChica(24, (int)y, 2, 0);
    d.setCursor(112, 0); d.print(puntos);
    d.display();
  }
  char b[16]; snprintf(b, 16, "%d puntos", puntos);
  msg("Aterrizaje!", b, 1500);
  puntosPor(puntos >= 8 ? 3 : (puntos >= 4 ? 2 : 1));
  micFin();
}
void guardiana() {
  msg("Guardiana", "boton para salir", 1500);
  delay(1500);
  micVaciar();
  int avisos = 0;
  while (!botonSale()) {
    delay(40);
    bool ruido = medirAmp() - ruidoBase > uVoz * 4;
    d.clearDisplay(); d.setTextColor(C_W); d.setTextSize(1);
    caraChica(64, 24, (int)((millis() / 700) % 5) - 2, 0);
    char b[24]; snprintf(b, 24, "Cuidando - ruidos: %d", avisos);
    textoCentro(b, 52, 1);
    d.display();
    if (ruido) {
      avisos++;
      msg("ALERTA!", "Escuche algo", 100);
      for (int i = 0; i < 4; i++) { luz(1, 0, 0); tono(1800, 120); luz(0, 0, 0); delay(120); }
      delay(600);
      micVaciar();
    }
  }
  char b[24]; snprintf(b, 24, "%d ruidos", avisos);
  msg("Todo en orden", b, 1500);
  micFin();
}
void menuVoz() {
  static const char* OPC[7] = { "Eco ardilla", "Guardiana", "Grito record", "Silencio", "Copiame", "Volar", "Salir" };
  int s = 0;
  esperarSoltar();
  unsigned long t0 = millis();
  while (millis() - t0 < 12000UL) {
    d.clearDisplay(); d.setTextSize(1);
    for (int i = 0; i < 7; i++) {
      if (i == s) { d.fillRect(0, i * 9, 128, 9, C_W); d.setTextColor(C_B); }
      else d.setTextColor(C_W);
      d.setCursor(4, i * 9 + 1); d.print(OPC[i]);
    }
    d.setTextColor(C_W);
    d.display();
    if (bA()) { s = (s + 1) % 7; esperarSoltar(); t0 = millis(); }
    if (bB()) {
      esperarSoltar();
      if (s == 0) ecoArdilla();
      else if (s == 1) guardiana();
      else if (s == 2) gritoRecord();
      else if (s == 3) juegoSilencio();
      else if (s == 4) juegoCopiame();
      else if (s == 5) juegoVolar();
      break;
    }
    delay(20);
  }
  micFin();
}
// ---------- voz a texto (Groq Whisper) ----------
bool puedeOir() { return enRed() && qKey[0] && !cerOcupado; }
void poner32(uint8_t* p, uint32_t v) { p[0] = v; p[1] = v >> 8; p[2] = v >> 16; p[3] = v >> 24; }
bool aTexto(String &out) {
  uint8_t h[44] = { 'R','I','F','F', 0,0,0,0, 'W','A','V','E','f','m','t',' ', 16,0,0,0, 1,0, 1,0, 0,0,0,0, 0,0,0,0, 1,0, 8,0, 'd','a','t','a', 0,0,0,0 };
  poner32(h + 4, audN + 36); poner32(h + 24, 8000); poner32(h + 28, 8000); poner32(h + 40, audN);
  String ini = "--xMx\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\nwhisper-large-v3-turbo\r\n"
               "--xMx\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\nes\r\n"
               "--xMx\r\nContent-Disposition: form-data; name=\"response_format\"\r\n\r\ntext\r\n"
               "--xMx\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.wav\"\r\nContent-Type: audio/wav\r\n\r\n";
  String fin = "\r\n--xMx--\r\n";
  WiFiClientSecure cl;
  cl.setInsecure();
  if (!cl.connect("api.groq.com", 443)) return false;
  String rq = "POST /openai/v1/audio/transcriptions HTTP/1.0\r\nHost: api.groq.com\r\nAuthorization: Bearer ";
  rq += qKey;
  rq += "\r\nContent-Type: multipart/form-data; boundary=xMx\r\nContent-Length: ";
  rq += String((unsigned long)(ini.length() + 44 + audN + fin.length()));
  rq += "\r\nConnection: close\r\n\r\n";
  rq += ini;
  cl.write((const uint8_t*)rq.c_str(), rq.length());
  cl.write(h, 44);
  for (unsigned int i = 0; i < audN; i += 1024) {
    unsigned int n = audN - i < 1024 ? audN - i : 1024;
    if (cl.write(audBuf + i, n) == 0) break;
  }
  cl.write((const uint8_t*)fin.c_str(), fin.length());
  String r = "";
  unsigned long t1 = millis();
  while ((cl.connected() || cl.available()) && millis() - t1 < 15000UL && r.length() < 2000) {
    while (cl.available() && r.length() < 2000) r += (char)cl.read();
    delay(5);
  }
  cl.stop();
  int c = r.indexOf("\r\n\r\n");
  if (!r.startsWith("HTTP/") || r.substring(9, 12).toInt() != 200 || c < 0) return false;
  out = r.substring(c + 4);
  out.trim();
  return out.length() > 0;
}
void responder(const String &t) {
  iaTxt = t; iaPos = 0; penFin = 0;
  if (gVoz && gKey[0]) iaHablar(t);
}
void ordenVoz(String dicho) {
  static String antesDije = "";
  String q = iaAscii(dicho);
  q.toLowerCase();
  q.replace(".", ""); q.replace(",", ""); q.replace("!", "");
  q.trim();
  String p = " " + q + " ";
  interaccion(); tUso = millis();
  if (p.indexOf("ahora no") >= 0 || p.indexOf("no quiero jugar") >= 0 || p.indexOf("juga sol") >= 0 || p.indexOf(" despues ") >= 0) {
    if (deseo) { deseo = 0; deseoProx = 0; }
    msg("Bueno...", "juego sola", 900);
    jugarSola();
    return;
  }
  if (p.indexOf(" come ") >= 0 || p.indexOf(" comer ") >= 0 || p.indexOf(" comete ") >= 0) {
    int c = 1;
    if (p.indexOf("fruta") >= 0 || p.indexOf("manzana") >= 0 || p.indexOf("banana") >= 0) c = 0;
    else if (p.indexOf("helado") >= 0) c = 2;
    else if (p.indexOf("sopa") >= 0) c = 3;
    else if (p.indexOf("picante") >= 0) c = 4;
    comer(c);
    return;
  }
  if (p.indexOf(" juguemos ") >= 0 || p.indexOf(" jugamos ") >= 0 || p.indexOf(" dale ") >= 0) { menuVoz(); return; }
  String r = "";
  if (ordenIA(q, r)) { responder(r); atenderPedido(); return; }
  String consulta = "";
  if (antesDije.length()) consulta += "Antes dijiste: " + antesDije + " Ahora te dicen: ";
  consulta += dicho;
  if (p.indexOf("cuento") >= 0) consulta += " (contalo en 4 oraciones cortas)";
  bool ok = false;
  r = iaPreguntar(consulta, ok);
  if (ok) antesDije = r.substring(0, 160);
  responder(r);
}
void oirOrden(bool silencio) {
  int pico = grabar(3500, silencio ? NULL : "Te escucho...");
  if (pico < uVoz * 2) { audLiberar(); micFin(); return; }
  if (!silencio) msg("Pensando...", "", 100);
  String t;
  bool ok = aTexto(t);
  audLiberar();
  micFin();
  if (ok) ordenVoz(t);
  else if (!silencio) decir("No te entendi", 2000);
}
void teclaVoz() {                     // A mantenido: hablarle; si no decis nada, abre los juegos de voz
  if (dormida) { menuVoz(); return; }
  if (!puedeOir()) { menuVoz(); return; }
  int pico = grabar(3500, "Hablame (o callate)");
  if (pico < uVoz * 2) { audLiberar(); menuVoz(); return; }
  msg("Pensando...", "", 100);
  String t;
  bool ok = aTexto(t);
  audLiberar();
  micFin();
  if (ok) ordenVoz(t);
  else decir("No te entendi", 2000);
}
// ---------- cada vuelta: soplidos, silbidos, arrullo y respuestas habladas ----------
// ---------- escucha su nombre (manos libres) ----------
#define MANOS_LIBRES 1                 // 1 = responde cuando dice su nombre | 0 = solo con el boton A
#define NOMBRE_DEFECTO "tadi"          // si no le pusiste nombre en la pagina web, se llama asi
#define NOM_ESPERA_MS 12000UL          // minimo entre intentos (cuida el limite gratis de Groq)
#define NOM_MAX_HORA 120               // maximo de intentos por hora
unsigned long tNomOido = 0, tNomHora = 0;
int nNomHora = 0;
// limpia lo que devolvio Whisper: minusculas, sin tildes ni signos
String limpiarDicho(const String &t) {
  String q = iaAscii(t);
  q.toLowerCase();
  const char* sg = ".,!?;:\"";
  for (int i = 0; sg[i]; i++) { char a[2] = { sg[i], 0 }; q.replace(a, ""); }
  q.trim();
  return q;
}
// busca el nombre (o formas parecidas que Whisper suele escribir) y lo saca de la frase
bool quitarNombre(String &q) {
  String n = nombre[0] ? String(nombre) : String(NOMBRE_DEFECTO);
  n = iaAscii(n); n.toLowerCase();
  String v[8]; int nv = 0;
  v[nv++] = n;
  if (n == "tadi") { v[nv++] = "tady"; v[nv++] = "tati"; v[nv++] = "taddy"; v[nv++] = "tadie"; v[nv++] = "tadii"; v[nv++] = "adi"; }
  String p = " " + q + " ";
  for (int i = 0; i < nv; i++) {
    String w = " " + v[i] + " ";
    if (p.indexOf(w) >= 0) {
      while (p.indexOf(w) >= 0) p.replace(w, " ");
      p.trim();
      q = p;
      return true;
    }
  }
  return false;
}
void escuchaNombre(unsigned long now) {
#if MANOS_LIBRES
  if (dormida || baile || relojModo) return;
  if (tVoz == 0 || now - tVoz < 200) return;        // hay voz sostenida
  if (!listo(now, tNomOido) || !puedeOir()) return;
  if (now - tNomHora > 3600000UL) { tNomHora = now; nNomHora = 0; }
  if (nNomHora >= NOM_MAX_HORA) return;
  nNomHora++;
  tNomOido = now + NOM_ESPERA_MS;
  int pico = grabar(3500, NULL);              // sin texto: solo titila la luz roja
  if (pico < uVoz * 2) { audLiberar(); micFin(); return; }
  String t;
  bool ok = aTexto(t);
  audLiberar();
  micFin();
  tNomOido = millis() + NOM_ESPERA_MS;
  if (!ok) return;
  String q = limpiarDicho(t);
  if (!quitarNombre(q)) return;                      // no dijo su nombre: lo ignora
  interaccion(); tUso = millis();
  if (q.length() < 2) { anim(M_ATTENTION, 1200); sndAtencion(); oirOrden(true); return; }   // solo su nombre: espera la orden
  ordenVoz(q);
#endif
}
void vozTick(unsigned long now, Mood m) {
  if (dormida && m != M_SLEEPING) return;
  // despues de pedir jugar o comer, se queda escuchando
  static byte deseoAnt = 0;
  static unsigned long tPideOido = 0, tHambreOido = 0;
  if (deseo == 1 && deseoAnt != 1) tPideOido = now + 4000UL;
  deseoAnt = deseo;
  if (!dormida && comida < 25 && listo(now, tHambreOido)) {
    tHambreOido = now + 180000UL;
    decir("Tengo hambre!", 2500);
    tPideOido = now + 3000UL;
  }
  if (tPideOido && (long)(now - tPideOido) >= 0) {
    tPideOido = 0;
    if (!dormida && !baile && puedeOir()) { oirOrden(false); return; }
  }
  escuchaNombre(now);
  static unsigned long visto = 0, tSopla = 0, tSilba = 0, tArrullo = 0;
  static int hzAnt = 0;
  if (micBloque == visto || antes(now, tMute) || baile || musica(now)) return;
  visto = micBloque;
  // soplido: muy fuerte y muy grave
  if (micPP > uVoz * 8 && micHz < 180) {
    if (tSopla == 0) tSopla = now;
    if (now - tSopla > 500 && !dormida) { tSopla = 0; velitas(); return; }
  } else tSopla = 0;
  // silbido: un tono agudo y parejo
  if (micPP > uVoz * 3 && micHz > 700 && micHz < 3800 && abs(micHz - hzAnt) < micHz / 8) {
    if (tSilba == 0) tSilba = now;
    if (now - tSilba > 400) { tSilba = 0; silbido(micHz > 1600); return; }
  } else tSilba = 0;
  hzAnt = micHz;
  // arrullo: voz suave cuando tiene sueno
  if (!dormida && energia < 35 && antes(now, tEscucha)) {
    if (tArrullo == 0) tArrullo = now;
    if (now - tArrullo > 3000) { tArrullo = 0; decir("Ahhh... mimir", 2500); dormir(); micFin(); }
  } else tArrullo = 0;
}

RTC_NOINIT_ATTR uint32_t micMarca;   // queda guardada aunque la placa se reinicie sola
void paso(const char* t) {           // muestra por donde va el arranque
  msg("Iniciando", t, 400);
}
void setup() {
  pinMode(BTN_A, INPUT_PULLUP);
  pinMode(BTN_B, INPUT_PULLUP);
  pinMode(PIN_TILT, INPUT_PULLUP);
  pinMode(LED_R, OUTPUT); pinMode(LED_Y, OUTPUT); pinMode(LED_G, OUTPUT);
  servoInit();
  luz(0, 0, 0);
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(400000);
  if (!d.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    for (;;) { luz(1, 0, 0); delay(300); luz(0, 0, 0); delay(300); }
  }
  paso("pantalla OK");
  buzzInit();
  paso("sonido OK");
  randomSeed(micros() ^ esp_random());
  defaultFrases();
  bool nuevo = (digitalRead(BTN_A) == LOW);
  bool creada = cargar(nuevo);
  vidaCargar(creada);
  calcularMults();
  pref.begin("mascota", false);
  micNivel = pref.getInt("msn", 5);
  pref.end();
  aplicarSens();
  etapa = (edadMin < 1440UL) ? 0 : (edadMin < 4320UL ? 1 : 2);
  if (wifiSsid[0] && digitalRead(BTN_B) == HIGH) {
    if (wifiSiempre) conectarSiempre();
    else {
      msg("Buscando WiFi", "hora de casa", 200);
      bool okh = sincronizarHora();
      msg(okh ? "Hora lista" : "Sin WiFi", "", 700);
    }
  }
  // si el arranque anterior se colgo con el microfono, esta vez lo saltea
  bool fallo = (micMarca == 0xC0C0FFEE && esp_reset_reason() != ESP_RST_POWERON);
  if (!fallo) {
    micMarca = 0xC0C0FFEE;
    paso("microfono...");
    micIni();
    micOk = true;
    msg("Shhh...", "calibrando oido", 200);
    calibrarMic();
  } else msg("Fallo el mic", "sigo sin el", 3000);
  if (creada) msg("Personalidad", tipoNombre(), 1500);
  else msg(saludo[0] ? saludo : "Hola!", duenio[0] ? duenio : (nombre[0] ? nombre : tipoNombre()), 1000);
  sndFeliz();
  esperarSoltar();
  resetBotones();
  tStats = tGuardar = tMenu = tInter = tUso = millis();
  if (micOk) micMarca = 0;
}

void loop() {
  synServicio();
  botones();
  unsigned long now = millis();   // se lee DESPUES de los botones
  dhtTick(now);
  if (wifiOn) { web.handleClient(); atenderPedido(); wifiTick(now); }
  if (pantalla == P_OJOS) { recordatorios(now); alarmaTick(now); }
  if (now - tStats >= 1000) { tStats = now; actualizarStats(); }
  if (now - tGuardar >= 120000UL) { tGuardar = now; guardar(); }
  long lim = (pantalla == P_SONIDO) ? 60000L : 10000L;
  if (pantalla != P_OJOS && (long)(now - tMenu) > lim) { pantalla = P_OJOS; menuId = 0; }
  if (pantalla == P_OJOS || pantalla == P_SONIDO) leerSonido(now);
  if (pantalla == P_OJOS && !alSuena) procesarSonido(now);
  now = millis();
  Mood m = calcMood(now);
  if (relojAuto && !relojModo && !alSuena && pantalla == P_OJOS && !baile && (long)(now - tUso) > (long)RELOJ_ESPERA_MS && listo(now, relojProx)) {
    relojModo = true; relojT0 = tUso; relojIni = now;     // 15 min sin usarla: pasa a modo inactivo
    relojBrillo(true); luz(0, 0, 0); servoStop();
  } else if (relojModo && (pantalla != P_OJOS || tUso != relojT0)) relojSalir();
  if (!relojModo) semaforoEstado(m, now);
  if (!relojModo) servoTick(now, m);
  balbTick(now);
  if (pantalla == P_OJOS) irTick(now);
  if (pantalla == P_OJOS && alSuena) { inclinacion(now); tactilTick(now); dibujarAlarma(now); }
  else if (pantalla == P_OJOS && relojModo) { inclinacion(now); tactilTick(now); dibujarReloj(now); }
  else if (pantalla == P_OJOS) { sonidosPeriodicos(now, m); peculiaridad(now, m); guinosAzar(now, m); idleTick(now, m); vidaTick(now, m); horaTick(now); diaTick(now); inclinacion(now); tactilTick(now); vozTick(now, m); iaTick(now); ambienteTick(now, m); alertaTick(now); disciplinaTick(now, m); pensar(now, m); cerebroTick(now, m); dibujar(millis(), m); }
  else if (pantalla == P_MENU) dibujarMenu();
  else if (pantalla == P_ESTADO) dibujarEstado();
  else if (pantalla == P_CARACTER) dibujarCaracter();
  else if (pantalla == P_LOGROS) dibujarLogros();
  else if (pantalla == P_METAS) dibujarMetas();
  else if (pantalla == P_TAMA) dibujarTama();
  else dibujarSonido();
  for (int i = 0; i < 4; i++) {
    if (pantalla == P_OJOS || pantalla == P_SONIDO) leerSonido(millis());
    if (pantalla == P_OJOS && !alSuena) procesarSonido(millis());
    balbTick(millis());
    delay(2);
  }
}
