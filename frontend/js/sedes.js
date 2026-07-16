document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const esOrellana = sede.id === "01";

  renderAppLayout("sedes", {
    title: "Sedes",
    subtitle: `Registro de nodos del sistema — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend (ambas sedes leen su propia réplica) -----
  let sedes = SEDES_DATA;
  try {
    sedes = await fetchSedes(sede.id);
    console.log(`✅ Sedes cargadas desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("statTotalSedes").textContent = sedes.length;
  document.getElementById("sedeActivaNombre").textContent = sede.nombreCorto;
  document.getElementById("sedeActivaTag").textContent = `SEDE ${sede.id}`;
  document.getElementById("tituloTabla").textContent = `Sede ${sede.nombreCorto}`;

  const tbody = document.getElementById("sedesTableBody");
  if (sedes.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay sedes registradas.</td></tr>`;
  } else {
    tbody.innerHTML = sedes.map(
      (s) => `
      <tr>
        <td>${s.id}</td>
        <td>${s.nombreSede}</td>
        <td>${s.ciudad}</td>
        <td>${s.direccion}</td>
      </tr>`
    ).join("");
  }
});
