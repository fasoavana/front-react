import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { publicApi } from '../lib/catalog';

const StoreContext = createContext(null);
const paths = {
  products: '/products/?page_size=100&price_confirmed=true',
  categories: '/categories/',
  phones: '/phone-models/',
  config: '/site-config/',
};
const scopes = {
  all: ['products', 'categories', 'phones', 'config'],
  home: ['products', 'config'],
  shop: ['phones', 'config'],
  detail: ['products', 'config'],
  admin: ['products', 'categories', 'config'],
  basic: ['config'],
};
const empty = { products: [], categories: [], phones: [], config: null };

export function StoreProvider({ children, scope = 'all' }) {
  const [data, setData] = useState(empty);
  const [loaded, setLoaded] = useState({});
  const [errors, setErrors] = useState({});
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => {
    setLoaded({});
    setRevision(value => value + 1);
  }, []);
  const fields = scopes[scope];

  useEffect(() => {
    const controller = new AbortController();
    for (const field of fields) {
      setErrors(previous => previous[field] ? { ...previous, [field]: '' } : previous);
      const url = field === 'products' && scope !== 'admin' && scope !== 'all'
        ? '/products/?page_size=8&price_confirmed=true' : paths[field];
      publicApi(url, { signal: controller.signal }).then(result => {
        if (!controller.signal.aborted) {
          setData(previous => ({ ...previous, [field]: result?.results || result || empty[field] }));
        }
      }).catch(error => {
        if (!controller.signal.aborted) setErrors(previous => ({ ...previous, [field]: error.message }));
      }).finally(() => {
        if (!controller.signal.aborted) setLoaded(previous => ({ ...previous, [field]: true }));
      });
    }
    return () => controller.abort();
  }, [fields, revision, scope]);

  const error = fields.map(field => errors[field]).find(Boolean);
  return <StoreContext.Provider value={{
    ...data, loading: fields.some(field => !loaded[field]),
    error: error ? `Impossible de charger le catalogue : ${error}` : '',
    phoneError: errors.phones, reload,
  }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('StoreProvider requis');
  return context;
}
