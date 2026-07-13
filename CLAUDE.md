# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Sistema de Gestión de Préstamos for EPN (Escuela Politécnica Nacional) — an academic Distributed
Databases (BDD Distribuida) project simulating two physically separate campus nodes ("sedes") that
each manage their own laptop-loan data with different levels of replication between them.

The project is being built in phases:

- **Fase 1 (current)**: Static frontend only — plain HTML/CSS/JS with mocked data, no backend, no
  database. This is the only phase with real code so far.
- **Fase 2 (not started)**: Node.js + Express backend (`backend/`), currently empty scaffolding
  (`controllers/`, `db/`, `routes/`, `services/` only contain `.gitkeep`).
- **Fase 3 (not started)**: SQL Server schema/seed scripts per node (`database/orellana/`,
  `database/elbosque/`), currently empty scaffolding.

Do not assume backend or database code exists — check the actual directory contents before
referencing files there, since the tree currently only has placeholders.

## Running the app (Fase 1)

There is no build step, package manager, or test suite yet — it's static HTML/CSS/JS.

Open `frontend/pages/login.html` directly in a browser, or serve the `frontend/` folder with a
"Live Server"-style static server so the relative paths (`../css/...`, `../js/...`,
`../assets/...`) resolve correctly.

## Core domain concept: two nodes, asymmetric data

The entire frontend logic revolves around a single idea: the app runs identically for both campus
nodes, but what each node can see/manage differs. This is simulated (Fase 1) via
`sessionStorage`, and will later be enforced by which physical SQL Server node the request hits.

Nodes are defined in `frontend/js/config.js` (`SEDES` object, ids `"01"`/`"02"`):
- `"01"` = Sede Ruben Orellana — the "principal" node with full/complete data.
- `"02"` = Sede El Bosque — partial data only.

Distribution rules (see README "Reglas de distribución" table) that all future CRUD screens must
respect:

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
   Sede state and auth flag live in `sessionStorage` (`id_sede`, `auth`, `usuario`). **Fase 2 note
   already in the code**: this will be replaced by the real response of
   `POST /api/auth/login`.
2. `frontend/js/data-mock.js` — `MOCK_DATA` keyed by sede id, plus `getMockSede(idSede)`. Stands in
   for real API responses; each sede's object has intentionally different shapes/fields
   (e.g. El Bosque's `encargados`/`estudiantes` have fewer columns, `ayudantes` is empty) to model
   the asymmetric replication above.
3. `frontend/js/layout.js` — shared app chrome, reused on every authenticated page. Call
   `renderAppLayout(activeId, { title, subtitle })` after `DOMContentLoaded` to inject the sidebar
   (into `#sidebarMount`) and topbar (into `#topbarMount`). It redirects to `login.html` if
   `isAutenticado()` is false, so this is the de-facto route guard. Nav items are declared in
   `NAV_ITEMS`; entries can carry `soloSede: "01"` to hide themselves outside that node (see the
   `ayudantes` link). Icons are inline SVG paths in the `ICONS` map, rendered via `svgIcon(name)`.
4. Per-page script (e.g. `dashboard.js`) — calls `renderAppLayout`, then reads
   `getMockSede(sede.id)` and renders that page's content, applying sede-specific visibility
   (e.g. hiding the "Ayudantes" stat card and quick-access link when `sede.id !== "01"`).

`login.html`/`login.js` is the one unauthenticated page: it reads `?sede=01|02` from the query
string to decide which sede's login form to render, and on submit accepts any non-empty
credentials (Fase 1 stub), sets `auth`/`usuario`/`id_sede` in `sessionStorage`, then redirects to
`dashboard.html`. The comment in `login.js` marks exactly where the real
`POST /api/auth/login { usuario, password, id_sede }` call will go in Fase 2.

CSS is split as `base.css` (shared: topbar, sidebar, buttons, badges, footer) plus one stylesheet
per module (`login.css`, `dashboard.css`, `app-layout.css`). Follow this split when adding new
pages rather than putting everything in one file.

## Adding a new module/page

Follow the existing dashboard as the template: create `frontend/pages/<module>.html` with
`#sidebarMount`/`#topbarMount` containers, a `<module>.css`, and a `<module>.js` that calls
`renderAppLayout("<navId>", {...})` then reads `getMockSede(sede.id)` to populate the page —
applying whatever sede-specific field/row hiding the distribution-rules table above calls for.
Add the corresponding entry to `NAV_ITEMS` in `layout.js` (with `soloSede` if it's Orellana-only).
