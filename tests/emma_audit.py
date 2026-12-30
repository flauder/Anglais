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

        hit("Couper le son")
        hit("Réglages")
        for i in range(8):
            t.locator(".log").nth(i).click()
            hit("Tous les réglages")
        hit("Fermer")
        hit("Mode local · Connecter Gemini")
        t.click("#connectBtn")
        t.get_by_text("Saisis une clé Gemini", exact=False).wait_for()
        hit("Fermer")
        hit("Parler avec Emma")
        for value, expected in [("I like", "your name"), ("I swim", "your name"),
                                ("Sam", "call me Emma"), ("In Lyon", "do you live")]:
            assert expected in t.inner_text("section")
            t.fill("nav input", value)
            hit("Envoyer")
        assert not logs()[0]["demo"] and "autonome" not in t.inner_text("section")
        print(w, "démo OK")
        hit("Réglages")
        t.locator(".log").nth(7).click()
        records = [dict(k=0, date=str(i), time=i, ai=True, turns=[dict(q="Name?", a="Sam")],
                        due=1, reviews=4, report=dict(expression="Like", lesson="Verbe",
                        quiz=[["I ___", "like", "likes", "Forme simple", 1]])) for i in range(51)]
        t.locator("input[type=file]").set_input_files(dict(name="test.json", mimeType="application/json",
                                                          buffer=json.dumps(records).encode()))
        t.wait_for_function("JSON.parse(localStorage.againLogs).length===52")
        hit("Fermer")
        hit("Déclic")
        hit("likes")
        hit("like")
        hit("Continuer")
        assert sum(r.get("reviews") == 0 for r in logs()) == 1
        t.wait_for_function("!!navigator.serviceWorker.controller")
        t.context.set_offline(True)
        t.reload(wait_until="domcontentloaded")
        hit("Parler avec Emma")
        assert "your name" in t.inner_text("section")  # Réviser le prénom après aide
        assert len(logs()) == 52 and not errors, errors
        print(w, "révision, historique et démarrage hors ligne OK")
        t.context.close()
    browser.close()
    server.shutdown()
