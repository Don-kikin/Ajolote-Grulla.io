import { consultSesionActive, logout } from "../pages/login/sesion.js"
// NUEVO: Importa la función para obtener el total de artículos en el carrito
import { obtenerCantidadTotal } from "../utils/carritoStorage.js";

// NUEVO: Evita registrar listeners duplicados si renderHeader() se vuelve a llamar
let listenersCarritoRegistrados = false;

// NUEVO: Actualiza el numerito (badge) del carrito en escritorio y móvil
function actualizarContadorCarrito() {
    const total = obtenerCantidadTotal();
    document.querySelectorAll(".carrito-contador").forEach((badge) => {
        badge.textContent = String(total);
        badge.classList.toggle("d-none", total === 0);
    });
}

export function renderHeader() {
    const header = document.getElementById("header");

    if (!header) return;

    // Obtener la página actual
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    let usuario = consultSesionActive();
    let zonaSesion = "";

    if (usuario === null) {
        zonaSesion = `
            <a href="./login.html"
            id="btnInicioSesion"
            class="btn rounded-pill px-3">
                Iniciar Sesión
            </a>
        `;
    } else {
        zonaSesion = `
            <div class="dropdown">
                <button
                    class="btn rounded-pill px-3 dropdown-toggle btn-usuario"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                >
                    ${usuario.fullname.trim().split(/\s+/)[0]}
                </button>

                <ul class="dropdown-menu dropdown-menu-end">
                    <li>
                        <button
                            class="dropdown-item btn-cerrar-sesion"
                            type="button"
                        >
                            Cerrar sesión
                        </button>
                    </li>
                </ul>
            </div>
        `;
    }

    header.innerHTML = `
    <nav class="navbar fixed-top navbar-expand-xl">
        <div class="container-fluid ">
            <!-- Nombre de la tienda -->
            <a class="navbar-brand d-flex align-items-center" href="./index.html">
            <img src="./assets/logos/Positivo.png" alt="Logo" id="logo" width="40" height="32" class="d-inline-block aling-text-top me-2">
            <span id="nombreTienda" class="d-none d-md-inline">Ajolote & Grulla </span>
            </a>

            <!-- barra de busqueda -->
              
            <div class="d-flex align-items-center d-xl-none">
                <button class="btn btn-busqueda-Collapse" type="button"  data-bs-toggle="offcanvas" data-bs-target="#offcanvasBusqueda" aria-controls="offcanvasBusqueda">
                <i class="bi bi-search"></i>
                </button>
            </div>

            <form id="formBusqueda" class="d-none d-xl-flex rounded-5 col-xx-lg">
                <div class="input-group barra-encabezado">
                    <input class="form-control" type="search" placeholder="Busca tu producto" aria-label="Buscar">
                    <button class="btn btn-busqueda" type="button"><i class="bi bi-search"></i></button>
                </div>
            </form>
            <!-- links de Navegación -->
            <div class="d-flex align-items-center d-xl-none">
                <button id="btnMenu" class="btn navbar-toggler" type="button"  data-bs-toggle="offcanvas" data-bs-target="#offcanvasMenu" aria-controls="offcanvasMenu">
                <i class="navbar-toggler-icon"></i>
                </button> 
            </div>

            <div class="d-none d-xl-flex text-nowrap" id="navbarTogglerPestañas">
                <ul class="navbar-nav align-items-center me-auto mb-1 mb-xl-0">
                    <li class="nav-item p-2 ms-auto">
                        <a href="./index.html" class="nav-link 
                        ${currentPage === "index.html"
                            ? " activo"
                            : " nav-link"
                        }">Inicio</a>
                    </li>
                    <li class="nav-item p-2 ms-auto">
                        <a href="./products.html" class="nav-link 
                        ${currentPage === "products.html"
                            ? "activo"
                            : " nav-link"
                        }">Catálogo</a>             
                    </li>
                    <li class="nav-item p-2 ms-auto">
                        <a href="./about.html" class="nav-link 
                        ${currentPage === "about.html"
                            ? "activo"
                            : " nav-link"
                        }">Sobre Nosotros</a>
                    </li>
                    <li class="nav-item p-2 ms-auto">
                        <a href="./contact.html" class="nav-link 
                        ${currentPage === "contact.html"
                            ? " activo"
                            : " nav-link"
                        }">Contáctanos</a>
                    </li>
                    <!-- MODIFICADO: Enlace real a ./carrito.html y contador de artículos -->
                    <li class="nav-item p-2 ms-auto">
                        <a href="./carrito.html" id="carritoCompra" class="btn rounded-pill px-3 position-relative" aria-label="Ver carrito de compras">
                            <i class="bi bi-cart2"></i>
                            <span class="carrito-contador position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger d-none">0</span>
                        </a>
                    </li>
                    <li class="nav-item p-2 ms-auto">
                        ${zonaSesion}
                    </li>
                </ul>
            </div>
        </div>
    </nav>


    <!-- Offcanvas de busqueda -->
    <div class="offcanvas offcanvas-top" data-bs-scroll="true" tabindex="-1" id="offcanvasBusqueda" aria-labelledby="offcanvasBusquedaLabel">
        <div class="offcanvas-header">
            <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
        </div>
        <div class="offcanvas-body">
            <div class="input-group justify-content-center">
                <form id="formBusqueda" class="rounded-5 ">
                    <div class="input-group barra-encabezado">
                        <input class="form control" type="search" placeholder="Busca tu producto" aria-label="Buscar">
                        <button class="btn btn-busqueda" type="button"><i class="bi bi-search"></i></button>
                    </div>
                </form>
            </div>
        </div>
    </div>


    <!-- Offcanvas de navegacion -->
    <div class="offcanvas offcanvas-end" tabindex="-1" id="offcanvasMenu" aria-labelledby="offcanvasMenu">
        <div class="offcanvas-header">
            <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
        </div>
        <div class="offcanvas-body">
            <ul class="navbar-nav  me-auto mb-1 mb-xl-0">
                <!-- MODIFICADO: Enlace real a ./carrito.html y contador en menú móvil (se mantiene id="carritoCompra" para no perder estilos de header.css) -->
                <li class="nav-item p-2 ms-auto">
                    <a href="./carrito.html" id="carritoCompra" class="btn rounded-pill px-3 position-relative" aria-label="Ver carrito de compras">
                        <i class="bi bi-cart2"></i>
                        <span class="carrito-contador position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger d-none">0</span>
                    </a>
                </li>
                <li class="nav-item p-2 ms-auto">
                    ${zonaSesion}
                </li>
                <li class="nav-item p-2 ms-auto">
                    <a href="./index.html" class="nav-link ${currentPage === "index.html"
                    ? " activo"
                    : " nav-link"
                    }">Inicio</a>
                </li>
                <li class="nav-item p-2 ms-auto">
                    <a href="./products.html" class="nav-link 
                   ${currentPage === "products.html"
                    ? "activo"
                    : " nav-link"
                    }">Catálogo</a>
                </li>
                <li class="nav-item p-2 ms-auto">
                    <a href="./about.html" class="nav-link 
                    ${currentPage === "about.html"
                    ? "activo"
                : " nav-link"
                }">Sobre Nosotros</a>
                </li>
                <li class="nav-item p-2 ms-auto">
                    <a href="./contact.html" class="nav-link 
                    ${currentPage === "contact.html"
                    ? " activo"
                    : " nav-link"
                    }">Contáctanos</a>
                </li>
            </ul>    
        </div>
    </div>

    `;

    let botoneslogout = document.querySelectorAll(".btn-cerrar-sesion");


    botoneslogout.forEach(function (boton) {
        boton.addEventListener("click", logout);
    })

    // NUEVO: Inicializa el contador del carrito y escucha actualizaciones en tiempo real
    actualizarContadorCarrito();

    if (!listenersCarritoRegistrados) {
        window.addEventListener("carritoActualizado", actualizarContadorCarrito);
        window.addEventListener("storage", actualizarContadorCarrito);
        listenersCarritoRegistrados = true;
    }
}