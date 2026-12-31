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
    t=browser.new_page(viewport=dict(width=412,height=915),is_mobile=True,reduced_motion="reduce")
    errors=[]
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.on("dialog",lambda d:d.accept())
    t.set_default_timeout(12000)
    url=f"http://127.0.0.1:{server.server_port}/"
    t.goto(url+'emma.webmanifest')
    t.evaluate("""async()=>{
      for(const name of ["emma:/again.html","emma:/again.html:v2","other-app"])await caches.open(name);
      for(const key of ["againLogs","againTargets","againPrefs"])localStorage[key]="{broken-"+key
    }""")
    t.goto(url+'again.html',wait_until='domcontentloaded')
    assert t.evaluate('local && save() && !logs.length && !targets.length && sound')
    with t.expect_download() as download:
        t.get_by_role('button',name='Exporter le secours',exact=True).click()
    rescued=json.loads(Path(download.value.path()).read_text())
    for k in ['againLogs','againPrefs','againTargets']:
        assert rescued[k+'Backup']==t.evaluate('k=>localStorage[k+"Backup"]',k)=='{broken-'+k
    t.evaluate("clearLogs()")
    assert t.evaluate('localStorage.againLogs==="[]" && save()')
    t.wait_for_function("navigator.serviceWorker.controller!==null")
    names=t.evaluate("caches.keys()")
    assert sorted(names)==['emma:/again.html:v3.1','other-app'],names
    for icon in json.loads((root/'emma.webmanifest').read_text())['icons']:
        assert (root/icon['src']).exists()
        assert t.evaluate('async path=> (await caches.match(path))?.ok',icon['src'])
    def load(data):
        t.evaluate("data=>restore(new File([JSON.stringify(data)],'test.json'))",data)
    client=dict(schema_version=18,errors=[dict(status="active",faultyText="I am agree",correctText="I agree")],settings=dict(apiKey="not-imported"),
                sessions=[dict(id="1700000000000",date="2023-11-14",wordCount=42,priorities=["Past tense"])])
    load(client)
    load(client)
    assert t.evaluate("targets.length===1 && logs.length===1 && logs[0].client.words===42 && !localStorage.againLogs.includes('not-imported')")
    draft=t.evaluate("""()=>{beginStudy('entry');return draftStudy()}""")
    t.evaluate("studies=[];go(0)")
    load([draft,dict(draft,time=draft['time']+1)])
    assert t.evaluate("studies.length===1 && !!draftStudy()")
    t.context.set_offline(True)
    t.reload(wait_until='domcontentloaded')
    assert t.evaluate("!!draftStudy()&&logs.length===1&&local")
    t.evaluate("index=0;go(2)")
    assert 'Past tense' in t.inner_text('section')
    assert not errors,errors
    print("3 sauvegardes brutes, export, import client, brouillon unique, cache et réouverture hors ligne OK")
    browser.close()
    server.shutdown()
