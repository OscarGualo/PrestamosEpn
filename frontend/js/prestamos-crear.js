document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Nuevo préstamo",
    subtitle: `Registrar préstamo — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (sede.id === "01") {
    try {
      [data.laptops, data.encargados, data.estudiantes] = await Promise.all([
        fetchLaptops(sede.id),
        fetchEncargados(sede.id),
        fetchEstudiantes(sede.id),
      ]);
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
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

    if (!idLaptop || !codigoEstudiante || !cedulaEncargado || !fechaPrestamo) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (!data.estudiantes.some((e) => e.codigo === codigoEstudiante)) {
      errorText.textContent = "No existe un estudiante registrado con ese código único.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    if (sede.id === "01") {
      try {
        await createPrestamo({ idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo }, sede.id);
        window.location.href = "prestamos.html";
      } catch (error) {
        errorText.textContent = `No se pudo crear el préstamo: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    crearPrestamo(data, { idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo });
    window.location.href = "prestamos.html";
  });
});

// Fase 1: agrega el préstamo al arreglo mock del nodo y marca la laptop como Ocupada.
function crearPrestamo(data, { idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo }) {
  const secuencia = data.prestamos.filter((p) => p.idLaptop === idLaptop).length + 1;
  const id = `${idLaptop}-${String(secuencia).padStart(3, "0")}`;

  data.prestamos.push({
    id,
    idLaptop,
    codigoEstudiante,
    cedulaEncargado,
    fechaPrestamo,
    fechaDevolucion: null,
    estado: "Activo",
  });

  const laptop = data.laptops.find((l) => l.id === idLaptop);
  if (laptop) laptop.disponibilidad = "Ocupada";
}
