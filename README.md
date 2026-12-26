# Habitum — Backend API

API REST desarrollada con **Node.js** y **Express** (ES Modules) bajo una arquitectura **MVC** (adaptada a API JSON), encargada de gestionar usuarios, autenticación y hábitos para el frontend de **Habitum**.

## Responsabilidades del backend
- Registro, inicio de sesión y gestión de sesión de usuarios con `jsonwebtoken` y `cookie-parser`.
- CRUD de hábitos y seguimiento diario consumido por el frontend de Habitum.
- Validación de payloads de entrada con `zod`.
- Control de acceso cross-domain mediante `cors` (`credentials: true`, lista blanca de orígenes y `CORS_ORIGINS`).
- Persistencia principal en **Turso (libSQL)** mediante `@libsql/client`, con puntos de entrada alternativos para desarrollo/pruebas (`MySQL` y datos locales).

## Arquitectura (MVC)
- **Routers (`routers/`)**: definen los grupos de rutas (`/usuarios`, `/habitos`) y conectan middlewares con controladores.
- **Middlewares (`middlewares/`)**: verifican autenticación/tokens, permisos y preprocesamiento de peticiones.
- **Controllers (`controllers/`)**: reciben `req`/`res`, invocan validaciones y modelos, y devuelven códigos HTTP y JSON consistentes.
- **Validaciones (`validaciones/`)**: esquemas y reglas con `zod` para cuerpos y parámetros.
- **Models (`models/`)**: encapsulan el acceso a datos y consultas SQL/persistencia.
- **Entrypoints (`server-tursoBd.js`, `servidorH.js`, `config.js`)**: inicializan Express, CORS, cookies y el puerto (`process.env.PORT`).

## Estructura del repositorio
```text
├── controllers/          # Lógica HTTP y orquestación
├── datosHabitos/         # Datos base o semillas de apoyo
├── middlewares/          # Auth y filtros de petición
├── models/               # Acceso a Turso (libSQL) / persistencia
├── routers/              # Definición de rutas de la API
├── validaciones/         # Esquemas de validación (Zod)
├── config.js             # Configuración de entorno y constantes
├── server-tursoBd.js     # Entrada principal para producción (Turso)
├── server-with-mySql.js  # Variante con MySQL
├── server-with-local.js  # Variante local
├── servidorH.js          # Arranque/composición de la app Express
└── pruebas.http          # Colección de peticiones para REST Client
