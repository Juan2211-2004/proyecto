# API Biblioteca

API REST para gestionar una biblioteca: **autores**, **libros** y **préstamos**.
Hecha con **Node.js + Express + TypeScript + MongoDB**, con arquitectura por capas
(`routes → controller → service → repository`).

- **API en producción:** `https://<tu-servicio>.onrender.com/api/v1`
- **Frontend:** `https://<tu-front>.onrender.com`

## Estructura

```
src/
├── api/v1/index.ts          # Registro de rutas: /authors, /books, /loans
├── app.ts                   # Express + middlewares (cors, helmet, compression, morgan)
├── server.ts                # Arranque: conecta a Mongo, crea índices y levanta el servidor
├── config/
│   ├── database.ts          # Conexión única a MongoDB (Singleton) + índices
│   └── env.ts               # Variables de entorno
├── modules/
│   ├── authors/             # model · repository · service · controller · routes
│   ├── books/
│   └── loans/
└── shared/
    ├── errors/AppError.ts   # Errores con código HTTP (400, 404, 409)
    ├── middlewares/         # asyncHandler y manejo centralizado de errores
    └── utils/validators.ts  # Validaciones reutilizables y paginación
```

## Instalación y ejecución

```bash
npm install
cp .env.example .env      # y completa MONGO_URI con tu cadena de MongoDB Atlas
npm run dev               # desarrollo (http://localhost:3000)
npm run build             # compila a /build
npm start                 # ejecuta la versión compilada
```

Comprobar que está arriba: `GET /health` → `{ "status": "ok", "uptime": ... }`

## Endpoints

Base: `/api/v1`

| Método | Ruta | Descripción |
| ------ | ---- | ----------- |
| POST | `/authors` | Crear autor |
| GET | `/authors` | Listar autores |
| GET | `/authors/:id` | Consultar autor |
| GET | `/authors/:id/books` | Libros de un autor *(extra)* |
| PUT | `/authors/:id` | Actualizar autor |
| DELETE | `/authors/:id` | Eliminar autor |
| POST | `/books` | Crear libro |
| GET | `/books` | Listar libros (`?available=true`, `?authorId=`) |
| GET | `/books/:id` | Consultar libro |
| PUT | `/books/:id` | Actualizar libro |
| DELETE | `/books/:id` | Eliminar libro |
| POST | `/loans` | Registrar préstamo |
| GET | `/loans` | Listar préstamos (`?returned=false`, `?bookId=`) |
| GET | `/loans/active` | Préstamos activos *(extra)* |
| GET | `/loans/:id` | Consultar préstamo |
| PUT | `/loans/:id` | Actualizar / devolver préstamo |
| DELETE | `/loans/:id` | Eliminar préstamo |

Todos los listados aceptan paginación `?page=1&limit=10` *(extra)* y devuelven el
total de registros en la cabecera `X-Total-Count`.

### Ejemplos

```bash
# Crear autor
curl -X POST http://localhost:3000/api/v1/authors \
  -H "Content-Type: application/json" \
  -d '{"name":"Gabriel García Márquez","nationality":"Colombiana","birthYear":1927}'

# Crear libro (usa el _id del autor)
curl -X POST http://localhost:3000/api/v1/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Cien años de soledad","isbn":"978-0307474728","authorId":"<ID_AUTOR>","year":1967}'

# Prestar libro
curl -X POST http://localhost:3000/api/v1/loans \
  -H "Content-Type: application/json" \
  -d '{"bookId":"<ID_LIBRO>","userName":"Juan Daniel","loanDate":"2026-12-01"}'

# Devolver libro
curl -X PUT http://localhost:3000/api/v1/loans/<ID_PRESTAMO> \
  -H "Content-Type: application/json" \
  -d '{"returned":true}'
```

Pruebas completas en `requests.http` (extensión REST Client de VS Code) y en
`biblioteca.postman_collection.json` (Postman → Import). En Postman, los `_id` se
guardan solos en variables al crear cada registro.

## Modelo de datos (MongoDB)

| Colección | Campos | Relación |
| --------- | ------ | -------- |
| `authors` | name, nationality, birthYear?, createdAt, updatedAt | — |
| `books` | title, isbn (único), authorId, year?, available, createdAt, updatedAt | `authorId` → `authors._id` |
| `loans` | bookId, userName, loanDate, returnDate?, returned, createdAt, updatedAt | `bookId` → `books._id` |

Índices creados al iniciar: `books.isbn` (único), `books.authorId` y `loans.{bookId, returned}`.

## Validaciones y reglas de negocio

- Campos obligatorios, tipos e ids válidos se validan en la capa de servicio → **400**.
- No existe el recurso → **404**. Ruta inexistente → **404**.
- `authorId` y `bookId` deben existir → **404** si no.
- ISBN repetido → **409**.
- **Autores:** no se puede eliminar un autor con libros asociados → **409**.
- **Libros:** solo se presta si `available: true`; al prestarlo pasa a `available: false`.
  La reserva es atómica (`findOneAndUpdate` con filtro `available: true`), así dos
  préstamos simultáneos no pueden llevarse el mismo libro.
- **Préstamos:** al enviar `returned: true` se asigna `returnDate` (la enviada o la
  fecha actual) y el libro vuelve a `available: true`. Un préstamo devuelto no se reabre.
- No se puede eliminar un libro con préstamo activo (**409**). Si se elimina un
  préstamo activo, el libro queda disponible.

Códigos usados: `200`, `201`, `204`, `400`, `404`, `409`, `500`.

## Despliegue en Render

1. Subir este repositorio a GitHub.
2. Render → **New → Web Service** → seleccionar el repo.
3. Build command: `npm install && npm run build` · Start command: `npm start`
4. Variables de entorno: `MONGO_URI` y `MONGO_DB_NAME=library`.
5. En MongoDB Atlas → **Network Access**, permitir `0.0.0.0/0` para que Render pueda conectarse.

> En el plan gratuito, Render apaga el servicio tras unos minutos sin uso; la primera
> petición después de eso tarda alrededor de 1 minuto (*cold start*).
