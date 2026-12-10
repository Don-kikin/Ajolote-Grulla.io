import { formatearMXN, obtenerPedidos } from "../../utils/carritoStorage.js";

function escaparHTML(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function construirTextoDireccion(dir) {
  if (!dir) return "";
  const numInt = dir.numeroInterior ? `, Int. ${dir.numeroInterior}` : "";
  const ref = dir.referencias ? ` (${dir.referencias})` : "";
  return `${dir.calle} #${dir.numeroExterior}${numInt}, Col. ${dir.colonia}, ${dir.municipio}, ${dir.estado}, C.P. ${dir.codigoPostal}${ref}`;
}

export function renderizarPantallaConfirmacion({
  pedido,
  formatearFechaLarga,
  domConfirmacion,
}) {
  const {
    encabezado,
    vacio,
    contenido,
    pantallaConfirmacion,
    confirmacionDetalles,
  } = domConfirmacion;

  encabezado?.classList.add("d-none");
  vacio?.classList.add("d-none");
  contenido?.classList.add("d-none");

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

  confirmacionDetalles.innerHTML = `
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
          <strong class="text-capitalize">${escaparHTML(formatearFechaLarga(pedido.fechaProgramada))}</strong>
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

  pantallaConfirmacion.classList.remove("d-none");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export function abrirHistorialPedidos({ modalEl, listaEl, formatearFechaLarga }) {
  const pedidos = obtenerPedidos();

  if (pedidos.length === 0) {
    listaEl.innerHTML = `
      <div class="text-center py-4">
        <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
        <p class="text-muted mb-0">Aún no tienes pedidos registrados en este dispositivo.</p>
      </div>
    `;
  } else {
    listaEl.innerHTML = pedidos
      .map(
        (pedido) => `
        <article class="bg-white border rounded-4 p-3 mb-3">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-2 border-bottom">
            <div>
              <strong>${escaparHTML(pedido.numeroPedido)}</strong>
              <span class="badge rounded-pill ms-2 badge-estado-pedido">
                ${escaparHTML(pedido.estado)}
              </span>
            </div>
            <strong class="text-coral">${formatearMXN(pedido.totalCentavos)}</strong>
          </div>
          <div class="small text-muted mb-2">
            <div><strong>Entrega:</strong> ${escaparHTML(formatearFechaLarga(pedido.fechaProgramada))} · ${escaparHTML(pedido.horarioProgramado)} h (Centro de México)</div>
            <div><strong>Recibe:</strong> ${escaparHTML(pedido.direccionEntrega.nombreRecibe)} — ${escaparHTML(construirTextoDireccion(pedido.direccionEntrega))}</div>
            <div><strong>Método de pago:</strong> ${escaparHTML(pedido.metodoPago)}</div>
          </div>
          <ul class="small mb-0 ps-3">
            ${pedido.productos
              .map(
                (p) =>
                  `<li>${escaparHTML(p.nombre)} × ${p.cantidad} (${formatearMXN(p.subtotalCentavos)})</li>`
              )
              .join("")}
          </ul>
        </article>
      `
      )
      .join("");
  }

  if (modalEl && typeof window.bootstrap !== "undefined") {
    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}