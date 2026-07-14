document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("ayudantes", {
    title: "Ayudantes",
    subtitle: `Gestión de ayudantes — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    mostrarSoloOrellana();
    return;
  }

  // ----- Conexión real al backend (Ayudantes solo existe en Orellana) -----
  try {
    [data.ayudantes, data.encargados] = await Promise.all([fetchAyudantes(sede.id), fetchEncargados(sede.id)]);
    console.log("✅ Ayudantes cargados desde la base de datos real de Orellana.");
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("statTotal").textContent = data.ayudantes.length;

  const tbody = document.getElementById("ayudantesTableBody");
  const searchInput = document.getElementById("buscarAyudanteInput");

  function nombreEncargado(cedulaEncargado) {
    const enc = data.encargados.find((e) => e.cedula === cedulaEncargado);
    return enc ? `${enc.nombre} ${enc.apellido}` : "-";
  }

  function render(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No se encontraron ayudantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (a) => `
        <tr>
          <td>${a.cedula}</td>
          <td>
            <div class="ayudante-cell">
              <span class="ayudante-avatar">${a.nombre.charAt(0)}</span>
              <div class="ayudante-cell-text">
                <div class="nombre">${a.nombre} ${a.apellido}</div>
                <div class="cedula">${a.cedula}</div>
              </div>
            </div>
          </td>
          <td>${a.correo}</td>
          <td><span class="badge badge-neutral">${a.nivelTitulo}</span></td>
          <td>$${a.costoHora.toFixed(2)}/h</td>
          <td>${nombreEncargado(a.cedulaEncargado)}</td>
          <td>
            <div class="table-actions">
              <a href="ayudantes-detalle.html?cedula=${a.cedula}" class="table-action-btn" title="Ver detalle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              </a>
              <a href="ayudantes-editar.html?cedula=${a.cedula}" class="table-action-btn" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
              </a>
              <a href="ayudantes-eliminar.html?cedula=${a.cedula}" class="table-action-btn danger" title="Eliminar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </a>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.ayudantes.filter(
      (a) => !texto || `${a.cedula} ${a.nombre} ${a.apellido}`.toLowerCase().includes(texto)
    );
    render(filtrados);
  });

  render(data.ayudantes);
});

function mostrarSoloOrellana() {
  document.getElementById("appContent").innerHTML = `
    <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
      El módulo de Ayudantes es exclusivo de la Sede Rubén Orellana.
    </div>`;
}
