import { api } from './api';

let snapshotPromise;

async function snapshot() {
  if (!snapshotPromise) snapshotPromise = fetch('/catalog-data/catalog.json', { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error('Instantané du catalogue indisponible.');
      return response.json();
    })
    .catch(error => { snapshotPromise = null; throw error; });
  return snapshotPromise;
}

function filterProducts(products, params) {
  let rows = products.filter(product => product.active !== false && product.price_confirmed !== false);
  const text = (params.get('search') || '').trim().toLocaleLowerCase('fr');
  const phone = (params.get('phone') || '').trim().toLocaleLowerCase('fr');
  const color = (params.get('color') || '').trim().toLocaleLowerCase('fr');
  if (text) rows = rows.filter(product => [product.name, product.description, ...product.variants.map(v => v.phone_model_name)]
    .some(value => String(value || '').toLocaleLowerCase('fr').includes(text)));
  if (phone) rows = rows.filter(product => product.variants.some(v => v.phone_model_name.toLocaleLowerCase('fr') === phone));
  if (color) rows = rows.filter(product => product.variants.some(v => v.color.toLocaleLowerCase('fr').includes(color)));
  if (params.get('kind')) rows = rows.filter(product => product.kind === params.get('kind'));
  if (params.get('category')) rows = rows.filter(product => String(product.category) === params.get('category') || product.category_name === params.get('category'));
  const minimum = Number(params.get('min_price'));
  const maximum = Number(params.get('max_price'));
  if (Number.isFinite(minimum) && minimum > 0) rows = rows.filter(product => Number(product.price) >= minimum);
  if (Number.isFinite(maximum) && maximum > 0) rows = rows.filter(product => Number(product.price) <= maximum);
  const sort = params.get('sort');
  if (sort === 'price_asc') rows.sort((a, b) => a.price - b.price || a.id - b.id);
  else if (sort === 'price_desc') rows.sort((a, b) => b.price - a.price || a.id - b.id);
  else if (sort === 'popular') rows.sort((a, b) => Number(b.is_bestseller) - Number(a.is_bestseller) || a.id - b.id);
  return rows;
}

async function fromSnapshot(path) {
  const data = await snapshot();
  const [pathname, query = ''] = path.split('?');
  if (pathname === '/categories/') return data.categories;
  if (pathname === '/phone-models/') return data.phones;
  if (pathname === '/site-config/') return data.config;
  const detail = pathname.match(/^\/products\/([^/]+)\/$/);
  if (detail) {
    const product = data.products.find(row => row.slug === decodeURIComponent(detail[1]));
    if (!product) throw new Error('Produit introuvable dans le catalogue hors connexion.');
    return product;
  }
  if (pathname === '/products/') {
    const params = new URLSearchParams(query);
    const rows = filterProducts([...data.products], params);
    const pageSize = Math.max(1, Math.min(100, Number(params.get('page_size')) || 24));
    const page = Math.max(1, Number(params.get('page')) || 1);
    const start = (page - 1) * pageSize;
    return { count: rows.length, next: null, previous: null, results: rows.slice(start, start + pageSize), offline: true, revision: data.revision };
  }
  throw new Error('Cette donnée nécessite le serveur.');
}

export async function publicApi(path, options = {}) {
  try {
    const result = await api(path, options);
    // A successful empty HTTP body is not a valid catalogue response. Treat it
    // as an outage so callers can use the last known static snapshot instead
    // of crashing while reading `.results`.
    if (result == null) throw new Error('Réponse catalogue vide.');
    return result;
  }
  catch (networkError) {
    if (options.auth || (options.method && options.method !== 'GET') || options.signal?.aborted) throw networkError;
    try { return await fromSnapshot(path); }
    catch { throw networkError; }
  }
}
