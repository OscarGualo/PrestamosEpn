document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Editar / Devolver préstamo",
    subtitle: `Actualizar préstamo — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (sede.id === "01") {
    try {
      [data.prestamos, data.laptops, data.encargados] = await Promise.all([
        fetchPrestamos(sede.id),
        fetchLaptops(sede.id),
        fetchEncargados(sede.id),
      ]);
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarPrestamoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelForm = document.getElementById("panelForm");
  const form = document.getElementById("editarForm");
  const errorBox = document.getElementById("formError");
  const errorText = document.getElementById("formErrorText");
  const fechaDevolucionInput = document.getElementById("fechaDevolucionInput");
  const estadoSelect = document.getElementById("estadoSelect");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron préstamos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>${p.idLaptop}</td>
          <td>${p.codigoEstudiante}</td>
          <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${p.id}">Seleccionar</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarPrestamo(btn.dataset.id));
    });
  }

  function seleccionarPrestamo(id) {
    const prestamo = data.prestamos.find((p) => p.id === id);
    if (!prestamo) return;

    const laptop = data.laptops.find((l) => l.id === prestamo.idLaptop);
    const encargado = data.encargados.find((e) => e.cedula === prestamo.cedulaEncargado);

    document.getElementById("panelTitulo").textContent = `Editar ${prestamo.id}`;
    document.getElementById("idBox").textContent = prestamo.id;
    document.getElementById("laptopBox").textContent = laptop ? `${laptop.id} — ${laptop.marca} ${laptop.modelo}` : prestamo.idLaptop;
    document.getElementById("encargadoBox").textContent = encargado ? `${encargado.cedula} - ${encargado.nombre} ${encargado.apellido}` : prestamo.cedulaEncargado;
    document.getElementById("fechaPrestamoBox").textContent = formatFecha(prestamo.fechaPrestamo);
    fechaDevolucionInput.value = prestamo.fechaDevolucion || "";
    estadoSelect.value = prestamo.estado;

    form.dataset.editingId = prestamo.id;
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

  document.getElementById("devolverBtn").addEventListener("click", () => {
    if (!form.dataset.editingId) return;
    fechaDevolucionInput.valueAsDate = new Date();
    estadoSelect.value = "Inactivo";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = form.dataset.editingId;
    const fechaDevolucion = fechaDevolucionInput.value || null;
    const estado = estadoSelect.value;

    if (estado === "Inactivo" && !fechaDevolucion) {
      errorText.textContent = "Indique la fecha de devolución para cerrar el préstamo.";
      errorBox.classList.add("visible");
      return;
    }

    errorBox.classList.remove("visible");

    if (sede.id === "01") {
      try {
        await updatePrestamo(id, { fechaDevolucion, estado }, sede.id);
        window.location.href = "prestamos.html";
      } catch (error) {
        errorText.textContent = `No se pudo guardar el cambio: ${error.message}`;
        errorBox.classList.add("visible");
      }
      return;
    }

    actualizarPrestamo(data, id, { fechaDevolucion, estado });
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
  if (idParam) seleccionarPrestamo(idParam);
});

// Fase 1: actualiza el préstamo del nodo y libera la laptop si ya no queda ningún préstamo Activo sobre ella.
// Fase 2: reemplazar por fetch PUT /api/prestamos/:id { fechaDevolucion, estado }
function actualizarPrestamo(data, id, cambios) {
  const prestamo = data.prestamos.find((p) => p.id === id);
  if (!prestamo) return;

  Object.assign(prestamo, cambios);

  const sigueOcupada = data.prestamos.some((p) => p.idLaptop === prestamo.idLaptop && p.estado === "Activo");
  const laptop = data.laptops.find((l) => l.id === prestamo.idLaptop);
  if (laptop) laptop.disponibilidad = sigueOcupada ? "Ocupada" : "Disponible";
}

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
