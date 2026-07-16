document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Nuevo encargado",
    subtitle: `Registrar encargado — ${sede.nombreCorto}`,
  });

  // El tab "Datos Administrativos" es exclusivo de Orellana.
  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  document.getElementById("sedeBox").textContent = `${sede.id} — ${sede.nombreCorto}`;

  // ----- Conexión real al backend (para el chequeo de cédula duplicada) -----
  try {
    data.encargados = await fetchEncargados(sede.id);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  // correo/nivel/salario se piden SIEMPRE (ambas sedes): sin importar dónde
  // trabaje el encargado, esos 3 datos siempre se guardan en
  // Encargado_Administrativo (base Orellana), así que el formulario de
  // creación los captura aunque la sede activa sea El Bosque.

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "encargados.html";
  });

  const form = document.getElementById("encargadoForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const cedula = document.getElementById("cedulaInput").value.trim();
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const telefono = document.getElementById("telefonoInput").value.trim();

    if (!cedula || !nombre || !apellido) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (!/^\d{10}$/.test(cedula)) {
      errorText.textContent = "La cédula debe tener exactamente 10 dígitos.";
      errorBox.classList.add("visible");
      return;
    }

    if (data.encargados.some((enc) => enc.cedula === cedula)) {
      errorText.textContent = "Ya existe un encargado registrado con esa cédula.";
      errorBox.classList.add("visible");
      return;
    }

    const correo = document.getElementById("correoInput").value.trim();
    const nivelTitulo = document.getElementById("nivelSelect").value;
    const salario = document.getElementById("salarioInput").value;

    if (!correo || !nivelTitulo || !salario) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    const nuevoEncargado = {
      cedula,
      nombre,
      apellido,
      telefono,
      correo,
      nivelTitulo,
      salario: Number(salario),
    };

    errorBox.classList.remove("visible");

    try {
      await createEncargado(nuevoEncargado, sede.id);
      window.location.href = "encargados.html";
    } catch (error) {
      errorText.textContent = `No se pudo crear el encargado: ${error.message}`;
      errorBox.classList.add("visible");
    }
  });
});
