/**
 * API de Google Apps Script - Registro de Bienes Adjudicados ASEFIMEX
 *
 * INSTALACIÓN
 * 1. Abra la hoja de Google Sheets > Extensiones > Apps Script.
 * 2. Pegue este código en Code.gs (reemplazando el contenido) y guarde.
 * 3. Ejecute una vez la función "probarRegistro" desde el editor para
 *    autorizar permisos y verificar que se escribe una fila de prueba.
 * 4. Implementar > Nueva implementación > Tipo: Aplicación web
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 5. Copie la URL (termina en /exec) en WEB_APP_URL de adjudicadas/app.js.
 *
 * Cada vez que modifique este código debe publicar una NUEVA VERSIÓN
 * (Implementar > Gestionar implementaciones > Editar > Versión: Nueva versión)
 * para que la URL /exec use los cambios. La URL no cambia.
 */

// ===================== CONFIGURACIÓN =====================
const SHEET_NAME = "Adjudicadas";
// =========================================================

/**
 * Orden de las columnas en la hoja (por POSICIÓN).
 * key = nombre del campo que envía app.js; formato = formato de la celda (opcional).
 * Para cambiar el orden, mueva la línea; la letra en el comentario es la columna.
 */
const MONEDA = "$#,##0.00";
const COLUMNAS = [
  { key: "fechaRegistro" },                              // A  Fecha Registro
  { key: "correo" },                                     // B  Correo
  { key: "elaboro" },                                    // C  Elaboró
  { key: "nombreVendedor" },                             // D  Vendedor / Promotor
  { key: "sucursalCredito" },                            // E  Sucursal
  { key: "nombreAcreditado" },                           // F  Nombre Acreditado
  { key: "numCuenta",          formato: "@" },           // G  Cuenta SAFI
  { key: "numCredito",         formato: "@" },           // H  Número de Crédito
  { key: "fechaInicioCredito", formato: "yyyy-mm-dd" },  // I  Fecha Inicio Crédito
  { key: "saldoCapital",       formato: MONEDA },        // J  Saldo Capital
  { key: "interesOrdinario",   formato: MONEDA },        // K  Interés Ordinario
  { key: "moratorio",          formato: MONEDA },        // L  Moratorio
  { key: "cuotasPagadas",      formato: "0" },           // M  Cuotas Pagadas
  { key: "cuotasAtraso",       formato: "0" },           // N  Cuotas Atraso
  { key: "diasAtraso",         formato: "0" },           // O  Días Atraso
  { key: "tipoBien" },                                   // P  Tipo de Bien
  { key: "marca" },                                      // Q  Marca
  { key: "modelo",             formato: "0" },           // R  Modelo
  { key: "color" },                                      // S  Color
  { key: "tipoUnidad" },                                 // T  Tipo de Unidad
  { key: "numSerie",           formato: "@" },           // U  Número de Serie
  { key: "numPlaca",           formato: "@" },           // V  Placa
  { key: "kilometraje",        formato: "#,##0.##" },    // W  Kilometraje
  { key: "lugarResguardo" },                             // X  Lugar de Resguardo
  { key: "razonAdjudicacion" },                          // Y  Razón de Adjudicación
  { key: "valorAdjudicacion",  formato: MONEDA },        // Z  Valor de Adjudicación
  { key: "cotizacion",         formato: MONEDA },        // AA Cotización
  { key: "flete",              formato: MONEDA },        // AB Flete
  { key: "comision",           formato: MONEDA },        // AC Comisión
  { key: "totalAdjudicacion",  formato: MONEDA },        // AD Total
  { key: "precioVenta",        formato: MONEDA },        // AE Precio de Venta
];

const REQUERIDOS = ["fechaRegistro", "nombreAcreditado", "numCredito", "sucursalCredito"];
const NUMERICOS = ["saldoCapital", "interesOrdinario", "moratorio", "cuotasPagadas", "cuotasAtraso",
  "diasAtraso", "modelo", "kilometraje", "valorAdjudicacion", "cotizacion", "flete", "comision",
  "totalAdjudicacion", "precioVenta"];

// ---------------------------------------------------------
// Endpoints
// ---------------------------------------------------------

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);

    if (!e || !e.postData || !e.postData.contents) throw new Error("Solicitud sin datos.");
    const datos = JSON.parse(e.postData.contents);

    const fila = registrar(datos);
    return respuesta({ status: "success", fila: fila });
  } catch (error) {
    console.error(error);
    return respuesta({ status: "error", error: error.message || String(error) });
  } finally {
    lock.releaseLock();
  }
}

// Abrir la URL /exec en el navegador debe mostrar {"status":"ok",...}
function doGet() {
  return respuesta({ status: "ok", servicio: "Bienes Adjudicados" });
}

// ---------------------------------------------------------
// Lógica
// ---------------------------------------------------------

function registrar(datos) {
  const faltantes = REQUERIDOS.filter((k) => datos[k] === undefined || String(datos[k]).trim() === "");
  if (faltantes.length) throw new Error("Faltan campos requeridos: " + faltantes.join(", "));

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error(`No existe la pestaña "${SHEET_NAME}" en la hoja.`);

  const valores = COLUMNAS.map((c) => limpiarValor(c.key, datos[c.key]));
  const formatos = COLUMNAS.map((c) => c.formato || "General");

  // Primero el formato y luego los valores, para que los textos con ceros
  // a la izquierda (cuenta, crédito, serie) no se conviertan en número.
  const numFila = sheet.getLastRow() + 1;
  const rango = sheet.getRange(numFila, 1, 1, COLUMNAS.length);
  rango.setNumberFormats([formatos]);
  rango.setValues([valores]);

  return numFila;
}

function limpiarValor(key, valor) {
  if (valor === undefined || valor === null) return "";
  if (NUMERICOS.indexOf(key) !== -1) {
    const n = Number(String(valor).replace(/[^0-9.\-]/g, ""));
    return isNaN(n) ? "" : n;
  }
  // Evita que un texto que empiece con = + - @ se interprete como fórmula
  const texto = String(valor).trim();
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------
// Prueba manual desde el editor (Ejecutar > probarRegistro)
// ---------------------------------------------------------

function probarRegistro() {
  const fila = registrar({
    fechaRegistro: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss"),
    correo: "prueba@asefimex.com",
    elaboro: "PRUEBA",
    nombreVendedor: "PRUEBA",
    sucursalCredito: "TUXTLA GUTIERREZ, CHIAPAS",
    nombreAcreditado: "REGISTRO DE PRUEBA - BORRAR",
    numCuenta: "000123",
    numCredito: "000456",
    fechaInicioCredito: "2024-01-15",
    saldoCapital: 85000, interesOrdinario: 4200, moratorio: 1500,
    cuotasPagadas: 8, cuotasAtraso: 3, diasAtraso: 90,
    tipoBien: "Ape City", marca: "Piaggio", modelo: 2025, color: "Rojo", tipoUnidad: "Seminueva",
    numSerie: "ABC123456", numPlaca: "XYZ-12-34", kilometraje: 15000.5,
    lugarResguardo: "Otro: Taller de prueba", razonAdjudicacion: "Prueba de instalación",
    valorAdjudicacion: 85000, cotizacion: 3000, flete: 1500, comision: 2000,
    totalAdjudicacion: 91500, precioVenta: 85000,
  });
  Logger.log("Fila de prueba escrita en: " + fila);
}
