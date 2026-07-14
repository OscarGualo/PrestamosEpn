document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Editar encargado",
    subtitle: `Actualizar registro — ${sede.nombreCorto}`,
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

  if (!esOrellana) {
    document.getElementById("camposAdminOrellana").style.display = "none";
    document.getElementById("academicosOrellana").style.display = "none";
  }

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr><th>Cédula</th><th>Nombre</th><th>Correo</th><th>Acciones</th></tr>`
    : `<tr><th>Cédula</th><th>Nombre</th><th>Teléfono</th><th>Acciones</th></tr>`;

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEncargadoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  function renderTabla(lista) {
    const colspan = esOrellana ? 4 : 4;
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="${colspan}">No se encontraron encargados con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (enc) => `
        <tr>
          <td>${enc.cedula}</td>
          <td>${enc.nombre} ${enc.apellido}</td>
          <td>${esOrellana ? enc.correo : enc.telefono || "-"}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-cedula="${enc.cedula}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarEncargado(btn.dataset.cedula));
    });
  }

  function seleccionarEncargado(cedula) {
    const enc = data.encargados.find((e) => e.cedula === cedula);
    if (!enc) return;

    document.getElementById("panelTitulo").textContent = `Editar — ${enc.nombre} ${enc.apellido}`;
    document.getElementById("cedulaBox").textContent = enc.cedula;
    document.getElementById("nombreInput").value = enc.nombre;
    document.getElementById("apellidoInput").value = enc.apellido;
    document.getElementById("telefonoInput").value = enc.telefono || "";
    document.getElementById("sedeBox").textContent = `${sede.id} — ${sede.nombreCorto}`;

    if (esOrellana) {
      document.getElementById("correoInput").value = enc.correo || "";
      document.getElementById("nivelSelect").value = enc.nivelTitulo || "";
      document.getElementById("salarioInput").value = enc.salario ?? "";
    }

    form.dataset.editingCedula = enc.cedula;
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
    const telefono = document.getElementById("telefonoInput").value.trim();

    if (!nombre || !apellido) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    const cambios = { nombre, apellido, telefono };

    if (esOrellana) {
      const correo = document.getElementById("correoInput").value.trim();
      const nivelTitulo = document.getElementById("nivelSelect").value;
      const salario = document.getElementById("salarioInput").value;

      if (!correo || !nivelTitulo || !salario) {
        errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
        errorBox.classList.add("visible");
        return;
      }

      cambios.correo = correo;
      cambios.nivelTitulo = nivelTitulo;
      cambios.salario = Number(salario);
    }

    errorBox.classList.remove("visible");

    if (esOrellana) {
      try {
        await updateEncargado(cedula, cambios, sede.id);
        window.location.href = "encargados.html";
      } catch (error) {
        errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    actualizarEncargado(data, cedula, cambios);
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
  if (cedulaParam) seleccionarEncargado(cedulaParam);
});

// Fase 1: muta el arreglo mock en memoria (se pierde al recargar).
// Fase 2: reemplazar por fetch PUT /api/encargados/:cedula { nombre, apellido, telefono, correo, nivelTitulo, salario }
function actualizarEncargado(data, cedula, cambios) {
  const enc = data.encargados.find((e) => e.cedula === cedula);
  if (!enc) return;
  Object.assign(enc, cambios);
}
