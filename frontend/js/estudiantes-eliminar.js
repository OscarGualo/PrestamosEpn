document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("estudiantes", {
    title: "Eliminar estudiante",
    subtitle: `Actualizar registro maestro — ${sede.nombreCorto}`,
  });

  const esOrellana = sede.id === "01";

  document.getElementById("tablaHead").innerHTML = esOrellana
    ? `<tr><th>Código Único</th><th>Nombre</th><th>Carrera</th><th>Préstamos Activos</th><th>Acciones</th></tr>`
    : `<tr><th>Código Único</th><th>Nombre</th><th>Préstamos Activos</th><th>Acciones</th></tr>`;

  let maestro = data.estudiantes;
  let prestamosOrellana = MOCK_DATA["01"].prestamos;
  let prestamosElBosque = MOCK_DATA["02"].prestamos;

  // ----- Conexión real al backend -----
  // También se traen los préstamos de AMBOS nodos: un estudiante puede
  // solicitar préstamos en cualquiera de las dos sedes, así que el bloqueo
  // de "no eliminar si tiene préstamos activos" debe revisar las dos bases
  // reales, no el mock.
  try {
    [maestro, prestamosOrellana, prestamosElBosque] = await Promise.all([
      fetchEstudiantes(sede.id),
      fetchPrestamos("01"),
      fetchPrestamos("02"),
    ]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  function prestamosActivosGlobal(codigo) {
    const activos01 = prestamosOrellana.filter((p) => p.codigoEstudiante === codigo && p.estado === "Activo").length;
    const activos02 = prestamosElBosque.filter((p) => p.codigoEstudiante === codigo && p.estado === "Activo").length;
    return activos01 + activos02;
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEstudianteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");
  const deleteError = document.getElementById("deleteError");
  const deleteErrorText = document.getElementById("deleteErrorText");

  let codigoSeleccionado = null;

  function renderTabla(lista) {
    const colspan = esOrellana ? 5 : 4;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}">No se encontraron estudiantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((e) => {
        const activos = prestamosActivosGlobal(e.codigo);
        const puedeEliminar = activos === 0;
        const accion = puedeEliminar
          ? `<button type="button" class="btn btn-danger btn-sm" data-codigo="${e.codigo}">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                 <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
               </svg>
               Eliminar
             </button>`
          : `<span class="no-disponible-text">No disponible</span>`;

        const columnaCarrera = esOrellana ? `<td>${e.carrera}</td>` : "";

        return `
        <tr>
          <td>${e.codigo}</td>
          <td>${e.nombre} ${e.apellido}</td>
          ${columnaCarrera}
          <td><span class="badge ${activos > 0 ? "badge-danger" : "badge-neutral"}">${activos > 0 ? `${activos} activo${activos === 1 ? "" : "s"}` : "Ninguno"}</span></td>
          <td><div class="table-actions">${accion}</div></td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("button[data-codigo]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.codigo));
    });
  }

  function seleccionarParaEliminar(codigo) {
    const est = maestro.find((e) => e.codigo === codigo);
    if (!est || prestamosActivosGlobal(codigo) > 0) return;

    codigoSeleccionado = codigo;
    document.getElementById("confirmNombre").textContent = `${est.nombre} ${est.apellido}`;
    document.getElementById("confirmDetalle").textContent = esOrellana ? `${est.codigo} · ${est.carrera}` : est.codigo;

    deleteError.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelConfirmar.style.display = "block";
  }

  function limpiarSeleccion() {
    codigoSeleccionado = null;
    panelConfirmar.style.display = "none";
    panelEmpty.style.display = "block";
    deleteError.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  confirmarBtn.addEventListener("click", async () => {
    if (!codigoSeleccionado) return;

    try {
      await deleteEstudiante(codigoSeleccionado, sede.id);
      window.location.href = "estudiantes.html";
    } catch (error) {
      deleteErrorText.textContent = `No se pudo eliminar el estudiante: ${error.message}`;
      deleteError.classList.add("visible");
    }
  });

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = maestro.filter(
      (e) => !texto || `${e.codigo} ${e.nombre} ${e.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(maestro);

  const codigoParam = new URLSearchParams(window.location.search).get("codigo");
  if (codigoParam) seleccionarParaEliminar(codigoParam);
});
