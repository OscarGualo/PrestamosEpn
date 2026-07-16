document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("ayudantes", {
    title: "Nuevo ayudante",
    subtitle: `Registrar ayudante — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        El módulo de Ayudantes es exclusivo de la Sede Rubén Orellana.
      </div>`;
    return;
  }

  // ----- Conexión real al backend (Ayudantes solo existe en Orellana) -----
  // También se trae la lista de ayudantes real, para el chequeo de cédula
  // duplicada antes de crear.
  try {
    [data.encargados, data.ayudantes] = await Promise.all([fetchEncargados(sede.id), fetchAyudantes(sede.id)]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  const encargadoSelect = document.getElementById("encargadoSelect");
  data.encargados.forEach((enc) => {
    const option = document.createElement("option");
    option.value = enc.cedula;
    option.textContent = `${enc.nombre} ${enc.apellido}`;
    encargadoSelect.appendChild(option);
  });

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "ayudantes.html";
  });

  const form = document.getElementById("ayudanteForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const cedula = document.getElementById("cedulaInput").value.trim();
    const nombre = document.getElementById("nombreInput").value.trim();
    const apellido = document.getElementById("apellidoInput").value.trim();
    const correo = document.getElementById("correoInput").value.trim();
    const telefono = document.getElementById("telefonoInput").value.trim();
    const costoHora = document.getElementById("costoInput").value;
    const nivelTitulo = document.getElementById("nivelSelect").value;
    const cedulaEncargado = encargadoSelect.value;

    if (!cedula || !nombre || !apellido || !correo || !costoHora || !nivelTitulo || !cedulaEncargado) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (!/^\d{10}$/.test(cedula)) {
      errorText.textContent = "La cédula debe tener exactamente 10 dígitos.";
      errorBox.classList.add("visible");
      return;
    }

    if (data.ayudantes.some((a) => a.cedula === cedula)) {
      errorText.textContent = "Ya existe un ayudante registrado con esa cédula.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    const nuevoAyudante = {
      cedula,
      cedulaEncargado,
      nombre,
      apellido,
      telefono,
      correo,
      costoHora: Number(costoHora),
      nivelTitulo,
    };

    try {
      await createAyudante(nuevoAyudante, sede.id);
      window.location.href = "ayudantes.html";
    } catch (error) {
      errorText.textContent = `No se pudo crear el ayudante: ${error.message}`;
      errorBox.classList.add("visible");
    }
  });
});
