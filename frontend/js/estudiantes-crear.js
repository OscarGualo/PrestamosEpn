document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("estudiantes", {
    title: "Nuevo estudiante",
    subtitle: `Registrar estudiante — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        Este módulo no está disponible para la Sede El Bosque.
      </div>`;
    return;
  }

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "estudiantes.html";
  });

  const form = document.getElementById("estudianteForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const codigo = document.getElementById("codigoInput").value.trim();
    const cedula = document.getElementById("cedulaInput").value.trim();
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const correo = document.getElementById("correoInput").value.trim();
    const carrera = document.getElementById("carreraSelect").value;

    if (!codigo || !cedula || !nombre || !apellido || !correo || !carrera) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (!/^\d{10}$/.test(cedula)) {
      errorText.textContent = "La cédula debe tener exactamente 10 dígitos.";
      errorBox.classList.add("visible");
      return;
    }

    const yaExiste =
      MOCK_DATA["01"].estudiantes.some((est) => est.codigo === codigo) ||
      MOCK_DATA["02"].estudiantes.some((est) => est.codigo === codigo);

    if (yaExiste) {
      errorText.textContent = "Ya existe un estudiante registrado con ese código único.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");
    crearEstudiante({ codigo, cedula, nombre, apellido, correo, carrera });
    window.location.href = "estudiantes.html";
  });
});

// Fase 1: replica el registro en ambos nodos mock (commit simulado en ambas sedes).
// Fase 2: reemplazar por fetch POST /api/estudiantes con commit distribuido real (2PC) en ambos nodos.
function crearEstudiante({ codigo, cedula, nombre, apellido, correo, carrera }) {
  MOCK_DATA["01"].estudiantes.push({ codigo, cedula, nombre, apellido, correo, carrera });
  MOCK_DATA["02"].estudiantes.push({ codigo, nombre, apellido, correo });
}
