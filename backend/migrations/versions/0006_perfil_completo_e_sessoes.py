"""Preferências e limitações no perfil; versão da sessão para derrubar tokens antigos.

Revision ID: 0006_perfil_completo_e_sessoes
Revises: 0005_perfil_opcional
Create Date: 2026-12-14
"""

import sqlalchemy as sa
from alembic import op

revision = "0006_perfil_completo_e_sessoes"
down_revision = "0005_perfil_opcional"
branch_labels = None
depends_on = None


def _colunas(tabela: str) -> set[str]:
    return {c["name"] for c in sa.inspect(op.get_bind()).get_columns(tabela)}


def upgrade() -> None:
    perfil = _colunas("app_usuarios")
    with op.batch_alter_table("app_usuarios") as tabela:
        for nome in ("preferencias", "limitacoes"):
            if nome not in perfil:
                tabela.add_column(sa.Column(nome, sa.String(length=500), nullable=True))
    if "sessao_versao" not in _colunas("app_contas"):
        with op.batch_alter_table("app_contas") as tabela:
            tabela.add_column(
                sa.Column("sessao_versao", sa.Integer(), nullable=False, server_default="0")
            )


def downgrade() -> None:
    with op.batch_alter_table("app_contas") as tabela:
        tabela.drop_column("sessao_versao")
    with op.batch_alter_table("app_usuarios") as tabela:
        tabela.drop_column("limitacoes")
        tabela.drop_column("preferencias")
