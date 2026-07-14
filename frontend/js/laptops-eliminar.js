document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("laptops", {
    title: "Eliminar laptop",
    subtitle: `Actualizar inventario — ${sede.nombreCorto}`,
  });

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarLaptopInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");
  const deleteError = document.getElementById("deleteError");
  const deleteErrorText = document.getElementById("deleteErrorText");

  let laptops = data.laptops;

  if (sede.id === "01" || sede.id === "02") {
    try {
      laptops = await fetchLaptops(sede.id);
    } catch (error) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se pudo conectar al backend: ${error.message}</td></tr>`;
      laptops = null;
    }
  }

  let idSeleccionado = null;

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron laptops con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((l) => {
        const puedeEliminar = l.disponibilidad === "Disponible";
        const accion = puedeEliminar
          ? `<button type="button" class="btn btn-danger btn-sm" data-id="${l.id}">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                 <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
               </svg>
               Eliminar
             </button>`
          : `<span class="no-disponible-text">No disponible</span>`;

        return `
        <tr>
          <td>${l.id}</td>
          <td>${l.marca} ${l.modelo}</td>
          <td><span class="badge ${disponibilidadBadgeClass(l.disponibilidad)}">${l.disponibilidad}</span></td>
          <td><span class="badge ${estadoBadgeClass(l.estado)}">${l.estado}</span></td>
          <td><div class="table-actions">${accion}</div></td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.id));
    });
  }

  function seleccionarParaEliminar(id) {
    const laptop = laptops.find((l) => l.id === id);
    if (!laptop || laptop.disponibilidad !== "Disponible") return;

    idSeleccionado = id;
    document.getElementById("confirmNombre").textContent = `${laptop.marca} ${laptop.modelo}`;
    document.getElementById("confirmDetalle").textContent = `${laptop.id} · ${laptop.procesador} · ${laptop.ram} · ${laptop.estado}`;

    deleteError.classList.remove("visible");
    panelEmpty.style.display = "none";
    panelConfirmar.style.display = "block";
  }

  function limpiarSeleccion() {
    idSeleccionado = null;
    panelConfirmar.style.display = "none";
    panelEmpty.style.display = "block";
    deleteError.classList.remove("visible");
  }

  document.getElementById("cancelarBtn").addEventListener("click", limpiarSeleccion);

  confirmarBtn.addEventListener("click", async () => {
    if (!idSeleccionado) return;

    if (sede.id === "01" || sede.id === "02") {
      try {
        await deleteLaptop(idSeleccionado, sede.id);
        window.location.href = "laptops.html";
      } catch (error) {
        deleteErrorText.textContent = `No se pudo eliminar la laptop: ${error.message}`;
        deleteError.classList.add("visible");
      }
      return;
    }

    eliminarLaptop(data, idSeleccionado);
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
    if (idParam) seleccionarParaEliminar(idParam);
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

// Fase 1: elimina del arreglo mock en memoria (se pierde al recargar).
function eliminarLaptop(data, id) {
  const index = data.laptops.findIndex((l) => l.id === id);
  if (index === -1) return;
  data.laptops.splice(index, 1);
}
