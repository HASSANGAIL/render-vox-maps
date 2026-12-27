#!/usr/bin/env python3
"""The lock on the render and on publishing. No AI calls, standard library only; the same file sits in the render repo.

  python3 -I tools/vox/gatecheck.py videos/<id>            # before a render
  python3 -I tools/vox/gatecheck.py videos/<id> --publish  # before a final file is made public
  python3 -I tools/vox/gatecheck.py videos/<id> --record <film.mp4> <folder>  # at the render: writes <folder>/film.json
videos/<id>/gates.json is written by gates.py. It carries a fingerprint of video.json, timing.json and voice.wav, so a line or a voice
changed after the checks closes the lock again. It stops mistakes, not a person who writes a false gates.json by hand:
the plan and the voice models are not in the render repo, so the checks cannot run again there. Facts still waiting for the second model: it renders and may go up as private,
but it cannot be published.
"""
import hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def file_sha(p): return hashlib.sha256(open(p, "rb").read()).hexdigest()
def narration_sha(lines): return hashlib.sha256('\n'.join(l.strip() for l in lines).encode()).hexdigest()[:16]

def heard_mark(d):
    """The last line of a listening report: which words, cut at which times, in which voice."""
    return 'heard ' + ' '.join(f'{n} {file_sha(os.path.join(d, n))}' for n in ('video.json', 'timing.json', 'voice.wav')) + '\n'
def report_is_current(d, report): return heard_mark(d) in report

def record(d, mp4, folder):
    """At the render: the fingerprint of the file, and the commit, which fixes fonts, sounds and drawing code. The upload compares it."""
    with open(os.path.join(folder, 'film.json'), 'w') as f: json.dump({'id': os.path.basename(os.path.normpath(d)), 'sha256': file_sha(mp4), 'commit': os.environ.get('GITHUB_SHA')}, f, indent=1)

def stamp(d, states):
    lines = [l.get('text', '') for l in json.load(open(os.path.join(d, 'video.json'), encoding='utf-8'))['lines']]
    return {'narration': narration_sha(lines), 'video': file_sha(os.path.join(d, 'video.json')), 
            'timing': file_sha(os.path.join(d, 'timing.json')), 'sound': file_sha(os.path.join(d, 'voice.wav')), 'gates': states}

def undrawable(video, root):
    """What this repo's template cannot draw. An older plan.ts renders a 'cards' film without an error, with the wrong camera."""
    src = os.path.join(root, 'remotion', 'src', 'vox')
    code = ''.join(open(os.path.join(src, n), encoding='utf-8').read() for n in ('model.ts', 'plan.ts') if os.path.exists(os.path.join(src, n)))
    out = [] if video.get('layout') != 'cards' or "layout === 'cards'" in code else ["the template here has no layout 'cards': merge review/vox-cards first"]
    motion = any((l.get('scene') or {}).get('type') == 'motion' for l in video['lines'])
    return out + (["the template here has no motion scenes: merge motion/vox-scenes first"] if motion and "type === 'motion'" not in code else [])

def problems(d, publish=False, root=ROOT):
    p = os.path.join(d, 'gates.json')
    if not os.path.exists(p): return ['no gates.json: run tools/vox/gates.py first (steps 5.5, 8.5, 10.5)']
    s = json.load(open(p)); out = []
    for key, name in (('video', 'video.json'), ('timing', 'timing.json'), ('sound', 'voice.wav')):
        f = os.path.join(d, name)
        if not os.path.exists(f): out.append(f'no {name}')
        elif s.get(key) != file_sha(f): out.append(f'{name} changed after the checks')
    if not out:
        video, timing = (json.load(open(os.path.join(d, f), encoding='utf-8')) for f in ('video.json', 'timing.json'))
        n, t = len(video['lines']), len(timing['lines'])
        if n != t: out.append(f'video.json has {n} lines, timing.json has {t}')
        if s.get('narration') != narration_sha([l.get('text', '') for l in video['lines']]): out.append('gates.json is not about these words')
        out += undrawable(video, root)
    g = s.get('gates', {})
    for k in ('facts', 'plan', 'voice'):
        if g.get(k) != 'ok' and not (k == 'facts' and g.get(k) == 'pending' and not publish): out.append(f'{k}: {g.get(k, "not run")}')
    return out

if __name__ == '__main__':
    if '--heard-mark' in sys.argv: print(heard_mark(sys.argv[1]), end=''); sys.exit()
    if '--record' in sys.argv: record(sys.argv[1], *sys.argv[3:5]); sys.exit()
    bad = problems(sys.argv[1], '--publish' in sys.argv)
    for b in bad: print('STOP ', b)
    print('GATES ' + ('CLOSED' if bad else 'OPEN')); sys.exit(1 if bad else 0)
