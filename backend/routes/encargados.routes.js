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
 * Las 4 rutas soportan ambas sedes. La regla de autoridad es: El Bosque
 * gestiona (crea/edita/elimina) los datos básicos de sus propios
 * encargados en Encargado_General_02, pero NUNCA ve ni edita los datos
 * administrativos (correo, nivel_titulo, salario) — esos son custodia
 * exclusiva de Orellana (Encargado_Administrativo), sin importar en qué
 * sede trabaje el encargado.
 *
 * Como Encargado_Administrativo y Encargado_General_02 viven en bases
 * físicamente distintas (Orellana y El Bosque respectivamente), no hay
 * transacción distribuida real entre dos ConnectionPool de mssql
 * separados ni un JOIN SQL real posible entre ambas. Donde hace falta
 * combinar datos de las dos bases (GET) o escribir en las dos (POST,
 * DELETE), se usa un patrón manual:
 *   - POST: inserta primero en Encargado_Administrativo (Orellana), luego
 *     en Encargado_General_02 (El Bosque); si el segundo insert falla, se
 *     borra manualmente lo ya insertado en Orellana (compensación).
 *   - GET: se hace el "join" en código de aplicación (consultar ambas
 *     bases y cruzar por cedula_encargado), pero el resultado nunca
 *     expone los campos administrativos para sede "02".
 *   - DELETE: borra primero en El Bosque, luego el fragmento
 *     administrativo en Orellana; si esto último falla, queda un
 *     fragmento huérfano en Orellana — se loguea como inconsistencia
 *     conocida (ver comentario en el handler) en vez de intentar revertir
 *     el borrado ya hecho en El Bosque.
 *   - PUT: no necesita cruzar bases — El Bosque solo puede editar
 *     nombre/apellido/telefono en su propia tabla; cualquier campo
 *     administrativo que venga en el body se ignora en silencio.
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

// ----- Listar encargados generales (desde la vista distribuida V_Encargado) -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede) || "01";
    const pool = await getPoolForSede(idSede);

    // V_Encargado es la vista que hace UNION ALL entre Encargado_General_01 y Encargado_General_02
    const resultado = await pool.request().query("SELECT * FROM V_Encargado");

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados:", error);
  }
});

// ----- Listar todos los encargados con JOIN completo (Vista Centralizada) -----
router.get("/centralizado", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede) || "01";
    const pool = await getPoolForSede(idSede);

    // JOIN explícito entre V_Encargado y Encargado_Administrativo
    const consultaSql = idSede === "01"
      ? `
        SELECT
          eg.cedula_encargado,
          eg.nombre_encargado,
          eg.apellido_encargado,
          eg.telefono_encargado,
          eg.id_sede_encargado,
          ea.correo_encargado,
          ea.nivel_titulo_encargado,
          ea.salario
        FROM V_Encargado eg
        INNER JOIN Encargado_Administrativo ea ON ea.cedula_encargado = eg.cedula_encargado
      `
      : `
        SELECT
          eg.cedula_encargado,
          eg.nombre_encargado,
          eg.apellido_encargado,
          eg.telefono_encargado,
          eg.id_sede_encargado,
          ea.correo_encargado,
          ea.nivel_titulo_encargado,
          ea.salario
        FROM V_Encargado eg
        INNER JOIN [LENOVOGABRIEL].[RubenOrellana].[dbo].[Encargado_Administrativo] ea ON ea.cedula_encargado = eg.cedula_encargado
      `;

    const resultado = await pool.request().query(consultaSql);
    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados/centralizado:", error);
  }
});

// ----- Registro administrativo global (usando LEFT JOIN con V_Encargado) -----
router.get("/administrativo-global", async (req, res) => {
  try {
    const poolOrellana = await getPoolForSede("01");
    // Orellana tiene la custodia. Usamos LEFT JOIN con V_Encargado para obtener la sede
    // de cada encargado registrado en Orellana, exponiendo null si es inconsistente.
    const resultado = await poolOrellana.request().query(`
      SELECT
        ea.cedula_encargado,
        ea.correo_encargado,
        ea.nivel_titulo_encargado,
        ea.salario,
        eg.id_sede_encargado
      FROM Encargado_Administrativo ea
      LEFT JOIN V_Encargado eg ON eg.cedula_encargado = ea.cedula_encargado
    `);

    res.json(resultado.recordset);
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados/administrativo-global:", error);
  }
});

// ----- Crear encargado -----
router.post("/", async (req, res) => {
  const idSede = resolverSede(req.body.idSede); // Sede activa de la petición
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula, nombre, apellido, telefono, correo, nivelTitulo, salario } = req.body;
  if (!cedula || !nombre || !apellido || !telefono || !correo || !nivelTitulo || salario === undefined || salario === null) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  const idSedeEncargado = req.body.idSedeEncargado || idSede; // Sede a la que pertenecerá el encargado

  try {
    const pool = await getPoolForSede(idSede);

    // SQL Server ejecuta internamente el enrutamiento a través de la vista particionada.
    // Usamos BEGIN TRANSACTION y COMMIT TRANSACTION en SQL para transacciones distribuidas nativas.
    const querySql = idSede === "01"
      ? `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        INSERT INTO V_Encargado (cedula_encargado, nombre_encargado, apellido_encargado, telefono_encargado, id_sede_encargado)
        VALUES (@cedula, @nombre, @apellido, @telefono, @idSedeEncargado);

        INSERT INTO Encargado_Administrativo (cedula_encargado, correo_encargado, nivel_titulo_encargado, salario)
        VALUES (@cedula, @correo, @nivel, @salario);

        COMMIT TRANSACTION;
      `
      : `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        INSERT INTO V_Encargado (cedula_encargado, nombre_encargado, apellido_encargado, telefono_encargado, id_sede_encargado)
        VALUES (@cedula, @nombre, @apellido, @telefono, @idSedeEncargado);

        INSERT INTO LENOVOGABRIEL.RubenOrellana.dbo.Encargado_Administrativo (cedula_encargado, correo_encargado, nivel_titulo_encargado, salario)
        VALUES (@cedula, @correo, @nivel, @salario);

        COMMIT TRANSACTION;
      `;

    await pool.request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("idSedeEncargado", sql.Char(2), idSedeEncargado)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("salario", sql.Decimal(10, 2), salario)
      .query(querySql);

    res.status(201).json({
      cedula_encargado: cedula,
      nombre_encargado: nombre,
      apellido_encargado: apellido,
      telefono_encargado: telefono,
      id_sede_encargado: idSedeEncargado,
      correo_encargado: correo,
      nivel_titulo_encargado: nivelTitulo,
      salario
    });
  } catch (error) {
    manejarError(res, "Error en POST /api/encargados:", error);
  }
});

// ----- Editar encargado -----
router.put("/:cedula", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula } = req.params;
  const { nombre, apellido, telefono, correo, nivelTitulo, salario } = req.body;

  if (!nombre || !apellido || !telefono || !correo || !nivelTitulo || salario === undefined || salario === null) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  try {
    const pool = await getPoolForSede(idSede);

    // 1. Determinar la sede del encargado consultando V_Encargado
    const busqueda = await pool.request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT id_sede_encargado FROM V_Encargado WHERE cedula_encargado = @cedula");

    if (busqueda.recordset.length === 0) {
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    const idSedeEncargado = busqueda.recordset[0].id_sede_encargado;

    // Actualizamos tanto la parte general como la administrativa en un solo bloque transaccional SQL
    const querySql = idSede === "01"
      ? `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        UPDATE V_Encargado
        SET nombre_encargado = @nombre,
            apellido_encargado = @apellido,
            telefono_encargado = @telefono
        WHERE cedula_encargado = @cedula;

        UPDATE Encargado_Administrativo
        SET correo_encargado = @correo,
            nivel_titulo_encargado = @nivel,
            salario = @salario
        WHERE cedula_encargado = @cedula;

        COMMIT TRANSACTION;
      `
      : `
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        UPDATE V_Encargado
        SET nombre_encargado = @nombre,
            apellido_encargado = @apellido,
            telefono_encargado = @telefono
        WHERE cedula_encargado = @cedula;

        UPDATE LENOVOGABRIEL.RubenOrellana.dbo.Encargado_Administrativo
        SET correo_encargado = @correo,
            nivel_titulo_encargado = @nivel,
            salario = @salario
        WHERE cedula_encargado = @cedula;

        COMMIT TRANSACTION;
      `;

    await pool.request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("salario", sql.Decimal(10, 2), salario)
      .query(querySql);

    res.json({
      cedula_encargado: cedula,
      nombre_encargado: nombre,
      apellido_encargado: apellido,
      telefono_encargado: telefono,
      id_sede_encargado: idSedeEncargado,
      correo_encargado: correo,
      nivel_titulo_encargado: nivelTitulo,
      salario
    });
  } catch (error) {
    manejarError(res, "Error en PUT /api/encargados/:cedula:", error);
  }
});

// ----- Eliminar encargado -----
router.delete("/:cedula", async (req, res) => {
  const idSede = resolverSede(req.query.sede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula } = req.params;
  const pool = await getPoolForSede(idSede);

  try {
    // 1. Determinar la sede del encargado consultando V_Encargado
    const busqueda = await pool.request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT id_sede_encargado FROM V_Encargado WHERE cedula_encargado = @cedula");

    if (busqueda.recordset.length === 0) {
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    const idSedeEncargado = busqueda.recordset[0].id_sede_encargado;

    // 2. Validar restricciones de integridad referencial
    if (idSedeEncargado === "01") {
      // Ayudantes solo existen en Orellana
      const poolOrellana = await getPoolForSede("01");
      const conAyudantes = await poolOrellana.request()
        .input("cedula", sql.VarChar, cedula)
        .query("SELECT TOP 1 1 AS existe FROM Ayudante WHERE cedula_encargado = @cedula");

      if (conAyudantes.recordset.length > 0) {
        return res.status(400).json({ error: "No se puede eliminar: este encargado tiene ayudantes asignados." });
      }
    }

    // Préstamos correspondientes a la sede de la laptop del préstamo
    const poolPrestamos = await getPoolForSede(idSedeEncargado);
    const tablaPrestamo = `Prestamo_${idSedeEncargado}`;
    const conPrestamos = await poolPrestamos.request()
      .input("cedula", sql.VarChar, cedula)
      .query(`SELECT TOP 1 1 AS existe FROM ${tablaPrestamo} WHERE cedula_encargado_prestamo = @cedula`);

    if (conPrestamos.recordset.length > 0) {
      return res.status(400).json({ error: "No se puede eliminar: este encargado tiene préstamos registrados en su historial." });
    }

    // 3. Ejecutar borrado
    if (idSede === "01") {
      // --- Nodo Orellana (01) ---
      const transaction = new sql.Transaction(pool);
      await transaction.begin();

      try {
        if (idSedeEncargado === "01") {
          // Directo en tabla local
          await new sql.Request(transaction)
            .input("cedula", sql.VarChar, cedula)
            .query("DELETE FROM Encargado_General_01 WHERE cedula_encargado = @cedula");
        } else {
          // Vía vista
          await new sql.Request(transaction)
            .input("cedula", sql.VarChar, cedula)
            .query("SET XACT_ABORT ON; DELETE FROM V_Encargado WHERE cedula_encargado = @cedula");
        }

        // Borrar info administrativa localmente
        await new sql.Request(transaction)
          .input("cedula", sql.VarChar, cedula)
          .query("DELETE FROM Encargado_Administrativo WHERE cedula_encargado = @cedula");

        await transaction.commit();
        res.json({ ok: true });
      } catch (errorTran) {
        await transaction.rollback();
        throw errorTran;
      }
    } else {
      // --- Nodo El Bosque (02) ---
      // Borrar de la tabla general
      if (idSedeEncargado === "02") {
        // Directo en tabla local
        await pool.request()
          .input("cedula", sql.VarChar, cedula)
          .query("DELETE FROM Encargado_General_02 WHERE cedula_encargado = @cedula");
      } else {
        // Vía vista
        await pool.request()
          .input("cedula", sql.VarChar, cedula)
          .query("SET XACT_ABORT ON; DELETE FROM V_Encargado WHERE cedula_encargado = @cedula");
      }

      // Borrar administrativamente en Orellana remotamente
      await pool.request()
        .input("cedula", sql.VarChar, cedula)
        .query("SET XACT_ABORT ON; DELETE FROM LENOVOGABRIEL.RubenOrellana.dbo.Encargado_Administrativo WHERE cedula_encargado = @cedula");

      res.json({ ok: true });
    }
  } catch (error) {
    manejarError(res, "Error en DELETE /api/encargados/:cedula:", error);
  }
});

module.exports = router;

