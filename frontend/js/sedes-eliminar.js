document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("sedes", {
    title: "Eliminar sede",
    subtitle: `Quitar nodo del registro — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        Este módulo no está disponible para la Sede El Bosque.
      </div>`;
    return;
  }

  const tbody = document.getElementById("selectorTableBody");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");

  let idSeleccionado = null;

  function renderTabla() {
    if (SEDES_DATA.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="3">No hay sedes registradas.</td></tr>`;
      return;
    }

    tbody.innerHTML = SEDES_DATA.map((s) => {
      const conDatos = tieneRegistros(s.id);
      return `
        <tr>
          <td>${s.id}</td>
          <td>${s.nombreSede}</td>
          <td>
            <button type="button" class="btn btn-secondary btn-sm estado-btn" data-id="${s.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
              </svg>
              ${conDatos ? "Con datos" : "Sin datos"}
            </button>
          </td>
        </tr>`;
    }).join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.id));
    });
  }

  function seleccionarParaEliminar(id) {
    const s = SEDES_DATA.find((row) => row.id === id);
    if (!s) return;

    idSeleccionado = id;
    const conDatos = tieneRegistros(id);

    document.getElementById("confirmNombre").textContent = s.nombreSede;
    document.getElementById("confirmDetalle").textContent = `id_sede: ${s.id} · ${s.ciudad}`;

    confirmarBtn.textContent = conDatos ? "No Disponible" : "Sí, eliminar";
    confirmarBtn.disabled = conDatos;

    panelEmpty.style.display = "none";
    panelConfirmar.style.display = "block";
  }

  function limpiarSeleccion() {
    idSeleccionado = null;
    panelConfirmar.style.display = "none";
    panelEmpty.style.display = "block";
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  confirmarBtn.addEventListener("click", () => {
    if (!idSeleccionado || tieneRegistros(idSeleccionado)) return;
    const index = SEDES_DATA.findIndex((s) => s.id === idSeleccionado);
    if (index !== -1) SEDES_DATA.splice(index, 1);
    idSeleccionado = null;
    limpiarSeleccion();
    renderTabla();
  });

  renderTabla();
});

// Una sede solo puede eliminarse si su nodo no tiene ningún registro de negocio asociado.
function tieneRegistros(idSede) {
  const nodo = MOCK_DATA[idSede];
  if (!nodo) return false;
  return (
    nodo.laptops.length > 0 ||
    nodo.encargados.length > 0 ||
    nodo.ayudantes.length > 0 ||
    nodo.estudiantes.length > 0 ||
    nodo.prestamos.length > 0
  );
}
