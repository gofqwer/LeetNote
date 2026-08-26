
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
import uvicorn
from router.auth import router as auth_router
from router.notes import router as notes_router
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path


app = FastAPI()
BASE_DIR = Path(__file__).resolve().parent
app.include_router(auth_router)
app.include_router(notes_router)

app.mount("/", StaticFiles(directory=BASE_DIR / "frontend", html=True), name="frontend")




#uvicorn
if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)


