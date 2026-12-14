import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from database.connection import Base


def generate_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "app_usuarios"

    id = Column(String, primary_key=True, default=generate_uuid)
    altura = Column(Float)
    peso = Column(Float)
    idade = Column(Integer)
    vezes_por_semana = Column(Integer)
    objetivo = Column(String)
    nivel = Column(String)
    tempo = Column(Integer)
    # Texto livre do aluno, usado pelo Coach IA (ex.: "treino em casa", "dor no joelho")
    preferencias = Column(String(500))
    limitacoes = Column(String(500))
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relacionamento
    workouts = relationship("Workout", back_populates="user", cascade="all, delete-orphan")


class Workout(Base):
    __tablename__ = "app_treinos"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("app_usuarios.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    # "ia" (gerado pelo Gemini) ou "reserva" (modelo local, quando a IA está indisponível)
    fonte = Column(String(20), nullable=False, default="ia", server_default="ia")
    # Só na reserva: código de por que a IA não respondeu, para o app mostrar depois
    motivo = Column(String(200), nullable=True)

    # Relacionamentos
    user = relationship("User", back_populates="workouts")
    days = relationship("WorkoutDay", back_populates="workout", cascade="all, delete-orphan")


class WorkoutDay(Base):
    __tablename__ = "app_treino_dias"

    id = Column(String, primary_key=True, default=generate_uuid)
    workout_id = Column(String, ForeignKey("app_treinos.id", ondelete="CASCADE"), nullable=False)
    dia = Column(String, nullable=False)  # Ex: "Treino A"
    foco = Column(String, nullable=False)  # Ex: "Peito e Tríceps"
    exercicios = Column(String, nullable=False)  # String com quebras de linha dos exercícios

    # Relacionamento
    workout = relationship("Workout", back_populates="days")


class Conta(Base):
    """Credenciais de login. O id da conta é o mesmo id usado em app_usuarios e app_treinos."""

    __tablename__ = "app_contas"

    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String(255), nullable=False, unique=True, index=True)
    nome = Column(String(80), nullable=False)
    senha_hash = Column(String(255), nullable=False)
    # Sobe a cada troca de senha: tokens emitidos antes deixam de valer
    sessao_versao = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime, default=datetime.utcnow)
