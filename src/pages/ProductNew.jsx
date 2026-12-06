import { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, Check, ShoppingBag, ShieldCheck, Truck, UploadCloud, Maximize2, ImageOff, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { api, ariary } from '../lib/api';
import { publicApi } from '../lib/catalog';
import ProductCard from '../ui/ProductCard';
import WishlistButton from '../ui/WishlistButton';
import SEO from '../ui/SEO';
import Skeleton from '../ui/Skeleton';
export default function ProductNew() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const requestedPhone = params.get('phone'); const nav = useNavigate();
  const { products, loading, config } = useStore(); const { add } = useCart();
  const cached = products.find(x => x.slug === slug);
  const [fetched,setFetched] = useState(null);const [selectedImage,setSelectedImage]=useState(0);const [zoom,setZoom]=useState(false);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const [detailLoading,setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState(null);
  const [retry, setRetry] = useState(0);
  const zoomDialog = useRef(null);
  const variantField = useRef(null);
  useEffect(() => {
    const dialog = zoomDialog.current;
    if (!zoom || !dialog || dialog.open) return;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  }, [zoom]);
  useEffect(() => {
    if (cached) return;
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);
    publicApi('/products/'+slug+'/', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setFetched(data); })
      .catch(error => { if (!controller.signal.aborted) { setFetched(null); setDetailError(error); } })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [slug, cached, retry]);
  const product = cached || (fetched?.slug===slug ? fetched : null);
  const [variantId, setVariantId] = useState(''); const [quantity,setQuantity] = useState(1);
  const [file,setFile] = useState(null);const [preview,setPreview] = useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  useEffect(()=>{setZoom(false);setVariantId('');setSelectedImage(0);setQuantity(1);setFile(null);setPreview('');setError('');},[slug]);
  useEffect(()=>{if(!product)return;try{const all=JSON.parse(localStorage.getItem('na-recent')||'[]');const item={id:product.id,slug:product.slug,name:product.name,price:product.price,cover_url:product.cover_url,category_name:product.category_name,variants:product.variants,kind:product.kind};
    localStorage.setItem('na-recent',JSON.stringify([item,...all.filter(p=>p.slug!==item.slug)].slice(0,12)))}catch{}},[product?.slug]);
  useEffect(()=>{if(!file){setPreview('');return;} const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
  useEffect(() => {
    if (!requestedPhone || !product) return;
    const matches = product.variants?.filter(variant =>
      variant.phone_model_name === requestedPhone && variant.status !== 'indisponible');
    if (matches?.length === 1) setVariantId(String(matches[0].id));
  }, [product, requestedPhone]);
  if (!product) return <div className="na-wrap empty-state">
    {loading || detailLoading ? <Skeleton variant="detail"/> :
      detailError && (!detailError.status || detailError.status >= 500) ?
        <><p role="alert">Impossible de charger cette fiche</p><button className="na-btn outline" onClick={()=>setRetry(value=>value+1)}>Réessayer</button></> :
        <p>Produit introuvable. <Link to="/boutique">Retour au catalogue</Link></p>}
  </div>;
  const gallery=[...new Set([product.cover_url,...(product.images||[]).map(p=>p.image)].filter(Boolean))];
  const activePhoto = gallery[selectedImage] || gallery[0];
  const showPhoto = activePhoto && failedPhoto !== activePhoto;
  const variant=product.variants?.find(v=>String(v.id)===String(variantId));
  async function addToCart() {
    if (product.price_confirmed===false){setError('Prix à confirmer auprès de New arrivals avant toute commande.');return;}
    if (product.kind!=='accessoire' && !variant) {setError('Sélectionnez le modèle exact de votre téléphone.');variantField.current?.focus();return;}
    try {setError('');setBusy(true);let token=null;
      if (product.customizable) {if(!file)throw new Error('Ajoutez une photo pour votre housse personnalisée.');
        const fd=new FormData();fd.append('image',file);const res=await api('/customizations/upload/',{method:'POST',body:fd});token=res.token;}
      add(product,variant,quantity,token);nav('/panier');
    } catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <div className="na-wrap product-new"><SEO title={product.name} description={product.description||'Housse disponible sur commande'} image={product.cover_url}/>
    <nav className="crumbs"><Link to="/boutique"><ArrowLeft size={16}/> Boutique</Link><span>/</span><span>{product.name}</span></nav>
    <div className="product-new-grid">
      <div className="product-heading">
        <div><p className="store-eyebrow">{product.category_name}</p><h1>{product.name}</h1>
          <p className="big-price">{product.price_confirmed===false?'À partir de ':''}{ariary(product.price)}</p>
        </div>
        <WishlistButton product={product}/>
      </div>
      <div className="product-compatibility">
        <span className="product-status"><span/> {product.on_order ? `Sur commande · ${config?.min_delivery_days || 9} à ${config?.max_delivery_days || 15} jours` : 'En stock'}</span>
        {product.kind !== 'accessoire' && <div className="select-line case-signature">
          <label htmlFor="variant">Modèle de téléphone <b>*</b></label>
          <select ref={variantField} id="variant" value={variantId} onChange={e=>{setVariantId(e.target.value);setError('');}}>
            <option value="">Choisir un modèle</option>
            {product.variants?.filter(v=>v.status!=='indisponible').map(v=><option key={v.id} value={v.id}>{v.phone_model_name || 'Accessoire'} — {v.status==='sur_commande'?'sur commande':'en stock'}</option>)}
          </select>
          <small>Pour un autre modèle, demandez sa disponibilité à New arrivals.</small>
        </div>}
      </div>
      <div className="product-gallery">
        <div className="product-photo-panel">
          {showPhoto ? <button type="button" className="gallery-main" onClick={()=>setZoom(true)} aria-label="Agrandir la photo" title="Agrandir la photo">
            <img src={activePhoto} alt={product.name} onError={() => { setFailedPhoto(activePhoto); setZoom(false); }}/>
            <span className="gallery-zoom" aria-hidden="true"><Maximize2 size={18}/></span>
          </button> : <p className="image-placeholder gallery-placeholder"><ImageOff size={24} aria-hidden="true"/> Photo indisponible</p>}
        </div>
        {showPhoto && <p className="image-note">Photo de référence · Découpe selon le téléphone</p>}
        {gallery.length > 1 && <div className="detail-thumbs">{gallery.map((url,index)=><button type="button" key={url} onClick={()=>setSelectedImage(index)} aria-pressed={index===selectedImage} className={index===selectedImage?'selected':''} aria-label={'Voir photo '+(index+1)}><img src={url} alt="" loading="lazy"/></button>)}</div>}
        {product.customizable && <div className="detail-thumbs">{[1,2,3].map(number => <img key={number} src={`/catalog/personnalisee-ref-${number}.webp`} loading="lazy" alt={`Exemple de personnalisation ${number}`}/>)}</div>}
        {zoom && <dialog ref={zoomDialog} className="zoom-overlay" aria-label="Photo agrandie" onClose={()=>setZoom(false)} onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
          <button type="button" aria-label="Fermer le zoom" onClick={()=>{zoomDialog.current?.close?.();setZoom(false);}}><X size={20}/></button>
          <img src={activePhoto} alt={product.name} onError={() => { setFailedPhoto(activePhoto); setZoom(false); }}/>
        </dialog>}
      </div>
      <div className="product-info">
        {product.price_confirmed===false && <p className="alert">Cette photo est consultable. Tarif et finition à confirmer avec New arrivals avant commande.</p>}
      {product.customizable && <div className="upload-section"><label htmlFor="customer-photo"><Camera size={19}/> Votre photo personnalisée <b>*</b></label>
        <input id="customer-photo" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/>
        <p><UploadCloud size={17}/> JPG, PNG ou WebP, 8 Mo maximum. Photo privée, non affichée sur le catalogue.</p>
        {file && <span className="success-message"><Check size={15}/> {file.name} sélectionnée</span>}</div>}
      {preview && <div className="photo-preview"><div className="mock-case"><div className="mock-cameras" aria-hidden="true"/><img src={preview} alt="Aperçu de votre photo sur une housse"/></div><span>Aperçu indicatif · Découpe selon le téléphone</span></div>}
      <div className="buy-row"><label>Quantité <input type="number" min="1" max="20" value={quantity} onChange={e=>setQuantity(Math.max(1,Math.min(20,+e.target.value||1)))}/></label>
        <button className="na-btn gold" onClick={addToCart} disabled={busy||product.price_confirmed===false}>{busy?'Envoi de la photo…':'Ajouter au panier'} <ShoppingBag size={18}/></button></div>
      {error && <p className="alert" role="alert">{error}</p>}
      <p className="product-desc">{product.description}</p>
      <div className="detail-assurance"><p><ShieldCheck size={18}/> Acompte de 50 % à Antananarivo, après confirmation.</p>
        <p><Truck size={18}/> Paiement intégral avant expédition en province.</p></div>
      <details className="na-details"><summary>Comment fonctionne la commande ?</summary><p>Choisissez votre téléphone puis confirmez la commande. Saisissez la référence Mobile Money. Votre paiement est vérifié manuellement ; le délai commence après confirmation.</p></details>
      <details className="na-details"><summary>Compatibilité et finitions</summary><p>Les photos montrent des modèles précis. La présence d’une housse pour un appareil ne garantit pas sa disponibilité sur un autre. Pour les modèles personnalisés, le dos a un aspect verre brillant ; sa composition exacte reste à confirmer.</p></details>
    </div></div>
    <section className="na-section"><div className="section-head"><h2>Dans la même sélection</h2></div><div className="product-grid">{products.filter(p=>p.id!==product.id).slice(0,4).map(p=><ProductCard key={p.id} product={p}/>)}</div></section>
  </div>;
}
