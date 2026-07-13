/* ===========================================
   Configuración de sedes - datos simulados
   (Fase 1: sin backend. Luego esto se reemplaza
   por la respuesta real de la API /api/auth/login)
   =========================================== */

const SEDES = {
  "01": {
    id: "01",
    nombre: "Sede Ruben Orellana",
    nombreCorto: "Ruben Orellana",
    usuarioEjemplo: "jorellana",
    esPrincipal: true, // nodo con datos administrativos completos
  },
  "02": {
    id: "02",
    nombre: "Sede El Bosque",
    nombreCorto: "El Bosque",
    usuarioEjemplo: "jbosque",
    esPrincipal: false,
  },
};

function getSedeActiva() {
  const idSede = sessionStorage.getItem("id_sede") || "01";
  return SEDES[idSede];
}

function setSedeActiva(idSede) {
  sessionStorage.setItem("id_sede", idSede);
}

function getOtraSede(idSede) {
  return idSede === "01" ? SEDES["02"] : SEDES["01"];
}

function isAutenticado() {
  return sessionStorage.getItem("auth") === "true";
}

function cerrarSesion() {
  sessionStorage.removeItem("auth");
  window.location.href = "login.html";
}
