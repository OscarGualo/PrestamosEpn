document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();
  const esOrellana = sede.id === "01";

  renderAppLayout("sedes", {
    title: "Detalle sede",
    subtitle: `Consultar réplica en ambos nodos — ${sede.nombreCorto}`,
  });

  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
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
    const s = SEDES_DATA.find((row) => row.id === id);
    if (!s) return;

    document.getElementById("nodo01Id").textContent = s.id;
    document.getElementById("nodo01Nombre").textContent = s.nombreSede;
    document.getElementById("nodo01Ciudad").textContent = s.ciudad;
    document.getElementById("nodo01Direccion").textContent = s.direccion;

    document.getElementById("nodo02Id").textContent = s.id;
    document.getElementById("nodo02Nombre").textContent = s.nombreSede;
    document.getElementById("nodo02Ciudad").textContent = s.ciudad;
    document.getElementById("nodo02Direccion").textContent = s.direccion;
    document.getElementById("nodo02Estado").textContent = "Sincronizada";

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = SEDES_DATA.filter(
      (s) => !texto || `${s.id} ${s.nombreSede} ${s.ciudad}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(SEDES_DATA);

  const idParam = new URLSearchParams(window.location.search).get("id");
  if (idParam) mostrarDetalle(idParam);
});
