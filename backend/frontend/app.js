// LeetNote frontend — vanilla JS, single render() driven by one state object.
// No build step required: open index.html (served over http) against a running LeetNotes API.
 
const root = document.getElementById("app");
 
const state = {
  view: "boot", // boot | login | register | app
  authError: null,
  authSubmitting: false,
 
  user: null,
  notes: [],
  notesLoading: false,
  notesError: false,
 
  expandedIds: new Set(),
  profileOpen: false,
 
  modal: null, // { type: 'create' | 'edit' | 'delete' | 'search', ...data }
  modalSubmitting: false,
  modalError: null,
 
  searchQuery: "",
  searchLoading: false,
  searchResults: null,
  searchError: false,
 
  prefillEmail: "",
};
 
function setState(patch) {
  Object.assign(state, patch);
  render();
}
 
// ---------- Toasts ----------
 
function showToast(type, message) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${type === "success" ? Icons.check : Icons.alert}<span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add("leaving");
    setTimeout(() => el.remove(), 200);
  }, 3200);
}
 
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
 
function friendlyError(err, fallback) {
  if (err instanceof ApiError) {
    if (err.status === 0) return "Нет соединения с сервером. Проверьте, что API запущен.";
    if (err.detail) return err.detail;
  }
  return fallback;
}
 
// ---------- Boot: check existing session ----------
 
async function boot() {
  if (!AuthApi.isAuthenticated()) {
    setState({ view: "login" });
    return;
  }
  try {
    const user = await AuthApi.me();
    setState({ view: "app", user });
    loadNotes();
  } catch (err) {
    AuthApi.logout();
    setState({ view: "login" });
  }
}
 
setUnauthorizedHandler(() => {
  AuthApi.logout();
  setState({
    view: "login",
    user: null,
    notes: [],
    modal: null,
    profileOpen: false,
    authError: null,
  });
});
 
// ---------- Auth actions ----------
 
async function handleLogin(email, password) {
  setState({ authSubmitting: true, authError: null });
  try {
    await AuthApi.login({ email, password });
    const user = await AuthApi.me();
    setState({ authSubmitting: false, view: "app", user });
    loadNotes();
  } catch (err) {
    setState({
      authSubmitting: false,
      authError: friendlyError(err, "Не удалось войти. Попробуйте ещё раз."),
    });
  }
}
 
async function handleRegister(username, email, password) {
  setState({ authSubmitting: true, authError: null });
  try {
    await AuthApi.register({ username, email, password });
    setState({ authSubmitting: false, view: "login", prefillEmail: email, authError: null });
    showToast("success", "Регистрация прошла успешно. Теперь войдите в аккаунт.");
  } catch (err) {
    setState({
      authSubmitting: false,
      authError: friendlyError(err, "Не удалось зарегистрироваться. Попробуйте ещё раз."),
    });
  }
}
 
function handleLogout() {
  AuthApi.logout();
  setState({
    view: "login",
    user: null,
    notes: [],
    expandedIds: new Set(),
    profileOpen: false,
    modal: null,
    authError: null,
  });
}
 
// ---------- Notes actions ----------
 
async function loadNotes() {
  setState({ notesLoading: true, notesError: false });
  try {
    const notes = await NotesApi.list();
    setState({ notesLoading: false, notes: Array.isArray(notes) ? notes : [] });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return; // handled globally
    setState({ notesLoading: false, notesError: true });
  }
}
 
function toggleExpand(noteId) {
  const next = new Set(state.expandedIds);
  if (next.has(noteId)) next.delete(noteId);
  else next.add(noteId);
  setState({ expandedIds: next });
}
 
async function submitCreateNote(title, note) {
  setState({ modalSubmitting: true, modalError: null });
  try {
    await NotesApi.create({ title, note });
    setState({ modalSubmitting: false, modal: null });
    showToast("success", "Заметка создана");
    loadNotes();
  } catch (err) {
    setState({ modalSubmitting: false, modalError: friendlyError(err, "Не удалось создать заметку") });
  }
}
 
async function submitEditNote(noteId, title, note) {
  setState({ modalSubmitting: true, modalError: null });
  try {
    await NotesApi.update(noteId, { title, note });
    setState({ modalSubmitting: false, modal: null });
    showToast("success", "Заметка изменена");
    loadNotes();
  } catch (err) {
    setState({ modalSubmitting: false, modalError: friendlyError(err, "Не удалось изменить заметку") });
  }
}
 
async function submitDeleteNote(noteId) {
  setState({ modalSubmitting: true, modalError: null });
  try {
    await NotesApi.remove(noteId);
    setState({ modalSubmitting: false, modal: null });
    showToast("success", "Заметка удалена");
    loadNotes();
  } catch (err) {
    setState({ modalSubmitting: false, modalError: friendlyError(err, "Не удалось удалить заметку") });
  }
}
 
async function runSearch(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    setState({ searchResults: null, searchError: false });
    return;
  }
  setState({ searchLoading: true, searchError: false });
  try {
    const results = await NotesApi.search(trimmed);
    setState({ searchLoading: false, searchResults: Array.isArray(results) ? results : [] });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      setState({ searchLoading: false, searchResults: [] });
      return;
    }
    setState({ searchLoading: false, searchError: true, searchResults: null });
  }
}
 
// ---------- Render: root dispatch ----------
 
function render() {
  if (state.view === "boot") {
    root.innerHTML = renderBoot();
    return;
  }
  if (state.view === "login" || state.view === "register") {
    root.innerHTML = renderAuthScreen();
    focusFirstField();
    return;
  }
  root.innerHTML = renderAppScreen();
}
 
function focusFirstField() {
  const input = root.querySelector(".field input");
  if (input) input.focus();
}
 
function renderBoot() {
  return `<div class="shell"><div class="app-frame" style="align-items:center;justify-content:center;">
    <div class="skeleton-bar" style="width:120px;height:12px;"></div>
  </div></div>`;
}
 
// ---------- Render: Auth ----------
 
function renderAuthScreen() {
  const isRegister = state.view === "register";
  return `
  <div class="shell">
    <div class="app-frame">
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="auth-logo">LeetNote</div>
          <div class="auth-tagline">Заметки для повседневных задач</div>
          ${state.authError ? `<div class="form-error">${escapeHtml(state.authError)}</div>` : ""}
          <form id="${isRegister ? "register-form" : "login-form"}" novalidate>
            ${
              isRegister
                ? `<div class="field">
                    <label for="reg-username">Username</label>
                    <input id="reg-username" name="username" type="text" autocomplete="username" required minlength="3" maxlength="35" />
                  </div>`
                : ""
            }
            <div class="field">
              <label for="auth-email">Email</label>
              <input id="auth-email" name="email" type="email" autocomplete="email" required value="${escapeHtml(state.prefillEmail || "")}" />
            </div>
            <div class="field">
              <label for="auth-password">Пароль</label>
              <input id="auth-password" name="password" type="password" autocomplete="${isRegister ? "new-password" : "current-password"}" required minlength="${isRegister ? 6 : 1}" ${isRegister ? 'maxlength="50"' : ""} />
            </div>
            <button type="submit" class="btn btn-primary btn-block" ${state.authSubmitting ? "disabled" : ""}>
              ${state.authSubmitting ? (isRegister ? "Регистрируем..." : "Входим...") : isRegister ? "Регистрация" : "Войти"}
            </button>
          </form>
          <div class="auth-switch">
            ${
              isRegister
                ? `Уже есть аккаунт? <button class="link-btn" data-action="go-login">Войти</button>`
                : `Нет аккаунта? <button class="link-btn" data-action="go-register">Регистрация</button>`
            }
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
 
// ---------- Render: App ----------
 
function renderAppScreen() {
  return `
  <div class="shell">
    <div class="app-frame">
      <div class="top-bar">
        <button class="user-btn" data-action="toggle-profile" aria-label="Профиль">${Icons.user}</button>
        ${state.profileOpen ? renderProfilePopup() : ""}
      </div>
      <div class="notes-wrapper">
        ${renderNotesArea()}
        ${
          !state.notesLoading && !state.notesError
            ? `<div class="notes-actions-row">
                <button class="btn" data-action="open-create">${Icons.plus}Создать заметку</button>
                <button class="btn" data-action="open-search">${Icons.search}Найти заметку</button>
              </div>`
            : ""
        }
      </div>
    </div>
  </div>
  ${state.modal ? renderModal() : ""}`;
}
 
function renderProfilePopup() {
  const u = state.user || {};
  return `
  <div class="profile-popup" data-role="profile-popup">
    <div class="profile-field">
      <span class="label">ID</span>
      <span class="value">${escapeHtml(String(u.id ?? ""))}</span>
    </div>
    <div class="profile-field">
      <span class="label">Username</span>
      <span class="value">${escapeHtml(u.username ?? "")}</span>
    </div>
    <div class="profile-field">
      <span class="label">Email</span>
      <span class="value">${escapeHtml(u.email ?? "")}</span>
    </div>
    <button class="logout-btn" data-action="logout">Logout</button>
  </div>`;
}
 
function renderNotesArea() {
  if (state.notesLoading) {
    return `<div class="notes-container">
      ${[1, 2, 3, 4].map(() => `
        <div class="skeleton-row">
          <div class="skeleton-bar" style="width:14px;height:14px;border-radius:4px;"></div>
          <div class="skeleton-bar" style="width:40%;"></div>
        </div>`).join("")}
    </div>`;
  }
 
  if (state.notesError) {
    return `<div class="state-block">
      <div class="state-icon">${Icons.alert}</div>
      <div class="state-title">Не удалось загрузить заметки</div>
      <button class="btn btn-primary" data-action="retry-notes">Повторить</button>
    </div>`;
  }
 
  if (state.notes.length === 0) {
    return `<div class="state-block">
      <div class="state-icon">${Icons.notebook}</div>
      <div class="state-title">У вас пока нет заметок</div>
      <div class="state-sub">Создайте первую заметку, чтобы начать работу.</div>
      <button class="btn btn-primary" data-action="open-create">${Icons.plus}Создать заметку</button>
    </div>`;
  }
 
  return `<div class="notes-container">
    ${state.notes.map(renderNoteRow).join("")}
  </div>`;
}
 
function renderNoteRow(n) {
  const expanded = state.expandedIds.has(n.id);
  return `
  <div class="note-row ${expanded ? "expanded" : ""}" data-note-id="${n.id}">
    <div class="note-row-main">
      <div class="note-row-left">
        <button class="chevron-btn" data-action="toggle-expand" data-note-id="${n.id}" aria-label="Развернуть заметку">${Icons.chevronRight}</button>
        <span class="note-title">${escapeHtml(n.title)}</span>
      </div>
      <div class="note-actions">
        <button class="pill-btn danger" data-action="open-delete" data-note-id="${n.id}">${Icons.trash}Удалить</button>
        <button class="pill-btn" data-action="open-edit" data-note-id="${n.id}">${Icons.pencil}Изменить</button>
      </div>
    </div>
    <div class="note-detail-wrap">
      <div class="note-detail">${escapeHtml(n.note)}</div>
    </div>
  </div>`;
}
 
// ---------- Render: Modals ----------
 
function renderModal() {
  const m = state.modal;
  if (m.type === "create") return renderFormModal({ title: "Создать заметку", submitLabel: "Создать", submittingLabel: "Создаём...", values: { title: "", note: "" } });
  if (m.type === "edit") return renderFormModal({ title: "Изменить заметку", submitLabel: "Сохранить", submittingLabel: "Сохраняем...", values: m.note, isEdit: true });
  if (m.type === "delete") return renderDeleteModal();
  if (m.type === "search") return renderSearchModal();
  return "";
}
 
function renderFormModal({ title, submitLabel, submittingLabel, values, isEdit }) {
  return `
  <div class="modal-overlay" data-action="overlay-close">
    <div class="modal-card" data-role="modal-card">
      <div class="modal-header">
        <span class="modal-title">${title}</span>
        <button class="modal-close" data-action="close-modal" aria-label="Закрыть">${Icons.x}</button>
      </div>
      ${state.modalError ? `<div class="form-error">${escapeHtml(state.modalError)}</div>` : ""}
      <form id="note-form" novalidate>
        <div class="field">
          <label for="note-title">Название</label>
          <input id="note-title" name="title" type="text" required maxlength="200" value="${escapeHtml(values.title || "")}" />
        </div>
        <div class="field">
          <label for="note-text">Текст заметки</label>
          <textarea id="note-text" name="note" required>${escapeHtml(values.note || "")}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" data-action="close-modal">Отмена</button>
          <button type="submit" class="btn btn-primary" ${state.modalSubmitting ? "disabled" : ""}>
            ${state.modalSubmitting ? submittingLabel : submitLabel}
          </button>
        </div>
      </form>
    </div>
  </div>`;
}
 
function renderDeleteModal() {
  return `
  <div class="modal-overlay" data-action="overlay-close">
    <div class="modal-card" data-role="modal-card">
      <div class="modal-header">
        <span class="modal-title">Удалить заметку?</span>
        <button class="modal-close" data-action="close-modal" aria-label="Закрыть">${Icons.x}</button>
      </div>
      ${state.modalError ? `<div class="form-error">${escapeHtml(state.modalError)}</div>` : ""}
      <div class="modal-body-text">Вы действительно хотите удалить эту заметку? Это действие нельзя отменить.</div>
      <div class="modal-actions">
        <button type="button" class="btn" data-action="close-modal">Отмена</button>
        <button type="button" class="btn btn-danger" data-action="confirm-delete" ${state.modalSubmitting ? "disabled" : ""}>
          ${state.modalSubmitting ? "Удаляем..." : "Удалить"}
        </button>
      </div>
    </div>
  </div>`;
}
 
function renderSearchModal() {
  let resultsHtml = "";
  if (state.searchLoading) {
    resultsHtml = `<div class="search-results">${[1, 2].map(() => `
      <div class="skeleton-row"><div class="skeleton-bar" style="width:60%;"></div></div>`).join("")}</div>`;
  } else if (state.searchError) {
    resultsHtml = `<div class="search-empty">Не удалось выполнить поиск</div>`;
  } else if (state.searchResults !== null) {
    if (state.searchResults.length === 0) {
      resultsHtml = `<div class="search-empty">Заметки не найдены</div>`;
    } else {
      resultsHtml = `<div class="search-results">${state.searchResults
        .map(
          (n) => `
        <div class="note-row" data-note-id="${n.id}">
          <div class="note-row-main">
            <div class="note-row-left"><span class="note-title">${escapeHtml(n.title)}</span></div>
            <div class="note-actions">
              <button class="pill-btn" data-action="open-edit-from-search" data-note-id="${n.id}">${Icons.pencil}Изменить</button>
            </div>
          </div>
        </div>`
        )
        .join("")}</div>`;
    }
  }
 
  return `
  <div class="modal-overlay" data-action="overlay-close">
    <div class="modal-card" data-role="modal-card">
      <div class="modal-header">
        <span class="modal-title">Поиск заметки</span>
        <button class="modal-close" data-action="close-modal" aria-label="Закрыть">${Icons.x}</button>
      </div>
      <div class="search-input-wrap">
        ${Icons.search}
        <input id="search-input" type="text" placeholder="Найти заметку..." value="${escapeHtml(state.searchQuery)}" autofocus />
      </div>
      ${resultsHtml}
    </div>
  </div>`;
}
 
// ---------- Event delegation ----------
 
document.addEventListener("click", (e) => {
  const actionEl = e.target.closest("[data-action]");
 
  // Close profile popup / modal overlay on outside click.
  if (state.profileOpen && !e.target.closest(".profile-popup") && !e.target.closest('[data-action="toggle-profile"]')) {
    setState({ profileOpen: false });
  }
 
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  const noteId = actionEl.dataset.noteId ? Number(actionEl.dataset.noteId) : null;
 
  switch (action) {
    case "go-login":
      setState({ view: "login", authError: null });
      break;
    case "go-register":
      setState({ view: "register", authError: null });
      break;
    case "toggle-profile":
      setState({ profileOpen: !state.profileOpen });
      break;
    case "logout":
      handleLogout();
      break;
    case "toggle-expand":
      toggleExpand(noteId);
      break;
    case "retry-notes":
      loadNotes();
      break;
    case "open-create":
      setState({ modal: { type: "create" }, modalError: null });
      break;
    case "open-edit": {
      const note = state.notes.find((n) => n.id === noteId);
      if (note) setState({ modal: { type: "edit", note }, modalError: null });
      break;
    }
    case "open-edit-from-search": {
      const note = state.searchResults.find((n) => n.id === noteId);
      if (note) setState({ modal: { type: "edit", note }, modalError: null });
      break;
    }
    case "open-delete":
      setState({ modal: { type: "delete", noteId }, modalError: null });
      break;
    case "confirm-delete":
      submitDeleteNote(state.modal.noteId);
      break;
    case "open-search":
      setState({ modal: { type: "search" }, searchQuery: "", searchResults: null, searchError: false });
      break;
    case "close-modal":
      setState({ modal: null, modalError: null });
      break;
    case "overlay-close":
      if (e.target === actionEl) setState({ modal: null, modalError: null });
      break;
  }
});
 
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
 
  if (form.id === "login-form") {
    const email = form.email.value.trim();
    const password = form.password.value;
    handleLogin(email, password);
  }
 
  if (form.id === "register-form") {
    const username = form.username.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
 
    if (username.length < 3 || username.length > 35) {
      setState({ authError: "Имя пользователя должно быть от 3 до 35 символов" });
      return;
    }
    if (password.length < 6 || password.length > 50) {
      setState({ authError: "Пароль должен быть от 6 до 50 символов" });
      return;
    }
 
    handleRegister(username, email, password);
  }
 
  if (form.id === "note-form") {
    const title = form.title.value.trim();
    const note = form.note.value.trim();
    if (!title || !note) return;
    if (state.modal.type === "create") submitCreateNote(title, note);
    else submitEditNote(state.modal.note.id, title, note);
  }
});
 
// Live search-as-you-type (debounced) inside the search modal.
let searchDebounce = null;
document.addEventListener("input", (e) => {
  if (e.target.id === "search-input") {
    const value = e.target.value;
    state.searchQuery = value;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => runSearch(value), 300);
  }
});
 
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (state.modal) setState({ modal: null, modalError: null });
    else if (state.profileOpen) setState({ profileOpen: false });
  }
});
 
// ---------- Boot ----------
 
render();
boot();
 