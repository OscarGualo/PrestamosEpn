document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("encargados", {
    title: "Info Expandida",
    subtitle: `Consulta de todos los encargados y campos — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (Centralizado) -----
  try {
    data.encargados = await fetchEncargadosCentralizado(sede.id);
    console.log(`✅ Encargados cargados desde la vista real centralizada.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("listadoTitulo").textContent = "Info Expandida";
  document.getElementById("statEnSede").textContent = data.encargados.length;

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = `<tr>
        <th>Cédula</th>
        <th>Nombre</th>
        <th>Apellido</th>
        <th>Teléfono</th>
        <th>Correo</th>
        <th>Nivel Título</th>
        <th>Salario</th>
        <th>Sede</th>
        <th>Acciones</th>
      </tr>`;

  const tbody = document.getElementById("encargadosTableBody");
  const searchInput = document.getElementById("buscarEncargadoInput");

  function render(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="9">No se encontraron encargados con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((e) => {
        const nombreCelda = `
          <div class="encargado-cell">
            <span class="encargado-avatar">${e.nombre.charAt(0)}</span>
            <span>${e.nombre}</span>
          </div>`;

        return `
        <tr>
          <td>${e.cedula}</td>
          <td>${nombreCelda}</td>
          <td>${e.apellido}</td>
          <td>${e.telefono || "-"}</td>
          <td>${e.correo || "-"}</td>
          <td>${e.nivelTitulo || "-"}</td>
          <td>${e.salario ? "$" + e.salario : "-"}</td>
          <td>${e.idSede ?? "-"}</td>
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

  const filterSelect = document.getElementById("filtroSedeSelect");

  function filtrarYMostrar() {
    const texto = searchInput.value.trim().toLowerCase();
    const sedeFiltro = filterSelect.value;

    const filtrados = data.encargados.filter((e) => {
      const cumpleTexto = !texto || `${e.cedula} ${e.nombre} ${e.apellido} ${e.correo}`.toLowerCase().includes(texto);
      const cumpleSede = !sedeFiltro || e.idSede === sedeFiltro;
      return cumpleTexto && cumpleSede;
    });
    render(filtrados);
  }

  searchInput.addEventListener("input", filtrarYMostrar);
  filterSelect.addEventListener("change", filtrarYMostrar);

  render(data.encargados);
});
