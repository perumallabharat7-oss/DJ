from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from audio_routes import router as audio_router

app = FastAPI(
    title="DeckPulse Pro API",
    version="1.0.0",
    description="Backend API for DeckPulse Pro DJ Mixing Application with Supabase storage and database.",
)

origins = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(audio_router, prefix="/api")


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "deckpulse-pro-api"}
