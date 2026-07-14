/**
 * routes/encargados.routes.js
 * -----------------------------
 * Encargado es una sola entidad de negocio fragmentada verticalmente:
 * Encargado_Administrativo (correo, nivel_titulo, salario) +
 * Encargado_General_01 (nombre, apellido, teléfono, sede), unidas por
 * cedula_encargado. Encargado_General_01 tiene FK hacia
 * Encargado_Administrativo, así que el orden de escritura importa:
 * insertar Administrativo primero, borrar General primero.
 *
 * Solo implementado para Orellana (sede "01") — El Bosque no tiene la
 * tabla Encargado_Administrativo, sigue en mock por ahora.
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

// ----- Listar encargados (con JOIN de las dos tablas) -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Encargados" });
    }

    const pool = await getPoolForSede(idSede);
    const resultado = await pool.request().query(`
      SELECT
        ga.cedula_encargado,
        ga.nombre_encargado,
        ga.apellido_encargado,
        ga.telefono_encargado,
        ga.id_sede_encargado,
        ea.correo_encargado,
        ea.nivel_titulo_encargado,
        ea.salario
      FROM Encargado_General_01 ga
      JOIN Encargado_Administrativo ea ON ea.cedula_encargado = ga.cedula_encargado
    `);

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados:", error);
  }
});

// ----- Crear encargado (transacción: Administrativo + General_01) -----
router.post("/", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }
  if (idSede !== "01") {
    return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Encargados" });
  }

  const { cedula, nombre, apellido, telefono, correo, nivelTitulo, salario } = req.body;
  if (!cedula || !nombre || !apellido || !telefono || !correo || !nivelTitulo || salario === undefined || salario === null) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  const pool = await getPoolForSede(idSede);
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    await new sql.Request(transaction)
      .input("cedula", sql.VarChar, cedula)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("salario", sql.Decimal(10, 2), salario)
      .query(`
        INSERT INTO Encargado_Administrativo (cedula_encargado, correo_encargado, nivel_titulo_encargado, salario)
        VALUES (@cedula, @correo, @nivel, @salario)
      `);

    await new sql.Request(transaction)
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("idSede", sql.Char(2), idSede)
      .query(`
        INSERT INTO Encargado_General_01 (cedula_encargado, nombre_encargado, apellido_encargado, telefono_encargado, id_sede_encargado)
        VALUES (@cedula, @nombre, @apellido, @telefono, @idSede)
      `);

    await transaction.commit();
    res.status(201).json({ cedula_encargado: cedula, nombre_encargado: nombre, apellido_encargado: apellido, telefono_encargado: telefono, id_sede_encargado: idSede, correo_encargado: correo, nivel_titulo_encargado: nivelTitulo, salario });
  } catch (error) {
    await transaction.rollback();
    manejarError(res, "Error en POST /api/encargados:", error);
  }
});

// ----- Editar encargado (transacción: Administrativo + General_01) -----
router.put("/:cedula", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }
  if (idSede !== "01") {
    return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Encargados" });
  }

  const { cedula } = req.params;
  const { nombre, apellido, telefono, correo, nivelTitulo, salario } = req.body;
  if (!nombre || !apellido || !telefono || !correo || !nivelTitulo || salario === undefined || salario === null) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  const pool = await getPoolForSede(idSede);
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const resultadoAdmin = await new sql.Request(transaction)
      .input("cedula", sql.VarChar, cedula)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("salario", sql.Decimal(10, 2), salario)
      .query(`
        UPDATE Encargado_Administrativo
        SET correo_encargado = @correo, nivel_titulo_encargado = @nivel, salario = @salario
        WHERE cedula_encargado = @cedula
      `);

    const resultadoGeneral = await new sql.Request(transaction)
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .query(`
        UPDATE Encargado_General_01
        SET nombre_encargado = @nombre, apellido_encargado = @apellido, telefono_encargado = @telefono
        WHERE cedula_encargado = @cedula
      `);

    if (resultadoAdmin.rowsAffected[0] === 0 || resultadoGeneral.rowsAffected[0] === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    await transaction.commit();
    res.json({ cedula_encargado: cedula, nombre_encargado: nombre, apellido_encargado: apellido, telefono_encargado: telefono, id_sede_encargado: idSede, correo_encargado: correo, nivel_titulo_encargado: nivelTitulo, salario });
  } catch (error) {
    await transaction.rollback();
    manejarError(res, "Error en PUT /api/encargados/:cedula:", error);
  }
});

// ----- Eliminar encargado -----
router.delete("/:cedula", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Encargados" });
    }

    const { cedula } = req.params;
    const pool = await getPoolForSede(idSede);

    const existe = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT cedula_encargado FROM Encargado_Administrativo WHERE cedula_encargado = @cedula");

    if (existe.recordset.length === 0) {
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    const conAyudantes = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT TOP 1 1 AS existe FROM Ayudante WHERE cedula_encargado = @cedula");

    if (conAyudantes.recordset.length > 0) {
      return res.status(400).json({ error: "No se puede eliminar: este encargado tiene ayudantes asignados." });
    }

    const conPrestamos = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT TOP 1 1 AS existe FROM Prestamo_01 WHERE cedula_encargado_prestamo = @cedula");

    if (conPrestamos.recordset.length > 0) {
      return res.status(400).json({ error: "No se puede eliminar: este encargado tiene préstamos registrados en su historial." });
    }

    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      await new sql.Request(transaction)
        .input("cedula", sql.VarChar, cedula)
        .query("DELETE FROM Encargado_General_01 WHERE cedula_encargado = @cedula");

      await new sql.Request(transaction)
        .input("cedula", sql.VarChar, cedula)
        .query("DELETE FROM Encargado_Administrativo WHERE cedula_encargado = @cedula");

      await transaction.commit();
      res.json({ ok: true });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    manejarError(res, "Error en DELETE /api/encargados/:cedula:", error);
  }
});

module.exports = router;
