/**
 * server.js
 * ---------
 * Punto de entrada del backend. Al correr "npm start" o "npm run dev",
 * este archivo es el que se ejecuta primero.
 *
 * Las rutas de cada módulo viven en su propio archivo dentro de
 * routes/, montado aquí bajo su prefijo /api/<modulo>.
 */

require("dotenv").config();

const express = require("express");
const cors = require("cors");

const laptopsRouter = require("./routes/laptops.routes");
const encargadosRouter = require("./routes/encargados.routes");
const ayudantesRouter = require("./routes/ayudantes.routes");
const estudiantesRouter = require("./routes/estudiantes.routes");
const prestamosRouter = require("./routes/prestamos.routes");
const sedesRouter = require("./routes/sedes.routes");

const app = express();

// Middlewares base:
app.use(cors()); // permite que el frontend (abierto como archivo local) llame a este servidor
app.use(express.json()); // permite leer JSON en el body de POST/PUT

// ----- Endpoint de prueba: confirma que el servidor está vivo -----
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mensaje: "Servidor backend funcionando" });
});

app.use("/api/laptops", laptopsRouter);
app.use("/api/encargados", encargadosRouter);
app.use("/api/ayudantes", ayudantesRouter);
app.use("/api/estudiantes", estudiantesRouter);
app.use("/api/prestamos", prestamosRouter);
app.use("/api/sedes", sedesRouter);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`\n🚀 Servidor backend corriendo en http://localhost:${PORT}`);
  console.log(`   Prueba: http://localhost:${PORT}/api/health`);
  console.log(`   Prueba: http://localhost:${PORT}/api/laptops\n`);
});
