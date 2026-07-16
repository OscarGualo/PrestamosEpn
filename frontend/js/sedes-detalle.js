document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const esOrellana = sede.id === "01";

  renderAppLayout("sedes", {
    title: "Detalle sede",
    subtitle: `Consultar réplica en ambos nodos — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend: se leen las DOS réplicas para comparar -----
  let sedesOrellana = SEDES_DATA;
  let sedesElBosque = SEDES_DATA;
  try {
    [sedesOrellana, sedesElBosque] = await Promise.all([fetchSedes("01"), fetchSedes("02")]);
    console.log("✅ Sedes cargadas desde ambos nodos reales.");
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarSedeInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No se encontraron sedes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (s) => `
        <tr>
          <td>${s.id}</td>
          <td>${s.nombreSede}</td>
          <td>${s.ciudad}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-id="${s.id}">Ver detalle</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.id));
    });
  }

  function mostrarDetalle(id) {
    const nodo01 = sedesOrellana.find((row) => row.id === id);
    const nodo02 = sedesElBosque.find((row) => row.id === id);

    document.getElementById("nodo01Id").textContent = nodo01 ? nodo01.id : "—";
    document.getElementById("nodo01Nombre").textContent = nodo01 ? nodo01.nombreSede : "—";
    document.getElementById("nodo01Ciudad").textContent = nodo01 ? nodo01.ciudad : "—";
    document.getElementById("nodo01Direccion").textContent = nodo01 ? nodo01.direccion : "—";

    document.getElementById("nodo02Id").textContent = nodo02 ? nodo02.id : "—";
    document.getElementById("nodo02Nombre").textContent = nodo02 ? nodo02.nombreSede : "—";
    document.getElementById("nodo02Ciudad").textContent = nodo02 ? nodo02.ciudad : "—";
    document.getElementById("nodo02Direccion").textContent = nodo02 ? nodo02.direccion : "—";

    // Compara ambas réplicas: al no haber replicación automática real entre
    // las dos bases, esto refleja si de verdad coinciden o si una quedó
    // desactualizada tras un UPDATE que solo tocó la copia de Orellana.
    const sincronizada =
      !!nodo01 &&
      !!nodo02 &&
      nodo01.nombreSede === nodo02.nombreSede &&
      nodo01.ciudad === nodo02.ciudad &&
      nodo01.direccion === nodo02.direccion;

    const estadoTexto = sincronizada ? "Sincronizada" : "Desincronizada";
    const estadoClase = sincronizada ? "badge-success" : "badge-danger";

    document.getElementById("nodo01Badge").textContent = estadoTexto;
    document.getElementById("nodo01Badge").className = `badge ${estadoClase}`;
    document.getElementById("nodo02Badge").textContent = estadoTexto;
    document.getElementById("nodo02Badge").className = `badge ${estadoClase}`;
    document.getElementById("nodo02Estado").textContent = estadoTexto;

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = sedesOrellana.filter(
      (s) => !texto || `${s.id} ${s.nombreSede} ${s.ciudad}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(sedesOrellana);

  const idParam = new URLSearchParams(window.location.search).get("id");
  if (idParam) mostrarDetalle(idParam);
});
