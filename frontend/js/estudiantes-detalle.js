document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("estudiantes", {
    title: "Detalle estudiante",
    subtitle: `Consultar registro — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend (ambas sedes; El Bosque es solo lectura) -----
  // Se traen también los préstamos para el "Historial préstamos" y el badge
  // de préstamos de la tabla, que deben reflejar datos reales, no el mock.
  try {
    [data.estudiantes, data.prestamos] = await Promise.all([
      fetchEstudiantes(sede.id),
      fetchPrestamos(sede.id),
    ]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("rowCedula").style.display = esOrellana ? "flex" : "none";
  document.getElementById("rowCarrera").style.display = esOrellana ? "flex" : "none";

  function prestamosActivos(codigo) {
    return data.prestamos.filter((p) => p.codigoEstudiante === codigo && p.estado === "Activo").length;
  }

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr><th>Código Único</th><th>Nombre</th><th>Carrera</th><th>Préstamos</th><th>Acciones</th></tr>`
    : `<tr><th>Código Único</th><th>Nombre</th><th>Préstamos</th><th>Acciones</th></tr>`;

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEstudianteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  function renderTabla(lista) {
    const colspan = esOrellana ? 5 : 4;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}">No se encontraron estudiantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((e) => {
        const activos = prestamosActivos(e.codigo);
        const columnas = esOrellana
          ? `<td>${e.codigo}</td><td>${e.nombre} ${e.apellido}</td><td>${e.carrera}</td>`
          : `<td>${e.codigo}</td><td>${e.nombre} ${e.apellido}</td>`;

        return `
        <tr>
          ${columnas}
          <td><span class="badge ${activos > 0 ? "badge-danger" : "badge-neutral"}">${activos > 0 ? `${activos} activo${activos === 1 ? "" : "s"}` : "Ninguno"}</span></td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-codigo="${e.codigo}">Ver detalle</button></div></td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("button[data-codigo]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.codigo));
    });
  }

  function mostrarDetalle(codigo) {
    const est = data.estudiantes.find((e) => e.codigo === codigo);
    if (!est) return;

    document.getElementById("detCodigo").textContent = est.codigo;
    document.getElementById("detNombre").textContent = `${est.nombre} ${est.apellido}`;
    document.getElementById("detCorreo").textContent = est.correo;

    if (esOrellana) {
      document.getElementById("detCedula").textContent = est.cedula;
      document.getElementById("detCarrera").textContent = est.carrera;
    }

    document.getElementById("editarLink").href = `estudiantes-editar.html?codigo=${est.codigo}`;
    document.getElementById("eliminarLink").href = `estudiantes-eliminar.html?codigo=${est.codigo}`;

    const historial = data.prestamos.filter((p) => p.codigoEstudiante === est.codigo);
    document.getElementById("historialCountBadge").textContent = historial.length;

    const historialBody = document.getElementById("historialTableBody");
    if (historial.length === 0) {
      historialBody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay historial de préstamos para este estudiante.</td></tr>`;
    } else {
      historialBody.innerHTML = historial
        .map(
          (p) => `
          <tr>
            <td>${p.id}</td>
            <td>${p.idLaptop}</td>
            <td>${formatFecha(p.fechaPrestamo)}</td>
            <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          </tr>`
        )
        .join("");
    }

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.estudiantes.filter(
      (e) => !texto || `${e.codigo} ${e.nombre} ${e.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.estudiantes);

  const codigoParam = new URLSearchParams(window.location.search).get("codigo");
  if (codigoParam) mostrarDetalle(codigoParam);
});

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
