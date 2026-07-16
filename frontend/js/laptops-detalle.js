document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("laptops", {
    title: "Detalle laptop",
    subtitle: `Consultar inventario — ${sede.nombreCorto}`,
  });

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarLaptopInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  let laptops = data.laptops;
  let prestamos = data.prestamos;

  if (sede.id === "01" || sede.id === "02") {
    try {
      // También se trae el historial de préstamos real: antes esta pantalla
      // mostraba una laptop real junto a un historial de préstamos mock.
      [laptops, prestamos] = await Promise.all([fetchLaptops(sede.id), fetchPrestamos(sede.id)]);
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
          <td><span class="badge ${estadoBadgeClass(l.estado)}">${l.estado}</span></td>
          <td><span class="badge ${disponibilidadBadgeClass(l.disponibilidad)}">${l.disponibilidad}</span></td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${l.id}">Ver detalle</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.id));
    });
  }

  function mostrarDetalle(id) {
    const laptop = laptops.find((l) => l.id === id);
    if (!laptop) return;

    document.getElementById("detalleTitulo").textContent = `${laptop.marca} ${laptop.modelo}`;
    document.getElementById("detalleDisponibilidadBadge").className = `badge ${disponibilidadBadgeClass(laptop.disponibilidad)}`;
    document.getElementById("detalleDisponibilidadBadge").textContent = laptop.disponibilidad;

    document.getElementById("detId").textContent = laptop.id;
    document.getElementById("detMarca").textContent = laptop.marca;
    document.getElementById("detModelo").textContent = laptop.modelo;
    document.getElementById("detProcesador").textContent = laptop.procesador;
    document.getElementById("detRam").textContent = laptop.ram;

    const detEstado = document.getElementById("detEstado");
    detEstado.textContent = laptop.estado;
    detEstado.className = `detail-value ${estadoTextClass(laptop.estado)}`;

    document.getElementById("detFragmento").textContent = sede.nombreCorto;

    const historial = prestamos.filter((p) => p.idLaptop === laptop.id);
    document.getElementById("detHistorialCount").textContent = historial.length;
    document.getElementById("historialCountBadge").textContent = historial.length;

    document.getElementById("editarLink").href = `laptops-editar.html?id=${laptop.id}`;
    document.getElementById("eliminarLink").href = `laptops-eliminar.html?id=${laptop.id}`;

    const historialBody = document.getElementById("historialTableBody");
    if (historial.length === 0) {
      historialBody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay historial de préstamos para esta laptop.</td></tr>`;
    } else {
      historialBody.innerHTML = historial
        .map(
          (p) => `
          <tr>
            <td>${p.id}</td>
            <td>${p.codigoEstudiante}</td>
            <td>${formatFecha(p.fechaPrestamo)}</td>
            <td><span class="badge ${p.estado === "Activo" ? "badge-success" : "badge-neutral"}">${p.estado}</span></td>
          </tr>`
        )
        .join("");
    }

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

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
    if (idParam) mostrarDetalle(idParam);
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

function estadoTextClass(estado) {
  if (estado === "Bueno") return "text-success";
  if (estado === "Regular") return "text-warning";
  return "text-danger";
}

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
