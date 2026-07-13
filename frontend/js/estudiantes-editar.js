document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("estudiantes", {
    title: "Editar estudiante",
    subtitle: `Actualizar registro maestro — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        Este módulo no está disponible para la Sede El Bosque.
      </div>`;
    return;
  }

  // El registro maestro (con cédula/carrera) vive siempre en el nodo Orellana;
  // Editar coordina la actualización y la replica hacia El Bosque.
  const maestro = MOCK_DATA["01"].estudiantes;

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
    document.getElementById("cedulaBox").textContent = est.cedula;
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

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const codigo = form.dataset.editingCodigo;
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const correo = document.getElementById("correoInput").value.trim();
    const carrera = document.getElementById("carreraSelect").value;

    if (!nombre || !apellido || !correo || !carrera) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");
    actualizarEstudiante(codigo, { nombre, apellido, correo, carrera });
    window.location.href = "estudiantes.html";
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

// Fase 1: actualiza el registro maestro (01) y sincroniza (upsert) la réplica reducida en El Bosque (02).
// Fase 2: reemplazar por fetch PUT /api/estudiantes/:codigo con commit distribuido en ambos nodos.
function actualizarEstudiante(codigo, cambios) {
  const maestroEst = MOCK_DATA["01"].estudiantes.find((e) => e.codigo === codigo);
  if (maestroEst) Object.assign(maestroEst, cambios);

  const reducido = { codigo, nombre: cambios.nombre, apellido: cambios.apellido, correo: cambios.correo };
  const idxBosque = MOCK_DATA["02"].estudiantes.findIndex((e) => e.codigo === codigo);
  if (idxBosque === -1) {
    MOCK_DATA["02"].estudiantes.push(reducido);
  } else {
    Object.assign(MOCK_DATA["02"].estudiantes[idxBosque], reducido);
  }
}
