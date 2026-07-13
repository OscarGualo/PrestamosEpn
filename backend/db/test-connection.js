/**
 * test-connection.js
 * -------------------
 * Este archivo NO es parte del servidor final. Es solo una prueba
 * manual para confirmar que Node.js puede conectarse a cada SQL Server
 * ANTES de construir el resto del backend.
 *
 * Se ejecuta con:  npm run test-db
 */

// 1) Cargamos las variables del archivo .env dentro de process.env
require("dotenv").config();

// 2) Importamos la librería que habla con SQL Server
const sql = require("mssql");

// 3) Armamos la configuración de conexión para cada nodo,
//    leyendo los valores desde las variables de entorno (.env)
const configOrellana = {
  server: process.env.DB_ORELLANA_HOST,
  port: parseInt(process.env.DB_ORELLANA_PORT, 10),
  user: process.env.DB_ORELLANA_USER,
  password: process.env.DB_ORELLANA_PASSWORD,
  database: process.env.DB_ORELLANA_DATABASE,
  options: {
    encrypt: false, // en redes locales/LAN normalmente no se usa cifrado TLS
    trustServerCertificate: true,
  },
};

const configElBosque = {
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

// 4) Función que intenta conectar y hacer una consulta mínima de prueba
async function probarConexion(nombreNodo, config) {
  console.log(`\n--- Probando conexión a ${nombreNodo} (${config.server || "SIN CONFIGURAR"}) ---`);

  // Si faltan datos básicos (aún no tienes acceso a este nodo), lo saltamos sin error
  if (!config.server || !config.user || !config.database) {
    console.log(`⏭️  Omitido: ${nombreNodo} todavía no tiene datos completos en el .env`);
    return;
  }

  try {
    // sql.connect abre la conexión real contra SQL Server
    const pool = await sql.connect(config);

    // Hacemos una consulta trivial para confirmar que sí responde
    const resultado = await pool.request().query("SELECT GETDATE() AS fechaServidor");

    console.log(`✅ Conectado a ${nombreNodo} correctamente.`);
    console.log(`   Fecha/hora del servidor: ${resultado.recordset[0].fechaServidor}`);

    // Cerramos la conexión de esta prueba
    await pool.close();
  } catch (error) {
    console.log(`❌ Error conectando a ${nombreNodo}:`);
    console.log(`   ${error.message}`);
  }
}

// 5) Ejecutamos ambas pruebas en secuencia
async function main() {
  await probarConexion("Orellana", configOrellana);
  await probarConexion("El Bosque", configElBosque);
}

main();
