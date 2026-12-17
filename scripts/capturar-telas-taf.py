"""Tira as capturas reais das telas do TAF para a landing (public/prf/telas/tela-taf-*.png), com dados de exemplo.
Precisa do app rodando em http://localhost:5174 (npm run dev). Depois converte para webp (node scripts/png-para-webp.mjs).
Uso: python scripts/capturar-telas-taf.py"""
import asyncio, json, os, time
from playwright.async_api import async_playwright

URL = "http://localhost:5174/"
SAIDA = os.path.join(os.path.dirname(__file__), "..", "public", "prf", "telas")
D = 86400000

def dados_exemplo(agora_ms):
    hist = []
    seq = {"barra": [3, 4, 5, 6], "abdominal": [35, 38, 41, 45], "corrida": [2301, 2350, 2420, 2520], "shuttle": [13.9, 13.6, 13.3, 12.9], "impulsao": [2.02, 2.05, 2.08, 2.12]}
    i = 0
    for k in range(4):
        for t, v in seq.items():
            hist.append({"q": agora_ms - (4 - k) * 14 * D + i * 1000, "t": t, "v": v[k], "s": "M"}); i += 1
    return {
        "respostas": {}, "lidos": {}, "dias": {}, "ultimo": None, "simulados": [], "versao": 1, "tafHist": hist,
        "taf": {"sexo": "M", "prova": "2027-03-15", "dias": sorted({1, 3, 5, 6, (time.localtime().tm_wday + 1) % 7}), "nivel": {"barra": 6, "shuttle": 12.9, "impulsao": 2.12, "abdominal": 45, "corrida": 2520}, "inicio": time.strftime("%Y-%m-%d"), "feitos": {}, "atualizado": 5},
    }

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True)
        c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="pt-BR", is_mobile=True, has_touch=True)
        pg = await c.new_page()
        agora = int(time.time() * 1000)
        await pg.add_init_script("localStorage.setItem('pxlt:progresso:v1', %s); localStorage.setItem('pxlt-tema','light')" % json.dumps(json.dumps(dados_exemplo(agora))))
        await pg.goto(URL + "#/taf"); await pg.wait_for_timeout(2500)
        await pg.add_style_tag(content="#ao-topo{display:none !important}")

        # 1) plano: contagem regressiva e o treino de hoje (se hoje for dia de descanso, mostra a semana)
        await pg.screenshot(path=f"{SAIDA}/tela-taf-1-plano.png")

        # 2) nota e barras por teste
        await pg.evaluate("""() => { const e = document.querySelector('.card-nivel'); window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 150) }""")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f"{SAIDA}/tela-taf-2-nota.png")

        # 3) evolução (gráfico)
        await pg.evaluate("""() => { const e = document.querySelector('#evolucao'); window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 170) }""")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f"{SAIDA}/tela-taf-3-evolucao.png")

        # 4) cronômetro da corrida em andamento (relógio simulado para parecer uma corrida de verdade)
        await pg.clock.install()
        await pg.goto(URL + "#/taf/cronometro"); await pg.wait_for_timeout(1500)
        await pg.add_style_tag(content="#ao-topo{display:none !important}")
        await pg.locator("#ir").click()
        await pg.clock.run_for(5200)
        for alvo_s in (108, 217, 326):
            await pg.clock.run_for(max(0, alvo_s * 1000 - getattr(main, "_t", 0)))
            main._t = alvo_s * 1000
            await pg.locator("#volta").click()
        await pg.clock.run_for(2000)
        await pg.evaluate("window.scrollTo(0, 130)"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=f"{SAIDA}/tela-taf-4-cronometro.png")
        await b.close()

asyncio.run(main())
