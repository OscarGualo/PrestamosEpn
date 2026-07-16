document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Nuevo préstamo",
    subtitle: `Registrar préstamo — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (ambas sedes) -----
  try {
    [data.laptops, data.encargados, data.estudiantes] = await Promise.all([
      fetchLaptops(sede.id),
      fetchEncargados(sede.id),
      fetchEstudiantes(sede.id),
    ]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  const laptopSelect = document.getElementById("laptopSelect");
  data.laptops
    .filter((l) => l.disponibilidad === "Disponible")
    .forEach((l) => {
      const option = document.createElement("option");
      option.value = l.id;
      option.textContent = `${l.id} — ${l.marca} ${l.modelo}`;
      laptopSelect.appendChild(option);
    });

  const encargadoSelect = document.getElementById("encargadoSelect");
  data.encargados.forEach((enc) => {
    const option = document.createElement("option");
    option.value = enc.cedula;
    option.textContent = `${enc.cedula} - ${enc.nombre} ${enc.apellido}`;
    encargadoSelect.appendChild(option);
  });

  const fechaInput = document.getElementById("fechaInput");
  fechaInput.valueAsDate = new Date();

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "prestamos.html";
  });

  const form = document.getElementById("prestamoForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const idLaptop = laptopSelect.value;
    const codigoEstudiante = document.getElementById("estudianteInput").value.trim();
    const cedulaEncargado = encargadoSelect.value;
    const fechaPrestamo = fechaInput.value;
    const fechaDevolucion = document.getElementById("fechaDevolucionInput").value;

    if (!idLaptop || !codigoEstudiante || !cedulaEncargado || !fechaPrestamo || !fechaDevolucion) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (fechaDevolucion < fechaPrestamo) {
      errorText.textContent = "La fecha de devolución no puede ser anterior a la fecha de préstamo.";
      errorBox.classList.add("visible");
      return;
    }

    if (!data.estudiantes.some((e) => e.codigo === codigoEstudiante)) {
      errorText.textContent = "No existe un estudiante registrado con ese código único.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    try {
      await createPrestamo({ idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo, fechaDevolucion }, sede.id);
      window.location.href = "prestamos.html";
    } catch (error) {
      errorText.textContent = `No se pudo crear el préstamo: ${error.message}`;
      errorBox.classList.add("visible");
    }
  });
});
