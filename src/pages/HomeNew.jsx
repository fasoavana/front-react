import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Smartphone, Truck, Wallet } from 'lucide-react';
import { api, ariary } from '../lib/api';
import { publicApi } from '../lib/catalog';
import { useStore } from '../context/StoreContext';
import ProductCard from '../ui/ProductCard';
import Skeleton from '../ui/Skeleton';
import SEO from '../ui/SEO';

const collections = [
  { kind: 'luxe', label: 'Finitions précieuses', image: 'papillons-nacres' },
  { kind: 'diamant', label: 'Cristaux et reflets', image: 'cristaux-roses' },
  { kind: 'bracelet', label: 'Bracelets et bijoux', image: 'papillon-rose' },
];

export default function HomeNew() {
  const { products, loading, error, config, reload } = useStore();
  const [banners, setBanners] = useState([]);
  const [featured, setFeatured] = useState({});
  useEffect(() => {
    api('/banners/').then(value => setBanners(Array.isArray(value) ? value : (value?.results || []))).catch(() => {});
  }, []);

  const heroInSelection = products.find(product => product.slug === 'papillons-chromes');
  const customInSelection = products.find(product => product.slug === 'personnalisee-effet-verre');
  useEffect(() => {
    if (loading || error) return;
    const controller = new AbortController();
    const missing = [!heroInSelection && 'papillons-chromes', !customInSelection && 'personnalisee-effet-verre'].filter(Boolean);
    for (const slug of missing) {
      publicApi('/products/' + slug + '/', { signal: controller.signal }).then(product => {
        if (!controller.signal.aborted && product.price_confirmed !== false) {
          setFeatured(previous => ({ ...previous, [slug]: product }));
        }
      }).catch(() => {});
    }
    return () => controller.abort();
  }, [loading, error, heroInSelection, customInSelection]);

  const hero = heroInSelection || featured['papillons-chromes']
    || products.find(product => product.cover_url);
  const heroImage = hero?.cover_url || '/catalog/papillons-chromes.webp';
  const heroSources = heroImage === '/catalog/papillons-chromes.webp'
    ? '/catalog/papillons-chromes-480.webp 480w, /catalog/papillons-chromes.webp 800w'
    : undefined;
  const custom = customInSelection || featured['personnalisee-effet-verre'];
  const customLink = '/produit/personnalisee-effet-verre';
  const delivery = `${config?.min_delivery_days ?? 9} à ${config?.max_delivery_days ?? 15} jours`;

  return <>
    <SEO title="NEW ARRIVALS" description="Housses de téléphone et accessoires sur commande à Madagascar." image={hero?.cover_url}/>
    {banners.map(banner => <div className="na-wrap store-banner" key={banner.id}>
      <strong>{banner.title}</strong> <span>{banner.subtitle}</span> <a href={banner.url}>Découvrir <ArrowRight size={16}/></a>
    </div>)}
    <section className="store-hero na-wrap">
      <div className="store-hero-copy">
        <p className="store-eyebrow">Housses et accessoires · Madagascar</p>
        <h1>{config?.hero_title && config.hero_title !== 'Chaque arrivée, une nouvelle envie.'
          ? config.hero_title : 'Des housses qui ont du relief'}</h1>
        <p>{config?.hero_subtitle || 'Trouvez une housse à votre goût, puis choisissez le modèle exact de votre téléphone.'}</p>
        <div className="hero-ctas">
          <Link className="na-btn gold" to="/boutique">Trouver ma housse <ArrowRight size={18}/></Link>
          <Link className="store-text-link" to="/boutique?kind=personnalisee">Personnaliser <ChevronRight size={16}/></Link>
        </div>
      </div>
      <figure className="store-hero-figure">
        <Link to={hero ? '/produit/' + hero.slug : '/boutique'} className="store-hero-image">
          <img src={heroImage} srcSet={heroSources} sizes="(max-width: 600px) calc(100vw - 32px), (max-width: 800px) 55vw, 58vw" alt={hero?.name || 'Housse ornée de papillons chromés et de perles'} width="800" height="800" fetchPriority="high"/>
        </Link>
        <figcaption><span>{hero?.name || 'Papillons chromés'} <small>· Photo de référence</small></span>
          {hero?.price_confirmed !== false && hero && <strong>{ariary(hero.price)}</strong>}</figcaption>
      </figure>
    </section>
    <section className="store-service"><div className="na-wrap">
      <span><Smartphone size={18}/> Par modèle de téléphone</span>
      <span><Truck size={18}/> Sur commande · {delivery}</span>
      <span><Wallet size={18}/> Paiement Mobile Money</span>
    </div></section>
    <section className="na-wrap na-section store-selection">
      <div className="section-head"><div><p className="store-eyebrow">Le catalogue</p><h2>Les nouvelles arrivées</h2></div>
        <Link className="store-text-link" to="/boutique">Tout voir <ArrowRight size={18}/></Link></div>
      {loading && <Skeleton count={8}/>}
      {error && <div className="alert" role="alert">{error} <button className="na-btn outline small" onClick={reload}>Réessayer</button></div>}
      <div className="product-grid">{products.slice(0, 8).map(product => <ProductCard key={product.id} product={product}/>)}</div>
    </section>
    <section className="store-custom"><div className="na-wrap store-custom-grid">
      <div className="store-custom-images">
        <img src="/catalog/personnalisee-ref-2.webp" alt="Portrait imprimé sur une housse personnalisée" width="537" height="800" loading="lazy"/>
        <img src="/catalog/personnalisee-ref-3.webp" alt="Exemple de housse personnalisée sur une autre découpe de téléphone" width="800" height="800" loading="lazy"/>
      </div>
      <div className="store-custom-copy"><p className="store-eyebrow">Housse personnalisée</p><h2>Votre photo, sur votre housse</h2>
        <p>Choisissez votre téléphone et ajoutez votre photo. La découpe dépend du modèle, avec un dos à l’aspect verre brillant.</p>
        {custom?.price_confirmed !== false && custom && <strong>{ariary(custom.price)}</strong>}
        <Link className="na-btn gold" to={customLink}>Créer ma housse <ArrowRight size={18}/></Link>
      </div>
    </div></section>
    <section className="na-wrap na-section">
      <div className="section-head"><h2>Choisir une finition</h2></div>
      <div className="store-collections">{collections.map(({ kind, label, image }) => <Link key={kind} to={'/boutique?kind=' + kind}>
        <img src={'/catalog/' + image + '.webp'} alt="" width="800" height="800" loading="lazy"/>
        <span>{label} <ArrowRight size={18}/></span>
      </Link>)}</div>
    </section>
  </>;
}
