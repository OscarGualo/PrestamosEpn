/**
 * routes/prestamos.routes.js
 * -----------------------------
 * Prestamo_01 no tiene id propio en la BD (su PK es compuesta:
 * id_laptop_prestamo + nro_prestamo + id_sede_laptop). El frontend ya
 * usa el formato "<idLaptop>-<nroPadded3>" como id visible (mismo
 * patrón que el mock), así que estas rutas lo parsean/generan en vez
 * de introducir un id nuevo.
 *
 * Crear/cerrar un préstamo es una operación de dos tablas: además de
 * escribir en Prestamo_01, hay que mantener Laptop_01.disponibilidad
 * consistente (Ocupado mientras el préstamo esté Activo, Disponible
 * cuando se cierra) — todo dentro de una sola transacción.
 *
 * Solo implementado para Orellana (sede "01"); El Bosque sigue en mock.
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

function parsearId(id) {
  const partes = String(id).split("-");
  if (partes.length !== 2) return null;
  const idLaptop = parseInt(partes[0], 10);
  const nro = parseInt(partes[1], 10);
  if (Number.isNaN(idLaptop) || Number.isNaN(nro)) return null;
  return { idLaptop, nro };
}

function formatFecha(valor) {
  if (!valor) return null;
  const d = valor instanceof Date ? valor : new Date(valor);
  return d.toISOString().slice(0, 10);
}

function mapPrestamoRow(row) {
  return {
    id: `${row.id_laptop_prestamo}-${String(row.nro_prestamo).padStart(3, "0")}`,
    id_laptop_prestamo: row.id_laptop_prestamo,
    nro_prestamo: row.nro_prestamo,
    id_sede_laptop: row.id_sede_laptop,
    fecha_prestamo: formatFecha(row.fecha_prestamo),
    fecha_devolucion: formatFecha(row.fecha_devolucion),
    estado_prestamo: row.estado_prestamo,
    codigo_unico_estudiante: row.codigo_unico_estudiante,
    cedula_encargado_prestamo: row.cedula_encargado_prestamo,
  };
}

// ----- Listar préstamos -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Préstamos" });
    }

    const pool = await getPoolForSede(idSede);
    const resultado = await pool.request().query(`
      SELECT id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion,
             estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo
      FROM Prestamo_01
    `);

    res.json(resultado.recordset.map(mapPrestamoRow));
  } catch (error) {
    manejarError(res, "Error en GET /api/prestamos:", error);
  }
});

// ----- Crear préstamo (transacción: Prestamo_01 + Laptop_01.disponibilidad) -----
router.post("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Préstamos" });
    }

    const { idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo } = req.body;
    if (!idLaptop || !codigoEstudiante || !cedulaEncargado || !fechaPrestamo) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolForSede(idSede);

    const laptop = await pool
      .request()
      .input("id", sql.Int, idLaptop)
      .query("SELECT disponibilidad FROM Laptop_01 WHERE id_laptop = @id");

    if (laptop.recordset.length === 0) {
      return res.status(404).json({ error: "La laptop seleccionada no existe en este nodo." });
    }
    if (laptop.recordset[0].disponibilidad !== "Disponible") {
      return res.status(400).json({ error: "La laptop seleccionada no está disponible." });
    }

    const estudiante = await pool
      .request()
      .input("codigo", sql.VarChar, codigoEstudiante)
      .query("SELECT codigo_unico FROM Estudiante_General WHERE codigo_unico = @codigo");

    if (estudiante.recordset.length === 0) {
      return res.status(400).json({ error: "No existe un estudiante registrado con ese código único." });
    }

    const encargado = await pool
      .request()
      .input("cedula", sql.VarChar, cedulaEncargado)
      .input("idSede", sql.Char(2), idSede)
      .query("SELECT cedula_encargado FROM Encargado_General_01 WHERE cedula_encargado = @cedula AND id_sede_encargado = @idSede");

    if (encargado.recordset.length === 0) {
      return res.status(400).json({ error: "No existe un encargado registrado con esa cédula en este nodo." });
    }

    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      // Re-chequeo con lock, dentro de la transacción, para evitar dos préstamos
      // simultáneos sobre la misma laptop.
      const laptopLock = await new sql.Request(transaction)
        .input("id", sql.Int, idLaptop)
        .query("SELECT disponibilidad FROM Laptop_01 WITH (UPDLOCK, HOLDLOCK) WHERE id_laptop = @id");

      if (laptopLock.recordset.length === 0 || laptopLock.recordset[0].disponibilidad !== "Disponible") {
        await transaction.rollback();
        return res.status(400).json({ error: "La laptop seleccionada no está disponible." });
      }

      const nroResultado = await new sql.Request(transaction)
        .input("id", sql.Int, idLaptop)
        .query(`
          SELECT ISNULL(MAX(nro_prestamo), 0) + 1 AS siguiente
          FROM Prestamo_01 WITH (UPDLOCK, HOLDLOCK)
          WHERE id_laptop_prestamo = @id
        `);
      const nro = nroResultado.recordset[0].siguiente;

      const insertado = await new sql.Request(transaction)
        .input("idLaptop", sql.Int, idLaptop)
        .input("nro", sql.Int, nro)
        .input("idSede", sql.Char(2), idSede)
        .input("fechaPrestamo", sql.Date, fechaPrestamo)
        .input("codigo", sql.VarChar, codigoEstudiante)
        .input("cedula", sql.VarChar, cedulaEncargado)
        .query(`
          INSERT INTO Prestamo_01 (id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion, estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo)
          OUTPUT INSERTED.*
          VALUES (@idLaptop, @nro, @idSede, @fechaPrestamo, NULL, 'Activo', @codigo, @cedula)
        `);

      await new sql.Request(transaction)
        .input("id", sql.Int, idLaptop)
        .query("UPDATE Laptop_01 SET disponibilidad = 'Ocupado' WHERE id_laptop = @id");

      await transaction.commit();
      res.status(201).json(mapPrestamoRow(insertado.recordset[0]));
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    manejarError(res, "Error en POST /api/prestamos:", error);
  }
});

// ----- Editar / devolver préstamo (transacción: Prestamo_01 + Laptop_01.disponibilidad) -----
router.put("/:id", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Préstamos" });
    }

    const parsed = parsearId(req.params.id);
    if (!parsed) {
      return res.status(400).json({ error: "Id de préstamo inválido" });
    }

    const { fechaDevolucion, estado } = req.body;
    if (!estado) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }
    if (estado === "Inactivo" && !fechaDevolucion) {
      return res.status(400).json({ error: "Debe indicar la fecha de devolución para cerrar el préstamo." });
    }

    const pool = await getPoolForSede(idSede);
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const actualizado = await new sql.Request(transaction)
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .input("nro", sql.Int, parsed.nro)
        .input("fechaDevolucion", sql.Date, fechaDevolucion || null)
        .input("estado", sql.VarChar, estado)
        .query(`
          UPDATE Prestamo_01
          SET fecha_devolucion = @fechaDevolucion, estado_prestamo = @estado
          OUTPUT INSERTED.*
          WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro
        `);

      if (actualizado.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: "Préstamo no encontrado" });
      }

      const quedaOcupada = await new sql.Request(transaction)
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .query("SELECT TOP 1 1 AS existe FROM Prestamo_01 WHERE id_laptop_prestamo = @idLaptop AND estado_prestamo = 'Activo'");

      await new sql.Request(transaction)
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .input("disponibilidad", sql.VarChar, quedaOcupada.recordset.length > 0 ? "Ocupado" : "Disponible")
        .query("UPDATE Laptop_01 SET disponibilidad = @disponibilidad WHERE id_laptop = @idLaptop");

      await transaction.commit();
      res.json(mapPrestamoRow(actualizado.recordset[0]));
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    manejarError(res, "Error en PUT /api/prestamos/:id:", error);
  }
});

// ----- Eliminar préstamo (solo si no está Activo) -----
router.delete("/:id", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }
    if (idSede !== "01") {
      return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Préstamos" });
    }

    const parsed = parsearId(req.params.id);
    if (!parsed) {
      return res.status(400).json({ error: "Id de préstamo inválido" });
    }

    const pool = await getPoolForSede(idSede);

    const existente = await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .query("SELECT estado_prestamo FROM Prestamo_01 WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro");

    if (existente.recordset.length === 0) {
      return res.status(404).json({ error: "Préstamo no encontrado" });
    }
    if (existente.recordset[0].estado_prestamo === "Activo") {
      return res.status(400).json({ error: "No se puede eliminar un préstamo Activo." });
    }

    await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .query("DELETE FROM Prestamo_01 WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro");

    res.json({ ok: true });
  } catch (error) {
    manejarError(res, "Error en DELETE /api/prestamos/:id:", error);
  }
});

module.exports = router;
