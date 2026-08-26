# LeetNote — frontend

Vanilla HTML/CSS/JS, no build step. Files:

- `index.html` — shell
- `config.js` — set `API_BASE_URL` here (default `http://127.0.0.1:8000`)
- `api.js` — API client layer (auth + notes), the only place that calls `fetch`
- `icons.js` — inline SVG icon set
- `app.js` — state, rendering, all screens/modals/toasts
- `styles.css` — GitHub-dark theme, matches the wireframe

## Run it

Serve the folder over HTTP (not `file://`, or `fetch` + auth headers get finicky):

```bash
cd leetnotes
python3 -m http.server 5500
```

Open `http://127.0.0.1:5500`. Make sure the LeetNotes API is running on the URL in `config.js`.

## Backend changes needed before this will actually work

I read through the FastAPI code you pasted while building this, and found three things that will block the frontend even though the UI itself will be correct:

1. **CORS isn't configured.** The browser will block every request from the frontend's origin. Add to `main.py`:
   ```python
   from fastapi.middleware.cors import CORSMiddleware

   app.add_middleware(
       CORSMiddleware,
       allow_origins=["http://127.0.0.1:5500"],  # your frontend's origin
       allow_credentials=True,
       allow_methods=["*"],
       allow_headers=["*"],
   )
   ```

2. **`GET /notes` has no `response_model`** and returns raw SQLAlchemy `NoteModel` instances. FastAPI's default encoder generally can't serialize ORM instances (their `_sa_instance_state`) and this will most likely 500. Fix: add `response_model=list[NoteGetSchema]` to the route (schema already exists in `schemas.py`), or return a list built from `NoteGetSchema.model_validate(n)`.

3. **`change_note` args are swapped between the router and `crud.py`.** The route calls:
   ```python
   change_note(note_id, payload, current_user.id, session)
   ```
   but `crud.change_note` is defined as `change_note(note_id, user_id, payload, session)` — so `payload` lands in the `user_id` parameter and vice versa. Editing a note will fail or corrupt data. Fix either the call site or the function signature so the order matches.

Everything else (routes, JWT flow, `TokenModel.type_token` naming, the search-by-path-param design) the frontend already accounts for as-is.

## Notes on how the frontend maps to your API

- Login sends `username=<email>` in a form-encoded body (matches `OAuth2PasswordRequestForm`), then calls `GET /auth/me` for the profile popup.
- Create/edit/delete all return `{"ok": "..."}` from your API, so after each mutation the frontend just re-fetches `GET /notes` rather than trying to merge a returned object.
- Search calls `GET /notes/{title_note}`, debounced 300ms as you type in the search modal.
- Any `401` anywhere clears the stored token and bounces back to the login screen.
