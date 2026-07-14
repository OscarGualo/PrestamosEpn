document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Nuevo encargado",
    subtitle: `Registrar encargado — ${sede.nombreCorto}`,
  });

  document.getElementById("sedeBox").textContent = `${sede.id} — ${sede.nombreCorto}`;

  const camposAdmin = document.getElementById("camposAdminOrellana");
  if (!esOrellana) {
    camposAdmin.style.display = "none";
  }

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

    const nuevoEncargado = { cedula, nombre, apellido, telefono };

    if (esOrellana) {
      const correo = document.getElementById("correoInput").value.trim();
      const nivelTitulo = document.getElementById("nivelSelect").value;
      const salario = document.getElementById("salarioInput").value;

      if (!correo || !nivelTitulo || !salario) {
        errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
        errorBox.classList.add("visible");
        return;
      }

      nuevoEncargado.correo = correo;
      nuevoEncargado.nivelTitulo = nivelTitulo;
      nuevoEncargado.salario = Number(salario);
    }

    errorBox.classList.remove("visible");

    if (esOrellana) {
      try {
        await createEncargado(nuevoEncargado, sede.id);
        window.location.href = "encargados.html";
      } catch (error) {
        errorText.textContent = `No se pudo crear el encargado: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    crearEncargado(data, nuevoEncargado);
    window.location.href = "encargados.html";
  });
});

// Fase 1: agrega el encargado al arreglo mock en memoria (se pierde al recargar).
// Fase 2: reemplazar por fetch POST /api/encargados { idSede, cedula, nombre, apellido, telefono, correo, nivelTitulo, salario }
function crearEncargado(data, encargado) {
  data.encargados.push(encargado);
}
