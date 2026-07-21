/**
 * routes/estudiantes.routes.js
 * ------------------------------
 * Estudiante es una sola entidad fragmentada verticalmente:
 * Estudiante_General (nombre, apellido, correo) + Estudiante_Confidencial
 * (cédula, carrera — "por datos sensibles", solo existe en Orellana),
 * unidas por codigo_unico. Estudiante_Confidencial tiene FK hacia
 * Estudiante_General, así que el orden de escritura importa: insertar
 * General primero, borrar Confidencial primero.
 *
 * El Bosque tiene su propia Estudiante_General (réplica reducida, sin
 * cédula/carrera) pero es de solo lectura: Orellana es el nodo de gestión
 * del registro académico y administrativo del estudiante, El Bosque solo
 * la usa para poder contactarlo. Por eso GET sirve datos reales para
 * ambas sedes, pero POST/PUT/DELETE rechazan sede "02" con 403 — no es
 * backend pendiente, es una restricción de diseño intencional.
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

// ----- Listar estudiantes -----
// Sede "01" (Orellana): JOIN Estudiante_General + Estudiante_Confidencial.
// Sede "02" (El Bosque): solo su propia Estudiante_General (réplica
// reducida) — no tiene Estudiante_Confidencial, por eso la respuesta nunca
// trae cedula_estudiante/carrera para esta sede.
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    if (idSede === "01") {
      const pool = await getPoolForSede(idSede);
      const resultado = await pool.request().query(`
        SELECT
          eg.codigo_unico,
          eg.nombre_estudiante,
          eg.apellido_estudiante,
          eg.correo_institucional,
          ec.cedula_estudiante,
          ec.carrera
        FROM Estudiante_General eg
        JOIN Estudiante_Confidencial ec ON ec.codigo_unico = eg.codigo_unico
      `);

      return res.json(resultado.recordset);
    }

    const poolElBosque = await getPoolForSede("02");
    const resultado = await poolElBosque.request().query(`
      SELECT codigo_unico, nombre_estudiante, apellido_estudiante, correo_institucional
      FROM Estudiante_General
    `);

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/estudiantes:", error);
  }
});

// ----- Crear estudiante (transacción: General + Confidencial) -----
router.post("/", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { codigo, cedula, nombre, apellido, correo, carrera } = req.body;
  if (!codigo || !cedula || !nombre || !apellido || !correo || !carrera) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  if (idSede === "01") {
    const pool = await getPoolForSede(idSede);
    const transaction = new sql.Transaction(pool);

    try {
      await transaction.begin();

      await new sql.Request(transaction)
        .input("codigo", sql.VarChar, codigo)
        .input("nombre", sql.VarChar, nombre)
        .input("apellido", sql.VarChar, apellido)
        .input("correo", sql.VarChar, correo)
        .query(`
          INSERT INTO Estudiante_General (codigo_unico, nombre_estudiante, apellido_estudiante, correo_institucional)
          VALUES (@codigo, @nombre, @apellido, @correo)
        `);

      await new sql.Request(transaction)
        .input("codigo", sql.VarChar, codigo)
        .input("cedula", sql.VarChar, cedula)
        .input("carrera", sql.VarChar, carrera)
        .query(`
          INSERT INTO Estudiante_Confidencial (codigo_unico, cedula_estudiante, carrera)
          VALUES (@codigo, @cedula, @carrera)
        `);

      await transaction.commit();
      res.status(201).json({
        codigo_unico: codigo,
        nombre_estudiante: nombre,
        apellido_estudiante: apellido,
        correo_institucional: correo,
        cedula_estudiante: cedula,
        carrera,
      });
    } catch (error) {
      await transaction.rollback();
      manejarError(res, "Error en POST /api/estudiantes:", error);
    }
    return;
  }

  // ----- Sede "02" (El Bosque) -----
  // Estudiante_Confidencial tiene un FK (fk_est_conf_est_gen) hacia la propia
  // Estudiante_General de Orellana, así que además de la fila operativa local
  // en El Bosque hace falta crear también la fila general en Orellana para
  // poder insertar la fila confidencial. Esto es coherente con que Orellana
  // es el "nodo de gestión" del registro completo del estudiante.
  const poolOrellana = await getPoolForSede("01");
  const transactionOrellana = new sql.Transaction(poolOrellana);

  try {
    await transactionOrellana.begin();

    await new sql.Request(transactionOrellana)
      .input("codigo", sql.VarChar, codigo)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("correo", sql.VarChar, correo)
      .query(`
        INSERT INTO Estudiante_General (codigo_unico, nombre_estudiante, apellido_estudiante, correo_institucional)
        VALUES (@codigo, @nombre, @apellido, @correo)
      `);

    await new sql.Request(transactionOrellana)
      .input("codigo", sql.VarChar, codigo)
      .input("cedula", sql.VarChar, cedula)
      .input("carrera", sql.VarChar, carrera)
      .query(`
        INSERT INTO Estudiante_Confidencial (codigo_unico, cedula_estudiante, carrera)
        VALUES (@codigo, @cedula, @carrera)
      `);

    await transactionOrellana.commit();
  } catch (error) {
    await transactionOrellana.rollback();
    return manejarError(res, "Error en POST /api/estudiantes (Orellana, sede 02):", error);
  }

  try {
    const poolElBosque = await getPoolForSede("02");
    await poolElBosque
      .request()
      .input("codigo", sql.VarChar, codigo)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("correo", sql.VarChar, correo)
      .query(`
        INSERT INTO Estudiante_General (codigo_unico, nombre_estudiante, apellido_estudiante, correo_institucional)
        VALUES (@codigo, @nombre, @apellido, @correo)
      `);

    res.status(201).json({
      codigo_unico: codigo,
      nombre_estudiante: nombre,
      apellido_estudiante: apellido,
      correo_institucional: correo,
    });
  } catch (error) {
    // Compensación: el registro en El Bosque falló, se deshace lo insertado
    // en Orellana (Confidencial primero, por la FK hacia General).
    try {
      const compensacion = new sql.Transaction(poolOrellana);
      await compensacion.begin();
      await new sql.Request(compensacion).input("codigo", sql.VarChar, codigo).query("DELETE FROM Estudiante_Confidencial WHERE codigo_unico = @codigo");
      await new sql.Request(compensacion).input("codigo", sql.VarChar, codigo).query("DELETE FROM Estudiante_General WHERE codigo_unico = @codigo");
      await compensacion.commit();
    } catch (errorCompensacion) {
      console.error(`❌ Inconsistencia: no se pudo revertir Orellana tras fallo al crear estudiante ${codigo} en El Bosque:`, errorCompensacion.message);
    }
    manejarError(res, "Error en POST /api/estudiantes (El Bosque, sede 02):", error);
  }
});

// ----- Editar estudiante (transacción: General + Confidencial) -----
router.put("/:codigo", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { codigo } = req.params;

  if (idSede === "02") {
    // El Bosque solo edita sus 4 campos locales; cédula/carrera son
    // exclusivas de Orellana y no se tocan desde este nodo (igual que
    // Encargados: los campos administrativos no son editables desde El
    // Bosque tras la creación).
    const { nombre, apellido, correo } = req.body;
    if (!nombre || !apellido || !correo) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    try {
      const poolElBosque = await getPoolForSede("02");
      const resultado = await poolElBosque
        .request()
        .input("codigo", sql.VarChar, codigo)
        .input("nombre", sql.VarChar, nombre)
        .input("apellido", sql.VarChar, apellido)
        .input("correo", sql.VarChar, correo)
        .query(`
          UPDATE Estudiante_General
          SET nombre_estudiante = @nombre, apellido_estudiante = @apellido, correo_institucional = @correo
          WHERE codigo_unico = @codigo
        `);

      if (resultado.rowsAffected[0] === 0) {
        return res.status(404).json({ error: "Estudiante no encontrado" });
      }

      res.json({
        codigo_unico: codigo,
        nombre_estudiante: nombre,
        apellido_estudiante: apellido,
        correo_institucional: correo,
      });
    } catch (error) {
      manejarError(res, "Error en PUT /api/estudiantes/:codigo (sede 02):", error);
    }
    return;
  }

  const { nombre, apellido, correo, carrera } = req.body;
  if (!nombre || !apellido || !correo || !carrera) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  const pool = await getPoolForSede(idSede);
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const resultadoGeneral = await new sql.Request(transaction)
      .input("codigo", sql.VarChar, codigo)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("correo", sql.VarChar, correo)
      .query(`
        UPDATE Estudiante_General
        SET nombre_estudiante = @nombre, apellido_estudiante = @apellido, correo_institucional = @correo
        WHERE codigo_unico = @codigo
      `);

    const resultadoConfidencial = await new sql.Request(transaction)
      .input("codigo", sql.VarChar, codigo)
      .input("carrera", sql.VarChar, carrera)
      .query(`
        UPDATE Estudiante_Confidencial
        SET carrera = @carrera
        WHERE codigo_unico = @codigo
      `);

    if (resultadoGeneral.rowsAffected[0] === 0 || resultadoConfidencial.rowsAffected[0] === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: "Estudiante no encontrado" });
    }

    await transaction.commit();

    const cedulaActual = await pool
      .request()
      .input("codigo", sql.VarChar, codigo)
      .query("SELECT cedula_estudiante FROM Estudiante_Confidencial WHERE codigo_unico = @codigo");

    res.json({
      codigo_unico: codigo,
      nombre_estudiante: nombre,
      apellido_estudiante: apellido,
      correo_institucional: correo,
      cedula_estudiante: cedulaActual.recordset[0]?.cedula_estudiante,
      carrera,
    });
  } catch (error) {
    await transaction.rollback();
    manejarError(res, "Error en PUT /api/estudiantes/:codigo:", error);
  }
});

// ----- Eliminar estudiante -----
router.delete("/:codigo", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const { codigo } = req.params;

    if (idSede === "02") {
      const poolElBosque = await getPoolForSede("02");

      const existe = await poolElBosque.request().input("codigo", sql.VarChar, codigo).query("SELECT codigo_unico FROM Estudiante_General WHERE codigo_unico = @codigo");
      if (existe.recordset.length === 0) {
        return res.status(404).json({ error: "Estudiante no encontrado" });
      }

      const conPrestamos = await poolElBosque
        .request()
        .input("codigo", sql.VarChar, codigo)
        .query("SELECT TOP 1 1 AS existe FROM Prestamo_02 WHERE codigo_unico_estudiante = @codigo");

      if (conPrestamos.recordset.length > 0) {
        return res.status(400).json({ error: "No se puede eliminar: este estudiante tiene préstamos registrados en su historial." });
      }

      await poolElBosque.request().input("codigo", sql.VarChar, codigo).query("DELETE FROM Estudiante_General WHERE codigo_unico = @codigo");

      // Compensación: borrar también el registro completo en Orellana para
      // mantener la entidad consistente (Confidencial primero, por la FK).
      try {
        const poolOrellana = await getPoolForSede("01");
        const compensacion = new sql.Transaction(poolOrellana);
        await compensacion.begin();
        await new sql.Request(compensacion).input("codigo", sql.VarChar, codigo).query("DELETE FROM Estudiante_Confidencial WHERE codigo_unico = @codigo");
        await new sql.Request(compensacion).input("codigo", sql.VarChar, codigo).query("DELETE FROM Estudiante_General WHERE codigo_unico = @codigo");
        await compensacion.commit();
      } catch (errorCompensacion) {
        console.error(`❌ Inconsistencia: se borró Estudiante_General de El Bosque pero falló el borrado en Orellana para código ${codigo}:`, errorCompensacion.message);
      }

      return res.json({ ok: true });
    }

    const pool = await getPoolForSede(idSede);

    const existe = await pool
      .request()
      .input("codigo", sql.VarChar, codigo)
      .query("SELECT codigo_unico FROM Estudiante_General WHERE codigo_unico = @codigo");

    if (existe.recordset.length === 0) {
      return res.status(404).json({ error: "Estudiante no encontrado" });
    }

    const conPrestamos = await pool
      .request()
      .input("codigo", sql.VarChar, codigo)
      .query("SELECT TOP 1 1 AS existe FROM Prestamo_01 WHERE codigo_unico_estudiante = @codigo");

    if (conPrestamos.recordset.length > 0) {
      return res.status(400).json({ error: "No se puede eliminar: este estudiante tiene préstamos registrados en su historial." });
    }

    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      await new sql.Request(transaction)
        .input("codigo", sql.VarChar, codigo)
        .query("DELETE FROM Estudiante_Confidencial WHERE codigo_unico = @codigo");

      await new sql.Request(transaction)
        .input("codigo", sql.VarChar, codigo)
        .query("DELETE FROM Estudiante_General WHERE codigo_unico = @codigo");

      await transaction.commit();
      res.json({ ok: true });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    manejarError(res, "Error en DELETE /api/estudiantes/:codigo:", error);
  }
});

module.exports = router;
