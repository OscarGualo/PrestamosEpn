document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();
  const esOrellana = sede.id === "01";

  renderAppLayout("sedes", {
    title: "Sedes",
    subtitle: `Registro de nodos del sistema — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  document.getElementById("statTotalSedes").textContent = SEDES_DATA.length;
  document.getElementById("sedeActivaNombre").textContent = sede.nombreCorto;
  document.getElementById("sedeActivaTag").textContent = `SEDE ${sede.id}`;
  document.getElementById("tituloTabla").textContent = `Sede ${sede.nombreCorto}`;

  const tbody = document.getElementById("sedesTableBody");
  if (SEDES_DATA.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No hay sedes registradas.</td></tr>`;
  } else {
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
});
