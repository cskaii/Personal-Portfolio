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
  const slug = path.basename(page, '.html');
  const destination = slug === 'index' ? output : path.join(output, slug);
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, 'index.html'), html);

  // Directory indexes make clean URLs work on GitHub Pages, including refreshes.
  const cleanUrl = slug === 'index' ? '/' : `/${slug}/`;
  const redirectHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${cleanUrl}"><title>Page moved</title></head><body><a href="${cleanUrl}">Continue to this page</a><script>location.replace(${JSON.stringify(cleanUrl)} + location.search + location.hash);</script></body></html>`;
  for (const alias of [path.relative(root, page), ...(slug === 'index' ? [] : [path.basename(page)])]) {
    const aliasFile = path.join(output, alias);
    fs.mkdirSync(path.dirname(aliasFile), { recursive: true });
    fs.writeFileSync(aliasFile, redirectHtml);
  }
}
console.log(`Built ${pages.length} pages in ${output} with clean URLs.`);
