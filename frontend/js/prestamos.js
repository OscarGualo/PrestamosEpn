document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Prestamos",
    subtitle: `Gestión de préstamos — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (sede.id === "01") {
    try {
      [data.prestamos, data.laptops, data.encargados] = await Promise.all([
        fetchPrestamos(sede.id),
        fetchLaptops(sede.id),
        fetchEncargados(sede.id),
      ]);
      console.log("✅ Préstamos cargados desde la base de datos real de Orellana.");
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
  }

  function nombreEncargado(cedula) {
    const enc = data.encargados.find((e) => e.cedula === cedula);
    return enc ? `${enc.nombre} ${enc.apellido}` : cedula;
  }

  const activos = data.prestamos.filter((p) => p.estado === "Activo").length;
  const cerrados = data.prestamos.filter((p) => p.estado !== "Activo").length;
  const disponibles = data.laptops.filter((l) => l.disponibilidad === "Disponible").length;

  document.getElementById("statActivos").textContent = activos;
  document.getElementById("statCerrados").textContent = cerrados;
  document.getElementById("statLaptopsNodo").textContent = data.laptops.length;
  document.getElementById("statLaptopsDisp").textContent = disponibles;

  const tbody = document.getElementById("prestamosTableBody");
  const searchInput = document.getElementById("buscarPrestamoInput");
  const filtroEstado = document.getElementById("filtroEstado");

  function render(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="8">No se encontraron préstamos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>
            <div class="laptop-id-cell">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M1 20h22"/></svg>
              ${p.idLaptop}
            </div>
          </td>
          <td>${p.codigoEstudiante}</td>
          <td>${nombreEncargado(p.cedulaEncargado)}</td>
          <td>${formatFecha(p.fechaPrestamo)}</td>
          <td>${p.fechaDevolucion ? formatFecha(p.fechaDevolucion) : "—"}</td>
          <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          <td>
            <div class="table-actions">
              <a href="prestamos-detalle.html?id=${p.id}" class="table-action-btn" title="Ver detalle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </a>
              <a href="prestamos-editar.html?id=${p.id}" class="table-action-btn" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
              </a>
              <a href="prestamos-eliminar.html?id=${p.id}" class="table-action-btn danger" title="Eliminar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </a>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  function aplicarFiltros() {
    const texto = searchInput.value.trim().toLowerCase();
    const estado = filtroEstado.value;

    const filtrados = data.prestamos.filter((p) => {
      const coincideTexto =
        !texto || `${p.id} ${p.idLaptop} ${p.codigoEstudiante}`.toLowerCase().includes(texto);
      const coincideEstado = estado === "Todos" || p.estado === estado;
      return coincideTexto && coincideEstado;
    });

    render(filtrados);
  }

  searchInput.addEventListener("input", aplicarFiltros);
  filtroEstado.addEventListener("change", aplicarFiltros);

  render(data.prestamos);
});

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
