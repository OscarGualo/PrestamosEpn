document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Encargados",
    subtitle: `Gestión de encargados — ${sede.nombreCorto}`,
  });

  // El tab "Datos Administrativos" es exclusivo de Orellana.
  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend (ambas sedes) -----
  try {
    data.encargados = await fetchEncargados(sede.id);
    console.log(`✅ Encargados cargados desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("listadoTitulo").textContent = `Encargados — ${sede.nombreCorto}`;
  document.getElementById("statEnSede").textContent = data.encargados.length;

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr>
        <th>Cédula</th><th>Nombre</th><th>Correo</th><th>Nivel Título</th><th>Salario</th><th>Acciones</th>
      </tr>`
    : `<tr>
        <th>Cédula</th><th>Nombre</th><th>Teléfono</th><th>Acciones</th>
      </tr>`;

  const tbody = document.getElementById("encargadosTableBody");
  const searchInput = document.getElementById("buscarEncargadoInput");

  function render(lista) {
    const colspan = esOrellana ? 6 : 4;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}">No se encontraron encargados con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((e) => {
        const nombreCelda = `
          <div class="encargado-cell">
            <span class="encargado-avatar">${e.nombre.charAt(0)}</span>
            <div class="encargado-cell-text">
              <div class="nombre">${e.nombre} ${e.apellido}</div>
              <div class="cedula">${e.cedula}</div>
            </div>
          </div>`;

        const columnas = esOrellana
          ? `
            <td>${e.cedula}</td>
            <td>${nombreCelda}</td>
            <td>${e.correo}</td>
            <td>${e.nivelTitulo}</td>
            <td>$${e.salario}</td>`
          : `
            <td>${e.cedula}</td>
            <td>${nombreCelda}</td>
            <td>${e.telefono || "-"}</td>`;

        return `
        <tr>
          ${columnas}
          <td>
            <div class="table-actions">
              <a href="encargados-detalle.html?cedula=${e.cedula}" class="table-action-btn" title="Ver detalle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </a>
              <a href="encargados-editar.html?cedula=${e.cedula}" class="table-action-btn" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
              </a>
              <a href="encargados-eliminar.html?cedula=${e.cedula}" class="table-action-btn danger" title="Eliminar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </a>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.encargados.filter(
      (e) => !texto || `${e.cedula} ${e.nombre} ${e.apellido}`.toLowerCase().includes(texto)
    );
    render(filtrados);
  });

  render(data.encargados);
});
