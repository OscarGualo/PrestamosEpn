document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("estudiantes", {
    title: "Estudiantes",
    subtitle: `Gestión de estudiantes — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend (ambas sedes; El Bosque es solo lectura) -----
  // Se traen también los préstamos para que la columna "Préstamos" y la stat
  // "Con préstamos activos" cuenten sobre datos reales, no sobre el mock.
  try {
    [data.estudiantes, data.prestamos] = await Promise.all([
      fetchEstudiantes(sede.id),
      fetchPrestamos(sede.id),
    ]);
    console.log(`✅ Estudiantes cargados desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  function prestamosActivos(codigo) {
    return data.prestamos.filter((p) => p.codigoEstudiante === codigo && p.estado === "Activo").length;
  }

  document.getElementById("statTotal").textContent = data.estudiantes.length;
  document.getElementById("statConPrestamos").textContent = data.estudiantes.filter(
    (e) => prestamosActivos(e.codigo) > 0
  ).length;

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr><th>Código Único</th><th>Cédula</th><th>Nombre</th><th>Correo</th><th>Carrera</th><th>Préstamos</th><th>Acciones</th></tr>`
    : `<tr><th>Código Único</th><th>Nombre</th><th>Correo</th><th>Préstamos</th><th>Acciones</th></tr>`;

  const filtroCarrera = document.getElementById("filtroCarrera");
  if (esOrellana) {
    filtroCarrera.style.display = "";
    const carreras = [...new Set(data.estudiantes.map((e) => e.carrera))];
    carreras.forEach((c) => {
      const option = document.createElement("option");
      option.value = c;
      option.textContent = c;
      filtroCarrera.appendChild(option);
    });
  }

  const tbody = document.getElementById("estudiantesTableBody");
  const searchInput = document.getElementById("buscarEstudianteInput");

  function render(lista) {
    const colspan = esOrellana ? 7 : 5;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}">No se encontraron estudiantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((e) => {
        const activos = prestamosActivos(e.codigo);
        const nombreCelda = `
          <div class="estudiante-cell">
            <span class="estudiante-avatar">${e.nombre.charAt(0)}</span>
            <div class="estudiante-cell-text">
              <div class="nombre">${e.nombre} ${e.apellido}</div>
              <div class="codigo">${e.codigo}</div>
            </div>
          </div>`;

        const columnas = esOrellana
          ? `
            <td>${e.codigo}</td>
            <td>${e.cedula}</td>
            <td>${nombreCelda}</td>
            <td>${e.correo}</td>
            <td>${e.carrera}</td>`
          : `
            <td>${e.codigo}</td>
            <td>${nombreCelda}</td>
            <td>${e.correo}</td>`;

        return `
        <tr>
          ${columnas}
          <td><span class="badge ${activos > 0 ? "badge-danger" : "badge-neutral"}">${activos > 0 ? `${activos} activo${activos === 1 ? "" : "s"}` : "Ninguno"}</span></td>
          <td>
            <div class="table-actions">
              <a href="estudiantes-detalle.html?codigo=${e.codigo}" class="table-action-btn" title="Ver detalle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </a>
              <a href="estudiantes-editar.html?codigo=${e.codigo}" class="table-action-btn" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
              </a>
              <a href="estudiantes-eliminar.html?codigo=${e.codigo}" class="table-action-btn danger" title="Eliminar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </a>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  function aplicarFiltros() {
    const texto = searchInput.value.trim().toLowerCase();
    const carrera = esOrellana ? filtroCarrera.value : "Todas";

    const filtrados = data.estudiantes.filter((e) => {
      const coincideTexto = !texto || `${e.codigo} ${e.nombre} ${e.apellido}`.toLowerCase().includes(texto);
      const coincideCarrera = !esOrellana || carrera === "Todas" || e.carrera === carrera;
      return coincideTexto && coincideCarrera;
    });

    render(filtrados);
  }

  searchInput.addEventListener("input", aplicarFiltros);
  filtroCarrera.addEventListener("change", aplicarFiltros);

  render(data.estudiantes);
});
