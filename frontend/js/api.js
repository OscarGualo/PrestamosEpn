/* ===========================================
   api.js
   ------
   Funciones que llaman al backend Express real (fetch),
   en vez de leer datos quemados de data-mock.js.

   Laptops tiene backend/BD real en ambos nodos (01 y 02).
   Encargados tiene backend/BD real solo en Orellana (01).
   Los demás módulos (Ayudantes, Estudiantes, Préstamos) se
   agregan siguiendo el mismo patrón cuando el backend tenga
   esos endpoints listos.
   =========================================== */

const API_BASE_URL = "http://26.68.174.234:3000/api";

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
    idSede: row.id_sede_laptop,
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
async function fetchLaptops(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(`Error del servidor: ${respuesta.status}`);
  }

  const datos = await respuesta.json();
  return datos.map(mapLaptopRow);
}

/**
 * Obtiene las laptops de AMBAS sedes combinadas, vía la vista particionada
 * V_laptop (consultada siempre a través del nodo Orellana en el backend).
 */
async function fetchLaptopsTodas() {
  const respuesta = await fetch(`${API_BASE_URL}/laptops/todas`);

  if (!respuesta.ok) {
    throw new Error(`Error del servidor: ${respuesta.status}`);
  }

  const datos = await respuesta.json();
  return datos.map(mapLaptopRow);
}

/**
 * Crea una laptop en el backend real (nodo idSede).
 * disponibilidad e id_laptop los asigna el backend.
 */
async function createLaptop({ marca, modelo, procesador, ram, estado }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ marca, modelo, procesador, memoria_ram: ram, estado_fisico: estado, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapLaptopRow(await respuesta.json());
}

/**
 * Actualiza una laptop existente en el backend real (nodo idSede).
 * No permite cambiar disponibilidad desde aquí (la controla el flujo de préstamos).
 */
async function updateLaptop(id, { marca, modelo, procesador, ram, estado }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ marca, modelo, procesador, memoria_ram: ram, estado_fisico: estado, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapLaptopRow(await respuesta.json());
}

/**
 * Elimina una laptop del backend real (nodo idSede).
 * El backend rechaza el borrado si la laptop está prestada (ocupada).
 */
async function deleteLaptop(id, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/laptops/${id}?sede=${idSede}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}

// Adapta el resultado del JOIN Encargado_General_01 + Encargado_Administrativo.
function mapEncargadoRow(row) {
  return {
    cedula: row.cedula_encargado,
    nombre: row.nombre_encargado,
    apellido: row.apellido_encargado,
    telefono: row.telefono_encargado,
    correo: row.correo_encargado,
    nivelTitulo: row.nivel_titulo_encargado,
    salario: row.salario,
    idSede: row.id_sede_encargado,
  };
}

async function fetchEncargados(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/encargados?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapEncargadoRow);
}

async function fetchEncargadosCentralizado(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/encargados/centralizado?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapEncargadoRow);
}

async function createEncargado({ cedula, nombre, apellido, telefono, correo, nivelTitulo, salario, idSedeEncargado }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/encargados`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cedula, nombre, apellido, telefono, correo, nivelTitulo, salario, idSedeEncargado, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapEncargadoRow(await respuesta.json());
}

async function updateEncargado(cedula, { nombre, apellido, telefono, correo, nivelTitulo, salario }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/encargados/${cedula}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nombre, apellido, telefono, correo, nivelTitulo, salario, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapEncargadoRow(await respuesta.json());
}

async function deleteEncargado(cedula, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/encargados/${cedula}?sede=${idSede}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}

// Adapta el registro administrativo global (Encargado_Administrativo de
// Orellana, cruzado con la sede de cada cédula). idSede puede venir null si
// la cédula no aparece en ninguna Encargado_General_XX (fragmento huérfano).
function mapEncargadoAdministrativoGlobalRow(row) {
  return {
    cedula: row.cedula_encargado,
    correo: row.correo_encargado,
    nivelTitulo: row.nivel_titulo_encargado,
    salario: row.salario,
    idSede: row.id_sede_encargado,
  };
}

async function fetchEncargadosAdministrativoGlobal() {
  const respuesta = await fetch(`${API_BASE_URL}/encargados/administrativo-global`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapEncargadoAdministrativoGlobalRow);
}

function mapAyudanteRow(row) {
  return {
    cedula: row.cedula_ayudante,
    cedulaEncargado: row.cedula_encargado,
    nombre: row.nombre_ayudante,
    apellido: row.apellido_ayudante,
    telefono: row.telefono_ayudante,
    correo: row.correo_ayudante,
    costoHora: Number(row.costo_hora),
    nivelTitulo: row.nivel_titulo_ayudante,
    idSede: row.id_sede_encargado,
  };
}

async function fetchAyudantes(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/ayudantes?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapAyudanteRow);
}

async function createAyudante({ cedula, cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/ayudantes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cedula, cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapAyudanteRow(await respuesta.json());
}

async function updateAyudante(cedula, { cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/ayudantes/${cedula}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cedulaEncargado, nombre, apellido, telefono, correo, costoHora, nivelTitulo, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapAyudanteRow(await respuesta.json());
}

async function deleteAyudante(cedula, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/ayudantes/${cedula}?sede=${idSede}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}

// Adapta el resultado del JOIN Estudiante_General + Estudiante_Confidencial.
function mapEstudianteRow(row) {
  return {
    codigo: row.codigo_unico,
    cedula: row.cedula_estudiante,
    nombre: row.nombre_estudiante,
    apellido: row.apellido_estudiante,
    correo: row.correo_institucional,
    carrera: row.carrera,
  };
}

async function fetchEstudiantes(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/estudiantes?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapEstudianteRow);
}

async function createEstudiante({ codigo, cedula, nombre, apellido, correo, carrera }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/estudiantes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codigo, cedula, nombre, apellido, correo, carrera, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapEstudianteRow(await respuesta.json());
}

async function updateEstudiante(codigo, { nombre, apellido, correo, carrera }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/estudiantes/${codigo}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nombre, apellido, correo, carrera, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapEstudianteRow(await respuesta.json());
}

async function deleteEstudiante(codigo, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/estudiantes/${codigo}?sede=${idSede}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}

// El backend ya arma el id visible como "<idLaptop>-<nroPadded3>", igual que el mock.
function mapPrestamoRow(row) {
  return {
    id: row.id,
    idLaptop: String(row.id_laptop_prestamo),
    nroPrestamo: row.nro_prestamo,
    idSedeLaptop: row.id_sede_laptop,
    codigoEstudiante: row.codigo_unico_estudiante,
    cedulaEncargado: row.cedula_encargado_prestamo,
    fechaPrestamo: row.fecha_prestamo,
    fechaDevolucion: row.fecha_devolucion,
    estado: row.estado_prestamo,
  };
}

async function fetchPrestamos(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/prestamos?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapPrestamoRow);
}

/**
 * Obtiene los préstamos de AMBAS sedes combinados, vía la vista particionada
 * V_prestamo (consultada siempre a través del nodo Orellana en el backend).
 */
async function fetchPrestamosTodas() {
  const respuesta = await fetch(`${API_BASE_URL}/prestamos/todas`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapPrestamoRow);
}

async function createPrestamo({ idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo, fechaDevolucion }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/prestamos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idLaptop, codigoEstudiante, cedulaEncargado, fechaPrestamo, fechaDevolucion, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapPrestamoRow(await respuesta.json());
}

async function updatePrestamo(id, { fechaDevolucion, estado }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/prestamos/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fechaDevolucion, estado, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapPrestamoRow(await respuesta.json());
}

async function deletePrestamo(id, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/prestamos/${id}?sede=${idSede}`, { method: "DELETE" });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }
}

// Sede existe idéntica en ambas bases (réplica unidireccional, nodo de
// gestión Rubén Orellana). GET funciona en ambos nodos; editar es
// exclusivo de Orellana. No hay create/delete: el sistema está
// fragmentado en 2 sedes físicas fijas, no filas configurables.
function mapSedeRow(row) {
  return {
    id: row.id_sede,
    nombreSede: row.nombre_sede,
    ciudad: row.ciudad,
    direccion: row.direccion,
  };
}

async function fetchSedes(idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/sedes?sede=${idSede}`);

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  const datos = await respuesta.json();
  return datos.map(mapSedeRow);
}

async function updateSede(id, { nombreSede, ciudad, direccion }, idSede) {
  const respuesta = await fetch(`${API_BASE_URL}/sedes/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nombreSede, ciudad, direccion, idSede }),
  });

  if (!respuesta.ok) {
    throw new Error(await leerError(respuesta));
  }

  return mapSedeRow(await respuesta.json());
}
