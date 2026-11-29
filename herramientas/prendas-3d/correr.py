import base64, json, subprocess, time, sys, os
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd='/home/claude/prendas', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
os.makedirs('out', exist_ok=True)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page()
        pg.on('console', lambda m: print('CONSOLE', m.type, m.text[:300]))
        pg.on('requestfailed', lambda r: print('FAIL', r.url)); pg.on('response', lambda r: r.status>=400 and print('HTTP', r.status, r.url)); pg.on('pageerror', lambda e: print('ERROR', e))
        pg.goto('http://127.0.0.1:8765/gen.html' + (('?modo=' + sys.argv[1]) if len(sys.argv) > 1 else ''))
        pg.wait_for_function('window.__listo === true', timeout=180000)
        out = pg.evaluate('window.__out')
        for k, v in out.items():
            if k in ('sudadera', 'camiseta', 'sudadera-noche'):
                open(f'out/{k}.glb', 'wb').write(base64.b64decode(v))
            else:
                open(f'out/{k}.png', 'wb').write(base64.b64decode(v.split(',')[1]))
        b.close()
finally:
    srv.terminate()
