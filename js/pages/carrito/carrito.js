(() => {
  const CART_STORAGE_KEY = "carrito";
  const CHECKOUT_DRAFT_KEY = "checkoutFase1";
  const ORDERS_STORAGE_KEY = "ag_pedidos";

  const COSTO_ENVIO_CENTAVOS = 9900; // $99.00 MXN
  const UMBRAL_ENVIO_GRATIS_CENTAVOS = 50000; // $500.00 MXN
  const ZONA_HORARIA_MX = "America/Mexico_City";
  const CLABE_BBVA = "012180015142786486";
  const DIAS_ANTICIPACION_MINIMA = 3;

  const METODOS_PAGO_DB = [
    { id: "5", nombre: "Efectivo" },
    { id: "4", nombre: "PayPal" },
    { id: "1", nombre: "Tarjeta de crédito" },
    { id: "2", nombre: "Tarjeta de débito" },
    { id: "3", nombre: "Transferencia bancaria" },
  ];

  const MAPA_LEGACY_FASE1 = {
    efectivo: "5",
    paypal: "4",
    tarjeta_credito: "1",
    tarjeta_debito: "2",
    transferencia: "3",
  };

  const HORARIOS_ENTREGA = [
    "09:00–10:00",
    "10:00–11:00",
    "11:00–12:00",
    "12:00–13:00",
    "13:00–14:00",
    "14:00–15:00",
    "15:00–16:00",
    "16:00–17:00",
    "17:00–18:00",
    "18:00–19:00",
    "19:00–20:00",
    "20:00–21:00",
  ];

  let dom = {};
  let totalesActuales = {
    totalUnidades: 0,
    subtotalCentavos: 0,
    descuentoCentavos: 0,
    envioCentavos: 0,
    totalCentavos: 0,
  };

  /* ================= MONEDA Y ALMACENAMIENTO ================= */

  function aCentavos(valor) {
    if (typeof valor === "number" && Number.isFinite(valor)) {
      return Math.round(valor * 100);
    }
    const limpio = String(valor ?? "0")
      .replace(/MXN/gi, "")
      .replace(/[^0-9.,-]/g, "")
      .replace(/,/g, "");
    const numero = Number.parseFloat(limpio);
    return Number.isFinite(numero) ? Math.round(numero * 100) : 0;
  }

  function formatearMXN(centavos) {
    const entero = Math.round(Number(centavos) || 0);
    const signo = entero < 0 ? "-" : "";
    const abs = Math.abs(entero);
    const pesos = Math.floor(abs / 100);
    const dec = String(abs % 100).padStart(2, "0");
    return `${signo}$${pesos.toLocaleString("es-MX")}.${dec} MXN`;
  }

  function generarReferenciaEfectivo(totalCentavos) {
    const centavosEnteros = Math.max(0, Math.round(Number(totalCentavos) || 0));
    const monto9 = String(centavosEnteros).padStart(9, "0").slice(-9);
    return `AJOXGRU${monto9}`;
  }

  function normalizarItem(raw, idx) {
    if (!raw || typeof raw !== "object") return null;
    const nombre = String(raw.nombre ?? raw.productName ?? raw.name ?? "").trim();
    if (!nombre) return null;

    const precioCentavos = Number.isInteger(raw.precioCentavos)
      ? raw.precioCentavos
      : aCentavos(raw.precio ?? raw.price ?? 0);

    return {
      id: String(raw.id ?? raw.productId ?? `item-${idx}`),
      nombre,
      descripcion: String(raw.descripcion ?? raw.description ?? "").trim(),
      categoria: String(raw.categoria ?? raw.category ?? "").trim(),
      imagen: String(raw.imagen ?? raw.img ?? "./assets/productos/cuaderno.jpg").trim(),
      precioCentavos,
      cantidad: Math.max(1, Math.min(99, Math.floor(Number(raw.cantidad ?? raw.quantity ?? 1) || 1))),
    };
  }

  function obtenerCarrito() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizarItem).filter(Boolean);
    } catch {
      return [];
    }
  }

  function guardarCarrito(items) {
    const limpios = Array.isArray(items) ? items.map(normalizarItem).filter(Boolean) : [];
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(limpios));
    const totalUnidades = limpios.reduce((acc, item) => acc + item.cantidad, 0);
    window.dispatchEvent(
      new CustomEvent("carritoActualizado", { detail: { items: limpios, totalUnidades } })
    );
    return limpios;
  }

  function actualizarCantidadProducto(id, delta) {
    const carrito = obtenerCarrito();
    const idx = carrito.findIndex((item) => item.id === String(id));
    if (idx === -1) return { eliminado: false };
    const nuevaCantidad = carrito[idx].cantidad + delta;
    let eliminado = false;
    if (nuevaCantidad <= 0) {
      carrito.splice(idx, 1);
      eliminado = true;
    } else {
      carrito[idx].cantidad = Math.min(99, nuevaCantidad);
    }
    guardarCarrito(carrito);
    return { eliminado };
  }

  function eliminarDelCarrito(id) {
    guardarCarrito(obtenerCarrito().filter((item) => item.id !== String(id)));
  }

  function vaciarCarrito() {
    guardarCarrito([]);
  }

  function calcularTotales(items, descuentoCentavos = 0) {
    const subtotalCentavos = items.reduce(
      (acc, item) => acc + item.precioCentavos * item.cantidad,
      0
    );
    const descuentoAplicado = Math.min(
      subtotalCentavos,
      Math.max(0, Math.round(Number(descuentoCentavos) || 0))
    );
    const baseEnvio = subtotalCentavos - descuentoAplicado;
    const envioCentavos =
      items.length === 0
        ? 0
        : baseEnvio >= UMBRAL_ENVIO_GRATIS_CENTAVOS
          ? 0
          : COSTO_ENVIO_CENTAVOS;
    return {
      totalUnidades: items.reduce((acc, item) => acc + item.cantidad, 0),
      subtotalCentavos,
      descuentoCentavos: descuentoAplicado,
      envioCentavos,
      totalCentavos: Math.max(0, baseEnvio + envioCentavos),
    };
  }

  function obtenerBorradorCheckout() {
    try {
      const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function guardarBorradorCheckout(borrador) {
    localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(borrador));
  }

  function limpiarBorradorCheckout() {
    localStorage.removeItem(CHECKOUT_DRAFT_KEY);
  }

  function obtenerPedidos() {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function guardarPedido(pedidoNoSensible) {
    const pedidos = obtenerPedidos();
    pedidos.unshift(pedidoNoSensible);
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(pedidos));
  }

  /* ================= UTILIDADES DE INTERFAZ ================= */

  function escaparHTML(texto) {
    return String(texto ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function mostrarToast(mensaje) {
    if (!dom.toastEl || !dom.toastMensaje || typeof window.bootstrap === "undefined") return;
    dom.toastMensaje.textContent = mensaje;
    window.bootstrap.Toast.getOrCreateInstance(dom.toastEl, { delay: 2500 }).show();
  }

  function mostrarAlerta(tipo, mensaje) {
    if (!dom.alertaCheckout) return;
    if (!mensaje) {
      dom.alertaCheckout.className = "alerta-checkout small rounded-3 p-2 px-3 mb-3 d-none";
      dom.alertaCheckout.textContent = "";
      return;
    }
    dom.alertaCheckout.className = `alerta-checkout small rounded-3 p-2 px-3 mb-3 ${
      tipo === "ok" ? "alerta-ok" : "alerta-error"
    }`;
    dom.alertaCheckout.textContent = mensaje;
  }

  function marcarCampo(input, valido, mensajeError = "") {
    if (!input) return Boolean(valido);
    input.classList.toggle("is-valid", Boolean(valido));
    input.classList.toggle("is-invalid", !valido);
    const feedback = document.getElementById(`error-${input.id}`);
    if (feedback && mensajeError) feedback.textContent = mensajeError;
    return Boolean(valido);
  }

  function normalizarIdMetodoPago(id) {
    const valor = String(id ?? "").trim();
    if (METODOS_PAGO_DB.some((m) => m.id === valor)) return valor;
    return MAPA_LEGACY_FASE1[valor] || "";
  }

  function obtenerMetodoPagoPorId(id) {
    const idNorm = normalizarIdMetodoPago(id);
    return METODOS_PAGO_DB.find((m) => m.id === idNorm) || null;
  }

  async function copiarTexto(texto, etiqueta) {
    try {
      await navigator.clipboard.writeText(texto);
      mostrarToast(`${etiqueta} copiada al portapapeles.`);
    } catch {
      const temp = document.createElement("textarea");
      temp.value = texto;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      document.body.removeChild(temp);
      mostrarToast(`${etiqueta} copiada al portapapeles.`);
    }
  }

  /* ================= FECHAS (AMERICA/MEXICO_CITY) ================= */

  function obtenerHoyMexicoISO() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONA_HORARIA_MX,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function obtenerMesAnioMexico() {
    const partes = new Intl.DateTimeFormat("en-US", {
      timeZone: ZONA_HORARIA_MX,
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    return {
      year: Number(partes.find((p) => p.type === "year")?.value),
      month: Number(partes.find((p) => p.type === "month")?.value),
    };
  }

  function sumarDiasISO(fechaISO, dias) {
    const [anio, mes, dia] = fechaISO.split("-").map(Number);
    const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia + dias));
    const y = fechaUTC.getUTCFullYear();
    const m = String(fechaUTC.getUTCMonth() + 1).padStart(2, "0");
    const d = String(fechaUTC.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function obtenerFechaMinimaEntregaISO() {
    return sumarDiasISO(obtenerHoyMexicoISO(), DIAS_ANTICIPACION_MINIMA);
  }

  function formatearFechaLargaES(fechaISO) {
    const [anio, mes, dia] = fechaISO.split("-").map(Number);
    const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia, 12, 0, 0));
    return new Intl.DateTimeFormat("es-MX", {
      timeZone: ZONA_HORARIA_MX,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(fechaUTC);
  }

  function inicializarProgramacionEntrega() {
    const fechaMinima = obtenerFechaMinimaEntregaISO();
    dom.entregaFecha.min = fechaMinima;
    dom.ayudaFechaMinima.textContent = `Primera fecha disponible: ${formatearFechaLargaES(fechaMinima)}.`;
    dom.entregaHorario.innerHTML =
      '<option value="">Selecciona un horario</option>' +
      HORARIOS_ENTREGA.map(
        (h) => `<option value="${h}">${h} h (hora del centro de México)</option>`
      ).join("");
  }

  /* ================= MÉTODOS DE PAGO ================= */

  function detectarMarcaTarjeta(soloDigitos) {
    if (!soloDigitos) return null;
    if (/^4/.test(soloDigitos)) {
      return { codigo: "visa", nombre: "VISA", longitud: 16, cvvLongitud: 3 };
    }
    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(soloDigitos)) {
      return { codigo: "mastercard", nombre: "Mastercard", longitud: 16, cvvLongitud: 3 };
    }
    if (/^3[47]/.test(soloDigitos)) {
      return { codigo: "amex", nombre: "AMEX", longitud: 15, cvvLongitud: 4 };
    }
    return null;
  }

  function formatearNumeroTarjeta(digitos, marca) {
    if (marca?.codigo === "amex") {
      return [digitos.slice(0, 4), digitos.slice(4, 10), digitos.slice(10, 15)]
        .filter(Boolean)
        .join(" ");
    }
    return digitos.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  }

  function validarNombreCompleto(valor) {
    const limpio = String(valor ?? "").trim();
    if (limpio.length < 3 || /^\d+$/.test(limpio)) return false;
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/.test(limpio)) return false;
    const palabras = limpio.split(/\s+/).filter(Boolean);
    return palabras.length >= 2 && palabras.every((p) => p.length >= 2);
  }

  function validarVencimientoMMAA(valor) {
    const match = /^(\d{2})\/(\d{2})$/.exec(String(valor ?? "").trim());
    if (!match) return { valido: false, mensaje: "Usa el formato MM/AA (ejemplo: 08/28)." };
    const mes = Number(match[1]);
    const anio = 2000 + Number(match[2]);
    if (mes < 1 || mes > 12) return { valido: false, mensaje: "El mes debe estar entre 01 y 12." };
    const actual = obtenerMesAnioMexico();
    if (anio < actual.year || (anio === actual.year && mes < actual.month)) {
      return { valido: false, mensaje: "La fecha de vencimiento está vencida." };
    }
    return { valido: true, mensaje: "" };
  }

  function validarReferencia8Digitos(valor) {
    return /^\d{8}$/.test(String(valor ?? "").trim());
  }

  function mostrarErrorInline(idElemento, mensaje) {
    const el = document.getElementById(idElemento);
    if (!el) return;
    el.textContent = mensaje;
    el.classList.toggle("d-none", !mensaje);
  }

  function actualizarChipsMarca(marca) {
    const bVisa = document.getElementById("badge-visa");
    const bMc = document.getElementById("badge-mastercard");
    const bAmex = document.getElementById("badge-amex");
    const texto = document.getElementById("marca-detectada-texto");
    if (!bVisa || !bMc || !bAmex || !texto) return;

    bVisa.className = `brand-chip${marca?.codigo === "visa" ? " active-visa" : ""}`;
    bMc.className = `brand-chip${marca?.codigo === "mastercard" ? " active-mastercard" : ""}`;
    bAmex.className = `brand-chip${marca?.codigo === "amex" ? " active-amex" : ""}`;

    texto.textContent = marca
      ? `Marca detectada: ${marca.nombre} (${marca.longitud} dígitos · CVV de ${marca.cvvLongitud} dígitos).`
      : "Aceptamos VISA (16 dígitos), Mastercard (16 dígitos) y AMEX (15 dígitos).";
  }

  function actualizarMontosPanelPago() {
    if (!dom.contenedorPago) return;
    const montoTexto = formatearMXN(totalesActuales.totalCentavos);
    const refOxxo = generarReferenciaEfectivo(totalesActuales.totalCentavos);

    dom.contenedorPago.querySelectorAll("[data-monto-pago]").forEach((el) => {
      el.textContent = montoTexto;
    });
    const refEl = dom.contenedorPago.querySelector("#oxxo-referencia-generada");
    if (refEl) refEl.textContent = refOxxo;
    const btnCopiar = dom.contenedorPago.querySelector("#btn-copiar-oxxo");
    if (btnCopiar) btnCopiar.dataset.copyValue = refOxxo;
  }

  function renderizarPanelMetodoPago(metodoId) {
    const idNorm = normalizarIdMetodoPago(metodoId);
    if (!idNorm) {
      dom.contenedorPago.classList.add("d-none");
      dom.contenedorPago.innerHTML = "";
      actualizarEstadoBotonFinalizar();
      return;
    }

    const montoTexto = formatearMXN(totalesActuales.totalCentavos);
    let html = "";

    if (idNorm === "5") {
      const refTienda = generarReferenciaEfectivo(totalesActuales.totalCentavos);
      html = `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="oxxo-badge">EN EFECTIVO · OXXO</span>
          <span class="small fw-bold text-coral" data-monto-pago>${montoTexto}</span>
        </div>
        <div class="referencia-box mb-3">
          <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap">
            <div>
              <small class="text-muted d-block">Referencia generada por Ajolote &amp; Grulla (16 caracteres):</small>
              <span id="oxxo-referencia-generada" class="referencia-codigo">${refTienda}</span>
            </div>
            <button type="button" id="btn-copiar-oxxo" class="btn-copiar" data-copy-value="${refTienda}" data-copy-label="Referencia de pago">
              <i class="bi bi-clipboard me-1"></i>Copiar
            </button>
          </div>
        </div>
        <ol class="small text-muted ps-3 mb-3">
          <li>Presenta la referencia <strong>Ajolote &amp; Grulla</strong> en caja de cualquier tienda OXXO.</li>
          <li>Realiza el depósito por el importe exacto de <strong data-monto-pago>${montoTexto}</strong>.</li>
          <li>Captura abajo la <strong>referencia de depósito OXXO de 8 dígitos</strong> de tu comprobante (distinta a AJOXGRU).</li>
        </ol>
        <div>
          <label for="pago-ref-oxxo" class="form-label small fw-semibold mb-1">
            Referencia de depósito OXXO (8 dígitos numéricos) *
          </label>
          <input type="text" id="pago-ref-oxxo" class="form-control form-control-sm" inputmode="numeric" maxlength="8" placeholder="Ej. 48291035" autocomplete="off" required />
          <div id="error-pago-ref-oxxo" class="invalid-feedback">
            Ingresa exactamente 8 dígitos numéricos de tu depósito OXXO.
          </div>
          <small class="text-muted d-block mt-1">Flujo de pago simulado con fines demostrativos.</small>
        </div>
      `;
    } else if (idNorm === "4") {
      html = `
        <div class="paypal-banner mb-3">
          <span class="paypal-wordmark"><i class="bi bi-paypal me-1"></i>Pay<span>Pal</span></span>
          <span class="small fw-semibold">Pago rápido simulado</span>
        </div>
        <div class="d-flex justify-content-between align-items-center mb-2 small">
          <span class="fw-semibold">Método: PayPal</span>
          <span class="fw-bold text-coral" data-monto-pago>${montoTexto}</span>
        </div>
        <div class="paypal-divider mb-3"><span>Confirmación por referencia</span></div>
        <p class="small text-muted mb-3">
          Autoriza el pago simulado por <strong data-monto-pago>${montoTexto}</strong> y registra el código
          de referencia de 8 dígitos numéricos. Nunca solicitamos contraseñas de PayPal.
        </p>
        <div>
          <label for="pago-ref-paypal" class="form-label small fw-semibold mb-1">
            Referencia PayPal (8 dígitos numéricos) *
          </label>
          <input type="text" id="pago-ref-paypal" class="form-control form-control-sm" inputmode="numeric" maxlength="8" placeholder="Ej. 73910482" autocomplete="off" required />
          <div id="error-pago-ref-paypal" class="invalid-feedback">
            La referencia de PayPal debe tener exactamente 8 dígitos numéricos.
          </div>
          <small class="text-muted d-block mt-1">Simulación de pago: no se procesan cargos reales.</small>
        </div>
      `;
    } else if (idNorm === "1" || idNorm === "2") {
      const titulo = idNorm === "1" ? "Tarjeta de crédito" : "Tarjeta de débito";
      html = `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="small fw-bold"><i class="bi bi-credit-card me-1 text-coral"></i>${titulo}</span>
          <span class="small fw-bold text-coral" data-monto-pago>${montoTexto}</span>
        </div>
        <label class="form-label small fw-semibold mb-1">Información de la tarjeta *</label>
        <div id="card-group-box" class="card-group-box mb-2">
          <div class="card-group-row">
            <input type="text" id="pago-tarjeta-numero" class="card-input-clean" inputmode="numeric" maxlength="19" placeholder="1234 1234 1234 1234" aria-label="Número de tarjeta" autocomplete="off" />
            <div class="card-brands-bar" aria-label="Marcas compatibles">
              <span id="badge-visa" class="brand-chip">VISA</span>
              <span id="badge-mastercard" class="brand-chip">MC</span>
              <span id="badge-amex" class="brand-chip">AMEX</span>
            </div>
          </div>
          <div class="card-group-row card-group-split">
            <div>
              <input type="text" id="pago-tarjeta-vencimiento" class="card-input-clean" inputmode="numeric" maxlength="5" placeholder="MM/AA" aria-label="Fecha de vencimiento MM/AA" autocomplete="off" />
            </div>
            <div>
              <input type="password" id="pago-tarjeta-cvv" class="card-input-clean" inputmode="numeric" maxlength="4" placeholder="CVV (3 dígitos)" aria-label="Código de seguridad CVV" autocomplete="off" />
            </div>
          </div>
        </div>
        <div id="error-pago-tarjeta-numero" class="small text-danger mb-1 d-none"></div>
        <div id="error-pago-tarjeta-vencimiento" class="small text-danger mb-1 d-none"></div>
        <div id="error-pago-tarjeta-cvv" class="small text-danger mb-2 d-none"></div>
        <small id="marca-detectada-texto" class="text-muted d-block mb-3">
          Aceptamos VISA (16 dígitos), Mastercard (16 dígitos) y AMEX (15 dígitos).
        </small>
        <div class="mb-2">
          <label for="pago-tarjeta-titular" class="form-label small fw-semibold mb-1">
            Nombre completo del titular *
          </label>
          <input type="text" id="pago-tarjeta-titular" class="form-control form-control-sm" maxlength="100" placeholder="Como aparece en la tarjeta" autocomplete="off" required />
          <div id="error-pago-tarjeta-titular" class="invalid-feedback">
            Ingresa el nombre y apellido completos del titular (sin números).
          </div>
        </div>
        <small class="text-muted d-block">
          <i class="bi bi-lock-fill me-1"></i>Simulación segura: los datos bancarios solo validan formato y nunca se almacenan.
        </small>
      `;
    } else if (idNorm === "3") {
      html = `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="bbva-badge">BBVA · SPEI</span>
          <span class="small fw-bold text-coral" data-monto-pago>${montoTexto}</span>
        </div>
        <div class="referencia-box mb-3">
          <div class="small mb-1"><strong>Banco:</strong> BBVA</div>
          <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap">
            <div>
              <small class="text-muted d-block">Número de cuenta / CLABE:</small>
              <span class="referencia-codigo">${CLABE_BBVA}</span>
            </div>
            <button type="button" id="btn-copiar-clabe" class="btn-copiar" data-copy-value="${CLABE_BBVA}" data-copy-label="CLABE BBVA">
              <i class="bi bi-clipboard me-1"></i>Copiar
            </button>
          </div>
        </div>
        <p class="small text-muted mb-3">
          Realiza una transferencia bancaria a la cuenta <strong>BBVA</strong> por el importe exacto de
          <strong data-monto-pago>${montoTexto}</strong> y registra tu referencia abajo.
        </p>
        <div>
          <label for="pago-ref-transferencia" class="form-label small fw-semibold mb-1">
            Ingresar la referencia
          </label>
          <input type="text" id="pago-ref-transferencia" class="form-control form-control-sm" inputmode="numeric" maxlength="8" placeholder="8 dígitos numéricos" autocomplete="off" required />
          <div id="error-pago-ref-transferencia" class="invalid-feedback">
            La referencia debe contener exactamente 8 dígitos numéricos.
          </div>
          <small class="text-muted d-block mt-1">
            Simulación demostrativa: no se verifica el depósito bancario en tiempo real.
          </small>
        </div>
      `;
    }

    dom.contenedorPago.innerHTML = html;
    dom.contenedorPago.classList.remove("d-none");
    vincularEventosPanelPago(idNorm);
    actualizarEstadoBotonFinalizar();
  }

  function vincularEventosPanelPago(idNorm) {
    const btnCopiar = dom.contenedorPago.querySelector(".btn-copiar");
    if (btnCopiar) {
      btnCopiar.addEventListener("click", () => {
        copiarTexto(btnCopiar.dataset.copyValue, btnCopiar.dataset.copyLabel);
      });
    }

    if (idNorm === "5" || idNorm === "4" || idNorm === "3") {
      const inputRef = dom.contenedorPago.querySelector("input[type='text']");
      if (inputRef) {
        inputRef.addEventListener("input", () => {
          inputRef.value = inputRef.value.replace(/\D/g, "").slice(0, 8);
          validarPanelMetodoPago(idNorm, true);
          actualizarEstadoBotonFinalizar();
        });
        inputRef.addEventListener("blur", () => validarPanelMetodoPago(idNorm, true));
      }
      return;
    }

    if (idNorm === "1" || idNorm === "2") {
      const inputNum = document.getElementById("pago-tarjeta-numero");
      const inputVen = document.getElementById("pago-tarjeta-vencimiento");
      const inputCvv = document.getElementById("pago-tarjeta-cvv");
      const inputTitular = document.getElementById("pago-tarjeta-titular");

      inputNum.addEventListener("input", () => {
        const soloDigitos = inputNum.value.replace(/\D/g, "");
        const marca = detectarMarcaTarjeta(soloDigitos);
        const maxLen = marca ? marca.longitud : 16;
        inputNum.value = formatearNumeroTarjeta(soloDigitos.slice(0, maxLen), marca);
        actualizarChipsMarca(marca);

        if (marca) {
          inputCvv.maxLength = marca.cvvLongitud;
          inputCvv.placeholder = `CVV (${marca.cvvLongitud} dígitos)`;
          if (inputCvv.value.length > marca.cvvLongitud) {
            inputCvv.value = inputCvv.value.slice(0, marca.cvvLongitud);
          }
        } else {
          inputCvv.maxLength = 4;
          inputCvv.placeholder = "CVV (3 dígitos)";
        }

        validarCamposTarjeta(true);
        actualizarEstadoBotonFinalizar();
      });

      inputVen.addEventListener("input", () => {
        const soloDigitos = inputVen.value.replace(/\D/g, "").slice(0, 4);
        inputVen.value =
          soloDigitos.length >= 3
            ? `${soloDigitos.slice(0, 2)}/${soloDigitos.slice(2)}`
            : soloDigitos;
        validarCamposTarjeta(true);
        actualizarEstadoBotonFinalizar();
      });

      inputCvv.addEventListener("input", () => {
        const marca = detectarMarcaTarjeta(inputNum.value.replace(/\D/g, ""));
        const maxCvv = marca ? marca.cvvLongitud : 4;
        inputCvv.value = inputCvv.value.replace(/\D/g, "").slice(0, maxCvv);
        validarCamposTarjeta(true);
        actualizarEstadoBotonFinalizar();
      });

      inputTitular.addEventListener("input", () => {
        validarCamposTarjeta(true);
        actualizarEstadoBotonFinalizar();
      });
    }
  }

  function validarCamposTarjeta(mostrarErrores = false) {
    const inputNum = document.getElementById("pago-tarjeta-numero");
    const inputVen = document.getElementById("pago-tarjeta-vencimiento");
    const inputCvv = document.getElementById("pago-tarjeta-cvv");
    const inputTitular = document.getElementById("pago-tarjeta-titular");
    const groupBox = document.getElementById("card-group-box");
    if (!inputNum || !inputVen || !inputCvv || !inputTitular) return false;

    const digitos = inputNum.value.replace(/\D/g, "");
    const marca = detectarMarcaTarjeta(digitos);

    let numValido = false;
    let msgNum = "";
    if (digitos.length === 0) msgNum = "Ingresa el número de tarjeta.";
    else if (!marca) msgNum = "Marca no reconocida. Usa VISA, Mastercard o AMEX.";
    else if (digitos.length !== marca.longitud) {
      msgNum = `Las tarjetas ${marca.nombre} requieren exactamente ${marca.longitud} dígitos.`;
    } else numValido = true;

    const resVen = validarVencimientoMMAA(inputVen.value);
    const cvvLen = marca ? marca.cvvLongitud : 3;
    const cvvValido = new RegExp(`^\\d{${cvvLen}}$`).test(inputCvv.value.trim());
    const msgCvv = cvvValido ? "" : `El CVV requiere exactamente ${cvvLen} dígitos numéricos.`;
    const titularValido = validarNombreCompleto(inputTitular.value);

    if (mostrarErrores) {
      mostrarErrorInline("error-pago-tarjeta-numero", numValido ? "" : msgNum);
      mostrarErrorInline("error-pago-tarjeta-vencimiento", resVen.valido ? "" : resVen.mensaje);
      mostrarErrorInline("error-pago-tarjeta-cvv", msgCvv);

      if (groupBox) {
        const grupoValido = numValido && resVen.valido && cvvValido;
        groupBox.classList.toggle("card-group-valid", grupoValido);
        groupBox.classList.toggle("card-group-invalid", !grupoValido);
      }

      marcarCampo(
        inputTitular,
        titularValido,
        "Ingresa nombre y apellido completos del titular (sin números)."
      );
    }

    return numValido && resVen.valido && cvvValido && titularValido;
  }

  function validarPanelMetodoPago(metodoId, mostrarErrores = false) {
    const idNorm = normalizarIdMetodoPago(metodoId);
    if (!idNorm) return false;

    if (idNorm === "5" || idNorm === "4" || idNorm === "3") {
      const mapa = {
        5: { id: "pago-ref-oxxo", vacio: "La referencia de depósito OXXO es obligatoria." },
        4: { id: "pago-ref-paypal", vacio: "La referencia de PayPal es obligatoria." },
        3: { id: "pago-ref-transferencia", vacio: "Debes ingresar la referencia de tu transferencia." },
      };
      const cfg = mapa[idNorm];
      const input = document.getElementById(cfg.id);
      const valor = input?.value.trim() ?? "";
      const valido = validarReferencia8Digitos(valor);
      if (mostrarErrores && input) {
        const msg = !valor
          ? cfg.vacio
          : `Ingresaste ${valor.length} dígitos; deben ser exactamente 8 números.`;
        marcarCampo(input, valido, msg);
      }
      return valido;
    }

    if (idNorm === "1" || idNorm === "2") return validarCamposTarjeta(mostrarErrores);
    return false;
  }

  function limpiarCamposSensiblesPago() {
    [
      "pago-tarjeta-numero",
      "pago-tarjeta-vencimiento",
      "pago-tarjeta-cvv",
      "pago-tarjeta-titular",
      "pago-ref-oxxo",
      "pago-ref-paypal",
      "pago-ref-transferencia",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
  }

  /* ================= RENDERIZADO DEL CARRITO ================= */

  function renderizarCarrito() {
    if (!dom.pantallaConfirmacion.classList.contains("d-none")) return;

    const carrito = obtenerCarrito();
    totalesActuales = calcularTotales(carrito, 0);

    if (carrito.length === 0) {
      dom.vacio.classList.remove("d-none");
      dom.contenido.classList.add("d-none");
      dom.totalArticulos.textContent = "0";
      return;
    }

    dom.vacio.classList.add("d-none");
    dom.contenido.classList.remove("d-none");

    dom.totalArticulos.textContent = String(totalesActuales.totalUnidades);
    dom.subtotal.textContent = formatearMXN(totalesActuales.subtotalCentavos);
    dom.envio.textContent =
      totalesActuales.envioCentavos === 0 ? "Gratis" : formatearMXN(totalesActuales.envioCentavos);

    if (totalesActuales.descuentoCentavos > 0) {
      dom.filaDescuento.classList.remove("d-none");
      dom.descuento.textContent = `-${formatearMXN(totalesActuales.descuentoCentavos)}`;
    } else {
      dom.filaDescuento.classList.add("d-none");
    }

    dom.total.textContent = formatearMXN(totalesActuales.totalCentavos);

    if (totalesActuales.envioCentavos === 0) {
      dom.avisoEnvio.innerHTML =
        '<i class="bi bi-truck me-1"></i>¡Felicidades! Tu pedido incluye <strong>envío gratis</strong>.';
    } else {
      const faltante = UMBRAL_ENVIO_GRATIS_CENTAVOS - totalesActuales.subtotalCentavos;
      dom.avisoEnvio.innerHTML = `<i class="bi bi-truck me-1"></i>Agrega <strong>${formatearMXN(faltante)}</strong> más para obtener envío gratis.`;
    }

    dom.lista.innerHTML = carrito
      .map((item) => {
        const subtotalItem = item.precioCentavos * item.cantidad;
        return `
          <article class="carrito-item" data-id="${escaparHTML(item.id)}">
            <img
              src="${escaparHTML(item.imagen)}"
              alt="${escaparHTML(item.nombre)}"
              class="carrito-item-img"
              onerror="this.src='./assets/productos/cuaderno.jpg'"
            />
            <div>
              ${item.categoria ? `<span class="carrito-item-badge">${escaparHTML(item.categoria)}</span>` : ""}
              <h3 class="carrito-item-titulo">${escaparHTML(item.nombre)}</h3>
              ${item.descripcion ? `<p class="carrito-item-desc">${escaparHTML(item.descripcion)}</p>` : ""}
              <p class="carrito-item-precio mb-0">
                Precio unitario: <strong>${formatearMXN(item.precioCentavos)}</strong>
              </p>
            </div>
            <div class="carrito-item-acciones">
              <div class="carrito-cantidad" aria-label="Cantidad de ${escaparHTML(item.nombre)}">
                <button type="button" class="btn-qty" data-action="decrease" aria-label="Disminuir cantidad">−</button>
                <span class="qty-valor">${item.cantidad}</span>
                <button type="button" class="btn-qty" data-action="increase" aria-label="Aumentar cantidad">+</button>
              </div>
              <span class="carrito-item-subtotal">${formatearMXN(subtotalItem)}</span>
              <button type="button" class="btn-eliminar-item" data-action="remove">
                <i class="bi bi-x-circle me-1"></i>Eliminar
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    actualizarMontosPanelPago();
    actualizarEstadoBotonFinalizar();
  }

  /* ================= VALIDACIONES GENERALES ================= */

  function validarMetodoPagoSeleccionado() {
    const metodo = obtenerMetodoPagoPorId(dom.selectMetodoPago.value);
    return marcarCampo(
      dom.selectMetodoPago,
      Boolean(metodo),
      "Selecciona uno de los cinco métodos de pago disponibles."
    );
  }

  function validarDireccion() {
    const r1 = marcarCampo(
      dom.envioNombre,
      validarNombreCompleto(dom.envioNombre.value),
      "Ingresa nombre y apellido completos de quien recibe (solo letras)."
    );
    const r2 = marcarCampo(
      dom.envioTelefono,
      /^\d{10}$/.test(dom.envioTelefono.value.trim()),
      "Ingresa un número telefónico válido de 10 dígitos."
    );
    const r3 = marcarCampo(
      dom.envioCp,
      /^\d{5}$/.test(dom.envioCp.value.trim()),
      "Ingresa un código postal numérico de 5 dígitos."
    );
    const r4 = marcarCampo(
      dom.envioCalle,
      dom.envioCalle.value.trim().length >= 3,
      "Ingresa la calle de entrega."
    );
    const r5 = marcarCampo(
      dom.envioNumExt,
      dom.envioNumExt.value.trim().length >= 1,
      "Ingresa el número exterior."
    );
    const r6 = marcarCampo(
      dom.envioColonia,
      dom.envioColonia.value.trim().length >= 2,
      "Ingresa la colonia."
    );
    const r7 = marcarCampo(
      dom.envioMunicipio,
      dom.envioMunicipio.value.trim().length >= 2,
      "Ingresa el municipio o alcaldía."
    );
    const r8 = marcarCampo(
      dom.envioEstado,
      dom.envioEstado.value.trim().length >= 2,
      "Ingresa el estado."
    );
    return r1 && r2 && r3 && r4 && r5 && r6 && r7 && r8;
  }

  function validarProgramacionEntrega() {
    const fechaMinima = obtenerFechaMinimaEntregaISO();
    dom.entregaFecha.min = fechaMinima;

    const fechaValor = dom.entregaFecha.value.trim();
    const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fechaValor) && fechaValor >= fechaMinima;
    const horarioValor = dom.entregaHorario.value.trim();
    const horarioValido = HORARIOS_ENTREGA.includes(horarioValor);

    const okFecha = marcarCampo(
      dom.entregaFecha,
      fechaValida,
      !fechaValor
        ? "Selecciona una fecha de entrega."
        : `La fecha mínima permitida es el ${formatearFechaLargaES(fechaMinima)}.`
    );
    const okHorario = marcarCampo(
      dom.entregaHorario,
      horarioValido,
      "Selecciona un horario disponible entre 09:00 y 21:00 h."
    );
    return okFecha && okHorario;
  }

  function validarTerminos() {
    return marcarCampo(
      dom.checkTerminos,
      dom.checkTerminos.checked,
      "Debes aceptar los Términos y Condiciones para finalizar tu compra."
    );
  }

  function actualizarEstadoBotonFinalizar() {
    const carrito = obtenerCarrito();
    const idMetodo = normalizarIdMetodoPago(dom.selectMetodoPago.value);
    if (carrito.length === 0) {
      dom.btnFinalizar.disabled = true;
      return;
    }
    if (idMetodo === "1" || idMetodo === "2") {
      dom.btnFinalizar.disabled = !validarCamposTarjeta(false);
      return;
    }
    dom.btnFinalizar.disabled = false;
  }

  /* ================= BORRADOR Y CONFIRMACIÓN ================= */

  function guardarBorradorNoSensible() {
    const metodo = obtenerMetodoPagoPorId(dom.selectMetodoPago.value);
    guardarBorradorCheckout({
      metodoPagoProvisional: metodo ? metodo.id : "",
      metodoPagoNombre: metodo ? metodo.nombre : "",
      direccionEntrega: {
        nombreRecibe: dom.envioNombre.value.trim(),
        telefono: dom.envioTelefono.value.trim(),
        calle: dom.envioCalle.value.trim(),
        numeroExterior: dom.envioNumExt.value.trim(),
        numeroInterior: dom.envioNumInt.value.trim(),
        colonia: dom.envioColonia.value.trim(),
        codigoPostal: dom.envioCp.value.trim(),
        municipio: dom.envioMunicipio.value.trim(),
        estado: dom.envioEstado.value.trim(),
        referencias: dom.envioReferencias.value.trim(),
      },
      entrega: {
        fechaProgramada: dom.entregaFecha.value.trim(),
        horarioProgramado: dom.entregaHorario.value.trim(),
        zonaHoraria: ZONA_HORARIA_MX,
      },
      actualizadoEn: new Date().toISOString(),
    });
  }

  function restaurarBorrador() {
    const borrador = obtenerBorradorCheckout();
    if (!borrador) return;
    const idMetodo = normalizarIdMetodoPago(borrador.metodoPagoProvisional);
    if (idMetodo) dom.selectMetodoPago.value = idMetodo;

    const dir = borrador.direccionEntrega || {};
    dom.envioNombre.value = dir.nombreRecibe || "";
    dom.envioTelefono.value = dir.telefono || "";
    dom.envioCalle.value = dir.calle || "";
    dom.envioNumExt.value = dir.numeroExterior || "";
    dom.envioNumInt.value = dir.numeroInterior || "";
    dom.envioColonia.value = dir.colonia || "";
    dom.envioCp.value = dir.codigoPostal || "";
    dom.envioMunicipio.value = dir.municipio || "";
    dom.envioEstado.value = dir.estado || "";
    dom.envioReferencias.value = dir.referencias || "";

    const entrega = borrador.entrega || {};
    const fechaMinima = obtenerFechaMinimaEntregaISO();
    if (entrega.fechaProgramada && entrega.fechaProgramada >= fechaMinima) {
      dom.entregaFecha.value = entrega.fechaProgramada;
    }
    if (entrega.horarioProgramado && HORARIOS_ENTREGA.includes(entrega.horarioProgramado)) {
      dom.entregaHorario.value = entrega.horarioProgramado;
    }
  }

  function construirTextoDireccion(dir) {
    if (!dir) return "";
    const numInt = dir.numeroInterior ? `, Int. ${dir.numeroInterior}` : "";
    const ref = dir.referencias ? ` (${dir.referencias})` : "";
    return `${dir.calle} #${dir.numeroExterior}${numInt}, Col. ${dir.colonia}, ${dir.municipio}, ${dir.estado}, C.P. ${dir.codigoPostal}${ref}`;
  }

  function mostrarPantallaConfirmacion(pedido) {
    dom.encabezado.classList.add("d-none");
    dom.vacio.classList.add("d-none");
    dom.contenido.classList.add("d-none");

    const productosHtml = pedido.productos
      .map(
        (prod) => `
        <div class="d-flex align-items-center justify-content-between gap-3 py-2 border-bottom">
          <div class="d-flex align-items-center gap-3">
            <img
              src="${escaparHTML(prod.imagen)}"
              alt="${escaparHTML(prod.nombre)}"
              class="confirmacion-item-img"
              onerror="this.src='./assets/productos/cuaderno.jpg'"
            />
            <div>
              <div class="fw-semibold small">${escaparHTML(prod.nombre)}</div>
              <div class="text-muted small">
                Cantidad: <strong>${prod.cantidad}</strong> · Unitario: ${formatearMXN(prod.precioCentavos)}
              </div>
            </div>
          </div>
          <div class="fw-bold small text-nowrap">${formatearMXN(prod.subtotalCentavos)}</div>
        </div>
      `
      )
      .join("");

    dom.confirmacionDetalles.innerHTML = `
      <div class="confirmacion-bloque mb-3">
        <div class="row g-3 small">
          <div class="col-12 col-sm-6">
            <span class="text-muted d-block">Número de pedido</span>
            <strong class="fs-6 text-navy">${escaparHTML(pedido.numeroPedido)}</strong>
          </div>
          <div class="col-12 col-sm-6">
            <span class="text-muted d-block">Método de pago</span>
            <strong>${escaparHTML(pedido.metodoPago)}</strong>
          </div>
          <div class="col-12">
            <span class="text-muted d-block">Enviando a</span>
            <strong>${escaparHTML(pedido.direccionEntrega.nombreRecibe)}</strong> · Tel. ${escaparHTML(pedido.direccionEntrega.telefono)}<br />
            <span>${escaparHTML(construirTextoDireccion(pedido.direccionEntrega))}</span>
          </div>
        </div>
      </div>

      <div class="confirmacion-bloque mb-3">
        <div class="row g-3 small align-items-center">
          <div class="col-12 col-sm-6">
            <span class="text-muted d-block">Fecha estimada de entrega</span>
            <strong class="text-capitalize">${escaparHTML(formatearFechaLargaES(pedido.fechaProgramada))}</strong>
          </div>
          <div class="col-12 col-sm-6">
            <span class="text-muted d-block">Horario seleccionado</span>
            <strong>${escaparHTML(pedido.horarioProgramado)} h (hora del centro de México)</strong>
          </div>
        </div>
      </div>

      <div class="confirmacion-bloque">
        <h3 class="h6 fw-bold mb-2">Productos adquiridos</h3>
        <div class="mb-3">${productosHtml}</div>
        <div class="d-flex justify-content-between small mb-1">
          <span class="text-muted">Subtotal</span>
          <span>${formatearMXN(pedido.subtotalCentavos)}</span>
        </div>
        <div class="d-flex justify-content-between small mb-2">
          <span class="text-muted">Envío</span>
          <span>${pedido.envioCentavos === 0 ? "Gratis" : formatearMXN(pedido.envioCentavos)}</span>
        </div>
        <div class="d-flex justify-content-between fs-5 fw-bold pt-2 border-top">
          <span>Total pagado</span>
          <span class="text-coral">${formatearMXN(pedido.totalCentavos)}</span>
        </div>
      </div>
    `;

    dom.pantallaConfirmacion.classList.remove("d-none");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function abrirHistorialPedidos() {
    const pedidos = obtenerPedidos();
    if (pedidos.length === 0) {
      dom.listaMisPedidos.innerHTML = `
        <div class="text-center py-4">
          <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
          <p class="text-muted mb-0">Aún no tienes pedidos registrados en este dispositivo.</p>
        </div>
      `;
    } else {
      dom.listaMisPedidos.innerHTML = pedidos
        .map(
          (pedido) => `
          <article class="bg-white border rounded-4 p-3 mb-3">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-2 border-bottom">
              <div>
                <strong>${escaparHTML(pedido.numeroPedido)}</strong>
                <span class="badge rounded-pill ms-2 badge-estado-pedido">${escaparHTML(pedido.estado)}</span>
              </div>
              <strong class="text-coral">${formatearMXN(pedido.totalCentavos)}</strong>
            </div>
            <div class="small text-muted mb-2">
              <div><strong>Entrega:</strong> ${escaparHTML(formatearFechaLargaES(pedido.fechaProgramada))} · ${escaparHTML(pedido.horarioProgramado)} h (Centro de México)</div>
              <div><strong>Recibe:</strong> ${escaparHTML(pedido.direccionEntrega.nombreRecibe)} — ${escaparHTML(construirTextoDireccion(pedido.direccionEntrega))}</div>
              <div><strong>Método de pago:</strong> ${escaparHTML(pedido.metodoPago)}</div>
            </div>
            <ul class="small mb-0 ps-3">
              ${pedido.productos
                .map(
                  (p) => `<li>${escaparHTML(p.nombre)} × ${p.cantidad} (${formatearMXN(p.subtotalCentavos)})</li>`
                )
                .join("")}
            </ul>
          </article>
        `
        )
        .join("");
    }

    if (dom.modalMisPedidosEl && typeof window.bootstrap !== "undefined") {
      window.bootstrap.Modal.getOrCreateInstance(dom.modalMisPedidosEl).show();
    }
  }

  function finalizarPedido(event) {
    event.preventDefault();
    mostrarAlerta("", "");

    const carritoActual = obtenerCarrito();
    if (carritoActual.length === 0) {
      renderizarCarrito();
      return;
    }

    const totalesFinales = calcularTotales(carritoActual, 0);
    const okMetodoSelect = validarMetodoPagoSeleccionado();
    const okPanelPago = okMetodoSelect
      ? validarPanelMetodoPago(dom.selectMetodoPago.value, true)
      : false;
    const okDireccion = validarDireccion();
    const okEntrega = validarProgramacionEntrega();
    const okTerminos = validarTerminos();

    if (!okMetodoSelect || !okPanelPago || !okDireccion || !okEntrega || !okTerminos) {
      mostrarAlerta("error", "Por favor revisa los campos marcados en rojo antes de finalizar tu compra.");
      dom.formCheckout
        .querySelector(".is-invalid, .card-group-invalid, .text-danger:not(.d-none)")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const metodo = obtenerMetodoPagoPorId(dom.selectMetodoPago.value);
    const fechaCompacta = obtenerHoyMexicoISO().replace(/-/g, "");
    const numeroPedido = `AG-${fechaCompacta}-${Math.floor(1000 + Math.random() * 9000)}`;

    const pedido = {
      numeroPedido,
      fechaCompra: new Date().toISOString(),
      productos: carritoActual.map((item) => ({
        id: item.id,
        nombre: item.nombre,
        cantidad: item.cantidad,
        precioCentavos: item.precioCentavos,
        subtotalCentavos: item.precioCentavos * item.cantidad,
        imagen: item.imagen,
      })),
      subtotalCentavos: totalesFinales.subtotalCentavos,
      descuentoCentavos: totalesFinales.descuentoCentavos,
      envioCentavos: totalesFinales.envioCentavos,
      totalCentavos: totalesFinales.totalCentavos,
      metodoPagoId: Number(metodo.id),
      metodoPago: metodo.nombre,
      direccionEntrega: {
        nombreRecibe: dom.envioNombre.value.trim(),
        telefono: dom.envioTelefono.value.trim(),
        calle: dom.envioCalle.value.trim(),
        numeroExterior: dom.envioNumExt.value.trim(),
        numeroInterior: dom.envioNumInt.value.trim(),
        colonia: dom.envioColonia.value.trim(),
        codigoPostal: dom.envioCp.value.trim(),
        municipio: dom.envioMunicipio.value.trim(),
        estado: dom.envioEstado.value.trim(),
        referencias: dom.envioReferencias.value.trim(),
      },
      fechaProgramada: dom.entregaFecha.value.trim(),
      horarioProgramado: dom.entregaHorario.value.trim(),
      estado: "Confirmado (simulación)",
    };

    limpiarCamposSensiblesPago();
    guardarPedido(pedido);
    vaciarCarrito();
    limpiarBorradorCheckout();
    mostrarPantallaConfirmacion(pedido);
  }

  /* ================= INICIALIZACIÓN ================= */

  function inicializarEventos() {
    dom.lista.addEventListener("click", (event) => {
      const boton = event.target.closest("button[data-action]");
      if (!boton) return;
      const itemEl = boton.closest(".carrito-item");
      if (!itemEl) return;

      const id = itemEl.dataset.id;
      const accion = boton.dataset.action;

      if (accion === "increase") {
        actualizarCantidadProducto(id, 1);
        renderizarCarrito();
      } else if (accion === "decrease") {
        const { eliminado } = actualizarCantidadProducto(id, -1);
        renderizarCarrito();
        if (eliminado) mostrarToast("Producto eliminado del carrito.");
      } else if (accion === "remove") {
        eliminarDelCarrito(id);
        renderizarCarrito();
        mostrarToast("Producto eliminado del carrito.");
      }
    });

    dom.btnVaciar.addEventListener("click", () => {
      vaciarCarrito();
      renderizarCarrito();
      mostrarAlerta("", "");
      mostrarToast("Se vació tu carrito de compras.");
    });

    dom.selectMetodoPago.addEventListener("change", () => {
      validarMetodoPagoSeleccionado();
      renderizarPanelMetodoPago(dom.selectMetodoPago.value);
      guardarBorradorNoSensible();
    });

    dom.envioTelefono.addEventListener("input", () => {
      dom.envioTelefono.value = dom.envioTelefono.value.replace(/\D/g, "").slice(0, 10);
      marcarCampo(
        dom.envioTelefono,
        /^\d{10}$/.test(dom.envioTelefono.value),
        "Ingresa un número telefónico válido de 10 dígitos."
      );
      guardarBorradorNoSensible();
    });

    dom.envioCp.addEventListener("input", () => {
      dom.envioCp.value = dom.envioCp.value.replace(/\D/g, "").slice(0, 5);
      marcarCampo(
        dom.envioCp,
        /^\d{5}$/.test(dom.envioCp.value),
        "Ingresa un código postal numérico de 5 dígitos."
      );
      guardarBorradorNoSensible();
    });

    [
      dom.envioNombre,
      dom.envioCalle,
      dom.envioNumExt,
      dom.envioNumInt,
      dom.envioColonia,
      dom.envioMunicipio,
      dom.envioEstado,
      dom.envioReferencias,
    ].forEach((campo) => {
      campo.addEventListener("blur", () => {
        if (campo.required) validarDireccion();
        guardarBorradorNoSensible();
      });
    });

    dom.entregaFecha.addEventListener("change", () => {
      validarProgramacionEntrega();
      guardarBorradorNoSensible();
    });

    dom.entregaHorario.addEventListener("change", () => {
      validarProgramacionEntrega();
      guardarBorradorNoSensible();
    });

    dom.checkTerminos.addEventListener("change", validarTerminos);
    dom.formCheckout.addEventListener("submit", finalizarPedido);
    dom.btnVerMisPedidos?.addEventListener("click", abrirHistorialPedidos);
    dom.btnAbrirPedidosHeader?.addEventListener("click", abrirHistorialPedidos);

    window.addEventListener("storage", (e) => {
      if (e.key === CART_STORAGE_KEY) renderizarCarrito();
    });
  }

  function iniciarCarrito() {
    try {
      dom = {
        encabezado: document.getElementById("carrito-encabezado"),
        btnAbrirPedidosHeader: document.getElementById("btn-abrir-pedidos-header"),
        vacio: document.getElementById("carrito-vacio"),
        contenido: document.getElementById("carrito-contenido"),
        lista: document.getElementById("lista-carrito"),
        totalArticulos: document.getElementById("total-articulos"),
        subtotal: document.getElementById("resumen-subtotal"),
        envio: document.getElementById("resumen-envio"),
        filaDescuento: document.getElementById("fila-descuento"),
        descuento: document.getElementById("resumen-descuento"),
        avisoEnvio: document.getElementById("aviso-envio-gratis"),
        total: document.getElementById("resumen-total"),
        btnVaciar: document.getElementById("btn-vaciar-carrito"),
        formCheckout: document.getElementById("form-checkout"),
        selectMetodoPago: document.getElementById("metodo-pago"),
        contenedorPago: document.getElementById("contenedor-metodo-pago-fase2"),
        envioNombre: document.getElementById("envio-nombre"),
        envioTelefono: document.getElementById("envio-telefono"),
        envioCp: document.getElementById("envio-cp"),
        envioCalle: document.getElementById("envio-calle"),
        envioNumExt: document.getElementById("envio-num-ext"),
        envioNumInt: document.getElementById("envio-num-int"),
        envioColonia: document.getElementById("envio-colonia"),
        envioMunicipio: document.getElementById("envio-municipio"),
        envioEstado: document.getElementById("envio-estado"),
        envioReferencias: document.getElementById("envio-referencias"),
        entregaFecha: document.getElementById("entrega-fecha"),
        ayudaFechaMinima: document.getElementById("ayuda-fecha-minima"),
        entregaHorario: document.getElementById("entrega-horario"),
        checkTerminos: document.getElementById("aceptoTerminos"),
        alertaCheckout: document.getElementById("alerta-checkout"),
        btnFinalizar: document.getElementById("btn-continuar-checkout"),
        pantallaConfirmacion: document.getElementById("pantalla-confirmacion"),
        confirmacionDetalles: document.getElementById("confirmacion-detalles"),
        btnVerMisPedidos: document.getElementById("btn-ver-mis-pedidos"),
        modalMisPedidosEl: document.getElementById("modal-mis-pedidos"),
        listaMisPedidos: document.getElementById("lista-mis-pedidos"),
        toastEl: document.getElementById("toast-carrito"),
        toastMensaje: document.getElementById("toast-carrito-mensaje"),
      };

      if (!dom.vacio || !dom.contenido || !dom.lista) return;

      inicializarProgramacionEntrega();
      restaurarBorrador();
      renderizarCarrito();

      if (dom.selectMetodoPago.value) {
        renderizarPanelMetodoPago(dom.selectMetodoPago.value);
      }

      inicializarEventos();
    } catch (error) {
      console.error("Error en carrito.js:", error);
      const main = document.querySelector("main .container");
      if (main) {
        const aviso = document.createElement("div");
        aviso.className = "alert alert-danger mt-3";
        aviso.textContent = `Error al cargar el carrito: ${error.message}`;
        main.appendChild(aviso);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarCarrito);
  } else {
    iniciarCarrito();
  }
})();