/**
 * sqlErrors.js
 * ------------
 * Traduce errores crudos de mssql (violaciones de CHECK/UNIQUE que SQL
 * Server ya aplica en el schema) a mensajes legibles para el usuario,
 * en vez de dejar pasar el error tal cual hasta el frontend.
 *
 * No cubre violaciones de FK (error 547 con nombre de constraint "fk_..."):
 * esas se detectan explícitamente ANTES del INSERT/DELETE en cada ruta
 * (mismo patrón que el check de "laptop ocupada"/"tiene préstamos" en
 * laptops.routes.js), porque el mensaje correcto depende del contexto
 * de negocio (quién referencia a quién), no solo del nombre de la
 * constraint.
 */

const MENSAJES_CHECK = {
  ck_encargado_admin_nivel_titulo: "El nivel de título debe ser 'Tercer nivel', 'Cuarto nivel' o 'Quinto nivel'.",
  ck_encargado_admin_salario: "El salario debe ser mayor a 482.",
  ck_ayudante_nivel_titulo: "El nivel de título debe ser 'Tercer nivel', 'Cuarto nivel' o 'Quinto nivel'.",
  ck_ayudante_costo_hora: "El costo por hora debe ser mayor a 0.",
  ck_ayudante_no_mismo_encargado: "El ayudante no puede tener la misma cédula que su encargado.",
  ck_prestamo01_estado: "El estado del préstamo debe ser 'Activo' o 'Inactivo'.",
  ck_prestamo01_fechas: "La fecha de devolución no puede ser anterior a la fecha de préstamo.",
};

function mensajeAmigable(err) {
  if (err.number === 547) {
    for (const [nombreConstraint, mensaje] of Object.entries(MENSAJES_CHECK)) {
      if (err.message.includes(nombreConstraint)) return mensaje;
    }
    return null;
  }
  if (err.number === 2627 || err.number === 2601) {
    return "Ya existe un registro con esa misma clave (cédula/código).";
  }
  return null;
}

module.exports = { mensajeAmigable };
