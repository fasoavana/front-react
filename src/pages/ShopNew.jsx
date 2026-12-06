import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Grid2X2, List, Search, SlidersHorizontal, Smartphone, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { publicApi } from '../lib/catalog';
import ProductCard from '../ui/ProductCard';
import Skeleton from '../ui/Skeleton';
import SEO from '../ui/SEO';
import {pageNumbers} from '../lib/pagination';

const PAGE_SIZE=24;
const kinds=[['','Toutes'],['simple','Simples'],['luxe','Luxe'],['bracelet','Avec bracelet'],['diamant','Diamant'],['blinde','Blindées'],['iphone','iPhone'],['personnalisee','Personnalisées'],['accessoire','Accessoires']];
export default function ShopNew(){
  const { phones, phoneError, reload } = useStore();
  const [retry, setRetry] = useState(0);
  const [visible,setVisible]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [total,setTotal]=useState(0),[view,setView]=useState('grid'),[sp,setSp]=useSearchParams(),[filtersOpen,setFiltersOpen]=useState(false);
  const page=Math.max(1,Math.min(999999,Number.parseInt(sp.get('page')||'1',10)||1));
  const search=sp.get('search')||'',kind=sp.get('kind')||'',phone=sp.get('phone')||'',color=sp.get('color')||'',minPrice=sp.get('min_price')||'',maxPrice=sp.get('max_price')||'',sort=sp.get('sort')||'new';
  const brands = [...new Set(phones.map(model => model.brand).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'fr'));
  const selectedModel = phones.find(model => model.name === phone);
  const [brand, setBrand] = useState('');
  const activeBrand = brand || selectedModel?.brand || '';
  const models = activeBrand ? phones.filter(model => model.brand === activeBrand) : phones;
  const last=Math.max(1,Math.ceil(total/PAGE_SIZE));
  function set(key,value){const next=new URLSearchParams(sp);if(value)next.set(key,String(value));else next.delete(key);if(key==='phone'){if(value)localStorage.setItem('na-phone-model',String(value));else localStorage.removeItem('na-phone-model')}if(key!=='page')next.delete('page');setSp(next)}
  useEffect(() => {
    if (!phone) {
      const remembered = localStorage.getItem('na-phone-model');
      if (remembered) set('phone', remembered);
    }
  }, []);
  const [debouncedText, setDebouncedText] = useState({ search, color, minPrice, maxPrice });
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedText({ search, color, minPrice, maxPrice }), 220);
    return () => clearTimeout(timer);
  }, [search, color, minPrice, maxPrice]);
  const waitingForInput = search !== debouncedText.search || color !== debouncedText.color
    || minPrice !== debouncedText.minPrice || maxPrice !== debouncedText.maxPrice;
  const query=useMemo(()=>{const params=new URLSearchParams({page:String(page),page_size:String(PAGE_SIZE),sort});
    for(const [key,val] of Object.entries({kind,phone,search:debouncedText.search,color:debouncedText.color,min_price:debouncedText.minPrice,max_price:debouncedText.maxPrice}))if(val)params.set(key,val);
    return '?'+params.toString();},[page,kind,phone,debouncedText.search,debouncedText.color,debouncedText.minPrice,debouncedText.maxPrice,sort]);
  useEffect(()=>{if(waitingForInput)return;let live=true;setLoading(true);setError('');
    const controller = new AbortController();
    publicApi('/products/'+query, { signal: controller.signal }).then(data=>{if(live){const rows=data?.results||data||[];setVisible(rows);setTotal(Number(data?.count??rows.length)||0)}})
      .catch(e=>{if(live){
        if(e.status===404 && page>1){set('page','1');return;}
        setError(e.message);
      }}).finally(()=>{if(live)setLoading(false)});
    return()=>{live=false;controller.abort()};},[query, waitingForInput, retry]);
  useEffect(()=>{if(!loading&&page>last&&total>0)set('page',last)},[loading,page,last,total]);
  function goto(n){if(n>=1&&n<=last){set('page',n);window.scrollTo({top:0,behavior:'smooth'})}}
  const nums=pageNumbers(page,last);
  const busy = loading || waitingForInput;
  const activeFilters = [['phone',phone],['search',search],['kind',kinds.find(([id])=>id===kind)?.[1]],['color',color],['min_price',minPrice && 'Min. '+minPrice+' Ar'],['max_price',maxPrice && 'Max. '+maxPrice+' Ar']].filter(([key,value]) => value && (key!=='kind' || kind));
  return <div className="na-wrap shop-new"><SEO title="Catalogue" description="Explorez les housses de téléphone, bijoux, coques blindées et personnalisées sur commande à Madagascar."/>
    <div className="page-title"><p className="store-eyebrow">Housses et accessoires</p><h1>Le catalogue</h1>
      <p>Choisissez votre téléphone pour afficher les housses compatibles.</p></div>
    <div className="catalog-device case-signature">
      <div className="catalog-device-title"><Smartphone size={18}/> Votre téléphone</div>
      {brands.length > 0 && <label>Marque<select value={activeBrand} onChange={event => {
        setBrand(event.target.value);
        if (phone) set('phone', '');
      }}><option value="">Toutes</option>{brands.map(name => <option key={name}>{name}</option>)}</select></label>}
      <label>Modèle<select aria-label="Votre téléphone" value={phone} onChange={event => set('phone', event.target.value)}>
        <option value="">Tous les modèles</option>
        {phone && !models.some(model => model.name === phone) && <option value={phone}>{phone}</option>}
        {models.map(model => <option key={model.id} value={model.name}>{model.name}</option>)}
      </select></label>
    </div>
    {phoneError && <p className="alert" role="alert">Modèles indisponibles <button className="na-btn outline small" onClick={reload}>Réessayer</button></p>}
    {activeFilters.length > 0 && <ul className="active-filters" aria-label="Filtres actifs">{activeFilters.map(([key,value]) =>
      <li key={key}><button onClick={() => set(key,'')} aria-label={`Retirer le filtre ${value}`}>{value}<X size={15}/></button></li>)}</ul>}
    <div className="shop-toolbar"><span aria-live="polite">{busy ? 'Recherche en cours' : `${total} référence${total === 1 ? '' : 's'}`}</span>
      <button type="button" className="filter-toggle" onClick={()=>setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="catalog-filters"><SlidersHorizontal size={18}/> Filtres</button>
      <select aria-label="Trier les produits" value={sort} onChange={e=>set('sort',e.target.value)}><option value="new">Nouveautés</option><option value="price_asc">Prix croissant</option><option value="price_desc">Prix décroissant</option><option value="popular">Sélection</option></select>
      <div className="view-switch"><button type="button" aria-label="Vue grille" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><Grid2X2 size={18}/></button><button type="button" aria-label="Vue liste" aria-pressed={view==='list'} onClick={()=>setView('list')}><List size={18}/></button></div>
    </div>
    <div className="shop-layout"><aside id="catalog-filters" className={'shop-filters '+(filtersOpen?'open':'')}>
      <div className="filter-top"><h2>Affiner</h2><button type="button" onClick={()=>{setBrand('');setSp({});setFiltersOpen(false)}}><X size={15}/> Effacer</button></div>
      <label>Rechercher<span><Search size={15}/><input value={search} placeholder="Papillon, léopard…" onChange={e=>set('search',e.target.value)}/></span></label>

      <label>Couleur<input value={color} placeholder="Noir, rose, doré…" onChange={e=>set('color',e.target.value)}/></label>
      <label>Prix min. (Ar)<input type="number" min="0" value={minPrice} onChange={e=>set('min_price',e.target.value)}/></label>
      <label>Prix max. (Ar)<input type="number" min="0" value={maxPrice} onChange={e=>set('max_price',e.target.value)}/></label>
      <fieldset><legend>Catégorie</legend>{kinds.map(([value,label])=><label key={value} className="radio-line"><input type="radio" checked={kind===value} onChange={()=>set('kind',value)}/>{label}</label>)}</fieldset>
    </aside><section aria-label="Résultats du catalogue" aria-busy={busy}>
      {busy&&!visible.length&&<Skeleton count={12}/>} {error&&<div className="alert" role="alert"><p>{error}</p><button className="na-btn outline small" onClick={()=>setRetry(n=>n+1)}>Réessayer</button></div>}
      {!busy&&!visible.length&&!error&&<div className="empty-state"><p>{activeFilters.length ? 'Aucun produit ne correspond à ces filtres.' : 'Le catalogue commercial est temporairement indisponible.'}</p>{activeFilters.length ? <button className="na-btn outline small" onClick={() => {setBrand('');setSp({});}}>Effacer les filtres</button> : <button className="na-btn outline small" onClick={() => setRetry(n=>n+1)}>Réessayer</button>}</div>}
      {visible.length>0&&<div className={view==='grid'?'product-grid':'product-grid list-view'}>{visible.map(product=><ProductCard key={product.id} product={product} phone={busy || error ? undefined : phone}/>)}</div>}
      {!loading&&total>0&&<nav className="na-pagination" aria-label="Pages du catalogue"><button type="button" onClick={()=>goto(page-1)} disabled={page<=1} aria-label="Page précédente">← Précédent</button>
        {nums.map((n,i)=><span key={n}>{i>0&&n-nums[i-1]>1&&<span className="page-ellipsis">…</span>}<button type="button" onClick={()=>goto(n)} className={page===n?'current':''} aria-label={'Page '+n} aria-current={page===n?'page':undefined}>{n}</button></span>)}
        <button type="button" onClick={()=>goto(page+1)} disabled={page>=last} aria-label="Page suivante">Suivant →</button></nav>}
      <p className="muted-note" role="status">Page {page} sur {last} · {visible.length} produits affichés · {total} références</p>
    </section></div>
  </div>;
}
