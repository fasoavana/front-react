import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ariary } from '../lib/api';
import WishlistButton from './WishlistButton';

export default function ProductCard({ product, phone }) {
  const [failedImage, setFailedImage] = useState(null);
  const compatible = phone && product.variants?.some(variant =>
    variant.phone_model_name === phone && variant.status !== 'indisponible');
  const href = '/produit/' + product.slug + (compatible ? '?phone=' + encodeURIComponent(phone) : '');
  return <article className="na-card">
    <WishlistButton product={product}/>
    <Link to={href} className="na-card-image" aria-label={product.name}>
      {product.cover_url && failedImage !== product.cover_url
        ? <img src={product.cover_url} alt="" loading="lazy" decoding="async" onError={()=>setFailedImage(product.cover_url)}/>
        : <div className="image-placeholder"><ImageOff size={20} aria-hidden="true"/> Photo indisponible</div>}
    </Link>
    <div className="na-card-meta">
      <small>{product.customizable ? 'Personnalisable' : product.category_name}</small>
      <Link to={href}><h3>{product.name}</h3></Link>
      <strong>{product.price_confirmed === false ? 'Dès ' : ''}{ariary(product.price)}</strong>
      <span className="na-card-phone">{product.price_confirmed === false ? 'Tarif à confirmer' : product.on_order ? 'Sur commande' : 'En stock'}</span>
      {compatible && <span className="na-card-phone card-compatibility">Compatible · {phone}</span>}
      <span className="na-card-phone">{product.variants?.length ? `${product.variants.length} modèle${product.variants.length === 1 ? '' : 's'} répertorié${product.variants.length === 1 ? '' : 's'}` : 'Compatibilité à confirmer'}</span>
    </div>
  </article>;
}
