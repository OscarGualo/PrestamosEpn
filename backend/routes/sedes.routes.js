/**
 * routes/sedes.routes.js
 * ------------------------
 * Sede existe idéntica en ambas bases (Rubén Orellana y El Bosque):
 * mismo tipo de réplica unidireccional que Estudiante_General, con
 * "nodo de gestión" = Rubén Orellana según el documento de diseño.
 *
 * GET lee la copia local de cada nodo (ambas sedes pueden consultar).
 * PUT (editar nombre/ciudad/dirección) es exclusivo de Orellana, que es
 * quien gestiona el catálogo; El Bosque solo consulta.
 *
 * No hay POST ni DELETE: el sistema está físicamente fragmentado en
 * exactamente 2 sedes fijas (Laptop_01/02, Encargado_General_01/02,
 * Prestamo_01/02 son tablas fijas por sede, no filas configurables), así
 * que crear o eliminar una fila de Sede no tiene ninguna tabla física
 * detrás — no es una operación real que este sistema pueda soportar.
 */

const express = require("express");
const sql = require("mssql");
const { getPoolForSede, esSedeValida } = require("../db/pools");
const { mensajeAmigable } = require("../db/sqlErrors");

const router = express.Router();

function resolverSede(idSedeCrudo) {
  const idSede = idSedeCrudo || "01";
  if (!esSedeValida(idSede)) return null;
  return idSede;
}

function manejarError(res, contexto, error) {
  console.error(contexto, error.message);
  const amigable = mensajeAmigable(error);
  if (amigable) {
    return res.status(400).json({ error: amigable });
  }
  res.status(500).json({ error: "Error en el servidor", detalle: error.message });
}

// ----- Listar sedes (réplica local de cada nodo) -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const pool = await getPoolForSede(idSede);
    const resultado = await pool.request().query("SELECT id_sede, nombre_sede, ciudad, direccion FROM Sede");

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/sedes:", error);
  }
});

// ----- Editar sede (solo Orellana, nodo de gestión del catálogo) -----
router.put("/:id", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }
  if (idSede === "02") {
    return res.status(403).json({ error: "Este nodo es de solo lectura para Sedes. El catálogo se gestiona desde Rubén Orellana." });
  }

  try {
    const { id } = req.params;
    const { nombreSede, ciudad, direccion } = req.body;
    if (!nombreSede || !ciudad || !direccion) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolForSede("01");
    const resultado = await pool
      .request()
      .input("id", sql.Char(2), id)
      .input("nombreSede", sql.VarChar, nombreSede)
      .input("ciudad", sql.VarChar, ciudad)
      .input("direccion", sql.VarChar, direccion)
      .query(`
        UPDATE Sede
        SET nombre_sede = @nombreSede, ciudad = @ciudad, direccion = @direccion
        OUTPUT INSERTED.*
        WHERE id_sede = @id
      `);

    if (resultado.recordset.length === 0) {
      return res.status(404).json({ error: "Sede no encontrada" });
    }

    res.json(resultado.recordset[0]);
  } catch (error) {
    manejarError(res, "Error en PUT /api/sedes/:id:", error);
  }
});

module.exports = router;
