import {
  formatearMXN,
  generarReferenciaEfectivo,
} from "../../utils/carritoStorage.js";

export const ZONA_HORARIA_MX = "America/Mexico_City";
export const CLABE_BBVA = "012180015142786486";

/**
 * Identificadores y nombres exactos de la tabla `metodos_pago` en la base de datos.
 */
export const METODOS_PAGO_DB = [
  { id: "5", nombre: "Efectivo", etiquetaSelect: "Efectivo (En efectivo / OXXO)" },
  { id: "4", nombre: "PayPal", etiquetaSelect: "PayPal" },
  { id: "1", nombre: "Tarjeta de crédito", etiquetaSelect: "Tarjeta de crédito" },
  { id: "2", nombre: "Tarjeta de débito", etiquetaSelect: "Tarjeta de débito" },
  { id: "3", nombre: "Transferencia bancaria", etiquetaSelect: "Transferencia bancaria" },
];

// Compatibilidad con borradores guardados en Fase 1 con claves textuales
const MAPA_LEGACY_FASE1 = {
  efectivo: "5",
  paypal: "4",
  tarjeta_credito: "1",
  tarjeta_debito: "2",
  transferencia: "3",
};

export function normalizarIdMetodoPago(id) {
  const valor = String(id ?? "").trim();
  if (METODOS_PAGO_DB.some((m) => m.id === valor)) return valor;
  return MAPA_LEGACY_FASE1[valor] || "";
}

export function obtenerMetodoPagoPorId(id) {
  const idNorm = normalizarIdMetodoPago(id);
  return METODOS_PAGO_DB.find((m) => m.id === idNorm) || null;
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

/**
 * Detección IIN/BIN:
 * - VISA: inicia con 4 (16 dígitos, CVV 3)
 * - Mastercard: 51-55 o 2221-2720 (16 dígitos, CVV 3)
 * - AMEX: inicia con 34 o 37 (15 dígitos, CVV 4)
 * Números desconocidos regresan null (no se clasifican como marca reconocida).
 */
export function detectarMarcaTarjeta(soloDigitos) {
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

export function validarNombreCompleto(valor) {
  const limpio = String(valor ?? "").trim();
  if (limpio.length < 3 || /^\d+$/.test(limpio)) return false;
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/.test(limpio)) return false;
  const palabras = limpio.split(/\s+/).filter(Boolean);
  return palabras.length >= 2 && palabras.every((p) => p.length >= 2);
}

export function validarVencimientoMMAA(valor) {
  const match = /^(\d{2})\/(\d{2})$/.exec(String(valor ?? "").trim());
  if (!match) {
    return { valido: false, mensaje: "Usa el formato MM/AA (ejemplo: 08/28)." };
  }
  const mes = Number(match[1]);
  const anio = 2000 + Number(match[2]);
  if (mes < 1 || mes > 12) {
    return { valido: false, mensaje: "El mes debe estar entre 01 y 12." };
  }
  const actual = obtenerMesAnioMexico();
  if (anio < actual.year || (anio === actual.year && mes < actual.month)) {
    return { valido: false, mensaje: "La fecha de vencimiento está vencida." };
  }
  return { valido: true, mensaje: "" };
}

export function validarReferencia8Digitos(valor) {
  return /^\d{8}$/.test(String(valor ?? "").trim());
}

function marcarEstadoInput(input, valido, mensaje = "") {
  if (!input) return Boolean(valido);
  input.classList.toggle("is-valid", Boolean(valido));
  input.classList.toggle("is-invalid", !valido);
  const feedback = document.getElementById(`error-${input.id}`);
  if (feedback && mensaje) {
    feedback.textContent = mensaje;
  }
  return Boolean(valido);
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

async function copiarTexto(texto, etiqueta, onNotificar) {
  try {
    await navigator.clipboard.writeText(texto);
    onNotificar?.(`${etiqueta} copiada al portapapeles.`);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = texto;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    document.body.removeChild(temp);
    onNotificar?.(`${etiqueta} copiada al portapapeles.`);
  }
}

export function actualizarMontosPanelPago(contenedor, totalCentavos) {
  if (!contenedor) return;
  const montoTexto = formatearMXN(totalCentavos);
  const referenciaOxxo = generarReferenciaEfectivo(totalCentavos);

  contenedor.querySelectorAll("[data-monto-pago]").forEach((el) => {
    el.textContent = montoTexto;
  });

  const refEl = contenedor.querySelector("#oxxo-referencia-generada");
  if (refEl) refEl.textContent = referenciaOxxo;

  const btnCopiarOxxo = contenedor.querySelector("#btn-copiar-oxxo");
  if (btnCopiarOxxo) btnCopiarOxxo.dataset.copyValue = referenciaOxxo;
}

export function renderizarPanelMetodoPago(
  contenedor,
  metodoId,
  totalCentavos,
  { onValidacionCambio, onNotificar } = {}
) {
  if (!contenedor) return;

  const idNorm = normalizarIdMetodoPago(metodoId);
  if (!idNorm) {
    contenedor.classList.add("d-none");
    contenedor.innerHTML = "";
    onValidacionCambio?.();
    return;
  }

  const montoTexto = formatearMXN(totalCentavos);
  let html = "";

  // ID 5: Efectivo (OXXO)
  if (idNorm === "5") {
    const refTienda = generarReferenciaEfectivo(totalCentavos);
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
          <button
            type="button"
            id="btn-copiar-oxxo"
            class="btn-copiar"
            data-copy-value="${refTienda}"
            data-copy-label="Referencia de pago"
          >
            <i class="bi bi-clipboard me-1"></i>Copiar
          </button>
        </div>
      </div>

      <ol class="small text-muted ps-3 mb-3">
        <li>Presenta la referencia <strong>Ajolote &amp; Grulla</strong> en caja de cualquier tienda OXXO.</li>
        <li>Realiza el depósito por el importe exacto de <strong data-monto-pago>${montoTexto}</strong>.</li>
        <li>Captura abajo la <strong>referencia de depósito OXXO de 8 dígitos</strong> que aparece en tu comprobante (distinta a la referencia AJOXGRU).</li>
      </ol>

      <div>
        <label for="pago-ref-oxxo" class="form-label small fw-semibold mb-1">
          Referencia de depósito OXXO (8 dígitos numéricos) *
        </label>
        <input
          type="text"
          id="pago-ref-oxxo"
          class="form-control form-control-sm"
          inputmode="numeric"
          maxlength="8"
          placeholder="Ej. 48291035"
          autocomplete="off"
          required
        />
        <div id="error-pago-ref-oxxo" class="invalid-feedback">
          Ingresa exactamente 8 dígitos numéricos de tu depósito OXXO.
        </div>
        <small class="text-muted d-block mt-1">
          Flujo de pago simulado con fines demostrativos.
        </small>
      </div>
    `;
  }

  // ID 4: PayPal (inspirado en diseño limpio de pasarela, sin login falso ni contraseñas)
  if (idNorm === "4") {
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
        de referencia de 8 dígitos numéricos. Nunca te pediremos tu contraseña de PayPal en este formulario.
      </p>

      <div>
        <label for="pago-ref-paypal" class="form-label small fw-semibold mb-1">
          Referencia PayPal (8 dígitos numéricos) *
        </label>
        <input
          type="text"
          id="pago-ref-paypal"
          class="form-control form-control-sm"
          inputmode="numeric"
          maxlength="8"
          placeholder="Ej. 73910482"
          autocomplete="off"
          required
        />
        <div id="error-pago-ref-paypal" class="invalid-feedback">
          La referencia de PayPal debe tener exactamente 8 dígitos numéricos.
        </div>
        <small class="text-muted d-block mt-1">
          Simulación de pago: no se conecta a una cuenta real de PayPal ni se realizan cargos.
        </small>
      </div>
    `;
  }

  // ID 1 y 2: Tarjeta de crédito / Tarjeta de débito
  if (idNorm === "1" || idNorm === "2") {
    const titulo = idNorm === "1" ? "Tarjeta de crédito" : "Tarjeta de débito";
    html = `
      <div class="d-flex justify-content-between align-items-center mb-2">
        <span class="small fw-bold"><i class="bi bi-credit-card me-1 text-coral"></i>${titulo}</span>
        <span class="small fw-bold text-coral" data-monto-pago>${montoTexto}</span>
      </div>

      <label class="form-label small fw-semibold mb-1">Información de la tarjeta *</label>
      <div id="card-group-box" class="card-group-box mb-2">
        <div class="card-group-row">
          <input
            type="text"
            id="pago-tarjeta-numero"
            class="card-input-clean"
            inputmode="numeric"
            maxlength="19"
            placeholder="1234 1234 1234 1234"
            aria-label="Número de tarjeta"
            autocomplete="off"
          />
          <div class="card-brands-bar" aria-label="Marcas compatibles">
            <span id="badge-visa" class="brand-chip">VISA</span>
            <span id="badge-mastercard" class="brand-chip">MC</span>
            <span id="badge-amex" class="brand-chip">AMEX</span>
          </div>
        </div>
        <div class="card-group-row card-group-split">
          <div>
            <input
              type="text"
              id="pago-tarjeta-vencimiento"
              class="card-input-clean"
              inputmode="numeric"
              maxlength="5"
              placeholder="MM/AA"
              aria-label="Fecha de vencimiento MM/AA"
              autocomplete="off"
            />
          </div>
          <div>
            <input
              type="password"
              id="pago-tarjeta-cvv"
              class="card-input-clean"
              inputmode="numeric"
              maxlength="4"
              placeholder="CVV (3 dígitos)"
              aria-label="Código de seguridad CVV"
              autocomplete="off"
            />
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
        <input
          type="text"
          id="pago-tarjeta-titular"
          class="form-control form-control-sm"
          maxlength="100"
          placeholder="Como aparece en la tarjeta"
          autocomplete="off"
          required
        />
        <div id="error-pago-tarjeta-titular" class="invalid-feedback">
          Ingresa el nombre y apellido completos del titular (sin números).
        </div>
      </div>

      <small class="text-muted d-block">
        <i class="bi bi-lock-fill me-1"></i>Simulación segura: los datos de tarjeta solo validan el formato y nunca se guardan ni se envían a ningún servidor.
      </small>
    `;
  }

  // ID 3: Transferencia bancaria (BBVA exacto)
  if (idNorm === "3") {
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
          <button
            type="button"
            id="btn-copiar-clabe"
            class="btn-copiar"
            data-copy-value="${CLABE_BBVA}"
            data-copy-label="CLABE BBVA"
          >
            <i class="bi bi-clipboard me-1"></i>Copiar
          </button>
        </div>
      </div>

      <p class="small text-muted mb-3">
        Realiza una transferencia bancaria a la cuenta <strong>BBVA</strong> indicada por el importe exacto de
        <strong data-monto-pago>${montoTexto}</strong> y registra el número de referencia de 8 dígitos abajo.
      </p>

      <div>
        <label for="pago-ref-transferencia" class="form-label small fw-semibold mb-1">
          Ingresar la referencia
        </label>
        <input
          type="text"
          id="pago-ref-transferencia"
          class="form-control form-control-sm"
          inputmode="numeric"
          maxlength="8"
          placeholder="8 dígitos numéricos"
          autocomplete="off"
          required
        />
        <div id="error-pago-ref-transferencia" class="invalid-feedback">
          La referencia debe contener exactamente 8 dígitos numéricos.
        </div>
        <small class="text-muted d-block mt-1">
          Simulación demostrativa: el sistema valida únicamente el formato y no verifica movimientos bancarios reales.
        </small>
      </div>
    `;
  }

  contenedor.innerHTML = html;
  contenedor.classList.remove("d-none");
  vincularEventosPanel(contenedor, idNorm, { onValidacionCambio, onNotificar });
  onValidacionCambio?.();
}

function vincularEventosPanel(contenedor, idNorm, { onValidacionCambio, onNotificar }) {
  const btnCopiar = contenedor.querySelector(".btn-copiar");
  if (btnCopiar) {
    btnCopiar.addEventListener("click", () => {
      copiarTexto(btnCopiar.dataset.copyValue, btnCopiar.dataset.copyLabel, onNotificar);
    });
  }

  // Referencias de 8 dígitos (Efectivo, PayPal, Transferencia)
  if (idNorm === "5" || idNorm === "4" || idNorm === "3") {
    const inputRef = contenedor.querySelector("input[type='text']");
    if (inputRef) {
      inputRef.addEventListener("input", () => {
        inputRef.value = inputRef.value.replace(/\D/g, "").slice(0, 8);
        validarPanelMetodoPago(idNorm, true);
        onValidacionCambio?.();
      });
      inputRef.addEventListener("blur", () => validarPanelMetodoPago(idNorm, true));
    }
    return;
  }

  // Tarjeta de crédito (1) o débito (2)
  if (idNorm === "1" || idNorm === "2") {
    const inputNum = document.getElementById("pago-tarjeta-numero");
    const inputVen = document.getElementById("pago-tarjeta-vencimiento");
    const inputCvv = document.getElementById("pago-tarjeta-cvv");
    const inputTitular = document.getElementById("pago-tarjeta-titular");

    inputNum.addEventListener("input", () => {
      const soloDigitos = inputNum.value.replace(/\D/g, "");
      const marca = detectarMarcaTarjeta(soloDigitos);
      const maxLen = marca ? marca.longitud : 16;
      const recortado = soloDigitos.slice(0, maxLen);

      inputNum.value = formatearNumeroTarjeta(recortado, marca);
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
      onValidacionCambio?.();
    });

    inputVen.addEventListener("input", () => {
      const soloDigitos = inputVen.value.replace(/\D/g, "").slice(0, 4);
      inputVen.value =
        soloDigitos.length >= 3
          ? `${soloDigitos.slice(0, 2)}/${soloDigitos.slice(2)}`
          : soloDigitos;
      validarCamposTarjeta(true);
      onValidacionCambio?.();
    });

    inputCvv.addEventListener("input", () => {
      const marca = detectarMarcaTarjeta(inputNum.value.replace(/\D/g, ""));
      const maxCvv = marca ? marca.cvvLongitud : 4;
      inputCvv.value = inputCvv.value.replace(/\D/g, "").slice(0, maxCvv);
      validarCamposTarjeta(true);
      onValidacionCambio?.();
    });

    inputTitular.addEventListener("input", () => {
      validarCamposTarjeta(true);
      onValidacionCambio?.();
    });
  }
}

export function validarCamposTarjeta(mostrarErrores = false) {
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
  if (digitos.length === 0) {
    msgNum = "Ingresa el número de tarjeta.";
  } else if (!marca) {
    msgNum = "Marca no reconocida. Usa una tarjeta VISA, Mastercard o AMEX.";
  } else if (digitos.length !== marca.longitud) {
    msgNum = `Las tarjetas ${marca.nombre} requieren exactamente ${marca.longitud} dígitos.`;
  } else {
    numValido = true;
  }

  const resVen = validarVencimientoMMAA(inputVen.value);

  const cvvLen = marca ? marca.cvvLongitud : 3;
  const cvvVal = inputCvv.value.trim();
  const cvvValido = new RegExp(`^\\d{${cvvLen}}$`).test(cvvVal);
  const msgCvv = cvvValido
    ? ""
    : `El CVV requiere exactamente ${cvvLen} dígitos numéricos.`;

  const titularValido = validarNombreCompleto(inputTitular.value);

  if (mostrarErrores) {
    mostrarErrorInline("error-pago-tarjeta-numero", numValido ? "" : msgNum);
    mostrarErrorInline(
      "error-pago-tarjeta-vencimiento",
      resVen.valido ? "" : resVen.mensaje
    );
    mostrarErrorInline("error-pago-tarjeta-cvv", msgCvv);

    if (groupBox) {
      const grupoValido = numValido && resVen.valido && cvvValido;
      groupBox.classList.toggle("card-group-valid", grupoValido);
      groupBox.classList.toggle("card-group-invalid", !grupoValido);
    }

    marcarEstadoInput(
      inputTitular,
      titularValido,
      "Ingresa nombre y apellido completos del titular (sin números)."
    );
  }

  return numValido && resVen.valido && cvvValido && titularValido;
}

export function validarPanelMetodoPago(metodoId, mostrarErrores = false) {
  const idNorm = normalizarIdMetodoPago(metodoId);
  if (!idNorm) return false;

  if (idNorm === "5") {
    const input = document.getElementById("pago-ref-oxxo");
    const valor = input?.value.trim() ?? "";
    const valido = validarReferencia8Digitos(valor);
    if (mostrarErrores && input) {
      const msg = !valor
        ? "La referencia de depósito OXXO es obligatoria."
        : `Ingresaste ${valor.length} dígitos; deben ser exactamente 8 números.`;
      marcarEstadoInput(input, valido, msg);
    }
    return valido;
  }

  if (idNorm === "4") {
    const input = document.getElementById("pago-ref-paypal");
    const valor = input?.value.trim() ?? "";
    const valido = validarReferencia8Digitos(valor);
    if (mostrarErrores && input) {
      const msg = !valor
        ? "La referencia de PayPal es obligatoria."
        : `Ingresaste ${valor.length} dígitos; deben ser exactamente 8 números.`;
      marcarEstadoInput(input, valido, msg);
    }
    return valido;
  }

  if (idNorm === "3") {
    const input = document.getElementById("pago-ref-transferencia");
    const valor = input?.value.trim() ?? "";
    const valido = validarReferencia8Digitos(valor);
    if (mostrarErrores && input) {
      const msg = !valor
        ? "Debes ingresar la referencia de tu transferencia."
        : `Ingresaste ${valor.length} dígitos; deben ser exactamente 8 números.`;
      marcarEstadoInput(input, valido, msg);
    }
    return valido;
  }

  if (idNorm === "1" || idNorm === "2") {
    return validarCamposTarjeta(mostrarErrores);
  }

  return false;
}

/**
 * Descarta de inmediato los valores sensibles de tarjeta del DOM tras validar.
 */
export function limpiarCamposSensiblesPago() {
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