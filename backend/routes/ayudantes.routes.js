/**
 * routes/ayudantes.routes.js
 * ----------------------------
 * Ayudante es exclusivo del nodo Rubén Orellana — no existe tabla
 * equivalente en El Bosque. CRUD simple sobre una sola tabla (a
 * diferencia de Encargado/Estudiante, no hay fragmentación vertical
 * acá), pero cada fila referencia a un Encargado_General_01 existente
 * (FK compuesta cedula_encargado + id_sede_encargado).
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

async function encargadoExiste(pool, cedulaEncargado, idSede) {
  const resultado = await pool
    .request()
    .input("cedula", sql.VarChar, cedulaEncargado)
    .input("idSede", sql.Char(2), idSede)
    .query("SELECT cedula_encargado FROM Encargado_General_01 WHERE cedula_encargado = @cedula AND id_sede_encargado = @idSede");
  return resultado.recordset.length > 0;
}

// ----- Listar ayudantes -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Ayudantes es exclusivo del nodo Rubén Orellana" });
    }

    const pool = await getPoolForSede(idSede);
    const resultado = await pool.request().query(`
      SELECT cedula_ayudante, nombre_ayudante, apellido_ayudante, telefono_ayudante,
             correo_ayudante, nivel_titulo_ayudante, costo_hora, cedula_encargado, id_sede_encargado
      FROM Ayudante
    `);

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/ayudantes:", error);
  }
});

// ----- Crear ayudante -----
router.post("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Ayudantes es exclusivo del nodo Rubén Orellana" });
    }

    const { cedula, cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo } = req.body;
    if (!cedula || !cedulaEncargado || !nombre || !apellido || !telefono || !correo || !nivelTitulo || costoHora === undefined || costoHora === null) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolForSede(idSede);

    if (!(await encargadoExiste(pool, cedulaEncargado, idSede))) {
      return res.status(400).json({ error: "El encargado seleccionado no existe en este nodo." });
    }

    const resultado = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("costo", sql.Decimal(10, 2), costoHora)
      .input("cedulaEncargado", sql.VarChar, cedulaEncargado)
      .input("idSede", sql.Char(2), idSede)
      .query(`
        INSERT INTO Ayudante (cedula_ayudante, nombre_ayudante, apellido_ayudante, telefono_ayudante, correo_ayudante, nivel_titulo_ayudante, costo_hora, cedula_encargado, id_sede_encargado)
        OUTPUT INSERTED.*
        VALUES (@cedula, @nombre, @apellido, @telefono, @correo, @nivel, @costo, @cedulaEncargado, @idSede)
      `);

    res.status(201).json(resultado.recordset[0]);
  } catch (error) {
    manejarError(res, "Error en POST /api/ayudantes:", error);
  }
});

// ----- Editar ayudante -----
router.put("/:cedula", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Ayudantes es exclusivo del nodo Rubén Orellana" });
    }

    const { cedula } = req.params;
    const { cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo } = req.body;
    if (!cedulaEncargado || !nombre || !apellido || !telefono || !correo || !nivelTitulo || costoHora === undefined || costoHora === null) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolForSede(idSede);

    if (!(await encargadoExiste(pool, cedulaEncargado, idSede))) {
      return res.status(400).json({ error: "El encargado seleccionado no existe en este nodo." });
    }

    const resultado = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("costo", sql.Decimal(10, 2), costoHora)
      .input("cedulaEncargado", sql.VarChar, cedulaEncargado)
      .query(`
        UPDATE Ayudante
        SET nombre_ayudante = @nombre, apellido_ayudante = @apellido, telefono_ayudante = @telefono,
            correo_ayudante = @correo, nivel_titulo_ayudante = @nivel, costo_hora = @costo,
            cedula_encargado = @cedulaEncargado
        OUTPUT INSERTED.*
        WHERE cedula_ayudante = @cedula
      `);

    if (resultado.recordset.length === 0) {
      return res.status(404).json({ error: "Ayudante no encontrado" });
    }

    res.json(resultado.recordset[0]);
  } catch (error) {
    manejarError(res, "Error en PUT /api/ayudantes/:cedula:", error);
  }
});

// ----- Eliminar ayudante -----
router.delete("/:cedula", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Ayudantes es exclusivo del nodo Rubén Orellana" });
    }

    const { cedula } = req.params;
    const pool = await getPoolForSede(idSede);

    const resultado = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("DELETE FROM Ayudante OUTPUT DELETED.cedula_ayudante WHERE cedula_ayudante = @cedula");

    if (resultado.recordset.length === 0) {
      return res.status(404).json({ error: "Ayudante no encontrado" });
    }

    res.json({ ok: true });
  } catch (error) {
    manejarError(res, "Error en DELETE /api/ayudantes/:cedula:", error);
  }
});

module.exports = router;
