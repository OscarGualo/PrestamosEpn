/**
 * poolOrellana.js
 * ----------------
 * Igual que poolElBosque.js, pero apuntando al SQL Server del nodo
 * Rubén Orellana (DB_ORELLANA_*). Ver poolElBosque.js para el detalle
 * de por qué se usa un pool memoizado en vez de abrir una conexión por
 * request.
 */

const sql = require("mssql");

const config = {
  server: process.env.DB_ORELLANA_HOST,
  port: parseInt(process.env.DB_ORELLANA_PORT, 10),
  user: process.env.DB_ORELLANA_USER,
  password: process.env.DB_ORELLANA_PASSWORD,
  database: process.env.DB_ORELLANA_DATABASE,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

let poolPromise = null;

function getPoolOrellana() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log("✅ Pool de conexión a Orellana listo.");
        return pool;
      })
      .catch((err) => {
        console.error("❌ Error creando el pool de Orellana:", err.message);
        poolPromise = null; // permite reintentar en la siguiente request
        throw err;
      });
  }
  return poolPromise;
}

module.exports = { getPoolOrellana };
