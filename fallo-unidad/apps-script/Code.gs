/**
 * Endpoint de Google Apps Script para el formulario "Fallo de Unidad".
 *
 * INSTALACIÓN
 * 1. Abra la hoja de Google Sheets > Extensiones > Apps Script.
 * 2. Pegue este código en Code.gs y ajuste la CONFIGURACIÓN.
 * 3. Implementar > Nueva implementación > Tipo: Aplicación web
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 4. Autorice los permisos y copie la URL (termina en /exec)
 *    en API_URL de fallo-unidad/app.js.
 *
 * Cada vez que modifique este código debe crear una NUEVA VERSIÓN de la
 * implementación (Implementar > Gestionar implementaciones > Editar > Nueva versión)
 * para que la URL /exec use los cambios.
 */

// ===================== CONFIGURACIÓN =====================
const SHEET_NAME = "Fallos de Unidad";
// ID de la carpeta de Drive donde se guardarán los archivos
// (la parte final de la URL de la carpeta: drive.google.com/drive/folders/<ID>)
const DRIVE_FOLDER_ID = "PEGAR_AQUI_ID_DE_CARPETA";
// Valor inicial de la columna Estatus para cada registro nuevo
const ESTATUS_INICIAL = "PENDIENTE";
// =========================================================

const HEADERS = [
  "Fecha/Hora Registro",
  "Sucursal",
  "Nombre del Cliente",
  "Número de Crédito",
  "Número de Serie",
  "Videos",
  "Fotografías",
  "Carpeta de Evidencias",
  // Campos adicionales (se llenan posteriormente en la hoja)
  "Comentarios",
  "Estatus",
  "Distribuidor",
  "Fecha Notificación a Distribuidor",
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);

    const datos = JSON.parse(e.postData.contents);
    validarRequeridos(datos, ["fechaHora", "sucursal", "nombreCliente", "numeroCredito", "numeroSerie"]);

    const sheet = obtenerHoja();

    // Carpeta por registro: <Crédito>_<Serie>_<fecha>
    const raiz = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const nombreCarpeta = `${datos.numeroCredito}_${datos.numeroSerie}_${datos.fechaHora.replace(/[: ]/g, "-")}`;
    const carpeta = raiz.createFolder(nombreCarpeta);

    const videos = guardarArchivos(datos.videos, carpeta, "VIDEO");
    const fotos = guardarArchivos(datos.fotografias, carpeta, "FOTOS");

    sheet.appendRow([
      datos.fechaHora,
      datos.sucursal,
      datos.nombreCliente,
      String(datos.numeroCredito),
      String(datos.numeroSerie).toUpperCase(),
      videos.join("\n"),
      fotos.join("\n"),
      carpeta.getUrl(),
      "",
      ESTATUS_INICIAL,
      "",
      "",
    ]);

    return respuesta({ status: "success", fila: sheet.getLastRow(), carpeta: carpeta.getUrl() });
  } catch (error) {
    console.error(error);
    return respuesta({ status: "error", error: error.message || String(error) });
  } finally {
    lock.releaseLock();
  }
}

// Permite probar en el navegador que la URL /exec está activa
function doGet() {
  return respuesta({ status: "ok", servicio: "Fallo de Unidad" });
}

// ---------------------------------------------------------

function obtenerHoja() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold").setBackground("#131c2e").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
    // Crédito y Serie como texto para conservar ceros a la izquierda
    sheet.getRange("D:E").setNumberFormat("@");
    // Fecha de notificación como fecha
    sheet.getRange("L2:L").setNumberFormat("yyyy-mm-dd");
  }
  return sheet;
}

function guardarArchivos(lista, carpeta, prefijo) {
  if (!Array.isArray(lista)) return [];
  return lista.map((archivo, i) => {
    const base64 = String(archivo.base64).split(",").pop(); // quita "data:...;base64,"
    const blob = Utilities.newBlob(Utilities.base64Decode(base64), archivo.mimeType, `${prefijo}_${i + 1}_${archivo.nombre}`);
    return carpeta.createFile(blob).getUrl();
  });
}

function validarRequeridos(datos, campos) {
  const faltantes = campos.filter((c) => !datos[c] && datos[c] !== 0);
  if (faltantes.length) throw new Error("Faltan campos requeridos: " + faltantes.join(", "));
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
