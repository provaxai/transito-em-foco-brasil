"""Tira as capturas reais do app para a landing (public/prf/telas/*.png).
Precisa do app rodando em http://localhost:4173 (npm run build && npx vite preview --port 4173).
Uso: python scripts/capturar-telas-landing.py"""
import asyncio, os
from playwright.async_api import async_playwright

URL = "http://localhost:4173/"
SAIDA = os.path.join(os.path.dirname(__file__), "..", "public", "prf", "telas")
BLOCO = "#/aula/legislacao-transito/aula-01/7"

async def novo(b, dpr):
    c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=dpr, locale="pt-BR", is_mobile=True, has_touch=True)
    return c, await c.new_page()

async def esconder_botao(pg):
    await pg.add_style_tag(content="#ao-topo{display:none !important}")

async def rolar_ate(pg, seletor, folga=96, indice=0):
    await pg.evaluate("""([s, f, i]) => { const e = document.querySelectorAll(s)[i]; window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - f) }""", [seletor, folga, indice])
    await pg.wait_for_timeout(500)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True)

        # capturas finais, com estado limpo
        c, pg = await novo(b, 2)
        await pg.goto(URL + BLOCO); await pg.wait_for_timeout(1500)
        await esconder_botao(pg)
        await pg.screenshot(path=f"{SAIDA}/tela-1-aula.png")

        await rolar_ate(pg, ".bloco.macete", folga=300)
        await pg.screenshot(path=f"{SAIDA}/tela-2-resumo-pegadinhas.png")

        # questão que mostra as ajudas: marcações em amarelo, pegadinha do bloco e artigo da lei aberto
        await pg.goto(URL + "#/aula/legislacao-transito/aula-01/3"); await pg.wait_for_timeout(1500)
        await esconder_botao(pg)
        q = pg.locator('.questao[data-id="a1-q07"]')
        await q.locator('.opcao[data-letra="E"]').click(); await pg.wait_for_timeout(600)
        await q.locator("details.lei-da-questao > summary").click(); await pg.wait_for_timeout(300)
        await q.evaluate("e => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 125)")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f"{SAIDA}/tela-3-questao.png")

        # cartões de números e prazos (tela inicial dos cartões) e simulado
        await pg.goto(URL + "#/cartoes"); await pg.wait_for_timeout(1200)
        await esconder_botao(pg)
        await pg.screenshot(path=f"{SAIDA}/tela-4-cartoes.png")

        # simulado em andamento: começa um simulado e marca uma resposta na 1ª questão
        await pg.goto(URL + "#/simulado"); await pg.wait_for_timeout(1200)
        await pg.locator("#cfg button[type=submit]").click(); await pg.wait_for_timeout(1500)
        await esconder_botao(pg)
        await pg.locator(".opcao").first.click(); await pg.wait_for_timeout(500)
        await pg.evaluate("window.scrollTo(0, 0)"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f"{SAIDA}/tela-5-simulado.png")
        await b.close()

asyncio.run(main())

# converte para WebP (muito mais leve) e apaga os PNG
from PIL import Image
for nome in sorted(os.listdir(SAIDA)):
    if nome.endswith(".png"):
        caminho = os.path.join(SAIDA, nome)
        Image.open(caminho).convert("RGB").save(caminho[:-4] + ".webp", "WEBP", quality=84, method=6)
        os.remove(caminho)

