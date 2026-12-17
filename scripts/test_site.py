"""Offline checks for every portfolio page, asset, module, and Flask endpoint.

Run from the repository root: .venv/Scripts/python.exe scripts/test_site.py
SMTP is mocked; these tests never send email.
"""
import re
import json
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from unittest.mock import patch
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import CLEAN_PAGES, PAGE_REDIRECTS, create_app


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.nodes = []
        self.scripts = []
        self.current_script = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.nodes.append((tag, dict(attrs)))
        if tag == 'script':
            self.current_script = {'attrs': dict(attrs), 'text': ''}

    def handle_data(self, text):
        if self.current_script is not None:
            self.current_script['text'] += text

    def handle_endtag(self, tag):
        if tag == 'script' and self.current_script is not None:
            self.scripts.append(self.current_script)
            self.current_script = None


class SiteTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.app = create_app({
            'TESTING': True, 'PUBLIC_BASE_URL': 'https://portfolio.test',
            'RATE_LIMIT_DB': str(Path(self.temp.name) / 'rate.sqlite3'),
            'RATE_LIMIT_COUNT': 100, 'SMTP_HOST': 'smtp.test', 'SMTP_PORT': 587,
            'SMTP_SECURITY': 'starttls', 'SMTP_FROM': 'owner@example.com',
            'CONTACT_RECIPIENT': 'owner@example.com', 'SMTP_USERNAME': '', 'SMTP_PASSWORD': '',
        })
        self.client = self.app.test_client()

    def get_status(self, route):
        with self.client.get(route) as response:
            return response.status_code

    def test_all_pages_and_public_links(self):
        checked = set()
        parsed = {f'/{slug}': Page((ROOT / file).read_text(encoding='utf-8')) for slug, file in CLEAN_PAGES.items()}
        for route, page in parsed.items():
            with self.subTest(route=route):
                self.assertEqual(self.get_status(route), 200)
                ids = [attrs['id'] for _, attrs in page.nodes if 'id' in attrs]
                self.assertFalse([key for key, count in Counter(ids).items() if count > 1], 'Duplicate IDs')
                self.assertEqual(sum(tag == 'h1' for tag, _ in page.nodes), 1)
                for tag, attrs in page.nodes:
                    if tag == 'img':
                        self.assertIn('alt', attrs)
                    for attribute in ('for', 'aria-controls', 'aria-labelledby', 'aria-describedby'):
                        for target in attrs.get(attribute, '').split():
                            self.assertIn(target, ids, f'{route}: invalid {attribute}={target}')
                    for attribute in ('href', 'src', 'action', 'poster'):
                        value = attrs.get(attribute, '')
                        if not value or urlsplit(value).scheme or value.startswith('//'):
                            continue
                        url = urlsplit(urljoin(f'https://portfolio.test{route}', value))
                        path = unquote(url.path)
                        if path == '/submit':
                            self.assertEqual(tag, 'form')
                            self.assertEqual(attrs.get('method', '').lower(), 'post')
                            continue
                        if url.fragment:
                            target_page = parsed.get(path.rstrip('/') or '/')
                            self.assertIsNotNone(target_page, f'Unknown anchor page: {value}')
                            target_ids = {a['id'] for _, a in target_page.nodes if 'id' in a}
                            self.assertIn(unquote(url.fragment), target_ids, f'Broken anchor: {value}')
                        if path not in checked:
                            self.assertEqual(self.get_status(path), 200, f'{route}: {value}')
                            checked.add(path)
                        if path not in parsed:
                            self.assert_exact_case(ROOT / path.lstrip('/'))

    def assert_exact_case(self, path):
        current = ROOT
        for part in path.relative_to(ROOT).parts:
            self.assertIn(part, {p.name for p in current.iterdir()}, f'Case-sensitive path mismatch: {path}')
            current /= part

    def test_css_and_module_dependencies(self):
        for folder, pattern in [('css', '*.css'), ('js', '*.js')]:
            for file in (ROOT / folder).rglob(pattern):
                if 'vendor' in file.parts:
                    continue
                text = file.read_text(encoding='utf-8')
                refs = re.findall(r'url\([\'\"]?([^\)\'\"]+)', text) if folder == 'css' else re.findall(r'(?:from\s*|import\s*\(|new URL\s*\()\s*[\'\"]([^\'\"]+)', text)
                for ref in refs:
                    if ref == 'three':
                        ref = '/js/vendor/three/three.module.js'
                    if ref.startswith(('.', '/')):
                        pathname = unquote(urlsplit(ref).path)
                        target = ROOT / pathname.lstrip('/') if ref.startswith('/') else file.parent / pathname
                        target = target.resolve()
                        self.assertTrue(target.is_file(), f'{file.name}: missing dependency {ref}')
                        self.assert_exact_case(target)

    def test_all_owned_javascript_and_inline_scripts_parse(self):
        for script in (ROOT / 'js').glob('*.js'):
            result = subprocess.run(['node', '--check', str(script)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
        for page in CLEAN_PAGES.values():
            for script in Page((ROOT / page).read_text(encoding='utf-8')).scripts:
                if script['attrs'].get('type') == 'importmap':
                    json.loads(script['text'])
                elif script['text'].strip():
                    result = subprocess.run(['node', '--check', '--input-type=module'], input=script['text'], capture_output=True, text=True)
                    self.assertEqual(result.returncode, 0, f'{page}: {result.stderr}')

    def test_clean_routes_redirects_and_private_paths(self):
        for alias, destination in PAGE_REDIRECTS.items():
            response = self.client.get('/' + alias)
            self.assertEqual(response.status_code, 302)
            self.assertEqual(response.location, destination)
        for route in ['/experience/', '/contact/']:
            self.assertEqual(self.client.get(route).status_code, 302)
        for route in ['/.env', '/app.py', '/scripts/test_site.py', '/js/phoenix-arena.html', '/js/../app.py', '/missing']:
            self.assertEqual(self.client.get(route).status_code, 404, route)
        self.assertEqual(self.client.get('/health').json, {'status': 'ok'})

    def test_security_headers_and_external_script_integrity(self):
        for route in ('/', '/contact', '/js/script.js', '/health'):
            with self.subTest(route=route):
                with self.client.get(route) as response:
                    self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                    self.assertEqual(response.headers['X-Frame-Options'], 'DENY')
                    self.assertEqual(response.headers['Referrer-Policy'], 'strict-origin-when-cross-origin')
                    self.assertIn("frame-ancestors 'none'", response.headers['Content-Security-Policy'])
        for page in CLEAN_PAGES.values():
            for tag, attrs in Page((ROOT / page).read_text(encoding='utf-8')).nodes:
                if tag == 'script' and attrs.get('src', '').startswith('https://'):
                    with self.subTest(page=page, script=attrs['src']):
                        self.assertRegex(attrs.get('integrity', ''), r'^sha384-[A-Za-z0-9+/]+=*$')
                        self.assertEqual(attrs.get('crossorigin'), 'anonymous')

    def valid_message(self):
        return {'name': 'Test Visitor', 'email': 'visitor@example.com', 'subject': 'Offline test', 'message': 'Automated verification; never sent.'}

    def test_contact_success_without_sending_email(self):
        with patch('app.smtplib.SMTP') as smtp:
            connection = smtp.return_value.__enter__.return_value
            connection.send_message.return_value = {}
            response = self.client.post('/submit', data=self.valid_message(), headers={'Origin': 'https://portfolio.test'})
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.json['success'])
            connection.starttls.assert_called_once()
            connection.send_message.assert_called_once()

    def test_contact_validation_and_transport_failure(self):
        with patch('app.smtplib.SMTP') as smtp:
            for payload in [[], {'name': []}, {**self.valid_message(), 'email': 'invalid'}, {**self.valid_message(), 'subject': 'bad\nheader'}, {**self.valid_message(), '_honey': 'spam'}]:
                self.assertEqual(self.client.post('/submit', json=payload).status_code, 400)
            self.assertEqual(self.client.post('/submit', data=self.valid_message(), headers={'Origin': 'https://elsewhere.test'}).status_code, 403)
            smtp.assert_not_called()
            smtp.side_effect = OSError('mock connection failure')
            with self.assertLogs('app', level='ERROR'):
                response = self.client.post('/submit', data=self.valid_message())
            self.assertEqual(response.status_code, 502)
            self.assertFalse(response.json['success'])
        self.assertEqual(self.client.post('/submit', data='x' * 40000).status_code, 413)

    def test_contact_rate_limit(self):
        self.app.config['RATE_LIMIT_COUNT'] = 1
        self.client.post('/submit', json={})
        response = self.client.post('/submit', json={})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers['Retry-After'], '600')


if __name__ == '__main__':
    unittest.main(verbosity=2)
