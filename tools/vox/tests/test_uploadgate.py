"""python3 -I tools/vox/tests/test_uploadgate.py"""
import json, os, subprocess, sys, tempfile, unittest, zipfile
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, HERE)
import uploadgate as u
from gatecheck import file_sha, words_sha
def post(facts='ok', title='T', narration='abc'): return {'title': title, 'description': 'D', 'narration': narration, 'facts': facts, 'words': words_sha(title, 'D', narration)}
POSTS = {'12-x': post()}
def film(**k): return {'title': 'T', 'description': 'D', 'sha256': 'f' * 64, 'commit': 'c', **k}
FC, GATES = {'ok': True}, {'narration': 'abc', 'gates': {'plan': 'ok', 'voice': 'ok', 'facts': 'pending'}}
def go(posts=POSTS, fc=FC, gates=GATES, f=None, **k): return u.post_for('12-x', posts, fc, gates, f or film(), **k)
class Upload(unittest.TestCase):
    def test_a_checked_film_goes_with_its_own_title_caption_and_fingerprint(self):
        self.assertEqual(go(), {'title': 'T', 'description': 'D', 'sha256': 'f' * 64})
    def test_facts_not_checked_yet_is_marked_as_a_draft(self):
        self.assertTrue(go({'12-x': post('pending')})['title'].startswith('DRAFT'))
    def test_facts_checked_on_other_words_is_a_draft_too(self):
        self.assertTrue(go(gates={**GATES, 'narration': 'zzz'}, words_changed=True)['title'].startswith('DRAFT'))
    def test_what_stops_it(self):
        for k in ({'posts': {}}, {'fc': None}, {'fc': {'ok': False}}, {'gates': None}, {'gates': {**GATES, 'gates': {'plan': 'fail', 'voice': 'ok'}}}, {'posts': {'12-x': post('fail')}},
                  {'f': film(sha256='')}, {'f': {}}):
            with self.assertRaises(SystemExit, msg=str(k)):
                if k.get('f') == {}: u.post_for('12-x', POSTS, FC, GATES, None)
                else: go(**k)
    def test_a_title_changed_after_the_render_stops_until_it_is_said(self):
        p = {'12-x': post(title='Another')}
        with self.assertRaises(SystemExit): go(p)
        self.assertEqual(go(p, words_changed=True)['title'], 'Another')
    def test_a_title_edited_by_hand_stops_even_then(self):
        p = {'12-x': {**post(), 'title': 'By hand'}}
        with self.assertRaises(SystemExit): go(p, words_changed=True)
    def test_a_long_title_still_fits_youtube(self):
        t = 'x' * 100; self.assertLessEqual(len(go({'12-x': post('pending', t)}, f=film(title=t))['title']), 100)

class Script(unittest.TestCase):
    """upload.sh with a stand-in for GitHub. DRY=1: nothing leaves this machine."""
    ID = '12-netherlands-below-sea'
    def setUp(self):
        self.t = tempfile.TemporaryDirectory(); self.d = d = self.t.name; os.makedirs(os.path.join(d, 'bin'))
        mp4 = os.path.join(d, 'x.mp4'); self.put('x.mp4', 'the film')
        self.put('bin/gh', '#!/usr/bin/env bash\ncase "$2" in *"name=check-' + self.ID + '&"*) echo 1;; *"name=' + self.ID + '&"*) echo 2;; */1/zip) cat "$(dirname "$0")/../c.zip";; */2/zip) cat "$(dirname "$0")/../f.zip";; esac\n'); os.chmod(os.path.join(d, 'bin/gh'), 0o755)
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'uploadgate.py'), '--record', self.ID, mp4, d], check=True)
        n = json.load(open(os.path.join(HERE, '..', '..', '.github', 'posts.json')))[self.ID]['narration']
        self.put('gates.json', json.dumps({**GATES, 'narration': n})); self.put('filmcheck.json', '{"ok": true}'); self.pack()
    def tearDown(self): self.t.cleanup()
    def put(self, n, s):
        with open(os.path.join(self.d, n), 'w') as f: f.write(s)
    def pack(self):
        for z, names in (('c.zip', ('gates.json', 'filmcheck.json', 'film.json')), ('f.zip', ('x.mp4',))):
            with zipfile.ZipFile(os.path.join(self.d, z), 'w') as f: [f.write(os.path.join(self.d, x), x) for x in names]
    def run_it(self, ids):
        r = subprocess.run(['bash', os.path.join(HERE, 'upload.sh')], capture_output=True, text=True, env={'PATH': os.path.join(self.d, 'bin') + ':' + os.environ['PATH'], 'DRY': '1', 'GITHUB_REPOSITORY': 'x/y', 'RUN': '1', 'IDS': ids})
        return r.returncode, r.stdout + r.stderr
    def test_the_rendered_file_goes(self):
        code, out = self.run_it(self.ID); self.assertEqual(code, 0, out); self.assertIn('WOULD UPLOAD', out); self.assertIn(file_sha(os.path.join(self.d, 'x.mp4')), out)
    def test_another_file_does_not(self):
        self.put('x.mp4', 'another film'); self.pack(); code, out = self.run_it(self.ID); self.assertEqual(code, 1); self.assertIn('not the file that was rendered', out)
    def test_no_ids_or_an_unknown_id_fails(self):
        for i in ('', '99-nothing'): self.assertEqual(self.run_it(i)[0], 1)
if __name__ == '__main__': unittest.main()
