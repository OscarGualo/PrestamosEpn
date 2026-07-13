document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const idSede = params.get("sede") === "02" ? "02" : "01";
  const sede = SEDES[idSede];
  const otraSede = getOtraSede(idSede);

  // Pintar textos dependientes de la sede
  document.getElementById("topbarSede").textContent = sede.nombre;
  document.getElementById("loginTitle").textContent = sede.nombre;
  document.getElementById("userInput").placeholder = `ej. ${sede.usuarioEjemplo}`;
  document.getElementById("switchSedeBtn").textContent = `Ir a Sede ${otraSede.nombreCorto}`;

  document.getElementById("switchSedeBtn").addEventListener("click", () => {
    window.location.href = `login.html?sede=${otraSede.id}`;
  });

  document.getElementById("topSwitchSedeBtn").addEventListener("click", () => {
    window.location.href = `login.html?sede=${otraSede.id}`;
  });

  // Mostrar/ocultar contraseña
  const pwdInput = document.getElementById("pwdInput");
  const toggleBtn = document.getElementById("togglePwd");
  const eyeOpen = document.getElementById("eyeOpen");
  const eyeClosed = document.getElementById("eyeClosed");

  toggleBtn.addEventListener("click", () => {
    const isPassword = pwdInput.type === "password";
    pwdInput.type = isPassword ? "text" : "password";
    eyeOpen.style.display = isPassword ? "none" : "block";
    eyeClosed.style.display = isPassword ? "block" : "none";
  });

  // Envío del formulario (simulado - Fase 1)
  const form = document.getElementById("loginForm");
  const errorBox = document.getElementById("formError");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("userInput").value.trim();
    const pwd = pwdInput.value.trim();

    if (!user || !pwd) {
      errorBox.textContent = "Ingrese usuario y contraseña para continuar.";
      errorBox.classList.add("visible");
      return;
    }

    // Fase 1: cualquier credencial no vacía autentica (datos simulados).
    // Fase 2: aquí irá el fetch a POST /api/auth/login { usuario, password, id_sede }
    errorBox.classList.remove("visible");
    setSedeActiva(idSede);
    sessionStorage.setItem("auth", "true");
    sessionStorage.setItem("usuario", user);
    window.location.href = "dashboard.html";
  });
});
