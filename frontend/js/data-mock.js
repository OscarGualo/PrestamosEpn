/* ===========================================
   Datos simulados (Fase 1) - por nodo
   Reemplazar en Fase 2 por fetch() a la API Express
   =========================================== */

const MOCK_DATA = {
  "01": {
    sedeInfo: {
      nombre: "Nodo Rubén Orellana",
      direccion: "Av. Ladrón de Guevara E11-253",
      ciudad: "Quito",
    },
    laptops: [
      { id: "01001", marca: "Dell", modelo: "XPS 9310", procesador: "Intel Core i7-8va gen", ram: "16GB", disponibilidad: "Ocupada", estado: "Bueno" },
      { id: "01002", marca: "HP", modelo: "Pavilion 15", procesador: "Intel Core i5-10ma gen", ram: "8GB", disponibilidad: "Ocupada", estado: "Regular" },
      { id: "01003", marca: "Acer", modelo: "Aspire 5", procesador: "Intel Core i5-10ma gen", ram: "12GB", disponibilidad: "Disponible", estado: "Bueno" },
    ],
    encargados: [
      { cedula: "1712345678", nombre: "Juan", apellido: "Orellana", telefono: "0991234567", correo: "jorellana@epn.edu.ec", nivelTitulo: "Cuarto nivel", salario: 1200 },
      { cedula: "1798765432", nombre: "Maria", apellido: "Torres", telefono: "0987654321", correo: "mtorres@epn.edu.ec", nivelTitulo: "Tercer nivel", salario: 950 },
    ],
    ayudantes: [
      { cedula: "1723456789", cedulaEncargado: "1712345678", nombre: "Pedro", apellido: "Lopez", telefono: "0991112233", correo: "plopez@epn.edu.ec", costoHora: 5.5, nivelTitulo: "Tercer nivel" },
      { cedula: "1734567890", cedulaEncargado: "1712345678", nombre: "Ana", apellido: "Ruiz", telefono: "0992223344", correo: "aruiz@epn.edu.ec", costoHora: 5.0, nivelTitulo: "Cuarto nivel" },
    ],
    estudiantes: [
      { codigo: "2026001", cedula: "1711122233", nombre: "Carlos", apellido: "Vega", correo: "carlos.vega@epn.edu.ec", carrera: "Ingeniería de Software" },
      { codigo: "2026002", cedula: "1722233344", nombre: "Lucia", apellido: "Mora", correo: "lucia.mora@epn.edu.ec", carrera: "Ciencias de la Computación" },
    ],
    prestamos: [
      { id: "01001-01", idLaptop: "01001", codigoEstudiante: "2026001", cedulaEncargado: "1712345678", fechaPrestamo: "2026-06-10", fechaDevolucion: null, estado: "Activo" },
      { id: "01002-01", idLaptop: "01002", codigoEstudiante: "2026002", cedulaEncargado: "1798765432", fechaPrestamo: "2026-06-20", fechaDevolucion: null, estado: "Activo" },
    ],
  },
  "02": {
    sedeInfo: {
      nombre: "Nodo El Bosque",
      direccion: "Av. El Bosque y Occidental",
      ciudad: "Quito",
    },
    laptops: [
      { id: "02001", marca: "Lenovo", modelo: "ThinkPad E14", procesador: "Intel i5-1235U", ram: "8GB", disponibilidad: "Disponible", estado: "Bueno" },
      { id: "02002", marca: "Asus", modelo: "VivoBook 15", procesador: "AMD Ryzen 7", ram: "16GB", disponibilidad: "Ocupada", estado: "Bueno" },
    ],
    encargados: [
      { cedula: "1745678901", nombre: "Sofia", apellido: "Bosque", telefono: "0993334455" },
    ],
    ayudantes: [], // exclusivo de Orellana
    estudiantes: [
      { codigo: "2026001", nombre: "Carlos", apellido: "Vega", correo: "carlos.vega@epn.edu.ec" },
      { codigo: "2026003", nombre: "Diana", apellido: "Paredes", correo: "diana.paredes@epn.edu.ec" },
    ],
    prestamos: [
      { id: "02002-01", idLaptop: "02002", codigoEstudiante: "2026003", cedulaEncargado: "1745678901", fechaPrestamo: "2026-06-15", fechaDevolucion: null, estado: "Activo" },
    ],
  },
};

function getMockSede(idSede) {
  return MOCK_DATA[idSede];
}

/* ===========================================
   Registro de sedes (Fase 1) - lista única compartida
   Representa el catálogo estructural de nodos físicos,
   replicado por igual en ambos nodos (no es dato de tenant).
   =========================================== */
const SEDES_DATA = [
  { id: "01", nombreSede: "Rubén Orellana", ciudad: "Quito", direccion: "Av. Ladrón de Guevara E11-253" },
  { id: "02", nombreSede: "El Bosque", ciudad: "Quito", direccion: "Av. Occidental y Av. Mariana de Jesús" },
];
