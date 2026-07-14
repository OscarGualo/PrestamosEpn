document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("prestamos", {
    title: "Detalle préstamo",
    subtitle: `Consultar préstamo — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend (solo Orellana tiene endpoint listo por ahora) -----
  if (sede.id === "01") {
    try {
      [data.prestamos, data.laptops, data.estudiantes, data.encargados] = await Promise.all([
        fetchPrestamos(sede.id),
        fetchLaptops(sede.id),
        fetchEstudiantes(sede.id),
        fetchEncargados(sede.id),
      ]);
    } catch (error) {
      console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
    }
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarPrestamoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No se encontraron préstamos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>${p.idLaptop}</td>
          <td>${p.codigoEstudiante}</td>
          <td>${formatFecha(p.fechaPrestamo)}</td>
          <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${p.id}">Ver detalle</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.id));
    });
  }

  function mostrarDetalle(id) {
    const prestamo = data.prestamos.find((p) => p.id === id);
    if (!prestamo) return;

    const laptop = data.laptops.find((l) => l.id === prestamo.idLaptop);
    const estudiante = data.estudiantes.find((e) => e.codigo === prestamo.codigoEstudiante);
    const encargado = data.encargados.find((e) => e.cedula === prestamo.cedulaEncargado);

    document.getElementById("detTitulo").textContent = `Préstamo ${prestamo.id}`;
    document.getElementById("detEstadoBadge").className = `badge ${prestamo.estado === "Activo" ? "badge-success" : "badge-neutral"}`;
    document.getElementById("detEstadoBadge").textContent = prestamo.estado;
    document.getElementById("detNumero").textContent = prestamo.id;
    document.getElementById("detLaptop").textContent = prestamo.idLaptop;
    document.getElementById("detEstudiante").textContent = prestamo.codigoEstudiante;
    document.getElementById("detFechaPrestamo").textContent = formatFecha(prestamo.fechaPrestamo);
    document.getElementById("detFechaDevolucion").textContent = prestamo.fechaDevolucion ? formatFecha(prestamo.fechaDevolucion) : "—";
    document.getElementById("detSede").textContent = sede.nombreCorto;
    document.getElementById("editarLink").href = `prestamos-editar.html?id=${prestamo.id}`;

    document.getElementById("partLaptopNombre").textContent = laptop ? `${laptop.marca} ${laptop.modelo}` : prestamo.idLaptop;
    document.getElementById("partLaptopSub").textContent = prestamo.idLaptop;
    document.querySelector("#participanteLaptop .participante-avatar").textContent = laptop ? laptop.marca.charAt(0) : "L";
    const laptopBadge = document.getElementById("partLaptopBadge");
    if (laptop) {
      laptopBadge.textContent = laptop.disponibilidad;
      laptopBadge.className = `badge ${laptop.disponibilidad === "Disponible" ? "badge-success" : "badge-danger"}`;
    } else {
      laptopBadge.textContent = "—";
      laptopBadge.className = "badge badge-neutral";
    }

    document.getElementById("partEstNombre").textContent = estudiante ? `${estudiante.nombre} ${estudiante.apellido}` : prestamo.codigoEstudiante;
    document.getElementById("partEstSub").textContent = prestamo.codigoEstudiante;
    document.querySelector("#participanteEstudiante .participante-avatar").textContent = estudiante ? estudiante.nombre.charAt(0) : "E";

    document.getElementById("partEncNombre").textContent = encargado ? `${encargado.nombre} ${encargado.apellido}` : prestamo.cedulaEncargado;
    document.getElementById("partEncSub").textContent = prestamo.cedulaEncargado;
    document.querySelector("#participanteEncargado .participante-avatar").textContent = encargado ? encargado.nombre.charAt(0) : "R";

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.prestamos.filter(
      (p) => !texto || `${p.id} ${p.idLaptop} ${p.codigoEstudiante}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.prestamos);

  const idParam = new URLSearchParams(window.location.search).get("id");
  if (idParam) mostrarDetalle(idParam);
});

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
