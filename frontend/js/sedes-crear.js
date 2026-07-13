document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("sedes", {
    title: "Nueva sede",
    subtitle: `Registrar nodo — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        Este módulo no está disponible para la Sede El Bosque.
      </div>`;
    return;
  }

  function renderEstadoActual() {
    const tbody = document.getElementById("estadoActualTableBody");
    tbody.innerHTML = SEDES_DATA.map(
      (s) => `
      <tr>
        <td>${s.id}</td>
        <td>${s.nombreSede}</td>
        <td>${s.ciudad}</td>
        <td>${s.direccion}</td>
      </tr>`
    ).join("");
  }

  document.getElementById("cancelarBtn").addEventListener("click", () => {
    window.location.href = "sedes.html";
  });

  const form = document.getElementById("sedeForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const id = document.getElementById("idInput").value.trim();
    const nombreSede = document.getElementById("nombreInput").value.trim();
    const ciudad = document.getElementById("ciudadInput").value.trim();
    const direccion = document.getElementById("direccionInput").value.trim();

    if (!id || !nombreSede || !ciudad || !direccion) {
      errorText.textContent = "Complete todos los campos requeridos antes de guardar.";
      errorBox.classList.add("visible");
      return;
    }

    if (SEDES_DATA.some((s) => s.id === id)) {
      errorText.textContent = "Ya existe una sede registrada con ese ID.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");
    SEDES_DATA.push({ id, nombreSede, ciudad, direccion });
    window.location.href = "sedes.html";
  });

  renderEstadoActual();
});
