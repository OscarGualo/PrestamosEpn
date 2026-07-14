document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Eliminar encargado",
    subtitle: `Actualizar registros — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (esOrellana) {
    try {
      data.encargados = await fetchEncargados(sede.id);
      console.log("✅ Encargados cargados desde la base de datos real de Orellana.");
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
  }

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr><th>Cédula</th><th>Nombre</th><th>Correo</th><th>Préstamos Activos</th><th>Acciones</th></tr>`
    : `<tr><th>Cédula</th><th>Nombre</th><th>Teléfono</th><th>Préstamos Activos</th><th>Acciones</th></tr>`;

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEncargadoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");
  const deleteError = document.getElementById("deleteError");
  const deleteErrorText = document.getElementById("deleteErrorText");

  let cedulaSeleccionada = null;

  function prestamosActivos(cedula) {
    return data.prestamos.filter((p) => p.cedulaEncargado === cedula && p.estado === "Activo").length;
  }

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron encargados con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((enc) => {
        const activos = prestamosActivos(enc.cedula);
        const puedeEliminar = activos === 0;
        const accion = puedeEliminar
          ? `<button type="button" class="btn btn-danger btn-sm" data-cedula="${enc.cedula}">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                 <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
               </svg>
               Eliminar
             </button>`
          : `<span class="no-disponible-text">No disponible</span>`;

        return `
        <tr>
          <td>${enc.cedula}</td>
          <td>${enc.nombre} ${enc.apellido}</td>
          <td>${esOrellana ? enc.correo : enc.telefono || "-"}</td>
          <td><span class="badge ${activos > 0 ? "badge-danger" : "badge-neutral"}">${activos} activo${activos === 1 ? "" : "s"}</span></td>
          <td><div class="table-actions">${accion}</div></td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.cedula));
    });
  }

  function seleccionarParaEliminar(cedula) {
    const enc = data.encargados.find((e) => e.cedula === cedula);
    if (!enc || prestamosActivos(cedula) > 0) return;

    cedulaSeleccionada = cedula;
    document.getElementById("confirmNombre").textContent = `${enc.nombre} ${enc.apellido}`;
    document.getElementById("confirmDetalle").textContent = esOrellana
      ? `${enc.cedula} · ${enc.nivelTitulo} · $${enc.salario}`
      : `${enc.cedula} · ${enc.telefono || "sin teléfono"}`;

    deleteError.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelConfirmar.style.display = "block";
  }

  function limpiarSeleccion() {
    cedulaSeleccionada = null;
    panelConfirmar.style.display = "none";
    panelEmpty.style.display = "block";
    deleteError.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  confirmarBtn.addEventListener("click", async () => {
    if (!cedulaSeleccionada) return;

    if (esOrellana) {
      try {
        await deleteEncargado(cedulaSeleccionada, sede.id);
        window.location.href = "encargados.html";
      } catch (error) {
        deleteErrorText.textContent = `No se pudo eliminar el encargado: ${error.message}`;
        deleteError.classList.add("visible");
      }
      return;
    }

    eliminarEncargado(data, cedulaSeleccionada);
    window.location.href = "encargados.html";
  });

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.encargados.filter(
      (enc) => !texto || `${enc.cedula} ${enc.nombre} ${enc.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.encargados);

  const cedulaParam = new URLSearchParams(window.location.search).get("cedula");
  if (cedulaParam) seleccionarParaEliminar(cedulaParam);
});

// Fase 1: elimina del arreglo mock en memoria (se pierde al recargar).
// Fase 2: reemplazar por fetch DELETE /api/encargados/:cedula
function eliminarEncargado(data, cedula) {
  const index = data.encargados.findIndex((e) => e.cedula === cedula);
  if (index === -1) return;
  data.encargados.splice(index, 1);
}
