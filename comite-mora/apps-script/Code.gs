/**
 * Endpoint de Google Apps Script para el formulario "Comité de Mora".
 *
 * INSTALACIÓN
 * 1. Abra la hoja de Google Sheets > Extensiones > Apps Script.
 * 2. Pegue este código en Code.gs y ajuste la CONFIGURACIÓN.
 * 3. Implementar > Nueva implementación > Tipo: Aplicación web
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 4. Autorice los permisos y copie la URL (termina en /exec)
 *    en API_URL de comite-mora/app.js.
 *
 * Cada vez que modifique este código debe crear una NUEVA VERSIÓN de la
 * implementación (Implementar > Gestionar implementaciones > Editar > Nueva versión)
 * para que la URL /exec use los cambios.
 */

// ===================== CONFIGURACIÓN =====================
const SHEET_NAME = "Comité de Mora";
// ID de la carpeta de Drive donde se guardarán los PDF
// (la parte final de la URL de la carpeta: drive.google.com/drive/folders/<ID>)
const DRIVE_FOLDER_ID = "PEGAR_AQUI_ID_DE_CARPETA";
// =========================================================

const HEADERS = [
  "Fecha/Hora Registro",
  "Nombre del Cliente",
  "Número de Crédito",
  "Producto",
  "Fecha Desembolso",
  "Monto del Crédito",
  "Días de Atraso",
  "Capital Vigente",
  "Capital Atrasado",
  "Capital Vencido",
  "Capital Vencido no Exigible",
  "Saldo Insoluto",
  "Sucursal",
  "Categorización del Caso",
  "Descripción del Caso",
  "Evidencias",
  "Convenios de Pago",
  "Cuotas Pagadas",
  "Cuotas en Atraso",
  "Carpeta de Documentos",
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);

    const datos = JSON.parse(e.postData.contents);
    validarRequeridos(datos, ["fechaHora", "nombreCliente", "numeroCredito", "producto", "sucursal", "categoriaCaso"]);

    const sheet = obtenerHoja();

    let evidencias = [];
    let convenios = [];
    let urlCarpeta = "";
    const hayArchivos = (datos.evidencias || []).length + (datos.conveniosPago || []).length > 0;

    if (hayArchivos) {
      const raiz = DriveApp.getFolderById(DRIVE_FOLDER_ID);
      const carpeta = raiz.createFolder(`${datos.numeroCredito}_${datos.fechaHora.replace(/[: ]/g, "-")}`);
      evidencias = guardarArchivos(datos.evidencias, carpeta, "EVIDENCIA");
      convenios = guardarArchivos(datos.conveniosPago, carpeta, "CONVENIO");
      urlCarpeta = carpeta.getUrl();
    }

    sheet.appendRow([
      datos.fechaHora,
      datos.nombreCliente,
      String(datos.numeroCredito),
      datos.producto,
      datos.fechaDesembolso,
      num(datos.montoCredito),
      num(datos.diasAtraso),
      num(datos.capitalVigente),
      num(datos.capitalAtrasado),
      num(datos.capitalVencido),
      num(datos.capitalVencidoNoExigible),
      num(datos.saldoInsoluto),
      datos.sucursal,
      datos.categoriaCaso,
      datos.descripcionCaso,
      evidencias.join("\n"),
      convenios.join("\n"),
      num(datos.cuotasPagadas),
      num(datos.cuotasAtraso),
      urlCarpeta,
    ]);

    return respuesta({ status: "success", fila: sheet.getLastRow(), carpeta: urlCarpeta });
  } catch (error) {
    console.error(error);
    return respuesta({ status: "error", error: error.message || String(error) });
  } finally {
    lock.releaseLock();
  }
}

// Permite probar en el navegador que la URL /exec está activa
function doGet() {
  return respuesta({ status: "ok", servicio: "Comité de Mora" });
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
    sheet.getRange("C:C").setNumberFormat("@"); // Número de crédito como texto
    sheet.getRange("E2:E").setNumberFormat("yyyy-mm-dd"); // Fecha desembolso
    sheet.getRange("F2:F").setNumberFormat("$#,##0.00"); // Monto
    sheet.getRange("H2:L").setNumberFormat("$#,##0.00"); // Capitales y saldo
    sheet.getRange("G2:G").setNumberFormat("0");
    sheet.getRange("R2:S").setNumberFormat("0");
  }
  return sheet;
}

function guardarArchivos(lista, carpeta, prefijo) {
  if (!Array.isArray(lista)) return [];
  return lista.map((archivo, i) => {
    const base64 = String(archivo.base64).split(",").pop(); // quita "data:...;base64,"
    const blob = Utilities.newBlob(Utilities.base64Decode(base64), archivo.mimeType || "application/pdf", `${prefijo}_${i + 1}_${archivo.nombre}`);
    return carpeta.createFile(blob).getUrl();
  });
}

function num(v) {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function validarRequeridos(datos, campos) {
  const faltantes = campos.filter((c) => !datos[c] && datos[c] !== 0);
  if (faltantes.length) throw new Error("Faltan campos requeridos: " + faltantes.join(", "));
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
