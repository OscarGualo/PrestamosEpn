document.addEventListener("DOMContentLoaded", async () => {
  const sede = getSedeActiva();

  renderAppLayout("encargados", {
    title: "Datos Administrativos",
    subtitle: "Custodia de Orellana sobre todos los encargados del sistema",
  });

  // Ambos nodos pueden ver este módulo ahora que apuntan a la vista distribuida.

  let registros = [];
  const tbody = document.getElementById("adminTableBody");
  const searchInput = document.getElementById("buscarAdminInput");

  function render(lista) {
    if (lista.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se encontraron registros con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista
      .map((r) => {
        const sedeLabel = r.idSede && SEDES[r.idSede] ? SEDES[r.idSede].nombreCorto : "Sin sede (revisar)";
        return `
        <tr>
          <td>${r.cedula}</td>
          <td>${r.correo}</td>
          <td>${r.nivelTitulo}</td>
          <td>$${r.salario}</td>
          <td>${sedeLabel}</td>
        </tr>`;
      })
      .join("");
  }

  try {
    registros = await fetchEncargadosAdministrativoGlobal();
    console.log("✅ Registro administrativo global cargado desde la base de datos real de Orellana.");
  } catch (error) {
    console.error("❌ No se pudo cargar el registro administrativo global:", error.message);
    tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No se pudo cargar el registro: ${error.message}</td></tr>`;
    return;
  }

  document.getElementById("statAdminTotal").textContent = registros.length;

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.trim().toLowerCase();
    const filtrados = registros.filter(
      (r) => !texto || `${r.cedula} ${r.correo}`.toLowerCase().includes(texto)
    );
    render(filtrados);
  });

  render(registros);
});
