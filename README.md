# Sistema de Gestión de Préstamos - EPN (BDD Distribuida)

Proyecto de Bases de Datos Distribuidas — Nodo 01 (Ruben Orellana) / Nodo 02 (El Bosque).

## Estructura

```
sistema-prestamos-bdd/
├── frontend/           → HTML + CSS + JS puro (mockups implementados)
│   ├── assets/          logo, íconos, imágenes
│   ├── css/              base.css (compartido) + 1 css por módulo
│   ├── js/                config.js (sedes/sesión) + data-mock.js + 1 js por módulo
│   └── pages/            1 html por pantalla
│
├── backend/             → Node.js + Express (Fase 2, aún no iniciado)
│   ├── db/                conexiones mssql a los 2 nodos
│   ├── routes/             endpoints REST
│   ├── controllers/        reciben request/response
│   └── services/           lógica de "a qué nodo consultar" (transparencia)
│
├── database/             → scripts SQL de cada nodo (Fase 3)
│   ├── orellana/           schema.sql + seed.sql (nodo 01, datos completos)
│   └── elbosque/           schema.sql + seed.sql (nodo 02, datos parciales)
│
└── docs/                 → documento de diseño de la BDD (PDF entregado)
```

## Estado de avance

- [x] Estructura de carpetas
- [x] `base.css` — estilos compartidos (topbar, botones, badges, footer)
- [x] `config.js` — manejo de sede activa en sessionStorage
- [x] **Login** (`pages/login.html`) — selección/cambio de sede, formulario simulado
- [ ] Dashboard
- [ ] CRUD Laptops
- [ ] CRUD Encargados
- [ ] CRUD Ayudantes (solo visible en sede 01)
- [ ] CRUD Estudiantes (columnas reducidas en sede 02)
- [ ] CRUD Préstamos
- [ ] `data-mock.js` con datos simulados por sede
- [ ] Backend Express + conexión dual SQL Server
- [ ] Scripts SQL de cada nodo

## Cómo previsualizar (Fase 1, sin backend)

Abre `frontend/pages/login.html` directamente en el navegador, o sirve la carpeta
`frontend/` con una extensión tipo "Live Server" para que las rutas relativas
(`../css/...`, `../js/...`, `../assets/...`) funcionen correctamente.

## Reglas de distribución (referencia rápida)

| Entidad     | Regla                                                                 |
|-------------|------------------------------------------------------------------------|
| Laptop      | Local — cada sede solo ve/gestiona las suyas                          |
| Prestamo    | Local — según la sede de la laptop asociada                           |
| Encargado   | Local (básico en ambas) + admin completo solo en Orellana (01)        |
| Ayudante    | Exclusivo Orellana (01) — no existe en El Bosque                      |
| Estudiante  | Replicación parcial — completo en Orellana, básico en El Bosque       |
