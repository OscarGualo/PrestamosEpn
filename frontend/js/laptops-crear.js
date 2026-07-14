document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("laptops", {
    title: "Nueva laptop",
    subtitle: `Registrar laptop — ${sede.nombreCorto}`,
  });

  document.getElementById("sedeBox").textContent = `${sede.id} — ${sede.nombreCorto}`;

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "laptops.html";
  });

  const form = document.getElementById("laptopForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const marca = document.getElementById("marcaInput").value.trim();
    const modelo = document.getElementById("modeloInput").value.trim();
    const procesador = document.getElementById("procesadorInput").value.trim();
    const ram = document.getElementById("ramInput").value.trim();
    const estado = document.getElementById("estadoSelect").value;

    if (!marca || !modelo || !procesador || !ram || !estado) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    if (sede.id === "01" || sede.id === "02") {
      try {
        await createLaptop({ marca, modelo, procesador, ram, estado }, sede.id);
        window.location.href = "laptops.html";
      } catch (error) {
        errorText.textContent = `No se pudo crear la laptop: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    crearLaptop(data, sede.id, { marca, modelo, procesador, ram, estado });
    window.location.href = "laptops.html";
  });
});

// Fase 1: agrega la laptop al arreglo mock en memoria (se pierde al recargar).
// Fase 2: reemplazar por fetch POST /api/laptops { idSede, marca, modelo, procesador, ram, estado }
// y dejar que el id/disponibilidad los asigne el backend/BD.
function crearLaptop(data, idSede, { marca, modelo, procesador, ram, estado }) {
  const siguiente = data.laptops.length + 1;
  const id = `${idSede}${String(siguiente).padStart(3, "0")}`;

  data.laptops.push({
    id,
    marca,
    modelo,
    procesador,
    ram,
    disponibilidad: "Disponible",
    estado,
  });
}
