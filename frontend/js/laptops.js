/* ===========================================
   Módulo Laptops - listado principal
   Estadísticas + tabla de inventario con búsqueda y filtro.
   Las acciones (crear/editar/detalle/eliminar) viven en sus
   propias páginas: laptops-crear.html, laptops-editar.html,
   laptops-detalle.html, laptops-eliminar.html.
   =========================================== */

document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("laptops", {
    title: "Laptops",
    subtitle: `Inventario local — ${sede.nombreCorto}`,
  });

  document.getElementById("inventarioTitulo").textContent = `Inventario Sede ${sede.nombreCorto}`;

  // ----- Conexión real al backend (Orellana y El Bosque ya tienen endpoint listo) -----
  if (sede.id === "01" || sede.id === "02") {
    try {
      data.laptops = await fetchLaptops(sede.id);
      console.log(`✅ Laptops cargadas desde la base de datos real de ${sede.nombreCorto}.`);
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
      // Si el backend no responde, data.laptops sigue con los datos mock como respaldo.
    }
  }

  const tbody = document.getElementById("laptopsTableBody");
  const searchInput = document.getElementById("buscarLaptopInput");
  const filtroSelect = document.getElementById("filtroDisponibilidad");

  function renderStats() {
    const laptops = data.laptops;
    document.getElementById("statEnSede").textContent = laptops.length;
    document.getElementById("statDisp").textContent = laptops.filter((l) => l.disponibilidad === "Disponible").length;
    document.getElementById("statOcup").textContent = laptops.filter((l) => l.disponibilidad === "Ocupada").length;
    document.getElementById("statMalo").textContent = laptops.filter((l) => l.estado === "Malo").length;
  }

  function renderTabla() {
    const texto = searchInput.value.trim().toLowerCase();
    const filtro = filtroSelect.value;

    let laptops = data.laptops;

    if (texto) {
      laptops = laptops.filter(
        (l) =>
          l.id.toLowerCase().includes(texto) ||
          l.marca.toLowerCase().includes(texto) ||
          l.modelo.toLowerCase().includes(texto)
      );
    }
    if (filtro !== "Todas") {
      laptops = laptops.filter((l) => l.disponibilidad === filtro);
    }

    if (laptops.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No se encontraron laptops con ese criterio.</td></tr>`;
      return;
    }

    tbody.innerHTML = laptops
      .map(
        (l) => `
        <tr>
          <td>${l.id}</td>
          <td>
            <div class="laptop-cell">
              <span class="laptop-avatar">${l.marca.charAt(0).toUpperCase()}</span>
              <div class="laptop-cell-text">
                <div class="marca">${l.marca}</div>
                <div class="modelo">${l.modelo}</div>
              </div>
            </div>
          </td>
          <td>${l.procesador}</td>
          <td>${l.ram}</td>
          <td><span class="badge ${disponibilidadBadgeClass(l.disponibilidad)}">${l.disponibilidad}</span></td>
          <td><span class="badge ${estadoBadgeClass(l.estado)}">${l.estado}</span></td>
          <td>
            <div class="table-actions">
              <a class="table-action-btn" title="Ver detalle" href="laptops-detalle.html?id=${l.id}">${svgIcon("eye")}</a>
              <a class="table-action-btn" title="Editar" href="laptops-editar.html?id=${l.id}">${svgIcon("edit")}</a>
              <a class="table-action-btn danger" title="Eliminar" href="laptops-eliminar.html?id=${l.id}">${svgIcon("trash")}</a>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  searchInput.addEventListener("input", renderTabla);
  filtroSelect.addEventListener("change", renderTabla);

  renderStats();
  renderTabla();
});

function disponibilidadBadgeClass(disponibilidad) {
  return disponibilidad === "Disponible" ? "badge-success" : "badge-danger";
}

function estadoBadgeClass(estado) {
  if (estado === "Bueno") return "badge-success";
  if (estado === "Regular") return "badge-warning";
  return "badge-danger";
}

// íconos adicionales usados solo en este módulo (se suman a los de layout.js)
Object.assign(ICONS, {
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
});
