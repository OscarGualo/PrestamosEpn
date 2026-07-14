document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Eliminar préstamo",
    subtitle: `Eliminar registro cerrado — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (sede.id === "01") {
    try {
      data.prestamos = await fetchPrestamos(sede.id);
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarPrestamoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelConfirmar = document.getElementById("panelConfirmar");
  const confirmarBtn = document.getElementById("confirmarBtn");
  const deleteError = document.getElementById("deleteError");
  const deleteErrorText = document.getElementById("deleteErrorText");

  let idSeleccionado = null;

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No se encontraron préstamos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((p) => {
        const puedeEliminar = p.estado !== "Activo";
        const accion = puedeEliminar
          ? `<button type="button" class="btn btn-danger btn-sm" data-id="${p.id}">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                 <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
               </svg>
               Eliminar
             </button>`
          : `<span class="no-disponible-text">No Disponible</span>`;

        return `
        <tr>
          <td>${p.id}</td>
          <td>${p.idLaptop}</td>
          <td>${p.codigoEstudiante}</td>
          <td>${formatFecha(p.fechaPrestamo)}</td>
          <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          <td><div class="table-actions">${accion}</div></td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarParaEliminar(btn.dataset.id));
    });
  }

  function seleccionarParaEliminar(id) {
    const prestamo = data.prestamos.find((p) => p.id === id);
    if (!prestamo || prestamo.estado === "Activo") return;

    idSeleccionado = id;
    document.getElementById("confirmTitulo").textContent = `Préstamo ${prestamo.id}`;
    document.getElementById("confirmDetalle").textContent = `${prestamo.idLaptop} → ${prestamo.codigoEstudiante} · ${formatFecha(prestamo.fechaPrestamo)} · ${prestamo.estado}`;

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

    if (sede.id === "01") {
      try {
        await deletePrestamo(idSeleccionado, sede.id);
        window.location.href = "prestamos.html";
      } catch (error) {
        deleteErrorText.textContent = `No se pudo eliminar el préstamo: ${error.message}`;
        deleteError.classList.add("visible");
      }
      return;
    }

    eliminarPrestamo(data, idSeleccionado);
    window.location.href = "prestamos.html";
  });

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.prestamos.filter(
      (p) => !texto || `${p.id} ${p.idLaptop} ${p.codigoEstudiante}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.prestamos);

  const idParam = new URLSearchParams(window.location.search).get("id");
  if (idParam) seleccionarParaEliminar(idParam);
});

// Fase 1: elimina el préstamo cerrado del arreglo mock del nodo (se pierde al recargar).
// Fase 2: reemplazar por fetch DELETE /api/prestamos/:id
function eliminarPrestamo(data, id) {
  const index = data.prestamos.findIndex((p) => p.id === id);
  if (index !== -1) data.prestamos.splice(index, 1);
}

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
