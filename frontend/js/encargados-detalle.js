document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();
  const data = getMockSede(sede.id);
  const esOrellana = sede.id === "01";

  renderAppLayout("encargados", {
    title: "Detalle encargado",
    subtitle: `Consultar registro — ${sede.nombreCorto}`,
  });

  // El tab "Datos Administrativos" es exclusivo de Orellana.
  if (!esOrellana) {
    document.querySelectorAll(".solo-orellana").forEach((el) => (el.style.display = "none"));
  }

  // ----- Conexión real al backend (ambas sedes) -----
  try {
    data.encargados = await fetchEncargados(sede.id);
    console.log(`✅ Encargados cargados desde la base de datos real de ${sede.nombreCorto}.`);
  } catch (error) {
    console.error("❌ No se pudo conectar al backend, usando datos simulados:", error.message);
  }

  document.getElementById("adminRows").style.display = esOrellana ? "block" : "none";
  document.getElementById("adminNotice").style.display = esOrellana ? "none" : "block";

  const thead = document.getElementById("tablaHead");
  thead.innerHTML = esOrellana
    ? `<tr><th>Cédula</th><th>Correo</th><th>Acciones</th></tr>`
    : `<tr><th>Cédula</th><th>Teléfono</th><th>Acciones</th></tr>`;

  const tbody = document.getElementById("selectorTableBody");
  const searchInput = document.getElementById("buscarEncargadoInput");
  const panelEmpty = document.getElementById("panelEmpty");
  const panelDetalle = document.getElementById("panelDetalle");

  function renderTabla(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="3">No se encontraron encargados con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map(
        (enc) => `
        <tr>
          <td>${enc.cedula}</td>
          <td>${esOrellana ? enc.correo : enc.telefono || "-"}</td>
          <td><div class="table-actions"><button type="button" class="btn btn-primary btn-sm" data-cedula="${enc.cedula}">Ver detalle</button></div></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("button[data-cedula]").forEach((btn) => {
      btn.addEventListener("click", () => mostrarDetalle(btn.dataset.cedula));
    });
  }

  function mostrarDetalle(cedula) {
    const enc = data.encargados.find((e) => e.cedula === cedula);
    if (!enc) return;

    document.getElementById("detCedula").textContent = enc.cedula;
    document.getElementById("detNombre").textContent = `${enc.nombre} ${enc.apellido}`;
    document.getElementById("detTelefono").textContent = enc.telefono || "-";
    document.getElementById("detSede").textContent = sede.nombreCorto;

    if (esOrellana) {
      document.getElementById("detCorreo").textContent = enc.correo;
      document.getElementById("detNivel").textContent = enc.nivelTitulo;
      document.getElementById("detSalario").textContent = `$${enc.salario}`;
    }

    document.getElementById("editarLink").href = `encargados-editar.html?cedula=${enc.cedula}`;
    document.getElementById("eliminarLink").href = `encargados-eliminar.html?cedula=${enc.cedula}`;

    panelEmpty.style.display = "none";
    panelDetalle.style.display = "grid";
  }

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = data.encargados.filter(
      (enc) => !texto || `${enc.cedula} ${enc.nombre} ${enc.apellido}`.toLowerCase().includes(texto)
    );
    renderTabla(filtrados);
  });

  renderTabla(data.encargados);

  const cedulaParam = new URLSearchParams(window.location.search).get("cedula");
  if (cedulaParam) mostrarDetalle(cedulaParam);
});
