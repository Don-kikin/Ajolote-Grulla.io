
export function renderCarrusel() {
    const container = document.getElementById("about-carrusel");

    if (!container) return;

    container.innerHTML = `
        <div class="container-fluid seccion-mvv">

            <div id="slider-codersfree" class="carousel slide" data-bs-ride="carousel">

                <!-- Indicadores -->
                <div class="carousel-indicators">
                    <button type="button"
                        class="active"
                        data-bs-target="#slider-codersfree"
                        data-bs-slide-to="0"
                        aria-current="true"
                        aria-label="Misión">
                    </button>

                    <button type="button"
                        data-bs-target="#slider-codersfree"
                        data-bs-slide-to="1"
                        aria-label="Visión">
                    </button>

                    <button type="button"
                        data-bs-target="#slider-codersfree"
                        data-bs-slide-to="2"
                        aria-label="Valores">
                    </button>
                </div>

                <div class="carousel-inner">

                    <!-- Misión -->
                    <div class="carousel-item active">
                        <div class="mvv-slide-box">

                            <img
                                src="./assets/images/ajolo&grulla2.jpg.jpeg"
                                alt="Misión"
                                class="mvv-foto-circulo"
                            >

                            <div class="card border-0 card-carrusel">
                                <div class="card-body">
                                    <h3 class="card-title">Misión</h3>

                                    <p class="card-text">
                                        Brindar a nuestros clientes en México acceso exclusivo a papelería japonesa de alta calidad, diseño único y funcionalidad destacada, transformando la rutina diaria de organización y creatividad en una experiencia inspiradora. Nos diferenciamos al acercar artículos innovadores y de creadores independientes que promueven la expresión personal y el amor por los detalles.
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>

                    <!-- Visión -->
                    <div class="carousel-item">
                        <div class="mvv-slide-box">

                            <img
                                src="./assets/images/ajolote 1.jpg"
                                alt="Visión"
                                class="mvv-foto-circulo"
                            >

                            <div class="card border-0 card-vision">
                                <div class="card-body">
                                    <h3 class="card-title">Visión</h3>

                                    <p class="card-text">
                                        Ser el e-commerce referente en México de papelería estética y japonesa de nicho, reconocido por nuestra cuidada selección y una plataforma interactiva con perfilamiento dinámico. Buscamos conectar a una comunidad apasionada de creadores, estudiantes y profesionales con productos auténticos que inspiren sus ideas y proyectos cotidianos.
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>

                    <!-- Valores -->
                    <div class="carousel-item">
                        <div class="mvv-slide-box">

                            <img
                                src="./assets/images/grulla 1.jpg"
                                alt="Valores"
                                class="mvv-foto-circulo"
                            >

                            <div class="card border-0 card-valores">
                                <div class="card-body">
                                    <h3 class="card-title">Valores</h3>

                                    <p class="card-text">
                                        Nos regimos por la originalidad, la creatividad y la responsabilidad hacia nuestros clientes ofreciendo productos excepcionales de papelería japonesa y un servicio centrado en enriquecer la experiencia de nuestros clientes.
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>

                </div>

                <!-- Botón anterior -->
                <button
                    class="carousel-control-prev"
                    type="button"
                    data-bs-target="#slider-codersfree"
                    data-bs-slide="prev"
                >
                    <span
                        class="carousel-control-prev-icon bg-dark rounded-circle p-2"
                        aria-hidden="true">
                    </span>
                    <span class="visually-hidden">Anterior</span>
                </button>

                <!-- Botón siguiente -->
                <button
                    class="carousel-control-next"
                    type="button"
                    data-bs-target="#slider-codersfree"
                    data-bs-slide="next"
                >
                    <span
                        class="carousel-control-next-icon bg-dark rounded-circle p-2"
                        aria-hidden="true">
                    </span>
                    <span class="visually-hidden">Siguiente</span>
                </button>

            </div>

        </div>
    `;
}