import asyncio
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, engine
from app.routers import auth, billing, clients, invoices, reminders, team, workspaces
from app.services.worker import reminder_worker_loop

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    settings = get_settings()
    stop_event = asyncio.Event()
    worker_task = asyncio.create_task(
        reminder_worker_loop(settings.REMINDER_POLL_INTERVAL_SECONDS, stop_event)
    )
    try:
        yield
    finally:
        stop_event.set()
        await worker_task


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.APP_NAME, version="1.0.0", lifespan=lifespan)

    origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health():
        return {"status": "ok"}

    app.include_router(auth.router)
    app.include_router(workspaces.router)
    app.include_router(clients.router)
    app.include_router(invoices.router)
    app.include_router(reminders.router)
    app.include_router(team.router)
    app.include_router(billing.router)
    return app


app = create_app()
