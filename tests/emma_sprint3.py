"""Chromium mobile. Parcours réel de l'interface, aucune clé Gemini."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'public'
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':412,'height':915},is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/again.html')
    assert page.evaluate('steps.length')>=24
    assert page.evaluate('entryCount')==30
    assert page.evaluate('bank.filter(i=>i.axis===3&&i.band==="C1").length')>=2
    page.evaluate("beginStudy('entry')")
    for i in range(30):
        item=page.evaluate('byId.get(draftStudy().queue[draftStudy().answers.length])')
        if item['axis']==2:
            page.evaluate('(id)=>{heard=id;draw()}',item['id'])
        if item['axis']==4 and not item['other']:
            page.locator('.build input').fill(item['answer'])
            page.get_by_role('button',name='Valider').click()
        else:
            page.get_by_role('button',name=item['answer'],exact=True).click()
    assert page.evaluate('baseline().answers.length')==30
    print(page.evaluate('evidence().map(x=>({score:x.score,levels:x.trials.map(a=>byId.get(a.id).band)}))'))
    assert page.evaluate('evidence().every(x=>x.score===5)')
    assert 'Reconnaissance' in page.evaluate('evidence()[0].source')
    oral=page.evaluate("""()=>{
      const answers=['I work in a small team','We discuss projects every day','I think this helps us'];
      const turns=answers.map((a,i)=>({a,q:'Question '+i,hint:false,voice:false}));
      const record={ai:true,time:Date.now(),date:'aujourd’hui',k:0,turns,
        report:{grammar:{band:'B2',quote:'I work in a small team.',note:'Phrase construite.'}}};
      logs.unshift(record);
      const typed=oralProof(record,'grammar');
      turns.forEach(t=>t.voice=true);
      const spoken=oralProof(record,'grammar');
      logs.shift();return {typed,spoken:spoken?.band}
    }""")
    assert oral=={'typed':None,'spoken':'B2'},oral
    assert not errors,errors
    page.evaluate("go(0);start(23)")
    assert page.evaluate('rung')==23
    assert page.evaluate('current.line')
    page.evaluate('support()')
    assert page.evaluate('helpStage===1 && !used')
    page.evaluate('support()')
    assert page.evaluate('helpStage===2 && used && !current.assisted')
    page.evaluate('support()')
    assert page.evaluate('helpStage===3 && current.assisted')
    assert not errors,errors
    print('30 réponses, C1 sur cinq axes, 24 situations, aucune erreur JavaScript OK')
    browser.close()
