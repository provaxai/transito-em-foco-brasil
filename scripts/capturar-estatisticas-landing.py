"""Captura a tela REAL de Estatísticas do app para a landing (public/prf/telas/tela-6-estatisticas.webp).
Como a tela depende do progresso de quem estuda, o script monta um progresso de EXEMPLO no navegador de teste
(nada é gravado em conta nenhuma) e a landing avisa que são dados de exemplo.
Precisa do app rodando em http://localhost:4173 (npm run build && npx vite preview --port 4173).
Uso: python scripts/capturar-estatisticas-landing.py"""
import asyncio, json, os, random, time
from datetime import date, timedelta
from playwright.async_api import async_playwright

URL = "http://localhost:4173/"
RAIZ = os.path.join(os.path.dirname(__file__), "..")
SAIDA = os.path.join(RAIZ, "public", "prf", "telas")
INDICE = os.path.join(RAIZ, "public", "conteudo", "legislacao-transito", "indice.json")

random.seed(61)  # sempre o mesmo exemplo
DIA_MS = 86400000


def inicio_do_dia_em(n):
    d = date.today() + timedelta(days=n)
    return int(time.mktime(d.timetuple()) * 1000)


def montar_progresso():
    indice = json.load(open(INDICE, encoding="utf-8"))["aulas"]
    agora = int(time.time() * 1000)
    respostas, lidos = {}, {}
    # aluno de exemplo: já estudou as 6 primeiras aulas, com acertos diferentes em cada uma
    taxa = {1: 0.86, 2: 0.74, 3: 0.68, 4: 0.8, 5: 0.58, 6: 0.7}
    feitas_por_aula = {1: 0.9, 2: 0.8, 3: 0.7, 4: 0.55, 5: 0.45, 6: 0.3}
    for aula_id, aula in indice.items():
        n = aula["numero"]
        if n not in taxa:
            continue
        for b in aula["blocos"]:
            ids = b["qt"] if b.get("qt") else b["qs"]
            lidos[b["id"]] = agora - random.randint(1, 20) * DIA_MS
            for qid in ids:
                if random.random() > feitas_por_aula[n]:
                    continue
                ok = random.random() < taxa[n]
                r = {"ok": ok, "tentativas": 1, "acertos": 1 if ok else 0, "erros": 0 if ok else 1, "ultima": agora - random.randint(0, 14) * DIA_MS}
                if not ok:
                    caixa = random.choice([0, 0, 1, 2, 3])
                    r.update({"emRevisao": True, "caixa": caixa})
                    r["vence"] = agora - 3600000 if random.random() < 0.35 else inicio_do_dia_em(random.choice([1, 2, 3, 5, 8]))
                elif random.random() < 0.12:
                    r.update({"acertos": 5, "tentativas": 6, "erros": 1, "emRevisao": False, "caixa": 5, "vence": None, "dominada": True})
                respostas[qid] = r
    hoje = date.today()
    contagens = [14, 22, 18, 30, 24, 16, 11]  # de 6 dias atrás até hoje
    dias = {(hoje - timedelta(days=6 - i)).isoformat(): c for i, c in enumerate(contagens)}
    simulados = [
        {"quando": agora - 1 * DIA_MS, "total": 20, "pontos": 15, "maximo": 20, "acerto": 0.85, "tempoMs": 34 * 60000, "limiteMs": 60 * 60000},
        {"quando": agora - 4 * DIA_MS, "total": 20, "pontos": 12, "maximo": 20, "acerto": 0.8, "tempoMs": 41 * 60000, "limiteMs": 60 * 60000},
        {"quando": agora - 9 * DIA_MS, "total": 20, "pontos": 9, "maximo": 20, "acerto": 0.7, "tempoMs": 48 * 60000, "limiteMs": 60 * 60000},
    ]
    return {"respostas": respostas, "lidos": lidos, "dias": dias, "ultimo": None, "simulados": simulados, "plano": None, "versao": 1}


async def main():
    prog = montar_progresso()
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True)
        c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="pt-BR", is_mobile=True, has_touch=True)
        pg = await c.new_page()
        await pg.goto(URL)
        await pg.evaluate("(p) => localStorage.setItem('pxlt:progresso:v1', JSON.stringify(p))", prog)
        await pg.goto(URL + "#/estatisticas")
        await pg.wait_for_timeout(1800)
        await pg.add_style_tag(content="#ao-topo{display:none !important}")
        await pg.evaluate("window.scrollTo(0, 0)")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=os.path.join(SAIDA, "tela-6-estatisticas.png"))
        await b.close()
    from PIL import Image
    png = os.path.join(SAIDA, "tela-6-estatisticas.png")
    Image.open(png).convert("RGB").save(png[:-4] + ".webp", "WEBP", quality=84, method=6)
    os.remove(png)


asyncio.run(main())
