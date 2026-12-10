import { productos } from "../pages/products/products.js";

export const CART_STORAGE_KEY = "carrito";
export const CHECKOUT_DRAFT_KEY = "checkoutFase1";
export const ADDED_PRODUCTS_KEY = "productosAgregados";
export const ORDERS_STORAGE_KEY = "ag_pedidos";

export const COSTO_ENVIO_CENTAVOS = 9900; // $99.00 MXN
export const UMBRAL_ENVIO_GRATIS_CENTAVOS = 50000; // $500.00 MXN

export function aCentavos(valor) {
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

export function formatearMXN(centavos) {
  const entero = Math.round(Number(centavos) || 0);
  const signo = entero < 0 ? "-" : "";
  const abs = Math.abs(entero);
  const pesos = Math.floor(abs / 100);
  const decimales = String(abs % 100).padStart(2, "0");
  return `${signo}$${pesos.toLocaleString("es-MX")}.${decimales} MXN`;
}

/**
 * Genera la referencia fija de 16 caracteres para pago en efectivo:
 * AJOXGRU + 9 dígitos del total en centavos completados con ceros a la izquierda.
 * Ejemplo: $14,356.45 -> 1435645 centavos -> AJOXGRU001435645
 */
export function generarReferenciaEfectivo(totalCentavos) {
  const centavosEnteros = Math.max(0, Math.round(Number(totalCentavos) || 0));
  const monto9Digitos = String(centavosEnteros).padStart(9, "0").slice(-9);
  return `AJOXGRU${monto9Digitos}`;
}

export function obtenerCatalogoCompleto() {
  let guardados = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(ADDED_PRODUCTS_KEY) || "[]");
    guardados = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Error al leer productosAgregados:", error);
  }

  const mapa = new Map();
  [...productos, ...guardados].forEach((prod) => {
    if (prod && prod.id !== undefined && prod.id !== null) {
      mapa.set(String(prod.id), prod);
    }
  });
  return Array.from(mapa.values());
}

export function buscarProductoCatalogoPorId(id) {
  const idStr = String(id);
  return obtenerCatalogoCompleto().find((prod) => String(prod.id) === idStr) || null;
}

function normalizarItemCarrito(raw) {
  if (!raw || typeof raw !== "object") return null;

  const id = raw.id ?? raw.productId;
  if (id === undefined || id === null || String(id).trim() === "") return null;

  const catalogoMatch = buscarProductoCatalogoPorId(id);

  const nombre = String(
    raw.nombre ?? raw.productName ?? raw.name ?? catalogoMatch?.productName ?? ""
  ).trim();
  if (!nombre) return null;

  const precioCentavos = Number.isInteger(raw.precioCentavos)
    ? raw.precioCentavos
    : aCentavos(raw.precio ?? raw.price ?? catalogoMatch?.price ?? 0);

  const cantidad = Math.max(
    1,
    Math.min(99, Math.floor(Number(raw.cantidad ?? raw.quantity ?? 1) || 1))
  );

  return {
    id: String(id),
    nombre,
    descripcion: String(
      raw.descripcion ?? raw.description ?? catalogoMatch?.description ?? ""
    ).trim(),
    categoria: String(
      raw.categoria ?? raw.category ?? catalogoMatch?.category ?? ""
    ).trim(),
    imagen: String(
      raw.imagen ?? raw.img ?? catalogoMatch?.img ?? "./assets/productos/cuaderno.jpg"
    ).trim(),
    precioCentavos,
    cantidad,
  };
}

export function obtenerCarrito() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizarItemCarrito).filter(Boolean);
  } catch (error) {
    console.error("Error al leer el carrito de localStorage:", error);
    return [];
  }
}

export function guardarCarrito(items) {
  const normalizados = Array.isArray(items)
    ? items.map(normalizarItemCarrito).filter(Boolean)
    : [];

  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(normalizados));

  const totalUnidades = normalizados.reduce((acc, item) => acc + item.cantidad, 0);
  window.dispatchEvent(
    new CustomEvent("carritoActualizado", {
      detail: { items: normalizados, totalUnidades },
    })
  );

  return normalizados;
}

export function agregarProductoPorId(id, cantidad = 1) {
  const productoReal = buscarProductoCatalogoPorId(id);
  if (!productoReal) return null;

  const incremento = Math.max(1, Math.floor(Number(cantidad) || 1));
  const carrito = obtenerCarrito();
  const idStr = String(productoReal.id);
  const existente = carrito.find((item) => item.id === idStr);

  if (existente) {
    existente.cantidad = Math.min(99, existente.cantidad + incremento);
    guardarCarrito(carrito);
    return existente;
  }

  const nuevoItem = normalizarItemCarrito({
    id: idStr,
    nombre: productoReal.productName ?? productoReal.name,
    descripcion: productoReal.description ?? "",
    categoria: productoReal.category ?? "",
    imagen: productoReal.img,
    precioCentavos: aCentavos(productoReal.price),
    cantidad: incremento,
  });

  if (!nuevoItem) return null;

  carrito.push(nuevoItem);
  guardarCarrito(carrito);
  return nuevoItem;
}

export function actualizarCantidadProducto(id, delta) {
  const carrito = obtenerCarrito();
  const idx = carrito.findIndex((item) => item.id === String(id));
  if (idx === -1) return { carrito, eliminado: false };

  const nuevaCantidad = carrito[idx].cantidad + delta;
  let eliminado = false;

  if (nuevaCantidad <= 0) {
    carrito.splice(idx, 1);
    eliminado = true;
  } else {
    carrito[idx].cantidad = Math.min(99, nuevaCantidad);
  }

  return { carrito: guardarCarrito(carrito), eliminado };
}

export function eliminarDelCarrito(id) {
  const carrito = obtenerCarrito().filter((item) => item.id !== String(id));
  return guardarCarrito(carrito);
}

export function vaciarCarrito() {
  return guardarCarrito([]);
}

export function obtenerCantidadTotal() {
  return obtenerCarrito().reduce((acc, item) => acc + item.cantidad, 0);
}

export function calcularTotales(items, descuentoCentavos = 0) {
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
  const totalCentavos = Math.max(0, baseEnvio + envioCentavos);

  return {
    totalUnidades: items.reduce((acc, item) => acc + item.cantidad, 0),
    subtotalCentavos,
    descuentoCentavos: descuentoAplicado,
    envioCentavos,
    totalCentavos,
  };
}

export function obtenerBorradorCheckout() {
  try {
    const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("Error al leer borrador de checkout:", error);
    return null;
  }
}

export function guardarBorradorCheckout(borrador) {
  localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(borrador));
  return borrador;
}

export function limpiarBorradorCheckout() {
  localStorage.removeItem(CHECKOUT_DRAFT_KEY);
}

export function obtenerPedidos() {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Error al leer historial de pedidos:", error);
    return [];
  }
}

/**
 * Registra exclusivamente datos no sensibles del pedido.
 */
export function guardarPedido(pedidoNoSensible) {
  const pedidos = obtenerPedidos();
  pedidos.unshift(pedidoNoSensible);
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(pedidos));
  return pedidoNoSensible;
}

export function mostrarNotificacionCarrito(nombreProducto) {
  let contenedor = document.getElementById("ag-toast-catalogo-container");

  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.id = "ag-toast-catalogo-container";
    contenedor.className = "toast-container position-fixed bottom-0 end-0 p-3";
    contenedor.style.zIndex = "1090";
    contenedor.innerHTML = `
      <div id="ag-toast-catalogo" class="toast border-0 shadow" role="status" aria-live="polite" aria-atomic="true">
        <div class="toast-header" style="background:#fcfbf7;color:#232b4a;">
          <i class="bi bi-bag-check-fill me-2" style="color:#e85668;"></i>
          <strong class="me-auto">Ajolote &amp; Grulla</strong>
          <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Cerrar"></button>
        </div>
        <div class="toast-body d-flex align-items-center justify-content-between gap-2" style="background:#ffffff;color:#232b4a;">
          <span id="ag-toast-catalogo-texto"></span>
          <a href="./carrito.html" class="btn btn-sm rounded-pill fw-semibold" style="background:#f4a5b9;color:#232b4a;white-space:nowrap;">
            Ver carrito
          </a>
        </div>
      </div>
    `;
    document.body.appendChild(contenedor);
  }

  const texto = document.getElementById("ag-toast-catalogo-texto");
  if (texto) {
    texto.textContent = `"${nombreProducto}" se agregó a tu carrito.`;
  }

  const toastEl = document.getElementById("ag-toast-catalogo");
  if (toastEl && typeof window.bootstrap !== "undefined") {
    window.bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2600 }).show();
  }
}