# Rutina Arnold — app + guardado en la nube (todo con Google Apps Script)

Con este método, Google Apps Script hace **dos cosas a la vez**: guarda tu progreso en una hoja de cálculo **y** sirve la app. Así tienes una sola URL `https://script.google.com/.../exec` que abres en el PC o en el iPhone (se puede añadir a la pantalla de inicio como si fuera una app). No necesitas ningún otro servicio.

## Abrir la app con un link de GitHub (recomendado)

La app también se publica sola en GitHub Pages cada vez que cambia `rutina_arnold.html` en la rama `mainbkb`. Así ya no hace falta pegar el HTML en Apps Script para cada cambio, ni sale el aviso de Google arriba de la app.

**Una sola vez:**
1. En GitHub, repo **GYM** → **Settings → Pages** → en **Source** elige **GitHub Actions**.
2. Pestaña **Actions** → **Publicar app** → **Run workflow**.
3. Cuando termine (1 minuto), la app queda en:

   `https://flaviofranchescotorresarce-source.github.io/GYM/`

4. En el iPhone: abre ese link en **Safari** → **Compartir** → **Añadir a pantalla de inicio**. Borra el ícono viejo (el de `script.google.com`) para no usar los dos.

**Tus datos no cambian de sitio:** siguen en la misma hoja de Google, a través de la misma URL `/exec`. Por eso la parte de Apps Script de abajo sigue siendo necesaria (es donde se guarda todo) y el Atajo del Apple Watch sigue igual. La primera vez que abras el link de GitHub tardará unos segundos en traer tus datos de la nube, porque ese dispositivo aún no los tiene guardados.

> El repo tiene que ser **público** para que GitHub Pages sea gratis. Todo lo que subas al repo (incluidas las copias de seguridad de `copias-de-seguridad/`) lo puede ver cualquiera.

Sigue estos pasos **una sola vez** para el guardado en la nube:

## 1. Crear la hoja de cálculo
1. Entra a [sheets.new](https://sheets.new) con tu cuenta de Google **personal** (Gmail). Una cuenta corporativa puede bloquear el paso 4.
2. Ponle un nombre, por ejemplo: `Rutina Arnold — datos`.

## 2. Pegar el código (archivo Code.gs)
1. En la hoja, ve a **Extensiones → Apps Script**.
2. En el archivo `Code.gs` (el que aparece por defecto), borra todo y pega el contenido completo de [google-apps-script.gs](google-apps-script.gs).
3. Guarda (Ctrl+S).

## 3. Pegar la app (archivo Index.html) — ESTE ES EL PASO NUEVO
1. En el editor de Apps Script, a la izquierda pulsa el **+** junto a "Archivos" → **HTML**.
2. Ponle exactamente el nombre `Index` (Apps Script le añade `.html` solo; debe quedar `Index.html`).
3. Borra el contenido de ejemplo y pega **todo** el contenido de `rutina_arnold.html`
   (ábrelo en el PC, selecciona todo con Ctrl+A, copia con Ctrl+C y pega aquí).
4. Guarda (Ctrl+S).

## 4. Publicar como aplicación web

### Si YA habías desplegado antes (tu caso) — actualiza, NO crees una nueva
Para que la URL `/exec` siga siendo la misma (la que ya está en el HTML), actualiza la implementación que ya tienes:
1. Arriba a la derecha: **Implementar → Administrar implementaciones**.
2. En tu implementación activa, pulsa el **lápiz** (editar).
3. En **Versión** elige **Nueva versión** y pulsa **Implementar**.
4. La URL `/exec` no cambia. **Esa URL ES tu app.**

### Si es la primera vez
1. **Implementar → Nueva implementación**.
2. En el engranaje ⚙️ elige tipo: **Aplicación web**.
3. Configura:
   - **Ejecutar como:** Yo (tu correo)
   - **Quién tiene acceso:** Cualquier usuario
4. Pulsa **Implementar** y autoriza los permisos (puede avisar que la app "no está verificada": pulsa *Configuración avanzada → Ir al proyecto*).
5. Copia la **URL de la aplicación web** (termina en `/exec`). **Esa URL ES tu app.**
6. Como esa URL es nueva, pégala también en el HTML: busca `const CLOUD_URL = '...'` y reemplázala; luego vuelve a pegar el HTML en `Index.html` y repite el paso 4 (nueva versión).

## 5. Usarla
- **En el PC:** abre esa URL `/exec` en el navegador. Deberías ver la app y abajo *"Sincronizado con la nube."*
- **En el iPhone:** abre esa misma URL en **Safari** → botón **Compartir** (cuadrito con flecha ↑) → **Añadir a pantalla de inicio**. Te queda un ícono que abre la app a pantalla completa.
- **En Android:** ábrela en Chrome → menú **⋮** → **Agregar a pantalla de inicio**.

Todos los dispositivos ven el mismo progreso porque todos usan la misma hoja de Google.

---

## Cuando cambies algo en la app (actualizar)
1. Actualiza el archivo `Index.html` en Apps Script (pega la versión nueva de `rutina_arnold.html`).
2. **Implementar → Administrar implementaciones → editar (lápiz) → Versión: Nueva versión → Implementar.**
   > Importante: usa **"editar la implementación existente"**, NO "Nueva implementación". Así la URL `/exec` sigue siendo la misma y no tienes que reconfigurar nada.

---

## IA del analizador de comida: conectar una sola vez

El analizador de la pestaña Nutrición (**Escribir**, **Mi dia**, **Foto** y **Codigo**) usa la IA gratuita de Google, Gemini. Hace falta una clave tuya, y **se pega una sola vez**: queda guardada en tu Apps Script y sirve para el iPhone, el PC y cualquier dispositivo nuevo. Si iOS borra los datos de la app, tampoco hay que volver a ponerla.

### 1. Prepara tu nube (una sola vez)
1. Abre tu hoja → **Extensiones → Apps Script** → archivo `Code.gs`: borra todo, pega el contenido de [google-apps-script.gs](google-apps-script.gs) y guarda (Ctrl+S).
2. Arriba, en la lista de funciones, elige **`autorizarIA`** y pulsa **Ejecutar**.
3. Google pide un permiso nuevo, "conectarse a un servicio externo" (es hablar con la IA): **Revisar permisos** → tu cuenta → *Configuración avanzada → Ir al proyecto* → **marca todas las casillas** → **Continuar**. Abajo debe salir *"Permiso correcto"*.
4. **Implementar → Administrar implementaciones → lápiz → Versión: Nueva versión → Implementar**. La URL `/exec` no cambia.

> ¿No quieres tocar Apps Script ahora? El analizador funciona igual, pero la clave se queda solo en el dispositivo donde la pegues. El día que actualices `Code.gs`, la app la sube sola a tu nube.

### 2. Conecta la clave (una sola vez, en cualquier dispositivo)
1. En la app: **Nutrición → Agregar otra comida → Conectar**.
2. Entra a [aistudio.google.com/apikey](https://aistudio.google.com/apikey) con tu cuenta de Google → **Create API key**. Es gratis y no pide tarjeta.
3. Cópiala con su botón de copiar, pégala en la app y pulsa **Conectar**. Las claves nuevas empiezan por `AQ.`; las antiguas, por `AIza`, y también valen.

Si la acabas de crear, Google tarda hasta un minuto en activarla: la app espera y sigue probando sola. Cuando ponga *"IA conectada en todos tus dispositivos"*, ya está. Para cambiarla o quitarla, pulsa **Cambiar** ahí mismo.

### Si algo no funciona
Ningún error borra la clave. La app solo pide otra cuando Google rechaza la que hay.

| La app dice | Qué hacer |
|---|---|
| *Tu nube usa un Code.gs antiguo* | Haz el paso 1 de arriba. |
| *A tu nube le falta un permiso* | Ejecuta `autorizarIA` (paso 1, puntos 2 y 3) y publica una versión nueva. |
| *Se acabó el cupo gratis* | Cada modelo de Google tiene su cupo diario y la app pasa sola al siguiente; este aviso sale cuando se agotan todos. Se renuevan de madrugada. |
| *Google rechazó la clave guardada* | La borraste o caducó: crea otra y pégala. |
| *Tu nube ya hizo 150 consultas hoy* | Es el tope de `IA_MAX_DIA` en `Code.gs`. Está porque el token es público: así nadie puede gastarte el cupo sin límite. |

Las estimaciones son aproximadas: revisa los gramos antes de agregar, porque al cambiarlos se recalculan las calorías y los macros. En el plan gratis, Google puede usar lo que envías (textos y fotos) para mejorar sus productos: haz la foto solo a la comida.

## Conectar el Apple Watch (datos de Salud)

Una página web **no puede** leer la app Salud: Apple no lo permite. El puente es un **Atajo** del iPhone que lee los datos y los manda a tu misma URL `/exec`. Es gratis y, una vez montado, funciona solo.

> ### ¿Ya lo tienes montado y llegan 1-5 kcal, o nada?
> Estas instrucciones decían *Limit: 1*. Con el límite puesto llega **la última muestra** (un minuto de actividad), no el total del día. Abre tu Atajo y, en cada **Find Health Samples** de *Active Calories* y de *Step Count*, déjalo así:
>
> | Ajuste | Valor |
> |---|---|
> | Start Date | **is today** |
> | Group By | **Day** |
> | Fill Missing | **apagado** |
> | Limit | **apagado** |
>
> Haz el paso 1, ejecuta el Atajo con ▶ y debe responder `Guardado: Energia activa 512 kcal.` Si dice otra cosa, ese mismo mensaje explica qué tocar. Después cambia la automatización como dice el paso 5: a una hora fija falla cada vez que el iPhone está bloqueado.

### 1. Actualiza tu nube (una sola vez)
Abre tu hoja → **Extensiones → Apps Script** → `Code.gs`: borra todo, pega [google-apps-script.gs](google-apps-script.gs) y guarda. Luego **Implementar → Administrar implementaciones → lápiz → Versión: Nueva versión → Implementar**. La URL `/exec` no cambia.

> **Ábrelo desde la hoja.** Un proyecto creado desde script.google.com no está unido a ella y falla. Si necesitas uno independiente, rellena `SHEET_ID` al inicio del código con el ID de tu hoja.

### 2. Compruébalo sin Atajos (30 segundos)
Abre esto en Safari, cambiando el principio por tu `/exec`:

```
TU_URL/exec?token=arnold-2026-fxt-7391&activas=500&prueba=1
```

Debe responder `PRUEBA, no se guarda. Valdria: Energia activa 500 kcal.` Con `prueba=1` no se guarda nada: repítelo cuanto quieras.

### 3. Crea el Atajo: tres acciones por dato
Los nombres van en **inglés**, como en un iPhone en inglés. Según la versión, *Active Calories* puede salir como *Active Energy*, y *Step Count* como *Steps*.

App **Shortcuts** → **+**, y ponle de nombre **Watch**. Empieza solo con la energía activa:

1. **Find Health Samples**
   - Type: **Active Calories**
   - Start Date: **is today**
   - Group By: **Day** ← Salud suma el día por ti
   - Fill Missing: **apagado** ← encendido añade ceros detrás del total
   - Limit: **apagado** ← encendido manda una sola muestra
2. **Get Details of Health Samples** → **Value**
3. **Get Contents of URL**, sin tocar *Method*. Escribe:

   ```
   TU_URL/exec?token=arnold-2026-fxt-7391&activas=
   ```

   y, justo después del `=`, inserta la variable **Value** del paso anterior.

**La primera vez ejecútalo a mano** con ▶ y acepta todos los permisos (**Always Allow** si te lo ofrece). Cuando corre solo no hay nadie para contestarlos y se corta sin avisar.

La respuesta empieza por `ok` y `mensaje`. El mensaje dice qué se guardó o qué falla.

### 4. Añade los demás datos
Debajo, repite **las mismas tres acciones** por cada dato, con su propia URL al final. Añádelos de uno en uno, en este orden, y prueba cada vez:

| | Dato | Type | Ajustes | Final de la URL |
|---|---|---|---|---|
| 1 | Energía activa | **Active Calories** | Start Date *is today* · Group By **Day** · Limit y Fill Missing apagados | `&activas=` |
| 2 | Pasos | **Step Count** | Igual que la energía | `&pasos=` |
| 3 | Pulso en reposo | **Resting Heart Rate** | Start Date *is today* · Sort by *Start Date*, *Latest First* · Limit **1** | `&fcReposo=` |
| 4 | Variabilidad | **Heart Rate Variability** | Igual que el pulso | `&vfc=` |
| 5 | Sueño | **Sleep** (antes *Sleep Analysis*) | Start Date *is in the last* **2 days** · Limit apagado | `&desde=`, `&hasta=` y `&fases=` (ver abajo) |
| 6 | Peso, solo si tu báscula lo manda a Salud | **Weight** | Igual que el pulso | `&peso=` |

> **Un envío por dato, y en ese orden.** Si un dato no tiene muestras de hoy, el Atajo **se detiene ahí** y no ejecuta el resto. Con un envío por dato, lo anterior ya llegó. Los que pueden faltar van al final.
>
> **Debe decir *Find All Health Samples*.** Si pone *Filter*, está buscando dentro del resultado anterior y no en Salud: toca esa variable y elige *All Health Samples*.

**El sueño va distinto.** Son muchos tramos (Core, Deep, REM, Awake) y la noche empieza el día anterior, así que se manda la hora de cada tramo y la nube hace la cuenta. Bastan dos acciones:

1. **Find Health Samples**: Type **Sleep**, Start Date **is in the last 2 days**, Limit apagado.
2. **Get Contents of URL**: escribe `TU_URL/exec?token=arnold-2026-fxt-7391&desde=` y completa así:
   - tras `&desde=`, la variable **Health Samples**. Tócala, elige **Start Date** y pon **Date Format** en **ISO 8601**.
   - escribe `&hasta=` y repite con **End Date**, también en **ISO 8601**.
   - escribe `&fases=` y repite con **Value**.

Si al tocar la variable no te deja elegir el dato, sácalo antes con **Get Details of Health Samples** (uno para cada dato, siempre con *Health Samples* de entrada).

Si iOS dice *"This action is trying to share N health items, which is not allowed"*: Ajustes → **Apps** → **Shortcuts** → **Advanced** → **Allow Sharing Large Amounts of Data**. Vale para todos tus Atajos, así que tenlo en cuenta si instalas alguno de otra persona.

*Opcional, pulso máximo del cardio:* **Heart Rate**, Start Date *is today*, Sort by **Value** con el mayor primero, Limit **1**, y `&fcCardioMax=`.

### 5. Automatízalo: al abrir una app, no a una hora fija
Con el iPhone bloqueado, Salud está cifrada y el Atajo no puede leer nada: si a esa hora lo está, ese día no llega nada. Al abrir una app está desbloqueado por fuerza:

- **iOS 26 o anterior:** Shortcuts → pestaña **Automation** → **+** → **App** → elige una que abras a diario (por ejemplo WhatsApp) → **Is Opened** → **Run Immediately** (y *Notify When Run* apagado, si aparece) → tu Atajo.
- **iOS 27:** ya no hay pestaña Automation. Está en Shortcuts → **Library** → **Automation** → **+**, o dentro del propio Atajo en **Edit → Automation**. Elige **App** → **Is Opened**, deja encendida la automatización y apagado **Confirm Before Run**.

Puede repetirse todo el día: cada envío pone al día los totales. Si tenías la automatización de las 22:00, bórrala.

### 6. Compruébalo en la app
Pestaña **Progreso** → tarjeta **Apple Watch · Salud**:

- **Traer datos ahora** (solo en el iPhone) ejecuta tu Atajo; al volver a la app busca lo que mandó. Si tu Atajo no se llama *Watch*, escribe ahí su nombre exacto.
- **Ver lo que mandó el Atajo** enseña los últimos envíos y qué hizo la nube con cada uno.
- Si algo falla, un aviso dice qué dato, por qué y qué tocar.

### Si algo no funciona

| La app dice | Qué hacer |
|---|---|
| *Es una muestra suelta, no el total del día* | En **Find Health Samples**: Start Date *is today*, Group By *Day*, y **Limit** y **Fill Missing** apagados. Si aun así llega una sola, quita Group By y pon **Calculate Statistics → Sum** en lugar de *Get Details*. |
| *Varias muestras pegadas*, o *no es creíble* | Lo mismo: falta Group By *Day* o está encendido Fill Missing. |
| *Llegó vacío* | En la URL, toca la variable del final y elige el **Value** de la acción de encima. Si ya lo es, en Ajustes → **Privacy & Security** → **Health** → **Shortcuts** permite leer ese dato. |
| *Un texto sin número* | Falta la acción **Get Details of Health Samples** → **Value** antes de la URL. |
| *No entiendo las horas* del sueño | En la URL, toca *Start Date* y *End Date* y pon **Date Format** en **ISO 8601** (paso 4). |
| *Salen 15 h* de sueño, o *un tramo suelto* | Manda el sueño como en el paso 4, con `&desde=`, `&hasta=` y `&fases=`. |
| *No llega nada desde el …* | La automatización no corre. Haz el paso 5 y, mientras, usa **Traer datos ahora**. |
| *Tu nube usa un Code.gs antiguo* | Haz el paso 1. |

Si la energía o los pasos salen bastante más altos que en la app Salud, se están sumando el iPhone y el reloj: en **Find Health Samples** añade el filtro **Source** → tu Apple Watch.

Lo que no es creíble no se guarda ni pisa lo que ya había. El número vale con punto, coma o unidades (`412.38`, `412,38`, `512 kcal`), y el sueño también como duración (`&sueno=7:10:00`).

### Qué hace la app con esto
- **Energía activa** → muestra tu gasto real del día (basal 1491 + activas) y el déficit verdadero. **La meta sigue fija en 1500 kcal**: el Watch sobreestima el gasto y "comerse" las calorías del ejercicio es la forma clásica de estancar un déficit.
- **Peso** → entra solo al registro y a la gráfica, sin teclearlo. Nunca pisa un peso que hayas escrito tú a mano ese día.
- **Sueño** → lo compara con las 7 h que indicó la nutricionista.
- **Pulso en reposo + variabilidad** → el panel de recuperación deja de contar días y te dice cómo viene tu cuerpo hoy comparado con **tu propia media** de 14 días.
- **Pulso del cardio** → indica si tus picos de HIIT llegan a tu techo habitual (usa tu propio máximo, no fórmulas por edad).

## Notas
- ⚠️ **Para quien edite el HTML:** al servir la página, Apps Script recorta todo lo que sigue a `//` dentro del JavaScript, **incluso dentro de textos entre comillas**. Por eso todas las URLs del código van partidas como `'https:/'+'/dominio...'` (nunca `//` juntos dentro de una cadena). Si se rompe esta regla, la app desplegada muestra `SyntaxError: Invalid or unexpected token` aunque el archivo local funcione perfecto.
- El token `arnold-2026-fxt-7391` protege tus datos; está en el HTML (`CLOUD_TOKEN`) y en el script (`TOKEN`). Si cambias uno, cambia el otro.
- La `CLOUD_URL` dentro del HTML debe ser tu URL `/exec`. Ya está puesta; solo cámbiala si algún día creas una implementación nueva con otra URL.
- Tus datos quedan en la celda A1 de la pestaña `datos`; en B1 verás la fecha de la última sincronización.
- La URL `/exec` es pública (quien la tenga puede abrir la app). Como es larga y aleatoria, el riesgo es bajo — no la compartas. Si quieres, se le puede poner una contraseña sencilla.
