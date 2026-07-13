/* ===========================================
   api.js
   ------
   Funciones que llaman al backend Express real (fetch),
   en vez de leer datos quemados de data-mock.js.

   Por ahora solo El Bosque tiene backend/BD real listos.
   Los demás módulos (Encargados, Ayudantes, Estudiantes,
   Préstamos) se agregan siguiendo el mismo patrón cuando
   el backend tenga esos endpoints listos.
   =========================================== */

const API_BASE_URL = "http://localhost:3000/api";

// Adapta los nombres de columna de SQL Server (snake_case) a los
// nombres que ya usa el resto del frontend (camelCase), y normaliza
// disponibilidad (la BD guarda "Ocupado", el frontend espera "Ocupada").
function mapLaptopRow(row) {
  return {
    id: String(row.id_laptop),
    marca: row.marca,
    modelo: row.modelo,
    ram: row.memoria_ram,
    procesador: row.procesador,
    disponibilidad: row.disponibilidad === "Disponible" ? "Disponible" : "Ocupada",
    estado: row.estado_fisico,
  };
}

async function leerError(respuesta) {
  const cuerpo = await respuesta.json().catch(() => ({}));
  return cuerpo.error || `Error del servidor: ${respuesta.status}`;
}

/**
 * Obtiene las laptops del nodo activo desde el backend real.
 * Reemplaza a: getMockSede(sede.id).laptops
 */
async function fetchLaptops() {
  const respuesta = await fetch(`${API_BASE_URL}/laptops`);

  if (!respuesta.ok) {
    throw new Error(`Error del servidor: ${respuesta.status}`);
  }

  const datos = await respuesta.json();
  return datos.map(mapLaptopRow);
}

/**
 * Crea una laptop en el backend real (El Bosque).
 * disponibilidad e id_laptop los asigna el backend.
 */
async function createLaptop({ marca, modelo, procesador, ram, estado }) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ marca, modelo, procesador, memoria_ram: ram, estado_fisico: estado }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapLaptopRow(await respuesta.json());
}

/**
 * Actualiza una laptop existente en el backend real (El Bosque).
 * No permite cambiar disponibilidad desde aquí (la controla el flujo de préstamos).
 */
async function updateLaptop(id, { marca, modelo, procesador, ram, estado }) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ marca, modelo, procesador, memoria_ram: ram, estado_fisico: estado }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapLaptopRow(await respuesta.json());
}

/**
 * Elimina una laptop del backend real (El Bosque).
 * El backend rechaza el borrado si la laptop está prestada (ocupada).
 */
async function deleteLaptop(id) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops/${id}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}
