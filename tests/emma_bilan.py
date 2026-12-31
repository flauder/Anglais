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

        def send(answer):
            t.fill("nav input",answer)
            hit("Envoyer")

        def end():
            hit("Terminer")
            skip = t.get_by_role("button", name="Passer", exact=True)
            if skip.count(): skip.click()

        def section():
            return t.inner_text("section")

        hit("Couper le son")
        hit("Parler avec Emma")
        send("Sam")
        send("I live at Paris")
        end()
        assert "I live in Paris." in section() and "I live at Paris" in section()
        assert "non évalué" not in section() and not logs()[0]["demo"]
        t.wait_for_timeout(500)
        t.screenshot(path=f"/tmp/bilan-{w}.png")
        hit("Ouvrir Déclic")
        assert "London" in section()
        hit("at")
        assert "Réessaie" in section()
        hit("in")
        hit("Continuer")
        hit("Essayer avec Emma")
        assert "Where do you live" in section()
        send("I live at 10 High Street")
        end()
        assert "Correction proposée" not in section()
        t.reload()
        hit("Parler avec Emma")
        assert "Where do you live" in section()
        send("I live in Paris")
        end()
        hit("Tous mes bilans")
        for d in (7,30,90):
            hit(f"{d} j")
            assert "I live at Paris" in section() and "I live in Paris" in section()
            assert "réutilisé la correction sans indice" in section()
        hit("Emma")
        hit("Parler avec Emma")
        assert "like doing" in section()
        hit("Simuler ma réponse")
        end()
        assert "tes propres mots" in section() and logs()[0]["demo"]
        hit("Essayer avec Emma")
        assert "like doing" in section()
        send("I like swim")
        end()
        assert "I like swimming" in section()
        hit("Emma")
        hit("Parler avec Emma")
        hit("Aide-moi")
        hit("Aide suivante")
        for phrase in ("Swimming", "Swimming", "I usually go for a walk", "Yesterday I went to the park"):
            send(phrase)
        assert logs()[0]["nextStep"] == 5, logs()[0]
        assert t.evaluate("document.body.scrollWidth <= innerWidth")
        assert not errors, errors
        print(w, "corrections, réemploi, reprise, comparaisons et exemples OK")
        t.context.close()
    browser.close()
    server.shutdown()
