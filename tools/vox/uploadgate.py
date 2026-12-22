#!/usr/bin/env python3
"""Step 14.5: may this film be uploaded for review, and with which words? No AI calls, standard library only.
  python3 -I tools/vox/uploadgate.py --record <id> <film.mp4> <folder>   at the render: writes film.json, the fingerprint of the file, its title
                                                                       and caption, and the commit (which fixes fonts, sounds and drawing code)
  python3 -I tools/vox/uploadgate.py <id> <folder of the check-<id> artifact> [--words-changed]
                                                                       prints {"title", "description", "sha256"}, or STOP and exit 1
It needs a passed film check, open plan and voice gates, and the title and caption of step 7 (.github/posts.json, made by
posts.py in shorts-studio, never by hand). A title or caption changed after the render stops, until --words-changed says it is meant.
Facts that no second model has checked on these very words: the title starts with DRAFT."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from gatecheck import file_sha, words_sha
load = lambda p: json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None

def post_for(vid, posts, check, gates, film, words_changed=False):
    stop = lambda why: sys.exit(f'STOP {vid}: {why}')
    p = posts.get(vid) or stop('no title and caption in .github/posts.json')
    if p.get('words') != words_sha(p['title'], p['description'], p.get('narration', '')): stop('posts.json was edited by hand: make it again with posts.py')
    if not check or not check.get('ok'): stop('the film check failed or did not run')
    if not gates: stop('no gates.json with the film')
    for k in ('plan', 'voice'):
        if gates.get('gates', {}).get(k) != 'ok': stop(f'{k} check is not passed')
    if p.get('facts') == 'fail': stop('the second model found a wrong fact')
    if not film or not film.get('sha256'): stop('no fingerprint of the rendered file')
    if not words_changed and (film.get('title'), film.get('description')) != (p['title'], p['description']):
        stop(f"title or caption changed after the render: {film.get('title')!r} -> {p['title']!r}")
    checked = p.get('facts') == 'ok' and p.get('narration') == gates.get('narration')
    return {'title': (p['title'] if checked else 'DRAFT: ' + p['title'])[:100], 'description': p['description'], 'sha256': film['sha256']}

if __name__ == '__main__':
    posts = load(os.path.join(os.path.dirname(os.path.dirname(HERE)), '.github', 'posts.json')) or {}
    if sys.argv[1] == '--record':
        vid, mp4, d = sys.argv[2:5]; p = posts.get(vid) or {}
        json.dump({'id': vid, 'sha256': file_sha(mp4), 'title': p.get('title'), 'description': p.get('description'), 'commit': os.environ.get('GITHUB_SHA')},
                  open(os.path.join(d, 'film.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False); sys.exit()
    vid, d = sys.argv[1:3]; f = lambda n: load(os.path.join(d, n))
    print(json.dumps(post_for(vid, posts, f('filmcheck.json'), f('gates.json'), f('film.json'), '--words-changed' in sys.argv)))
