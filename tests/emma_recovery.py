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
        def turn(n, **extra):
            return dict(q="Question "+str(n), a="Answer "+str(n), result="autonome", **extra)

        good = dict(date="01/01", time=1, k=0, ai=True, path=True,
                    turns=[turn(1, voice=True), turn(2, voice=True, hint=True),
                           turn(3, voice=True), turn(4, voice=False)])
        broken = [None, {"turns":[None]}, {"study":1, "turns":[], "queue":["old"]}]
        t.evaluate("data=>localStorage.againLogs=JSON.stringify(data)", [good, *broken])
        t.reload(wait_until="domcontentloaded")
        assert t.evaluate("local && logs.length===1 && isolated.length===3")
        assert "2 sur 3" in t.evaluate("microphoneSummary()")
        assert "Answer 4" not in t.evaluate("microphoneSummary()")
        assert t.evaluate("save()")
        assert t.evaluate("JSON.parse(localStorage.againLogs).slice(-3)") == broken
        t.evaluate("data=>restore(new File([JSON.stringify(data)],'data.json'))",
                   [dict(good, time=2, demo=True), {"unknown":True}])
        t.reload(wait_until="domcontentloaded")
        assert t.evaluate("logs.length===2 && isolated.length===4")
        assert "2 sur 3" in t.evaluate("microphoneSummary()")
        assert not errors, errors
        print(w, "OK")
        t.close()
    browser.close()
