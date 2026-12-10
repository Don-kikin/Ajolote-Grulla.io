document.addEventListener("DOMContentLoaded", () => {
  // 1. Actualiza el año del footer automáticamente
  const footerYear = document.getElementById("footer-year");
  if (footerYear) {
    footerYear.textContent = new Date().getFullYear();
  }

  // 2. Desplazamiento suave para el botón "Volver arriba"
  const btnVolverArriba = document.getElementById("btn-volver-arriba");
  if (btnVolverArriba) {
    btnVolverArriba.addEventListener("click", (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      history.replaceState(null, "", "#top");
    });
  }

  // 3. Resalta en el índice rápido la cláusula que el usuario está leyendo
  const tocLinks = document.querySelectorAll(".toc-links a");
  const sections = document.querySelectorAll("#resumen, .clause[id]");

  if (tocLinks.length > 0 && sections.length > 0 && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const activeId = entry.target.getAttribute("id");
          tocLinks.forEach((link) => {
            const isCurrent = link.getAttribute("href") === `#${activeId}`;
            link.classList.toggle("active", isCurrent);
          });
        });
      },
      {
        rootMargin: "-90px 0px -65% 0px",
        threshold: 0,
      }
    );

    sections.forEach((section) => observer.observe(section));
  }
});