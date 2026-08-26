// Centralized API layer for the LeetNotes backend.
// Nothing outside this file should build a URL or call fetch() directly.
 
const TOKEN_KEY = "leetnote_token";
 
class ApiError extends Error {
  constructor(status, detail) {
    super(detail || `Request failed (${status})`);
    this.status = status;
    this.detail = detail;
  }
}
 
const TokenStore = {
  get() {
    return localStorage.getItem(TOKEN_KEY);
  },
  set(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
  },
};
 
// Set by app.js so the API layer can react to an expired/invalid session
// without knowing anything about rendering.
let onUnauthorized = () => {};
function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}
 
function baseUrl() {
  return (window.LEETNOTES_CONFIG && window.LEETNOTES_CONFIG.API_BASE_URL) || "";
}
 
async function request(path, { method = "GET", body, form, auth = true, skip401Handling = false } = {}) {
  const headers = {};
  let payload = body;
 
  if (form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    payload = new URLSearchParams(form).toString();
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
 
  if (auth) {
    const token = TokenStore.get();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
 
  let response;
  try {
    response = await fetch(`${baseUrl()}${path}`, { method, headers, body: payload });
  } catch (networkErr) {
    throw new ApiError(0, null);
  }
 
  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (_) {
      data = null;
    }
  }
 
  if (!response.ok) {
    if (response.status === 401 && auth && !skip401Handling) {
      onUnauthorized();
    }
    const detail = data && typeof data.detail === "string" ? data.detail : null;
    throw new ApiError(response.status, detail);
  }
 
  return data;
}
 
const AuthApi = {
  async register({ username, email, password }) {
    return request("/auth/register", { method: "POST", body: { username, email, password }, auth: false });
  },
  async login({ email, password }) {
    // Backend uses OAuth2PasswordRequestForm: the identifier goes in the
    // "username" field even though this app authenticates by email.
    const data = await request("/auth/login", {
      method: "POST",
      form: { username: email, password },
      auth: false,
      skip401Handling: true,
    });
    TokenStore.set(data.access_token);
    return data;
  },
  async me() {
    return request("/auth/me", { method: "GET" });
  },
  logout() {
    TokenStore.clear();
  },
  isAuthenticated() {
    return Boolean(TokenStore.get());
  },
};
 
const NotesApi = {
  async list() {
    return request("/notes", { method: "GET" });
  },
  async create({ title, note }) {
    return request("/notes", { method: "POST", body: { title, note } });
  },
  async update(noteId, { title, note }) {
    const payload = {};
    if (title !== undefined) payload.title = title;
    if (note !== undefined) payload.note = note;
    return request(`/notes/${noteId}`, { method: "PATCH", body: payload });
  },
  async remove(noteId) {
    return request(`/notes/${noteId}`, { method: "DELETE" });
  },
  async search(titleQuery) {
    return request(`/notes/${encodeURIComponent(titleQuery)}`, { method: "GET" });
  },
};
 