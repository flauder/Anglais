"""Chromium avec son actif. Gemini, Live et reconnaissance simulés, horloge avancée de 7 jours."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "public"
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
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

    common = """
    window.routes=[];window.spoken=[];
    Object.defineProperty(navigator,'audioSession',{value:{set type(x){routes.push(x)}}});
    const originalSpeak=speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak=u=>{spoken.push(u.text);originalSpeak(u)};
    """
    android = """
    window.mics=[];
    window.SpeechRecognition=class {
      start(){mics.push(this)}
      abort(){this.onend()}
      emit(s){const r=[{transcript:s}];r.isFinal=true;this.onresult({resultIndex:0,results:[r]})}
    };
    """
    first="I am responsible of a team"
    later="Now I'm responsible for training two colleagues"
    quiz=dict(question="I am responsible ___ a team",a="of",b="for",reason="Responsible for",correct=2)
    item=dict(kind="error",ruleKey="responsible-for",said=first,form="I am responsible for a team.",why="On dit responsible for.",skill=1,quiz=quiz)
    for live in (False,True):
        prompts=[]
        ids=[]
        def api(route):
            prompt=route.request.post_data_json["contents"][0]["parts"][0]["text"]
            prompts.append(prompt)
            answer=dict(win="OK",level="A2",fix="Correction",next="Suite",memory="Travail",expression="Team",lesson="Team",passes=[True],quiz=[quiz]*3,targets=[] if ids else [item],verifiedTargetIds=ids)
            route.fulfill(json={"candidates":[{"content":{"parts":[{"text":json.dumps(answer)}]}}]})

        t,hit=page((LIVE if live else "sessionStorage.againKey='mock';localStorage.againSound='true';")+common+android+"""
        window.offset=0;const Native=Date;window.Date=class extends Native {constructor(...a){super(...(a.length?a:[Native.now()+offset]))}static now(){return Native.now()+offset}};
        """)
        t.route("https://generativelanguage.googleapis.com/**",api)
        t.evaluate("""()=>{
          const now=Date.now(),queue=[];
          for(let n=0;n<20;n++)queue.push(bank.find(i=>i.axis===schedule[n%5]&&!queue.includes(i.id)).id);
          studies.push({study:1,k:0,turns:[],mode:'entry',queue,target:0,answers:queue.map(id=>({id,text:byId.get(id).answer,skip:false})),time:now-864e5,date:dayKey(new Date(now-864e5)),done:true});
          opt.length=1;save();draw()
        }""")

        def speak(phrase):
            t.wait_for_function("rec && mics.length")
            t.evaluate("s=>{const m=mics.at(-1);m.emit(s);m.onend()}",phrase)

        def chat(phrase):
            t.evaluate("start(1)")
            if live:
                t.wait_for_function("streamSession?.processor")
                t.evaluate("""async s=>{
                  const ws=sockets.at(-1)
                  await ws.push({serverContent:{outputTranscription:{text:'What do you do?'}}})
                  await ws.push({serverContent:{inputTranscription:{text:s}}})
                }""",phrase)
                hit("Terminer")
            else:
                speak(phrase)

        try:
            chat(first)
            t.wait_for_function("mirror?.target && rec")
            ids.append(t.evaluate("targets[0].id"))
            assert t.evaluate("spoken.filter(x=>x.startsWith('One last')).length===1")
            if live:
                hit("Passer")
                t.wait_for_function("page===2&&!mirror")
                assert t.evaluate("targets[0].state==='spotted'")
            else:
                t.screenshot(path="/tmp/s2mirror.png")
                speak("Um, I'm responsible for a team")
                t.wait_for_function("page===2&&!mirror&&targets[0].state==='mirrored'")
                assert t.evaluate("targets[0].due-Core.civilDay(Date.now())===3 && logs[0].turns.length===1")
                hit("Ouvrir Déclic")
                hit("for")
                hit("Continuer")
                # Déclic le jour même : la phrase reste prévue à J+3.
                assert t.evaluate("targets[0].state==='mirrored'&&targets[0].stage===1&&targets[0].due-Core.civilDay(Date.now())===3")
            t.evaluate("offset=7*86400000;go(0)")
            assert t.evaluate("dailyPlan().memory.length===1")
            assert t.evaluate("context().includes(targets[0].id)")
            # Branche indépendante pour ne pas souffler la réponse avant la conversation libre.
            copy=browser.new_context(storage_state=t.context.storage_state(),viewport=dict(width=412,height=915))
            lesson=copy.new_page()
            lesson.set_default_timeout(5000)
            lesson.clock.set_fixed_time(t.evaluate("Date.now()"))
            lesson.goto(url)
            lesson.evaluate("openStudy('lesson')")
            lesson.get_by_role("button",name="À moi d’essayer").click()
            assert lesson.evaluate("draftStudy().recallId")==ids[0]
            assert quiz["question"] in lesson.locator("body").inner_text()
            lesson.get_by_role("button",name="for",exact=True).click()
            assert lesson.evaluate("draftStudy().recallResult==='ok'&&targets[0].state==='drilled'")
            copy.close()
            chat(later)
            t.wait_for_function("page===2&&!mirror&&targets[0].state==='autonomous'")
            assert t.evaluate("logs[0].verifiedTargetIds")==ids
            assert t.evaluate("JSON.parse(localStorage.againTargets)[0].proof.quote")==later
            assert t.evaluate("!dailyPlan().memory.length && targets[0].proof.voice")
            assert ids[0] in prompts[-1] and len(prompts)==2
            assert not t.errors,t.errors
            print("Live avec Passer" if live else "Classique avec Miroir et Déclic","J0 → J+7 OK")
        except Exception:
            print(t.errors,t.locator('body').inner_text()[:600],t.evaluate("JSON.stringify({targets,turns,spoken})")[:900])
            raise
        t.context.close()
    browser.close()
