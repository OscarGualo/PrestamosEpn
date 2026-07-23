/**
 * routes/laptops.routes.js
 * -------------------------
 * CRUD de Laptops para ambos nodos. La tabla real es Laptop_01
 * (Orellana) o Laptop_02 (El Bosque) según la sede — nunca se mezclan,
 * son bases de datos físicamente distintas.
 *
 * La sede se recibe como query param `sede` (GET/DELETE) o campo
 * `idSede` en el body (POST/PUT). Si no viene, se asume "02" para no
 * romper al frontend de El Bosque que ya estaba en producción antes de
 * que existiera este parámetro.
 */

const express = require("express");
const sql = require("mssql");
const { getPoolForSede, esSedeValida } = require("../db/pools");

const router = express.Router();

function resolverSede(idSedeCrudo) {
  const idSede = idSedeCrudo || "02";
  if (!esSedeValida(idSede)) return null;
  return idSede;
}

// ----- Listar laptops de una sede -----
router.get("/", async (req, res) => {
  try {
    const idSede = resolverSede(req.query.sede);
    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const pool = await getPoolForSede(idSede);
    const tabla = `Laptop_${idSede}`;

    const resultado = await pool.request().query(`
      SELECT
        id_laptop,
        marca,
        modelo,
        memoria_ram,
        procesador,
        disponibilidad,
        estado_fisico,
        id_sede_laptop
      FROM ${tabla}
    `);

    res.json(resultado.recordset);
  } catch (error) {
    console.error("Error en GET /api/laptops:", error.message);
    res.status(500).json({ error: "Error consultando laptops", detalle: error.message });
  }
});

// ----- Crear laptop -----
router.post("/", async (req, res) => {
  try {
    const { marca, modelo, procesador, memoria_ram, estado_fisico } = req.body;
    const idSede = resolverSede(req.body.idSede);

    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    if (!marca || !modelo || !procesador || !memoria_ram || !estado_fisico) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    // Se inserta siempre a través de V_laptop (vista particionada), vía el
    // pool de Orellana: SQL Server enruta la fila a Laptop_01 o Laptop_02
    // automáticamente según el CHECK de id_sede_laptop en cada tabla base,
    // usando el Linked Server configurado entre ambos nodos.
    //
    // El cálculo del siguiente id y el INSERT se hacen en UN solo batch
    // transaccional (SET XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT). Como
    // ya se validó que MSDTC funciona entre ambos nodos, cuando la sede es
    // "02" SQL Server promueve esta transacción a distribuida (2PC) al cruzar
    // el Linked Server; para sede "01" es una transacción local. El id nuevo
    // se devuelve con un SELECT de variable al final (SQL Server prohíbe
    // OUTPUT contra una vista particionada, pero un SELECT de variable sí se
    // permite). Se conserva el reintento único ante colisión de PK (error
    // 2627) como salvaguarda de concurrencia.
    const pool = await getPoolForSede("01");

    const crearLaptop = async () => {
      const r = await pool
        .request()
        .input("marca", sql.VarChar, marca)
        .input("modelo", sql.VarChar, modelo)
        .input("procesador", sql.VarChar, procesador)
        .input("memoria_ram", sql.VarChar, memoria_ram)
        .input("estado_fisico", sql.VarChar, estado_fisico)
        .input("id_sede_laptop", sql.VarChar, idSede)
        .query(`
          SET XACT_ABORT ON;
          BEGIN TRANSACTION;

          DECLARE @nuevo INT = (SELECT ISNULL(MAX(id_laptop), 0) + 1 FROM V_laptop WHERE id_sede_laptop = @id_sede_laptop);

          INSERT INTO V_laptop (id_laptop, marca, modelo, procesador, memoria_ram, disponibilidad, estado_fisico, id_sede_laptop)
          VALUES (@nuevo, @marca, @modelo, @procesador, @memoria_ram, 'Disponible', @estado_fisico, @id_sede_laptop);

          COMMIT TRANSACTION;
          SELECT @nuevo AS id_laptop;
        `);
      return r.recordset[0].id_laptop;
    };

    let idLaptop;
    try {
      idLaptop = await crearLaptop();
    } catch (error) {
      if (error.number === 2627) {
        idLaptop = await crearLaptop();
      } else {
        throw error;
      }
    }

    res.status(201).json({
      id_laptop: idLaptop,
      marca,
      modelo,
      procesador,
      memoria_ram,
      disponibilidad: "Disponible",
      estado_fisico,
      id_sede_laptop: idSede,
    });
  } catch (error) {
    console.error("Error en POST /api/laptops:", error.message);
    res.status(500).json({ error: "Error creando laptop", detalle: error.message });
  }
});

// ----- Editar laptop -----
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { marca, modelo, procesador, memoria_ram, estado_fisico } = req.body;
    const idSede = resolverSede(req.body.idSede);

    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    if (!marca || !modelo || !procesador || !memoria_ram || !estado_fisico) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    // Se modifica vía V_laptop dentro de una transacción distribuida nativa
    // (SET XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT), siempre por el pool
    // de Orellana: SQL Server enruta el UPDATE al fragmento físico correcto y,
    // cuando la sede es "02", promueve la transacción a distribuida (2PC) al
    // cruzar el Linked Server. Primero se lee la fila (existencia +
    // disponibilidad actual, que este formulario no edita) porque no se puede
    // usar OUTPUT contra una vista particionada.
    const pool = await getPoolForSede("01");

    const existente = await pool
      .request()
      .input("id", sql.Int, id)
      .input("id_sede_laptop", sql.VarChar, idSede)
      .query(`SELECT disponibilidad FROM V_laptop WHERE id_laptop = @id AND id_sede_laptop = @id_sede_laptop`);

    if (existente.recordset.length === 0) {
      return res.status(404).json({ error: "Laptop no encontrada" });
    }

    // disponibilidad no se toca aquí: no es editable desde este formulario,
    // la controla el flujo de préstamos.
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("id_sede_laptop", sql.VarChar, idSede)
      .input("marca", sql.VarChar, marca)
      .input("modelo", sql.VarChar, modelo)
      .input("procesador", sql.VarChar, procesador)
      .input("memoria_ram", sql.VarChar, memoria_ram)
      .input("estado_fisico", sql.VarChar, estado_fisico)
      .query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        UPDATE V_laptop
        SET marca = @marca, modelo = @modelo, procesador = @procesador,
            memoria_ram = @memoria_ram, estado_fisico = @estado_fisico
        WHERE id_laptop = @id AND id_sede_laptop = @id_sede_laptop;

        COMMIT TRANSACTION;
      `);

    res.json({
      id_laptop: Number(id),
      marca,
      modelo,
      procesador,
      memoria_ram,
      disponibilidad: existente.recordset[0].disponibilidad,
      estado_fisico,
      id_sede_laptop: idSede,
    });
  } catch (error) {
    console.error("Error en PUT /api/laptops/:id:", error.message);
    res.status(500).json({ error: "Error actualizando laptop", detalle: error.message });
  }
});

// ----- Eliminar laptop -----
// Las validaciones (existencia, disponibilidad, historial de préstamos) se
// leen localmente contra la tabla de la sede: es el mismo dato físico y no
// hace falta cruzar el Linked Server solo para validar. El DELETE en sí va
// contra V_laptop dentro de una transacción distribuida nativa (SET
// XACT_ABORT ON; BEGIN TRANSACTION; ... COMMIT) por poolOrellana: SQL Server
// enruta al fragmento correcto y promueve a distribuida (2PC) cuando la sede
// es "02"; local para "01".
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const idSede = resolverSede(req.query.sede);

    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const pool = await getPoolForSede(idSede);
    const poolOrellana = await getPoolForSede("01");
    const tabla = `Laptop_${idSede}`;

    const laptop = await pool
      .request()
      .input("id", sql.Int, id)
      .query(`SELECT disponibilidad FROM ${tabla} WHERE id_laptop = @id`);

    if (laptop.recordset.length === 0) {
      return res.status(404).json({ error: "Laptop no encontrada" });
    }

    if (laptop.recordset[0].disponibilidad !== "Disponible") {
      return res.status(400).json({ error: "No se puede eliminar una laptop que está prestada (ocupada)." });
    }

    // Prestamo_01/02 tiene FK hacia esta tabla: cualquier préstamo en el
    // historial (activo o inactivo) bloquea el DELETE a nivel de BD con un
    // error 547 crudo. Se detecta antes para devolver un mensaje legible.
    const tablaPrestamo = `Prestamo_${idSede}`;
    const conHistorial = await pool
      .request()
      .input("id", sql.Int, id)
      .query(`SELECT TOP 1 1 AS existe FROM ${tablaPrestamo} WHERE id_laptop_prestamo = @id`);

    if (conHistorial.recordset.length > 0) {
      return res
        .status(400)
        .json({ error: "No se puede eliminar: esta laptop tiene préstamos registrados en su historial." });
    }

    await poolOrellana
      .request()
      .input("id", sql.Int, id)
      .input("id_sede_laptop", sql.VarChar, idSede)
      .query(`
        SET XACT_ABORT ON;
        BEGIN TRANSACTION;

        DELETE FROM V_laptop WHERE id_laptop = @id AND id_sede_laptop = @id_sede_laptop;

        COMMIT TRANSACTION;
      `);

    res.json({ ok: true });
  } catch (error) {
    console.error("Error en DELETE /api/laptops/:id:", error.message);
    res.status(500).json({ error: "Error eliminando laptop", detalle: error.message });
  }
});

// ----- Listar todas las laptops de ambas sedes (vista particionada V_laptop) -----
// V_laptop es una vista particionada distribuida en SQL Server (Linked Server
// entre Orellana y El Bosque), con CHECK en id_sede_laptop en cada tabla base
// (Laptop_01 = '01', Laptop_02 = '02') como columna de partición. Se consulta
// siempre desde poolOrellana: SQL Server resuelve la unión con El Bosque de
// forma transparente a través del Linked Server.
router.get("/todas", async (req, res) => {
  try {
    const pool = await getPoolForSede("01");
    const resultado = await pool.request().query(`
      SELECT id_laptop, marca, modelo, memoria_ram, procesador, disponibilidad, estado_fisico, id_sede_laptop
      FROM V_laptop
      ORDER BY id_sede_laptop, id_laptop
    `);
    res.json(resultado.recordset);
  } catch (error) {
    console.error("Error en GET /api/laptops/todas:", error.message);
    res.status(500).json({ error: "Error consultando laptops de todas las sedes", detalle: error.message });
  }
});

module.exports = router;
