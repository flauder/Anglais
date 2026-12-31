"""Robot : les 24 situations de bout en bout, puis des centaines d'appuis au hasard.
Gemini et Live simulés, y compris réponses invalides et coupures."""
import json
import random
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "public"
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
LIVE = """
window.WebSocket=class{constructor(){this.sent=[];this.readyState=1;this.bufferedAmount=0;(window.sockets??=[]).push(this);
  setTimeout(()=>this.onopen?.(),10)}
  send(x){this.sent.push(x);if(this.sent.length===1)setTimeout(()=>{this.push({setupComplete:{}});this.push({sessionResumptionUpdate:{resumable:true,newHandle:'h'}});this.push({serverContent:{outputTranscription:{text:'Tell me more.'}}});this.push({serverContent:{inputTranscription:{text:'I like long walks'}}})},10)}
  push(x){return this.onmessage?.({data:JSON.stringify(x)})} close(){this.readyState=3}};
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
  const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();o.connect(d);o.start();return d.stream}}});
"""
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/again.html"
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--autoplay-policy=no-user-gesture-required"])

    def page(init=None):
        t = browser.new_context(viewport=dict(width=412, height=915), is_mobile=True, has_touch=True, reduced_motion="reduce").new_page()
        t.errors = []
        t.on("pageerror", lambda e: t.errors.append(str(e)))
        t.on("dialog", lambda d: d.accept())
        t.set_default_timeout(8000)
        if init: t.add_init_script(init)
        t.goto(url, wait_until="domcontentloaded")
        return t

    t = page()
    hit = lambda label: t.get_by_role("button", name=label, exact=True).click()
    send = lambda s: (t.fill("nav input[name=answer]", s), hit("Envoyer"))
    hit("Couper le son")
    t.evaluate("opt.length=0;beginStudy('entry')")
    while t.evaluate("!!draftStudy()"):
        t.evaluate("(()=>{const i=byId.get(draftStudy().queue.at(-1));heard=i.id;recordItem(i.id,i.answer)})()")
    for k in range(24):
        t.evaluate("k=>{go(0);start(k)}", k)
        hit("Et toi, Emma ?")
        assert "Your turn" in t.inner_text("h1") or k == 0, k
        for label in ("Aide-moi", "Aide suivante", "Aide suivante"): hit(label)
        assert t.evaluate("steps[rung][3]") in t.inner_text(".coach")
        t.evaluate("k=>{go(0);start(k)}", k)
        send("bla bla bla")
        assert t.evaluate("rung") == k, f"« bla bla bla » accepté à l'étape {k}"
        t.evaluate("k=>{go(0);start(k)}", k)
        send(t.evaluate("steps[rung][3]").replace("I'm Sam.", "Sam"))
        assert t.evaluate("rung") == min(23, k + 1), f"bonne réponse refusée à l'étape {k}"
        hit("Terminer")
        t.wait_for_function("page===2&&!mirror")
        assert "Ton prochain défi" in t.inner_text("section") or "TON PROCHAIN DÉFI" in t.inner_text("section"), k
        # Cours du jour avec l'objectif atteint, puis rechargement.
        t.evaluate("openStudy('lesson')")
        assert "Préparer ma réponse" in t.inner_text("section")
        if k % 6 == 5:
            t.evaluate("beginStudy('daily')")
            for _ in range(4):
                t.evaluate("(()=>{const r=draftStudy(),i=byId.get(r.queue[r.answers.length]);heard=i.id;recordItem(i.id,i.answer);continueStudy()})()")
            assert t.evaluate("studies[0].done&&studies[0].target") == min(23, k + 1)
            assert "À toi de le dire" in t.inner_text("section")
            n = t.evaluate("[logs.length,studies.length]")
            t.reload(wait_until="domcontentloaded")
            t.evaluate("opt.length=0")
            assert t.evaluate("[logs.length,studies.length]") == n and t.evaluate("!isolated.length")
            t.evaluate("openStudy()")
            assert "compétences" in t.inner_text("h1")
        assert not t.errors, (k, t.errors)
    # Une erreur d'affichage laisse toujours une sortie.
    t.evaluate("window.keep=trends;trends=()=>{throw Error('test')};go(2)")
    assert "Tes séances sont enregistrées" in t.inner_text("section")
    assert t.errors == ["test"], t.errors
    t.errors.clear()
    t.evaluate("trends=keep")
    hit("Revenir à l’accueil")
    assert "Xavier" in t.inner_text("section") and not t.errors
    # Prononciation : le silence n'est pas envoyé.
    t.evaluate("""key='mock';window.calls=0;ask=async()=>{calls++;return{score:80,transcript:'x',verdictFr:'ok'}};
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>new AudioContext().createMediaStreamDestination().stream}});openStudy();checkPronunciation()""")
    t.wait_for_function("!pronunciationBusy", timeout=20000)
    assert t.evaluate("calls") == 0 and "rien entendu" in t.inner_text("section")
    t.evaluate("""Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();o.connect(d);o.start();setTimeout(()=>o.stop(),1500);return d.stream}}});checkPronunciation()""")
    t.wait_for_function("!pronunciationBusy", timeout=20000)
    assert t.evaluate("calls") == 1 and t.evaluate("!!localStorage.againPronunciation")
    t.evaluate("clearLogs()")
    assert t.evaluate("!localStorage.againPronunciation&&!pronunciation")
    assert not t.errors, t.errors
    t.context.close()
    print("24 situations, cours, rechargements, écran de secours et prononciation OK")

    steps = int(sys.argv[1]) if len(sys.argv) > 1 else 250
    words = ["Sam", "In Lyon", "I like swim", "bla bla bla", "je ne sais pas", "comment dire nager", "I would travel because I love music",
             "Yesterday I go to work", "I think it could work", "<b>x</b>", "é" * 400, "?"]
    modes = [("local", None), ("local avec son", "sound"), ("Gemini", "key"), ("Live", "live")]
    for m, (name, mode) in enumerate(modes):
        rnd = random.Random(40 + m)
        init = "" if not mode else ("localStorage.againSound??='true';" if mode == "sound" else
            LIVE + "sessionStorage.againKey??='mock';localStorage.againPrefs??=JSON.stringify({realtime:%s,limit:0});" % ("true" if mode == "live" else "false"))
        t = page("speechSynthesis.speak=u=>setTimeout(()=>u.onend?.(),30);" + init)
        def api(route):
            prompt = route.request.post_data or ""
            x = rnd.random()
            if x < .08: return route.abort()
            if x < .16: return route.fulfill(status=rnd.choice([429, 500, 503]), json={"error": {}})
            if x < .22: return route.fulfill(json={"candidates": [{"content": {"parts": [{"text": "pas du json"}]}}]})
            quiz = dict(question="I am responsible ___ it", a="of", b="for", reason="for", correct=2)
            dim = dict(band="B1", quote="I would travel because I love music", note="Bien")
            out = dict(line="Nice! Tell me more.", fr="Raconte.", hint="I like it.", **{"pass": rnd.random() < .6}, assisted=rnd.random() < .2, ok=True)
            if "Tu es James" in prompt:
                out = dict(win="a", fix="b", level="c", next="d", memory="e", expression="f", lesson="g", understanding=dim, vocabulary=dim, grammar=dim,
                           quiz=[quiz] * 3, passes=[True], verifiedTargetIds=[], targets=[dict(kind="error", ruleKey="like", said="I like swim", form="I like swimming.", why="ing", skill=2, quiz=quiz)])
            route.fulfill(json={"candidates": [{"content": {"parts": [{"text": json.dumps(out)}]}}]})
        t.route("https://generativelanguage.googleapis.com/**", api)
        trail = []
        for n in range(steps):
            x = rnd.random()
            if x < .03:
                t.reload(wait_until="domcontentloaded"); trail.append("reload"); continue
            if x < .05: t.context.set_offline(rnd.random() < .4)
            if mode == "live" and x < .12:
                t.evaluate("c=>{const s=window.sockets?.at(-1);if(s&&s.readyState===1){c?s.onclose?.({code:c}):s.push({goAway:{}})}}", rnd.choice([0, 1006, 1008, 1011]))
                trail.append("coupure")
            box = t.locator("nav input:visible, .build input:visible")
            if box.count() and rnd.random() < .5:
                value = rnd.choice(words)
                try:
                    box.first.fill(value, timeout=1000); box.first.press("Enter", timeout=1000); trail.append("texte " + value[:20])
                except Exception: pass
            else:
                names = t.evaluate("""[...document.querySelectorAll('main button, main summary')].map((b,i)=>[i,b.disabled?'':(b.getAttribute('aria-label')||b.textContent).trim().slice(0,40)])
                    .filter(([i,x])=>x&&!/Exporter|Installer|Déconnecter|conserver|Réinitialiser/i.test(x))""")
                if names:
                    i, label = rnd.choice(names); trail.append(label)
                    t.evaluate("i=>[...document.querySelectorAll('main button, main summary')][i]?.click()", i)
            t.wait_for_timeout(rnd.choice([0, 5, 60]))
            state = t.evaluate("({text:document.querySelector('#copy').innerText.trim().length,exits:document.querySelectorAll('main button').length,bad:/undefined|NaN|\\[object/.test(document.querySelector('main').innerText)})")
            assert not t.errors, (name, n, t.errors, trail[-12:])
            assert state["text"] and state["exits"] and not state["bad"], (name, n, state, trail[-12:], t.inner_text("main")[:400])
        t.context.set_offline(False)
        saved = t.evaluate("[logs.length+studies.length+isolated.length, JSON.parse(localStorage.againLogs||'[]').length]")
        t.evaluate("step>=0&&(mirror?showReport():finish())")
        t.evaluate("mirror&&showReport()")
        t.reload(wait_until="domcontentloaded")
        assert t.evaluate("!isolated.length"), (name, t.evaluate("isolated"))
        assert not t.errors, (name, t.errors)
        print(name, steps, "actions au hasard OK ·", saved[0], "séances")
        t.context.close()
    browser.close()
    server.shutdown()
