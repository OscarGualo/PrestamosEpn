document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("dashboard", {
    title: "Dashboard",
    subtitle: `Resumen del nodo — ${sede.nombreCorto}`,
  });

  // ----- Conexión real al backend -----
  // Laptops y Préstamos tienen backend real en ambas sedes. Ayudantes es
  // exclusivo de Orellana (la tabla Ayudante no existe en El Bosque), así
  // que ese fetch se mantiene gateado a sede "01".
  try {
    const fetches = [fetchLaptops(sede.id), fetchPrestamos(sede.id)];
    if (sede.id === "01") {
      fetches.push(fetchAyudantes(sede.id));
    }

    const [laptops, prestamos, ayudantes] = await Promise.all(fetches);
    data.laptops = laptops;
    data.prestamos = prestamos;
    if (sede.id === "01") {
      data.ayudantes = ayudantes;
    }
    console.log(`✅ Dashboard cargado desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  // ----- Banner -----
  // El nombre/dirección de la sede se traen de la tabla real Sede en vez del
  // mock: si alguien edita la sede desde el módulo Sedes, el Dashboard debe
  // reflejar el cambio.
  document.getElementById("bannerSedeNombre").textContent = `Sistema de Gestión de Préstamos · EPN`;
  let infoSede = data.sedeInfo;
  try {
    const sedes = await fetchSedes(sede.id);
    const sedeReal = sedes.find((s) => s.id === sede.id);
    if (sedeReal) {
      infoSede = { nombre: sedeReal.nombreSede, direccion: sedeReal.direccion };
    }
  } catch (error) {
    console.error("❌ No se pudo conectar al backend para el banner de sede, usando datos simulados:", error.message);
  }
  document.getElementById("bannerNodo").textContent = infoSede.nombre;
  document.getElementById("bannerDireccion").textContent = infoSede.direccion;

  // ----- Stats -----
  const disponibles = data.laptops.filter((l) => l.disponibilidad === "Disponible").length;
  const prestamosActivos = data.prestamos.filter((p) => p.estado === "Activo").length;

  document.getElementById("statLaptops").textContent = data.laptops.length;
  document.getElementById("statDisponibles").textContent = disponibles;
  document.getElementById("statPrestamos").textContent = prestamosActivos;

  const ayudantesStatCard = document.getElementById("ayudantesStatCard");
  if (sede.id === "01") {
    document.getElementById("statAyudantes").textContent = data.ayudantes.length;
  } else {
    ayudantesStatCard.style.display = "none";
  }

  // ----- Tabla Laptops del nodo -----
  const laptopsBody = document.getElementById("laptopsTableBody");
  if (data.laptops.length === 0) {
    laptopsBody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay laptops registradas en este nodo.</td></tr>`;
  } else {
    laptopsBody.innerHTML = data.laptops
      .map(
        (l) => `
        <tr>
          <td>${l.id}</td>
          <td>${l.marca} ${l.modelo}</td>
          <td><span class="badge ${l.disponibilidad === "Disponible" ? "badge-success" : "badge-danger"}">${l.disponibilidad}</span></td>
          <td><span class="badge ${badgeEstadoClass(l.estado)}">${l.estado}</span></td>
        </tr>`
      )
      .join("");
  }

  // ----- Tabla Préstamos activos -----
  const prestamosBody = document.getElementById("prestamosTableBody");
  const activos = data.prestamos.filter((p) => p.estado === "Activo");
  if (activos.length === 0) {
    prestamosBody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay préstamos activos en este nodo.</td></tr>`;
  } else {
    prestamosBody.innerHTML = activos
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>${p.idLaptop}</td>
          <td>${p.codigoEstudiante}</td>
          <td>${formatFecha(p.fechaPrestamo)}</td>
        </tr>`
      )
      .join("");
  }

  // ----- Accesos rápidos -----
  const quickAyudantes = document.getElementById("quickAyudantes");
  if (sede.id !== "01" && quickAyudantes) {
    quickAyudantes.style.display = "none";
  }
});

function badgeEstadoClass(estado) {
  if (estado === "Bueno") return "badge-success";
  if (estado === "Regular") return "badge-warning";
  return "badge-danger";
}

function formatFecha(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
