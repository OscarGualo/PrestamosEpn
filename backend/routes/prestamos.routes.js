/**
 * routes/prestamos.routes.js
 * -----------------------------
 * Prestamo_01/02 no tiene id propio en la BD (su PK es compuesta:
 * id_laptop_prestamo + nro_prestamo + id_sede_laptop). El frontend ya
 * usa el formato "<idLaptop>-<nroPadded3>" como id visible (mismo
 * patrón que el mock), así que estas rutas lo parsean/generan en vez
 * de introducir un id nuevo.
 *
 * Crear/cerrar un préstamo es una operación de dos tablas: además de
 * escribir en Prestamo_XX, hay que mantener Laptop_XX.disponibilidad
 * consistente (Ocupado mientras el préstamo esté Activo, Disponible
 * cuando se cierra) — todo dentro de una sola transacción.
 *
 * A diferencia de Encargado/Estudiante, Prestamo es 100% local a cada
 * sede — no hay ninguna excepción de centralización: cada nodo
 * almacena únicamente los préstamos de sus propias laptops, y sus 3
 * relaciones (Laptop, Estudiante, Encargado) ya existen localmente en
 * ambos nodos. Por eso las 4 rutas usan un solo pool
 * (getPoolForSede(idSede)) y arman los nombres de tabla dinámicamente
 * (Laptop_${idSede}, Prestamo_${idSede}, Encargado_General_${idSede} —
 * mismo truco que ya usa laptops.routes.js), sin cruzar nunca al otro
 * nodo. Estudiante_General no lleva sufijo de sede (existe con ese
 * mismo nombre en ambas bases), así que no necesita esta plantilla.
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

// ----- Crear préstamo (transacción: Prestamo_01 + Laptop_01.disponibilidad) -----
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

    // El préstamo se inserta siempre vía V_prestamo (vista particionada), a
    // través de poolOrellana: SQL Server enruta la fila a Prestamo_01 o
    // Prestamo_02 automáticamente según el CHECK de id_sede_laptop, usando el
    // Linked Server configurado entre ambos nodos (mismo patrón ya validado
    // en laptops.routes.js: sin OUTPUT contra la vista particionada, con
    // SET XACT_ABORT ON antes de escribir a través del Linked Server, y sin
    // transacción explícita para no arriesgar una promoción a MSDTC).
    //
    // Como esa escritura y la actualización de disponibilidad de la laptop
    // (que sigue siendo local a la sede, sin pasar por ninguna vista) ya no
    // pueden compartir una transacción real, se marca la laptop Ocupada
    // PRIMERO (con un UPDATE atómico condicionado a que siga Disponible, que
    // además cumple el rol de re-chequeo de concurrencia que antes hacía el
    // WITH (UPDLOCK, HOLDLOCK)); si luego el insert del préstamo falla, se
    // compensa revirtiendo la laptop a Disponible.
    const poolOrellana = await getPoolForSede("01");

    const bloqueo = await pool
      .request()
      .input("id", sql.Int, idLaptop)
      .query(`UPDATE ${tablaLaptop} SET disponibilidad = 'Ocupado' WHERE id_laptop = @id AND disponibilidad = 'Disponible'`);

    if (bloqueo.rowsAffected[0] === 0) {
      return res.status(400).json({ error: "La laptop seleccionada no está disponible." });
    }

    const calcularSiguienteNro = async () => {
      const r = await poolOrellana
        .request()
        .input("idLaptop", sql.Int, idLaptop)
        .input("idSede", sql.Char(2), idSede)
        .query(`
          SELECT ISNULL(MAX(nro_prestamo), 0) + 1 AS siguiente
          FROM V_prestamo
          WHERE id_laptop_prestamo = @idLaptop AND id_sede_laptop = @idSede
        `);
      return r.recordset[0].siguiente;
    };

    const insertarPrestamo = (nro) =>
      poolOrellana
        .request()
        .input("idLaptop", sql.Int, idLaptop)
        .input("nro", sql.Int, nro)
        .input("idSede", sql.Char(2), idSede)
        .input("fechaPrestamo", sql.Date, fechaPrestamo)
        .input("fechaDevolucion", sql.Date, fechaDevolucion)
        .input("codigo", sql.VarChar, codigoEstudiante)
        .input("cedula", sql.VarChar, cedulaEncargado)
        .query(`
          SET XACT_ABORT ON;
          INSERT INTO V_prestamo (id_laptop_prestamo, nro_prestamo, id_sede_laptop, fecha_prestamo, fecha_devolucion, estado_prestamo, codigo_unico_estudiante, cedula_encargado_prestamo)
          VALUES (@idLaptop, @nro, @idSede, @fechaPrestamo, @fechaDevolucion, 'Activo', @codigo, @cedula)
        `);

    let nro = await calcularSiguienteNro();
    try {
      try {
        await insertarPrestamo(nro);
      } catch (error) {
        if (error.number === 2627) {
          nro = await calcularSiguienteNro();
          await insertarPrestamo(nro);
        } else {
          throw error;
        }
      }
    } catch (error) {
      try {
        await pool.request().input("id", sql.Int, idLaptop).query(`UPDATE ${tablaLaptop} SET disponibilidad = 'Disponible' WHERE id_laptop = @id`);
      } catch (errorCompensacion) {
        console.error(
          `❌ Inconsistencia: la laptop ${idLaptop} (sede ${idSede}) quedó Ocupado sin préstamo asociado tras un fallo de compensación:`,
          errorCompensacion.message
        );
      }
      throw error;
    }

    const creado = await poolOrellana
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

// ----- Editar / devolver préstamo -----
// El UPDATE del préstamo va siempre contra V_prestamo (vía poolOrellana), la
// misma vista particionada que usa el POST: SQL Server lo enruta al
// fragmento correcto (Prestamo_01 o Prestamo_02) solo, sin que la app tenga
// que decidirlo. Mismas reglas ya validadas para DML contra la vista: sin
// OUTPUT y con SET XACT_ABORT ON antes de cruzar el Linked Server.
//
// La actualización de Laptop_${idSede}.disponibilidad sigue siendo una
// escritura local (no pasa por ninguna vista), así que ya no puede compartir
// una transacción real con el UPDATE del préstamo cuando la sede es "02"
// (conexiones distintas). Para evitar el riesgo de doble préstamo, el
// préstamo se actualiza PRIMERO y la laptop DESPUÉS; si la actualización de
// la laptop falla, se compensa revirtiendo el préstamo a sus valores
// anteriores (mismo patrón de compensación que ya usa el POST).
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
    const poolOrellana = await getPoolForSede("01");
    const tablaLaptop = `Laptop_${idSede}`;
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

    const actualizarPrestamo = (fecha, est) =>
      poolOrellana
        .request()
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .input("nro", sql.Int, parsed.nro)
        .input("idSede", sql.Char(2), idSede)
        .input("fechaDevolucion", sql.Date, fecha)
        .input("estado", sql.VarChar, est)
        .query(`
          SET XACT_ABORT ON;
          UPDATE V_prestamo
          SET fecha_devolucion = @fechaDevolucion, estado_prestamo = @estado
          WHERE id_laptop_prestamo = @idLaptop AND nro_prestamo = @nro AND id_sede_laptop = @idSede
        `);

    await actualizarPrestamo(fechaDevolucion || null, estado);

    try {
      const quedaOcupada = await pool
        .request()
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .query(`SELECT TOP 1 1 AS existe FROM ${tablaPrestamo} WHERE id_laptop_prestamo = @idLaptop AND estado_prestamo = 'Activo'`);

      await pool
        .request()
        .input("idLaptop", sql.Int, parsed.idLaptop)
        .input("disponibilidad", sql.VarChar, quedaOcupada.recordset.length > 0 ? "Ocupado" : "Disponible")
        .query(`UPDATE ${tablaLaptop} SET disponibilidad = @disponibilidad WHERE id_laptop = @idLaptop`);
    } catch (error) {
      try {
        await actualizarPrestamo(anterior.fecha_devolucion, anterior.estado_prestamo);
      } catch (errorCompensacion) {
        console.error(
          `❌ Inconsistencia: el préstamo ${parsed.idLaptop}-${parsed.nro} (sede ${idSede}) quedó actualizado pero la laptop no se pudo sincronizar, y tampoco se pudo revertir el préstamo:`,
          errorCompensacion.message
        );
        return manejarError(res, "Error en PUT /api/prestamos/:id (laptop, sin revertir):", error);
      }
      return manejarError(res, "Error en PUT /api/prestamos/:id (laptop, ya revertido):", error);
    }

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
// La verificación de existencia/estado sigue siendo una lectura local (mismo
// dato físico, sin costo de cruzar el Linked Server para una simple
// validación). El DELETE en sí va contra V_prestamo vía poolOrellana, para
// que SQL Server lo enrute al fragmento correcto — mismas reglas que el
// resto de escrituras contra la vista (sin OUTPUT, SET XACT_ABORT ON).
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
// V_prestamo es una vista particionada distribuida en SQL Server (Linked
// Server entre Orellana y El Bosque), análoga a V_laptop. Se consulta
// siempre desde poolOrellana: SQL Server resuelve la unión con El Bosque de
// forma transparente a través del Linked Server.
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
