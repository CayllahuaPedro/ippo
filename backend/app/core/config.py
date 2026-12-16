# Ippo — Copyright (C) 2026 Pedro Cayllahua. Licensed under AGPL-3.0.
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    anthropic_api_key: str = ""
    # Haiku handles short, level-pinned tutor answers well at the lowest cost;
    # Sonnet or Opus is a setting away when a harder explanation is worth it.
    tutor_model: str = "claude-haiku-5-5"
    # When set, /tutor answers only callers that send it as X-Tutor-Secret: in
    # production that is the public API, which checks the learner's session first.
    tutor_secret: str = ""
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    # Origins the browser app is served from. The LAN and Tailscale entries let
    # the Next.js dev server be opened on a phone and still reach this API.
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    chroma_path: str = ".chroma"
    database_url: str = "sqlite:///./ippo.db"


settings = Settings()
