// TODO: reemplazar por la URL del Web App de Apps Script del Comité de Mora
const API_URL = "";

const MAX_PDF_MB = 10;

window.onload = establecerFechaActual;

function establecerFechaActual() {
  const ahora = new Date();
  const p = (n) => String(n).padStart(2, "0");
  document.getElementById("fechaHora").value =
    `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())} ` +
    `${p(ahora.getHours())}:${p(ahora.getMinutes())}:${p(ahora.getSeconds())}`;
}

/* ---------- Campos de moneda ---------- */
function limpiarMoneda(valor) {
  return valor.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
}

function valorMoneda(id) {
  const n = parseFloat(limpiarMoneda(document.getElementById(id).value));
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}

document.querySelectorAll("input.money").forEach((input) => {
  input.addEventListener("input", () => {
    input.value = limpiarMoneda(input.value);
  });
  input.addEventListener("blur", () => {
    if (input.value === "") return;
    const n = parseFloat(limpiarMoneda(input.value));
    input.value = isNaN(n)
      ? ""
      : n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });
  input.addEventListener("focus", () => {
    input.value = limpiarMoneda(input.value);
  });
});

/* ---------- Campos enteros ---------- */
document.querySelectorAll("input.integer").forEach((input) => {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/[^0-9]/g, "");
  });
});

/* ---------- Archivos ---------- */
function convertirBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
  });
}

function validarPdfs(inputId, etiqueta) {
  for (const archivo of document.getElementById(inputId).files) {
    const esPdf = archivo.type === "application/pdf" || archivo.name.toLowerCase().endsWith(".pdf");
    if (!esPdf) return `${etiqueta}: "${archivo.name}" no es un PDF.`;
    if (archivo.size > MAX_PDF_MB * 1024 * 1024) return `${etiqueta}: "${archivo.name}" excede ${MAX_PDF_MB} MB.`;
  }
  return null;
}

async function archivosPayload(inputId) {
  const lista = [];
  for (const archivo of document.getElementById(inputId).files) {
    lista.push({
      base64: await convertirBase64(archivo),
      nombre: archivo.name,
      mimeType: archivo.type || "application/pdf",
    });
  }
  return lista;
}

/* ---------- Formulario ---------- */
const form = document.getElementById("comiteMoraForm");

document.getElementById("btnLimpiar").addEventListener("click", () => {
  form.reset();
  establecerFechaActual();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  await enviarFormulario();
});

async function enviarFormulario() {
  if (!form.checkValidity()) {
    const invalido = form.querySelector(":invalid");
    const etiqueta = form.querySelector(`label[for="${invalido.id}"]`);
    Swal.fire({
      icon: "warning",
      title: "Campos incompletos",
      text: `Revise el campo: ${etiqueta ? etiqueta.textContent.replace("*", "").trim() : invalido.id}`,
    });
    invalido.focus();
    return;
  }

  const errorArchivo = validarPdfs("evidencias", "Evidencias") || validarPdfs("conveniosPago", "Convenios de Pago");
  if (errorArchivo) {
    Swal.fire({ icon: "warning", title: "Archivo no válido", text: errorArchivo });
    return;
  }

  if (!API_URL) {
    Swal.fire({ icon: "error", title: "Configuración pendiente", text: "No se ha configurado la URL de envío (API_URL en app.js)." });
    return;
  }

  const btn = form.querySelector('button[type="submit"]');
  const spanBoton = btn.querySelector("span");
  const textoOriginal = spanBoton.textContent;
  btn.disabled = true;
  spanBoton.textContent = "Procesando...";

  try {
    const val = (id) => document.getElementById(id).value.trim();
    const datos = {
      fechaHora: val("fechaHora"),
      nombreCliente: val("nombreCliente"),
      numeroCredito: val("numeroCredito"),
      producto: val("producto"),
      fechaDesembolso: val("fechaDesembolso"),
      montoCredito: valorMoneda("montoCredito"),
      diasAtraso: parseInt(val("diasAtraso"), 10) || 0,
      capitalVigente: valorMoneda("capitalVigente"),
      capitalAtrasado: valorMoneda("capitalAtrasado"),
      capitalVencido: valorMoneda("capitalVencido"),
      capitalVencidoNoExigible: valorMoneda("capitalVencidoNoExigible"),
      saldoInsoluto: valorMoneda("saldoInsoluto"),
      sucursal: val("sucursal"),
      categoriaCaso: val("categoriaCaso"),
      descripcionCaso: val("descripcionCaso"),
      cuotasPagadas: parseInt(val("cuotasPagadas"), 10) || 0,
      cuotasAtraso: parseInt(val("cuotasAtraso"), 10) || 0,
      evidencias: await archivosPayload("evidencias"),
      conveniosPago: await archivosPayload("conveniosPago"),
    };

    const response = await fetch(API_URL, {
      method: "POST",
      // text/plain evita el preflight de CORS con Apps Script
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(datos),
    });
    const resultado = await response.json();

    if (resultado.status == "success") {
      Swal.fire({
        icon: "success",
        title: "Caso Registrado",
        html: `Fecha: ${datos.fechaHora}<br>Cliente: ${datos.nombreCliente}<br>Crédito: ${datos.numeroCredito}<br>Sucursal: ${datos.sucursal}<br>Categoría: ${datos.categoriaCaso}`,
        showConfirmButton: true,
      });
      form.reset();
      establecerFechaActual();
    } else {
      Swal.fire({ icon: "error", title: "Error en el servidor", text: resultado.error || "Ocurrió un problema desconocido" });
    }
  } catch (error) {
    console.error("Error al realizar el fetch:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Ocurrió un error al enviar el registro." });
  } finally {
    btn.disabled = false;
    spanBoton.textContent = textoOriginal;
  }
}
