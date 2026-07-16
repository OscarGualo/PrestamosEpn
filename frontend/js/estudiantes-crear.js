document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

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

  // ----- Conexión real al backend (para el chequeo de código duplicado) -----
  try {
    data.estudiantes = await fetchEstudiantes(sede.id);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "estudiantes.html";
  });

  const form = document.getElementById("estudianteForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", async (e) => {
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

    if (data.estudiantes.some((est) => est.codigo === codigo)) {
      errorText.textContent = "Ya existe un estudiante registrado con ese código único.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    try {
      await createEstudiante({ codigo, cedula, nombre, apellido, correo, carrera }, sede.id);
      window.location.href = "estudiantes.html";
    } catch (error) {
      errorText.textContent = `No se pudo crear el estudiante: ${error.message}`;
      errorBox.classList.add("visible");
    }
  });
});
