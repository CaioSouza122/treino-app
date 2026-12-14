"""Correções da auditoria: sessões após troca de senha, limite de login e exclusão de treino."""

import pytest

from tests.conftest import CHAT, cadastrar, cliente

SENHA = "senha-forte-123"


@pytest.mark.asyncio
async def test_trocar_senha_derruba_as_outras_sessoes_e_mantem_a_atual():
    async with cliente() as c:
        celular = await cadastrar(c, email="sessao@teste.com", senha=SENHA)
        login = await c.post("/auth/login", json={"email": "sessao@teste.com", "senha": SENHA})
        outro_aparelho = {"Authorization": f"Bearer {login.json()['token']}"}

        troca = await c.post(
            "/auth/senha",
            json={"senha_atual": SENHA, "nova_senha": "nova-senha-456"},
            headers=celular,
        )
        assert troca.status_code == 200
        novo = {"Authorization": f"Bearer {troca.json()['token']}"}

        assert (await c.get("/auth/me", headers=outro_aparelho)).status_code == 401
        assert (await c.get("/auth/me", headers=celular)).status_code == 401
        assert (await c.get("/auth/me", headers=novo)).status_code == 200


@pytest.mark.asyncio
async def test_limite_de_login_e_por_email_e_nao_bloqueia_os_outros():
    """No Render todos chegam pelo mesmo IP do proxy: o limite por IP travava o login de todo mundo."""
    async with cliente() as c:
        await cadastrar(c, email="vitima@teste.com", senha=SENHA)
        chutes = [
            (
                await c.post("/auth/login", json={"email": "alvo@teste.com", "senha": "chute-123"})
            ).status_code
            for _ in range(11)
        ]
        outro = await c.post("/auth/login", json={"email": "vitima@teste.com", "senha": SENHA})
    assert chutes[10] == 429
    assert outro.status_code == 200


@pytest.mark.asyncio
async def test_excluir_treino_proprio():
    async with cliente() as c:
        h = await cadastrar(c)
        treino_id = (await c.post("/chat", json=CHAT, headers=h)).json()["treino_id"]
        r = await c.delete(f"/treinos/{treino_id}", headers=h)
        historico = (await c.get("/historico", headers=h)).json()
    assert r.status_code == 204
    assert historico == []


@pytest.mark.asyncio
async def test_nao_exclui_treino_de_outra_conta():
    async with cliente() as c:
        dono = await cadastrar(c)
        intruso = await cadastrar(c)
        treino_id = (await c.post("/chat", json=CHAT, headers=dono)).json()["treino_id"]
        r = await c.delete(f"/treinos/{treino_id}", headers=intruso)
        historico = (await c.get("/historico", headers=dono)).json()
    assert r.status_code == 404
    assert [t["id"] for t in historico] == [treino_id]
