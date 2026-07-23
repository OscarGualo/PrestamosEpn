/**
 * routes/prestamos.routes.js
 * -----------------------------
 * Prestamo_01/02 no tiene id propio en la BD (su PK es compuesta:
 * id_laptop_prestamo + nro_prestamo + id_sede_laptop). El frontend ya
 * usa el formato "<idLaptop>-<nroPadded3>" como id visible (mismo
 * patrón que el mock), así que estas rutas lo parsean/generan en vez
 * de introducir un id nuevo.
 *
 * Crear/editar un préstamo es una operación de dos tablas: además de
 * escribir en Prestamo_XX, hay que mantener Laptop_XX.disponibilidad
 * consistente (Ocupado mientras el préstamo esté Activo, Disponible
 * cuando se cierra).
 *
 * POST y PUT usan transacciones distribuidas nativas en SQL (mismo
 * patrón ya validado en encargados.routes.js): un único bloque
 * SET XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT TRANSACTION; que
 * escribe contra las vistas particionadas V_prestamo y V_Laptop. SQL
 * Server enruta cada INSERT/UPDATE al fragmento físico correcto
 * (Prestamo_01/02, Laptop_01/02) según el CHECK de id_sede_laptop, y
 * si el batch cruza el Linked Server (sede "02" consultada desde
 * Orellana, o viceversa) SQL Server promueve la transacción a
 * distribuida automáticamente. Ya no hay compensación manual: si
 * cualquier statement del batch falla, XACT_ABORT revierte todo.
 *
 * DELETE se mantiene con el patrón anterior (fuera del alcance de la
 * transacción distribuida, según lo solicitado).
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

    const pool = await getPoolForSede(idSede);
    const tablaPrestamo = `Prestamo_${idSede}`;
    const resultado = await pool.request().query(`
      SELECT id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion,
             estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo
      FROM ${tablaPrestamo}
    `);

    res.json(resultado.recordset.map(mapPrestamoRow));
  } catch (error) {
    manejarError(res, "Error en GET /api/prestamos:", error);
  }
});

// ----- Crear préstamo (transacción distribuida nativa: V_prestamo + V_Laptop) -----
router.post("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const { idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo, fechaDevolucion } = req.body;
    if (!idLaptop || !codigoEstudiante || !cedulaEncargado || !fechaPrestamo || !fechaDevolucion) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolForSede(idSede);
    const tablaLaptop = `Laptop_${idSede}`;
    const tablaEncargado = `Encargado_General_${idSede}`;

    // Validaciones previas (fuera de la transacción, son solo lecturas locales)
    const laptop = await pool
      .request()
      .input("id", sql.Int, idLaptop)
      .query(`SELECT disponibilidad FROM ${tablaLaptop} WHERE id_laptop = @id`);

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
      .query(`SELECT cedula_encargado FROM ${tablaEncargado} WHERE cedula_encargado = @cedula AND id_sede_encargado = @idSede`);

    if (encargado.recordset.length === 0) {
      return res.status(400).json({ error: "No existe un encargado registrado con esa cédula en este nodo." });
    }

    // nro_prestamo siguiente para esa laptop+sede, consultando la vista particionada
    const siguienteNro = await pool
      .request()
      .input("idLaptop", sql.Int, idLaptop)
      .input("idSede", sql.Char(2), idSede)
      .query(`
        SELECT ISNULL(MAX(nro_prestamo), 0) + 1 AS siguiente
        FROM V_prestamo
        WHERE id_laptop_prestamo = @idLaptop AND id_sede_laptop = @idSede
      `);
    const nro = siguienteNro.recordset[0].siguiente;

    // Bloque transaccional único: inserta el préstamo y marca la laptop
    // Ocupado, ambos vía vista particionada, en un solo batch con
    // SET XACT_ABORT ON — mismo patrón que encargados.routes.js.
    const querySql = idSede === "01"
      ? `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        INSERT INTO V_prestamo (id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion, estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo)
        VALUES (@idLaptop, @nro, @idSede, @fechaPrestamo, @fechaDevolucion, 'Activo', @codigo, @cedula);

        UPDATE V_Laptop
        SET disponibilidad = 'Ocupado'
        WHERE id_laptop = @idLaptop AND id_sede_laptop = @idSede;

        COMMIT TRANSACTION;
      `
      : `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        INSERT INTO V_prestamo (id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion, estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo)
        VALUES (@idLaptop, @nro, @idSede, @fechaPrestamo, @fechaDevolucion, 'Activo', @codigo, @cedula);

        UPDATE V_Laptop
        SET disponibilidad = 'Ocupado'
        WHERE id_laptop = @idLaptop AND id_sede_laptop = @idSede;

        COMMIT TRANSACTION;
      `;

    await pool
      .request()
      .input("idLaptop", sql.Int, idLaptop)
      .input("nro", sql.Int, nro)
      .input("idSede", sql.Char(2), idSede)
      .input("fechaPrestamo", sql.Date, fechaPrestamo)
      .input("fechaDevolucion", sql.Date, fechaDevolucion)
      .input("codigo", sql.VarChar, codigoEstudiante)
      .input("cedula", sql.VarChar, cedulaEncargado)
      .query(querySql);

    const creado = await pool
      .request()
      .input("idLaptop", sql.Int, idLaptop)
      .input("nro", sql.Int, nro)
      .input("idSede", sql.Char(2), idSede)
      .query(`SELECT * FROM V_prestamo WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro AND id_sede_laptop = @idSede`);

    res.status(201).json(mapPrestamoRow(creado.recordset[0]));
  } catch (error) {
    manejarError(res, "Error en POST /api/prestamos:", error);
  }
});

// ----- Editar / devolver préstamo (transacción distribuida nativa: V_prestamo + V_Laptop) -----
router.put("/:id", async (req, res) => {
  try {
    const idSede = resolverSede(req.body.idSede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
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
    const tablaPrestamo = `Prestamo_${idSede}`;

    const existente = await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .query(`
        SELECT fecha_devolucion, estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo, fecha_prestamo
        FROM ${tablaPrestamo}
        WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro
      `);

    if (existente.recordset.length === 0) {
      return res.status(404).json({ error: "Préstamo no encontrado" });
    }
    const anterior = existente.recordset[0];

    // Se resuelve ANTES de la transacción si, tras este cambio, la laptop
    // debe quedar Ocupado o Disponible: si el préstamo se cierra (Inactivo)
    // y no queda ningún otro préstamo Activo para esa laptop, pasa a
    // Disponible; en cualquier otro caso permanece/vuelve a Ocupado.
    const otroActivo = await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .query(`
        SELECT TOP 1 1 AS existe
        FROM ${tablaPrestamo}
        WHERE id_laptop_prestamo = @idLaptop AND estado_prestamo = 'Activo' AND nro_prestamo <> @nro
      `);

    const nuevaDisponibilidad =
      estado === "Inactivo" && otroActivo.recordset.length === 0 ? "Disponible" : "Ocupado";

    // Bloque transaccional único: actualiza el préstamo y sincroniza la
    // disponibilidad de la laptop, ambos vía vista particionada.
    const querySql = idSede === "01"
      ? `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        UPDATE V_prestamo
        SET fecha_devolucion = @fechaDevolucion, estado_prestamo = @estado
        WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro AND id_sede_laptop = @idSede;

        UPDATE V_Laptop
        SET disponibilidad = @disponibilidad
        WHERE id_laptop = @idLaptop AND id_sede_laptop = @idSede;

        COMMIT TRANSACTION;
      `
      : `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        UPDATE V_prestamo
        SET fecha_devolucion = @fechaDevolucion, estado_prestamo = @estado
        WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro AND id_sede_laptop = @idSede;

        UPDATE V_Laptop
        SET disponibilidad = @disponibilidad
        WHERE id_laptop = @idLaptop AND id_sede_laptop = @idSede;

        COMMIT TRANSACTION;
      `;

    await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .input("idSede", sql.Char(2), idSede)
      .input("fechaDevolucion", sql.Date, fechaDevolucion || null)
      .input("estado", sql.VarChar, estado)
      .input("disponibilidad", sql.VarChar, nuevaDisponibilidad)
      .query(querySql);

    res.json(
      mapPrestamoRow({
        id_laptop_prestamo: parsed.idLaptop,
        nro_prestamo: parsed.nro,
        id_sede_laptop: idSede,
        fecha_prestamo: anterior.fecha_prestamo,
        fecha_devolucion: fechaDevolucion || null,
        estado_prestamo: estado,
        codigo_unico_estudiante: anterior.codigo_unico_estudiante,
        cedula_encargado_prestamo: anterior.cedula_encargado_prestamo,
      })
    );
  } catch (error) {
    manejarError(res, "Error en PUT /api/prestamos/:id:", error);
  }
});

// ----- Eliminar préstamo (solo si no está Activo) -----
// Se mantiene fuera del alcance de la transacción distribuida, según lo solicitado.
router.delete("/:id", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const parsed = parsearId(req.params.id);
    if (!parsed) {
      return res.status(400).json({ error: "Id de préstamo inválido" });
    }

    const pool = await getPoolForSede(idSede);
    const poolOrellana = await getPoolForSede("01");
    const tablaPrestamo = `Prestamo_${idSede}`;

    const existente = await pool
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .query(`SELECT estado_prestamo FROM ${tablaPrestamo} WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro`);

    if (existente.recordset.length === 0) {
      return res.status(404).json({ error: "Préstamo no encontrado" });
    }
    if (existente.recordset[0].estado_prestamo === "Activo") {
      return res.status(400).json({ error: "No se puede eliminar un préstamo Activo." });
    }

    await poolOrellana
      .request()
      .input("idLaptop", sql.Int, parsed.idLaptop)
      .input("nro", sql.Int, parsed.nro)
      .input("idSede", sql.Char(2), idSede)
      .query(`
        SET XACT_ABORT ON;
        DELETE FROM V_prestamo WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro AND id_sede_laptop = @idSede
      `);

    res.json({ ok: true });
  } catch (error) {
    manejarError(res, "Error en DELETE /api/prestamos/:id:", error);
  }
});

// ----- Listar todos los préstamos de ambas sedes (vista particionada V_prestamo) -----
router.get("/todas", async (req, res) => {
  try {
    const pool = await getPoolForSede("01");
    const resultado = await pool.request().query(`
      SELECT id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion,
             estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo
      FROM V_prestamo
      ORDER BY id_sede_laptop, id_laptop_prestamo, nro_prestamo
    `);
    res.json(resultado.recordset.map(mapPrestamoRow));
  } catch (error) {
    manejarError(res, "Error en GET /api/prestamos/todas:", error);
  }
});

module.exports = router;