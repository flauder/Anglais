"""Chromium : bilans existants, mémoire des erreurs, reconnexion Live (serveur Google simulé).
Ne vérifie pas la connexion réelle à Gemini."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "public"
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
AGE = "()=>{const t=JSON.parse(localStorage.againTargets);t.forEach(x=>x.due-=30);localStorage.againTargets=JSON.stringify(t)}"
LIVE = """
sessionStorage.againKey='mock';localStorage.againSound='true';
localStorage.againPrefs=JSON.stringify({realtime:true});
window.sockets=[];
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
  const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();o.connect(d);o.start();
  window.mic=d.stream;return d.stream}}});
window.WebSocket=class{constructor(){this.sent=[];this.readyState=1;this.bufferedAmount=0;sockets.push(this);setTimeout(()=>this.onopen(),10)}
  send(x){this.sent.push(JSON.parse(x));if(this.sent.length===1)setTimeout(()=>this.push({setupComplete:{}}),10)}
  push(x){return this.onmessage({data:JSON.stringify(x)})}
  close(){this.readyState=3}};
"""
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/again.html"
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--autoplay-policy=no-user-gesture-required"])

    def page(init=None):
        ctx = browser.new_context(viewport=dict(width=412, height=915), is_mobile=True, has_touch=True, reduced_motion="reduce")
        t = ctx.new_page()
        t.errors = []
        t.on("pageerror", lambda e: t.errors.append(str(e)))
        t.on("dialog", lambda d: d.accept())
        t.set_default_timeout(10000)
        if init: t.add_init_script(init)
        t.goto(url, wait_until="domcontentloaded")
        return t, lambda label: t.get_by_role("button", name=label, exact=True).click()

    # Une progression enregistrée par la version précédente reste intacte.
    t, hit = page()
    old = t.evaluate("""()=>{
      const now=Date.now(),queue=[];
      for(let n=0;n<20;n++)queue.push(bank.find(i=>i.axis===schedule[n%5]&&!queue.includes(i.id)).id);
      const entry={study:1,k:0,turns:[],mode:'entry',queue,target:0,answers:queue.map(id=>({id,text:byId.get(id).answer,skip:false})),time:now-864e5,date:dayKey(new Date(now-864e5)),done:true};
      const talk={time:now-5e6,ai:false,path:true,opening:0,nextStep:2,date:'hier',k:0,coachVersion:1,demo:false,turns:[{q:"Where do you live?",a:"In Lyon",skill:1,hint:false,demo:false}]};
      const text=JSON.stringify([talk,entry]);localStorage.againLogs=text;return text}""")
    t.reload(wait_until="domcontentloaded")
    assert "Cap B2" in t.inner_text(".cockpit")
    assert t.evaluate("logs.length===1&&studies.length===1&&position(false)===2")
    hit("Couper le son")
    assert t.evaluate("localStorage.againLogs") == old
    t.evaluate("openStudy()")
    text = t.inner_text("section")
    assert "Prononciation · non évaluée" in text and "Prochain palier" in text
    assert t.evaluate("document.body.scrollWidth<=innerWidth")
    t.wait_for_timeout(500)
    t.screenshot(path="/tmp/v2-radar.png")
    hit("Fermer")
    hit("Parler avec Emma")
    assert "What do you like doing?" in t.inner_text("h1") and "Xavier" in t.inner_text("h1")
    # Erreur et mot demandé reviennent dans Déclic, une réponse vague n'y entre pas.
    t.fill("nav input", "I like swim"); hit("Envoyer")
    t.fill("nav input", "comment dire nager"); hit("Envoyer")
    t.fill("nav input", "blue"); hit("Envoyer")
    hit("Terminer")
    assert sorted(t.evaluate("targets.map(x=>x.form)")) == ["I like swimming.", "swim"], t.evaluate("targets")
    t.evaluate(AGE)
    t.reload(wait_until="domcontentloaded")
    assert "2 rappels" in t.inner_text(".cockpit")
    t.screenshot(path="/tmp/v2-home.png")
    hit("Déclic")
    q = t.evaluate("lesson.quiz[0]")
    hit(q[3 - q[4]]); hit(q[q[4]]); hit("Continuer")
    assert t.evaluate("lesson.target.stage===0&&Core.dueTargets(targets).length===1"), "un échec corrigé reste un échec"
    hit("Déclic")
    q = t.evaluate("lesson.quiz[0]")
    hit(q[q[4]]); hit("Continuer"); hit("Refaire"); hit(q[q[4]]); hit("Continuer")
    assert t.evaluate("lesson.target.stage") == 1
    # Export puis import dans un profil neuf.
    with t.expect_download() as d: t.evaluate("exportLogs()")
    data = Path(d.value.path()).read_bytes()
    assert not t.errors, t.errors
    n = t.evaluate("logs.length")
    t.context.close()
    t, hit = page()
    t.evaluate("group=3;go(4)")
    t.locator("input[type=file]").set_input_files(dict(name="b.json", mimeType="application/json", buffer=data))
    t.wait_for_function("targets.length===2&&studies.length===1")
    assert t.evaluate("logs.length") == n
    t.evaluate("pref('keep',false)")
    assert t.evaluate("!localStorage.againTargets&&!localStorage.againLogs")
    assert not t.errors, t.errors
    t.context.close()
    print("bilans existants, rappels, export et import OK")

    # Live : coupure Google, reprise avec jeton, micro coupé conservé.
    t, hit = page(LIVE)
    hit("Parler avec Emma")
    t.wait_for_function("streamSession?.processor&&sockets[0].sent.some(x=>x.realtimeInput?.audio)")
    assert t.evaluate("sockets[0].sent.filter(x=>x.realtimeInput?.text).length") == 1
    t.evaluate("sockets[0].push({sessionResumptionUpdate:{resumable:true,newHandle:'jeton'}})")
    hit("Couper le micro")
    t.evaluate("sockets[0].push({goAway:{}})")
    t.wait_for_function("sockets.length===2&&streamSession?.processor")
    assert t.evaluate("sockets[1].sent[0].setup.sessionResumption.handle") == "jeton"
    assert t.evaluate("streamSession.mute&&!mic.getAudioTracks()[0].enabled")
    t.wait_for_timeout(500)
    assert t.evaluate("sockets[1].sent.length") == 1, "rien ne part micro coupé, pas de second bonjour"
    # Quitter pendant l'attente ne rouvre pas le micro.
    t.evaluate("sockets[1].push({goAway:{}})")
    hit("Quitter")
    t.wait_for_timeout(1800)
    assert t.evaluate("sockets.length===2&&!streamSession&&step<0")
    # Sans jeton, repli classique.
    hit("Parler avec Emma")
    t.wait_for_function("sockets.length===3&&streamSession?.processor")
    t.evaluate("sockets[2].onclose({code:1006})")
    t.get_by_text("Live indisponible", exact=False).wait_for()
    assert not t.errors, t.errors
    t.context.close()
    print("reconnexion Live simulée OK")
    browser.close()
    server.shutdown()
