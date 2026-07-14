# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Sistema de Gestión de Préstamos for EPN (Escuela Politécnica Nacional) — an academic Distributed
Databases (BDD Distribuida) project simulating two physically separate campus nodes ("sedes") that
each manage their own laptop-loan data with different levels of replication between them.

Actual state of the three phases (verify against the code before trusting the phase labels below —
they move fast and the SQL/README files lag behind what's really implemented):

- **Fase 1 (frontend)**: Complete for all six modules — Dashboard, Laptops, Encargados, Ayudantes,
  Estudiantes, Préstamos, and Sedes each have a full page set (list/crear/detalle/editar/eliminar).
  Plain HTML/CSS/JS, no framework, no build step. Still mock-data-driven (`data-mock.js`) except for
  the one real integration described below.
- **Fase 2 (backend, `backend/`)**: A real Express server exists (`backend/server.js`), but it is a
  single file with no router/controller/service layering yet — `controllers/`, `routes/`, and
  `services/` are still empty (`.gitkeep` only). It exposes a working `mssql`-backed CRUD for exactly
  one table: `GET/POST/PUT/DELETE /api/laptops` against `Laptop_02` on the **El Bosque (sede "02")**
  node only. There is no Orellana connection pool or endpoints yet — every other entity (Encargados,
  Ayudantes, Estudiantes, Préstamos, Sedes) has no backend at all.
- **Fase 3 (database, `database/orellana/`, `database/elbosque/`)**: These folders are still empty
  (`.gitkeep` only). The real, fairly complete schema DOES exist, but as **untracked loose files at
  the repo root** rather than inside `database/`: `SCRIPTELBOSQUE.txt` (El Bosque schema — this is
  what `backend/server.js` actually queries), `ScriptRUBENORELLANA.txt` (Orellana schema, vertically
  fragmented, not yet wired to any backend code), plus `SCRIPTBDCENTRALIZADA.txt` and
  `Vinueza_Gualotuna_Yupanqui_Script_BDD_Proy.sql` (a non-fragmented centralized reference
  schema+seed, useful for comparison but not deployed as-is against either node). If you're asked to
  organize these, they belong in `database/elbosque/` and `database/orellana/` respectively.

Before referencing a file in `backend/` or `database/`, check it actually exists — scaffolding
folders (`controllers/`, `routes/`, `services/`, `database/orellana/`, `database/elbosque/`) still
contain nothing but `.gitkeep`.

There are two near-duplicate root docs, `README.md` and `RD2.md`, both with a stale "Estado de
avance" checklist (everything shown unchecked despite existing) — don't treat either as a source of
truth for what's built; trust the code.

## Running the app

**Frontend** (no build step, no package manager):
Open `frontend/pages/login.html` directly in a browser, or serve the `frontend/` folder with a
"Live Server"-style static server so the relative paths (`../css/...`, `../js/...`,
`../assets/...`) resolve correctly.

**Backend**:
```
cd backend
npm install
npm run dev        # nodemon server.js, auto-restart
npm start           # node server.js
npm run test-db      # node db/test-connection.js — sanity-checks both DB connections and exits
```
Requires a `backend/.env` (gitignored, not committed — no `.env.example` ships in the repo despite
README/RD2 instructions assuming one) with:
```
PORT
DB_ORELLANA_HOST DB_ORELLANA_PORT DB_ORELLANA_USER DB_ORELLANA_PASSWORD DB_ORELLANA_DATABASE
DB_ELBOSQUE_HOST DB_ELBOSQUE_PORT DB_ELBOSQUE_USER DB_ELBOSQUE_PASSWORD DB_ELBOSQUE_DATABASE
```
Both configs assume a local/LAN SQL Server (`encrypt: false, trustServerCertificate: true`). Server
listens on `PORT` (default 3000). The frontend must be served/opened separately alongside the
running backend — `frontend/js/api.js` hardcodes `http://localhost:3000/api` as its base URL, and
CORS is enabled in `server.js` to allow this.

No automated tests exist anywhere in the repo (backend or frontend).

## Core domain concept: two nodes, asymmetric data

The entire frontend logic revolves around a single idea: the app runs identically for both campus
nodes, but what each node can see/manage differs. This is simulated via `sessionStorage` and mock
data for most entities; for Laptops on the El Bosque node specifically, it's now enforced for real
by which physical SQL Server node the request hits.

Nodes are defined in `frontend/js/config.js` (`SEDES` object, ids `"01"`/`"02"`):
- `"01"` = Sede Ruben Orellana — the "principal" node (`esPrincipal: true`) with full/complete data.
- `"02"` = Sede El Bosque — partial data only.

Distribution rules that all CRUD screens (and eventually all backend endpoints) must respect:

| Entity      | Rule                                                                    |
|-------------|--------------------------------------------------------------------------|
| Laptop      | Local — each sede only sees/manages its own                             |
| Prestamo    | Local — determined by the sede of the associated laptop                 |
| Encargado   | Local (basic in both) + full admin fields only in Orellana (01)         |
| Ayudante    | Exclusive to Orellana (01) — does not exist in El Bosque                |
| Estudiante  | Partial replication — full record in Orellana, reduced columns in El Bosque |

When adding a new module/screen, check whether it needs to hide fields, hide entire nav items, or
filter data based on `sede.id`, following the existing patterns below.

## Frontend architecture

Plain JS, no framework, no bundler. Each page is a standalone HTML file that loads shared JS
modules via `<script>` tags (order matters — later scripts assume earlier ones already ran):

1. `frontend/js/config.js` — sede registry and session helpers. Defines `SEDES`, and
   `getSedeActiva()`, `setSedeActiva()`, `getOtraSede()`, `isAutenticado()`, `cerrarSesion()`.
   Sede state and auth flag live in `sessionStorage` (`id_sede`, `auth`, `usuario`).
2. `frontend/js/data-mock.js` — `MOCK_DATA` keyed by sede id, plus `getMockSede(idSede)`, used as
   the data source for every module except the one real integration below. Each sede's object has
   intentionally different shapes/fields (e.g. El Bosque's `encargados`/`estudiantes` have fewer
   columns, `ayudantes` is empty) to model the asymmetric replication above. Also exports
   `SEDES_DATA`, a shared sede catalog used by the Sedes module.
3. `frontend/js/api.js` — the one real fetch layer, currently Laptops-only. Exports
   `fetchLaptops()`, `createLaptop()`, `updateLaptop()`, `deleteLaptop()` against
   `http://localhost:3000/api/laptops`, plus `mapLaptopRow()` which adapts SQL Server's snake_case
   columns (`id_laptop`, `memoria_ram`, `disponibilidad: 'Ocupado'`) to the frontend's existing
   camelCase shape (`id`, `ram`, `disponibilidad: 'Ocupada'`). Only used by `laptops.js` and the
   `laptops-crear/editar/detalle/eliminar.js` pages, and only when `sede.id === "02"` — on failure
   or on sede "01" it falls back to `getMockSede()`. When wiring up a new entity's real endpoints,
   follow this same pattern (mock-first, real fetch gated on sede + graceful fallback) rather than
   ripping out the mock path.
4. `frontend/js/layout.js` — shared app chrome, reused on every authenticated page. Call
   `renderAppLayout(activeId, { title, subtitle })` after `DOMContentLoaded` to inject the sidebar
   (into `#sidebarMount`) and topbar (into `#topbarMount`). It redirects to `login.html` if
   `isAutenticado()` is false, so this is the de-facto route guard. Nav items are declared in
   `NAV_ITEMS` (dashboard, laptops, encargados, ayudantes, estudiantes, prestamos, sedes); entries
   can carry `soloSede: "01"` to hide themselves outside that node (currently just `ayudantes`).
   Icons are inline SVG paths in the `ICONS` map, rendered via `svgIcon(name)`.
5. Per-page script (e.g. `dashboard.js`, `laptops.js`) — calls `renderAppLayout`, then reads
   `getMockSede(sede.id)` (optionally overlaid with real API data, see `api.js` above) and renders
   that page's content, applying sede-specific visibility (e.g. hiding the "Ayudantes" stat card and
   quick-access link when `sede.id !== "01"`).

`login.html`/`login.js` is the one unauthenticated page: it reads `?sede=01|02` from the query
string to decide which sede's login form to render, and on submit accepts any non-empty
credentials (stub — not backed by a real `/api/auth/login` endpoint yet), sets
`auth`/`usuario`/`id_sede` in `sessionStorage`, then redirects to `dashboard.html`.

CSS is split as `base.css` (shared: topbar, sidebar, buttons, badges, footer) plus one stylesheet
per module (`login.css`, `dashboard.css`, `app-layout.css`, etc.). Follow this split when adding new
pages rather than putting everything in one file.

## Adding a new module/page

Follow the existing modules (e.g. `laptops`) as the template: create `frontend/pages/<module>.html`
(plus `-crear.html`, `-detalle.html`, `-editar.html`, `-eliminar.html` for full CRUD) with
`#sidebarMount`/`#topbarMount` containers, a `<module>.css`, and matching `.js` files that call
`renderAppLayout("<navId>", {...})` then read `getMockSede(sede.id)` to populate the page —
applying whatever sede-specific field/row hiding the distribution-rules table above calls for.
Add the corresponding entry to `NAV_ITEMS` in `layout.js` (with `soloSede` if it's Orellana-only).

## Backend architecture (`backend/`)

`server.js` is currently the entire backend: Express app with `cors()` + `express.json()`
middleware, and inline route handlers (no separate router/controller/service files are wired up
yet, even though those directories exist as scaffolding). Its `/api/laptops` handlers are the
reference pattern for adding new endpoints:

- `db/poolElBosque.js` exports `getPoolElBosque()`, a lazily-initialized, memoized `mssql`
  `ConnectionPool` singleton built from `DB_ELBOSQUE_*` env vars. There is no `poolOrellana.js` yet —
  add one following the same pattern (memoized singleton, its own env var prefix) when Orellana
  endpoints are needed.
- `id_laptop` on `Laptop_02` is a plain `INT` primary key, not `IDENTITY` — inserts compute the next
  id manually via `SELECT MAX(id_laptop)+1 ... WITH (UPDLOCK, HOLDLOCK)` to avoid races. Keep this
  locking pattern for any other table with a manually-assigned integer PK.
- `disponibilidad` is intentionally not editable via `PUT /api/laptops/:id` — it's meant to be
  controlled by the (not-yet-built) préstamo flow, and `DELETE` is blocked unless a laptop is
  currently `'Disponible'`. Preserve this invariant if you touch these handlers.
- `db/test-connection.js` is a standalone CLI sanity check (`npm run test-db`), not part of the
  running server — it attempts a connection + `SELECT GETDATE()` against both `configOrellana` and
  `configElBosque`, skipping gracefully if the relevant env vars are absent.
