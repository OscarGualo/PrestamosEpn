/**
 * server.js
 * ---------
 * Este es el punto de entrada del backend. Al correr "npm start" o
 * "npm run dev", este archivo es el que se ejecuta primero.
 *
 * Por ahora solo tiene UN endpoint de prueba: GET /api/laptops,
 * que consulta la tabla Laptop en la base de El Bosque y devuelve
 * los resultados como JSON. Este es el primer reemplazo real de
 * data-mock.js.
 */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const sql = require("mssql");
const { getPoolElBosque } = require("./db/poolElBosque");

const app = express();

// Middlewares base:
app.use(cors()); // permite que el frontend (abierto como archivo local) llame a este servidor
app.use(express.json()); // permite leer JSON en el body de POST/PUT

// ----- Endpoint de prueba: confirma que el servidor está vivo -----
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mensaje: "Servidor backend funcionando" });
});

// ----- Endpoint real: laptops de El Bosque -----
app.get("/api/laptops", async (req, res) => {
  try {
    const pool = await getPoolElBosque();

    // Ajustado a la tabla real de tu base El Bosque: Laptop_02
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
      FROM Laptop_02
    `);

    res.json(resultado.recordset);
  } catch (error) {
    console.error("Error en GET /api/laptops:", error.message);
    res.status(500).json({ error: "Error consultando laptops", detalle: error.message });
  }
});

// ----- Crear laptop (El Bosque) -----
app.post("/api/laptops", async (req, res) => {
  try {
    const { marca, modelo, procesador, memoria_ram, estado_fisico } = req.body;

    if (!marca || !modelo || !procesador || !memoria_ram || !estado_fisico) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolElBosque();

    // Laptop_02.id_laptop es INT NOT NULL sin IDENTITY: hay que calcular el
    // siguiente id nosotros mismos. El hint UPDLOCK, HOLDLOCK evita que dos
    // inserts simultáneos calculen el mismo MAX(id_laptop) + 1.
    const resultado = await pool
      .request()
      .input("marca", sql.VarChar, marca)
      .input("modelo", sql.VarChar, modelo)
      .input("procesador", sql.VarChar, procesador)
      .input("memoria_ram", sql.VarChar, memoria_ram)
      .input("estado_fisico", sql.VarChar, estado_fisico)
      .input("id_sede_laptop", sql.VarChar, "02")
      .query(`
        INSERT INTO Laptop_02 (id_laptop, marca, modelo, procesador, memoria_ram, disponibilidad, estado_fisico, id_sede_laptop)
        OUTPUT INSERTED.*
        SELECT ISNULL(MAX(id_laptop), 0) + 1, @marca, @modelo, @procesador, @memoria_ram, 'Disponible', @estado_fisico, @id_sede_laptop
        FROM Laptop_02 WITH (UPDLOCK, HOLDLOCK)
      `);

    res.status(201).json(resultado.recordset[0]);
  } catch (error) {
    console.error("Error en POST /api/laptops:", error.message);
    res.status(500).json({ error: "Error creando laptop", detalle: error.message });
  }
});

// ----- Editar laptop (El Bosque) -----
app.put("/api/laptops/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { marca, modelo, procesador, memoria_ram, estado_fisico } = req.body;

    if (!marca || !modelo || !procesador || !memoria_ram || !estado_fisico) {
      return res.status(400).json({ error: "Faltan campos requeridos" });
    }

    const pool = await getPoolElBosque();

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
        UPDATE Laptop_02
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

// ----- Eliminar laptop (El Bosque) -----
app.delete("/api/laptops/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await getPoolElBosque();

    const laptop = await pool
      .request()
      .input("id", sql.Int, id)
      .query("SELECT disponibilidad FROM Laptop_02 WHERE id_laptop = @id");

    if (laptop.recordset.length === 0) {
      return res.status(404).json({ error: "Laptop no encontrada" });
    }

    if (laptop.recordset[0].disponibilidad !== "Disponible") {
      return res.status(400).json({ error: "No se puede eliminar una laptop que está prestada (ocupada)." });
    }

    await pool.request().input("id", sql.Int, id).query("DELETE FROM Laptop_02 WHERE id_laptop = @id");

    res.json({ ok: true });
  } catch (error) {
    console.error("Error en DELETE /api/laptops/:id:", error.message);
    res.status(500).json({ error: "Error eliminando laptop", detalle: error.message });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`\n🚀 Servidor backend corriendo en http://localhost:${PORT}`);
  console.log(`   Prueba: http://localhost:${PORT}/api/health`);
  console.log(`   Prueba: http://localhost:${PORT}/api/laptops\n`);
});
