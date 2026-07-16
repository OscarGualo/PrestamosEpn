document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("sedes", {
    title: "Eliminar sede",
    subtitle: `Quitar nodo del registro — ${sede.nombreCorto}`,
  });

  // Eliminar sedes no es una operación soportada por este sistema (para
  // ninguna sede): las tablas físicas de cada nodo (Laptop_01/02,
  // Encargado_General_01/02, Prestamo_01/02, etc.) están fijas por diseño;
  // borrar una fila de Sede no las elimina ni tiene sentido sin hacerlo.
  document.getElementById("appContent").innerHTML = `
    <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
      Este sistema no admite eliminar sedes: cada nodo tiene tablas físicas fijas propias
      (Laptop_01/02, Encargado_General_01/02, Prestamo_01/02, etc.) que no dependen de una fila
      en el catálogo de Sedes. Quitar un nodo del sistema requeriría eliminar esas bases de datos
      manualmente, algo que esta aplicación no gestiona.
    </div>`;
});
