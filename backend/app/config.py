from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    secret_key: str = "dev-secret-change-me"
    database_url: str = "sqlite:///./data/app.db"
    learn_dir: str = "../content"
    cors_origins: str = "http://localhost:5173"
    token_days: int = 30

    @property
    def learn_path(self) -> Path:
        return Path(self.learn_dir).resolve()


settings = Settings()
