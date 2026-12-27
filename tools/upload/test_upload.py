"""python3 -I tools/upload/test_upload.py

Runs upload.py as the workflow does, with a stand-in for GitHub (a small `gh`) and for n8n (a server on this machine).
Nothing leaves this machine. Every text here is made up."""
import email, email.policy, hashlib, http.server, json, os, re, subprocess, sys, tempfile, threading, unittest, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FAKE_GH = r'''#!/usr/bin/env python3
import os, sys
d = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
open(os.path.join(d, 'gh.log'), 'a').write(' '.join(args) + '\n')
if '-X' in args: sys.exit(int(os.environ.get('DELETE_FAILS', 0)))
path = next(a for a in args if a.startswith('repos/')).split('?')[0]
f = os.path.join(d, *path.split('/')[-2:]) if path.endswith('/zip') else os.path.join(d, 'run-' + path.split('/')[-2] + '.json')
sys.stdout.buffer.write(open(f, 'rb').read())
'''


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def post(**changes):
    return {'title': 'A made-up title', 'description': 'A made-up line. "Quoted" @home; <b>?', 'hashtags': ['one', '#two', 'three'], 'narration': 'abc', **changes}


def checked(vid, **changes):
    """what the render leaves in check-<id>"""
    return {'filmcheck.json': {'ok': True}, 'gates.json': {'narration': 'abc', 'gates': {'plan': 'ok', 'voice': 'ok', 'facts': 'pending'}},
            'film.json': {'id': vid, 'sha256': hashlib.sha256(('film of ' + vid).encode()).hexdigest()}, **changes}


class N8n(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length']))
        msg = email.message_from_bytes(b'Content-Type: ' + self.headers['Content-Type'].encode() + b'\r\n\r\n' + body, policy=email.policy.HTTP)
        self.server.got.append({p.get_param('name', header='content-disposition'): p.get_payload(decode=True) for p in msg.iter_parts()})
        self.send_response(self.server.code)
        self.end_headers()
        self.wfile.write(self.server.answer)

    def log_message(self, *a):
        pass


class Upload(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.d = tmp.name
        os.mkdir(os.path.join(self.d, 'bin'))
        with open(os.path.join(self.d, 'bin', 'gh'), 'w') as f:
            f.write(FAKE_GH)
        os.chmod(f.name, 0o755)
        self.run_holds('11', {'1': 'film-a', '2': 'film-b', '3': 'review-film-a', '7': 'check-film-a', '8': 'check-film-b'})
        self.n8n = http.server.HTTPServer(('127.0.0.1', 0), N8n)
        self.n8n.got, self.n8n.code, self.n8n.answer = [], 200, b'{"id": "ytMadeUp-_1"}'
        threading.Thread(target=self.n8n.serve_forever, daemon=True).start()
        self.addCleanup(self.n8n.server_close)
        self.addCleanup(self.n8n.shutdown)

    def run_holds(self, run, artifacts, expired=False):
        with open(os.path.join(self.d, f'run-{run}.json'), 'w') as f:
            json.dump({'artifacts': [{'id': int(i), 'name': n, 'expired': expired} for i, n in artifacts.items()]}, f)
        for i, n in artifacts.items():
            os.makedirs(os.path.join(self.d, i), exist_ok=True)
            with zipfile.ZipFile(os.path.join(self.d, i, 'zip'), 'w') as z:
                if n.startswith('check-'):
                    for name, data in checked(n.removeprefix('check-')).items():
                        z.writestr(name, json.dumps(data))
                else:
                    z.writestr(n + '.mp4', 'film of ' + n)

    def check_holds(self, **changes):
        with zipfile.ZipFile(os.path.join(self.d, '7', 'zip'), 'w') as z:
            for name, data in checked('film-a', **{k.replace('_', '.'): v for k, v in changes.items()}).items():
                if data is not None:
                    z.writestr(name, data if isinstance(data, str) else json.dumps(data))

    def go(self, posts, ids='film-a', runs='11', **env):
        event = os.path.join(self.d, 'event.json')
        with open(event, 'w') as f:
            json.dump({'inputs': {'runs': runs, 'ids': ids, 'posts': posts if isinstance(posts, str) else json.dumps(posts)}}, f)
        self.summary = os.path.join(self.d, 'summary.md')
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'upload.py')], capture_output=True, text=True, env={
            'PATH': os.path.join(self.d, 'bin') + ':' + os.environ['PATH'], 'GITHUB_EVENT_PATH': event, 'GITHUB_REPOSITORY': 'x/y',
            'GITHUB_STEP_SUMMARY': self.summary, 'N8N_UPLOAD_URL': f'http://127.0.0.1:{self.n8n.server_port}/', 'N8N_UPLOAD_TOKEN': 'made-up', **env})
        return r.returncode, r.stdout + r.stderr

    def gh_log(self):
        p = os.path.join(self.d, 'gh.log')
        return read(p) if os.path.exists(p) else ''

    def assert_stopped(self, result, *words):
        code, out = result
        self.assertEqual(code, 1, out)
        self.assertNotIn('Traceback', out)
        for w in words:
            self.assertIn(w, out)
        self.assertEqual(self.n8n.got, [], 'something was uploaded')
        self.assertNotIn('DELETE', self.gh_log())

    # the film's own words
    def test_each_film_goes_private_with_its_own_words(self):
        code, out = self.go({'film-a': post(), 'film-b': post(title='Another', description='Other line.', hashtags=['four'])}, ids='film-a film-b')
        self.assertEqual(code, 0, out)
        self.assertEqual([{k: v.decode() for k, v in g.items()} for g in self.n8n.got], [
            {'title': 'A made-up title', 'description': 'A made-up line. "Quoted" @home; <b>?\n\n#one #two #three', 'privacy': 'private', 'video': 'film of film-a'},
            {'title': 'Another', 'description': 'Other line.\n\n#four', 'privacy': 'private', 'video': 'film of film-b'}])

    def test_the_data_can_not_change_the_privacy(self):
        self.go({'film-a': post(privacy='public')})
        self.assertEqual([g['privacy'] for g in self.n8n.got], [b'private'])

    def test_the_words_stay_out_of_the_public_log(self):
        code, out = self.go({'film-a': post()})
        self.assertIn('UPLOADED film-a https://youtu.be/ytMadeUp-_1', out)
        for text in (out, read(self.summary)):
            self.assertNotIn('made-up', text)

    # what stops it, before any upload
    def test_a_missing_or_empty_field_stops_every_film(self):
        for field in ('title', 'description', 'hashtags'):
            for bad in ('gone', '', '  ', None, [], [' '], ['#'], 7):
                with self.subTest(field=field, bad=bad):
                    p = post(**{field: bad})
                    if bad == 'gone':
                        del p[field]
                    self.assert_stopped(self.go({'film-a': post(), 'film-b': p}, ids='film-a film-b'), 'STOP', 'film-b', field)

    def test_it_names_everything_that_is_missing_at_once(self):
        self.assert_stopped(self.go({'film-a': {'title': 'x'}}, ids='film-a film-b'),
                            'film-a: description', 'film-a: hashtags', 'film-b: no post')

    def test_a_hashtag_with_a_space_stops_it(self):
        self.assert_stopped(self.go({'film-a': post(hashtags=['new land'])}), 'film-a: hashtags')

    def test_posts_that_are_not_a_json_object_stop_it(self):
        for bad in ('', 'A made-up secret line', '[]', '{"film-a": "x"}'):
            with self.subTest(bad=bad):
                code, out = self.go(bad)
                self.assert_stopped((code, out), 'STOP')
                self.assertNotIn('secret', out)

    def test_a_film_that_is_not_in_the_runs_stops_every_film(self):
        self.assert_stopped(self.go({'film-a': post(), 'film-c': post()}, ids='film-a film-c'), 'film-c')
        self.run_holds('11', {'1': 'film-a', '7': 'check-film-a'}, expired=True)
        self.assert_stopped(self.go({'film-a': post()}), 'film-a')

    def test_a_film_in_two_runs_stops_it(self):
        self.run_holds('12', {'4': 'film-a'})
        self.assert_stopped(self.go({'film-a': post()}, runs='11 12'), 'film-a')

    def test_bad_ids_runs_or_no_secrets_stop_it(self):
        for k in ({'ids': ''}, {'ids': '../x'}, {'runs': ''}, {'runs': '1/../2'}, {'N8N_UPLOAD_URL': ''}, {'N8N_UPLOAD_TOKEN': ''}):
            with self.subTest(k=k):
                self.assert_stopped(self.go({'film-a': post()}, **k), 'STOP')

    # the checks of the render (steps 8.5, 10.5, 13 and 14.5)
    def test_a_render_that_did_not_pass_its_checks_stops_every_film(self):
        ok = checked('film-a')
        gates = lambda **g: {**ok['gates.json'], 'gates': {**ok['gates.json']['gates'], **g}}
        for word, change in (('film check', {'filmcheck_json': {'ok': False}}), ('film check', {'filmcheck_json': None}), ('film check', {'filmcheck_json': 'broken'}),
                             ('film check', {'filmcheck_json': {'ok': 'false'}}), ('plan', {'gates_json': gates(plan='fail')}), ('voice', {'gates_json': gates(voice=None)}),
                             ('plan', {'gates_json': None}), ('plan', {'gates_json': []}), ('wrong fact', {'gates_json': gates(facts='fail')}),
                             ('other words', {'gates_json': {**gates(), 'narration': 'zzz'}}), ('fingerprint', {'film_json': None}),
                             ('fingerprint', {'film_json': {**ok['film.json'], 'id': 'film-b'}}), ('fingerprint', {'film_json': {'id': 'film-a', 'sha256': ''}})):
            with self.subTest(change=change):
                self.check_holds(**change)
                self.assert_stopped(self.go({'film-a': post(), 'film-b': post()}, ids='film-b film-a'), 'STOP film-a', word)

    def test_words_without_the_narration_they_were_made_for_stop(self):
        for bad in ('', None, 7, 'other'):
            self.assert_stopped(self.go({'film-a': post(narration=bad)}), 'film-a', 'other words')

    def test_no_checks_in_the_run_of_the_film_stops_it(self):
        self.run_holds('11', {'1': 'film-a'})
        self.run_holds('12', {'7': 'check-film-a'})
        self.assert_stopped(self.go({'film-a': post()}, runs='11 12'), 'no check-film-a')

    def test_another_file_than_the_rendered_one_stops_every_film(self):
        self.check_holds(film_json={'id': 'film-a', 'sha256': '0' * 64})
        self.assert_stopped(self.go({'film-a': post(), 'film-b': post()}, ids='film-b film-a'), 'film-a', 'not the file that was rendered')

    def test_a_film_that_can_not_be_downloaded_stops_the_ones_before_it(self):
        z = os.path.join(self.d, '1', 'zip')
        with zipfile.ZipFile(z, 'w') as f:
            f.writestr('readme.txt', 'no film')
        for case in ('no mp4', 'broken', 'gone'):
            with self.subTest(case=case):
                if case == 'broken':
                    with open(z, 'w') as f:
                        f.write('not a zip')
                if case == 'gone':
                    os.remove(z)
                code, out = self.go({'film-a': post(), 'film-b': post()}, ids='film-b film-a')
                self.assertEqual(code, 1, out)
                self.assertIn('STOP film-a: its full film could not be downloaded', out)
                self.assertEqual(self.n8n.got, [])
                self.assertNotIn('DELETE', self.gh_log())

    def test_facts_no_second_model_has_checked_are_said(self):
        self.assertIn('NOTE film-a', self.go({'film-a': post()})[1])
        self.check_holds(gates_json={'narration': 'abc', 'gates': {'plan': 'ok', 'voice': 'ok', 'facts': 'ok'}})
        self.assertNotIn('NOTE', self.go({'film-a': post()})[1])

    # as before: the full file is deleted here only after n8n took it
    def test_the_artifact_is_deleted_after_the_upload_only(self):
        self.go({'film-a': post()})
        self.assertIn('-X DELETE repos/x/y/actions/artifacts/1\n', self.gh_log())

    def test_a_failed_delete_does_not_hold_back_the_next_film(self):
        code, out = self.go({'film-a': post(), 'film-b': post()}, ids='film-a film-b', DELETE_FAILS='1')
        self.assertEqual(len(self.n8n.got), 2, out)
        self.assertEqual(code, 0, out)
        self.assertNotIn('deleted', out)

    def test_a_refused_upload_fails_and_keeps_the_artifact(self):
        for self.n8n.code, self.n8n.answer in ((500, b'no'), (200, b'{}'), (200, b'not json'), (200, b'{"id": "A made-up title"}'), (200, b'{"id": 7}'), (200, b'{"id": ""}'), (200, b'[]')):
            code, out = self.go({'film-a': post()})
            self.assertEqual(code, 1)
            self.assertIn('FAILED film-a', out)
            self.assertNotIn('Traceback', out)
            self.assertNotIn('made-up', out)
        self.assertNotIn('DELETE', self.gh_log())


class Workflows(unittest.TestCase):
    def read(self):
        d = os.path.join(ROOT, '.github', 'workflows')
        return {n: read(os.path.join(d, n)) for n in os.listdir(d)}

    def test_only_this_script_sends_films_to_n8n(self):
        self.assertEqual([n for n, t in self.read().items() if 'N8N_UPLOAD_URL' in t], ['upload-private.yml'])
        self.assertNotRegex(self.read()['upload-private.yml'], r'curl|description=')

    def test_the_words_are_not_put_in_the_env_that_the_public_log_prints(self):
        self.assertNotRegex(self.read()['upload-private.yml'], r'\$\{\{[^}]*posts')

    def test_every_render_writes_what_the_upload_asks_for(self):
        for n in ('render.yml', 'render-batch.yml'):
            t = self.read()[n]
            for part in ('gatecheck.py "videos/$ID"', '--record "out/$ID.mp4" out/check', 'cp "videos/$ID/gates.json" out/check/', 'filmcheck.json', 'out/check/*.json'):
                self.assertIn(part, t, n)

    def test_a_rendered_film_is_kept_when_a_later_step_fails(self):
        for n in ('render.yml', 'render-batch.yml'):
            for step in self.read()[n].split('- uses: actions/upload-artifact')[1:]:
                self.assertIn("if: ${{ !cancelled() && steps.render.outcome == 'success' }}", step.split('- name:')[0], n)

    def test_record_writes_the_fingerprint_the_upload_compares(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'x.mp4'), 'w') as f:
                f.write('film of film-a')
            subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', 'vox', 'gatecheck.py'), 'videos/film-a', '--record', f.name, d], check=True)
            made = json.loads(read(os.path.join(d, 'film.json')))
        self.assertEqual({k: made[k] for k in ('id', 'sha256')}, checked('film-a')['film.json'])


if __name__ == '__main__':
    unittest.main()
