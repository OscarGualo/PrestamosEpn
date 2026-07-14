document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("ayudantes", {
    title: "Eliminar ayudante",
    subtitle: `Actualizar registros — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        El módulo de Ayudantes es exclusivo de la Sede Rubén Orellana.
      </div>`;
    return;
  }

  // ----- Conexión real al backend (Ayudantes solo existe en Orellana) -----
  try {
    [data.ayudantes, data.encargados] = await Promise.all([fetchAyudantes(sede.id), fetchEncargados(sede.id)]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  function nombreEncargado(cedulaEncargado) {
    const enc = data.encargados.find((e) => e.cedula === cedulaEncargado);
    return enc ? `${enc.nombre} ${enc.apellido}` : "-";
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarAyudanteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");
  const deleteError = document.getElementById("deleteError");
  const deleteErrorText = document.getElementById("deleteErrorText");

  let cedulaSeleccionada = null;

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron ayudantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (a) => `
        <tr>
          <td>${a.cedula}</td>
          <td>${a.nombre} ${a.apellido}</td>
          <td>$${a.costoHora.toFixed(2)}/h</td>
          <td>${nombreEncargado(a.cedulaEncargado)}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-danger btn-sm" data-cedula="${a.cedula}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                </svg>
                Eliminar
              </button>
            </div>
          </td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.cedula));
    });
  }

  function seleccionarParaEliminar(cedula) {
    const a = data.ayudantes.find((x) => x.cedula === cedula);
    if (!a) return;

    cedulaSeleccionada = cedula;
    document.getElementById("confirmNombre").textContent = `${a.nombre} ${a.apellido}`;
    document.getElementById("confirmDetalle").textContent = `${a.cedula} · $${a.costoHora.toFixed(2)}/h · Encargado: ${nombreEncargado(a.cedulaEncargado)}`;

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

    try {
      await deleteAyudante(cedulaSeleccionada, sede.id);
      window.location.href = "ayudantes.html";
    } catch (error) {
      deleteErrorText.textContent = `No se pudo eliminar el ayudante: ${error.message}`;
      deleteError.classList.add("visible");
    }
  });

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.ayudantes.filter(
      (a) => !texto || `${a.cedula} ${a.nombre} ${a.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.ayudantes);

  const cedulaParam = new URLSearchParams(window.location.search).get("cedula");
  if (cedulaParam) seleccionarParaEliminar(cedulaParam);
});
