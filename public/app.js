// =====================================================================
// CONFIGURACIÓN: el frontend lo sirve la misma API (Express), así que
// se usa una ruta relativa: funciona igual en localhost y en Render.
// =====================================================================
const API_BASE_URL = "/api/v1";

// ---------------------------------------------------------------------
// Estado en memoria
// ---------------------------------------------------------------------
const state = { authors: [], books: [], loans: [] };

const $ = (id) => document.getElementById(id);
const statusEl = $("status");
let statusTimer;

function showStatus(message, type = "info", autoHide = type === "success") {
  clearTimeout(statusTimer);
  statusEl.textContent = message;
  statusEl.className = `status status--${type}`;
  statusEl.hidden = false;
  if (autoHide) statusTimer = setTimeout(hideStatus, 3000);
}

function hideStatus() {
  statusEl.hidden = true;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value ?? "";
  return div.innerHTML;
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("es-CO", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
}

function todayISO() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------
// Cliente HTTP
// ---------------------------------------------------------------------
async function api(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!response.ok) {
    let message = `Error ${response.status}`;
    try {
      const body = await response.json();
      message = body.message || message;
    } catch (_) {
      /* respuesta sin JSON */
    }
    throw new Error(message);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

const send = (method, path, body) => api(path, { method, body: body ? JSON.stringify(body) : undefined });

// ---------------------------------------------------------------------
// Carga de datos
// ---------------------------------------------------------------------
async function loadAll() {
  const [authors, books, loans] = await Promise.all([
    api("/authors?limit=100"),
    api("/books?limit=100"),
    api("/loans?limit=100"),
  ]);
  state.authors = authors || [];
  state.books = books || [];
  state.loans = loans || [];
  renderAll();
}

async function refresh(successMessage) {
  try {
    await loadAll();
    if (successMessage) showStatus(successMessage, "success");
  } catch (error) {
    showStatus(`No se pudieron cargar los datos: ${error.message}`, "error");
  }
}

// Ejecuta una acción mostrando el error que devuelva la API (400, 404, 409...)
async function run(action, successMessage) {
  try {
    await action();
    await refresh(successMessage);
    return true;
  } catch (error) {
    showStatus(error.message, "error");
    return false;
  }
}

// ---------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------
const authorName = (id) => state.authors.find((a) => a._id === id)?.name ?? "Autor desconocido";
const bookTitle = (id) => state.books.find((b) => b._id === id)?.title ?? "Libro eliminado";

function renderAll() {
  renderAuthors();
  renderBooks();
  renderLoans();
  renderSelects();
}

function itemHtml({ id, title, meta, badge, actions, muted }) {
  return `
    <li class="item${muted ? " item--muted" : ""}" data-id="${id}">
      <div class="item__body">
        <div class="item__title">${title}</div>
        ${meta ? `<div class="item__meta">${meta}</div>` : ""}
      </div>
      ${badge || ""}
      <div class="item__actions">${actions}</div>
    </li>`;
}

const editBtn = `<button type="button" class="icon-btn" data-action="edit" title="Editar">✎</button>`;
const deleteBtn = `<button type="button" class="icon-btn icon-btn--danger" data-action="delete" title="Eliminar">✕</button>`;

function renderAuthors() {
  const list = $("authors-list");
  list.innerHTML = state.authors
    .map((a) => {
      const count = state.books.filter((b) => b.authorId === a._id).length;
      const meta = [a.nationality, a.birthYear ? `n. ${a.birthYear}` : "", `${count} libro(s)`].filter(Boolean).join(" · ");
      return itemHtml({ id: a._id, title: escapeHtml(a.name), meta: escapeHtml(meta), actions: editBtn + deleteBtn });
    })
    .join("");
  $("authors-count").textContent = state.authors.length;
  $("authors-empty").hidden = state.authors.length > 0;
}

function renderBooks() {
  const filter = $("books-filter").value;
  const books = filter === "" ? state.books : state.books.filter((b) => String(b.available) === filter);
  $("books-list").innerHTML = books
    .map((b) => {
      const meta = [authorName(b.authorId), b.year, `ISBN ${b.isbn}`].filter(Boolean).join(" · ");
      const badge = b.available
        ? `<span class="badge badge--ok">Disponible</span>`
        : `<span class="badge badge--busy">Prestado</span>`;
      return itemHtml({ id: b._id, title: escapeHtml(b.title), meta: escapeHtml(meta), badge, actions: editBtn + deleteBtn });
    })
    .join("");
  $("books-count").textContent = books.length;
  $("books-empty").hidden = books.length > 0;
  $("books-empty").textContent = state.books.length === 0 ? "No hay libros todavía." : "Ningún libro coincide con el filtro.";
}

function renderLoans() {
  const active = state.loans.filter((l) => !l.returned);
  const returned = state.loans.filter((l) => l.returned);

  $("loans-active-list").innerHTML = active
    .map((l) =>
      itemHtml({
        id: l._id,
        title: escapeHtml(bookTitle(l.bookId)),
        meta: escapeHtml(`${l.userName} · prestado el ${formatDate(l.loanDate)}`),
        actions: `<button type="button" class="btn btn--success btn--small" data-action="return">Devolver</button>` + editBtn + deleteBtn,
      })
    )
    .join("");

  $("loans-returned-list").innerHTML = returned
    .map((l) =>
      itemHtml({
        id: l._id,
        title: escapeHtml(bookTitle(l.bookId)),
        meta: escapeHtml(`${l.userName} · ${formatDate(l.loanDate)} → ${formatDate(l.returnDate)}`),
        actions: editBtn + deleteBtn,
        muted: true,
      })
    )
    .join("");

  $("loans-active-count").textContent = active.length;
  $("loans-returned-count").textContent = returned.length;
  $("loans-empty").hidden = state.loans.length > 0;
}

function renderSelects() {
  const authorSelect = $("book-author");
  const selectedAuthor = authorSelect.value;
  authorSelect.innerHTML =
    `<option value="">${state.authors.length ? "Selecciona el autor *" : "Primero crea un autor"}</option>` +
    state.authors.map((a) => `<option value="${a._id}">${escapeHtml(a.name)}</option>`).join("");
  authorSelect.value = state.authors.some((a) => a._id === selectedAuthor) ? selectedAuthor : "";

  const bookSelect = $("loan-book");
  const available = state.books.filter((b) => b.available);
  bookSelect.innerHTML =
    `<option value="">${available.length ? "Selecciona un libro disponible *" : "No hay libros disponibles"}</option>` +
    available.map((b) => `<option value="${b._id}">${escapeHtml(b.title)}</option>`).join("");
}

// ---------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("is-active", t === tab));
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `tab-${tab.dataset.tab}`));
  });
});

$("books-filter").addEventListener("change", renderBooks);

// ---------------------------------------------------------------------
// Formularios de creación
// ---------------------------------------------------------------------
const numberOrUndefined = (value) => (value === "" ? undefined : Number(value));

function handleSubmit(formId, buildRequest, successMessage) {
  const form = $(formId);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const ok = await run(buildRequest, successMessage);
    if (ok) form.reset();
    if (formId === "loan-form") $("loan-date").value = todayISO();
    button.disabled = false;
  });
}

handleSubmit(
  "author-form",
  () =>
    send("POST", "/authors", {
      name: $("author-name").value,
      nationality: $("author-nationality").value,
      birthYear: numberOrUndefined($("author-birthyear").value),
    }),
  "Autor creado"
);

handleSubmit(
  "book-form",
  () =>
    send("POST", "/books", {
      title: $("book-title").value,
      isbn: $("book-isbn").value,
      authorId: $("book-author").value,
      year: numberOrUndefined($("book-year").value),
    }),
  "Libro creado"
);

handleSubmit(
  "loan-form",
  () =>
    send("POST", "/loans", {
      bookId: $("loan-book").value,
      userName: $("loan-user").value,
      loanDate: $("loan-date").value,
    }),
  "Préstamo registrado: el libro quedó como prestado"
);

// ---------------------------------------------------------------------
// Modal de edición genérico
// ---------------------------------------------------------------------
const modal = $("edit-modal");
let onSave = null;

function openEditModal(title, fields, save) {
  $("edit-title").textContent = title;
  $("edit-fields").innerHTML = fields
    .map((f) => {
      if (f.type === "select") {
        const options = f.options
          .map((o) => `<option value="${o.value}" ${o.value === f.value ? "selected" : ""}>${escapeHtml(o.label)}</option>`)
          .join("");
        return `<label for="f-${f.name}">${f.label}</label><select id="f-${f.name}" name="${f.name}">${options}</select>`;
      }
      return `<label for="f-${f.name}">${f.label}</label>
        <input id="f-${f.name}" name="${f.name}" type="${f.type || "text"}" value="${escapeHtml(f.value ?? "")}" ${f.required ? "required" : ""} />`;
    })
    .join("");
  onSave = save;
  modal.hidden = false;
  modal.querySelector("input, select")?.focus();
}

function closeModal() {
  modal.hidden = true;
  onSave = null;
}

modal.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", closeModal));
document.addEventListener("keydown", (e) => e.key === "Escape" && !modal.hidden && closeModal());

$("edit-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!onSave) return;
  const values = Object.fromEntries(new FormData(event.target));
  const ok = await run(() => onSave(values), "Cambios guardados");
  if (ok) closeModal();
});

// ---------------------------------------------------------------------
// Acciones de las listas (editar, eliminar, devolver)
// ---------------------------------------------------------------------
function onListClick(listId, handlers) {
  $(listId).addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const item = event.target.closest(".item");
    if (!button || !item) return;
    handlers[button.dataset.action]?.(item.dataset.id);
  });
}

onListClick("authors-list", {
  edit: (id) => {
    const a = state.authors.find((x) => x._id === id);
    openEditModal(
      "Editar autor",
      [
        { name: "name", label: "Nombre", value: a.name, required: true },
        { name: "nationality", label: "Nacionalidad", value: a.nationality, required: true },
        { name: "birthYear", label: "Año de nacimiento", type: "number", value: a.birthYear },
      ],
      (v) => send("PUT", `/authors/${id}`, { name: v.name, nationality: v.nationality, birthYear: numberOrUndefined(v.birthYear) ?? null })
    );
  },
  delete: (id) => {
    if (confirm("¿Eliminar este autor?")) run(() => send("DELETE", `/authors/${id}`), "Autor eliminado");
  },
});

onListClick("books-list", {
  edit: (id) => {
    const b = state.books.find((x) => x._id === id);
    openEditModal(
      "Editar libro",
      [
        { name: "title", label: "Título", value: b.title, required: true },
        { name: "isbn", label: "ISBN", value: b.isbn, required: true },
        { name: "year", label: "Año", type: "number", value: b.year },
        { name: "authorId", label: "Autor", type: "select", value: b.authorId, options: state.authors.map((a) => ({ value: a._id, label: a.name })) },
      ],
      (v) => send("PUT", `/books/${id}`, { title: v.title, isbn: v.isbn, authorId: v.authorId, year: numberOrUndefined(v.year) ?? null })
    );
  },
  delete: (id) => {
    if (confirm("¿Eliminar este libro?")) run(() => send("DELETE", `/books/${id}`), "Libro eliminado");
  },
});

const loanHandlers = {
  return: (id) => run(() => send("PUT", `/loans/${id}`, { returned: true, returnDate: todayISO() }), "Libro devuelto: vuelve a estar disponible"),
  edit: (id) => {
    const l = state.loans.find((x) => x._id === id);
    openEditModal(
      "Editar préstamo",
      [
        { name: "userName", label: "Usuario", value: l.userName, required: true },
        { name: "loanDate", label: "Fecha de préstamo", type: "date", value: l.loanDate?.slice(0, 10), required: true },
      ],
      (v) => send("PUT", `/loans/${id}`, { userName: v.userName, loanDate: v.loanDate })
    );
  },
  delete: (id) => {
    if (confirm("¿Eliminar este préstamo?")) run(() => send("DELETE", `/loans/${id}`), "Préstamo eliminado");
  },
};
onListClick("loans-active-list", loanHandlers);
onListClick("loans-returned-list", loanHandlers);

// ---------------------------------------------------------------------
// Inicio
// ---------------------------------------------------------------------
$("loan-date").value = todayISO();
showStatus("Conectando con la API… (en Render gratis el primer acceso puede tardar hasta 1 minuto)", "info", false);
refresh().then(() => {
  if (statusEl.classList.contains("status--info")) hideStatus();
});
