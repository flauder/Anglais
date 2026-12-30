"""Run from repo root with Playwright for Python and system Chromium.
Contract fixtures only. Does not verify Gemini connectivity. Set EMMA_HTML to compare another build.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

html = Path(os.getenv("EMMA_HTML", "public/again.html")).read_text()
errors = []
requests = []
def respond(route):
    req = route.request
    if "googleapis.com" not in req.url:
        name = req.url.split("?")[0].rsplit("/", 1)[-1]
        if name.endswith(".js"):
            return route.fulfill(content_type="text/javascript", body=Path("public", name).read_text())
        return route.fulfill(content_type="text/html", body=html)
    token = req.headers["x-goog-api-key"]
    requests.append(token)
    config = req.post_data_json["generationConfig"]
    assert "temperature" not in config
    assert "responseJsonSchema" in config
    prompt = req.post_data_json["contents"][0]["parts"][0]["text"]
    if token == "network":
        return route.abort()
    if token.isdigit():
        return route.fulfill(status=int(token), json={"error":{}})
    if token == "empty":
        return route.fulfill(json={"candidates":[]})
    answer = {"ok":token!="false"}
    if "Tu es Emma" in prompt:
        assert "pass" in config["responseJsonSchema"]["required"]
        # First fixture deliberately omits the verdict.
        answer = dict(line="I love the mountains. Your turn.",fr="Où irais-tu ?",hint="I'd go...")
        if requests.count("mock") > 2:
            answer["pass"] = True
    if "Tu es James" in prompt:
        fields = config["responseJsonSchema"]["required"]
        assert all(k in fields for k in ("vocabulary","understanding","grammar"))
        answer = dict(vocabulary=dict(band="B2",quote="test answer",note="Observation vérifiable"),
                      grammar=dict(band="C1",quote="inventé",note="Exemple inventé"),
                      understanding=dict(band="",quote="",note=""),win="ok",level="B1",fix="fix",next="go",memory="mem",
                      expression="Would",lesson="exp",passes=[True]*4,quiz=[dict(question="A___",a="<hi>",b="b",reason="yes",correct=1)]*3)
    route.fulfill(json={"candidates":[{"content":{"parts":[{"text":json.dumps(answer)}]}}]})

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    t=browser.new_page(viewport={"width":360,"height":740},is_mobile=True,has_touch=True, reduced_motion="reduce", service_workers="block")
    t.route("**/*", respond)
    t.on("pageerror",lambda e: errors.append(str(e)))
    t.set_default_timeout(10000)
    def tap(name):
        t.get_by_role("button",name=name,exact=True).tap()
    t.goto("https://example.test/again.html")
    tap("Mode local · Connecter Gemini")
    assert t.get_by_label("Voix Live").locator("option").count()==30
    t.fill("#secret","mock")
    tap("Couper le son")
    assert t.input_value("#secret")=="mock", "saisie effacée"
    for token,expected in [("","Saisis"),("400","refuse"),("403","refusé"),("404","indisponible"),("429","Quota"),("503","503"),("network","injoignable"),("empty","vide"),("false","confirmer")]:
        t.fill("#secret",token)
        t.tap("#connectBtn")
        t.wait_for_function("!document.querySelector('#connectBtn').disabled")
        assert expected in t.inner_text("#result"),t.inner_text("#result")
        assert t.input_value("#secret")==token
    print("Saisie et neuf erreurs OK")
    t.fill("#secret"," mock ")
    t.press("#secret","Enter")
    t.get_by_text("Connexion réussie").wait_for()
    assert requests.count("mock")==1
    tap("Parler avec Emma")
    t.fill("nav input","draft")
    tap("Aide-moi")
    assert t.input_value("nav input")=="draft"
    for turn in range(4):
        if turn == 1: t.get_by_text("I love the mountains. Your turn.",exact=True).wait_for()
        t.fill("nav input","test answer")
        tap("Envoyer")
    t.get_by_text("Observation vérifiable", exact=False).wait_for()
    assert "Exemple inventé" not in t.inner_text("section") and "B2 estimé" not in t.inner_text("section")
    tap("Ouvrir Déclic")
    tap("<hi>")
    tap("Continuer")
    tap("Évolution")
    t.reload()
    tap("Évolution")
    assert "Avec Emma" in t.inner_text("section")
    assert "mock" not in t.evaluate("JSON.stringify(localStorage)")
    print("Conversation, bilan, Déclic, historique OK")
    tap("Réglages")
    for i in range(8):
        t.locator(".log").nth(i).click()
        tap("Tous les réglages")
    t.locator(".log").first.click()
    tap("Déconnecter")
    assert not t.evaluate("sessionStorage.againKey")
    tap("Fermer")
    tap("Emma")
    tap("Parler avec Emma")
    for value in ["Sam", "In Lyon", "Yes", "I like tea"]:
        t.fill("nav input",value)
        tap("Envoyer")
    tap("Déclic")
    tap("reading")  # Exercice local sur les goûts.
    tap("Continuer")
    print("Réglages, déconnexion et démo OK")
    assert not errors,errors
    t.add_init_script("""sessionStorage.againKey='mock';
      localStorage.againSound='true';
      localStorage.againPrefs=JSON.stringify({realtime:true});
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
        throw new DOMException('Denied','NotAllowedError')
      }}});""")
    t.reload()
    tap("Parler avec Emma")
    t.get_by_text("Accès au micro refusé",exact=False).wait_for()
    tap("Continuer en classique")
    t.locator("nav input").wait_for()
    assert not errors,errors
    print("Refus micro Live et repli classique OK")
