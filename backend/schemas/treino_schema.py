from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator


class Perfil(BaseModel):
    """Dados físicos e preferências do aluno. Tudo opcional: o Coach pergunta o que faltar."""

    # Campo desconhecido é recusado: o app nunca manda, e aceitar esconderia erros de digitação
    model_config = ConfigDict(extra="forbid", from_attributes=True, str_strip_whitespace=True)

    idade: int | None = Field(default=None, ge=10, le=100)
    peso: float | None = Field(default=None, ge=20, le=400)  # kg
    altura: float | None = Field(default=None, ge=100, le=250)  # cm
    objetivo: str | None = Field(default=None, max_length=120)
    nivel: Literal["iniciante", "intermediario", "avancado"] | None = None
    vezes_por_semana: int | None = Field(default=None, ge=1, le=7)
    tempo: int | None = Field(default=None, ge=10, le=300)  # minutos por sessão
    preferencias: str | None = Field(default=None, max_length=500)
    limitacoes: str | None = Field(default=None, max_length=500)

    @field_validator("objetivo", "preferencias", "limitacoes")
    @classmethod
    def vazio_vira_nulo(cls, valor: str | None) -> str | None:
        return valor or None


class Mensagem(BaseModel):
    papel: Literal["usuario", "ia"]
    texto: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    # O app manda a conversa inteira; o backend usa só as últimas mensagens
    mensagens: list[Mensagem] = Field(min_length=1, max_length=200)


class ChatResponse(BaseModel):
    resposta: str
    # Presente quando a resposta trouxe um plano de treino, já salvo no histórico
    treino_id: str | None = None


class WorkoutDayResponse(BaseModel):
    dia: str
    foco: str
    exercicios: str

    model_config = ConfigDict(from_attributes=True)


class WorkoutResponse(BaseModel):
    id: str
    user_id: str
    created_at: datetime
    days: list[WorkoutDayResponse]

    model_config = ConfigDict(from_attributes=True)

    @field_serializer("created_at")
    def serializar_utc(self, valor: datetime) -> str:
        """O banco guarda UTC sem fuso; sem o "Z" o celular lê como hora local e erra o dia."""
        if valor.tzinfo is None:
            valor = valor.replace(tzinfo=UTC)
        return valor.isoformat().replace("+00:00", "Z")
