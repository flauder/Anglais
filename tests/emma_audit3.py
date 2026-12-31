"""Corrections du troisième audit : fin de phrase au micro, exigence, stockage plein, modèle Live."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "public"
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
MIC = """window.mics=[];speechSynthesis.speak=u=>setTimeout(()=>u.onend&&u.onend(),20);
window.SpeechRecognition=class{start(){mics.push(this)}
 say(s,final){const r=[{transcript:s}];r.isFinal=final;this.onresult({resultIndex:0,results:[r]})}
 stop(){if(window.noStop)return;setTimeout(()=>{if(window.finalText)this.say(window.finalText,true);this.onend()},60)} abort(){this.onend&&this.onend()}};"""
LIVE = """sessionStorage.againKey='mock';localStorage.againSound='true';localStorage.againPrefs??=JSON.stringify({realtime:true,liveModel:'gemini-3.8-live'});
window.sockets=[];window.bad=['models/gemini-live-1'];
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>new AudioContext().createMediaStreamDestination().stream}});
window.WebSocket=class{constructor(){this.sent=[];this.readyState=1;this.bufferedAmount=0;sockets.push(this);setTimeout(()=>this.onopen(),10)}
 send(x){this.sent.push(JSON.parse(x));if(this.sent.length===1)setTimeout(()=>bad.includes(this.sent[0].setup.model)?this.onclose({code:1008,reason:window.why||'model not found'}):this.push({setupComplete:{}}),10)}
 push(x){return this.onmessage({data:JSON.stringify(x)})} close(){this.readyState=3}};"""
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--autoplay-policy=no-user-gesture-required"])
    def page(init=""):
        t = browser.new_context(viewport=dict(width=412, height=915)).new_page()
        t.errors = []
        t.on("pageerror", lambda e: t.errors.append(str(e)))
        t.on("dialog", lambda d: d.accept())
        t.set_default_timeout(8000)
        t.add_init_script(init)
        t.goto(f"http://127.0.0.1:{server.server_port}/again.html")
        return t
    # « Finir » avant le résultat définitif : la phrase est gardée, une seule fois.
    for last, silent in (("I live in Lyon", False), ("", False), ("", True)):
        t = page(MIC)
        t.evaluate("([l,m])=>{window.finalText=l;window.noStop=m;opt.handsFree=false;opt.length=0;start(1);stop();listen()}", [last, silent])
        t.wait_for_function("mics.length")
        t.evaluate("mics.at(-1).say('I live in Lyon',false)")
        t.get_by_role("button", name="Finir", exact=True).dblclick()
        t.wait_for_function("turns.length===1")
        t.wait_for_timeout(200)
        assert t.evaluate("turns.map(x=>x.a)") == ["I live in Lyon"], t.evaluate("turns")
        assert not t.errors, t.errors
        t.context.close()
    print("Finir : aucune phrase perdue OK")
    # « Yes » validé par Gemini ne fait plus avancer aux étapes avancées.
    t = page("sessionStorage.againKey='mock';localStorage.againSound='false';")
    prompts = []
    def api(route):
        prompts.append(route.request.post_data_json["contents"][0]["parts"][0]["text"])
        route.fulfill(json={"candidates": [{"content": {"parts": [{"text": json.dumps(dict(line="Tell me more.", fr="x", hint="y", **{"pass": True}, assisted=False))}]}}]})
    t.route("https://generativelanguage.googleapis.com/**", api)
    for k, answer, after in ((18, "Yes", 18), (18, "Home is quieter because I have my own office", 19), (3, "Reading", 4)):
        t.evaluate("k=>{go(0);opt.length=0;start(k)}", k)
        t.fill("nav input", answer); t.get_by_role("button", name="Envoyer", exact=True).click()
        t.wait_for_function("!busy&&turns[0]?.result")
        assert t.evaluate("rung") == after, (k, answer, t.evaluate("rung"))
    assert "idée développée" in prompts[0] and "Un mot peut suffire" not in prompts[0] and "Un mot peut suffire" in prompts[2]
    # Mémoire pleine : les phrases à revoir passent, l'alerte reste affichée.
    t.evaluate("""go(0);Core.addTarget(targets,{kind:'word',form:'swim',said:'nager',why:'x',quiz:['a','b','c','d',1]});
      logs.unshift({k:0,date:'x',time:Date.now(),turns:[{q:'a',a:'z'.repeat(6e6)}]});save();draw()""")
    assert t.evaluate("JSON.parse(localStorage.againTargets).length") == 1
    assert "Mémoire de l’appareil pleine" in t.inner_text("[role=alert]")
    t.evaluate("logs.shift();save();draw()")
    assert not t.locator("[role=alert]").count() and not t.errors, t.errors
    t.context.close()
    print("Exigence progressive et mémoire pleine OK")
    # Nouveau modèle refusé : repli automatique, puis mémorisé pour la session.
    t = page(LIVE)
    assert t.evaluate("opt.liveModel") == "gemini-live-1"
    t.evaluate("start(1)")
    t.wait_for_function("sockets.length===2&&streamSession?.processor")
    assert t.evaluate("sockets.map(x=>x.sent[0].setup.model)") == ["models/gemini-live-1", "models/gemini-3.8-live"]
    t.evaluate("""async()=>{const s=sockets[1];await s.push({usageMetadata:{totalTokenCount:120}});
      await s.push({serverContent:{outputTranscription:{text:'What do you do?'}}});
      await s.push({serverContent:{inputTranscription:{text:'comment dire équipe en anglais'}}});
      await s.push({serverContent:{outputTranscription:{text:'You can say team.'}}});
      await s.push({serverContent:{inputTranscription:{text:'I lead a team'}}});
      await s.push({serverContent:{outputTranscription:{text:'Nice.'}}})}""")
    assert t.evaluate("meter.tokens") == 120
    turn = t.evaluate("turns[0]")
    assert turn["a"] == "I lead a team" and not turn["hint"] and turn["q"].startswith("What do you do?"), turn
    t.evaluate("finish()"); t.evaluate("mirror&&showReport()"); t.evaluate("go(0);start(1)")
    t.wait_for_function("sockets.length===3&&streamSession?.processor")
    assert t.evaluate("sockets[2].sent[0].setup.model") == "models/gemini-3.8-live"
    # Clé refusée ou les deux modèles indisponibles : message clair, pas de boucle.
    t.evaluate("go(0);endStream();liveUnavailable='';why='API key not valid';start(1)")
    t.get_by_text("Clé refusée", exact=False).wait_for()
    assert t.evaluate("sockets.length") == 4
    t.evaluate("go(0);why='';bad.push('models/gemini-3.8-live');start(1)")
    t.get_by_text("Accès Live refusé", exact=False).wait_for()
    t.wait_for_timeout(1500)
    assert t.evaluate("sockets.length") == 6
    # Un choix manuel de l'ancien modèle est respecté ensuite.
    t.evaluate("go(0);pref('liveModel','gemini-3.8-live')")
    t.reload()
    assert t.evaluate("opt.liveModel") == "gemini-3.8-live"
    assert not t.errors, t.errors
    print("Modèle Live, repli, jetons et mot demandé OK")
    # Clé mémorisée seulement sur demande, jamais exportée, effacée par « Déconnecter ».
    ok = lambda route: route.fulfill(json={"candidates": [{"content": {"parts": [{"text": '{"ok":true}'}]}}]})
    t = page()
    t.route("https://generativelanguage.googleapis.com/**", ok)
    hit = lambda label: t.get_by_role("button", name=label, exact=True).click()
    def reopen():
        # Application fermée puis rouverte : la session disparaît, l'appareil reste.
        t.evaluate("sessionStorage.clear()")
        t.reload()
    def login(remember):
        t.evaluate("group=4;go(4)")
        t.fill("#secret", "cle-secrete")
        box = t.get_by_label("Mémoriser la clé sur cet appareil")
        assert not box.is_checked()
        if remember: box.check()
        assert t.input_value("#secret") == "cle-secrete"
        hit("Tester et connecter")
        t.get_by_text("Connexion réussie", exact=False).wait_for()
    login(False)
    assert "cle-secrete" not in t.evaluate("JSON.stringify(localStorage)")
    reopen()
    assert t.evaluate("key") == ""
    login(True)
    t.screenshot(path="/tmp/cle.png")
    reopen()
    assert t.evaluate("key") == "cle-secrete"
    assert "Mode local" not in t.inner_text("section")
    t.evaluate("logs.unshift({k:0,date:'x',time:Date.now(),turns:[{q:'a',a:'b'}]});save()")
    with t.expect_download() as d: t.evaluate("exportLogs()")
    assert "cle-secrete" not in Path(d.value.path()).read_text()
    assert "cle-secrete" not in t.evaluate("localStorage.againPrefs+localStorage.againLogs+localStorage.againTargets")
    t.evaluate("group=4;go(4)")
    assert "cle-secrete" not in t.content()
    t.get_by_label("Mémoriser la clé sur cet appareil").uncheck()
    assert t.evaluate("!localStorage.againKeySaved&&key==='cle-secrete'")
    t.get_by_label("Mémoriser la clé sur cet appareil").check()
    assert t.evaluate("!!localStorage.againKeySaved")
    hit("Déconnecter")
    assert t.evaluate("!localStorage.againKeySaved&&!sessionStorage.againKey&&!key")
    reopen()
    assert t.evaluate("key") == "" and not t.errors, t.errors
    print("Clé mémorisée sur demande OK")
    browser.close()
    server.shutdown()
