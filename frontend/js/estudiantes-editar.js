document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("estudiantes", {
    title: "Editar estudiante",
    subtitle: `Actualizar registro maestro — ${sede.nombreCorto}`,
  });

  const esOrellana = sede.id === "01";
  document.getElementById("campoCedula").style.display = esOrellana ? "" : "none";
  document.getElementById("campoCarrera").style.display = esOrellana ? "" : "none";

  // El registro maestro (con cédula/carrera) vive siempre en el nodo Orellana;
  // en El Bosque solo se editan los 4 campos locales.
  let maestro = data.estudiantes;

  // ----- Conexión real al backend -----
  try {
    maestro = await fetchEstudiantes(sede.id);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEstudianteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No se encontraron estudiantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (e) => `
        <tr>
          <td>${e.codigo}</td>
          <td>${e.nombre} ${e.apellido}</td>
          <td>${e.correo}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-codigo="${e.codigo}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-codigo]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarEstudiante(btn.dataset.codigo));
    });
  }

  function seleccionarEstudiante(codigo) {
    const est = maestro.find((e) => e.codigo === codigo);
    if (!est) return;

    document.getElementById("panelTitulo").textContent = `Editar — ${est.nombre} ${est.apellido}`;
    document.getElementById("codigoBox").textContent = est.codigo;
    document.getElementById("cedulaBox").textContent = est.cedula || "—";
    document.getElementById("nombreInput").value = est.nombre;
    document.getElementById("apellidoInput").value = est.apellido;
    document.getElementById("correoInput").value = est.correo;
    document.getElementById("carreraSelect").value = est.carrera || "";

    form.dataset.editingCodigo = est.codigo;
    errorBox.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelForm.style.display = "flex";
  }

  function limpiarSeleccion() {
    delete form.dataset.editingCodigo;
    panelForm.style.display = "none";
    panelEmpty.style.display = "block";
    errorBox.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const codigo = form.dataset.editingCodigo;
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const correo = document.getElementById("correoInput").value.trim();
    const carrera = document.getElementById("carreraSelect").value;

    if (!nombre || !apellido || !correo || (esOrellana && !carrera)) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    const payload = esOrellana ? { nombre, apellido, correo, carrera } : { nombre, apellido, correo };

    try {
      await updateEstudiante(codigo, payload, sede.id);
      window.location.href = "estudiantes.html";
    } catch (error) {
      errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
      errorBox.classList.add("visible");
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
  if (codigoParam) seleccionarEstudiante(codigoParam);
});
