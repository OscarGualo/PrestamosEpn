/**
 * pools.js
 * --------
 * Punto único para resolver "a qué nodo (sede) le hablo": dado un
 * id_sede ya validado ("01" o "02"), devuelve el pool de conexión
 * correspondiente. Evita repetir el switch en cada archivo de rutas.
 */

const { getPoolOrellana } = require("./poolOrellana");
const { getPoolElBosque } = require("./poolElBosque");

const SEDES_VALIDAS = ["01", "02"];

function esSedeValida(idSede) {
  return SEDES_VALIDAS.includes(idSede);
}

function getPoolForSede(idSede) {
  if (idSede === "01") return getPoolOrellana();
  if (idSede === "02") return getPoolElBosque();
  throw new Error(`Sede inválida: ${idSede}`);
}

module.exports = { getPoolForSede, esSedeValida, SEDES_VALIDAS };
