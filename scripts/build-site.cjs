const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const output = process.argv[2]
  ? path.resolve(process.argv[2])
  : fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-site-'));
const pageFolders = ['About Me', 'Contact form', 'Experience & Certs'];
const pages = pageFolders.flatMap(folder => fs.readdirSync(path.join(root, folder))
  .filter(name => name.endsWith('.html')).map(name => path.join(root, folder, name)));
const destinations = new Map(pages.map(file => [file, path.basename(file)]));
const cleanRoutes = new Set(pages.map(file => {
  const slug = path.basename(file, '.html');
  return slug === 'index' ? '/' : `/${slug}`;
}));

fs.mkdirSync(output, { recursive: true });
for (const folder of ['css', 'js', 'models', 'Pictures', 'Resume', 'Certification and Competition']) {
  fs.cpSync(path.join(root, folder), path.join(output, folder), { recursive: true });
}
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8').replace(/\b(href|src)="([^"]+)"/g, (match, attribute, url) => {
    if (/^(?:[a-z]+:|#)/i.test(url)) return match;
    const [, pathname, suffix] = url.match(/^([^?#]*)(.*)$/);
    const decoded = decodeURI(pathname.replaceAll('&amp;', '&'));
    if (url.startsWith('/')) {
      if (decoded !== '/submit' && !cleanRoutes.has(decoded)) {
        const asset = path.join(output, decoded.slice(1));
        if (!fs.existsSync(asset)) throw new Error(`Missing root-relative target in ${page}: ${url}`);
      }
      return match;
    }
    const target = path.resolve(path.dirname(page), decoded);
    if (!fs.existsSync(target)) throw new Error(`Missing local file in ${page}: ${url}`);
    const relative = destinations.get(target) || path.relative(root, target).replaceAll('\\', '/');
    if (relative.startsWith('../')) throw new Error(`Asset outside the project: ${url}`);
    return `${attribute}="${relative}${suffix}"`;
  });
  fs.writeFileSync(path.join(output, path.basename(page)), html);
}
console.log(`Built ${pages.length} pages in ${output} with clean URLs.`);
