/* ===========================================
   Componente de layout: sidebar + topbar
   Se reutiliza en dashboard.html, laptops.html, etc.
   =========================================== */

const NAV_ITEMS = [
  {
    section: "Principal",
    links: [{ id: "dashboard", label: "Dashboard", icon: "grid", href: "dashboard.html" }],
  },
  {
    section: "Módulos",
    links: [
      { id: "laptops", label: "Laptops", icon: "laptop", href: "laptops.html" },
      { id: "encargados", label: "Encargados", icon: "users", href: "encargados.html" },
      { id: "ayudantes", label: "Ayudantes", icon: "user-plus", href: "ayudantes.html", soloSede: "01" },
      { id: "estudiantes", label: "Estudiantes", icon: "grad-cap", href: "estudiantes.html" },
      { id: "prestamos", label: "Préstamos", icon: "clipboard", href: "prestamos.html" },
      { id: "sedes", label: "Sedes", icon: "map-pin", href: "sedes.html" },
    ],
  },
];

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  laptop: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M1 20h22"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  "user-plus": '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="17" y1="11" x2="23" y2="11"/>',
  "grad-cap": '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1 3 3 6 3s6-2 6-3v-5"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4"/>',
  "map-pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
};

function svgIcon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

/**
 * Renderiza el sidebar dentro del elemento con id="sidebarMount"
 * y el topbar dentro de "topbarMount".
 * @param {string} activeId - id del link activo (ej. "dashboard")
 * @param {{title: string, subtitle: string}} topbarInfo
 */
function renderAppLayout(activeId, topbarInfo) {
  const sede = getSedeActiva();

  if (!isAutenticado()) {
    window.location.href = "login.html";
    return;
  }

  // ----- Sidebar -----
  const sidebarMount = document.getElementById("sidebarMount");
  if (sidebarMount) {
    let navHtml = "";
    NAV_ITEMS.forEach((group) => {
      navHtml += `<div class="sidebar-section-label">${group.section}</div>`;
      group.links.forEach((link) => {
        if (link.soloSede && link.soloSede !== sede.id) return; // regla de negocio: Ayudantes solo en 01
        const activeClass = link.id === activeId ? "active" : "";
        navHtml += `
          <a href="${link.href}" class="sidebar-link ${activeClass}">
            ${svgIcon(link.icon)}
            <span>${link.label}</span>
          </a>`;
      });
    });

    sidebarMount.innerHTML = `
      <aside class="sidebar" id="sidebarEl">
        <div class="sidebar-brand">
          <img src="../assets/logo-epn.png" alt="EPN" />
          <div class="sidebar-brand-text">
            <div class="sidebar-brand-name">GestorEPN</div>
            <div class="sidebar-brand-sede">${sede.nombre}</div>
          </div>
        </div>
        <nav class="sidebar-nav">${navHtml}</nav>
        <div class="sidebar-footer">Escuela Politécnica Nacional</div>
      </aside>`;
  }

  // ----- Topbar -----
  const topbarMount = document.getElementById("topbarMount");
  if (topbarMount && topbarInfo) {
    const usuario = sessionStorage.getItem("usuario") || "usuario";
    const inicial = usuario.charAt(0).toUpperCase();

    topbarMount.innerHTML = `
      <header class="app-topbar">
        <div class="app-topbar-title">
          <h1>${topbarInfo.title}</h1>
          <p>${topbarInfo.subtitle}</p>
        </div>
        <div class="app-topbar-right">
          <span class="sede-pill"><span class="sede-dot"></span>${sede.nombre}</span>
          <span class="avatar-circle">${inicial}</span>
          <button class="icon-btn" id="logoutBtn" title="Cerrar sesión">${svgIcon("logout")}</button>
        </div>
      </header>`;

    document.getElementById("logoutBtn").addEventListener("click", cerrarSesion);
  }
}
