#!/usr/bin/env python3
"""Body of upload-private.yml: sends each named film to the owner's n8n, which puts it on YouTube as PRIVATE.
The title, description and hashtags of each film come with the start of the workflow (input `posts`), never from this public repo.
Everything is checked first: one missing or empty field, one film that is not in the runs, or one film whose render did not pass its checks
(check-<id> of the same run: film check, plan and voice gates, the narration its words were made for), and nothing is uploaded.
Then every film is downloaded and compared with the sha256 written at its render, still before the first upload.
The words are read from the event file, and not printed, because the log of a public repo is public. Standard library only."""
import hashlib, json, os, re, subprocess, sys, tempfile, zipfile

REPO = os.environ['GITHUB_REPOSITORY']


def stop(reasons):
    for r in reasons:
        print('STOP', r)
    sys.exit('Nothing was uploaded.')


def text(value):
    return value.strip() if isinstance(value, str) else ''


def words_for(vid, posts):
    """(title, description with the hashtags under it, what is wrong)"""
    post = posts.get(vid)
    if not isinstance(post, dict):
        return '', '', [f'{vid}: no post was sent for it']
    title, description = text(post.get('title')), text(post.get('description'))
    sent = post.get('hashtags')
    tags = [text(t).removeprefix('#') for t in sent] if isinstance(sent, list) else []
    wrong = [f'{vid}: {name} is missing or empty' for name, value in (('title', title), ('description', description), ('hashtags', tags)) if not value]
    if not all(re.fullmatch(r'\w+', t) for t in tags):
        wrong.append(f'{vid}: hashtags has an empty one, or one with a space or a sign in it')
    return title, description + '\n\n' + ' '.join('#' + t for t in tags), wrong


def find_films(ids, runs):
    """{film id: (artifact id, id of its check-<film id> artifact)}, and what is wrong"""
    found, checks = {vid: [] for vid in ids}, {}
    for run in runs:
        r = subprocess.run(['gh', 'api', f'repos/{REPO}/actions/runs/{run}/artifacts?per_page=100'], check=True, stdout=subprocess.PIPE)
        for a in json.loads(r.stdout)['artifacts']:
            if a['name'] in found and not a['expired']:
                found[a['name']].append((a['id'], run))
            if a['name'].startswith('check-') and not a['expired']:
                checks[a['name'].removeprefix('check-'), run] = a['id']
    wrong = [f'{vid}: {len(f)} full films in these runs, not 1' for vid, f in found.items() if len(f) != 1]
    films = {vid: (f[0][0], checks.get((vid, f[0][1]))) for vid, f in found.items() if f}
    return films, wrong + [f'{vid}: no check-{vid} in the run of the film' for vid, (_, check) in films.items() if not check]


def download(artifact, folder):
    with open(os.path.join(folder, 'a.zip'), 'wb') as f:
        subprocess.run(['gh', 'api', f'repos/{REPO}/actions/artifacts/{artifact}/zip'], check=True, stdout=f)
    return zipfile.ZipFile(f.name)


def render_checks(vid, artifact, narration):
    """(sha256 written at the render, what is wrong)"""
    with tempfile.TemporaryDirectory() as d, download(artifact, d) as z:
        def part(name):
            try:
                data = json.loads(z.read(next(n for n in z.namelist() if os.path.basename(n) == name)))
                return data if isinstance(data, dict) else {}
            except (StopIteration, ValueError):
                return {}
        film, gates = part('film.json'), part('gates.json')
        wrong = [] if part('filmcheck.json').get('ok') is True else [f'{vid}: the film check failed or did not run']
    states = gates.get('gates') if isinstance(gates.get('gates'), dict) else {}
    wrong += [f'{vid}: the {k} check is not passed' for k in ('plan', 'voice') if states.get(k) != 'ok']
    if states.get('facts') not in ('ok', 'pending'):
        wrong.append(f'{vid}: the second model found a wrong fact, or the facts gate is missing')
    if not narration or narration != gates.get('narration'):
        wrong.append(f'{vid}: its title and description were made for other words than the film says: make them again with posts.py')
    sha = film.get('sha256')
    if film.get('id') != vid or not (isinstance(sha, str) and re.fullmatch(r'[0-9a-f]{64}', sha)):
        wrong.append(f'{vid}: no fingerprint of the rendered file')
    if states.get('facts') == 'pending':
        print(f'NOTE {vid}: no second model has checked its facts yet. It may go up as private, not be made public')
    return sha, wrong


def fingerprint(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while part := f.read(1 << 20):
            h.update(part)
    return h.hexdigest()


def film_file(artifact, folder, sha):
    """(path of the film, what is wrong)"""
    try:
        with download(artifact, folder) as z:
            path = z.extract(next(n for n in z.namelist() if n.endswith('.mp4')), folder)
    except (subprocess.CalledProcessError, zipfile.BadZipFile, StopIteration):
        return None, 'its full film could not be downloaded, or there is no mp4 in it'
    os.remove(os.path.join(folder, 'a.zip'))
    return path, '' if fingerprint(path) == sha else 'not the file that was rendered'


def send(film, title, description):
    """(YouTube id or None, what n8n answered)"""
    r = subprocess.run(['curl', '-sS', '-w', '\n%{http_code}', '--max-time', '900', '-X', 'POST', os.environ['N8N_UPLOAD_URL'],
                        '-H', 'Authorization: Bearer ' + os.environ['N8N_UPLOAD_TOKEN'],
                        '--form-string', 'title=' + title, '--form-string', 'privacy=private', '--form-string', 'description=' + description,
                        '-F', f'video=@{film};type=video/mp4'], stdout=subprocess.PIPE)
    body, _, code = r.stdout.decode(errors='replace').rpartition('\n')
    try:
        youtube = json.loads(body)['id'] if code.startswith('2') else None
        if youtube is not None and not (isinstance(youtube, str) and re.fullmatch(r'[A-Za-z0-9_-]{11}', youtube)):
            raise ValueError
        return youtube, code
    except (ValueError, KeyError, TypeError):
        return None, code + ' without a YouTube video id'


def main():
    with open(os.environ['GITHUB_EVENT_PATH'], encoding='utf-8') as f:
        inputs = json.load(f)['inputs']
    ids, runs = list(dict.fromkeys(inputs['ids'].split())), list(dict.fromkeys(inputs['runs'].split()))
    if not (os.environ.get('N8N_UPLOAD_URL') and os.environ.get('N8N_UPLOAD_TOKEN')):
        stop(['the secrets N8N_UPLOAD_URL and N8N_UPLOAD_TOKEN are not both set'])
    if not runs or not all(re.fullmatch(r'[0-9]+', r) for r in runs):
        stop(['runs must be run ids, space separated'])
    if not ids or not all(re.fullmatch(r'[A-Za-z0-9._-]+', i) for i in ids):
        stop(['ids must be film ids, space separated'])
    try:
        posts = json.loads(inputs['posts'])
    except ValueError:
        posts = None
    if not isinstance(posts, dict):
        stop(['posts is not a JSON object: {"<film id>": {"title": "...", "description": "...", "hashtags": ["...", "..."]}}'])

    words = {vid: words_for(vid, posts) for vid in ids}
    films, wrong = find_films(ids, runs)
    wrong = [w for *_, some in words.values() for w in some] + wrong
    shas = {}
    for vid, (_, check) in films.items():
        if check:
            post = posts.get(vid)
            shas[vid], some = render_checks(vid, check, text(post.get('narration')) if isinstance(post, dict) else '')
            wrong += some
    if wrong:
        stop(wrong)

    with tempfile.TemporaryDirectory() as d:
        paths = {}
        for vid, (artifact, _) in films.items():
            os.mkdir(os.path.join(d, vid))
            paths[vid], why = film_file(artifact, os.path.join(d, vid), shas[vid])
            wrong += [f'{vid}: {why}'] if why else []
        if wrong:
            stop(wrong)
        upload(films, paths, words, shas)


def upload(films, paths, words, shas):
    failed = 0
    for vid, (artifact, _) in films.items():
        title, description, _ = words[vid]
        youtube, answer = send(paths[vid], title, description)
        os.remove(paths[vid])
        if not youtube:
            print(f'FAILED {vid} (n8n answered {answer})')
            failed += 1
            continue
        print(f'UPLOADED {vid} https://youtu.be/{youtube}')
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(f'| {vid} | https://youtu.be/{youtube} | sha256 {shas[vid]} |\n')
        if subprocess.run(['gh', 'api', '-X', 'DELETE', f'repos/{REPO}/actions/artifacts/{artifact}'], stdout=subprocess.DEVNULL).returncode == 0:
            print(f'  deleted full artifact {vid}')
    print(f'UPLOAD DONE ok={len(films) - failed} failed={failed}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
