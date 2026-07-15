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

// ----- Listar encargados (con JOIN de las dos tablas) -----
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

      return res.json(resultado.recordset);
    }

    // ----- Sede "02" (El Bosque): join distribuido hecho en código -----
    // No hay un JOIN SQL real posible entre dos ConnectionPool distintos, así
    // que se consulta cada base por separado. La consulta a
    // Encargado_Administrativo (Orellana) existe únicamente para confirmar
    // que el fragmento administrativo existe (filtra cualquier fila huérfana
    // de Encargado_General_02, posible precisamente porque no hay FK entre
    // bases) — sus columnas (correo, nivel_titulo, salario) nunca se incluyen
    // en la respuesta: El Bosque no tiene visibilidad de esos datos.
    const poolElBosque = await getPoolForSede("02");
    const generales = await poolElBosque.request().query(`
      SELECT cedula_encargado, nombre_encargado, apellido_encargado, telefono_encargado, id_sede_encargado
      FROM Encargado_General_02
    `);

    if (generales.recordset.length === 0) {
      return res.json([]);
    }

    const poolOrellana = await getPoolForSede("01");
    const requestAdmin = poolOrellana.request();
    const placeholders = generales.recordset
      .map((fila, indice) => {
        requestAdmin.input(`cedula${indice}`, sql.VarChar, fila.cedula_encargado);
        return `@cedula${indice}`;
      })
      .join(", ");
    const administrativos = await requestAdmin.query(
      `SELECT cedula_encargado FROM Encargado_Administrativo WHERE cedula_encargado IN (${placeholders})`
    );
    const cedulasConAdmin = new Set(administrativos.recordset.map((fila) => fila.cedula_encargado));

    res.json(generales.recordset.filter((fila) => cedulasConAdmin.has(fila.cedula_encargado)));
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados:", error);
  }
});

// ----- Registro administrativo global (solo Orellana, solo lectura) -----
// Orellana tiene "custodia de datos detallados de todos los encargados" según
// el documento de diseño, pero el GET "/" normal nunca cumple ese rol del
// todo: usa INNER JOIN contra la tabla General de cada sede, así que
// cualquier fila de Encargado_Administrativo sin contraparte en ninguna
// Encargado_General_XX (p. ej. por una compensación fallida, ver DELETE de
// sede "02" más abajo) queda invisible en cualquier pantalla. Esta ruta lee
// Encargado_Administrativo directamente (sin JOIN) y determina la sede de
// cada cédula cruzando, en código, contra Encargado_General_01 (Orellana) y
// Encargado_General_02 (El Bosque) por separado — no hay un JOIN SQL real
// posible entre dos bases distintas. Si una cédula no aparece en ninguna de
// las dos, se expone id_sede_encargado: null en vez de ocultarla: ese es
// justamente el caso de inconsistencia que esta vista de auditoría existe
// para detectar.
router.get("/administrativo-global", async (req, res) => {
  try {
    const poolOrellana = await getPoolForSede("01");
    const administrativos = await poolOrellana.request().query(`
      SELECT cedula_encargado, correo_encargado, nivel_titulo_encargado, salario
      FROM Encargado_Administrativo
    `);

    if (administrativos.recordset.length === 0) {
      return res.json([]);
    }

    const generalesOrellana = await poolOrellana.request().query(`
      SELECT cedula_encargado, id_sede_encargado FROM Encargado_General_01
    `);

    const poolElBosque = await getPoolForSede("02");
    const generalesElBosque = await poolElBosque.request().query(`
      SELECT cedula_encargado, id_sede_encargado FROM Encargado_General_02
    `);

    const sedePorCedula = new Map();
    generalesOrellana.recordset.forEach((fila) => sedePorCedula.set(fila.cedula_encargado, fila.id_sede_encargado));
    generalesElBosque.recordset.forEach((fila) => sedePorCedula.set(fila.cedula_encargado, fila.id_sede_encargado));

    res.json(
      administrativos.recordset.map((fila) => ({
        cedula_encargado: fila.cedula_encargado,
        correo_encargado: fila.correo_encargado,
        nivel_titulo_encargado: fila.nivel_titulo_encargado,
        salario: fila.salario,
        id_sede_encargado: sedePorCedula.get(fila.cedula_encargado) ?? null,
      }))
    );
  } catch (error) {
    manejarError(res, "Error en GET /api/encargados/administrativo-global:", error);
  }
});

// ----- Crear encargado -----
// Sede "01" (Orellana): una sola transacción local (Administrativo + General_01).
// Sede "02" (El Bosque): dos escrituras en bases distintas, con compensación
// manual si la segunda falla (ver comentario de cabecera del archivo).
router.post("/", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula, nombre, apellido, telefono, correo, nivelTitulo, salario } = req.body;
  if (!cedula || !nombre || !apellido || !telefono || !correo || !nivelTitulo || salario === undefined || salario === null) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  if (idSede === "01") {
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
    return;
  }

  if (idSede !== "02") {
    return res.status(501).json({ error: "Este nodo todavía no tiene backend real para Encargados" });
  }

  // ----- Sede "02" (El Bosque): patrón de compensación -----
  const poolOrellana = await getPoolForSede("01");

  try {
    await poolOrellana
      .request()
      .input("cedula", sql.VarChar, cedula)
      .input("correo", sql.VarChar, correo)
      .input("nivel", sql.VarChar, nivelTitulo)
      .input("salario", sql.Decimal(10, 2), salario)
      .query(`
        INSERT INTO Encargado_Administrativo (cedula_encargado, correo_encargado, nivel_titulo_encargado, salario)
        VALUES (@cedula, @correo, @nivel, @salario)
      `);
  } catch (error) {
    return manejarError(res, "Error en POST /api/encargados (Administrativo, sede 02):", error);
  }

  try {
    const poolElBosque = await getPoolForSede("02");
    await poolElBosque
      .request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .input("idSede", sql.Char(2), idSede)
      .query(`
        INSERT INTO Encargado_General_02 (cedula_encargado, nombre_encargado, apellido_encargado, telefono_encargado, id_sede_encargado)
        VALUES (@cedula, @nombre, @apellido, @telefono, @idSede)
      `);

    res.status(201).json({ cedula_encargado: cedula, nombre_encargado: nombre, apellido_encargado: apellido, telefono_encargado: telefono, id_sede_encargado: idSede, correo_encargado: correo, nivel_titulo_encargado: nivelTitulo, salario });
  } catch (error) {
    try {
      await poolOrellana
        .request()
        .input("cedula", sql.VarChar, cedula)
        .query("DELETE FROM Encargado_Administrativo WHERE cedula_encargado = @cedula");
    } catch (errorCompensacion) {
      console.error("❌ Falló la compensación tras error en El Bosque:", errorCompensacion.message);
      return res.status(500).json({
        error:
          "Error crítico: no se pudo crear el encargado en El Bosque y tampoco se pudo deshacer el registro administrativo ya creado en Orellana. Requiere revisión manual.",
        detalle: error.message,
      });
    }
    manejarError(res, "Error en POST /api/encargados (General_02, sede 02, ya compensado):", error);
  }
});

// ----- Editar encargado -----
// Sede "01" (Orellana): transacción local (Administrativo + General_01).
// Sede "02" (El Bosque): solo nombre/apellido/telefono en Encargado_General_02
// — correo/nivelTitulo/salario que vengan en el body se ignoran en silencio,
// porque El Bosque no tiene autoridad sobre esos datos (custodia de Orellana).
router.put("/:cedula", async (req, res) => {
  const idSede = resolverSede(req.body.idSede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula } = req.params;

  if (idSede === "01") {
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
    return;
  }

  // ----- Sede "02" (El Bosque) -----
  const { nombre, apellido, telefono } = req.body;
  if (!nombre || !apellido || !telefono) {
    return res.status(400).json({ error: "Faltan campos requeridos" });
  }

  try {
    const pool = await getPoolForSede("02");
    const resultado = await pool
      .request()
      .input("cedula", sql.VarChar, cedula)
      .input("nombre", sql.VarChar, nombre)
      .input("apellido", sql.VarChar, apellido)
      .input("telefono", sql.VarChar, telefono)
      .query(`
        UPDATE Encargado_General_02
        SET nombre_encargado = @nombre, apellido_encargado = @apellido, telefono_encargado = @telefono
        WHERE cedula_encargado = @cedula
      `);

    if (resultado.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    res.json({ cedula_encargado: cedula, nombre_encargado: nombre, apellido_encargado: apellido, telefono_encargado: telefono, id_sede_encargado: idSede });
  } catch (error) {
    manejarError(res, "Error en PUT /api/encargados/:cedula (sede 02):", error);
  }
});

// ----- Eliminar encargado -----
router.delete("/:cedula", async (req, res) => {
  const idSede = resolverSede(req.query.sede);
  if (!idSede) {
    return res.status(400).json({ error: "Sede inválida" });
  }

  const { cedula } = req.params;

  if (idSede === "01") {
    try {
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
    return;
  }

  // ----- Sede "02" (El Bosque) -----
  // No se chequea la tabla Ayudante: no existe en El Bosque, y un encargado
  // de esta sede no puede tener ayudantes de todos modos (un encargado
  // trabaja en una sola sede).
  try {
    const poolElBosque = await getPoolForSede("02");

    const conPrestamos = await poolElBosque
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("SELECT TOP 1 1 AS existe FROM Prestamo_02 WHERE cedula_encargado_prestamo = @cedula");

    if (conPrestamos.recordset.length > 0) {
      return res.status(400).json({ error: "No se puede eliminar: este encargado tiene préstamos registrados en su historial." });
    }

    const resultadoGeneral = await poolElBosque
      .request()
      .input("cedula", sql.VarChar, cedula)
      .query("DELETE FROM Encargado_General_02 WHERE cedula_encargado = @cedula");

    if (resultadoGeneral.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Encargado no encontrado" });
    }

    try {
      const poolOrellana = await getPoolForSede("01");
      await poolOrellana
        .request()
        .input("cedula", sql.VarChar, cedula)
        .query("DELETE FROM Encargado_Administrativo WHERE cedula_encargado = @cedula");
    } catch (error) {
      // Limitación conocida del patrón de compensación manual: no hay
      // transacción distribuida real entre Orellana y El Bosque, así que si
      // este segundo DELETE falla después de que el primero ya se ejecutó,
      // queda un fragmento administrativo huérfano en Orellana. No se puede
      // revertir automáticamente el borrado ya hecho en El Bosque; se loguea
      // para que quede como caso de revisión manual.
      console.error(
        `❌ Inconsistencia: se borró Encargado_General_02 pero falló el borrado de Encargado_Administrativo en Orellana para cedula ${cedula}:`,
        error.message
      );
    }

    res.json({ ok: true });
  } catch (error) {
    manejarError(res, "Error en DELETE /api/encargados/:cedula (sede 02):", error);
  }
});

module.exports = router;
