"""Portfolio website and SMTP contact endpoint. No frontend build required."""
import os
import smtplib
import sqlite3
import ssl
import time
from email.message import EmailMessage
from contextlib import closing
from pathlib import Path

from dotenv import load_dotenv
from email_validator import EmailNotValidError, validate_email
from flask import Flask, abort, jsonify, redirect, request, send_from_directory
from werkzeug.middleware.proxy_fix import ProxyFix

ROOT = Path(__file__).resolve().parent
PAGE_FOLDERS = ('About Me', 'Contact form', 'Experience & Certs')
PUBLIC_FOLDERS = ('css', 'js', 'models', 'Pictures', 'Resume', 'Certification and Competition')
CLEAN_PAGES = {
    ('' if page.stem == 'index' else page.stem): page.relative_to(ROOT).as_posix()
    for folder in PAGE_FOLDERS
    for page in (ROOT / folder).glob('*.html')
}
PAGE_REDIRECTS = {
    alias: f'/{slug}' if slug else '/'
    for slug, page in CLEAN_PAGES.items()
    for alias in (page, Path(page).name)
}
load_dotenv(ROOT / '.env')


def create_app(test_config=None):
    app = Flask(__name__, static_folder=None)
    app.config.from_mapping(
        MAX_CONTENT_LENGTH=32 * 1024,
        PUBLIC_BASE_URL=os.getenv('PUBLIC_BASE_URL', '').rstrip('/'),
        SMTP_HOST=os.getenv('SMTP_HOST', ''),
        SMTP_PORT=int(os.getenv('SMTP_PORT', '587')),
        SMTP_SECURITY=os.getenv('SMTP_SECURITY', 'starttls'),
        SMTP_USERNAME=os.getenv('SMTP_USERNAME', ''),
        SMTP_PASSWORD=os.getenv('SMTP_PASSWORD', ''),
        SMTP_FROM=os.getenv('SMTP_FROM', ''),
        CONTACT_RECIPIENT=os.getenv('CONTACT_RECIPIENT', 'chungshukai8@gmail.com'),
        RATE_LIMIT_DB=os.getenv('RATE_LIMIT_DB', str(ROOT / 'instance' / 'contact.sqlite3')),
        RATE_LIMIT_COUNT=5,
        RATE_LIMIT_SECONDS=600,
    )
    if test_config:
        app.config.update(test_config)
    proxy_count = int(os.getenv('TRUST_PROXY_COUNT', '0'))
    if proxy_count:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=proxy_count, x_proto=proxy_count, x_host=proxy_count)

    @app.after_request
    def security_headers(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response.headers['Content-Security-Policy'] = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'"
        return response

    def reply(success, message, status=200):
        response = jsonify(success=success, message=message)
        response.headers['Cache-Control'] = 'no-store'
        return response, status

    def rate_allowed():
        # Shared SQLite storage keeps the limit consistent across Gunicorn workers.
        db_path = Path(app.config['RATE_LIMIT_DB'])
        db_path.parent.mkdir(parents=True, exist_ok=True)
        window = int(time.time()) // app.config['RATE_LIMIT_SECONDS']
        with closing(sqlite3.connect(db_path, timeout=5)) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS attempts (ip TEXT, window INTEGER, count INTEGER, PRIMARY KEY(ip, window))')
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM attempts WHERE window < ?', (window - 1,))
            db.execute('INSERT INTO attempts VALUES (?, ?, 1) ON CONFLICT(ip, window) DO UPDATE SET count=count+1', (request.remote_addr, window))
            count = db.execute('SELECT count FROM attempts WHERE ip=? AND window=?', (request.remote_addr, window)).fetchone()[0]
        return count <= app.config['RATE_LIMIT_COUNT']

    @app.errorhandler(413)
    def too_large(_error):
        return reply(False, 'Your submission is too large.', 413)

    @app.post('/submit')
    def submit():
        expected_origin = app.config['PUBLIC_BASE_URL'] or request.host_url.rstrip('/')
        if request.headers.get('Origin') and request.headers['Origin'] != expected_origin:
            return reply(False, 'Please submit through this website.', 403)
        try:
            if not rate_allowed():
                response, status = reply(False, 'Too many attempts. Please wait 10 minutes before trying again.', 429)
                response.headers['Retry-After'] = str(app.config['RATE_LIMIT_SECONDS'])
                return response, status
        except (sqlite3.Error, OSError):
            app.logger.error('Contact rate-limit storage unavailable')
            return reply(False, 'Contact form temporarily unavailable. Please email me directly.', 503)
        data = request.get_json(silent=True) if request.is_json else request.form
        if not isinstance(data, dict) and not hasattr(data, 'get'):
            return reply(False, 'Invalid submission.', 400)
        honey = data.get('_honey', '')
        if not isinstance(honey, str) or honey.strip():
            return reply(False, 'Unable to accept this submission.', 400)
        values = {}
        for key, limit in [('name', 100), ('email', 254), ('subject', 150), ('message', 5000)]:
            value = data.get(key, '')
            if not isinstance(value, str):
                return reply(False, 'Please check the form fields.', 400)
            value = value.strip()
            if len(value) > limit or (key != 'subject' and not value):
                return reply(False, f'Please enter a valid {key} (maximum {limit} characters).', 400)
            if key != 'message' and any(ord(char) < 32 or ord(char) == 127 for char in value):
                return reply(False, 'Single-line fields cannot contain control characters.', 400)
            values[key] = value
        try:
            values['email'] = validate_email(values['email'], check_deliverability=False).normalized
        except EmailNotValidError:
            return reply(False, 'Please enter a valid email address.', 400)
        config = app.config
        if (not all(config[key] for key in ['SMTP_HOST', 'SMTP_FROM', 'CONTACT_RECIPIENT'])
                or config['SMTP_SECURITY'] not in ('starttls', 'ssl')
                or bool(config['SMTP_USERNAME']) != bool(config['SMTP_PASSWORD'])):
            return reply(False, 'Contact form temporarily unavailable. Please email me directly.', 503)
        try:
            message = EmailMessage()
            message['From'] = config['SMTP_FROM']
            message['To'] = config['CONTACT_RECIPIENT']
            message['Reply-To'] = values['email']
            message['Subject'] = 'Portfolio enquiry: ' + (values['subject'] or 'New message')
            message.set_content(f"Name: {values['name']}\nEmail: {values['email']}\n\n{values['message']}")
            context = ssl.create_default_context()
            if config['SMTP_SECURITY'] == 'ssl':
                smtp = smtplib.SMTP_SSL(config['SMTP_HOST'], config['SMTP_PORT'], timeout=10, context=context)
            else:
                smtp = smtplib.SMTP(config['SMTP_HOST'], config['SMTP_PORT'], timeout=10)
            with smtp as connection:
                if config['SMTP_SECURITY'] == 'starttls':
                    connection.starttls(context=context)
                if config['SMTP_USERNAME']:
                    connection.login(config['SMTP_USERNAME'], config['SMTP_PASSWORD'])
                refused = connection.send_message(message, from_addr=config['SMTP_FROM'], to_addrs=[config['CONTACT_RECIPIENT']])
                if refused:
                    raise smtplib.SMTPRecipientsRefused(refused)
        except (smtplib.SMTPException, OSError, ValueError):
            # Do not log message contents, SMTP credentials, or provider error text.
            app.logger.error('Contact SMTP delivery was not confirmed')
            return reply(False, 'Email delivery could not be confirmed. Please email me directly rather than submitting again.', 502)
        return reply(True, 'Your message was accepted for delivery. Thank you for reaching out.')

    @app.get('/health')
    def health():
        return jsonify(status='ok')

    @app.get('/')
    def home():
        return send_from_directory(ROOT, CLEAN_PAGES[''])

    @app.get('/<path:filename>')
    def website(filename):
        if filename in CLEAN_PAGES:
            return send_from_directory(ROOT, CLEAN_PAGES[filename])
        trimmed = filename.rstrip('/')
        if trimmed and trimmed != filename and trimmed in CLEAN_PAGES:
            return redirect(f'/{trimmed}')
        if filename in PAGE_REDIRECTS:
            return redirect(PAGE_REDIRECTS[filename])
        # Only public assets may be served from the project directory.
        target = (ROOT / filename).resolve()
        if not target.is_relative_to(ROOT) or not target.is_file():
            abort(404)
        relative = target.relative_to(ROOT)
        if not relative.parts or any(part.startswith('.') for part in relative.parts) or relative.parts[0] not in PUBLIC_FOLDERS:
            abort(404)
        return send_from_directory(ROOT, relative.as_posix())

    return app


app = create_app()

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=int(os.getenv('PORT', '5000')), debug=False)
