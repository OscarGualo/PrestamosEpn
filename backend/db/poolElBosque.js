/**
 * poolElBosque.js
 * ----------------
 * Este archivo crea UNA conexión reutilizable ("pool") hacia el
 * SQL Server de El Bosque. En vez de abrir/cerrar una conexión nueva
 * en cada consulta (lento), mantenemos este "pool" abierto y lo
 * reutilizamos en cada request que llega al servidor.
 *
 * Cualquier archivo que necesite consultar la base de El Bosque
 * hace: const pool = await getPoolElBosque();
 */

const sql = require("mssql");

const config = {
  server: process.env.DB_ELBOSQUE_HOST,
  port: parseInt(process.env.DB_ELBOSQUE_PORT, 10),
  user: process.env.DB_ELBOSQUE_USER,
  password: process.env.DB_ELBOSQUE_PASSWORD,
  database: process.env.DB_ELBOSQUE_DATABASE,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

// Variable que guarda la conexión ya abierta, para no crear una nueva cada vez
let poolPromise = null;

function getPoolElBosque() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log("✅ Pool de conexión a El Bosque listo.");
        return pool;
      })
      .catch((err) => {
        console.error("❌ Error creando el pool de El Bosque:", err.message);
        poolPromise = null; // permite reintentar en la siguiente request
        throw err;
      });
  }
  return poolPromise;
}

module.exports = { getPoolElBosque };
