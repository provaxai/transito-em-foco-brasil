"""Recaptura as telas reais do app para a página de vendas (public/prf/telas/*.webp).
Precisa do app rodando em http://localhost:5174 (npm run dev). Gera n1/n2/n3/n5.png aqui; depois converta com ffmpeg:
  ffmpeg -y -i n1.png -c:v libwebp -quality 82 public/prf/telas/tela-1-aula.webp
Tamanho certo: 390x844 com escala 2 (780x1688). Mude os ids das questões e o texto de cada tela para o seu curso."""
from playwright.sync_api import sync_playwright
B='http://localhost:5174/'
def novo(b):
    ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,locale='pt-BR',is_mobile=True,has_touch=True)
    return ctx.new_page()
def claro(pg):
    pg.evaluate("document.documentElement.dataset.tema='light'")
    pg.wait_for_timeout(700)
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=novo(b)
    # 1 e 2: bloco 7 da aula 1
    pg.goto(B+'#/aula/legislacao-transito/aula-01/7',wait_until='networkidle'); pg.wait_for_timeout(1500); claro(pg)
    pg.screenshot(path='n1.png')
    pg.evaluate("window.scrollTo(0, document.querySelector('#sec-resumo').getBoundingClientRect().top + scrollY - 150)")
    pg.wait_for_timeout(500); pg.evaluate("window.scrollBy(0,-14)"); pg.wait_for_timeout(900)
    pg.screenshot(path='n2.png')
    # 3: questão respondida
    pg.goto(B+'#/aula/legislacao-transito/aula-01/3',wait_until='networkidle'); pg.wait_for_timeout(1500); claro(pg)
    art=pg.locator('article[data-id="a1-q07"]')
    art.locator('button[data-letra="E"]').click(); pg.wait_for_timeout(500)
    ver=art.get_by_text('Ver o artigo na lei')
    if ver.count(): ver.first.click()
    pg.wait_for_timeout(500)
    pg.evaluate("window.scrollTo(0, document.querySelector('article[data-id=\"a1-q07\"]').getBoundingClientRect().top + scrollY - 150)")
    pg.wait_for_timeout(500); pg.evaluate("window.scrollBy(0,-14)"); pg.wait_for_timeout(900)
    pg.screenshot(path='n3.png')
    # 5: simulado em andamento
    pg.goto(B+'#/simulado',wait_until='networkidle'); pg.wait_for_timeout(1200)
    pg.evaluate("""async () => {
      const m = await import('/src/nucleo/armazenamento.js');
      const ids=['a14-q43','a1-q01','a1-q02','a1-q03','a1-q04','a1-q05','a1-q06','a1-q07','a1-q08','a1-q09'];
      m.salvarRascunhoSimulado({materia:'legislacao-transito',ids,respostas:['C',...Array(9).fill(null)],marcadas:Array(10).fill(false),pos:0,inicio:Date.now()-2000,limiteMs:Math.round(10*270*60*1000/120),corte:false});
    }""")
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(1500); claro(pg)
    pg.locator('#retomar').click(); pg.wait_for_timeout(2500); claro(pg)
    pg.screenshot(path='n5.png')
    b.close()
print('ok')
