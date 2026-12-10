import { productos } from "./products.js";
import { formatearPrecio } from "../../utils/formatoPrecio.js";
// NUEVO: Utilidades para buscar productos (incluidos los agregados) y añadirlos al carrito
import {
  agregarProductoPorId,
  buscarProductoCatalogoPorId,
  mostrarNotificacionCarrito,
} from "../../utils/carritoStorage.js";

let dlg;

// Crea el <dialog> del detalle una sola vez; así cualquier página puede abrirlo sin tenerlo en su HTML
function obtenerDialogo() {
  if (dlg) return dlg;

  dlg = document.createElement("dialog");
  dlg.id = "detalle";
  dlg.innerHTML = `
    <button type="button" class="detalle-cerrar btn-close position-absolute top-0 end-0 m-3" aria-label="Cerrar">&times;</button>
    <div id="detalle-contenido" class="p-3"></div>`;

  dlg.addEventListener("click", (e) => {
    // NUEVO: Detecta clic en "Agregar al carrito" dentro del modal de detalle
    const botonAgregar = e.target.closest(".btn-agregar-carrito");
    if (botonAgregar) {
      e.preventDefault();
      const productId = Number(botonAgregar.dataset.id);
      const agregado = agregarProductoPorId(productId, 1);
      if (agregado) {
        mostrarNotificacionCarrito(agregado.nombre);
      }
      return;
    }

    if (e.target === dlg || e.target.closest(".detalle-cerrar")) dlg.close();
  });

  document.body.appendChild(dlg);
  return dlg;
}

function abreDetalle(id) {
  // MODIFICADO: Busca primero en el catálogo completo (productos.js + productosAgregados en localStorage)
  const p = buscarProductoCatalogoPorId(id) || productos.find((x) => Number(x.id) === Number(id));
  if (!p) return;
  const dlg = obtenerDialogo();
  dlg.querySelector("#detalle-contenido").innerHTML = `
    <div class="row g-0 p-4">
      <p class="detalle-premio premio-dorado d-inline-flex align-items-center gap-2 rounded-pill w-auto px-3 py-1 mb-2">
        <i class="bi bi-award-fill"></i>
        <span>${p.award}</span>
      </p>
      <h2>${p.productName}</h2>
      <div class="col-12 col-md-5 d-flex align-items-center justify-content-center  position-relative">
        <!-- Carrousel  -->
        <div class="carousel slide carousel-fade carousel-drop-shrink" id="detailedCarouser">
          <div class="carousel-inner" style="height: 260px;">
            <div class="carousel-item h-100 active">
              <img src="${p.img}" alt="${p.productName}" onerror="this.remove()" class="d-block w-100 h-100 object-fit-contain">
            </div>
            <div class="carousel-item h-100">
              <video 
                src="./assets/images/home-pick/video-pick.mp4" 
                class="d-block w-100 h-100 object-fit-contain" 
                autoplay muted loop playsinline></video>
            </div>
          
            
          </div>
          <!-- Carrousel Btns-->
            <div class="carousel-indicators position-static mt-3">
              <button type="button" data-bs-target="#detailedCarouser" data-bs-slide-to="0" class="active" aria-current="true" aria-label="Slide 1"></button>
              <button type="button" data-bs-target="#detailedCarouser" data-bs-slide-to="1" aria-label="Slide 2"></button>
            </div>
        </div>

      </div>
      <div class="detalle-texto col-12 col-md-7 pt-3 px-5">
        <p class="detalle-marca text-muted">${p.brand} </p>
        <span class="etiqueta etiqueta-menta mb-2">${p.category}</span>
        <p class="producto-precio">${formatearPrecio(p.price)}</p>
        <p class="">${p.detail}</p>
        <ul class="d-flex flex-wrap list-unstyled px-0 gap-2">${p.characteristics.map((t) => `<li class="etiqueta etiqueta-categoria">${t}</li>`).join("")}</ul>
        <button type="button" data-id="${p.id}" class="btn-agregar-carrito py-3 mb-1">
          <i class="bi bi-bag-plus" aria-hidden="true"></i>
          Agregar al carrito
        </button>
      </div>
    </div>`;
  dlg.showModal();
}

export { abreDetalle };