import json, subprocess, sys, urllib.request

def run(*args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print('FAILED:', ' '.join(args)); print(r.stdout); print(r.stderr); sys.exit(1)
    return r.stdout

run('git', 'init', '-b', 'main')
run('git', 'add', '-A')
run('git', 'commit', '-m', 'Velocity Frontier — high-speed 3D action platformer')
print('committed:', run('git', 'log', '--oneline').strip())

# Stored GitHub credential (username/password via Git Credential Manager)
out = run('git', 'credential', 'fill', input='protocol=https\nhost=github.com\n\n')
cred = dict(line.split('=', 1) for line in out.strip().splitlines() if '=' in line)
token = cred.get('password', '')
assert token, 'no stored GitHub credential found'

def api(method, path, payload=None):
    req = urllib.request.Request(
        'https://api.github.com' + path,
        method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={'Authorization': f'token {token}', 'Accept': 'application/vnd.github+json',
                 'Content-Type': 'application/json', 'User-Agent': 'velocity-frontier-publish'})
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.load(resp)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e) if e.fp else {}

status, repo = api('POST', '/user/repos', {
    'name': 'velocity-frontier', 'private': False,
    'description': 'Velocity Frontier — a high-speed 3D action platformer in the browser (Three.js, no external assets).',
    'homepage': 'https://quimmedes.github.io/velocity-frontier/'})
if status == 422:  # already exists
    status, repo = api('GET', '/repos/quimmedes/velocity-frontier')
    print('repo already exists, reusing it')
print('repo:', status, repo.get('full_name'), repo.get('html_url'))

run('git', 'remote', 'remove', 'origin') if subprocess.run(['git', 'remote'], capture_output=True, text=True).stdout.count('origin') else None
run('git', 'remote', 'add', 'origin', 'https://github.com/quimmedes/velocity-frontier.git')
run('git', 'push', '-u', 'origin', 'main')
print('pushed to origin/main')

status, pages = api('PUT', '/repos/quimmedes/velocity-frontier/pages', {'source': {'branch': 'main', 'path': '/'}})
if status in (409, 422):  # already enabled / needs re-check
    status, pages = api('GET', '/repos/quimmedes/velocity-frontier/pages')
print('pages:', status, json.dumps(pages)[:300])
print('LIVE AT:', pages.get('html_url', 'https://quimmedes.github.io/velocity-frontier/'))
