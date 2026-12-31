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

        def section():
            return t.inner_text("section")

        hit("Couper le son")
        hit("Parler avec Emma")
        send("Je ne sais pas quoi répondre")
        assert "Ton prénom suffit" in section()
        assert t.evaluate("turns.length") == 0
        assert t.locator("nav input").input_value()==""
        t.wait_for_timeout(650)
        t.screenshot(path=f"/tmp/aide-{w}.png")
        hit("Quitter")
        hit("Parler avec Emma")
        send("Sam")
        assert "Nice to meet you, Sam" in section()
        send("I live in Lyon")
        assert "Lyon!" in section()
        send("Comment dire nager en anglais ?")
        assert "swim" in section()
        assert t.evaluate("turns.length") == 2
        send("I like swimming")
        assert "quiet under water" in section()
        assert not t.locator("nav input").input_value()
        hit("Et toi, Emma ?")
        assert "pancakes" in section()
        # Demander un mot n'est pas une aide sur la phrase, mais le mot rejoint les révisions.
        assert t.evaluate("!turns.at(-1).hint && targets.some(x=>x.kind==='word'&&x.form==='swim')")
        hit("Terminer")
        assert len(logs()[0]["turns"]) == 3
        assert not errors, errors
        print(w, "aide, prénom, lieu, mot en français et bilan OK")
        t.context.close()
    browser.close()
    server.shutdown()
