import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Layout from './ui/Layout';
import HomeNew from './pages/HomeNew';
import ShopNew from './pages/ShopNew';
import ProductNew from './pages/ProductNew';
import { StoreProvider } from './context/StoreContext';
import './new-arrivals.css';
import './comptoir.css';
const AdminNew = lazy(() => import('./pages/AdminNew'));
const CartNew = lazy(() => import('./pages/CartNew'));
const CheckoutNew = lazy(() => import('./pages/CheckoutNew'));
const TrackNew = lazy(() => import('./pages/TrackNew'));
const InformationNew = lazy(() => import('./pages/InformationNew'));
const AccountNew = lazy(() => import('./pages/AccountNew'));
const ResetNew = lazy(() => import('./pages/ResetNew'));
const NotFoundNew = lazy(() => import('./pages/NotFoundNew'));
export default function App(){
  const { pathname } = useLocation();
  const section = pathname.split('/')[1];
  const scope = { '': 'home', boutique: 'shop', produit: 'detail', 'admin-panel': 'admin' }[section] || 'basic';
  return <StoreProvider scope={scope}><Suspense fallback={<p className="na-wrap" role="status">Chargement de la page…</p>}><Routes><Route element={<Layout/>}>
  <Route index element={<HomeNew/>}/><Route path="boutique" element={<ShopNew/>}/>
  <Route path="produit/:slug" element={<ProductNew/>}/><Route path="panier" element={<CartNew/>}/>
  <Route path="commande" element={<CheckoutNew/>}/><Route path="suivi" element={<TrackNew/>}/><Route path="suivi/:token" element={<TrackNew/>}/>
  <Route path="informations/:page" element={<InformationNew/>}/><Route path="admin-panel" element={<AdminNew/>}/>
  <Route path="mon-compte" element={<AccountNew/>}/><Route path="reinitialiser" element={<ResetNew/>}/>
  <Route path="*" element={<NotFoundNew/>}/>
  </Route></Routes></Suspense></StoreProvider>}
