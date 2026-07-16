document.addEventListener("DOMContentLoaded", () => {
  const sede = getSedeActiva();

  renderAppLayout("sedes", {
    title: "Nueva sede",
    subtitle: `Registrar nodo — ${sede.nombreCorto}`,
  });

  // Crear sedes no es una operación soportada por este sistema (para
  // ninguna sede): la arquitectura está físicamente fragmentada en
  // exactamente 2 nodos fijos (Rubén Orellana y El Bosque), cada uno
  // respaldado por tablas propias (Laptop_01/02, Encargado_General_01/02,
  // Prestamo_01/02, etc.). Agregar una sede requeriría crear esas tablas
  // manualmente en una base nueva; esta aplicación no lo gestiona.
  document.getElementById("appContent").innerHTML = `
    <div class="card card-pad" style="text-align:center; color: var(--color-text-muted);">
      Este sistema no admite crear sedes nuevas: la arquitectura está fragmentada en dos nodos
      físicos fijos (Rubén Orellana y El Bosque), cada uno con sus propias tablas
      (Laptop_01/02, Encargado_General_01/02, Prestamo_01/02, etc.). Agregar una sede requeriría
      crear esas tablas manualmente en una base de datos nueva, algo que esta aplicación no gestiona.
    </div>`;
});
