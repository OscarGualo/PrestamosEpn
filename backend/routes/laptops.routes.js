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

    const pool = await getPoolForSede(idSede);
    const tabla = `Laptop_${idSede}`;

    // id_laptop es INT NOT NULL sin IDENTITY: hay que calcular el
    // siguiente id nosotros mismos. El hint UPDLOCK, HOLDLOCK evita que dos
    // inserts simultáneos calculen el mismo MAX(id_laptop) + 1.
    const resultado = await pool
      .request()
      .input("marca", sql.VarChar, marca)
      .input("modelo", sql.VarChar, modelo)
      .input("procesador", sql.VarChar, procesador)
      .input("memoria_ram", sql.VarChar, memoria_ram)
      .input("estado_fisico", sql.VarChar, estado_fisico)
      .input("id_sede_laptop", sql.VarChar, idSede)
      .query(`
        INSERT INTO ${tabla} (id_laptop, marca, modelo, procesador, memoria_ram, disponibilidad, estado_fisico, id_sede_laptop)
        OUTPUT INSERTED.*
        SELECT ISNULL(MAX(id_laptop), 0) + 1, @marca, @modelo, @procesador, @memoria_ram, 'Disponible', @estado_fisico, @id_sede_laptop
        FROM ${tabla} WITH (UPDLOCK, HOLDLOCK)
      `);

    res.status(201).json(resultado.recordset[0]);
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

    const pool = await getPoolForSede(idSede);
    const tabla = `Laptop_${idSede}`;

    // disponibilidad no se toca aquí: no es editable desde este formulario,
    // la controla el flujo de préstamos.
    const resultado = await pool
      .request()
      .input("id", sql.Int, id)
      .input("marca", sql.VarChar, marca)
      .input("modelo", sql.VarChar, modelo)
      .input("procesador", sql.VarChar, procesador)
      .input("memoria_ram", sql.VarChar, memoria_ram)
      .input("estado_fisico", sql.VarChar, estado_fisico)
      .query(`
        UPDATE ${tabla}
        SET marca = @marca, modelo = @modelo, procesador = @procesador,
            memoria_ram = @memoria_ram, estado_fisico = @estado_fisico
        OUTPUT INSERTED.*
        WHERE id_laptop = @id
      `);

    if (resultado.recordset.length === 0) {
      return res.status(404).json({ error: "Laptop no encontrada" });
    }

    res.json(resultado.recordset[0]);
  } catch (error) {
    console.error("Error en PUT /api/laptops/:id:", error.message);
    res.status(500).json({ error: "Error actualizando laptop", detalle: error.message });
  }
});

// ----- Eliminar laptop -----
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const idSede = resolverSede(req.query.sede);

    if (!idSede) {
      return res.status(400).json({ error: "Sede inválida" });
    }

    const pool = await getPoolForSede(idSede);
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

    await pool.request().input("id", sql.Int, id).query(`DELETE FROM ${tabla} WHERE id_laptop = @id`);

    res.json({ ok: true });
  } catch (error) {
    console.error("Error en DELETE /api/laptops/:id:", error.message);
    res.status(500).json({ error: "Error eliminando laptop", detalle: error.message });
  }
});

module.exports = router;
