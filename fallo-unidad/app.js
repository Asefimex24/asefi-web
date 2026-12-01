// TODO: reemplazar por la URL del Web App de Apps Script de Fallo de Unidad
const API_URL = "";

// Apps Script acepta peticiones de ~50 MB; base64 aumenta el tamaño ~33%,
// por eso se limita el total de archivos adjuntos a 35 MB.
const MAX_TOTAL_MB = 35;

window.onload = establecerFechaActual;
document.querySelectorAll(".max-total").forEach((el) => (el.textContent = MAX_TOTAL_MB));

function establecerFechaActual() {
  const ahora = new Date();
  const p = (n) => String(n).padStart(2, "0");
  document.getElementById("fechaHora").value =
    `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())} ` +
    `${p(ahora.getHours())}:${p(ahora.getMinutes())}:${p(ahora.getSeconds())}`;
}

/* ---------- Restricciones de captura ---------- */
document.getElementById("numeroCredito").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, "");
});

document.getElementById("numeroSerie").addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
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

function validarArchivos() {
  let total = 0;

  for (const archivo of document.getElementById("video").files) {
    if (!archivo.type.startsWith("video/")) return `Video: "${archivo.name}" no es un archivo de video.`;
    total += archivo.size;
  }

  for (const archivo of document.getElementById("fotografias").files) {
    const esPdf = archivo.type === "application/pdf" || archivo.name.toLowerCase().endsWith(".pdf");
    if (!esPdf) return `Fotografías: "${archivo.name}" no es un PDF.`;
    total += archivo.size;
  }

  if (total > MAX_TOTAL_MB * 1024 * 1024) {
    return `Los archivos suman ${(total / 1024 / 1024).toFixed(1)} MB y el máximo es ${MAX_TOTAL_MB} MB.`;
  }
  return null;
}

async function archivosPayload(inputId, mimeDefault) {
  const lista = [];
  for (const archivo of document.getElementById(inputId).files) {
    lista.push({
      base64: await convertirBase64(archivo),
      nombre: archivo.name,
      mimeType: archivo.type || mimeDefault,
    });
  }
  return lista;
}

/* ---------- Formulario ---------- */
const form = document.getElementById("falloUnidadForm");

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

  const errorArchivo = validarArchivos();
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
      sucursal: val("sucursal"),
      nombreCliente: val("nombreCliente"),
      numeroCredito: val("numeroCredito"),
      numeroSerie: val("numeroSerie"),
      videos: await archivosPayload("video", "video/mp4"),
      fotografias: await archivosPayload("fotografias", "application/pdf"),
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
        title: "Fallo Registrado",
        html: `Fecha: ${datos.fechaHora}<br>Cliente: ${datos.nombreCliente}<br>Crédito: ${datos.numeroCredito}<br>Serie: ${datos.numeroSerie}<br>Sucursal: ${datos.sucursal}`,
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
