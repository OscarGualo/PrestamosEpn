document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("ayudantes", {
    title: "Editar ayudante",
    subtitle: `Actualizar registro — ${sede.nombreCorto}`,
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

  const encargadoSelect = document.getElementById("encargadoSelect");
  data.encargados.forEach((enc) => {
    const option = document.createElement("option");
    option.value = enc.cedula;
    option.textContent = `${enc.nombre} ${enc.apellido}`;
    encargadoSelect.appendChild(option);
  });

  function nombreEncargado(cedulaEncargado) {
    const enc = data.encargados.find((e) => e.cedula === cedulaEncargado);
    return enc ? `${enc.nombre} ${enc.apellido}` : "-";
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarAyudanteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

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
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-cedula="${a.cedula}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarAyudante(btn.dataset.cedula));
    });
  }

  function seleccionarAyudante(cedula) {
    const a = data.ayudantes.find((x) => x.cedula === cedula);
    if (!a) return;

    document.getElementById("panelTitulo").textContent = `Editar — ${a.nombre} ${a.apellido}`;
    document.getElementById("cedulaBox").textContent = a.cedula;
    document.getElementById("nombreInput").value = a.nombre;
    document.getElementById("apellidoInput").value = a.apellido;
    document.getElementById("correoInput").value = a.correo;
    document.getElementById("telefonoInput").value = a.telefono || "";
    document.getElementById("costoInput").value = a.costoHora;
    document.getElementById("nivelSelect").value = a.nivelTitulo || "";
    encargadoSelect.value = a.cedulaEncargado || "";

    form.dataset.editingCedula = a.cedula;
    errorBox.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelForm.style.display = "flex";
  }

  function limpiarSeleccion() {
    delete form.dataset.editingCedula;
    panelForm.style.display = "none";
    panelEmpty.style.display = "block";
    errorBox.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const cedula = form.dataset.editingCedula;
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const correo = document.getElementById("correoInput").value.trim();
    const telefono = document.getElementById("telefonoInput").value.trim();
    const costoHora = document.getElementById("costoInput").value;
    const nivelTitulo = document.getElementById("nivelSelect").value;
    const cedulaEncargado = encargadoSelect.value;

    if (!nombre || !apellido || !correo || !costoHora || !nivelTitulo || !cedulaEncargado) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    const cambios = {
      nombre,
      apellido,
      correo,
      telefono,
      costoHora: Number(costoHora),
      nivelTitulo,
      cedulaEncargado,
    };

    try {
      await updateAyudante(cedula, cambios, sede.id);
      window.location.href = "ayudantes.html";
    } catch (error) {
      errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
      errorBox.classList.add("visible");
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
  if (cedulaParam) seleccionarAyudante(cedulaParam);
});
