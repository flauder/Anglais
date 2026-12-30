"""Chromium, local PWA, disposable profiles. No Gemini requests or test doubles."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "public"
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    for w, h in [(412, 915), (1366, 768)]:
        t = browser.new_page(viewport=dict(width=w, height=h), is_mobile=w == 412,
                             has_touch=w == 412, reduced_motion="reduce")
        errors = []
        t.on("pageerror", lambda e: errors.append(str(e)))
        t.on("dialog", lambda d: d.accept())
        t.set_default_timeout(10000)
        t.goto(f"http://127.0.0.1:{server.server_port}/again.html", wait_until="domcontentloaded")

        def hit(label):
            t.get_by_role("button", name=label, exact=True).click()

        def logs():
            return t.evaluate("JSON.parse(localStorage.againLogs)")

        hit('Test d’entrée · 5 à 8 min')
        hit('Commencer le test')
        for n in range(20):
            if n == 7:
                t.reload(wait_until='domcontentloaded')
                hit('Reprendre ma séance')
                hit('Reprendre')
                assert t.evaluate('draftStudy().answers.length') == n
            i = t.evaluate('byId.get(draftStudy().queue.at(-1))')
            if i['axis'] == 2:
                hit('Passer sans audio')
            elif i['axis'] == 4:
                t.fill('.build input', i['answer'])
                hit('Valider')
            elif i['axis'] == 1:
                hit('Je ne sais pas')
            else:
                hit(i['answer'])
        assert t.evaluate('evidence().map(x=>x.score)') == [3,0,None,3,3]
        assert t.evaluate('byId.get(dailyPlan()[0]).axis===1 && !dailyPlan().includes(evidence()[1].trials[0].id)')
        t.wait_for_timeout(500)
        t.screenshot(path=f'/tmp/radar-{w}.png')
        t.get_by_text("Mes 7 prochains jours",exact=True).click()
        assert t.locator("details[open] .proof").count() == 7
        assert t.evaluate("""() => {
            const d=new Date(); d.setDate(d.getDate()+1);
            const due=reviewsAt(d);
            return !reviewsAt(new Date()).length && due.length===4 &&
              due.some(c=>c.id===dailyPlan(d)[2]);
        }""")
        hit('Mon cours du jour')
        assert t.get_by_text("La méthode",exact=True).count()==1
        t.get_by_text("Préparer ma réponse",exact=True).click()
        hit('À moi d’essayer')
        for n in range(4):
            if n < 2:
                hit(t.evaluate('byId.get(draftStudy().queue[draftStudy().answers.length]).answer'))
            else:
                hit('Je ne sais pas')
            hit('Continuer' if n<3 else 'Voir mon bilan')
        t.reload(wait_until='domcontentloaded')
        hit('Cours terminé · Mon radar')
        assert t.evaluate('evidence()[1].score>0 && evidence(true)[1].score===0')
        t.get_by_text("Revoir mes cours",exact=True).click()
        assert t.locator("details[open] details").count()==1
        hit('Compléter l’écoute')
        for n in range(4):
            hit('Passer sans audio')
            hit('Continuer' if n<3 else 'Voir mon bilan')
        assert t.evaluate('evidence()[2].score===null')
        assert not errors, errors
        print(w, "OK")
        t.close()
    browser.close()
