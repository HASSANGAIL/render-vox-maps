"""python3 -I tools/vox/tests/test_uploadgate.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import uploadgate as u
POSTS = {'12-x': {'title': 'T', 'description': 'D', 'narration': 'abc', 'facts': 'ok'}}
FILM, GATES = {'ok': True}, {'narration': 'abc', 'gates': {'plan': 'ok', 'voice': 'ok', 'facts': 'pending'}}
class Upload(unittest.TestCase):
    def test_a_checked_film_goes_with_its_own_title_and_caption(self):
        self.assertEqual(u.post_for('12-x', POSTS, FILM, GATES), {'title': 'T', 'description': 'D'})
    def test_facts_not_checked_yet_is_marked_as_a_draft(self):
        p = {'12-x': {**POSTS['12-x'], 'facts': 'pending'}}
        self.assertTrue(u.post_for('12-x', p, FILM, GATES)['title'].startswith('DRAFT'))
    def test_facts_checked_on_other_words_is_a_draft_too(self):
        self.assertTrue(u.post_for('12-x', POSTS, FILM, {**GATES, 'narration': 'zzz'})['title'].startswith('DRAFT'))
    def test_what_stops_it(self):
        for a in (({}, FILM, GATES), (POSTS, None, GATES), (POSTS, {'ok': False}, GATES), (POSTS, FILM, None),
                  (POSTS, FILM, {**GATES, 'gates': {'plan': 'fail', 'voice': 'ok'}}), ({'12-x': {**POSTS['12-x'], 'facts': 'fail'}}, FILM, GATES)):
            with self.assertRaises(SystemExit): u.post_for('12-x', *a)
    def test_a_long_title_still_fits_youtube(self):
        p = {'12-x': {**POSTS['12-x'], 'title': 'x' * 100, 'facts': 'pending'}}
        self.assertLessEqual(len(u.post_for('12-x', p, FILM, GATES)['title']), 100)
if __name__ == '__main__': unittest.main()
