document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();

  renderAppLayout("sedes", {
    title: "Editar sede",
    subtitle: `Actualizar registro compartido — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        Este módulo no está disponible para la Sede El Bosque.
      </div>`;
    return;
  }

  // ----- Conexión real al backend (editar es exclusivo de Orellana) -----
  let sedes = SEDES_DATA;
  try {
    sedes = await fetchSedes(sede.id);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarSedeInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  function renderLiveTable() {
    const liveBody = document.getElementById("liveTableBody");
    liveBody.innerHTML = sedes.map(
      (s) => `
      <tr>
        <td>${s.id}</td>
        <td>${s.nombreSede}</td>
        <td>${s.ciudad}</td>
        <td>${s.direccion}</td>
      </tr>`
    ).join("");
  }

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No se encontraron sedes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (s) => `
        <tr>
          <td>${s.id}</td>
          <td>${s.nombreSede}</td>
          <td>${s.ciudad}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${s.id}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarSede(btn.dataset.id));
    });
  }

  function seleccionarSede(id) {
    const s = sedes.find((row) => row.id === id);
    if (!s) return;

    document.getElementById("panelTitulo").textContent = `Editar sede — ${s.nombreSede} (${s.id})`;
    document.getElementById("idBox").textContent = s.id;
    document.getElementById("nombreInput").value = s.nombreSede;
    document.getElementById("ciudadInput").value = s.ciudad;
    document.getElementById("direccionInput").value = s.direccion;

    form.dataset.editingId = s.id;
    errorBox.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelForm.style.display = "block";
  }

  function limpiarSeleccion() {
    delete form.dataset.editingId;
    panelForm.style.display = "none";
    panelEmpty.style.display = "block";
    errorBox.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = form.dataset.editingId;
    const nombreSede = document.getElementById("nombreInput").value.trim();
    const ciudad = document.getElementById("ciudadInput").value.trim();
    const direccion = document.getElementById("direccionInput").value.trim();

    if (!nombreSede || !ciudad || !direccion) {
      errorText.textContent = "Complete todos los campos requeridos antes de publicar.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    try {
      const actualizada = await updateSede(id, { nombreSede, ciudad, direccion }, sede.id);
      const s = sedes.find((row) => row.id === id);
      if (s) Object.assign(s, actualizada);

      renderLiveTable();
      renderTabla(sedes);
      limpiarSeleccion();
    } catch (error) {
      errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
      errorBox.classList.add("visible");
    }
  });

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = sedes.filter(
      (s) => !texto || `${s.id} ${s.nombreSede} ${s.ciudad}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(sedes);
  renderLiveTable();

  const idParam = new URLSearchParams(window.location.search).get("id");
  if (idParam) seleccionarSede(idParam);
});
