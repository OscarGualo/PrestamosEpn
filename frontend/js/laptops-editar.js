document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("laptops", {
    title: "Editar laptop",
    subtitle: `Actualizar inventario — ${sede.nombreCorto}`,
  });

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarLaptopInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");

  let laptops = data.laptops;

  if (sede.id === "01" || sede.id === "02") {
    try {
      laptops = await fetchLaptops(sede.id);
    } catch (error) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se pudo conectar al backend: ${error.message}</td></tr>`;
      laptops = null;
    }
  }

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron laptops con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (l) => `
        <tr>
          <td>${l.id}</td>
          <td>${l.marca} ${l.modelo}</td>
          <td><span class="badge ${disponibilidadBadgeClass(l.disponibilidad)}">${l.disponibilidad}</span></td>
          <td><span class="badge ${estadoBadgeClass(l.estado)}">${l.estado}</span></td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${l.id}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarLaptop(btn.dataset.id));
    });
  }

  function seleccionarLaptop(id) {
    const laptop = laptops.find((l) => l.id === id);
    if (!laptop) return;

    document.getElementById("panelTitulo").textContent = `Editar — ${laptop.id} ${laptop.marca}`;
    document.getElementById("panelSubtitulo").textContent = `id_sede=${sede.id} (no editable)`;
    document.getElementById("idBox").textContent = laptop.id;
    document.getElementById("sedeBox").textContent = `${sede.id} — ${sede.nombreCorto}`;
    document.getElementById("marcaInput").value = laptop.marca;
    document.getElementById("modeloInput").value = laptop.modelo;
    document.getElementById("procesadorInput").value = laptop.procesador;
    document.getElementById("ramInput").value = laptop.ram;
    document.getElementById("estadoSelect").value = laptop.estado;

    const dispBox = document.getElementById("disponibilidadBox");
    dispBox.textContent = laptop.disponibilidad;
    dispBox.className = `readonly-box ${laptop.disponibilidad === "Disponible" ? "success" : "danger"}`;

    form.dataset.editingId = laptop.id;
    errorBox.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelForm.style.display = "flex";
  }

  function limpiarSeleccion() {
    delete form.dataset.editingId;
    panelForm.style.display = "none";
    panelEmpty.style.display = "block";
    errorBox.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = form.dataset.editingId;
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
        await updateLaptop(id, { marca, modelo, procesador, ram, estado }, sede.id);
        window.location.href = "laptops.html";
      } catch (error) {
        errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    actualizarLaptop(data, id, { marca, modelo, procesador, ram, estado });
    window.location.href = "laptops.html";
  });

  if (laptops) {
    searchInput.addEventListener("input", () => {
      const texto = searchInput.value.trim().toLowerCase();
      const filtradas = laptops.filter(
        (l) => !texto || `${l.id} ${l.marca} ${l.modelo}`.toLowerCase().includes(texto)
      );
      renderTabla(filtradas);
    });

    renderTabla(laptops);

    const idParam = new URLSearchParams(window.location.search).get("id");
    if (idParam) seleccionarLaptop(idParam);
  }
});

function disponibilidadBadgeClass(disponibilidad) {
  return disponibilidad === "Disponible" ? "badge-success" : "badge-danger";
}

function estadoBadgeClass(estado) {
  if (estado === "Bueno") return "badge-success";
  if (estado === "Regular") return "badge-warning";
  return "badge-danger";
}

// Fase 1: muta el arreglo mock en memoria (se pierde al recargar).
function actualizarLaptop(data, id, cambios) {
  const laptop = data.laptops.find((l) => l.id === id);
  if (!laptop) return;
  Object.assign(laptop, cambios);
}
