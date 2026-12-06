import {Link} from 'react-router-dom';import SEO from '../ui/SEO';
export default function NotFoundNew(){return <div className="na-wrap not-found-new"><SEO title="Page introuvable"/><span>404</span><h1>Page introuvable</h1><p>Le produit ou la page a peut-être changé d’adresse.</p><Link className="na-btn gold" to="/boutique">Retour au catalogue</Link></div>}
