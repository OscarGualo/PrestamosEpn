/* ===========================================
   Módulo Laptops - vista combinada "Todas las sedes"
   Solo lectura: consulta V_laptop (vista particionada SQL Server,
   Linked Server entre Orellana y El Bosque) vía GET /api/laptops/todas.
   Sin columna de Acciones: editar/detalle/eliminar resuelven la tabla
   según la sede ACTIVA de la sesión, no un parámetro por fila, así que
   no se puede navegar de forma segura desde aquí a una laptop de la
   otra sede sin cablear antes un ?sede= explícito en esas páginas.
   =========================================== */

document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();

  renderAppLayout("laptops", {
    title: "Laptops — Todas las sedes",
    subtitle: "Inventario combinado (V_laptop)",
  });

  let laptops = [];
  const tbody = document.getElementById("laptopsTableBody");

  try {
    laptops = await fetchLaptopsTodas();
    console.log("✅ Laptops de ambas sedes cargadas desde V_laptop.");
  } catch (error) {
    console.error("❌ No se pudo conectar al backend:", error.message);
    tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No se pudo cargar el inventario combinado: ${error.message}</td></tr>`;
    return;
  }

  const searchInput = document.getElementById("buscarLaptopInput");
  const filtroSelect = document.getElementById("filtroDisponibilidad");

  function renderStats() {
    document.getElementById("statTotal").textContent = laptops.length;
    document.getElementById("statDisp").textContent = laptops.filter((l) => l.disponibilidad === "Disponible").length;
    document.getElementById("statOcup").textContent = laptops.filter((l) => l.disponibilidad === "Ocupada").length;
  }

  function renderTabla() {
    const texto = searchInput.value.trim().toLowerCase();
    const filtro = filtroSelect.value;

    let lista = laptops;

    if (texto) {
      lista = lista.filter(
        (l) =>
          l.id.toLowerCase().includes(texto) ||
          l.marca.toLowerCase().includes(texto) ||
          l.modelo.toLowerCase().includes(texto)
      );
    }
    if (filtro !== "Todas") {
      lista = lista.filter((l) => l.disponibilidad === filtro);
    }

    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No se encontraron laptops con ese criterio.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (l) => `
        <tr>
          <td>${l.id}</td>
          <td>
            <div class="laptop-cell">
              <span class="laptop-avatar">${l.marca.charAt(0).toUpperCase()}</span>
              <span>${l.marca}</span>
            </div>
          </td>
          <td>${l.modelo}</td>
          <td>${l.ram}</td>
          <td>${l.procesador}</td>
          <td><span class="badge ${disponibilidadBadgeClass(l.disponibilidad)}">${l.disponibilidad}</span></td>
          <td><span class="badge ${estadoBadgeClass(l.estado)}">${l.estado}</span></td>
          <td>${SEDES[l.idSede]?.nombreCorto ?? l.idSede ?? sede.nombreCorto}</td>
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
