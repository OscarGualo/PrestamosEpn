/* ===========================================
   Módulo Préstamos - vista combinada "Todas las sedes"
   Solo lectura: consulta V_prestamo (vista particionada SQL Server,
   Linked Server entre Orellana y El Bosque) vía GET /api/prestamos/todas.
   Sin columna de Acciones: editar/detalle/eliminar resuelven la tabla
   según la sede ACTIVA de la sesión, no un parámetro por fila, así que
   no se puede navegar de forma segura desde aquí a un préstamo de la
   otra sede sin cablear antes un ?sede= explícito en esas páginas.
   =========================================== */

document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();

  renderAppLayout("prestamos", {
    title: "Préstamos — Todas las sedes",
    subtitle: "Historial combinado (V_prestamo)",
  });

  let prestamos = [];
  const tbody = document.getElementById("prestamosTableBody");

  try {
    prestamos = await fetchPrestamosTodas();
    console.log("✅ Préstamos de ambas sedes cargados desde V_prestamo.");
  } catch (error) {
    console.error("❌ No se pudo conectar al backend:", error.message);
    tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No se pudo cargar el historial combinado: ${error.message}</td></tr>`;
    return;
  }

  const searchInput = document.getElementById("buscarPrestamoInput");
  const filtroEstado = document.getElementById("filtroEstado");

  function renderStats() {
    document.getElementById("statActivos").textContent = prestamos.filter((p) => p.estado === "Activo").length;
    document.getElementById("statCerrados").textContent = prestamos.filter((p) => p.estado !== "Activo").length;
  }

  function render(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No se encontraron préstamos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (p) => `
        <tr>
          <td>
            <div class="laptop-id-cell">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M1 20h22"/></svg>
              ${p.idLaptop}
            </div>
          </td>
          <td>${p.nroPrestamo}</td>
          <td>${SEDES[p.idSedeLaptop]?.nombreCorto ?? sede.nombreCorto}</td>
          <td>${formatFecha(p.fechaPrestamo)}</td>
          <td>${p.fechaDevolucion ? formatFecha(p.fechaDevolucion) : "—"}</td>
          <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          <td>${p.codigoEstudiante}</td>
          <td>${p.cedulaEncargado}</td>
        </tr>`
      )
      .join("");
  }

  function aplicarFiltros() {
    const texto = searchInput.value.trim().toLowerCase();
    const estado = filtroEstado.value;

    const filtrados = prestamos.filter((p) => {
      const coincideTexto =
        !texto || `${p.id} ${p.idLaptop} ${p.codigoEstudiante}`.toLowerCase().includes(texto);
      const coincideEstado = estado === "Todos" || p.estado === estado;
      return coincideTexto && coincideEstado;
    });

    render(filtrados);
  }

  searchInput.addEventListener("input", aplicarFiltros);
  filtroEstado.addEventListener("change", aplicarFiltros);

  renderStats();
  render(prestamos);
});

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
