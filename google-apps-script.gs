// Backend + hosting de la Rutina Arnold para Google Apps Script.
// Este archivo va en "Code.gs" (el archivo de codigo que ya tienes).
// El HTML de la app va en un archivo aparte llamado "Index" (ver INSTRUCCIONES-NUBE.md).
//
//  - Abrir la URL /exec en el navegador           -> sirve la app (HTML)
//  - La app pide datos con  /exec?token=...        -> devuelve el progreso (JSON)
//  - La app manda POST con {token, app}            -> guarda el progreso
//  - La app manda POST con {token, iaClave}        -> guarda la clave de la IA (una sola vez)
//  - La app manda POST con {token, ia}             -> pregunta a la IA de Google por ti
// Todo el progreso vive en la celda A1 de la pestana "datos".
//
// DESPUES DE PEGAR ESTE ARCHIVO: elige arriba la funcion autorizarIA, pulsa Ejecutar y acepta el
// permiso. Luego publica una version nueva. Sin ese permiso todo funciona menos la IA.

const TOKEN = 'arnold-2026-fxt-7391'; // debe coincidir con CLOUD_TOKEN en el HTML (Index)

// Hoja donde vive todo. Al estar puesto el ID, este codigo funciona igual en un
// proyecto independiente que dentro de la propia hoja.
// (El ID es el trozo largo de la URL de la hoja, entre /d/ y /edit.)
const SHEET_ID = '1Wwp7DgPfLXnN0lFTKQguSXgPN8S7nHmHC-Pr-wYToME';

function getSheet_() {
  let ss = null;
  if (SHEET_ID) {
    ss = SpreadsheetApp.openById(SHEET_ID);
  } else {
    try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) {}
  }
  if (!ss) {
    throw new Error('No se encontro la hoja de calculo. Escribe el ID de tu hoja en SHEET_ID, o abre este proyecto desde la hoja (Extensiones -> Apps Script).');
  }
  let sh = ss.getSheetByName('datos');
  if (!sh) sh = ss.insertSheet('datos');
  return sh;
}

// Las ultimas peticiones del Atajo tal como llegaron y que se hizo con cada una (celda A5).
// La app las ensena en "Ver lo que mando el Atajo".
function registrarLog_(texto, resultado) {
  try {
    const sh = getSheet_();
    let log = [];
    try { const raw = sh.getRange(5, 1).getValue(); log = raw ? JSON.parse(raw) : []; } catch (err) {}
    log.push({ t: new Date().toISOString(), q: String(texto || '').slice(0, 400), r: String(resultado || '').slice(0, 400) });
    while (log.length > 40) { log.shift(); }
    sh.getRange(5, 1).setValue(JSON.stringify(log));
    sh.getRange(5, 2).setValue('Ultimas peticiones del Atajo (diagnostico)');
  } catch (err) {}
}
function leerLog_() {
  try {
    const raw = getSheet_().getRange(5, 1).getValue();
    return raw ? JSON.parse(raw) : [];
  } catch (err) { return []; }
}

/* ---------- IA de Google: analizador de comida ----------
   La clave se escribe UNA vez en la app y se queda aqui, en las propiedades del script: no esta
   en la hoja, ni en la copia de seguridad, ni en el HTML (que es publico). La app manda la
   pregunta, este codigo se la pasa a Google y devuelve la respuesta. La clave nunca vuelve a
   salir de aqui, y por eso sirve para todos tus dispositivos sin volver a pegarla. */
const IA_API = 'https://generativelanguage.googleapis.com/v1beta/';
const IA_MAX_DIA = 150;   // el TOKEN se puede leer en el HTML: este tope evita que un extrano gaste tu cupo

// Ejecutala UNA vez desde el editor (boton Ejecutar) al pegar este archivo. Google pide permiso
// para "conectarse a un servicio externo", que es justo hablar con la IA.
function autorizarIA() {
  const r = UrlFetchApp.fetch(IA_API + 'models', { muteHttpExceptions: true });
  Logger.log('Permiso correcto: Google respondio (' + r.getResponseCode() + '). Clave de la IA: '
    + (claveIA_() ? 'guardada.' : 'todavia no, conectala desde la app.') + ' Ahora publica una version nueva.');
}

function claveIA_() {
  try { return PropertiesService.getScriptProperties().getProperty('GEMINI_KEY') || ''; } catch (err) { return ''; }
}

// Devuelve siempre { estado, cuerpo }: el codigo HTTP de Google y su respuesta tal cual.
// estado 0 = no se llego a hablar con Google, y motivo dice por que.
function llamarIA_(clave, ruta, cuerpo) {
  const op = { method: cuerpo ? 'post' : 'get', headers: { 'x-goog-api-key': clave }, muteHttpExceptions: true };
  if (cuerpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(cuerpo); }
  try {
    const r = UrlFetchApp.fetch(IA_API + ruta + (cuerpo ? '' : '?pageSize=200'), op);
    let datos = null;
    try { datos = JSON.parse(r.getContentText()); } catch (err) {}
    return { estado: r.getResponseCode(), cuerpo: datos };
  } catch (err) {
    const msg = String((err && err.message) || err);
    return { estado: 0, motivo: /external_request/.test(msg) ? 'permiso' : 'red' };
  }
}

// Guarda la clave salvo que Google diga que no vale: una mal copiada nunca pisa a una que funciona.
// Si Google esta saturado, o se confunde con la ubicacion de este servidor, la guarda igual: la app
// ya la probo antes de mandarla. Con la clave vacia, la quita.
function guardarClaveIA_(valor) {
  const props = PropertiesService.getScriptProperties();
  const clave = String(valor || '').trim();
  if (!clave) { props.deleteProperty('GEMINI_KEY'); return { ok: true, ia: false }; }
  const r = llamarIA_(clave, 'models');
  const mala = [400, 401, 403].indexOf(r.estado) !== -1 && !/location is not supported/i.test(JSON.stringify(r.cuerpo));
  if (!r.estado || mala) return { ok: false, ia: !!claveIA_(), estado: r.estado, motivo: r.motivo, cuerpo: r.cuerpo };
  props.setProperty('GEMINI_KEY', clave);
  return { ok: true, ia: true };
}

// Suma una consulta a las de hoy. Devuelve '' si puede seguir, o el motivo si no. Lleva candado
// porque varias peticiones a la vez leerian el mismo numero y pasarian todas el tope. Se suelta
// antes de hablar con Google, que puede tardar, para no frenar el guardado de tu progreso.
function contarIA_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'nube';
  try {
    const props = PropertiesService.getScriptProperties();
    const hoy = hoyISO_();
    const uso = String(props.getProperty('IA_USO') || '').split(' ');
    const van = uso[0] === hoy ? Number(uso[1]) || 0 : 0;
    if (van >= IA_MAX_DIA) return 'tope';
    props.setProperty('IA_USO', hoy + ' ' + (van + 1));
    return '';
  } catch (err) {
    return 'nube';
  } finally {
    lock.releaseLock();
  }
}

function preguntarIA_(p) {
  const clave = claveIA_();
  if (!clave) return { estado: 0, motivo: 'sin-clave' };
  const ruta = String(p.ruta || '');
  if (!/^models(\/[\w.\-]+:generateContent)?$/.test(ruta)) return { estado: 0, motivo: 'ruta' };
  const freno = contarIA_();
  return freno ? { estado: 0, motivo: freno } : llamarIA_(clave, ruta, p.cuerpo);
}

// GET: con token -> datos (JSON). Sin token -> sirve la app (HTML).
function doGet(e) {
  if (e && e.parameter && e.parameter.token) {
    if (e.parameter.token !== TOKEN) return json_({ error: 'token invalido' });
    // Consultar el diagnostico: /exec?token=...&verlog=1
    if (e.parameter.verlog) return json_({ log: leerLog_() });
    // Ver las copias automaticas: /exec?token=...&vercopias=1
    if (e.parameter.vercopias) {
      const copias = leerCopias_().map(function (c, i) {
        let resumen = '';
        try {
          const a = JSON.parse(c.d);
          const cargas = Object.keys(a.training.days || {}).reduce(function (n, k) {
            const w = a.training.days[k].weights || {};
            return n + Object.keys(w).filter(function (x) { return w[x]; }).length;
          }, 0);
          resumen = 'v' + a.version + ' | ' + cargas + ' pesos de carga | '
                  + (a.nutrition.history || []).length + ' dias de comidas | '
                  + Object.keys(a.prs || {}).length + ' PRs | '
                  + ((a.body || {}).log || []).length + ' pesos corporales';
        } catch (err) { resumen = '(ilegible)'; }
        return { copia: i, fecha: c.t, resumen: resumen };
      });
      return json_({ copias: copias, comoRestaurar: 'anade &restaurarcopia=N con el numero de copia' });
    }
    // Volver a una copia: /exec?token=...&restaurarcopia=N
    if (e.parameter.restaurarcopia !== undefined) {
      const copias = leerCopias_();
      const i = parseInt(e.parameter.restaurarcopia, 10);
      if (isNaN(i) || i < 0 || i >= copias.length) {
        return json_({ ok: false, error: 'No existe esa copia. Hay ' + copias.length + '. Usa &vercopias=1 para verlas.' });
      }
      const sh2 = getSheet_();
      guardarVersionAnterior_(sh2);         // por si te arrepientes de restaurar
      sh2.getRange(1, 1).setValue(copias[i].d);
      sh2.getRange(1, 2).setValue('Restaurado de la copia del ' + copias[i].t);
      return json_({ ok: true, restaurado: copias[i].t,
                     aviso: 'Cierra y abre la app en tus dispositivos para que se recargue.' });
    }
    // Vaciar los datos de salud (celda A3): /exec?token=...&limpiarsalud=1
    // Util para borrar pruebas. El Atajo la repuebla en su siguiente ejecucion.
    if (e.parameter.limpiarsalud) {
      const shl = getSheet_();
      shl.getRange(3, 1).setValue('');
      shl.getRange(3, 2).setValue('Datos de salud vaciados: ' + new Date().toLocaleString());
      return json_({ ok: true, mensaje: 'Datos de salud borrados.' });
    }
    // Lo que manda el Atajo: /exec?token=...&activas=512. Con &prueba=1 se revisa sin guardarlo.
    if (pideSalud_(e.parameter)) {
      try { return json_(recibirSalud_(e.parameter)); }
      catch (err) { return json_({ ok: false, mensaje: 'La nube fallo (' + err.message + '). Vuelve a ejecutar el Atajo.' }); }
    }
    // La app solo manda el token: si viene algo mas, es el Atajo con un nombre mal escrito
    const otros = Object.keys(e.parameter).filter(function (k) { return k !== 'token'; });
    if (otros.length) {
      const aviso = 'No reconozco ' + corto_(otros.join(', '), 60) + '. Los datos se llaman: ' + Object.keys(SALUD).join(', ') + '.';
      registrarLog_(otros.map(function (k) { return k + '=' + corto_(e.parameter[k], 120); }).join('&'), aviso);
      return json_({ ok: false, mensaje: aviso });
    }
    const sh = getSheet_();
    let app = null, salud = null;
    try { const raw = sh.getRange(1, 1).getValue(); app = raw ? JSON.parse(raw) : null; } catch (err) {}
    try { const raw3 = sh.getRange(3, 1).getValue(); salud = raw3 ? JSON.parse(raw3) : null; } catch (err) {}
    // ia: si ya hay clave guardada (true/false), nunca la clave. watch: que paso con lo ultimo de cada dato
    let p = {};
    try { p = PropertiesService.getScriptProperties().getProperties(); } catch (err) {}
    return json_({ app: app, salud: salud, ia: !!p.GEMINI_KEY, watch: leerJSON_(p.WATCH) || {}, zona: p.ZONA || Session.getScriptTimeZone() });
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Rutina Arnold X')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// POST: la app manda {token, app} con el progreso.
// El Atajo del iPhone manda {token, salud:{...}} con los datos del Apple Watch.
// Cada cosa va a su celda: A1 el progreso, A3 la salud. Asi nunca se pisan.
function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'json invalido' }); }
  if (body.token !== TOKEN) return json_({ error: 'token invalido' });
  // La IA va antes de abrir la hoja: no la necesita, y asi contesta mas rapido
  if (body.iaClave !== undefined) return json_(guardarClaveIA_(body.iaClave));
  if (body.ia) return json_({ ia: preguntarIA_(body.ia) });
  if (body.zona && !body.app) { guardarZona_(body.zona); return json_({ ok: true }); }
  const sh = getSheet_();

  // Restaurar una copia de seguridad completa de los datos del Watch.
  if (body.saludCompleta && typeof body.saludCompleta === 'object') {
    sh.getRange(3, 1).setValue(JSON.stringify(body.saludCompleta));
    sh.getRange(3, 2).setValue('Restaurado desde copia: ' + new Date().toLocaleString());
    if (!body.app) return json_({ ok: true, dias: Object.keys(body.saludCompleta).length });
  }

  // El Atajo puede mandar {salud:{...}} o los campos sueltos junto al token:
  // ambas formas valen, para que armarlo en el iPhone sea lo mas simple posible.
  if (body.salud) {
    const r = recibirSalud_(body.salud);
    if (!body.app) return json_(r);
  } else if (!body.app && pideSalud_(body)) {
    return json_(recibirSalud_(body));
  }

  if (body.app) {
    guardarVersionAnterior_(sh);            // red de seguridad antes de sobrescribir
    sh.getRange(1, 1).setValue(JSON.stringify(body.app));
    sh.getRange(1, 2).setValue('Ultima sincronizacion: ' + new Date().toLocaleString());
  }
  return json_({ ok: true });
}

// Guarda en la celda A7 las ultimas versiones del progreso ANTES de pisarlas.
// Como mucho una copia cada 30 min, para no ralentizar cada pulsacion.
function guardarVersionAnterior_(sh) {
  try {
    const previo = sh.getRange(1, 1).getValue();
    if (!previo) return;
    let hist = [];
    try { const raw = sh.getRange(7, 1).getValue(); hist = raw ? JSON.parse(raw) : []; } catch (err) {}
    const ahora = Date.now();
    if (hist.length && (ahora - (hist[hist.length - 1].ms || 0)) < 1800000) return;
    hist.push({ ms: ahora, t: new Date().toLocaleString(), d: previo });
    while (hist.length > 6) { hist.shift(); }
    let txt = JSON.stringify(hist);
    while (txt.length > 45000 && hist.length > 1) { hist.shift(); txt = JSON.stringify(hist); }
    sh.getRange(7, 1).setValue(txt);
    sh.getRange(7, 2).setValue('Copias automaticas guardadas: ' + hist.length);
  } catch (err) {}
}

function leerCopias_() {
  try {
    const raw = getSheet_().getRange(7, 1).getValue();
    return raw ? JSON.parse(raw) : [];
  } catch (err) { return []; }
}

/* ---------- Datos del Apple Watch: los manda el Atajo del iPhone ----------
   El Atajo llama a /exec?token=...&activas=512 y aqui se revisa cada dato antes de guardarlo. Si algo
   no es creible no se guarda ni pisa lo bueno, y la respuesta dice que tocar en el Atajo. Esa misma
   explicacion sale en la app, en la tarjeta Apple Watch. */
const TOTAL_DIA = 'En Find Health Samples pon Start Date is today y Group By Day, y APAGA Limit y Fill Missing.';
const ULTIMA = 'En Find Health Samples pon Start Date is today, Sort by Start Date, Latest First y Limit 1.';
const MAXIMA = 'En Find Health Samples pon Start Date is today, Sort by Value, el mayor primero, y Limit 1.';
const NOCHE = 'Manda el sueno con &desde=, &hasta= y &fases=, como dicen las instrucciones.';

// min y max: lo creible. junta: que hacer si llegan varias lecturas. total: se acumula durante el dia.
// suelta: por debajo de esto no es el total de un dia, es una sola muestra.
const SALUD = {
  activas:       { nombre: 'Energia activa',  unidad: ' kcal', min: 0,  max: 4000,  junta: 'suma', total: true, suelta: 50, arreglo: TOTAL_DIA },
  pasos:         { nombre: 'Pasos',           unidad: '',      min: 0,  max: 50000, junta: 'suma', total: true, suelta: 300, entero: true, arreglo: TOTAL_DIA },
  ejercicioMin:  { nombre: 'Ejercicio',       unidad: ' min',  min: 0,  max: 1440,  junta: 'suma', total: true, arreglo: TOTAL_DIA },
  sueno:         { nombre: 'Sueno',           unidad: ' h',    min: 1,  max: 13,    arreglo: NOCHE },
  fcReposo:      { nombre: 'Pulso en reposo', unidad: ' ppm',  min: 25, max: 150,   junta: 'media', arreglo: ULTIMA },
  vfc:           { nombre: 'Variabilidad',    unidad: ' ms',   min: 1,  max: 500,   junta: 'media', arreglo: ULTIMA },
  fcCardioMax:   { nombre: 'Pulso maximo',    unidad: ' ppm',  min: 40, max: 230,   junta: 'max', arreglo: MAXIMA },
  fcCardioMedia: { nombre: 'Pulso medio',     unidad: ' ppm',  min: 40, max: 230,   junta: 'media', arreglo: TOTAL_DIA },
  peso:          { nombre: 'Peso',            unidad: ' kg',   min: 30, max: 250,   junta: 'ultimo', arreglo: ULTIMA }
};
const OTRO_NOMBRE = { suenoMin: 'sueno', desde: 'sueno' };   // otras formas de mandar el mismo dato
const CAMPOS_SALUD = Object.keys(SALUD).concat(Object.keys(OTRO_NOMBRE));

// Los nombres se escriben a mano en el Atajo: valen tambien con mayusculas, acentos o enie.
function camposDe_(datos) {
  const out = {};
  Object.keys(datos || {}).forEach(function (k) {
    const limpio = k.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase();
    CAMPOS_SALUD.concat('hasta', 'fases', 'fecha', 'prueba').forEach(function (c) { if (c.toLowerCase() === limpio) out[c] = datos[k]; });
  });
  return out;
}

// La clave viene en la URL aunque llegue vacia: asi se distingue un dato vacio de una consulta normal
function pideSalud_(datos) {
  const c = camposDe_(datos);
  return CAMPOS_SALUD.some(function (k) { return c[k] !== undefined; });
}

function leerSalud_() {
  try {
    const raw3 = getSheet_().getRange(3, 1).getValue();
    return raw3 ? JSON.parse(raw3) : {};
  } catch (err) { return {}; }
}

// Un envio del Atajo: lo guarda, lo apunta en el registro y contesta en claro.
function recibirSalud_(datos) {
  const r = guardarSalud_(datos);
  registrarLog_(Object.keys(datos).filter(function (k) { return k !== 'token'; })
    .map(function (k) { return k + '=' + corto_(datos[k], 120); }).join('&'), r.mensaje);
  return r;
}

function guardarSalud_(datos) {
  const campos = camposDe_(datos), prueba = !!campos.prueba;
  const lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) {}
  try {
    const sh = getSheet_();
    // Si la hoja falla al leer, que falle esto tambien: guardar sin lo anterior borraria los 90 dias
    const raw = sh.getRange(3, 1).getValue();
    let salud = {};
    try { salud = raw ? JSON.parse(raw) : {}; } catch (err) {}
    const zona = zona_(), hora = Number(Utilities.formatDate(new Date(), zona, 'H'));
    const dia = diaValido_(campos.fecha, zona), previo = salud[dia] || {}, nuevo = {};
    Object.keys(SALUD).forEach(function (k) { if (previo[k] !== undefined) nuevo[k] = previo[k]; });

    const bien = [], mal = [], espera = [], recibido = {}, estado = {};
    let otraNoche = false;
    CAMPOS_SALUD.forEach(function (k) {
      if (campos[k] === undefined) return;
      const que = OTRO_NOMBRE[k] || k, d = SALUD[que];
      let r = leerDato_(k, campos[k], previo[que], hora, campos);
      recibido[k] = corto_(campos[k], 120);
      if (r.noches) {
        // Cada noche va al dia en que te despiertas, y no encoge: si sale menor, es que ya no entro entera
        Object.keys(r.noches).forEach(function (x) {
          const h = r.noches[x], s = x === dia ? nuevo : (salud[x] || {});
          if (h < d.min || h > d.max || h <= (s.sueno || 0)) return;
          s.sueno = h;
          if (x !== dia && !prueba) { salud[x] = s; otraNoche = true; }
        });
        const h = r.noches[dia];
        r = h > d.max ? { no: 'salen ' + h + ' h, que no es creible. ' + d.arreglo }
          : nuevo.sueno ? { v: nuevo.sueno } : { espera: 'la noche de hoy aun no esta en Salud.' };
      }
      estado[que] = Object.assign({ t: Date.now() }, r);
      if (r.v !== undefined) { nuevo[que] = r.v; bien.push(d.nombre + ' ' + r.v + d.unidad); }
      else if (r.espera) espera.push(d.nombre + ': ' + r.espera);
      else mal.push(d.nombre + ': ' + r.no);
    });

    if (!prueba) {
      if (bien.length || otraNoche) {
        salud[dia] = nuevo;
        // Fuera los dias que se quedaron sin ningun dato, y solo los ultimos 90
        Object.keys(salud).forEach(function (x) { if (!salud[x] || !Object.keys(salud[x]).length) delete salud[x]; });
        const dias = Object.keys(salud).sort();
        while (dias.length > 90) { delete salud[dias.shift()]; }
        sh.getRange(3, 1).setValue(JSON.stringify(salud));
        sh.getRange(3, 2).setValue('Ultimo dato del Watch: ' + dia + ' (' + new Date().toLocaleString() + ')');
      }
      anotarEstado_(estado);
    }
    const partes = [];
    if (bien.length) partes.push((prueba ? 'PRUEBA, no se guarda. Valdria: ' : 'Guardado: ') + bien.join(', ') + '.');
    if (mal.length) partes.push('NO guardado. ' + mal.join(' '));
    if (espera.length) partes.push(espera.join(' '));
    return { ok: !mal.length, mensaje: partes.join(' '), dia: dia, recibido: recibido, guardado: prueba ? previo : nuevo };
  } finally { try { lock.releaseLock(); } catch (err) {} }
}

// Que se hace con un dato: { v } se guarda; { no } es un fallo del Atajo; { espera } es normal, aun no toca.
function leerDato_(k, bruto, previo, hora, campos) {
  const que = OTRO_NOMBRE[k] || k, d = SALUD[que], txt = String(bruto === null ? '' : bruto).trim();
  if (!/\d/.test(txt)) {
    if (txt) return { no: 'llego un texto sin numero (' + corto_(txt, 40) + '). Entre Find Health Samples y la URL pon Get Details of Health Samples.' };
    if (!d.total) return { espera: 'sin lectura de hoy todavia.' };
    if (hora < 8) return { espera: 'vacio, pero es normal: es de madrugada y Salud aun no tiene datos de hoy.' };
    return { no: 'llego vacio. En la URL del Atajo toca la variable que va despues de ' + k + '= y elige el Value de la accion de encima. Si ya es esa, revisa que Atajos tenga permiso para leer este dato en Salud.' };
  }
  if (k === 'desde') {
    const noches = nochesDe_(txt, campos.hasta, campos.fases);
    return noches ? { noches: noches } : { no: 'no entiendo las horas (' + corto_(txt, 40) + '). En la URL, desde lleva Start Date y hasta lleva End Date: toca cada una y pon Date Format en ISO 8601.' };
  }
  if (que === 'sueno') {
    const h = Math.round(horasSueno_(txt, campos.fases, k === 'suenoMin') * 100) / 100;
    if (h >= d.min && h <= d.max) return { v: h };
    if (h > d.max && h <= 24) return { no: 'salen ' + h + ' h: esta sumando tambien el rato en la cama o despierto. ' + d.arreglo };
    if (h > 0 && h < d.min) return { no: 'solo ' + h + ' h: llego un tramo suelto, no la noche entera. ' + d.arreglo };
    return { no: 'llego ' + corto_(txt, 40) + ', que no es una duracion creible. ' + d.arreglo };
  }
  let op = lecturas_(txt, d.entero).map(function (n) { return juntar_(n, d.junta); });
  if (!op.length) return { no: 'llegaron varias muestras pegadas (' + corto_(txt, 40) + ') en vez de un solo numero. ' + d.arreglo };
  if (que === 'activas' && /kj/i.test(txt)) op = op.map(function (v) { return v / 4.184; });
  if (que === 'peso' && /lb|libra/i.test(txt)) op = op.map(function (v) { return v * 0.45359237; });
  let v = op.filter(function (x) { return x >= d.min && x <= d.max; })[0];
  if (v === undefined) return { no: 'llego ' + corto_(txt, 40) + ', que no es creible.' + (d.total ? ' Suele ser Fill Missing encendido. ' : ' ') + d.arreglo };
  v = d.entero ? Math.round(v) : Math.round(v * 100) / 100;
  if (!v && !d.suelta) return { espera: 'van 0.' };
  // 1,234 kcal puede ser un total o una muestra de 1.2, y Salud escribe las muestras justo asi, con tres
  // decimales. Ante la duda no se guarda (serian miles de kcal falsas), pero se dice como salir de dudas.
  const miles = que === 'activas' && /^[1-9]\d{0,2},\d{3}(?!\d)/.test(txt)
    ? ' Si eran ' + txt.replace(/^(\d+),(\d{3}).*$/, '$1$2') + ' kcal, quita del Atajo Format Number: ese separador de miles no se distingue de los decimales.' : '';
  // El total de un dia no baja a la cuarta parte: eso es una muestra suelta, y no debe pisar lo bueno
  if (d.total && previo && v < previo / 4) return { no: 'llego ' + v + d.unidad + ', mucho menos que lo que ya tenias hoy (' + previo + '): es una muestra suelta. ' + d.arreglo + miles };
  if (d.suelta && v < d.suelta) {
    if (hora < 12) return { espera: 'van ' + v + d.unidad + '. Es pronto: se guarda cuando pase de ' + d.suelta + '.' };
    return { no: 'llego solo ' + v + d.unidad + ': es una muestra suelta, no el total del dia. ' + d.arreglo + miles };
  }
  return { v: v };
}

// Las lecturas de un texto: [[n, n...]], con otra interpretacion detras si es dudoso. Vacio si son varias
// muestras pegadas sin separar (0.3871.2340.5): ahi ya no se puede saber cual era cada una.
function lecturas_(txt, entero) {
  const trozos = txt.replace(/[\u00a0\u2009\u202f]/g, '').split(/[^\d.,]+/)
    .map(function (t) { return t.replace(/^[.,]+|[.,]+$/g, ''); }).filter(String);
  if (trozos.length > 1) {
    const n = trozos.map(function (t) { return numero_(t, entero); });
    return n.some(isNaN) ? [] : [n];
  }
  const uno = numero_(trozos[0], entero), lista = trozos[0].split(',').map(Number), out = [];
  if (!isNaN(uno)) out.push([uno]);
  if (lista.length > 1 && !lista.some(isNaN) && (isNaN(uno) || (!entero && lista.length > 2))) out.push(lista);
  return out;
}

// Un numero segun lo escriba el iPhone: 412.38, 412,38, 1,234.5 o 1.234,5. En un dato entero (los pasos)
// 8,532 son ocho mil, no ocho y medio. NaN si no cuadra.
function numero_(t, entero) {
  const p = t.split(/[.,]/), sep = t.replace(/\d/g, '');
  const miles = function (grupos, s) {
    return /^(.)\1*$/.test(s) && /^[1-9]\d{0,2}$/.test(grupos[0]) && grupos.slice(1).every(function (x) { return x.length === 3; });
  };
  if (!sep) return Number(t);
  if ((sep.length > 1 || entero) && miles(p, sep)) return Number(p.join(''));
  if (sep.length === 1) return Number(p[0] + '.' + p[1]);
  const decimal = sep.slice(-1), antes = sep.slice(0, -1);
  if (antes.indexOf(decimal) === -1 && miles(p.slice(0, -1), antes)) return Number(p.slice(0, -1).join('') + '.' + p[p.length - 1]);
  return NaN;
}

function juntar_(n, como) {
  if (como === 'max') return Math.max.apply(null, n);
  if (como === 'ultimo') return n[n.length - 1];
  const suma = n.reduce(function (a, b) { return a + b; }, 0);
  return como === 'media' ? suma / n.length : suma;
}

// Horas dormidas de cada noche, { dia en que te despiertas: horas }, con el inicio y el fin de cada tramo.
// Es lo exacto: la noche empieza el dia anterior, y sumando duraciones se perdia lo de antes de medianoche.
// Las horas llegan en ISO 8601 y se leen bien aunque la URL las pegue. null si no cuadran.
function nochesDe_(desde, hasta, fases) {
  const horas = function (t) {
    return (String(t || '').match(/\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?/g) || []).map(function (x) { return Date.parse(x + (x.length < 19 ? ':00Z' : 'Z')); });
  };
  const ini = horas(desde), fin = horas(hasta), nombres = fasesDe_(fases), dias = {}, out = {};
  if (!ini.length || ini.length !== fin.length) return null;
  ini.forEach(function (a, i) {
    const dia = new Date(fin[i] + 6 * 3600000).toISOString().slice(0, 10);   // de 18:00 a 18:00
    const n = dias[dia] = dias[dia] || { dormido: [], cama: [] }, f = nombres.length === ini.length ? nombres[i] : '';
    if (/bed|cama/i.test(f)) n.cama.push([a, fin[i]]);
    else if (!/awake|despiert/i.test(f)) n.dormido.push([a, fin[i]]);
  });
  Object.keys(dias).forEach(function (x) {
    const tramos = dias[x].dormido.length ? dias[x].dormido : dias[x].cama;   // sin fases de sueno, vale el rato en la cama
    let total = 0, hastaAqui = 0;   // lo que miden a la vez el iPhone y el reloj cuenta una vez
    tramos.sort(function (p, q) { return p[0] - q[0]; }).forEach(function (t) {
      if (t[1] > hastaAqui) { total += t[1] - Math.max(t[0], hastaAqui); hastaAqui = t[1]; }
    });
    out[x] = Math.round(total / 36000) / 100;
  });
  return out;
}

// Los nombres de las fases, en ingles o espanol, aunque lleguen pegados: CoreDeepAwakeREM
function fasesDe_(t) {
  return String(t || '').match(/in ?bed|en (?:la )?cama|awake|despiert[oa]|asleep(?:[ (]+(?:core|deep|rem))?|dormid[oa]|core|principal|central|esencial|ligero|deep|profundo|rem/gi) || [];
}

// Horas dormidas con la duracion de cada tramo. Atajos la escribe como un reloj: 1:30:00, o 45:00 si no
// llega a una hora. Con las fases se quita lo que no es dormir.
function horasSueno_(txt, fases, enMinutos) {
  const relojes = txt.match(/\d{1,2}:\d{2}(?::\d{2})?/g);
  if (relojes) {
    const nombres = fasesDe_(fases);
    const horas = function (vale) {
      return relojes.reduce(function (t, r, i) {
        const p = r.split(':').map(Number);
        return vale(i) ? t + (p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]) / 3600 : t;
      }, 0);
    };
    const dormido = horas(function (i) { return nombres.length !== relojes.length || !/bed|cama|awake|despiert/i.test(nombres[i]); });
    return dormido || horas(function () { return true; });   // sin fases de sueno, vale el rato en la cama
  }
  const conUnidad = txt.match(/\d+(?:[.,]\d+)?\s*[hms]/gi);   // 1 hr 30 min, 45 min, 5400 s
  if (conUnidad) return conUnidad.reduce(function (t, x) {
    return t + parseFloat(x.replace(',', '.')) / { h: 1, m: 60, s: 3600 }[x.slice(-1).toLowerCase()];
  }, 0);
  const n = lecturas_(txt)[0];
  if (!n) return NaN;
  const total = juntar_(n, 'suma');   // sin unidad: segundos, minutos u horas segun el tamano
  return enMinutos || (total > 24 && total <= 1440) ? total / 60 : total > 1440 ? total / 3600 : total;
}

function corto_(t, n) {
  const s = String(t === undefined || t === null ? '' : t).replace(/\s+/g, ' ').replace(/[<>"]/g, '');
  return s.length > n ? s.slice(0, n) + '...' : s;
}

// Lo ultimo que paso con cada dato, para que la app lo explique. Va en las propiedades del script.
function anotarEstado_(nuevo) {
  try {
    const props = PropertiesService.getScriptProperties();
    props.setProperty('WATCH', JSON.stringify(Object.assign(leerJSON_(props.getProperty('WATCH')) || {}, nuevo)));
  } catch (err) {}
}
function leerJSON_(t) { try { return t ? JSON.parse(t) : null; } catch (err) { return null; } }

// El dia se cuenta en la zona horaria de tu iPhone (la manda la app). La del proyecto de Apps Script
// puede ser otra, y entonces lo que mandas de noche acababa en el dia siguiente.
function zona_() {
  try { return PropertiesService.getScriptProperties().getProperty('ZONA') || Session.getScriptTimeZone(); }
  catch (err) { return Session.getScriptTimeZone(); }
}
function guardarZona_(z) {
  if (/^(UTC|GMT|[A-Za-z_]+(\/[A-Za-z0-9_+\-]+)+)$/.test(String(z))) PropertiesService.getScriptProperties().setProperty('ZONA', String(z));
}

// Si no llega la fecha, o no viene como 2026-07-26, vale la de hoy.
function diaValido_(f, zona) {
  const s = String(f || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : hoyISO_(zona);
}

function hoyISO_(zona) {
  return Utilities.formatDate(new Date(), zona || zona_(), 'yyyy-MM-dd');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
