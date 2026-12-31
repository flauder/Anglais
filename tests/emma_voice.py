"""Son activé dans Chromium. Reconnaissance et API simulées. Véritable Web Audio
avec un signal de test, sans souffle humain, ni appareil Apple/Android physique."""
import base64
import io
import wave
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'public'
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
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
ios = """
sessionStorage.againKey='test-only';
Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'});
Object.defineProperty(navigator,'standalone',{value:true});
window.SpeechRecognition=window.webkitSpeechRecognition=undefined;
window.inputs=[];
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
  const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();
  o.connect(d); o.start(); o.stop(a.currentTime+.55);
  inputs.push(d.stream); return d.stream;
}}});
"""
with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/again.html'
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--autoplay-policy=no-user-gesture-required'])
    def scenario(script):
        t=browser.new_page(viewport=dict(width=412,height=915),is_mobile=True,has_touch=True,reduced_motion="reduce")
        t.errors=[]
        t.on("pageerror",lambda e:t.errors.append(str(e)))
        t.on("dialog",lambda d:d.accept())
        t.add_init_script(common+script)
        t.set_default_timeout(12000)
        t.goto(url,wait_until="domcontentloaded")
        return t
    t=scenario(android)
    t.get_by_role('button',name='Parler avec Emma',exact=True).click()
    t.wait_for_function('mics.length===1')
    t.evaluate("mics[0].onerror({error:'no-speech'});mics[0].onend()")
    t.wait_for_timeout(5100)
    assert t.evaluate('sound && !help && !used && !current.assisted && !turns.length && spoken.length===1')
    assert t.get_by_role("button",name="Prends ton temps · Besoin d’aide ?",exact=True).is_visible()
    t.screenshot(path='/tmp/eloqa-silence.png')
    t.evaluate("mics[1].emit('My name');mics[1].emit('My name');mics[1].onend()")
    t.wait_for_function('mics.length===3')
    t.evaluate("mics[2].emit('name is Alex');mics[2].onend();mics[1].emit('late')")
    t.wait_for_function('turns.length===1 && spoken.length===2')
    assert t.evaluate("mics.every(m=>m.continuous===false)&&turns[0].voice&&!turns[0].hint&&turns[0].a==='My name is Alex'")
    t.wait_for_function("rec!==null")
    t.get_by_role("button",name="Pause",exact=True).click()
    assert t.evaluate("!rec&&routes.at(-1)==='playback'")
    assert not t.errors,t.errors
    t.close()
    print("Android simulé · silence 5 s, doublons, reprise et pause OK")
    t=scenario(ios)
    audio=[]
    def api(route):
        parts=route.request.post_data_json['contents'][0]['parts']
        if 'inlineData' in parts[0]:
            audio.append(parts)
            reply='{"transcript":"My name Alex"}'
        else:
            reply='{"line":"Where do you live?","fr":"Où habites-tu ?","hint":"I live in","pass":true,"assisted":false}'
        route.fulfill(json={'candidates':[{'content':{'parts':[{'text':reply}]}}]})
    t.route('https://generativelanguage.googleapis.com/**',api)
    t.get_by_role('button',name='Parler avec Emma',exact=True).click()
    t.wait_for_function('turns.length===1')
    t.evaluate("pauseTurn()")
    assert len(audio)==1 and 'verbatim' in audio[0][1]['text']
    assert audio[0][0]['inlineData']['mimeType']=='audio/wav'
    with wave.open(io.BytesIO(base64.b64decode(audio[0][0]['inlineData']['data']))) as w:
        assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(16000,1,2)
        assert any(w.readframes(w.getnframes()))
    assert t.evaluate("turns[0].a==='My name Alex'&&turns[0].voice&&sound&&inputs.every(s=>!s.active)")
    assert t.evaluate("routes.includes('play-and-record')&&routes.at(-1)==='playback'")
    assert not t.errors,t.errors
    print("iOS simulé · PCM 16 kHz, verbatim Gemini simulé et libération du micro OK")
    t.close()
    # Test the iOS routing rule even when webkitSpeechRecognition exists.
    t=scenario(ios+"""
      window.webkitSpeechRecognition=class{constructor(){throw Error('wrong route')}};
      navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>window.grant=resolve);
    """)
    t.get_by_role('button',name='Parler avec Emma',exact=True).click()
    t.wait_for_function("typeof grant==='function'")
    t.get_by_role('button',name='Pause',exact=True).click()
    t.evaluate("""()=>{
      const ctx=new AudioContext();
      window.late=ctx.createMediaStreamDestination().stream;
      grant(late);
    }""")
    t.wait_for_function("!late.active")
    assert t.evaluate("!rec&&paused&&!turns.length&&routes.at(-1)==='playback'")
    assert not t.errors,t.errors
    t.close()
    t=scenario(ios+"""
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')};
    """)
    t.get_by_role('button',name='Parler avec Emma',exact=True).click()
    t.get_by_text('Autorise le micro',exact=False).wait_for()
    assert t.evaluate("!rec&&!turns.length&&routes.at(-1)==='playback'")
    assert not t.errors,t.errors
    print("Autorisation tardive et refus du micro OK")
    browser.close()
    server.shutdown()
