
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwBfY6AIHUtHFnahJEorSlT6bmBN5bKVU42AC6p87mq21VppfDmAY2t25ZpOkgYE8Oc/exec";

/**
 * Tabla de precios - SEMINUEVAS APE CITY
 * Cada regla se evalúa en orden; se usa la primera que coincida.
 *   modelo:   año exacto del modelo
 *   hasta:    (opcional) el modelo cumple si es MENOR O IGUAL a este año
 *   kmMax:    (opcional) kilometraje máximo para aplicar la regla
 */
const PRECIOS_SEMINUEVAS_APE_CITY = [
    { modelo: 2027, kmMax: 6000, precio: 92000 }, // 2027 hasta 6,000 km
    { modelo: 2027,              precio: 90000 }, // 2027 más de 6,000 km
    { modelo: 2026,              precio: 87000 },
    { modelo: 2025,              precio: 85000 },
    { modelo: 2024,              precio: 71500 },
    { modelo: 2023,              precio: 69000 },
    { modelo: 2022,              precio: 67000 }, 
    { modelo: 2021,              precio: 67000 },
    { modelo: 2020,              precio: 67000 },
    { modelo: 2019,              precio: 67000 },
];

// Tabla de precios - SEMINUEVAS NXT (misma estructura que APE CITY)
const PRECIOS_SEMINUEVAS_NXT = [
    { modelo: 2027, kmMax: 6000, precio: 102000 }, // 2027 hasta 6,000 km
    { modelo: 2027,              precio: 100000 }, // 2027 más de 6,000 km
    { modelo: 2026,              precio: 97000 },
    { modelo: 2025,              precio: 95000 },
    { modelo: 2024,              precio: 81500 },
    { modelo: 2023,              precio: 79000 },
    { modelo: 2022,              precio: 77000 },
    { modelo: 2021,              precio: 77000 },
    { modelo: 2020,              precio: 77000 },
    { modelo: 2019,              precio: 77000 },
];

/**
 * Consulta el precio de una seminueva según la tabla, modelo y kilometraje.
 * @param {Array}         tabla        PRECIOS_SEMINUEVAS_APE_CITY o PRECIOS_SEMINUEVAS_NXT
 * @param {number|string} modelo       Año del modelo (ej. 2025)
 * @param {number|string} kilometraje  Kilómetros de la unidad (solo aplica a 2027)
 * @returns {number | null}  precio, o null si el modelo no está en la tabla
 *
 * Ej.: consultarPrecioSeminueva(PRECIOS_SEMINUEVAS_APE_CITY, 2027, 4500)  -> 92000
 *      consultarPrecioSeminueva(PRECIOS_SEMINUEVAS_NXT, 2027, 8000)       -> 100000
 *      consultarPrecioSeminueva(PRECIOS_SEMINUEVAS_NXT, 2019)             -> 77000
 */
function consultarPrecioSeminueva(tabla, modelo, kilometraje = 0) {
    const anio = parseInt(modelo, 10);
    const km = parseFloat(String(kilometraje).replace(/[^0-9.]/g, "")) || 0;
    if (!Array.isArray(tabla) || isNaN(anio)) return null;

    const regla = tabla.find((r) => {
        const coincideModelo = r.hasta !== undefined ? anio <= r.hasta : anio === r.modelo;
        const coincideKm = r.kmMax === undefined || km <= r.kmMax;
        return coincideModelo && coincideKm;
    });

    return regla ? regla.precio : null;
}

const AsefiApp = (function () {

    // Inicialización de la app
    function init() {
        updateTimestamp();
        initMoneyInputs();
        initResumenTotal();
        initPrecioVenta();
        document.getElementById('lugarResguardo').addEventListener('change', toggleLugarResguardoOtro);
    }

    /* ---------- Precio de Venta según tabla de seminuevas ---------- */

    // Tipo de bien -> tabla de precios
    const TABLAS_PRECIO = {
        'Ape City': PRECIOS_SEMINUEVAS_APE_CITY,
        'Ape City NXT': PRECIOS_SEMINUEVAS_NXT,
    };

    /**
     * Calcula el Precio de Venta con el tipo de bien, modelo y kilometraje.
     * @param {boolean} mostrarAvisos  true al seleccionar modelo (muestra advertencias);
     *                                 false al recalcular por cambio de km o tipo de bien.
     */
    function actualizarPrecioVenta(mostrarAvisos) {
        const tipoBien = document.getElementById('tipoBien').value;
        const modelo = document.getElementById('modelo').value;
        const kmEl = document.getElementById('kilometraje');
        const precioVenta = document.getElementById('precioVenta');

        // 1. Solo aplica a Ape City / Ape City NXT
        const tabla = TABLAS_PRECIO[tipoBien];
        if (!tabla || !modelo) return;

        // 2. Debe existir kilometraje capturado
        const km = cleanMoney(kmEl.value);
        if (km === '' || km === '.') {
            if (mostrarAvisos) {
                showAlert('Capture el kilometraje de la unidad para calcular el Precio de Venta.');
                kmEl.classList.add('border-red-500');
                kmEl.focus();
            }
            return;
        }
        kmEl.classList.remove('border-red-500');

        // 3. Consultar precio y mostrarlo en Precio de Venta
        const precio = consultarPrecioSeminueva(tabla, modelo, km);
        if (precio === null) {
            if (mostrarAvisos) showAlert(`No hay precio registrado para ${tipoBien} modelo ${modelo}.`);
            return;
        }
        precioVenta.value = formatMoney(precio);
        precioVenta.classList.remove('border-red-500');
        closeAlert();
    }

    function initPrecioVenta() {
        document.getElementById('modelo').addEventListener('change', () => actualizarPrecioVenta(true));
        // Si cambian después el tipo de bien o el kilometraje, recalcular sin avisos
        document.getElementById('tipoBien').addEventListener('change', () => actualizarPrecioVenta(false));
        document.getElementById('kilometraje').addEventListener('blur', () => actualizarPrecioVenta(false));
    }

    /* ---------- Lugar de Resguardo: campo de texto para "Otro" ---------- */

    function toggleLugarResguardoOtro() {
        const select = document.getElementById('lugarResguardo');
        const otro = document.getElementById('lugarResguardoOtro');
        const esOtro = select.value === 'Otro';

        otro.classList.toggle('hidden', !esOtro);
        otro.required = esOtro;
        if (esOtro) {
            otro.focus();
        } else {
            otro.value = '';
            otro.classList.remove('border-red-500');
        }
    }

    // Valor a enviar: "Otro: <texto>" cuando se eligió Otro
    function valorLugarResguardo() {
        const select = document.getElementById('lugarResguardo').value;
        const otro = document.getElementById('lugarResguardoOtro').value.trim();
        return select === 'Otro' ? `Otro: ${otro}` : select;
    }

    /* ---------- Resumen de Adjudicación: Total automático ---------- */
    const RESUMEN_SUMA = ['valorAdjudicacion', 'cotizacion', 'flete', 'comision'];

    function calcularTotal() {
        return Math.round(RESUMEN_SUMA.reduce((acc, id) => acc + moneyValue(id), 0) * 100) / 100;
    }

    function actualizarTotal() {
        const total = document.getElementById('totalAdjudicacion');
        if (total) total.value = formatMoney(calcularTotal());
    }

    // Copia el Saldo de Capital al Valor de Adjudicación y recalcula el Total
    function sincronizarValorAdjudicacion() {
        const valor = document.getElementById('valorAdjudicacion');
        if (!valor) return;
        const v = cleanMoney(document.getElementById('saldoCapital').value);
        valor.value = (v === '' || v === '.') ? '' : formatMoney(parseFloat(v));
        actualizarTotal();
    }

    // Comisión según Cuotas Pagadas: >= 6 cuotas -> $2,000.00; menos -> $0.00
    const CUOTAS_MIN_COMISION = 6;
    const MONTO_COMISION = 2000;

    function calcularComision() {
        const comision = document.getElementById('comision');
        if (!comision) return;
        const cuotas = parseInt(document.getElementById('cuotasPagadas').value, 10) || 0;
        comision.value = formatMoney(cuotas >= CUOTAS_MIN_COMISION ? MONTO_COMISION : 0);
        actualizarTotal();
    }

    function initResumenTotal() {
        document.querySelectorAll('input.resumen-suma').forEach(input => {
            input.addEventListener('input', actualizarTotal);
            input.addEventListener('blur', actualizarTotal);
        });

        const saldo = document.getElementById('saldoCapital');
        saldo.addEventListener('input', sincronizarValorAdjudicacion);
        saldo.addEventListener('blur', sincronizarValorAdjudicacion);

        const cuotas = document.getElementById('cuotasPagadas');
        cuotas.addEventListener('input', calcularComision);
        cuotas.addEventListener('change', calcularComision);

        sincronizarValorAdjudicacion();
        calcularComision();
    }

    /* ---------- Campos de moneda (saldoCapital, interesOrdinario, moratorio) ---------- */

    // Deja solo dígitos y un punto decimal con máximo 2 decimales
    function cleanMoney(value) {
        let v = String(value).replace(/[^0-9.]/g, '');
        const dot = v.indexOf('.');
        if (dot !== -1) {
            v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '').slice(0, 2);
        }
        return v;
    }

    // Valor numérico de un campo de moneda (ej. "$1,234.50" -> 1234.5)
    function moneyValue(id) {
        const n = parseFloat(cleanMoney(document.getElementById(id).value));
        return isNaN(n) ? 0 : Math.round(n * 100) / 100;
    }

    function formatMoney(n) {
        return '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    // Formato regional sin símbolo (ej. 45000.5 -> "45,000.5")
    function formatDecimal(n) {
        return Number(n).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }

    // Campos .asefi-money ($1,234.56) y .asefi-decimal (1,234.5)
    function initMoneyInputs() {
        const configs = [
            { selector: 'input.asefi-money', format: formatMoney },
            { selector: 'input.asefi-decimal', format: formatDecimal },
        ];
        configs.forEach(({ selector, format }) => {
            document.querySelectorAll(selector).forEach(input => {
                // Mientras escribe: solo números y punto decimal
                input.addEventListener('input', () => {
                    input.value = cleanMoney(input.value);
                });
                // Al entrar al campo: quitar formato para editar
                input.addEventListener('focus', () => {
                    input.value = cleanMoney(input.value);
                });
                // Al salir del campo: aplicar formato regional
                input.addEventListener('blur', () => {
                    const v = cleanMoney(input.value);
                    input.value = (v === '' || v === '.') ? '' : format(parseFloat(v));
                });
            });
        });
    }

    // Marca de tiempo en el campo readonly fechaRegistro
    function updateTimestamp() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');

        const formatted = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
        const fechaInput = document.getElementById('fechaRegistro');
        if (fechaInput) {
            fechaInput.value = formatted;
            fechaInput.defaultValue = formatted;
        }
    }

    // Muestra mensajes de alerta en pantalla
    function showAlert(text, isError = true) {
        const box = document.getElementById('alertBox');
        const icon = document.getElementById('alertIcon');
        const msg = document.getElementById('alertText');
        if (!box || !icon || !msg) return;

        if (isError) {
            box.className = 'mb-6 p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm shadow-sm flex items-center justify-between';
            icon.className = 'fa-solid fa-circle-exclamation text-red-600 text-lg';
        } else {
            box.className = 'mb-6 p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm shadow-sm flex items-center justify-between';
            icon.className = 'fa-solid fa-circle-check text-emerald-600 text-lg';
        }

        msg.textContent = text;
        box.classList.remove('hidden');
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Cierra la caja de alertas
    function closeAlert() {
        const box = document.getElementById('alertBox');
        if (box) box.classList.add('hidden');
    }

    // Manejo y validación del formulario
    async function handleSubmit(e) {
        e.preventDefault();
        closeAlert();

        // Validar que se haya configurado la URL de Apps Script
        if (!WEB_APP_URL || WEB_APP_URL.trim() === "" || WEB_APP_URL.includes("TU_SCRIPT_ID_AQUI")) {
            showAlert('Falta configurar la URL de Google Apps Script en la variable WEB_APP_URL dentro de app.js');
            return;
        }

        // Lista de los 24 campos obligatorios del formulario
        const requiredFields = [
            'correo', 'nombreAcreditado', 'sucursalCredito', 'numCuenta',
            'numCredito', 'fechaInicioCredito', 'saldoCapital', 'interesOrdinario',
            'moratorio', 'cuotasPagadas', 'cuotasAtraso', 'diasAtraso',
            'tipoBien', 'numSerie', 'marca', 'modelo', 'color', 'tipoUnidad',
            'kilometraje', 'numPlaca', 'lugarResguardo', 'razonAdjudicacion',
            'nombreVendedor', 'elaboro',
            'valorAdjudicacion', 'cotizacion', 'flete', 'comision', 'precioVenta'
        ];

        let missing = false;
        requiredFields.forEach(id => {
            const el = document.getElementById(id);
            if (!el || !el.value.trim()) {
                if (el) el.classList.add('border-red-500');
                missing = true;
            } else {
                el.classList.remove('border-red-500');
            }
        });

        // Si el Lugar de Resguardo es "Otro", el texto es obligatorio
        const otroEl = document.getElementById('lugarResguardoOtro');
        if (otroEl.required && !otroEl.value.trim()) {
            otroEl.classList.add('border-red-500');
            missing = true;
        } else {
            otroEl.classList.remove('border-red-500');
        }

        if (missing) {
            showAlert('Por favor complete todos los campos obligatorios marcados con asterisco (*).');
            return;
        }

        // Construcción del objeto de datos
        const payload = {
            fechaRegistro: document.getElementById('fechaRegistro').value,
            correo: document.getElementById('correo').value,
            nombreAcreditado: document.getElementById('nombreAcreditado').value,
            fechaInicioCredito: document.getElementById('fechaInicioCredito').value,
            numCuenta: document.getElementById('numCuenta').value,
            numCredito: document.getElementById('numCredito').value,
            cuotasPagadas: document.getElementById('cuotasPagadas').value,
            cuotasAtraso: document.getElementById('cuotasAtraso').value,
            diasAtraso: document.getElementById('diasAtraso').value,
            tipoBien: document.getElementById('tipoBien').value,
            numSerie: document.getElementById('numSerie').value,
            marca: document.getElementById('marca').value,
            modelo: parseInt(document.getElementById('modelo').value, 10),
            color: document.getElementById('color').value,
            tipoUnidad: document.getElementById('tipoUnidad').value,
            kilometraje: moneyValue('kilometraje'),
            valorAdjudicacion: moneyValue('valorAdjudicacion'),
            cotizacion: moneyValue('cotizacion'),
            flete: moneyValue('flete'),
            comision: moneyValue('comision'),
            totalAdjudicacion: calcularTotal(),
            precioVenta: moneyValue('precioVenta'),
            razonAdjudicacion: document.getElementById('razonAdjudicacion').value,
            lugarResguardo: valorLugarResguardo(),
            sucursalCredito: document.getElementById('sucursalCredito').value,
            saldoCapital: moneyValue('saldoCapital'),
            interesOrdinario: moneyValue('interesOrdinario'),
            moratorio: moneyValue('moratorio'),
            numPlaca: document.getElementById('numPlaca').value,
            nombreVendedor: document.getElementById('nombreVendedor').value,
            elaboro: document.getElementById('elaboro').value
        };

        // Estado visual de carga del botón
        const submitBtn = document.querySelector('button[type="submit"]');
        const origText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-xs"></i><span>Guardando...</span>';

        try {
            await fetch(WEB_APP_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            });

            // Cargar información en el Modal Comprobante
            document.getElementById('modalFecha').textContent = payload.fechaRegistro;
            document.getElementById('resAcreditado').textContent = payload.nombreAcreditado;
            document.getElementById('resCredito').textContent = `${payload.numCredito} (Cuenta: ${payload.numCuenta})`;
            document.getElementById('resBien').textContent = `${payload.tipoBien} - ${payload.marca} ${payload.modelo} (${payload.color})`;
            document.getElementById('resSeriePlaca').textContent = `Serie: ${payload.numSerie} | Placa: ${payload.numPlaca}`;
            document.getElementById('resSaldo').textContent = formatMoney(payload.saldoCapital);
            document.getElementById('resResguardo').textContent = payload.lugarResguardo;
            document.getElementById('resElaboro').textContent = payload.elaboro;

            // Mostrar el modal
            document.getElementById('receiptModal').classList.remove('hidden');
        } catch (error) {
            showAlert('Ocurrió un error al registrar la adjudicación. Verifique su conexión.');
            console.error(error);
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origText;
        }
    }

    // Cierra el modal de comprobante
    function closeModal() {
        document.getElementById('receiptModal').classList.add('hidden');
    }

    // Resetea el formulario
    function resetForm() {
        const form = document.getElementById('adjudicacionForm');
        if (form) form.reset();

        closeAlert();
        updateTimestamp();
        sincronizarValorAdjudicacion();
        calcularComision();
        toggleLugarResguardoOtro();
        document.querySelectorAll('.border-red-500').forEach(el => el.classList.remove('border-red-500'));
    }

    return {
        init,
        handleSubmit,
        closeModal,
        resetForm,
        closeAlert
    };
})();

window.onload = function () {
    AsefiApp.init();
};






