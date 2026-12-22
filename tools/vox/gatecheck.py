#!/usr/bin/env python3
"""The lock on the render and on publishing. No AI calls, standard library only; the same file sits in the render repo.

  python3 -I tools/vox/gatecheck.py videos/<id>            # before a render
  python3 -I tools/vox/gatecheck.py videos/<id> --publish  # before a final file is made public
videos/<id>/gates.json is written by gates.py. It carries a fingerprint of video.json, timing.json and voice.wav, so a line or a voice
changed after the checks closes the lock again. Facts still waiting for the second model: it renders and Hassan may see it,
marked as a draft, but it cannot be published.
"""
import hashlib, json, os, sys

def file_sha(p): return hashlib.sha256(open(p, "rb").read()).hexdigest()
def narration_sha(lines): return hashlib.sha256('\n'.join(l.strip() for l in lines).encode()).hexdigest()[:16]

def heard_mark(d):
    """The last line of a listening report: which words and which voice were heard."""
    return f"heard text {file_sha(os.path.join(d, 'video.json'))} voice {file_sha(os.path.join(d, 'voice.wav'))}\n"
def report_is_current(d, report): return heard_mark(d) in report

def stamp(d, states):
    lines = [l.get('text', '') for l in json.load(open(os.path.join(d, 'video.json'), encoding='utf-8'))['lines']]
    return {'narration': narration_sha(lines), 'video': file_sha(os.path.join(d, 'video.json')), 
            'timing': file_sha(os.path.join(d, 'timing.json')), 'sound': file_sha(os.path.join(d, 'voice.wav')), 'gates': states}

def problems(d, publish=False):
    p = os.path.join(d, 'gates.json')
    if not os.path.exists(p): return ['no gates.json: run tools/vox/gates.py first (steps 5.5, 8.5, 10.5)']
    s = json.load(open(p)); out = []
    for key, name in (('video', 'video.json'), ('timing', 'timing.json'), ('sound', 'voice.wav')):
        f = os.path.join(d, name)
        if not os.path.exists(f): out.append(f'no {name}')
        elif s.get(key) != file_sha(f): out.append(f'{name} changed after the checks')
    if not out:
        n, t = (len(json.load(open(os.path.join(d, f), encoding='utf-8'))['lines']) for f in ('video.json', 'timing.json'))
        if n != t: out.append(f'video.json has {n} lines, timing.json has {t}')
    g = s.get('gates', {})
    for k in ('facts', 'plan', 'voice'):
        if g.get(k) != 'ok' and not (k == 'facts' and g.get(k) == 'pending' and not publish): out.append(f'{k}: {g.get(k, "not run")}')
    return out

if __name__ == '__main__':
    if '--heard-mark' in sys.argv: print(heard_mark(sys.argv[1]), end=''); sys.exit()
    bad = problems(sys.argv[1], '--publish' in sys.argv)
    for b in bad: print('STOP ', b)
    print('GATES ' + ('CLOSED' if bad else 'OPEN')); sys.exit(1 if bad else 0)
