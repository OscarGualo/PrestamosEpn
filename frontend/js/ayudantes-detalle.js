document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);

  renderAppLayout("ayudantes", {
    title: "Detalle ayudante",
    subtitle: `Consultar registro — ${sede.nombreCorto}`,
  });

  if (sede.id !== "01") {
    document.getElementById("appContent").innerHTML = `
      <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
        El módulo de Ayudantes es exclusivo de la Sede Rubén Orellana.
      </div>`;
    return;
  }

  // ----- Conexión real al backend (Ayudantes solo existe en Orellana) -----
  try {
    [data.ayudantes, data.encargados] = await Promise.all([fetchAyudantes(sede.id), fetchEncargados(sede.id)]);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  function nombreEncargado(cedulaEncargado) {
    const enc = data.encargados.find((e) => e.cedula === cedulaEncargado);
    return enc ? `${enc.nombre} ${enc.apellido}` : "-";
  }

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarAyudanteInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron ayudantes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (a) => `
        <tr>
          <td>${a.cedula}</td>
          <td>${a.nombre} ${a.apellido}</td>
          <td>$${a.costoHora.toFixed(2)}/h</td>
          <td>${nombreEncargado(a.cedulaEncargado)}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-cedula="${a.cedula}">Ver detalle</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.cedula));
    });
  }

  function mostrarDetalle(cedula) {
    const a = data.ayudantes.find((x) => x.cedula === cedula);
    if (!a) return;

    document.getElementById("detCedula").textContent = a.cedula;
    document.getElementById("detNombre").textContent = `${a.nombre} ${a.apellido}`;
    document.getElementById("detCorreo").textContent = a.correo;
    document.getElementById("detTelefono").textContent = a.telefono || "-";
    document.getElementById("detNivel").textContent = a.nivelTitulo;
    document.getElementById("detCosto").textContent = `$${a.costoHora.toFixed(2)}`;

    const enc = data.encargados.find((e) => e.cedula === a.cedulaEncargado);
    if (enc) {
      document.getElementById("encAvatar").textContent = `${enc.nombre.charAt(0)}${enc.apellido.charAt(0)}`;
      document.getElementById("encNombre").textContent = `${enc.nombre} ${enc.apellido}`;
      document.getElementById("encSub").textContent = `${enc.cedula} · ${enc.nivelTitulo || "-"}`;
    } else {
      document.getElementById("encAvatar").textContent = "-";
      document.getElementById("encNombre").textContent = "Sin encargado asignado";
      document.getElementById("encSub").textContent = "-";
    }

    document.getElementById("editarLink").href = `ayudantes-editar.html?cedula=${a.cedula}`;
    document.getElementById("eliminarLink").href = `ayudantes-eliminar.html?cedula=${a.cedula}`;

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.ayudantes.filter(
      (a) => !texto || `${a.cedula} ${a.nombre} ${a.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.ayudantes);

  const cedulaParam = new URLSearchParams(window.location.search).get("cedula");
  if (cedulaParam) mostrarDetalle(cedulaParam);
});
