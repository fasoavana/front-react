import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog-data/catalog.json'), 'utf8'));
const maxProducts = Math.max(0, Number(process.env.PRERENDER_MAX_PRODUCTS || 5000));
// Pages Free is limited to 20,000 files. Keep a deliberate headroom for hashed
// bundles, catalog photos and service-worker assets; the remaining products
// remain available through the SPA/catalogue snapshot without creating thin HTML.
const products = catalog.products.slice(0, maxProducts);
const template = await readFile(resolve(root, 'dist/index.html'), 'utf8');
const origin = (process.env.PUBLIC_SITE_ORIGIN || 'https://new-arrivals.pages.dev').replace(/\/$/, '');
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');

for (const product of products) {
  const url = `${origin}/produit/${encodeURIComponent(product.slug)}`;
  const image = new URL(product.cover_url || '/favicon.svg', origin).toString();
  const title = `${product.name} | NEW ARRIVALS`;
  const description = (product.description || `Housse ${product.name} disponible à Madagascar.`).slice(0, 300);
  const inStock = product.variants.some(variant => variant.status === 'en_stock' && Number(variant.stock_count) > 0);
  const structured = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, description,
    image: [image], url, sku: `NA-${product.id}`,
    offers: { '@type': 'Offer', priceCurrency: 'MGA', price: String(product.price), availability: `https://schema.org/${inStock ? 'InStock' : 'PreOrder'}`, url },
  };
  const head = `<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${escape(url)}"><meta property="og:type" content="product"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(url)}"><meta property="og:image" content="${escape(image)}"><script type="application/ld+json">${json(structured)}</script>`;
  const fallback = `<main><article style="max-width:70rem;margin:3rem auto;padding:1rem;font-family:system-ui"><p>NEW ARRIVALS · Madagascar</p><h1>${escape(product.name)}</h1><img src="${escape(product.cover_url)}" width="800" height="800" alt="${escape(product.name)}"><p>${escape(description)}</p><p><strong>${Number(product.price).toLocaleString('fr-FR')} Ar</strong></p><p><a href="/boutique">Voir le catalogue</a></p></article></main>`;
  const html = template.replace(/<title>[\s\S]*?<\/title>/, '').replace('</head>', `${head}</head>`).replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
  const directory = resolve(root, 'dist/produit', product.slug);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'index.html'), html);
}

const pages = ['', '/boutique', ...products.map(product => `/produit/${product.slug}`)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(path => `<url><loc>${escape(origin + path)}</loc></url>`).join('')}</urlset>\n`;
await writeFile(resolve(root, 'dist/sitemap.xml'), sitemap);
await writeFile(resolve(root, 'dist/robots.txt'), `User-agent: *\nDisallow: /admin-panel\nDisallow: /mon-compte\nDisallow: /commande\nDisallow: /suivi/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
console.log(`Pré-rendu: ${products.length}/${catalog.products.length} produits, origine ${origin}`);
