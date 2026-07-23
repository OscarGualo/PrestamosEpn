document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Editar encargado",
    subtitle: `Actualizar registro — ${sede.nombreCorto}`,
  });

  // El tab "Datos Administrativos" ya no es exclusivo de Orellana.

  // ----- Conexión real al backend (ambas sedes) -----
  try {
    data.encargados = await fetchEncargadosCentralizado(sede.id);
    console.log(`✅ Encargados cargados desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  // Campos administrativos son visibles para ambos nodos ahora

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = `<tr><th>Cédula</th><th>Nombre</th><th>Correo</th><th>Acciones</th></tr>`;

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
          <td>${enc.correo || "-"}</td>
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
    document.getElementById("sedeBox").textContent = enc.idSede === "01" ? "01 — Rubén Orellana" : "02 — El Bosque";

    document.getElementById("correoInput").value = enc.correo || "";
    document.getElementById("nivelSelect").value = enc.nivelTitulo || "";
    document.getElementById("salarioInput").value = enc.salario ?? "";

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

    errorBox.classList.remove("visible");

    try {
      await updateEncargado(cedula, cambios, sede.id);
      window.location.href = "encargados.html";
    } catch (error) {
      errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
      errorBox.classList.add("visible");
    }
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
