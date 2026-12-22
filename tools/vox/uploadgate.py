#!/usr/bin/env python3
"""Step 14.5: may this film be uploaded for review, and with which words? No AI calls, standard library only.
  python3 -I tools/vox/uploadgate.py <id> <folder of the check-<id> artifact>   prints {"title", "description"}, or STOP and exit 1
It needs a passed film check, open plan and voice gates, and the title and caption of step 7 (.github/posts.json, made by
posts.py in shorts-studio). Facts that no second model has checked on these very words: the title starts with DRAFT."""
import json, os, sys

def post_for(vid, posts, film, gates):
    stop = lambda why: sys.exit(f'STOP {vid}: {why}')
    p = posts.get(vid) or stop('no title and caption in .github/posts.json')
    if not film or not film.get('ok'): stop('the film check failed or did not run')
    if not gates: stop('no gates.json with the film')
    for k in ('plan', 'voice'):
        if gates.get('gates', {}).get(k) != 'ok': stop(f'{k} check is not passed')
    if p.get('facts') == 'fail': stop('the second model found a wrong fact')
    checked = p.get('facts') == 'ok' and p.get('narration') == gates.get('narration')
    return {'title': (p['title'] if checked else 'DRAFT: ' + p['title'])[:100], 'description': p['description']}

if __name__ == '__main__':
    vid, d = sys.argv[1:3]; root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    load = lambda p: json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None
    print(json.dumps(post_for(vid, load(os.path.join(root, '.github', 'posts.json')) or {}, load(os.path.join(d, 'filmcheck.json')), load(os.path.join(d, 'gates.json')))))
