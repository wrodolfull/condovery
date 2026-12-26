'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {IllustrationSlot} from '@/components/IllustrationSlot';
import {AdsCarousel,type AdCampaign} from '@/components/AdsCarousel';
import {PushComposer} from '@/components/PushComposer';
import {NotificationsPanel,NotificationPreferencesPanel,type InboxNotice} from '@/components/NotificationsPanel';
import {DiscoveryCampaignsAdmin} from '@/components/DiscoveryCampaignsAdmin';
import {PlatformGrowthDashboard} from '@/components/PlatformGrowthDashboard';
import {AdsAdmin} from '@/components/AdsAdmin';
import {SellerInsights} from '@/components/SellerInsights';
import {FairHomeTeaser,FairMarketplace,SellerFairs,AdminFairs} from '@/components/CommunityFairs';
import {AdminDirectory} from '@/components/AdminDirectory';
import {Giveaways} from '@/components/Giveaways';
import {RoundedStars} from '@/components/RoundedStars';
import {ImageCropper,type ImageKind} from '@/components/ImageCropper';
import {PublicShopView,type PublicShopPayload} from '@/components/PublicShopView';
import {PasswordFeedback} from '@/components/PasswordFeedback';
import {isValidPassword} from '@/lib/password-policy';
import {clientUUID} from '@/lib/client-uuid';
import {checkoutAttemptStorageKey,parseCheckoutAttempt,type CheckoutAttempt} from '@/lib/checkout-recovery';
import {advanceSessionGeneration,currentSessionGeneration,sessionWasRevoked,SESSION_EXPIRED_EVENT} from '@/lib/session-expiry';
import {parseMoneyInput} from '@/lib/money-input';
import {mergeRefreshedOrders} from '@/lib/order-live-refresh';
import {extractShopSlugFromPath,shopSharePath} from '@/lib/shop-slug';
import {isCommercialProductCategory} from '@/lib/category-purpose';
import {blankShopDraft,shopDraftKey,readShopDraft,type ShopDraft} from '@/lib/shop-draft';
import {PAYMENT_METHODS,PAYMENT_LABELS,allowedPaymentMethods,type PaymentMethod} from '@/lib/payment-methods';
import {supportsMessengerIntent,whatsappMessengerHref} from '@/lib/whatsapp-launch';
import {towerLabels,currentTowerScheme,type TowerScheme} from '@/lib/towers';
import {artwork,getCategoryArtwork} from '@/lib/artwork';
import {unitsInCart,remainingToAdd,maxLineQuantity} from '@/lib/cart-stock';
import {recommendStoreProducts} from '@/lib/cart-recommendations';
import {sellerOrderSections,sellerOrderCounts,sellerOrdersInSection,type SellerOrderSection} from '@/lib/seller-order-sections';
import {IMAGE_MIME_TYPES, imageSizeIsAllowed} from '@/lib/image-limits';
import {selectedOptions, selectionBounds, changeOptionSelection, optionSelectionMax, previewExtrasTotal, arrivalInstructionOptions, toggleArrivalInstruction, type OptionGroup, type Selection} from '@/lib/orders';
import {
  ArrowLeft, ArrowRight, Bell, Building2, CakeSlice, Check, CheckCircle2, ChevronDown, ChevronRight,
  CircleHelp, Clock3, Coffee, Eye, Gift, Globe, Heart, Home, ImagePlus, LayoutGrid, Lock, LogOut, MapPin,
  Menu, Megaphone, MessageCircle, FileText, Minus, Package, Pencil, Plus, Receipt, Search, Settings, Share2, ShieldCheck, ShoppingBag, ShoppingBasket,
  SlidersHorizontal, Sparkles, Store, Tag, Trash2, Truck, UserRound, Utensils, X, Shirt, Sandwich,
  Pizza, IceCreamCone, Wrench, HeartPulse, House, Smartphone, PauseCircle, PlayCircle
} from 'lucide-react';

type Viewer={id:string;condominium_id:string;name:string;email:string;phone:string;avatar_image:string|null;role:'admin'|'resident';status:'pending'|'approved'|'suspended';tower:string;apartment:string;condominium_name:string;condominium_slug?:string;towers:string[];is_superadmin?:boolean};
type Category={id:string;name:string;icon:string;is_active?:boolean};
type Shop={id:string;slug:string;name:string;description:string;cover_image:string|null;logo_image:string|null;status?:string;is_open:boolean;is_public?:boolean;is_owner?:boolean;delivery_enabled:boolean;delivery_fee_cents:number;pickup_enabled:boolean;lead_time:string;pickup_instructions?:string;whatsapp?:string;payment_methods:PaymentMethod[]};
type Product={id:string;shop_id:string;shop_name?:string;is_open?:boolean;visibility:'available'|'unavailable'|'hidden';category_id:string;name:string;description:string;price_cents:number;promo_price_cents:number|null;image_url:string|null;stock:number|null;is_available?:boolean;lead_time?:string;is_featured?:boolean;option_groups?:OptionGroup[]};
type Order={id:string;code:number;status:string;has_review?:boolean;can_review?:boolean;is_own_shop?:boolean;total_cents:number;shop_name:string;buyer_name:string;buyer_phone:string;tower:string;apartment:string;fulfillment:string;delivery_day:string|null;delivery_window:string;delivery_instructions:string[];note:string;subtotal_cents:number;delivery_fee_cents:number;payment_method?:PaymentMethod|null;items:{name:string;quantity:number;unit_price_cents:number;note:string;options?:{group:string;name:string;price_cents:number;quantity?:number}[]}[];created_at:string};
type ReviewStatus='pending'|'approved'|'rejected';
type PublicReview={id:string;rating:number;description:string;created_at:string};
type ReviewSummary={average:number|null;count:number};
type PublicReviews={summary:ReviewSummary;reviews:PublicReview[]};
type SellerReview={id:string;order_id:string;order_code:number;rating:number;description:string;status:ReviewStatus;created_at:string;moderated_at:string|null};
type ContentReport={id:string;target_type:'shop'|'product';target_id:string;target_name:string;reason:string;details:string;product_blocked:boolean;status:'open'|'resolved';created_at:string};
type CartItem={product:Product;quantity:number;note:string;selections?:Selection;line_key?:string};
type CheckoutQuote={subtotal_cents:number;delivery_fee_cents:number;total_cents:number;lines:{
  name:string;quantity:number;unit_price_cents:number;total_cents:number;
  options:{group:string;name:string;price_cents:number;quantity?:number}[];note:string
}[]};
const addOns=(p:Product,choices:Selection={})=>{
  try{return previewExtrasTotal(p.option_groups??[],choices);}catch{return 0;}
};
const cartUnitPrice=(i:CartItem)=>price(i.product)+addOns(i.product,i.selections);
const moneyInput=(v:number)=>Number.isFinite(v)?(v/100).toFixed(2):'0.00';
function MoneyInput({cents,onValue}:{cents:number;onValue:(value:number)=>void}){
  const [raw,setRaw]=useState(moneyInput(cents));
  const [focused,setFocused]=useState(false);
  useEffect(()=>{if(!focused)setRaw(moneyInput(cents));},[cents,focused]);
  return <input type="text" inputMode="decimal" autoComplete="off"
    value={raw} onFocus={e=>{setFocused(true);e.target.select();}}
    onChange={e=>{
      const value=e.target.value;
      const parsed=parseMoneyInput(value);
      if(parsed===null)return;
      setRaw(value);
      onValue(parsed);
    }} onBlur={()=>setFocused(false)}/>;
}
type HomeData={categories:Category[];shops:Shop[];products:Product[];recentProducts:Product[]};
type AdminData={towers:string[];stats:{residents:number;shops:number;orders:number};categories:Category[]};
type View='inbox'|'notification-preferences'|'fairs'|'ads-admin'|'home'|'categories'|'offers'|'favorites'|'orders'|'account'|'shop'|'product'|'cart'|'success'|'seller'|'admin'|'platform'|'giveaways';
type Tenant={id:string;name:string;slug:string;subdomain:string;custom_domain:string|null;is_active:boolean;residents:number;shops:number};
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const price=(p:Product)=>p.promo_price_cents??p.price_cents;
const statusLabel:Record<string,string>={awaiting_confirmation:'Aguardando confirmação',confirmed:'Confirmado',completed:'Concluído',cancelled:'Cancelado',pending:'Em análise',approved:'Ativo',suspended:'Suspenso',deleted:'Excluído'};
const emptyHome:HomeData={categories:[],shops:[],products:[],recentProducts:[]};
const cartShopSafe=(cart:CartItem[],shops:Shop[],selected:{shop:Shop}|null,loaded:Shop|null)=>{
  return shops.find(s=>s.id===cart[0]?.product.shop_id)||
    (selected&&cart.length>0&&selected.shop.id===cart[0].product.shop_id?selected.shop:undefined)||
    (loaded&&cart.length>0&&loaded.id===cart[0].product.shop_id?loaded:undefined);
};
type OrderFilter='all'|'awaiting_confirmation'|'confirmed'|'completed'|'cancelled';
const orderFilters:{key:OrderFilter;label:string}[]=[
  {key:'all',label:'Todos'},
  {key:'awaiting_confirmation',label:'Criados'},
  {key:'confirmed',label:'Confirmados'},
  {key:'completed',label:'Concluídos'},
  {key:'cancelled',label:'Cancelados'}
];

// Compress large photos before our API request (Vercel Functions: 4.5 MB).
// The backend independently validates image format and size.
async function prepareImageForUpload(file:File):Promise<File>{
  if(!IMAGE_MIME_TYPES.some(type=>type===file.type))throw new Error('Imagem deve ser JPG, PNG ou WebP.');
  if(!imageSizeIsAllowed(file.size))throw new Error('A imagem deve ter no máximo 10 MB.');
  if(file.size<=4_000_000)return file;
  let bitmap:ImageBitmap;
  try{bitmap=await createImageBitmap(file);}
  catch{throw new Error('Não foi possível ler a imagem selecionada.');}
  try{
    const ratio=Math.min(1,960/bitmap.width,960/bitmap.height);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Não foi possível preparar a imagem.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(
      result=>result?resolve(result):reject(new Error('Não foi possível otimizar a imagem.')),
      'image/webp',0.8
    ));
    if(blob.type!=='image/webp'||!imageSizeIsAllowed(blob.size)||blob.size>4_000_000)
      throw new Error('Não foi possível reduzir a imagem para envio.');
    return new File([blob],'foto.webp',{type:'image/webp'});
  }finally{bitmap.close();}
}

class ApiRequestError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}
async function api<T>(url:string,opts:RequestInit={}):Promise<T>{
  const generation=currentSessionGeneration();
  const method=(opts.method??'GET').toUpperCase();
  const res=await fetch('/api/'+url,{credentials:'same-origin',...opts,headers:{...(opts.body instanceof FormData?{}:{'Content-Type':'application/json'}),...opts.headers}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok){
    if(sessionWasRevoked(res.status,url.split('?')[0],method,generation))
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new ApiRequestError(data.error||'Não foi possível concluir.',res.status);
  }
  return data as T;
}
const payload=(data:unknown)=>JSON.stringify(data);
function ShopLogo({src,name}:{src?:string|null;name:string}){
  return <div className="shop-logo">{src?<img src={src} alt={'Foto da loja '+name}/>:<Store size={27}/>}</div>;
}
function ProductPicture({src,name,large=false}:{src?:string|null;name:string;large?:boolean}){
  return <div className={'product-photo'+(large?' product-photo-lg':'')}>
    {src?<img src={src} alt={name} loading="lazy"/>:<div className="photo-placeholder"><ShoppingBasket size={large?54:34} strokeWidth={1.5}/><span>feito por vizinhos</span></div>}
  </div>;
}
function CategorySymbol({name,icon}:{name:string;icon?:string}){
  const lower=name.toLowerCase();
  const icons:Record<string,React.ElementType>={
    'cake-slice':CakeSlice,'sandwich':Sandwich,'utensils':Utensils,'coffee':Coffee,
    'sparkles':Sparkles,'shirt':Shirt,'gift':Gift,'shopping-bag':ShoppingBag,
    'pizza':Pizza,'ice-cream-cone':IceCreamCone,'shopping-basket':ShoppingBasket,
    'wrench':Wrench,'heart-pulse':HeartPulse,'house':House,'smartphone':Smartphone
  };
  const Fallback=lower.includes('bolo')||lower.includes('doce')?CakeSlice:lower.includes('pão')||lower.includes('salgado')?ShoppingBasket:lower.includes('refei')?Utensils:lower.includes('bebida')?Coffee:lower.includes('presente')?Gift:lower.includes('beleza')?Sparkles:ShoppingBag;
  const Icon=icons[icon??'']??Fallback;
  return <Icon size={25} strokeWidth={1.8}/>;
}
function Pill({children,tone='neutral'}:{children:React.ReactNode;tone?:'neutral'|'green'|'orange'}){
  return <span className={'pill pill-'+tone}>{children}</span>;
}
function SectionHeader({title,action,onAction}:{title:string;action?:string;onAction?:()=>void}){
  return <div className="section-heading"><h2>{title}</h2>{action&&<button className="quiet-link" onClick={onAction}>{action}<ChevronRight size={15}/></button>}</div>;
}
function CategoryArtwork({category}:{category:Category}){
  return <IllustrationSlot className="category-art" src={getCategoryArtwork(category.name,category.icon)}
    alt={'Categoria '+category.name} fit="contain"
    fallback={<CategorySymbol name={category.name} icon={category.icon}/>}/>;
}
function Empty({title,subtitle,action,onAction,art='emptyProducts'}:{title:string;subtitle:string;action?:string;onAction?:()=>void;art?:'emptyProducts'|'emptyShops'|'emptyOrders'|'emptyFavorites'}){
  return <div className="empty-state"><IllustrationSlot className="empty-art" src={artwork[art]} alt={title}
    fallback={<ShoppingBasket size={35}/>}/><h3>{title}</h3><p>{subtitle}</p>
    {action&&<button className="outline-button" onClick={onAction}>{action}</button>}</div>;
}
function OrderProgress({status}:{status:string}) {
  if(status==='cancelled')return <p className="order-progress-note">Este pedido foi cancelado. Consulte a loja pelo WhatsApp para esclarecer dúvidas.</p>;
  const current=status==='completed'?3:status==='confirmed'?2:1;
  const steps=['Pedido criado','Confirmado','Concluído'];
  return <div className="order-progress" aria-label={'Andamento do pedido: '+(statusLabel[status]??status)}>
    {steps.map((label,index)=><div className={'order-progress-step'+(index<current?' completed':'')} key={label}>
      <span className="order-step-dot">{index<current?<Check size={12} strokeWidth={3}/>:index+1}</span>
      <span>{label}</span>
    </div>)}
  </div>;
}
function ProductCard({p,onClick,favorite,onFavorite,onEdit}:{p:Product;onClick:()=>void;favorite:boolean;onFavorite:(id:string)=>void;onEdit?:()=>void}){
  const soldOut=p.stock===0;
  const closed=p.is_open===false;
  const unavailable=closed||soldOut||p.visibility==='unavailable';
  return <article className={'product-card'+(unavailable?' is-unavailable':'')+(closed?' is-shop-closed':'')}>
    {unavailable&&<span className="unavailable-tag">{closed?'Loja fechada':soldOut?'Esgotado':'Indisponível'}</span>}
    <button className="product-open" disabled={unavailable} onClick={onClick} aria-label={'Ver '+p.name}>
      <div className="product-card-media">
        <ProductPicture src={p.image_url} name={p.name}/>
        {p.promo_price_cents!=null&&<span className="card-offer">Oferta</span>}
      </div>
      <div className="product-meta"><span className="product-name">{p.name}</span><span className="muted ellipsis">{p.shop_name??''}</span>
        <div className="product-card-footer">
          <div className="product-prices">{p.promo_price_cents!=null&&<del>{money(p.price_cents)}</del>}<strong>{money(price(p))}</strong></div>
          {!unavailable&&<span className="product-card-add-hint" aria-hidden="true"><Plus size={22} strokeWidth={3}/></span>}
        </div>
      </div>
    </button>
    {onEdit?<button type="button" className="product-edit-button" onClick={onEdit} aria-label={'Editar '+p.name} title="Editar produto">
      <Pencil size={15}/>
    </button>:<button disabled={closed} className={'favorite-heart'+(favorite?' is-favorite':'')} onClick={()=>onFavorite(p.id)} aria-label={favorite?'Remover dos favoritos':'Salvar nos favoritos'} aria-pressed={favorite}>
      <Heart size={19} fill={favorite?'currentColor':'none'}/>
    </button>}
  </article>;
}

export default function Page(){
  const [viewer,setViewer]=useState<Viewer|null>(null);
  const [loading,setLoading]=useState(true);
  const [authMode,setAuthMode]=useState<'login'|'register'|'recover'|'reset'>('login');
  const [passwordRecoveryEnabled,setPasswordRecoveryEnabled]=useState(false);
  const [showDeleteAccount,setShowDeleteAccount]=useState(false);
  const [deleteConfirmation,setDeleteConfirmation]=useState('');
  const [deletePassword,setDeletePassword]=useState('');
  const [resetEmail,setResetEmail]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [googleEnabled,setGoogleEnabled]=useState(false);
  const [googleSignup,setGoogleSignup]=useState<{email:string;name:string}|null>(null);
  const [authForm,setAuthForm]=useState({name:'',email:'',phone:'',password:'',invite:'',tower:'',apartment:''});
  const [condoLookup,setCondoLookup]=useState<{name:string;towers:string[]}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [toast,setToast]=useState('');
  const [view,setView]=useState<View>('home');
  const [unreadNoticeCount,setUnreadNoticeCount]=useState(0);
  const [home,setHome]=useState<HomeData>(emptyHome);
  const recentProductsTrackRef=useRef<HTMLDivElement|null>(null);
  const [ads,setAds]=useState<AdCampaign[]>([]);
  const [favoriteIds,setFavoriteIds]=useState<string[]>([]);
  const [favoriteProducts,setFavoriteProducts]=useState<Product[]>([]);
  const [favoriteShopIds,setFavoriteShopIds]=useState<string[]>([]);
  const [favoriteShops,setFavoriteShops]=useState<Shop[]>([]);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [catalogProducts,setCatalogProducts]=useState<Product[]>([]);
  const [catalogPage,setCatalogPage]=useState(0);
  const [catalogHasMore,setCatalogHasMore]=useState(false);
  const [catalogLoading,setCatalogLoading]=useState(false);
  const [offersProducts,setOffersProducts]=useState<Product[]>([]);
  const [offersPage,setOffersPage]=useState(0);
  const [offersHasMore,setOffersHasMore]=useState(false);
  const [offersLoading,setOffersLoading]=useState(false);
  const [offersError,setOffersError]=useState('');
  const [offersReload,setOffersReload]=useState(0);
  const [shopDirectory,setShopDirectory]=useState<{key:string;shops:Shop[];nextCursor:string|null;hasMore:boolean}>({key:'',shops:[],nextCursor:null,hasMore:false});
  const [shopDirectoryRequest,setShopDirectoryRequest]=useState<{key:string;cursor:string|null}>({key:'',cursor:null});
  const [shopDirectoryLoading,setShopDirectoryLoading]=useState(false);
  const [shopDirectoryError,setShopDirectoryError]=useState('');
  const [cartShopLookup,setCartShopLookup]=useState<{id:string;shop:Shop|null;error:string}|null>(null);
  const [cartShopCatalog,setCartShopCatalog]=useState<{id:string;products:Product[]}|null>(null);
  const [cartShopRetry,setCartShopRetry]=useState(0);
  const [selectedShop,setSelectedShop]=useState<{shop:Shop;products:Product[]}|null>(null);
  const [shopReviews,setShopReviews]=useState<PublicReviews|null>(null);
  const [sellerReviews,setSellerReviews]=useState<SellerReview[]>([]);
  const [reviewOrderId,setReviewOrderId]=useState<string|null>(null);
  const [reviewRating,setReviewRating]=useState(0);
  const [reviewText,setReviewText]=useState('');
  const [sharedShopId,setSharedShopId]=useState<string|null>(null);
  const [sharedShopWelcome,setSharedShopWelcome]=useState<{shop:string;condominium:string;is_public?:boolean}|null>(null);
  const [publicShopView,setPublicShopView]=useState<PublicShopPayload|null>(null);
  const [sharedShopChoice,setSharedShopChoice]=useState(false);
  const [shareFallback,setShareFallback]=useState<{link:string;name:string;shopId?:string}|null>(null);
  const [selectedProduct,setSelectedProduct]=useState<Product|null>(null);
  const [qty,setQty]=useState(1);
  const [itemNote,setItemNote]=useState('');
  const [productChoices,setProductChoices]=useState<Selection>({});
  const [cart,setCart]=useState<CartItem[]>([]);
  const [fulfillment,setFulfillment]=useState<'delivery'|'pickup'>('delivery');
  const [paymentMethod,setPaymentMethod]=useState<PaymentMethod|null>(null);
  const [deliveryDay,setDeliveryDay]=useState('');
  const [deliveryWindow,setDeliveryWindow]=useState('');
  const [instructions,setInstructions]=useState<string[]>([]);
  const [checkoutNote,setCheckoutNote]=useState('');
  const [lastOrder,setLastOrder]=useState<{code:number;whatsapp_url:string}|null>(null);
  const [reopenWhatsAppUrl,setReopenWhatsAppUrl]=useState<string|null>(null);
  const [checkoutKey,setCheckoutKey]=useState<string|null>(null);
  const [pendingAttempt,setPendingAttempt]=useState<CheckoutAttempt|null>(null);
  const checkoutInFlight=useRef(false);
  const [revisedQuote,setRevisedQuote]=useState<CheckoutQuote|null>(null);
  const [orders,setOrders]=useState<Order[]>([]);
  const [orderFilter,setOrderFilter]=useState<OrderFilter>('all');
  const [ordersLoading,setOrdersLoading]=useState(false);
  const [ordersLoadingMore,setOrdersLoadingMore]=useState(false);
  const [ordersRefreshing,setOrdersRefreshing]=useState(false);
  const [ordersRefreshError,setOrdersRefreshError]=useState('');
  const [ordersUpdatedAt,setOrdersUpdatedAt]=useState<Date|null>(null);
  const [ordersCursor,setOrdersCursor]=useState<string|null>(null);
  const buyerHistoryExpanded=useRef(false);
  const lastBuyerRefreshAt=useRef(0);
  const [sellerOrders,setSellerOrders]=useState<Order[]>([]);
  const [sellerOrderView,setSellerOrderView]=useState<SellerOrderSection>('new');
  const [expandedSellerOrder,setExpandedSellerOrder]=useState<string|null>(null);
  const [sellerOrdersCursor,setSellerOrdersCursor]=useState<string|null>(null);
  const [sellerOrdersLoadingMore,setSellerOrdersLoadingMore]=useState(false);
  const buyerOrdersRequest=useRef(0);
  const sellerOrdersRequest=useRef(0);
  const [myShop,setMyShop]=useState<Shop|null>(null);
  const [showDeleteShop,setShowDeleteShop]=useState(false);
  const [shopDeleteConfirmation,setShopDeleteConfirmation]=useState('');
  const [cropRequest,setCropRequest]=useState<{file:File;kind:ImageKind}|null>(null);
  const [myProducts,setMyProducts]=useState<Product[]>([]);
  const [adminTab,setAdminTab]=useState<'overview'|'residents'|'shops'|'fairs'|'categories'|'settings'|'reports'>('overview');
  const [platformTab,setPlatformTab]=useState<'growth'|'condominiums'|'administrators'|'campaigns'>('growth');
  const [tenantPage,setTenantPage]=useState(0);
  const [tenantSearch,setTenantSearch]=useState('');
  const [tenantList,setTenantList]=useState<Tenant[]>([]);
  const [tenantTotalPages,setTenantTotalPages]=useState(1);
  const [tenantTotal,setTenantTotal]=useState(0);
  const [adminData,setAdminData]=useState<AdminData|null>(null);
  const [tenants,setTenants]=useState<Tenant[]>([]);
  const [tenantMenuOpen,setTenantMenuOpen]=useState(false);
  const [tenantMenuLoading,setTenantMenuLoading]=useState(false);
  const [tenantForm,setTenantForm]=useState({name:'',slug:'',invite_code:'',tower_scheme:'letters',tower_count:30,custom_domain:''});
  const [tenantAdmin,setTenantAdmin]=useState({condominium_id:'',name:'',email:'',password:''});
  const [sellerTab,setSellerTab]=useState<'orders'|'products'|'reviews'|'settings'|'insights'|'fairs'>('orders');
  const [shopForm,setShopForm]=useState<ShopDraft>(blankShopDraft);
  const shopDraftScopeRef=useRef<string|null>(null);
  const shopDraftDirtyRef=useRef(false);
  const [shopDraftDirty,setShopDraftDirty]=useState(false);
  const [tenantListRevision,setTenantListRevision]=useState(0);
  const viewerRef=useRef<Viewer|null>(null);
  viewerRef.current=viewer;
  const clearTenantState=useCallback(()=>{
    setSelectedShop(null);setSelectedProduct(null);setShopReviews(null);
    setMyShop(null);setMyProducts([]);setSellerReviews([]);
    setAdminData(null);setReports([]);setReportPage(0);setInvite('');setCustomCode('');
    setHome(emptyHome);setAds([]);setCatalogProducts([]);setCatalogPage(0);setCategory('');
    setShopDirectory({key:'',shops:[],nextCursor:null,hasMore:false});setCartShopLookup(null);setCartShopCatalog(null);
    setOrders([]);setOrdersCursor(null);setSellerOrders([]);setSellerOrdersCursor(null);
    setFavoriteIds([]);setFavoriteProducts([]);setFavoriteShopIds([]);setFavoriteShops([]);
    setCart([]);setCheckoutKey(null);setPendingAttempt(null);setLastOrder(null);
    setReopenWhatsAppUrl(null);setRevisedQuote(null);
    setShopForm(blankShopDraft);shopDraftScopeRef.current=null;shopDraftDirtyRef.current=false;setShopDraftDirty(false);
  },[]);
  const clearSessionState=useCallback(()=>{
    const prev=viewerRef.current;
    if(shopDraftScopeRef.current){try{window.sessionStorage.removeItem(shopDraftScopeRef.current);}catch{}}
    if(prev?.id&&prev.condominium_id){
      try{window.localStorage.removeItem('condovery_cart:'+prev.id+':'+prev.condominium_id);}catch{}
    }
    try{window.localStorage.removeItem('condovery_cart');}catch{}
    clearTenantState();
    setViewer(null);setGoogleSignup(null);setAuthMode('login');
    setAuthForm({name:'',email:'',phone:'',password:'',invite:'',tower:'',apartment:''});
    setProfile({name:'',phone:'',tower:'',apartment:'',avatar_image:''});
    setTenants([]);setTenantList([]);setTenantAdmin({condominium_id:'',name:'',email:'',password:''});
    setNewPassword('');setDeleteConfirmation('');setDeletePassword('');
    setShowDeleteAccount(false);setShowDeleteShop(false);setView('home');
  },[clearTenantState]);
  useEffect(()=>{
    const expire=()=>{
      // The session can already have been cleared, or a later login succeeded.
      if(!viewerRef.current)return;
      advanceSessionGeneration();
      clearSessionState();
      viewerRef.current=null;
      setError('Sua sessão expirou. Entre novamente.');
    };
    // Session-expired events are sent only for revoked authenticated requests.
    window.addEventListener(SESSION_EXPIRED_EVENT,expire);
    return()=>window.removeEventListener(SESSION_EXPIRED_EVENT,expire);
  },[clearSessionState]);
  useEffect(()=>{
    // A suspended browser tab may keep showing outdated private information
    // even without another API call. Revalidate when it becomes visible.
    let active=true;
    const validate=()=>{
      if(document.visibilityState!=='visible'||!viewerRef.current)return;
      const epoch=currentSessionGeneration();
      api<{viewer:Viewer|null}>('me')
        .then(r=>{
          if(active&&!r.viewer&&epoch===currentSessionGeneration()&&viewerRef.current)
            window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        })
        .catch(()=>{/* Offline is not logout: allow the next revalidation. */});
    };
    document.addEventListener('visibilitychange',validate);
    return()=>{active=false;document.removeEventListener('visibilitychange',validate);};
  },[]);
  const [productForm,setProductForm]=useState({id:'',name:'',description:'',category_id:'',price:'',promo:'',stock:'',image_url:'',visibility:'available' as Product['visibility'],lead_time:'',option_groups:[] as OptionGroup[]});
  const [editingProduct,setEditingProduct]=useState(false);
  const [deleteProductTarget,setDeleteProductTarget]=useState<Product|null>(null);
  const [profile,setProfile]=useState({name:'',phone:'',tower:'',apartment:'',avatar_image:''});
  const [invite,setInvite]=useState('');
  const [customCode,setCustomCode]=useState('');
  const [acceptedGuidelines,setAcceptedGuidelines]=useState(false);
  const [reports,setReports]=useState<ContentReport[]>([]);
  const [reportPage,setReportPage]=useState(0);
  const [reportStatus,setReportStatus]=useState('open');
  const [reportPages,setReportPages]=useState(1);
  const [reportTotal,setReportTotal]=useState(0);
  const [reportRevision,setReportRevision]=useState(0);
  const [reportTarget,setReportTarget]=useState<{type:'shop'|'product';id:string;name:string}|null>(null);
  const [reportReason,setReportReason]=useState<'language'|'image'|'inappropriate'|'other'>('image');
  const [reportDetails,setReportDetails]=useState('');
  const [newCategory,setNewCategory]=useState('');
  const [categoryIcon,setCategoryIcon]=useState('sandwich');
  const [towerScheme,setTowerScheme]=useState<TowerScheme>('letters');
  const [towerCount,setTowerCount]=useState(30);

  const updateShopForm=(change:React.SetStateAction<ShopDraft>)=>{
    if(viewer){
      shopDraftScopeRef.current=shopDraftKey(viewer.id,viewer.condominium_id,myShop?.id??null);
      shopDraftDirtyRef.current=true;
      setShopDraftDirty(true);
    }
    setShopForm(change);
  };
  useEffect(()=>{
    if(!viewer||!shopDraftDirty)return;
    const scope=shopDraftKey(viewer.id,viewer.condominium_id,myShop?.id??null);
    if(scope!==shopDraftScopeRef.current)return;
    try{window.sessionStorage.setItem(scope,JSON.stringify(shopForm));}catch{}
  },[shopForm,shopDraftDirty,viewer?.id,viewer?.condominium_id,myShop?.id]);
  const discardShopDraft=()=>{
    if(shopDraftScopeRef.current){
      try{window.sessionStorage.removeItem(shopDraftScopeRef.current);}catch{}
    }
    shopDraftDirtyRef.current=false;setShopDraftDirty(false);
    void loadMine().catch(fail);
  };
  const notify=(msg:string)=>{setToast(msg);setError('');};
  const fail=(e:unknown)=>setError(e instanceof Error?e.message:'Não foi possível concluir.');
  const go=(next:View)=>{
    setError('');setView(next);
    if(next!=='shop'){
      const url=new URL(window.location.href);
      if(url.searchParams.has('loja')||extractShopSlugFromPath(url.pathname)){
        url.searchParams.delete('loja');
        window.history.replaceState({},'','/' + url.search);
      }
    }
    window.scrollTo({top:0,behavior:'smooth'});
  };
  useEffect(()=>{
    if(!viewer||viewer.status!=='approved'){
      setUnreadNoticeCount(0);
      return;
    }
    let active=true;
    const refresh=async()=>{
      try{
        const data=await api<{unread_count:number}>('push/summary');
        if(active)setUnreadNoticeCount(data.unread_count);
      }catch{/* Inbox remains accessible even if the badge cannot refresh. */}
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),20000);
    return()=>{active=false;window.clearInterval(timer);};
  },[viewer?.id,viewer?.condominium_id,viewer?.status]);
  const refreshUnread=()=>{
    void api<{unread_count:number}>('push/summary')
      .then(r=>setUnreadNoticeCount(r.unread_count))
      .catch(()=>{});
  };
  const openNotice=(notice:InboxNotice)=>{
    if(notice.kind==='order'){
      go('orders');
      void loadOrders(orderFilter).catch(fail);
    }else if(notice.kind==='discovery_shop'&&notice.target_id){
      void openShop(notice.target_id);
    }else if(notice.kind==='discovery_products'||notice.kind==='discovery_sunday'){
      setQuery('');setCategory('');go('categories');
    }else if(['seller_order','seller_reminder','seller_review'].includes(notice.kind)){
      setSellerTab(notice.kind==='seller_review'?'reviews':'orders');
      void loadMine().catch(fail);
      go('seller');
    }
  };
  const loadHome=useCallback(async()=>{
    const [data,adData]=await Promise.all([api<HomeData>('home'),api<{campaigns:AdCampaign[]}>('ads').catch(()=>({campaigns:[]}))]);
    setHome(data);setAds(adData.campaigns);
  },[]);
  const loadFavorites=useCallback(async()=>{
    const result=await api<{ids:string[];products:Product[]}>('favorites');
    setFavoriteIds(result.ids);setFavoriteProducts(result.products);
  },[]);
  const loadShopFavorites=useCallback(async()=>{
    const result=await api<{ids:string[];shops:Shop[]}>('favorite-shops');
    setFavoriteShopIds(result.ids);setFavoriteShops(result.shops);
  },[]);
  const loadMine=useCallback(async(forViewer?:Viewer)=>{
    const data=await api<{shop:Shop|null;products:Product[]}>('shops/mine');
    const u=forViewer??viewerRef.current;
    setMyShop(data.shop);setMyProducts(data.products);
    if(!u)return;
    const scope=shopDraftKey(u.id,u.condominium_id,data.shop?.id??null);
    const server:ShopDraft=data.shop?{
      name:data.shop.name,description:data.shop.description,whatsapp:data.shop.whatsapp??'',
      is_open:data.shop.is_open,is_public:Boolean(data.shop.is_public),delivery_enabled:data.shop.delivery_enabled,delivery_fee_cents:data.shop.delivery_fee_cents??0,pickup_enabled:data.shop.pickup_enabled,
      lead_time:data.shop.lead_time??'',pickup_instructions:data.shop.pickup_instructions??'',cover_image:data.shop.cover_image??'',logo_image:data.shop.logo_image??'',payment_methods:allowedPaymentMethods(data.shop.payment_methods)
    }:blankShopDraft();
    if(scope!==shopDraftScopeRef.current){
      let saved:ShopDraft|null=null;
      try{saved=readShopDraft(window.sessionStorage.getItem(scope));}catch{}
      shopDraftScopeRef.current=scope;
      shopDraftDirtyRef.current=!!saved;
      setShopDraftDirty(!!saved);
      setShopForm(saved??server);
    }else if(!shopDraftDirtyRef.current){
      setShopForm(server);
    }
  },[]);
  const loadOrders=useCallback(async(filter:OrderFilter='all',cursor?:string,mode:'replace'|'refresh'='replace')=>{
    const current=++buyerOrdersRequest.current;
    const params=new URLSearchParams({limit:'20'});
    if(filter!=='all')params.set('status',filter);
    if(cursor)params.set('cursor',cursor);
    const result=await api<{orders:Order[];nextCursor:string|null}>('orders?'+params.toString());
    if(current!==buyerOrdersRequest.current)return;
    if(cursor){
      buyerHistoryExpanded.current=true;
      setOrders(previous=>{
        const existing=new Set(previous.map(o=>o.id));
        return [...previous,...result.orders.filter(o=>!existing.has(o.id))];
      });
      setOrdersCursor(result.nextCursor??null);
    }else if(mode==='refresh'){
      setOrders(previous=>mergeRefreshedOrders(result.orders,previous,buyerHistoryExpanded.current));
      if(!buyerHistoryExpanded.current)setOrdersCursor(result.nextCursor??null);
    }else{
      buyerHistoryExpanded.current=false;
      setOrders(result.orders);
      setOrdersCursor(result.nextCursor??null);
    }
    lastBuyerRefreshAt.current=Date.now();
    setOrdersUpdatedAt(new Date());
    setOrdersRefreshError('');
  },[]);
  const loadSellerOrders=useCallback(async(cursor?:string)=>{
    const current=++sellerOrdersRequest.current;
    const params=new URLSearchParams({scope:'seller',limit:'20'});
    if(cursor)params.set('cursor',cursor);
    const result=await api<{orders:Order[];nextCursor:string|null}>('orders?'+params.toString());
    if(current!==sellerOrdersRequest.current)return;
    if(cursor)setSellerOrders(previous=>{
      const existing=new Set(previous.map(o=>o.id));
      return [...previous,...result.orders.filter(o=>!existing.has(o.id))];
    });
    else setSellerOrders(result.orders);
    setSellerOrdersCursor(result.nextCursor??null);
  },[]);
  const loadSellerReviews=useCallback(async()=>{
    const result=await api<{reviews:SellerReview[]}>('shops/mine/reviews');
    setSellerReviews(result.reviews);
  },[]);
  const loadAdmin=useCallback(async()=>{
    const summary=await api<AdminData>('admin/summary');
    setAdminData(summary);
    const scheme=currentTowerScheme(summary.towers??[]);
    if(scheme)setTowerScheme(scheme);
    setTowerCount(summary.towers?.length||30);
  },[]);
  useEffect(()=>{
    if(view!=='admin'||adminTab!=='reports'||viewer?.role!=='admin')return;
    let active=true;
    api<{reports:ContentReport[];total:number;totalPages:number}>('admin/reports?page='+reportPage+'&status='+reportStatus)
      .then(data=>{if(active){setReports(data.reports);setReportTotal(data.total);setReportPages(data.totalPages);}})
      .catch(fail);
    return()=>{active=false;};
  },[view,adminTab,viewer?.role,viewer?.condominium_id,reportPage,reportStatus,reportRevision]);
  const loadTenants=useCallback(async()=>{
    const result=await api<{condominiums:Tenant[]}>('platform/condominiums?mode=options');
    setTenants(result.condominiums);
  },[]);
  useEffect(()=>{
    // Administrators require the tenant selector; growth statistics do not.
    if(view==='platform'&&platformTab==='administrators'&&viewer?.is_superadmin)
      void loadTenants().catch(fail);
  },[view,platformTab,viewer?.is_superadmin,loadTenants]);
  useEffect(()=>{
    if(view!=='platform'||platformTab!=='condominiums'||!viewer?.is_superadmin)return;
    let active=true;
    const timer=setTimeout(()=>{
      api<{condominiums:Tenant[];totalPages:number;total:number}>('platform/condominiums?page='+tenantPage+'&search='+encodeURIComponent(tenantSearch))
        .then(data=>{if(active){setTenantList(data.condominiums);setTenantTotalPages(data.totalPages);setTenantTotal(data.total);}})
        .catch(fail);
    },250);
    return()=>{active=false;clearTimeout(timer);};
  },[view,platformTab,viewer?.is_superadmin,tenantPage,tenantSearch,tenantListRevision]);
  async function createTenant(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      await api('platform/condominiums',{method:'POST',body:payload({
        ...tenantForm,custom_domain:tenantForm.custom_domain||undefined
      })});
      setTenantListRevision(v=>v+1);
      await loadTenants();notify('Condomínio criado. Agora cadastre o administrador.');
      setTenantForm({name:'',slug:'',invite_code:'',tower_scheme:'letters',tower_count:30,custom_domain:''});
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function provisionTenantAdmin(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      await api('platform/condominiums/admin',{method:'POST',body:payload(tenantAdmin)});
      notify('Administrador criado. Compartilhe suas credenciais por canal seguro.');
      setTenantAdmin({condominium_id:'',name:'',email:'',password:''});
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function showTenantMenu(){
    if(tenantMenuOpen){setTenantMenuOpen(false);return;}
    setTenantMenuOpen(true);setTenantMenuLoading(true);setError('');
    try{await loadTenants();}catch(e){fail(e);}finally{setTenantMenuLoading(false);}
  }
  async function switchTenant(id:string){
    setBusy(true);setError('');setTenantMenuOpen(false);
    try{
      await api('platform/condominiums/switch',{method:'POST',body:payload({condominium_id:id})});
      clearTenantState();
      const data=await api<{viewer:Viewer}>('me');
      setViewer(data.viewer);
      setProfile({name:data.viewer.name,phone:data.viewer.phone,tower:data.viewer.tower,apartment:data.viewer.apartment,avatar_image:data.viewer.avatar_image??''});
      await refresh(data.viewer);
      go('admin');notify('Condomínio ativo alterado para '+data.viewer.condominium_name+'.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  // Orders are fetched by the orders-view effect when that screen opens.
  // Avoid fetching them at login (and again when entering the orders screen).
  const refresh=useCallback(async(u:Viewer)=>{
    await Promise.all([loadHome(),loadMine(u),loadFavorites(),loadShopFavorites()]);
  },[loadHome,loadMine,loadFavorites,loadShopFavorites]);

  useEffect(()=>{
    const fromPath=extractShopSlugFromPath(window.location.pathname);
    const link=fromPath?.shopSlug??new URLSearchParams(window.location.search).get('loja');
    if(link&&/^(?:[0-9a-f]{8}-[0-9a-f-]{27,}|[a-z0-9]+(?:-[a-z0-9]+)*)$/i.test(link)){
      setSharedShopId(link);
      const shareParams=new URLSearchParams({slug:link});
      if(fromPath?.condominiumSlug)shareParams.set('condominio',fromPath.condominiumSlug);
      fetch('/api/share/shop?'+shareParams.toString()).then(async response=>response.ok?response.json():null).then(data=>{
        if(!data)return;
        setSharedShopWelcome({shop:data.shop,condominium:data.condominium,is_public:Boolean(data.is_public)});
        if(data.is_public){
          fetch('/api/share/shop/view?'+shareParams.toString())
            .then(async res=>res.ok?res.json():null)
            .then(viewData=>{if(viewData)setPublicShopView(viewData);})
            .catch(()=>{});
        }
      }).catch(()=>{});
    }
    api<{google:boolean;passwordRecovery:boolean}>('auth/providers').then(r=>{
      setGoogleEnabled(r.google);setPasswordRecoveryEnabled(r.passwordRecovery);
    }).catch(()=>{});
    const reset=new URLSearchParams(window.location.search).get('reset');
    if(reset==='1'){
      setAuthMode('reset');
      window.history.replaceState({},'',window.location.pathname);
    }
    const confirmed=new URLSearchParams(window.location.search).get('email_confirmed');
    if(confirmed==='1'){
      setToast('E-mail confirmado pelo Supabase Auth. Entre com sua senha.');
      window.history.replaceState({},'',window.location.pathname);
    }
    const oauthFailure=new URLSearchParams(window.location.search).get('auth_error');
    if(oauthFailure){
      setError('Não foi possível concluir o acesso Google. Tente novamente.');
      window.history.replaceState({},'',window.location.pathname);
    }
  },[]);
  useEffect(()=>{
    let active=true;
    api<{viewer:Viewer|null;googleSignup?:{email:string;name:string}|null}>('me').then(async r=>{
      if(!active)return;setViewer(r.viewer);
      if(r.googleSignup){
        setGoogleSignup(r.googleSignup);
        setAuthMode('register');
        setAuthForm(s=>({...s,name:r.googleSignup!.name,email:r.googleSignup!.email,password:''}));
      }
      if(r.viewer){
        setProfile({name:r.viewer.name,phone:r.viewer.phone,tower:r.viewer.tower,apartment:r.viewer.apartment,avatar_image:r.viewer.avatar_image??''});
        if(r.viewer.status==='approved')await refresh(r.viewer);
      }
    }).catch(e=>{if(active)fail(e);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[refresh]);

  const cartStorageKey=viewer?.id&&viewer.condominium_id?'condovery_cart:'+viewer.id+':'+viewer.condominium_id:null;
  const cartLoadedKeyRef=useRef<string|null>(null);
  useEffect(()=>{
    if(!cartStorageKey){cartLoadedKeyRef.current=null;setCart([]);return;}
    let restored:CartItem[]=[];
    try{
      const raw=window.localStorage.getItem(cartStorageKey);
      if(raw){
        const parsed=JSON.parse(raw);
        if(Array.isArray(parsed)){
          restored=parsed.filter((item):item is CartItem=>
            Boolean(item&&typeof item==='object'&&item.product&&typeof item.product.id==='string'&&
              typeof item.product.shop_id==='string'&&typeof item.product.price_cents==='number'&&
              typeof item.quantity==='number'&&Number.isInteger(item.quantity)&&item.quantity>0)
          );
        }
      }
    }catch{}
    cartLoadedKeyRef.current=cartStorageKey;
    setCart(restored);
  },[cartStorageKey]);
  useEffect(()=>{
    if(!cartStorageKey||cartLoadedKeyRef.current!==cartStorageKey)return;
    try{
      if(cart.length)window.localStorage.setItem(cartStorageKey,JSON.stringify(cart));
      else window.localStorage.removeItem(cartStorageKey);
    }catch{}
  },[cart,cartStorageKey]);
  const cartShopId=cart[0]?.product.shop_id;
  const requiresCartShopLookup=!!cartShopId&&!home.shops.some(shop=>shop.id===cartShopId)&&selectedShop?.shop.id!==cartShopId;
  useEffect(()=>{
    if(!viewer||!requiresCartShopLookup||!cartShopId)return;
    let active=true;
    setCartShopLookup(null);
    api<{shop:Shop;products:Product[]}>('shops/'+cartShopId).then(result=>{
      if(active)setCartShopLookup({id:cartShopId,shop:result.shop,error:''});
    }).catch(e=>{
      if(active)setCartShopLookup({id:cartShopId,shop:null,error:e instanceof Error?e.message:'Loja indisponível.'});
    });
    return()=>{active=false;};
  },[viewer?.id,viewer?.condominium_id,cartShopId,requiresCartShopLookup,cartShopRetry]);
  const loadedCartShop=requiresCartShopLookup&&cartShopLookup?.id===cartShopId?cartShopLookup.shop:null;
  // Fresh products are fetched from this exact store; a generic home catalog can be incomplete.
  useEffect(()=>{
    if(view!=='cart'||!viewer||!cartShopId||pendingAttempt)return;
    let active=true;
    setCartShopCatalog(null);
    api<{shop:Shop;products:Product[]}>('shops/'+encodeURIComponent(cartShopId))
      .then(result=>{if(active)setCartShopCatalog({id:cartShopId,products:result.products});})
      .catch(()=>{if(active)setCartShopCatalog({id:cartShopId,products:[]});});
    return()=>{active=false;};
  },[view,viewer?.id,viewer?.condominium_id,cartShopId,pendingAttempt]);

  useEffect(()=>{
    setCheckoutKey(null);setRevisedQuote(null);
  },[cart,fulfillment,deliveryDay,deliveryWindow,instructions,checkoutNote,paymentMethod]);
  useEffect(()=>{
    if(!viewer?.id||!viewer.condominium_id){setPendingAttempt(null);return;}
    const key=checkoutAttemptStorageKey(viewer.id,viewer.condominium_id);
    let saved:CheckoutAttempt|null=null;
    try{saved=parseCheckoutAttempt(window.localStorage.getItem(key));}catch{}
    setPendingAttempt(saved);
  },[viewer?.id,viewer?.condominium_id]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),4000);return()=>clearTimeout(timer);},[toast]);
  // Admin data is private and tenant-scoped: fetch when the panel is opened,
  // not on every login or page reload.
  useEffect(()=>{
    if(view!=='admin'||viewer?.role!=='admin'||viewer.status!=='approved')return;
    loadAdmin().catch(fail);
  },[view,viewer?.role,viewer?.status,viewer?.condominium_id,loadAdmin]);
  useEffect(()=>{if(view==='seller'&&myShop?.status==='approved'){
    loadSellerOrders().catch(fail);
    loadSellerReviews().catch(fail);
  }},[view,myShop?.status,loadSellerOrders,loadSellerReviews]);
  useEffect(()=>{
    if(viewer?.status!=='approved'||!sharedShopId)return;
    const id=sharedShopId;setSharedShopId(null);
    openShop(id);
  },[viewer?.id,viewer?.status,sharedShopId]);
  useEffect(()=>{
    if(view!=='orders'||viewer?.status!=='approved')return;
    let active=true;
    buyerHistoryExpanded.current=false;
    buyerOrdersRequest.current++;
    setOrders([]);setOrdersCursor(null);setOrdersUpdatedAt(null);setOrdersRefreshError('');
    setOrdersLoading(true);
    loadOrders(orderFilter).catch(e=>{if(active)fail(e);})
      .finally(()=>{if(active)setOrdersLoading(false);});
    return()=>{
      active=false;
      buyerOrdersRequest.current++; // Ignore in-flight results after changing screens or filters.
    };
  },[view,orderFilter,viewer?.status,viewer?.condominium_id,loadOrders]);
  useEffect(()=>{
    if(view!=='orders'||viewer?.status!=='approved')return;
    let active=true;
    let inFlight=false;
    const refresh=async(force=false)=>{
      if(!active||inFlight||document.visibilityState==='hidden'||ordersLoadingMore||ordersLoading)return;
      // Focus + visibilitychange may fire together: fetch once, not twice.
      if(!force&&Date.now()-lastBuyerRefreshAt.current<5000)return;
      inFlight=true;
      setOrdersRefreshing(true);
      try{await loadOrders(orderFilter,undefined,'refresh');}
      catch{if(active)setOrdersRefreshError('Não foi possível atualizar os pedidos. Tente novamente.');}
      finally{inFlight=false;if(active)setOrdersRefreshing(false);}
    };
    const timer=window.setInterval(()=>{void refresh(true);},20000);
    const onForeground=()=>{if(document.visibilityState==='visible')void refresh();};
    document.addEventListener('visibilitychange',onForeground);
    window.addEventListener('focus',onForeground);
    return()=>{
      active=false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',onForeground);
      window.removeEventListener('focus',onForeground);
    };
  },[view,viewer?.status,viewer?.condominium_id,orderFilter,ordersLoading,ordersLoadingMore,loadOrders]);
  useEffect(()=>{setCatalogPage(0);setCatalogProducts([]);},[query,category]);
  useEffect(()=>{
    if(!viewer||viewer.status!=='approved'||(view!=='home'&&view!=='categories'))return;
    if(view==='home'&&!query.trim())return;
    let active=true;
    const timer=window.setTimeout(()=>{
      setCatalogLoading(true);
      const params=new URLSearchParams({page:String(catalogPage),limit:'24'});
      if(query.trim())params.set('search',query.trim());
      if(category)params.set('category',category);
      api<{products:Product[];hasMore:boolean}>('catalog?'+params.toString()).then(r=>{
        if(!active)return;
        setCatalogProducts(old=>catalogPage===0?r.products:[...old,...r.products]);
        setCatalogHasMore(r.hasMore);
      }).catch(e=>{if(active)fail(e);}).finally(()=>{if(active)setCatalogLoading(false);});
    },query.trim()?300:100);
    return()=>{active=false;window.clearTimeout(timer);};
  },[viewer?.id,viewer?.status,viewer?.condominium_id,view,category,query,catalogPage]);
  useEffect(()=>{
    if(!viewer||viewer.status!=='approved'||view!=='offers')return;
    let active=true;
    setOffersLoading(true);
    setOffersError('');
    const params=new URLSearchParams({page:String(offersPage),limit:'24',promo:'1'});
    api<{products:Product[];hasMore:boolean}>('catalog?'+params.toString()).then(r=>{
      if(!active)return;
      setOffersProducts(old=>offersPage===0?r.products:[...old,...r.products]);
      setOffersHasMore(r.hasMore);
    }).catch(e=>{
      if(active)setOffersError(e instanceof Error?e.message:'Não foi possível carregar as ofertas.');
    }).finally(()=>{if(active)setOffersLoading(false);});
    return()=>{active=false;};
  },[viewer?.id,viewer?.status,viewer?.condominium_id,view,offersPage,offersReload]);
  const shopDirectoryKey=(viewer?.condominium_id??'')+'|'+query.trim();
  useEffect(()=>{
    if(view==='categories'&&viewer?.status==='approved'){
      setShopDirectoryRequest({key:shopDirectoryKey,cursor:null});
      setShopDirectoryError('');
      setShopDirectoryLoading(true);
    }
  },[view,viewer?.status,shopDirectoryKey]);
  useEffect(()=>{
    if(view!=='categories'||viewer?.status!=='approved'||shopDirectoryRequest.key!==shopDirectoryKey)return;
    let active=true;
    const params=new URLSearchParams({limit:'24'});
    if(query.trim())params.set('search',query.trim());
    if(shopDirectoryRequest.cursor)params.set('cursor',shopDirectoryRequest.cursor);
    setShopDirectoryLoading(true);setShopDirectoryError('');
    api<{shops:Shop[];nextCursor:string|null;hasMore:boolean}>('shops?'+params.toString()).then(result=>{
      if(!active)return;
      setShopDirectory(previous=>{
        const shops=shopDirectoryRequest.cursor&&previous.key===shopDirectoryKey
          ?Array.from(new Map([...previous.shops,...result.shops].map(shop=>[shop.id,shop])).values())
          :result.shops;
        return {key:shopDirectoryKey,shops,nextCursor:result.nextCursor,hasMore:result.hasMore};
      });
    }).catch(e=>{
      if(active)setShopDirectoryError(e instanceof Error?e.message:'Não foi possível carregar as lojas.');
    }).finally(()=>{if(active)setShopDirectoryLoading(false);});
    return()=>{active=false;};
  },[view,viewer?.status,shopDirectoryKey,shopDirectoryRequest,query]);
  const visibleDirectoryShops=shopDirectory.key===shopDirectoryKey?shopDirectory.shops:[];
  useEffect(()=>{if(viewer?.status==='approved'&&new URLSearchParams(window.location.search).get('painel')==='vendedor'){setView('seller');window.history.replaceState({},'','/');}},[viewer?.id]);
  const categoryName=home.categories.find(c=>c.id===category)?.name;
  const commercialProductCategories=home.categories.filter(c=>isCommercialProductCategory(c.name));
  const filtered=useMemo(()=>view==='categories'||query.trim()?catalogProducts:home.products,
    [view,query,catalogProducts,home.products]);
  const cartSubtotal=cart.reduce((n,i)=>n+cartUnitPrice(i)*i.quantity,0);
  const actualFulfillment: 'delivery'|'pickup'=cartShopSafe(cart,home.shops,selectedShop,loadedCartShop)?.delivery_enabled===false?'pickup':
    (cartShopSafe(cart,home.shops,selectedShop,loadedCartShop)?.pickup_enabled===false?'delivery':fulfillment);
  const fee=actualFulfillment==='delivery'?Number(cartShopSafe(cart,home.shops,selectedShop,loadedCartShop)?.delivery_fee_cents??0):0;
  const cartTotal=cartSubtotal+fee;
  const cartCount=cart.reduce((n,i)=>n+i.quantity,0);
  // Cada produto compartilha um limite entre personalizações diferentes.
  const selectedRemaining=selectedProduct?remainingToAdd(selectedProduct.stock,cart.filter(i=>i.product.shop_id===selectedProduct.shop_id),selectedProduct.id):null;
  const selectedAddMax=Math.min(30,selectedRemaining??30);
  const cartShop=cartShopSafe(cart,home.shops,selectedShop,loadedCartShop);
  const cartRecommendations=cartShopId&&cartShop?.is_open===true&&!pendingAttempt&&cartShopCatalog?.id===cartShopId
    ? recommendStoreProducts(cartShopCatalog.products,cartShopId,cart)
    : [];
  let selectedChoicesError='';
  if(selectedProduct){
    try{selectedOptions(selectedProduct.option_groups??[],productChoices);}
    catch(e){selectedChoicesError=e instanceof Error?e.message:'Revise os acompanhamentos.';}
  }
  const acceptedPaymentMethods=allowedPaymentMethods(cartShop?.payment_methods);
  const featured=home.products.filter(p=>p.promo_price_cents!=null||p.is_featured).slice(0,8);
  const newest=home.products.slice(0,10);

  async function toggleFavorite(id:string){
    const exists=favoriteIds.includes(id);
    setFavoriteIds(old=>exists?old.filter(x=>x!==id):[id,...old]);
    try{
      await api(exists?'favorites/'+id:'favorites',{method:exists?'DELETE':'POST',...(!exists?{body:payload({product_id:id})}:{})});
      await loadFavorites();
    }catch(e){await loadFavorites().catch(()=>{});fail(e);}
  }
  async function toggleShopFavorite(id:string){
    const saved=favoriteShopIds.includes(id);
    setFavoriteShopIds(old=>saved?old.filter(x=>x!==id):[id,...old]);
    try{
      await api(saved?'favorite-shops/'+id:'favorite-shops',{
        method:saved?'DELETE':'POST',
        ...(!saved?{body:payload({shop_id:id})}:{})
      });
      await loadShopFavorites();
    }catch(e){await loadShopFavorites().catch(()=>{});fail(e);}
  }
  async function submitReset(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      if(authMode==='recover'){
        const r=await api<{message:string}>('auth/password/request',{
          method:'POST',body:payload({email:resetEmail})
        });
        notify(r.message);
      }else if(authMode==='reset'){
        const r=await api<{message:string}>('auth/password/confirm',{
          method:'POST',body:payload({password:newPassword})
        });
        setNewPassword('');setAuthMode('login');notify(r.message);
      }
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function lookupCondo(){
    if(authForm.invite.trim().length<10){setCondoLookup(null);return;}
    try{
      const r=await api<{name:string;towers:string[]}>('public/condominium',{
        method:'POST',body:payload({invite:authForm.invite.trim()})
      });
      setCondoLookup(r);setError('');setAuthForm(s=>({...s,tower:r.towers.includes(s.tower)?s.tower:r.towers[0]??''}));
    }catch(e){setCondoLookup(null);fail(e);}
  }
  async function loginOrRegister(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      if(authMode==='register'&&googleSignup){
        await api('auth/register-google',{
          method:'POST',
          body:payload({name:authForm.name,phone:authForm.phone,invite:authForm.invite,tower:authForm.tower,apartment:authForm.apartment})
        });
        advanceSessionGeneration();
        const response=await api<{viewer:Viewer}>('me');
        setGoogleSignup(null);setViewer(response.viewer);
        setProfile({name:response.viewer.name,phone:response.viewer.phone,tower:response.viewer.tower,apartment:response.viewer.apartment,avatar_image:response.viewer.avatar_image??''});
        await refresh(response.viewer);
        go('home');
      } else if(authMode==='register'){
        const result=await api<{message:string}>('auth/register',{method:'POST',body:payload(authForm)});
        setAuthMode('login');setAuthForm(s=>({...s,password:''}));notify(result.message);
      } else {
        await api('auth/login',{method:'POST',body:payload({email:authForm.email,password:authForm.password})});
        setAuthForm(s=>({...s,password:''}));
        advanceSessionGeneration();
        const response=await api<{viewer:Viewer}>('me');setViewer(response.viewer);
        const u=response.viewer;
        if(u.status==='approved')await refresh(u);
        setProfile({name:u.name,phone:u.phone,tower:u.tower,apartment:u.apartment,avatar_image:u.avatar_image??''});
        go('home');
      }
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function deleteAccount(e:React.FormEvent){
    e.preventDefault();
    if(deleteConfirmation!=='EXCLUIR'||busy)return;
    setBusy(true);setError('');
    try{
      const result=await api<{message:string;status:'completed'|'pending'}>('me',{
        method:'DELETE',body:payload({confirmation:'EXCLUIR',password:deletePassword||undefined})
      });
      advanceSessionGeneration();
      clearSessionState();
      go('home');notify(result.message);
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function logout(){
    advanceSessionGeneration();
    try{await api('auth/logout',{method:'POST'});}catch{}
    clearSessionState();go('home');
  }
  async function openShop(id:string){
    setBusy(true);
    try{
      const data=await api<{shop:Shop;products:Product[]}>('shops/'+encodeURIComponent(id));
      const reviews=await api<PublicReviews>('shops/'+data.shop.id+'/reviews');
      setSelectedShop(data);setShopReviews(reviews);go('shop');
      window.history.replaceState({},'',shopSharePath(data.shop.slug,viewer?.condominium_slug));
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  function openSellerEditor(target:'settings'|'new-product'|'product',product?:Product){
    if(!myShop)void loadMine().catch(fail);
    if(target==='settings'){
      setSellerTab('settings');
      setEditingProduct(false);
    }else{
      setSellerTab('products');
      editProduct(target==='product'?product:undefined);
    }
    go('seller');
  }
  async function shareShop(id:string,name:string){
    const shop=home.shops.find(item=>item.id===id)??(selectedShop?.shop.id===id?selectedShop.shop:null)??(myShop?.id===id?myShop:null);
    const link=new URL(shop?.slug?shopSharePath(shop.slug,viewer?.condominium_slug):'/?loja='+encodeURIComponent(id),window.location.origin).toString();
    setShareFallback({link,name,shopId:id});
  }
  async function copyShopLink(link:string){
    try{
      await navigator.clipboard.writeText(link);
      notify('Link da loja copiado!');
      setShareFallback(null);
    }catch{
      window.prompt('Copie o link da loja:',link);
    }
  }
  async function sendReview(e:React.FormEvent){
    e.preventDefault();
    if(!reviewOrderId)return;
    setBusy(true);setError('');
    try{
      await api('orders/'+reviewOrderId+'/review',{
        method:'POST',body:payload({rating:reviewRating,description:reviewText.trim()})
      });
      setReviewOrderId(null);setReviewRating(0);setReviewText('');
      await loadOrders(orderFilter);
      notify('Avaliação enviada. Obrigado por compartilhar sua experiência!');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function moderateReview(id:string,status:'approved'|'rejected'){
    setBusy(true);setError('');
    try{
      await api('shops/mine/reviews/'+id,{method:'PATCH',body:payload({status})});
      await loadSellerReviews();
      notify(status==='approved'?'Avaliação publicada.':'Avaliação não publicada.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  function openProduct(p:Product){if(!productCanBuy(p))return;setSelectedProduct(p);setQty(1);setItemNote('');setProductChoices({});go('product');}
  function changeChoice(group:OptionGroup,id:string,delta:1|-1=1){
    setProductChoices(current=>({...current,
      [group.id]:changeOptionSelection(group,current[group.id]??[],id,delta)
    }));
  }
  const productCanBuy=(p:Product)=>{
    const shop=selectedShop?.shop.id===p.shop_id?selectedShop.shop:home.shops.find(s=>s.id===p.shop_id);
    return p.visibility==='available'&&p.stock!==0&&p.is_open!==false&&shop?.is_open!==false;
  };
  async function changeProductVisibility(id:string,visibility:Product['visibility']){
    setBusy(true);setError('');
    try{
      await api('products/'+id+'/visibility',{method:'PATCH',body:payload({visibility})});
      await Promise.all([loadMine(),loadHome(),loadFavorites()]);
      notify(visibility==='available'?'Produto disponível para compras.':
        visibility==='unavailable'?'Produto marcado como indisponível.':'Produto ocultado da vitrine.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  function preferWhatsAppMessenger(){
    return supportsMessengerIntent(navigator.userAgent);
  }
  function orderWhatsAppLink(url:string){
    return whatsappMessengerHref(url,navigator.userAgent);
  }
  async function reopenOrderWhatsApp(id:string){
    try{
      const result=await api<{whatsapp_url:string}>('orders/'+id+'/whatsapp');
      if(preferWhatsAppMessenger()){
        // Chrome only launches an external app intent after a real user gesture.
        // Give the buyer a link to tap, rather than trying after an awaited API call.
        setReopenWhatsAppUrl(result.whatsapp_url);
      }else{
        window.location.assign(result.whatsapp_url);
      }
    }catch(e){fail(e);}
  }
  function testShopWhatsApp(){
    const digits=shopForm.whatsapp.replace(/\D/g,'');
    if(!/^(?:55)?\d{10,11}$/.test(digits)){setError('Informe um número brasileiro com DDD.');return;}
    const number=digits.startsWith('55')&&digits.length>11?digits:'55'+digits;
    const link='https://wa.me/'+number;
    if(preferWhatsAppMessenger()){
      window.location.assign(orderWhatsAppLink(link));
    }else{
      window.open(link,'_blank','noopener,noreferrer');
    }
  }
  function addToCart(){
    if(!selectedProduct)return;
    if(!productCanBuy(selectedProduct)){notify('Produto indisponível ou loja fechada.');return;}
    try{selectedOptions(selectedProduct.option_groups??[],productChoices);}
    catch(e){fail(e);return;}
    if(cart.length&&cart[0].product.shop_id!==selectedProduct.shop_id){
      if(!window.confirm('Seu carrinho é de outra loja. Deseja substituí-lo?'))return;
    }
    if(pendingAttempt){setError('Resolva primeiro a tentativa de pedido anterior no carrinho.');go('cart');return;}
    const before=cart.length&&cart[0].product.shop_id!==selectedProduct.shop_id?[]:cart;
    const already=unitsInCart(before,selectedProduct.id);
    if(selectedProduct.stock!==null&&already+qty>selectedProduct.stock){notify('Quantidade acima do estoque disponível.');return;}
    const previous=before.find(i=>i.product.id===selectedProduct.id&&i.note===itemNote
      &&JSON.stringify(i.selections??{})===JSON.stringify(productChoices));
    if(previous&&previous.quantity+qty>30){notify('O limite é de 30 unidades por item.');return;}
    setCart(current=>{
      const base=current.length&&current[0].product.shop_id!==selectedProduct.shop_id?[]:current;
      const selected={...productChoices};
      const same=base.find(i=>i.product.id===selectedProduct.id&&i.note===itemNote
        &&JSON.stringify(i.selections??{})===JSON.stringify(selected));
      // Checar novamente dentro da atualização funcional evita exceder por dois toques rápidos.
      if(selectedProduct.stock!==null&&unitsInCart(base,selectedProduct.id)+qty>selectedProduct.stock)return current;
      if(same&&same.quantity+qty>30)return current;
      return same?base.map(i=>i===same?{...i,quantity:i.quantity+qty}:i):
        [...base,{product:selectedProduct,quantity:qty,note:itemNote,selections:selected,line_key:clientUUID()}];
    });
    notify('Produto adicionado ao carrinho.');go('cart');
  }
  function checkoutPayload(key:string){
    return {
      shop_id:cart[0].product.shop_id,
      items:cart.map(i=>({id:i.product.id,quantity:i.quantity,note:i.note,selections:i.selections??{}})),
      payment_method:paymentMethod,
      fulfillment:actualFulfillment,delivery_day:deliveryDay||null,delivery_window:deliveryWindow,
      instructions:actualFulfillment==='delivery'?instructions:[],note:checkoutNote,client_order_key:key
    };
  }
  async function checkout(confirmed=false){
    if((!cart.length&&!pendingAttempt)||busy||checkoutInFlight.current)return;
    if(!viewer){setError('Faça login para concluir o pedido.');return;}
    const storageKey=checkoutAttemptStorageKey(viewer.id,viewer.condominium_id);
    // Never create another key if a previous POST may have committed.
    let recovering=pendingAttempt;
    if(!recovering)try{recovering=parseCheckoutAttempt(window.localStorage.getItem(storageKey));}catch{}
    if(!recovering){
      if(!cartShop){setError('Não foi possível carregar a loja deste carrinho. Tente novamente.');return;}
      if(cartShop.is_open===false){setError('Loja fechada. Não é possível fazer pedidos agora.');return;}
      if(!paymentMethod||!acceptedPaymentMethods.includes(paymentMethod)){
        setError('Selecione um meio de pagamento aceito pela loja.');return;
      }
    }
    checkoutInFlight.current=true;
    setBusy(true);setError('');
    try{
      let body:Record<string,unknown>;
      if(recovering){
        body=recovering.body;
      }else{
        const key=checkoutKey??clientUUID();
        if(!checkoutKey)setCheckoutKey(key);
        const draft=checkoutPayload(key);
        const latest=await api<{quote:CheckoutQuote}>('orders/quote',{method:'POST',body:payload(draft)});
        const quote=latest.quote;
        const changed=quote.total_cents!==cartTotal||
          quote.lines.some((line,i)=>line.unit_price_cents!==cartUnitPrice(cart[i]));
        const newerConfirmation=confirmed&&revisedQuote&&(
          quote.total_cents!==revisedQuote.total_cents||
          quote.lines.some((line,i)=>line.unit_price_cents!==revisedQuote.lines[i]?.unit_price_cents)
        );
        if((changed&&!confirmed)||newerConfirmation){
          setRevisedQuote(quote);
          notify('Confira o valor atualizado antes de registrar o pedido.');
          return;
        }
        body={...draft,expected_total_cents:quote.total_cents};
        const attempt:CheckoutAttempt={key,body};
        // Persist synchronously before POST: if the response is lost or the
        // page is reloaded, retrying uses the original payload and key.
        try{window.localStorage.setItem(storageKey,JSON.stringify(attempt));}
        catch{throw new Error('Não foi possível salvar a tentativa de pedido neste navegador. Libere espaço e tente novamente.');}
        recovering=attempt;
        setPendingAttempt(attempt);
      }
      const result=await api<{order:{code:number};whatsapp_url:string}>('orders',{
        method:'POST',body:payload(body)
      });
      try{window.localStorage.removeItem(storageKey);}catch{}
      setPendingAttempt(null);setCheckoutKey(null);setRevisedQuote(null);
      setLastOrder({code:result.order.code,whatsapp_url:result.whatsapp_url});
      setCart([]);go('success');
      void Promise.allSettled([loadOrders(),loadHome()]);
      if(preferWhatsAppMessenger()){
        notify('Pedido registrado. Toque em Enviar pedido para continuar.');
      }else{
        window.location.assign(result.whatsapp_url);
      }
    }catch(e){
      if(recovering&&e instanceof ApiRequestError&&e.status>=400&&e.status<500&&e.status!==401){
        // A definitive server refusal (e.g. stock/price change) means no
        // order was created by that attempt. Connectivity errors do not.
        try{window.localStorage.removeItem(storageKey);}catch{}
        setPendingAttempt(null);setCheckoutKey(null);
      }
      setRevisedQuote(null);
      fail(e);
    }finally{
      checkoutInFlight.current=false;
      setBusy(false);
    }
  }
  async function updateStatus(id:string,status:string){
    setBusy(true);try{
      await api('orders/'+id,{method:'PATCH',body:payload({status})});
      await Promise.all([loadSellerOrders(),loadOrders(orderFilter),loadHome(),loadMine()]);
      notify('Pedido atualizado.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function saveShop(e:React.FormEvent){
    e.preventDefault();
    if(myShop&&shopForm.payment_methods.length===0){setError('Habilite pelo menos uma forma de pagamento.');return;}
    setBusy(true);
    try{
      if(!myShop){
        await api('shops/mine',{method:'POST',body:payload({name:shopForm.name,description:shopForm.description,whatsapp:shopForm.whatsapp,accept_guidelines:acceptedGuidelines})});
        notify('Sua loja está pronta! Adicione seus produtos.');
      }else{
        await api('shops/mine',{method:'PATCH',body:payload({...shopForm,cover_image:shopForm.cover_image||null})});
        notify('Configurações salvas.');
      }
      if(shopDraftScopeRef.current){
        try{window.sessionStorage.removeItem(shopDraftScopeRef.current);}catch{}
      }
      shopDraftScopeRef.current=null;
      shopDraftDirtyRef.current=false;
      setShopDraftDirty(false);
      await loadMine();await loadHome();
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function toggleShopOpen(){
    if(!myShop||myShop.status!=='approved')return;
    setBusy(true);setError('');
    try{
      const result=await api<{shop:Shop}>('shops/mine/status',{
        method:'PATCH',body:payload({is_open:!myShop.is_open})
      });
      setMyShop(result.shop);
      setShopForm(current=>({...current,is_open:result.shop.is_open}));
      await loadHome();
      notify(result.shop.is_open?'Loja aberta e aceitando pedidos.':'Loja fechada. Novos pedidos estão bloqueados.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function toggleShopPublic(nextPublic?:boolean){
    if(!myShop||myShop.status!=='approved')return;
    const target=nextPublic??!myShop.is_public;
    setBusy(true);setError('');
    try{
      const result=await api<{shop:Shop}>('shops/mine/status',{
        method:'PATCH',body:payload({is_public:target})
      });
      setMyShop(result.shop);
      setShopForm(current=>({...current,is_public:Boolean(result.shop.is_public)}));
      setSelectedShop(prev=>prev&&prev.shop.id===result.shop.id?{...prev,shop:{...prev.shop,is_public:Boolean(result.shop.is_public)}}:prev);
      notify(result.shop.is_public
        ?'Loja pública ativada: qualquer pessoa com o link pode visualizar seus itens, mas somente moradores do condomínio podem comprar.'
        :'Loja privada: somente moradores do condomínio podem visualizar e comprar.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function deleteShop(e:React.FormEvent){
    e.preventDefault();
    if(shopDeleteConfirmation!=='EXCLUIR LOJA')return;
    setBusy(true);setError('');
    try{
      const oldId=myShop?.id;
      const result=await api<{message:string}>('shops/mine',{
        method:'DELETE',body:payload({confirmation:shopDeleteConfirmation})
      });
      setShowDeleteShop(false);setShopDeleteConfirmation('');
      setMyShop(null);setMyProducts([]);setSellerOrders([]);setSellerOrdersCursor(null);setSellerReviews([]);
      if(shopDraftScopeRef.current){try{window.sessionStorage.removeItem(shopDraftScopeRef.current);}catch{}}
      shopDraftScopeRef.current=null;shopDraftDirtyRef.current=false;setShopDraftDirty(false);
      setShopForm(blankShopDraft());
      setCart(items=>items.filter(item=>item.product.shop_id!==oldId));
      if(selectedShop?.shop.id===oldId)setSelectedShop(null);
      await loadHome();go('account');notify(result.message);
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  function choosePhoto(file:File|undefined,kind:ImageKind){
    if(!file)return;
    if(!IMAGE_MIME_TYPES.some(type=>type===file.type)){setError('Imagem deve ser JPG, PNG ou WebP.');return;}
    if(!imageSizeIsAllowed(file.size)){setError('A imagem deve ter no máximo 10 MB.');return;}
    setError('');setCropRequest({file,kind});
  }
  async function upload(file:File,kind:'product'|'cover'|'logo'|'avatar'){
    setBusy(true);setError('');
    try{
      const uploadFile=await prepareImageForUpload(file);
      const data=new FormData();data.append('file',uploadFile);
      const res=await api<{url:string}>(kind==='avatar'?'media/profile':'media',{method:'POST',body:data});
      if(kind==='product'){
        setProductForm(current=>({...current,image_url:res.url}));
        notify('Foto do produto pronta. Salve o produto.');
      }else if(kind==='avatar'){
        await api('me',{method:'PATCH',body:payload({...profile,avatar_image:res.url})});
        const result=await api<{viewer:Viewer}>('me');setViewer(result.viewer);
        setProfile(p=>({...p,avatar_image:res.url}));notify('Foto de perfil salva.');
      }else{
        // A media upload is only staged. Persisting the entire form here used to
        // publish unrelated, unsaved fields and could overwrite user edits.
        updateShopForm(current=>({...current,[kind==='logo'?'logo_image':'cover_image']:res.url}));
        setSellerTab('settings');
        notify('Imagem pronta. Salve as configurações para publicá-la.');
      }
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  function editProduct(p?:Product){
    setProductForm(p?{id:p.id,name:p.name,description:p.description,category_id:commercialProductCategories.some(c=>c.id===p.category_id)?p.category_id:'',price:(p.price_cents/100).toFixed(2),promo:p.promo_price_cents?(p.promo_price_cents/100).toFixed(2):'',stock:p.stock==null?'':String(p.stock),image_url:p.image_url??'',visibility:p.visibility??(p.is_available?'available':'hidden'),lead_time:p.lead_time??'',option_groups:p.option_groups??[]}
      :{id:'',name:'',description:'',category_id:commercialProductCategories[0]?.id??'',price:'',promo:'',stock:'',image_url:'',visibility:'available',lead_time:'',option_groups:[]});
    setEditingProduct(true);
  }
  async function saveProduct(e:React.FormEvent){
    e.preventDefault();setBusy(true);
    try{
      const b={name:productForm.name,description:productForm.description,category_id:productForm.category_id,
        price_cents:Math.round(Number(productForm.price.replace(',','.'))*100),
        promo_price_cents:productForm.promo?Math.round(Number(productForm.promo.replace(',','.'))*100):null,
        stock:productForm.stock===''?null:Number(productForm.stock),image_url:productForm.image_url||null,
        visibility:productForm.visibility,lead_time:productForm.lead_time,option_groups:productForm.option_groups};
      await api(productForm.id?'products/'+productForm.id:'products',{method:productForm.id?'PATCH':'POST',body:payload(b)});
      setEditingProduct(false);await Promise.all([loadMine(),loadHome()]);notify('Produto salvo.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function deleteProduct(){
    if(!deleteProductTarget||busy)return;
    const id=deleteProductTarget.id;
    setBusy(true);setError('');
    try{
      await api('products/'+id,{method:'DELETE',body:payload({confirmation:'EXCLUIR PRODUTO'})});
      setCart(items=>items.filter(item=>item.product.id!==id));
      if(selectedProduct?.id===id){setSelectedProduct(null);go('home');}
      setDeleteProductTarget(null);
      setEditingProduct(false);
      setSelectedShop(prev=>prev?{...prev,products:prev.products.filter(p=>p.id!==id)}:null);
      await Promise.all([loadMine(),loadHome(),loadFavorites()]);
      notify('Produto excluído da loja. O histórico dos pedidos foi preservado.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function saveTowers(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      const r=await api<{towers:string[];message:string}>('admin/towers',{method:'PATCH',body:payload({scheme:towerScheme,count:towerCount})});
      setAdminData(prev=>prev?{...prev,towers:r.towers}:prev);
      setViewer(prev=>prev?{...prev,towers:r.towers}:prev);
      await loadAdmin();
      notify(r.message);
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function toggleOptionalCategory(category:Category){
    setBusy(true);setError('');
    try{
      await api('admin/categories/'+category.id,{method:'PATCH',body:payload({is_active:!category.is_active})});
      await Promise.all([loadAdmin(),loadHome()]);
      notify(category.name+(category.is_active?' desabilitada.':' habilitada.'));
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function createCategory(e:React.FormEvent){
    e.preventDefault();setBusy(true);
    try{
      await api('admin/categories',{method:'POST',body:payload({name:newCategory,icon:categoryIcon})});
      setNewCategory('');await Promise.all([loadAdmin(),loadHome()]);notify('Categoria criada.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function saveInvite(e:React.FormEvent){
    e.preventDefault();
    if(!window.confirm('Atualizar código? O código anterior deixará de funcionar.'))return;
    setBusy(true);
    try{
      const r=await api<{invite:string}>('admin/invite',{method:'POST',body:payload({code:customCode.trim()})});
      setInvite(r.invite);setCustomCode('');notify('Código atualizado. Compartilhe com os moradores.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function unblockProduct(id:string){
    if(!window.confirm('Permitir que o vendedor revise e publique este produto novamente?'))return;
    setBusy(true);
    try{
      await api('admin/products/'+id+'/unblock',{method:'PATCH'});
      setReportRevision(v=>v+1);
      await loadAdmin();notify('Produto desbloqueado. Continua oculto até o vendedor republicar.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function sendReport(e:React.FormEvent){
    e.preventDefault();if(!reportTarget)return;
    setBusy(true);
    try{
      const result=await api<{message:string}>('reports',{method:'POST',body:payload({
        target_type:reportTarget.type,target_id:reportTarget.id,reason:reportReason,details:reportDetails.trim()
      })});
      setReportTarget(null);setReportDetails('');notify(result.message);
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function resolveReport(id:string,action:'dismiss'|'hide_product'|'suspend_shop'){
    if(action!=='dismiss'&&!window.confirm('Aplicar esta ação ao conteúdo denunciado?'))return;
    setBusy(true);
    try{
      await api('admin/reports/'+id,{method:'PATCH',body:payload({action})});
      await Promise.all([loadAdmin(),loadHome()]);setReportRevision(v=>v+1);notify('Denúncia analisada.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function saveProfile(e:React.FormEvent){
    e.preventDefault();setBusy(true);try{
      await api('me',{method:'PATCH',body:payload(profile)});
      const r=await api<{viewer:Viewer}>('me');setViewer(r.viewer);notify('Perfil atualizado.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  const bottomNav:[View,React.ElementType,string][]=[['home',Home,'Início'],['categories',LayoutGrid,'Explorar'],['favorites',Heart,'Salvos'],['orders',Receipt,'Pedidos'],['account',UserRound,'Conta']];

  if(loading)return <main className="loading-page"><div className="spinner"/><strong>elevadoor.</strong><span>Preparando sua vizinhança</span></main>;
  if(!viewer&&(authMode==='recover'||authMode==='reset'))return <main className="auth-layout">
    <div className="auth-aside"><div className="auth-logo">elevadoor<span>.</span></div><IllustrationSlot className="auth-art" src={artwork.recoverPassword} alt="Ilustração de recuperação de acesso" eager fallback={<img src="/hero.png" alt=""/>}/><h1>Seu condomínio mais perto de você!</h1><p>Produtos, comida e serviços dos seus vizinhos, com tudo organizado em um só lugar.</p></div>
    <section className="auth-card">
      <div className="auth-mobile-logo">elevadoor<span>.</span></div>
      <IllustrationSlot className="auth-state-art" src={authMode==='recover'?artwork.recoverPassword:artwork.resetPassword}
  alt={authMode==='recover'?'Recuperar senha':'Criar uma nova senha'}
  fallback={<ShieldCheck size={34}/>}/>
      <h2>{authMode==='recover'?'Recuperar senha':'Criar nova senha'}</h2>
      <p>{authMode==='recover'?'Informe seu e-mail para receber o link de recuperação.':'Escolha uma nova senha para continuar no Elevadoor.'}</p>
      {error&&<div className="alert" role="alert">{error}</div>}
      {toast&&<div className="success-banner" role="status">{toast}</div>}
      <form className="form-stack" onSubmit={submitReset}>
        {authMode==='recover'?<label>E-mail<input type="email" required autoComplete="email" value={resetEmail} onChange={e=>setResetEmail(e.target.value)} placeholder="seuemail@exemplo.com"/></label>:
          <>
            <label>Nova senha<input type="password" required minLength={8} maxLength={100} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Mínimo de 8 caracteres"/></label>
            <PasswordFeedback password={newPassword}/>
          </>}
        <button className="primary-button" disabled={busy||(authMode==='reset'&&!isValidPassword(newPassword))} type="submit">{busy?'Enviando...':authMode==='recover'?'Solicitar link':'Salvar nova senha'} <ArrowRight size={18}/></button>
      </form>
      <button className="text-button" onClick={()=>{setAuthMode('login');setError('');}}>Voltar ao login</button>
    </section>
  </main>;
  if(!viewer&&sharedShopId&&publicShopView&&!sharedShopChoice&&authMode==='login')return <PublicShopView
    data={publicShopView}
    onLogin={()=>{setSharedShopChoice(true);setAuthMode('login');}}
    onRegister={()=>{setSharedShopChoice(true);setAuthMode('register');}}/>;
  if(!viewer&&sharedShopId&&sharedShopWelcome&&!sharedShopWelcome.is_public&&!sharedShopChoice&&authMode==='login')return <main className="auth-layout">
    <div className="auth-aside"><div className="auth-logo">elevadoor<span>.</span></div>
      <IllustrationSlot className="auth-art" src={artwork.login} alt="Boas-vindas ao Elevadoor" eager fallback={<img src="/hero.png" alt=""/>}/>
      <h1>Seu condomínio mais perto de você!</h1><p>Compre dos seus vizinhos. Apoie comércios locais. Receba no seu condomínio.</p>
    </div>
    <section className="auth-card">
      <div className="auth-mobile-logo">elevadoor<span>.</span></div>
      <div className="welcome-emoji"><ShoppingBag size={28}/></div>
      <h2>Você recebeu um convite!</h2>
      <p><strong>{sharedShopWelcome.shop}</strong> faz parte do <strong>{sharedShopWelcome.condominium}</strong>.</p>
      <p>Essa loja é exclusiva para moradores do condomínio. Já mora aqui? Entre na sua conta para conhecer os produtos. Ainda não tem cadastro? Crie sua conta para participar da comunidade.</p>
      <div className="form-stack" style={{marginTop:20}}>
        <button type="button" className="primary-button" onClick={()=>{setSharedShopChoice(true);setAuthMode('login');}}>Sou morador · Entrar <ArrowRight size={18}/></button>
        <button type="button" className="outline-button" onClick={()=>{setSharedShopChoice(true);setAuthMode('register');}}>Criar minha conta</button>
      </div>
      <p className="auth-privacy"><ShieldCheck size={14}/> Exclusivo para moradores autorizados.</p>
    </section>
  </main>;
  if(!viewer)return <main className="auth-layout">
    <div className="auth-aside"><div className="auth-logo">elevadoor<span>.</span></div><IllustrationSlot className="auth-art" src={artwork.login} alt="Ilustração de boas-vindas do Elevadoor" eager fallback={<img src="/hero.png" alt=""/>}/><h1>Seu condomínio mais perto de você!</h1><p>Compre dos seus vizinhos. Apoie comércios locais. Receba no seu condomínio.</p></div>
    <section className="auth-card">
      <div className="auth-mobile-logo">elevadoor<span>.</span></div>
      <div className="auth-mobile-intro" aria-label="O seu condomínio em um só lugar">
        <div className="auth-intro-copy"><span>ELEVADOOR · TUDO DE BOM MORA AQUI</span>
          <strong>Seu condomínio mais perto de você!</strong>
          <small>Compre dos seus vizinhos, apoie comércios locais e receba no condomínio.</small>
        </div>
        <IllustrationSlot className="auth-mobile-art" src={artwork.login} alt="Ilustração de boas-vindas" eager fallback={<img src="/hero.png" alt=""/>}/>
      </div>
      <div className="welcome-emoji"><ShoppingBag size={28}/></div>
      <h2>{googleSignup?'Informações do morador':authMode==='login'?'Bem-vindo(a)!':'Cadastrar conta'}</h2>
      <p>{googleSignup?'Seu e-mail já está confirmado. Informe os dados do condomínio para entrar.':authMode==='login'?'Acesse sua conta para continuar.':'Crie sua conta e descubra o que seus vizinhos oferecem.'}</p>
      {error&&<div role="alert" className="alert">{error}</div>}
      {toast&&<div className="success-banner">{toast}</div>}
      <form onSubmit={loginOrRegister} className="form-stack">
        {authMode==='register'&&<>
          <label>Nome completo<input required autoComplete="name" value={authForm.name} onChange={e=>setAuthForm(s=>({...s,name:e.target.value}))} placeholder="Como podemos chamar você?"/></label>
          <label>WhatsApp<input required type="tel" autoComplete="tel" value={authForm.phone} onChange={e=>setAuthForm(s=>({...s,phone:e.target.value}))} placeholder="(11) 99999-9999"/></label>
          <label>Código de convite<input required value={authForm.invite} onBlur={lookupCondo} onChange={e=>{setCondoLookup(null);setAuthForm(s=>({...s,invite:e.target.value,tower:'' }));}} placeholder="Código fornecido pelo condomínio"/></label>{condoLookup&&<div className="success-banner"><CheckCircle2 size={15}/> {condoLookup.name}</div>}
          <div className="field-grid"><label>Torre<select required disabled={!condoLookup} value={authForm.tower} onChange={e=>setAuthForm(s=>({...s,tower:e.target.value}))}><option value="">Selecione a torre</option>{condoLookup?.towers.map(t=><option key={t} value={t}>{t}</option>)}</select></label><label>Apartamento<input required value={authForm.apartment} onChange={e=>setAuthForm(s=>({...s,apartment:e.target.value}))} placeholder="Ex.: 83"/></label></div>
          <p className="form-hint">Com o código do condomínio, você entra sem aguardar aprovação.</p>
        </>}
        <label>E-mail<input required readOnly={Boolean(googleSignup)} type="email" autoComplete="email" value={authForm.email} onChange={e=>setAuthForm(s=>({...s,email:e.target.value}))} placeholder="seuemail@exemplo.com"/></label>
        {!googleSignup&&<>
          <label>Senha<input required type="password" minLength={authMode==='register'?8:1} maxLength={100} autoComplete={authMode==='register'?'new-password':'current-password'} value={authForm.password} onChange={e=>setAuthForm(s=>({...s,password:e.target.value}))} placeholder={authMode==='register'?'Mínimo de 8 caracteres':'Sua senha'}/></label>
          {authMode==='register'&&<PasswordFeedback password={authForm.password}/>}
        </>}
        <button className="primary-button" type="submit" disabled={busy||(authMode==='register'&&!googleSignup&&!isValidPassword(authForm.password))}>{busy?'Processando...':authMode==='login'?'Entrar com e-mail':'Criar minha conta'}<ArrowRight size={19}/></button>
        {authMode==='register'&&<p className="auth-legal-notice">Antes de criar sua conta, consulte os <a href="/termos-de-uso">Termos de Uso</a> e a <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>}
      </form>
      {!googleSignup&&googleEnabled&&<>
        <div className="auth-divider"><span>ou continue com</span></div>
        <a className="google-button" href="/api/auth/google" aria-label="Continuar com Google">
          <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.4h6c-.3 1.4-1.1 2.5-2.4 3.2v2.7h3.9c2.2-2.1 3.1-4.8 3.1-8Z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.9-2.7c-1.1.7-2.3 1.1-3.5 1.1-2.7 0-5-1.8-5.8-4.3h-4V17c1.8 3.6 5.5 6 9.8 6Z"/><path fill="#FBBC05" d="M6.2 14.4a6.8 6.8 0 0 1 0-4.7V7h-4C1.4 8.6 1 10.3 1 12s.4 3.4 1.2 5l4-2.6Z"/><path fill="#EA4335" d="M12 5.3c1.7 0 3.2.6 4.4 1.7l3.4-3.4C17.8 1.8 15.2 1 12 1 7.7 1 4 3.4 2.2 7l4 2.7c.8-2.6 3.1-4.4 5.8-4.4Z"/></svg>
          Continuar com Google
        </a>
      </>}
      {!googleSignup&&authMode==='login'&&passwordRecoveryEnabled&&<button className="forgot-button" onClick={()=>{setAuthMode('recover');setError('');setToast('');}}>Esqueci minha senha</button>}
      {!googleSignup&&<p className="auth-switch">{authMode==='login'?'Ainda não tem cadastro?':'Já possui uma conta?'} <button onClick={()=>{setAuthMode(authMode==='login'?'register':'login');setError('');}}>{authMode==='login'?'Cadastre-se':'Faça login'}</button></p>}
      <p className="auth-privacy"><ShieldCheck size={14}/> Exclusivo para moradores autorizados.</p>
    </section>
  </main>;

  if(viewer.status!=='approved')return <main className="pending-screen"><div className="brand">elevadoor<span>.</span></div>
    <div className="pending-art"><ShieldCheck size={42}/></div>
    <h1>Conta suspensa</h1><p>Procure a administração do condomínio para mais informações.</p>
    <button className="text-button" onClick={logout}>Sair da conta</button></main>;

  return <div className="app-shell">
    <header className="app-header"><div className={"header-inner"+(viewer.role==='admin'||viewer.is_superadmin?" admin-header":"")}>
      <button className="brand" onClick={()=>go('home')} aria-label="Início Elevadoor">elevadoor<span>.</span></button>
      {(viewer.role==='admin'||viewer.is_superadmin)?(
      <div className="header-location-slot">
        <button className="location" onClick={()=>viewer.is_superadmin?showTenantMenu():go('account')}
          title={viewer.is_superadmin?'Selecionar condomínio':'Seu endereço'}
          aria-haspopup={viewer.is_superadmin?'listbox':undefined}
          aria-expanded={viewer.is_superadmin?tenantMenuOpen:undefined}>
          <MapPin size={16}/><span><small>Você está em</small><strong>{viewer.condominium_name}</strong></span><ChevronDown size={14}/>
        </button>
        {viewer.is_superadmin&&tenantMenuOpen&&<>
          <button type="button" aria-label="Fechar seleção de condomínios" onClick={()=>setTenantMenuOpen(false)}
            style={{position:'fixed',inset:0,zIndex:80,background:'transparent',border:0,cursor:'default'}}/>
          <div role="listbox" aria-label="Selecionar condomínio para administrar"
            style={{position:'absolute',top:'calc(100% + 8px)',left:0,zIndex:81,width:'min(340px,calc(100vw - 28px))',maxHeight:360,overflowY:'auto',background:'var(--card,#fff)',color:'var(--text,#111)',border:'1px solid #dedede',boxShadow:'0 12px 32px rgba(0,0,0,.14)',borderRadius:14,padding:8}}>
            <div style={{fontWeight:700,fontSize:13,padding:'9px 12px'}}>Administrar condomínio</div>
            {tenantMenuLoading?<p style={{padding:12}}>Carregando condomínios...</p>:tenants.length===0?
              <p style={{padding:12}}>Nenhum condomínio disponível.</p>:
              tenants.map(tenant=><button key={tenant.id} role="option" aria-selected={tenant.id===viewer.condominium_id}
                type="button" disabled={busy||tenant.id===viewer.condominium_id}
                onClick={()=>switchTenant(tenant.id)}
                style={{display:'flex',gap:12,alignItems:'center',width:'100%',padding:'12px',textAlign:'left',border:0,borderRadius:9,background:tenant.id===viewer.condominium_id?'#eee':'transparent',color:'#111',cursor:tenant.id===viewer.condominium_id?'default':'pointer'}}>
                <Building2 size={17}/><span style={{flex:1,minWidth:0}}><strong style={{display:'block'}}>{tenant.name}</strong>{typeof tenant.residents==='number'&&typeof tenant.shops==='number'&&<small>{tenant.residents} moradores · {tenant.shops} lojas</small>}</span>
                {tenant.id===viewer.condominium_id&&<Check size={17}/>}
              </button>)}
          </div>
        </>}
      </div>
      ):<div className="header-spacer" aria-hidden="true"/>}
      <div className="header-actions"><button aria-label="Minha loja / Quero vender" title="Minha loja / Quero vender" onClick={()=>{void loadMine().catch(fail);go('seller');}}><Store size={21}/></button><button type="button" className="header-notification-action" aria-label="Notificações" onClick={()=>go('inbox')}><Bell size={20}/>{unreadNoticeCount>0&&<span className="unread-badge">{unreadNoticeCount>99?'99+':unreadNoticeCount}</span>}</button><button className="header-orders-action" aria-label="Meus pedidos" onClick={()=>go('orders')}><Receipt size={20}/></button><button className="cart-toggle" aria-label="Abrir carrinho" onClick={()=>go('cart')}><ShoppingBag size={22}/>{cartCount>0&&<span>{cartCount}</span>}</button><button aria-label="Minha conta" onClick={()=>go('account')}><UserRound size={21}/></button></div>
    </div></header>
    <div className="desktop-nav"><div className="desktop-nav-inner">
      {bottomNav.map(([target,Icon,label])=><button key={target} className={view===target?'active':''} onClick={()=>go(target)}><Icon size={18}/>{label}</button>)}
      <button onClick={()=>go('fairs')}><Gift size={18}/>Feiras</button>
      <button onClick={()=>window.location.assign('/ajuda')}><CircleHelp size={18}/>Ajuda</button>
      <button onClick={()=>{loadMine();go('seller');}}><Store size={18}/>Minha loja</button>
      {viewer.role==='admin'&&<button onClick={()=>{loadAdmin();go('admin');}}><ShieldCheck size={18}/>Administração</button>}
      {viewer.is_superadmin&&<><button onClick={()=>{loadTenants();go('ads-admin');}}><Megaphone size={18}/>ADS</button><button onClick={()=>{loadTenants();go('platform');}}><Building2 size={18}/>Superadmin</button></>}
    </div></div>
    {error&&<div className="global-alert" role="alert"><span>{error}</span><button onClick={()=>setError('')} aria-label="Fechar"><X size={17}/></button></div>}
    {toast&&<div role="status" className="global-toast"><CheckCircle2 size={18}/>{toast}</div>}

    <main className="content">
      {view==='inbox'&&<NotificationsPanel key={viewer.id+'-'+viewer.condominium_id} api={api}
        scope={viewer.id+'-'+viewer.condominium_id}
        onUnreadChange={refreshUnread}
        onOpen={openNotice}
        onPreferences={()=>go('notification-preferences')}/>}
      {view==='notification-preferences'&&<NotificationPreferencesPanel
        key={viewer.id+'-'+viewer.condominium_id}
        api={api} scope={viewer.id+'-'+viewer.condominium_id}/>}
      {view==='home'&&<>
        <div className="hello-row"><div><p>Olá, {viewer.name.split(' ')[0]}! <span className="wave">✳</span></p><h1>Seu condomínio mais perto de você!</h1></div><div className="hello-bag"><ShoppingBasket size={27}/></div></div>
        <div className="search-container"><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Busque produtos ou lojas..." aria-label="Buscar produtos ou lojas"/>{query&&<button onClick={()=>setQuery('')} aria-label="Limpar busca"><X size={16}/></button>}</div>
        <div className="home-category-nav">
          <div className="category-track" aria-label="Categorias">
            {home.categories.map(c=><button key={c.id} className="category-card" onClick={()=>{if(c.name==='Desapego')go('giveaways');else {setCategory(c.id);go('categories');}}}>
              <CategoryArtwork category={c}/><span>{c.name}</span></button>)}
            <button type="button" className="category-card" aria-label="Tudo: explorar todos os produtos" onClick={()=>{setCategory('');go('categories');}}>
              <div className="category-art category-all-art"><LayoutGrid size={26} strokeWidth={1.8}/></div><span>Tudo</span>
            </button>
          </div>
        </div>
        {!query&&<section className="hero-banner"><div className="hero-copy">
  <span className="eyebrow">TUDO DE BOM MORA AQUI</span>
  <h2>Descubra o melhor <em>da sua vizinhança.</em></h2>
  <p>Produtos, comida e serviços de quem mora pertinho de você.</p>
  <IllustrationSlot className="hero-art" src={artwork.homeHero} alt="Produtos e serviços do condomínio" eager
    fallback={<img src="/hero.png" alt=""/>}/>
  <button onClick={()=>{setCategory('');go('categories');}}>Começar a explorar <ArrowRight size={17}/></button>
  </div></section>}
        {!query&&<>
          <FairHomeTeaser condominiumId={viewer.condominium_id} onOpen={()=>go('fairs')}/>
          {ads.length>0?<AdsCarousel campaigns={ads}/>:<section className="weekly-offer-banner" onClick={()=>{setOffersPage(0);setOffersProducts([]);setOffersReload(n=>n+1);go('offers');}}>
            <div className="weekly-offer-copy">
              <span className="eyebrow">ACHADINHOS DA VIZINHANÇA</span>
              <h2>Ofertas da semana</h2>
              <p>Confira o que seus vizinhos prepararam por aqui.</p>
              <button type="button" onClick={e=>{e.stopPropagation();setOffersPage(0);setOffersProducts([]);setOffersReload(n=>n+1);go('offers');}}>Conferir agora <ArrowRight size={17}/></button>
            </div>
            <IllustrationSlot className="weekly-offer-art" src={artwork.weeklyOffers}
              alt="Arte promocional das ofertas da semana"
              fallback={<Tag size={54} strokeWidth={1.2}/>}/>
          </section>}
          {home.recentProducts.length>0&&<section className="new-arrivals-section" aria-label="Novidades por aqui">
            <div className="new-arrivals-head">
              <div><h2>Novidades por aqui</h2></div>
              {home.recentProducts.length>3&&<div className="new-arrivals-nav">
                <button type="button" aria-label="Ver novidades anteriores" onClick={()=>recentProductsTrackRef.current?.scrollBy({left:-Math.max(180,recentProductsTrackRef.current.clientWidth*.8),behavior:'smooth'})}><ArrowLeft size={18}/></button>
                <button type="button" aria-label="Ver próximas novidades" onClick={()=>recentProductsTrackRef.current?.scrollBy({left:Math.max(180,recentProductsTrackRef.current.clientWidth*.8),behavior:'smooth'})}><ArrowRight size={18}/></button>
              </div>}
            </div>
            <div className="product-track recent-products-track" ref={recentProductsTrackRef} role="region"
              aria-label="Produtos novos dos últimos 3 dias" tabIndex={0}>
              {home.recentProducts.map(p=><ProductCard key={p.id} p={p} onClick={()=>openProduct(p)}
                favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>)}
            </div>
          </section>}
          {featured.length>0&&<><SectionHeader title="Produtos em destaque" action="Explorar" onAction={()=>go('categories')}/>
            <div className="product-track">{featured.map(p=><ProductCard key={p.id} p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>)}</div></>}
        </>}
        <SectionHeader title={query?'Resultados da busca':'Feito pelos seus vizinhos'} action={!query?'Ver produtos':undefined} onAction={()=>go('categories')}/>
        {filtered.length?<div className="product-grid">{(query?filtered:newest).map(p=><ProductCard key={p.id} p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>)}</div>
          :<Empty title={query?'Nada por aqui ainda':'A vitrine está começando!'} subtitle={query?'Tente outro termo ou explore as categorias.':'As primeiras lojas e produtos vão aparecer aqui assim que forem aprovados.'} action={!query?'Quero vender':undefined} onAction={()=>go('seller')}/>}
        {query&&catalogHasMore&&<button className="outline-button load-more" disabled={catalogLoading} onClick={()=>setCatalogPage(p=>p+1)}>
          {catalogLoading?'Carregando...':'Mostrar mais produtos'} <ArrowRight size={17}/>
        </button>}
        {!query&&<><SectionHeader title="Lojas em destaque" action="Ver todas" onAction={()=>{setCategory('');go('categories');}}/>
          <div className="shops-list">{home.shops.length?home.shops.slice(0,8).map(s=><button className={'shop-row'+(!s.is_open?' is-shop-closed':'')} key={s.id} onClick={()=>openShop(s.id)}>
            <ShopLogo src={s.logo_image??s.cover_image} name={s.name}/>
            <div><strong>{s.name}</strong><p>{s.description||'Conheça os produtos dessa loja'}</p><span className={'open-hint'+(!s.is_open?' closed':'')}><span/> {s.is_open?'Aceitando pedidos':'Fechada'}</span></div><ChevronRight size={20}/></button>):
            <Empty art="emptyShops" title="Nenhuma loja publicada" subtitle="Seja a primeira pessoa a abrir uma loja no condomínio." action="Criar minha loja" onAction={()=>go('seller')}/>}</div>
        </>}
      </>}

      {view==='categories'&&<>
        <div className="page-title"><h1>Explorar</h1><p>Descubra alimentos, bebidas e delícias preparadas pelos seus vizinhos.</p></div>
        <div className="search-container"><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por produto ou loja" aria-label="Buscar"/>{query&&<button onClick={()=>setQuery('')}><X size={16}/></button>}</div>
        <div className="category-track explore-category-track" aria-label="Explorar por categoria">
          {home.categories.map(c=><button key={c.id} className={'category-card'+(category===c.id?' selected':'')}
            onClick={()=>{if(c.name==='Desapego')go('giveaways');else setCategory(c.id);}} aria-pressed={category===c.id}>
              <CategoryArtwork category={c}/><span>{c.name}</span>
            </button>)}
          <button type="button" className={'category-card'+(!category?' selected':'')} aria-pressed={!category}
            onClick={()=>setCategory('')} aria-label="Tudo: mostrar todos os produtos">
            <div className="category-art category-all-art"><LayoutGrid size={26} strokeWidth={1.8}/></div><span>Tudo</span>
          </button>
        </div>
        <SectionHeader title={categoryName??'Produtos dos vizinhos'}/>
        {filtered.length?<div className="product-grid">{filtered.map(p=><ProductCard key={p.id} p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>)}</div>:
          catalogLoading?<div className="loading-inline"><div className="spinner"/> Buscando produtos...</div>:
          <Empty title="Nenhum produto encontrado" subtitle="Tente outra categoria ou volte mais tarde."/>}
        {catalogHasMore&&<button className="outline-button load-more" disabled={catalogLoading} onClick={()=>setCatalogPage(p=>p+1)}>
          {catalogLoading?'Carregando...':'Mostrar mais produtos'} <ArrowRight size={17}/>
        </button>}
        <SectionHeader title="Todas as lojas"/>
        <div className="shops-list">{visibleDirectoryShops.map(s=><button key={s.id} className={'shop-row'+(!s.is_open?' is-shop-closed':'')} onClick={()=>openShop(s.id)}><ShopLogo src={s.logo_image??s.cover_image} name={s.name}/><div><strong>{s.name}</strong><p>{s.description}</p></div><ChevronRight size={18}/></button>)}</div>
        {shopDirectoryLoading&&<div className="loading-inline"><div className="spinner"/> Carregando lojas...</div>}
        {shopDirectoryError&&<div role="alert" className="loading-inline">{shopDirectoryError} <button className="outline-button" onClick={()=>setShopDirectoryRequest(current=>({...current}))}>Tentar novamente</button></div>}
        {!shopDirectoryLoading&&!shopDirectoryError&&shopDirectory.key===shopDirectoryKey&&!visibleDirectoryShops.length&&<Empty art="emptyShops" title="Nenhuma loja encontrada" subtitle={query?'Tente buscar por outro nome.':'As lojas aprovadas aparecerão aqui.'}/>}
        {!shopDirectoryLoading&&!shopDirectoryError&&shopDirectory.key===shopDirectoryKey&&shopDirectory.hasMore&&shopDirectory.nextCursor&&<button className="outline-button load-more" onClick={()=>setShopDirectoryRequest({key:shopDirectoryKey,cursor:shopDirectory.nextCursor})}>Mostrar mais lojas <ArrowRight size={17}/></button>}
      </>}

      {view==='offers'&&<>
        <button className="back-link" onClick={()=>go('home')}><ArrowLeft size={18}/> Voltar ao início</button>
        <div className="page-title"><h1>Ofertas da semana</h1><p>Produtos com preço promocional nas lojas do seu condomínio.</p></div>
        {offersError&&<div role="alert" className="loading-inline">{offersError} <button className="outline-button" onClick={()=>setOffersReload(n=>n+1)}>Tentar novamente</button></div>}
        {offersProducts.length?<div className="product-grid">{offersProducts.map(p=><ProductCard key={p.id} p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>)}</div>:
          offersLoading?<div className="loading-inline"><div className="spinner"/> Buscando ofertas...</div>:
          !offersError&&<Empty title="Nenhuma oferta ativa no momento" subtitle="Quando os vizinhos colocarem produtos com preço promocional, eles aparecerão aqui." action="Explorar todos os produtos" onAction={()=>{setCategory('');go('categories');}}/>}
        {offersHasMore&&<button className="outline-button load-more" disabled={offersLoading} onClick={()=>setOffersPage(p=>p+1)}>
          {offersLoading?'Carregando...':'Mostrar mais ofertas'} <ArrowRight size={17}/>
        </button>}
      </>}

      {view==='shop'&&selectedShop&&(()=>{const isOwnShop=Boolean(selectedShop.shop.is_owner||(myShop&&myShop.id===selectedShop.shop.id));return <>
        <button className="back-link" onClick={()=>go('home')}><ArrowLeft size={18}/> Voltar às lojas</button>
        <div className={"shop-cover"+(!selectedShop.shop.is_open?" is-shop-closed":"")}>
          {selectedShop.shop.cover_image?<img src={selectedShop.shop.cover_image} alt={'Capa '+selectedShop.shop.name}/>:<div className="shop-cover-fallback"><Store size={62}/></div>}
          {isOwnShop&&<button type="button" className="shop-cover-edit-btn" onClick={()=>openSellerEditor('settings')} aria-label="Editar capa da loja" title="Editar capa"><Pencil size={13}/> Capa</button>}
        </div>
        <div className={"shop-profile-photo"+(!selectedShop.shop.is_open?" is-shop-closed":"")}>
          <ShopLogo src={selectedShop.shop.logo_image} name={selectedShop.shop.name}/>
          {isOwnShop&&<button type="button" className="shop-logo-edit-btn" onClick={()=>openSellerEditor('settings')} aria-label="Editar logo da loja" title="Editar logo"><Pencil size={13}/></button>}
        </div>
        <div className="shop-head"><div><h1>{selectedShop.shop.name}</h1><p>{selectedShop.shop.description}</p></div>
          <div className="shop-actions">
            <Pill tone={selectedShop.shop.is_open?'green':'neutral'}>{selectedShop.shop.is_open?'Aceitando pedidos':'Fechada'}</Pill>
            <button type="button" className={'shop-save-button'+(favoriteShopIds.includes(selectedShop.shop.id)?' is-saved':'')}
              aria-pressed={favoriteShopIds.includes(selectedShop.shop.id)}
              onClick={()=>toggleShopFavorite(selectedShop.shop.id)}>
              <Heart size={17} fill={favoriteShopIds.includes(selectedShop.shop.id)?'currentColor':'none'}/>
              {favoriteShopIds.includes(selectedShop.shop.id)?'Loja salva':'Salvar loja'}
            </button>
            <button className="shop-share-button" onClick={()=>shareShop(selectedShop.shop.id,selectedShop.shop.name)}>
              <Share2 size={17}/> Compartilhar loja
            </button>
            {isOwnShop?<button type="button" className="shop-owner-edit-button" onClick={()=>openSellerEditor('settings')}>
              <Pencil size={15}/> Editar loja
            </button>:<button className="report-trigger" onClick={()=>setReportTarget({type:'shop',id:selectedShop.shop.id,name:selectedShop.shop.name})}>Denunciar loja</button>}
          </div>
        </div>
        <div className="shop-rating" aria-label="Avaliação da loja">
          {shopReviews?.summary.count?<><RoundedStars value={shopReviews.summary.average??0} size={22}/>
            <strong>{(shopReviews.summary.average??0).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})} de 5</strong>
            <span>({shopReviews.summary.count} {shopReviews.summary.count===1?'avaliação':'avaliações'})</span></>:
            <><RoundedStars value={0} size={22}/><span>Sem avaliação</span></>}
        </div>
        <div className="shop-benefits"><span><Truck size={17}/> {selectedShop.shop.delivery_enabled?'Entrega disponível':'Sem entrega'}</span>{selectedShop.shop.pickup_enabled&&<span><ShoppingBag size={17}/> Retirada</span>}{selectedShop.shop.lead_time&&<span><Clock3 size={17}/>{selectedShop.shop.lead_time}</span>}</div>
        {selectedShop.products.some(p=>p.visibility==='available'&&p.promo_price_cents!=null&&p.promo_price_cents<p.price_cents&&p.stock!==0)&&<>
          <SectionHeader title="Ofertas"/>
          <div className="shop-offers-scroll" role="region" aria-label="Ofertas da loja" tabIndex={0}>
            {selectedShop.products.filter(p=>p.visibility==='available'&&p.promo_price_cents!=null&&p.promo_price_cents<p.price_cents&&p.stock!==0).map(p=>
              <div className="shop-offer-item" key={p.id}>
                <ProductCard p={{...p,shop_name:selectedShop.shop.name,is_open:selectedShop.shop.is_open}} onClick={()=>openProduct({...p,shop_name:selectedShop.shop.name,is_open:selectedShop.shop.is_open})} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite} onEdit={isOwnShop?()=>openSellerEditor('product',p):undefined}/>
              </div>
            )}
          </div>
        </>}
        {!selectedShop.shop.is_open&&<p className="shop-closed-notice" role="status">Loja fechada. Os produtos estão disponíveis para consulta, mas as compras estão temporariamente suspensas.</p>}
        <SectionHeader title="Produtos da loja" action={isOwnShop?'Novo produto':undefined} onAction={isOwnShop?()=>openSellerEditor('new-product'):undefined}/>
        <div className="product-grid">{selectedShop.products.map(p=><ProductCard key={p.id} p={{...p,shop_name:selectedShop.shop.name,is_open:selectedShop.shop.is_open}} onClick={()=>openProduct({...p,shop_name:selectedShop.shop.name,is_open:selectedShop.shop.is_open})} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite} onEdit={isOwnShop?()=>openSellerEditor('product',p):undefined}/>)}</div>
        {!selectedShop.products.length&&<Empty title="Loja sem produtos no momento" subtitle="Em breve, novidades por aqui." action={isOwnShop?'Cadastrar produto':undefined} onAction={isOwnShop?()=>openSellerEditor('new-product'):undefined}/>}
        <section className="shop-reviews-section">
          <div className="section-heading"><h2>Avaliações dos moradores</h2></div>
          {shopReviews?.reviews.length?<div className="public-reviews-list">
            {shopReviews.reviews.map(review=><article key={review.id} className="public-review-card">
              <div className="review-card-header"><RoundedStars value={review.rating} size={19}/>
                <small>{new Date(review.created_at).toLocaleDateString('pt-BR')}</small></div>
              <p>{review.description}</p><small>Compra verificada · Morador do condomínio</small>
            </article>)}
          </div>:<div className="shop-reviews-empty">
            <RoundedStars value={0} size={24}/>
            <strong>Sem avaliação</strong>
            <span>As avaliações dos moradores aparecerão aqui.</span>
          </div>}
        </section>
      </>})()}

      {view==='product'&&selectedProduct&&<>
        <button className="back-link" onClick={()=>selectedShop?go('shop'):go('home')}><ArrowLeft size={18}/> Voltar</button>
        <div className={'product-detail'+(!productCanBuy(selectedProduct)?' is-unavailable':'')}>
          <ProductPicture src={selectedProduct.image_url} name={selectedProduct.name} large/>
          <div className="product-detail-copy">
            {!productCanBuy(selectedProduct)?<Pill tone="neutral">{!productCanBuy(selectedProduct)&&(selectedProduct.is_open===false||home.shops.find(s=>s.id===selectedProduct.shop_id)?.is_open===false||selectedShop?.shop.id===selectedProduct.shop_id&&selectedShop.shop.is_open===false)?'Loja fechada':selectedProduct.stock===0?'Esgotado':'Indisponível no momento'}</Pill>:<Pill tone="orange">Da nossa vizinhança</Pill>}<h1>{selectedProduct.name}</h1>
            <p className="seller-by">Por <a href={"/?loja="+encodeURIComponent(selectedProduct.shop_id)} onClick={e=>{e.preventDefault();void openShop(selectedProduct.shop_id);}}>{selectedProduct.shop_name??home.shops.find(s=>s.id===selectedProduct.shop_id)?.name??"Ver loja"}</a></p>
            <div className="detail-price">{selectedProduct.promo_price_cents!=null&&<del>{money(selectedProduct.price_cents)}</del>}<strong>{money(price(selectedProduct))}</strong></div>
            <p>{selectedProduct.description||'Produto disponível diretamente com um morador do condomínio.'}</p>
            {selectedProduct.lead_time&&<p className="time-hint"><Clock3 size={16}/> Prazo informado: {selectedProduct.lead_time}</p>}
            {(selectedProduct.option_groups??[]).map(group=>{
              const chosen=productChoices[group.id]??[];
              const {min,max}=selectionBounds(group);
              return <section className="options-picker" key={group.id} role="group" aria-labelledby={'option-heading-'+group.id}>
                <div className="options-picker-head">
                  <strong id={'option-heading-'+group.id}>{group.name} · {min>0?'Obrigatório':'Opcional'}</strong>
                  <small>{group.multiple?'Várias escolhas':'Escolha uma'} · {chosen.length}/{max} selecionado(s){min>1?' · mínimo '+min:''}</small>
                </div>
                <div className="options-picker-list">
                  {group.options.map(choice=>{
                    const count=chosen.filter(id=>id===choice.id).length;
                    const available=choice.available!==false;
                    const optionMax=optionSelectionMax(group,chosen,choice.id);
                    const canInteract=productCanBuy(selectedProduct);
                    return <div key={choice.id} className={'option-add-row'+(!available?' is-unavailable':'')}>
                      <div className="option-add-copy">
                        <strong>Adicionar {choice.name}</strong>
                        <small>{available?(choice.price_cents>0?'+ '+money(choice.price_cents):'Incluso'):'Indisponível'}</small>
                      </div>
                      {count===0?
                        <button type="button" className="option-add-plus"
                          aria-label={'Adicionar '+choice.name}
                          disabled={!available||!canInteract||optionMax<1}
                          onClick={()=>changeChoice(group,choice.id,1)}><Plus size={22}/></button>:
                        <div className="option-quantity-stepper">
                          <button type="button" aria-label={'Remover '+choice.name}
                            disabled={!canInteract} onClick={()=>changeChoice(group,choice.id,-1)}><Minus size={17}/></button>
                          <strong aria-live="polite">{count}</strong>
                          <button type="button" aria-label={'Adicionar '+choice.name}
                            disabled={!available||!canInteract||count>=optionMax}
                            onClick={()=>changeChoice(group,choice.id,1)}><Plus size={17}/></button>
                        </div>}
                    </div>;
                  })}
                </div>
                {!group.required&&!group.multiple&&chosen.length>0&&
                  <button type="button" className="quiet-link option-clear" disabled={!productCanBuy(selectedProduct)}
                    onClick={()=>setProductChoices(c=>({...c,[group.id]:[]}))}>Limpar escolha</button>}
              </section>;
            })}
            <label className="field-label">Observações sobre este produto<textarea disabled={!productCanBuy(selectedProduct)} maxLength={200} rows={3} value={itemNote} onChange={e=>setItemNote(e.target.value)} placeholder="Ex.: sem cobertura, embalagem para presente..."/></label>
            <div className="add-row"><div className="quantity"><button disabled={!productCanBuy(selectedProduct)||qty<=1} onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Diminuir"><Minus size={18}/></button><strong>{qty}</strong><button disabled={!productCanBuy(selectedProduct)||selectedAddMax===0||qty>=selectedAddMax} onClick={()=>setQty(Math.min(Math.max(1,selectedAddMax),qty+1))} aria-label="Aumentar"><Plus size={18}/></button></div>
            <button className="primary-button" disabled={!productCanBuy(selectedProduct)||selectedAddMax===0||qty>selectedAddMax||!!selectedChoicesError} onClick={addToCart}><Plus size={18}/>Adicionar · {money((price(selectedProduct)+addOns(selectedProduct,productChoices))*qty)}</button></div>
            {!!selectedChoicesError&&<p className="helper-note" role="status">{selectedChoicesError}</p>}
            {selectedRemaining!==null&&<p className="helper-note" role="status">{selectedRemaining===0?"Você já atingiu o estoque disponível deste produto no carrinho.":`Disponível para adicionar: ${selectedRemaining} unidade(s).`}</p>}
            {!productCanBuy(selectedProduct)&&<p className="helper-note">Produto indisponível ou loja fechada. Compras temporariamente desativadas.</p>}
            <button className="report-trigger" onClick={()=>setReportTarget({type:'product',id:selectedProduct.id,name:selectedProduct.name})}>Denunciar produto</button>
          </div>
        </div>
      </>}

      {view==='cart'&&<>
        <div className="page-title"><h1>Meu carrinho</h1><p>Escolha a entrega e finalize diretamente com o vendedor pelo WhatsApp.</p></div>
        {!cart.length&&pendingAttempt?<div className="white-panel price-changed" role="status" style={{maxWidth:560}}>
          <strong>Envio anterior sem confirmação</strong>
          <p>A solicitação anterior pode já ter sido registrada. Retome exatamente a mesma tentativa para consultar o resultado, sem criar outro pedido.</p>
          <div className="inline-actions" style={{marginTop:12}}>
            <button type="button" className="primary-button" disabled={busy} onClick={()=>checkout()}>
              {busy?'Conferindo pedido...':'Retomar envio do pedido'}<ArrowRight size={18}/>
            </button>
            <button type="button" className="outline-button" onClick={()=>go('orders')}>Ver meus pedidos</button>
          </div>
        </div>:!cart.length?<Empty title="Seu carrinho está vazio" subtitle="Adicione produtos de uma loja para começar." action="Explorar produtos" onAction={()=>go('categories')}/>:
        <div className={"checkout-layout"+(cartShop?.is_open===false?" is-shop-closed":"")}><section className="checkout-main"><fieldset disabled={!!pendingAttempt} style={{border:0,padding:0,margin:0,minWidth:0}}>
          {cartShop?.is_open===false&&<div className="shop-closed-notice" role="status">Loja fechada. Não é possível concluir este pedido agora. Você pode remover os itens do carrinho.</div>}
          {!cartShop&&<div className="shop-closed-notice" role="status">{cartShopLookup?.error||'Carregando informações da loja...'} {cartShopLookup?.error&&<button className="outline-button" onClick={()=>setCartShopRetry(n=>n+1)}>Tentar novamente</button>}</div>}
          <div className="white-panel"><h2><Store size={19}/> {cartShop?.name??'Sua loja'}</h2>{cart.map((item,index)=><div className="cart-item" key={item.product.id+'-'+index}>
            <ProductPicture src={item.product.image_url} name={item.product.name}/><div className="cart-item-details"><strong>{item.product.name}</strong>
              {(()=>{try{return selectedOptions(item.product.option_groups??[],item.selections??{}).map((opt,i)=>
                <small key={i}>{opt.group}: {opt.quantity&&opt.quantity>1?opt.quantity+'x ':''}{opt.name}{opt.price_cents?' (+'+money(opt.price_cents*(opt.quantity??1))+')':''}</small>);
              }catch{return <small>Personalização alterada; revise o pedido.</small>;}})()}
              {item.note&&<small>Obs.: {item.note}</small>}
              <b>{money(cartUnitPrice(item)*item.quantity)}</b>
            <div className="cart-controls"><button onClick={()=>setCart(s=>s.map((i,n)=>n===index?{...i,quantity:Math.max(1,i.quantity-1)}:i))} aria-label="Diminuir"><Minus size={15}/></button><span>{item.quantity}</span><button disabled={item.quantity>=maxLineQuantity(item.product.stock,cart,item.product.id,index)} onClick={()=>setCart(s=>s.map((i,n)=>n===index?{...i,quantity:Math.min(maxLineQuantity(i.product.stock,s,i.product.id,index),i.quantity+1)}:i))} aria-label="Aumentar"><Plus size={15}/></button><button className="trash" onClick={()=>setCart(s=>s.filter((_,n)=>n!==index))} aria-label="Remover"><Trash2 size={16}/></button></div>
            </div></div>)}</div>
          {!pendingAttempt&&<>
            <button type="button" className="cart-add-more"
              disabled={busy||!cartShopId}
              onClick={()=>{if(cartShopId)void openShop(cartShopId);}}>
              Adicionar mais itens
            </button>
            {cartRecommendations.length>0&&<section className="cart-suggestions" aria-label="Sugestões da mesma loja">
              <h2>Peça também</h2>
              <div className="cart-suggestions-track" role="region" aria-label="Produtos recomendados" tabIndex={0}>
                {cartRecommendations.map(product=><button type="button" className="cart-suggestion" key={product.id}
                  aria-label={'Ver '+product.name+' para adicionar'}
                  onClick={()=>openProduct({...product,shop_name:cartShop?.name,is_open:cartShop?.is_open})}>
                  <div className="cart-suggestion-photo">
                    <ProductPicture src={product.image_url} name={product.name}/>
                    <span className="cart-suggestion-plus"><Plus size={21}/></span>
                  </div>
                  <strong>{money(price(product))}</strong>
                  <span>{product.name}</span>
                </button>)}
              </div>
            </section>}
          </>}
          <div className="white-panel"><h2><Truck size={19}/> Como prefere receber?</h2><div className="choice-row">
            {cartShop?.delivery_enabled!==false&&<button className={actualFulfillment==='delivery'?'selected':''} onClick={()=>setFulfillment('delivery')}><Truck size={19}/> Entrega</button>}
            {cartShop?.pickup_enabled!==false&&<button className={actualFulfillment==='pickup'?'selected':''} onClick={()=>setFulfillment('pickup')}><ShoppingBag size={19}/> Retirada</button>}</div>
            {actualFulfillment==='delivery'&&<div className="address-box"><MapPin size={18}/><div><strong>{viewer.tower} · Apartamento {viewer.apartment}</strong><small>Seu endereço cadastrado <button onClick={()=>go('account')}>Alterar</button></small></div></div>}
            <div className="field-grid"><label className="field-label">Data preferida<input type="date" min={new Date().toISOString().slice(0,10)} value={deliveryDay} onChange={e=>setDeliveryDay(e.target.value)}/></label>
            <label className="field-label">Período / horário<input value={deliveryWindow} maxLength={70} onChange={e=>setDeliveryWindow(e.target.value)} placeholder="Ex.: 18h às 20h"/></label></div>
            <p className="helper-note">Horário sujeito à confirmação da loja.</p>
            {actualFulfillment==='delivery'&&<><h3>Instruções de entrega</h3><div className="instructions">
              {arrivalInstructionOptions.map(t=><label key={t}><input type="checkbox"
                checked={instructions.includes(t)}
                onChange={e=>setInstructions(s=>toggleArrivalInstruction(s,t,e.target.checked))}/>{t}</label>)}
              </div></>}
            <div className="offline-payment-options"><h3>Como prefere pagar?</h3>
              <p className="helper-note">O pagamento será combinado diretamente com o vendedor, fora do Elevadoor.</p>
              <div className="choice-row">{acceptedPaymentMethods.map(method=><button type="button" key={method}
                className={paymentMethod===method?'selected':''} aria-pressed={paymentMethod===method}
                onClick={()=>setPaymentMethod(method)}>{PAYMENT_LABELS[method]}</button>)}</div>
            </div>
            <label className="field-label">Observações gerais<textarea rows={3} maxLength={400} value={checkoutNote} onChange={e=>setCheckoutNote(e.target.value)} placeholder="Algo mais que o vendedor precisa saber?"/></label>
          </div>
        </fieldset></section><aside className="checkout-total white-panel"><h2>Resumo do pedido</h2><div className="total-line"><span>{cartCount} {cartCount===1?'item':'itens'}</span><strong>{money(cartSubtotal)}</strong></div>
          {actualFulfillment==='delivery'&&<div className="total-line"><span>Taxa de entrega</span><strong>{fee?money(fee):'Grátis'}</strong></div>}
          <div className="total-line bold"><span>Total do pedido</span><strong>{money(cartTotal)}</strong></div><p>{paymentMethod?'Pagamento escolhido: '+PAYMENT_LABELS[paymentMethod]+'. ':''}O pagamento será combinado diretamente com o vendedor.</p>
          {pendingAttempt&&<div className="price-changed" role="status">
            <strong>Envio anterior sem confirmação</strong>
            <p>A solicitação pode já ter sido registrada. Retome exatamente a mesma tentativa para consultar o resultado, sem criar outro pedido. Os dados do carrinho ficam bloqueados até a resposta definitiva.</p>
            <button type="button" className="outline-button" onClick={()=>go('orders')}>Ver meus pedidos</button>
          </div>}
          {revisedQuote&&!pendingAttempt&&<div className="price-changed" role="alert">
            <strong>O valor foi atualizado</strong>
            <p>Anterior: {money(cartTotal)} → <strong>Atual: {money(revisedQuote.total_cents)}</strong></p>
            {revisedQuote.lines.map((line,n)=><small key={n}>{line.quantity}× {line.name} — {money(line.total_cents)}</small>)}
            <small>Taxa de entrega: {money(revisedQuote.delivery_fee_cents)}</small>
            <button type="button" className="primary-button" disabled={busy||!cartShop||cartShop.is_open===false} onClick={()=>checkout(true)}>
              Confirmar novo valor e continuar
            </button>
            <button type="button" className="outline-button" onClick={()=>setRevisedQuote(null)}>Revisar carrinho</button>
          </div>}
          {(pendingAttempt||!revisedQuote)&&<button className="primary-button" disabled={busy||(!pendingAttempt&&(!cartShop||cartShop.is_open===false))} onClick={()=>checkout()}>
            {busy?'Conferindo pedido...':pendingAttempt?'Retomar envio do pedido':preferWhatsAppMessenger()?'Registrar pedido':'Continuar no WhatsApp'}<ArrowRight size={18}/>
          </button>}
          <small>O pedido fica registrado mesmo se você fechar o WhatsApp. Apenas a loja poderá confirmá-lo.</small>
        </aside></div>}
      </>}

      {view==='success'&&lastOrder&&<div className="success-page"><IllustrationSlot className="success-art" src={artwork.orderSuccess} alt="Pedido registrado com sucesso"
  fallback={<Check size={44}/>}/><Pill tone="green">Pedido registrado</Pill><h1>Seu pedido foi registrado!</h1><p>Seu pedido <strong>#{lastOrder.code}</strong> foi criado. Envie a mensagem para o vendedor pelo WhatsApp para combinar disponibilidade, entrega e pagamento.</p>
        <div className="whatsapp-reminder"><MessageCircle size={18}/> <strong>Importante: toque em Enviar dentro do WhatsApp.</strong> O Elevadoor não envia a mensagem sozinho.</div>
        <a className="primary-button" href={orderWhatsAppLink(lastOrder.whatsapp_url)}
           target={preferWhatsAppMessenger()?undefined:'_blank'} rel="noopener noreferrer">
           Enviar pedido <ArrowRight size={18}/></a>
         {preferWhatsAppMessenger()&&<a className="whatsapp-web-fallback" href={lastOrder.whatsapp_url}
           target="_blank" rel="noopener noreferrer">Enviar pedido não abriu? Clique aqui</a>}
        <button className="outline-button" onClick={()=>{loadOrders();go('orders');}}>Acompanhar meus pedidos</button><small>Abrir o WhatsApp não significa que o vendedor recebeu ou confirmou o pedido.</small></div>}

      {view==='favorites'&&<>
        <div className="page-title"><h1>Meus favoritos</h1><p>Suas lojas e produtos preferidos, sempre à mão.</p></div>
        {!!favoriteShops.length&&<>
          <SectionHeader title="Lojas salvas"/>
          <div className="saved-shop-list">{favoriteShops.map(shop=><button type="button" key={shop.id} className={'saved-shop-card'+(!shop.is_open?' is-shop-closed':'')} onClick={()=>openShop(shop.id)}>
            <ShopLogo src={shop.logo_image} name={shop.name}/><span><strong>{shop.name}</strong><small>{shop.description}</small></span><ChevronRight size={18}/>
          </button>)}</div>
        </>}
        {favoriteProducts.length?<div className="product-grid">{favoriteProducts.map(p=>
          <ProductCard key={p.id} p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>
        )}</div>:!favoriteShops.length&&<Empty art="emptyFavorites" title="Nenhum favorito por enquanto" subtitle="Toque no coração de um produto para encontrá-lo facilmente depois." action="Explorar produtos" onAction={()=>go('categories')}/>}
      </>}
            {view==='orders'&&<>
        <div className="page-title"><h1>Meus pedidos</h1><p>Acompanhe seus pedidos com os vizinhos.</p>
          <div className="orders-refresh-controls">
            <small role="status">{ordersRefreshing?'Atualizando pedidos...':ordersUpdatedAt?'Atualizado às '+ordersUpdatedAt.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Carregando pedidos...'}</small>
            {ordersRefreshError&&<small role="alert">{ordersRefreshError}</small>}
            <button type="button" className="outline-button" disabled={ordersLoading||ordersRefreshing||ordersLoadingMore} onClick={async()=>{
              setOrdersRefreshing(true);
              try{await loadOrders(orderFilter,undefined,'refresh');}catch{setOrdersRefreshError('Não foi possível atualizar os pedidos. Tente novamente.');}
              finally{setOrdersRefreshing(false);}
            }}>Atualizar</button>
          </div>
        </div>
        <div className="order-filters" role="group" aria-label="Filtrar pedidos por situação">
          {orderFilters.map(option=><button key={option.key} type="button"
            aria-pressed={orderFilter===option.key}
            className={orderFilter===option.key?'selected':''}
            onClick={()=>setOrderFilter(option.key)}>{option.label}</button>)}
        </div>
        {ordersLoading?<div className="loading-inline"><div className="spinner"/> Consultando pedidos...</div>:
        orders.length?<div className="order-list">{orders.map(o=><article className="order-card" key={o.id}>
          <div className="order-top"><strong>#{o.code} · {o.shop_name}</strong>
            <Pill tone={o.status==='completed'?'green':o.status==='cancelled'?'neutral':'orange'}>{statusLabel[o.status]??o.status}</Pill></div>
          <p>{o.items.map(i=>i.quantity+'× '+i.name).join(' · ')}</p><OrderProgress status={o.status}/>
          <div className="order-bottom"><small>{new Date(o.created_at).toLocaleDateString('pt-BR')} · {o.fulfillment==='delivery'?'Entrega':'Retirada'}</small><strong>{money(o.total_cents)}</strong></div>
          {(o.status==='awaiting_confirmation'||o.status==='confirmed')&&
            <div className="order-contact"><p>{o.status==='awaiting_confirmation'?'Aguardando confirmação do vendedor.':'Confirmado pelo vendedor.'} Se precisar, reabra a conversa.</p>
              <button type="button" className="outline-button" onClick={()=>reopenOrderWhatsApp(o.id)}>
                <MessageCircle size={17}/> Abrir WhatsApp</button>
            </div>}
          {o.status==='completed'&&(!o.has_review?
            (o.can_review===false?
              <p className="review-status-note">
                {o.is_own_shop?'Não é possível avaliar sua própria loja. Para testar avaliações, use outra conta de morador.':'Avaliação indisponível para este pedido.'}
              </p>:
            <div className="review-order-action">
              {reviewOrderId===o.id?<form className="review-form" onSubmit={sendReview}>
                <h3>Como foi comprar nesta loja?</h3>
                <p>Conte como foi sua experiência com esta compra.</p>
                <RoundedStars value={reviewRating} onChange={setReviewRating} size={31} label="Escolha de 1 a 5 estrelas"/>
                <label className="field-label">Conte um pouquinho sobre sua compra
                  <textarea rows={3} maxLength={200} minLength={1} required value={reviewText}
                    placeholder="Como foi a experiência? (até 200 caracteres)"
                    onChange={e=>setReviewText(e.target.value)}/>
                </label>
                <div className="review-form-footer"><small>{reviewText.length}/200 caracteres</small>
                  <button className="outline-button" type="button" onClick={()=>setReviewOrderId(null)}>Cancelar</button>
                  <button className="primary-button" type="submit" disabled={busy||!reviewRating||!reviewText.trim()}>
                    Enviar avaliação <ArrowRight size={16}/>
                  </button></div>
              </form>:<button className="review-order-button" onClick={()=>{
                setReviewOrderId(o.id);setReviewRating(0);setReviewText('');
              }}><RoundedStars value={0} size={18}/> Avaliar esta compra <ChevronRight size={16}/></button>}
            </div>):
            <p className="review-status-note"><CheckCircle2 size={15}/> Avaliação enviada. Obrigado!</p>)}
        </article>)}</div>:
        <Empty art="emptyOrders" title={orderFilter==='all'?'Ainda não fez pedidos?':'Nenhum pedido neste filtro'}
          subtitle={orderFilter==='all'?'Encontre algo gostoso ou útil vendido pertinho de você.':'Experimente outra situação para consultar seus pedidos.'}
          action={orderFilter==='all'?'Começar a comprar':'Ver todos'}
          onAction={()=>{if(orderFilter!=='all')setOrderFilter('all');else go('home');}}/>}
        {!!ordersCursor&&<div className="orders-pagination"><button type="button" className="outline-button" disabled={ordersLoadingMore||ordersLoading} onClick={async()=>{
          setOrdersLoadingMore(true);
          try{await loadOrders(orderFilter,ordersCursor);}catch(e){fail(e);}finally{setOrdersLoadingMore(false);}
        }}>{ordersLoadingMore?'Carregando pedidos...':'Ver pedidos anteriores'}</button></div>}
      </>}

      {view==='account'&&<><div className="page-title"><h1>Meu perfil</h1><p>Seu endereço, seus pedidos e tudo sobre sua conta.</p></div>
        <div className="account-grid"><div className="white-panel"><div className="account-welcome"><IllustrationSlot className="account-approved-art"
  src={artwork.accountApproved} alt="Conta de morador aprovada"
  fallback={<CheckCircle2 size={23}/>}/><div className="avatar">{profile.avatar_image?<img src={profile.avatar_image} alt="Minha foto"/>:viewer.name[0]}</div><div><strong>{viewer.name}</strong><p>{viewer.email}</p></div></div>
          <label className="simple-photo-uploader"><ImagePlus size={18}/>
            {profile.avatar_image?'Trocar foto de perfil':'Adicionar foto de perfil'}
            <input aria-label="Enviar foto de perfil" type="file" accept="image/jpeg,image/png,image/webp"
              disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';choosePhoto(file,'avatar');}}/>
          </label><form onSubmit={saveProfile} className="form-stack">
          <label>Nome<input required value={profile.name} onChange={e=>setProfile(s=>({...s,name:e.target.value}))}/></label>
          <label>WhatsApp<input required type="tel" value={profile.phone} onChange={e=>setProfile(s=>({...s,phone:e.target.value}))}/></label>
          <div className="field-grid"><label>Torre<select value={profile.tower} onChange={e=>setProfile(s=>({...s,tower:e.target.value}))}>{viewer.towers.map(t=><option key={t} value={t}>{t}</option>)}</select></label><label>Apartamento<input required value={profile.apartment} onChange={e=>setProfile(s=>({...s,apartment:e.target.value}))}/></label></div>
          <button type="submit" className="outline-button" disabled={busy}>Salvar meus dados</button>
        </form></div>
        <div className="account-shortcuts"><button onClick={()=>{loadMine();go('seller');}}><Store size={23}/><span><strong>{myShop?'Minha loja':'Quero vender'}</strong><small>{myShop?'Gerencie produtos e pedidos':'Crie sua loja e comece a vender'}</small></span><ChevronRight/></button><button onClick={()=>go('fairs')}><Gift size={23}/><span><strong>Feiras do condomínio</strong><small>Descubra ofertas temáticas dos vizinhos</small></span><ChevronRight/></button>
        <button onClick={()=>{loadOrders();go('orders');}}><Receipt size={23}/><span><strong>Meus pedidos</strong><small>Acompanhe suas compras</small></span><ChevronRight/></button>
        {viewer.role==='admin'&&<button onClick={()=>{loadAdmin();go('admin');}}><ShieldCheck size={23}/><span><strong>Administração</strong><small>Segurança e configurações</small></span><ChevronRight/></button>}
        {viewer.is_superadmin&&<><button onClick={()=>{loadTenants();go('ads-admin');}}><Megaphone size={23}/><span><strong>Elevadoor ADS</strong><small>Campanhas e publicidade</small></span><ChevronRight/></button><button onClick={()=>go('platform')}><Building2 size={23}/><span><strong>Painel Superadmin</strong><small>Todos os condomínios</small></span><ChevronRight/></button></>}
        <button onClick={()=>window.location.assign('/ajuda')}><CircleHelp size={23}/><span><strong>Central de Ajuda</strong><small>Tire dúvidas sobre compras, lojas e feiras</small></span><ChevronRight/></button>
        <button onClick={logout}><LogOut size={23}/><span><strong>Sair</strong><small>Encerrar sessão neste dispositivo</small></span><ChevronRight/></button>
        {viewer.role==='resident'&&<button className="delete-account-entry"
          onClick={()=>{setShowDeleteAccount(true);setDeleteConfirmation('');setDeletePassword('');setError('');}}>
          <Trash2 size={23}/><span><strong>Excluir minha conta</strong>
          <small>Encerrar definitivamente seu acesso e sua loja</small></span><ChevronRight/>
        </button>}</div></div>
        <section className="account-legal-links" aria-labelledby="account-legal-title">
          <h2 id="account-legal-title">Privacidade e termos</h2>
          <p>Consulte como seus dados são tratados e as regras de uso do Elevadoor.</p>
          <div>
            <a href="/politica-de-privacidade"><ShieldCheck size={19}/><span>Política de Privacidade</span><ChevronRight size={18}/></a>
            <a href="/termos-de-uso"><FileText size={19}/><span>Termos de Uso</span><ChevronRight size={18}/></a>
          </div>
        </section>
      </>}

      {deleteProductTarget&&view==='seller'&&<div className="account-delete-overlay" role="presentation"
        onClick={()=>!busy&&setDeleteProductTarget(null)}>
        <section className="account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-product-title"
          onClick={event=>event.stopPropagation()}>
          <button type="button" className="account-delete-close" aria-label="Cancelar exclusão de produto"
            disabled={busy} onClick={()=>setDeleteProductTarget(null)}><X size={20}/></button>
          <h2 id="delete-product-title">Excluir produto?</h2>
          <p>O produto <strong>{deleteProductTarget.name}</strong> sairá da vitrine e da sua lista de produtos.
            Esta ação não poderá ser desfeita. Os pedidos anteriores continuarão no histórico.</p>
          {error&&<p className="account-delete-error" role="alert">{error}</p>}
          <div className="product-delete-dialog-actions">
            <button type="button" className="outline-button" disabled={busy}
              onClick={()=>setDeleteProductTarget(null)}>Cancelar</button>
            <button type="button" className="account-delete-submit" disabled={busy} onClick={deleteProduct}>
              {busy?'Excluindo...':'Excluir produto'}</button>
          </div>
        </section>
      </div>}
      {showDeleteShop&&myShop&&view==='seller'&&<div className="account-delete-overlay" role="presentation"
        onClick={()=>!busy&&setShowDeleteShop(false)}>
        <section className="account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-shop-title"
          onClick={event=>event.stopPropagation()}>
          <button className="account-delete-close" type="button" aria-label="Cancelar exclusão" disabled={busy}
            onClick={()=>setShowDeleteShop(false)}><X size={20}/></button>
          <h2 id="delete-shop-title">Excluir loja definitivamente</h2>
          <p>Esta ação é irreversível. A loja e os produtos deixarão de aparecer para os moradores.
            O histórico de pedidos será preservado e sua conta continuará ativa.</p>
          <p>Conclua ou cancele todos os pedidos em andamento antes de excluir a loja.</p>
          <form className="form-stack" onSubmit={deleteShop}>
            <label>Digite <strong>EXCLUIR LOJA</strong> para confirmar
              <input autoComplete="off" required value={shopDeleteConfirmation}
                onChange={event=>setShopDeleteConfirmation(event.target.value)}
                placeholder="EXCLUIR LOJA"/>
            </label>
            {error&&<p className="account-delete-error" role="alert">{error}</p>}
            <button type="submit" className="account-delete-submit" disabled={busy||shopDeleteConfirmation!=='EXCLUIR LOJA'}>
              {busy?'Excluindo...':'Excluir minha loja definitivamente'}
            </button>
            <button type="button" className="outline-button" onClick={()=>setShowDeleteShop(false)} disabled={busy}>Cancelar</button>
          </form>
        </section>
      </div>}
      {showDeleteAccount&&view==='account'&&viewer.role==='resident'&&
        <div className="account-delete-overlay" onClick={()=>!busy&&setShowDeleteAccount(false)}>
          <section className="account-delete-dialog" role="dialog" aria-modal="true"
            aria-labelledby="delete-account-title" onClick={e=>e.stopPropagation()}>
            <button className="account-delete-close" type="button" disabled={busy}
              aria-label="Fechar" onClick={()=>setShowDeleteAccount(false)}><X size={20}/></button>
            <h2 id="delete-account-title">Excluir minha conta</h2>
            <p>Esta ação é irreversível. Seus dados de perfil e fotos serão removidos,
              sua loja será encerrada e você perderá o acesso ao condomínio.</p>
            <p>Pedidos concluídos poderão permanecer no histórico, de forma anonimizada.
              Conclua ou cancele os pedidos em andamento antes da exclusão.</p>
            <form className="form-stack" onSubmit={deleteAccount}>
              <label>Digite <strong>EXCLUIR</strong> para confirmar
                <input required autoComplete="off" value={deleteConfirmation}
                  onChange={e=>setDeleteConfirmation(e.target.value)} placeholder="EXCLUIR"/>
              </label>
              <label>Senha atual (necessária para contas com senha)
                <input type="password" autoComplete="current-password"
                  value={deletePassword} onChange={e=>setDeletePassword(e.target.value)}
                  placeholder="Confirme sua senha"/>
              </label>
              <p className="account-delete-note">Se você usa somente Google, pode ser necessário
                entrar novamente antes de confirmar.</p>
              {error&&<p className="account-delete-error" role="alert">{error}</p>}
              <button className="account-delete-submit" type="submit"
                disabled={busy||deleteConfirmation!=='EXCLUIR'}>
                {busy?'Excluindo conta...':'Confirmar exclusão definitiva'}
              </button>
              <button type="button" className="outline-button"
                onClick={()=>setShowDeleteAccount(false)} disabled={busy}>Cancelar</button>
            </form>
          </section>
        </div>}
      {view==='seller'&&<><button className="back-link" onClick={()=>go('account')}><ArrowLeft size={18}/> Minha conta</button><div className="page-title"><h1>Painel do vendedor</h1><p>Seu negócio, a poucos passos de seus clientes.</p></div>
        {!myShop?<div className="seller-setup white-panel"><IllustrationSlot className="setup-illustration" src={artwork.sellerWelcome}
  alt="Ilustração para nova loja" fallback={<Store size={38}/>}/><h2>Vamos abrir sua lojinha?</h2><p>Abra sua loja agora. Informe os dados e siga as regras da comunidade.</p><form onSubmit={saveShop} className="form-stack">
          {shopDraftDirty&&<div role="status" className="shop-draft-message"><strong>Cadastro em rascunho</strong><span>Os campos preenchidos serão mantidos nesta sessão.</span></div>}
          <label>Nome da loja<input required minLength={3} value={shopForm.name} onChange={e=>updateShopForm(s=>({...s,name:e.target.value}))} placeholder="Ex.: Bolos da Gabi"/></label>
          <label>O que você vende?<textarea maxLength={500} value={shopForm.description} onChange={e=>updateShopForm(s=>({...s,description:e.target.value}))} rows={3} placeholder="Conte um pouco sobre seus produtos"/></label>
          <label>WhatsApp para pedidos<input required type="tel" value={shopForm.whatsapp} onChange={e=>updateShopForm(s=>({...s,whatsapp:e.target.value}))} placeholder="(19) 99999-9999"/></label>
          <button type="button" className="outline-button" onClick={testShopWhatsApp}>
            <MessageCircle size={17}/> Testar WhatsApp</button>
          <p className="form-hint">Confira se a conversa abre no número correto. Não enviamos mensagens automaticamente.</p>
          <label className="community-agreement">
            <input type="checkbox" required checked={acceptedGuidelines} onChange={e=>setAcceptedGuidelines(e.target.checked)}/>
            <span>Vou usar palavras respeitosas, imagens adequadas e anunciar somente alimentos e bebidas permitidos.</span>
          </label>
          <button className="primary-button" disabled={busy||!acceptedGuidelines} type="submit">Criar minha loja <ArrowRight size={18}/></button>
        </form></div>:<>
          <div className="seller-overview"><div><strong>{myShop.name}</strong><p>Seu painel de vendas</p></div>
            <div className="seller-overview-actions">
              <Pill tone={myShop.status==='approved'?(myShop.is_open?'green':'neutral'):'orange'}>{myShop.status==='approved'?(myShop.is_open?'Loja aberta':'Loja fechada'):statusLabel[myShop.status??'pending']}</Pill>
              {myShop.status==='approved'&&<>
                <button className="outline-button seller-pause-button" disabled={busy} type="button" onClick={toggleShopOpen}>
                  {myShop.is_open?<PauseCircle size={17}/>:<PlayCircle size={17}/>}
                  {myShop.is_open?'Fechar loja':'Abrir loja'}</button>
                <button className="outline-button seller-preview-button" disabled={busy} type="button" onClick={()=>openShop(myShop.id)}>
                  <Eye size={16}/> Ver minha loja</button>
                <button className="shop-share-button" type="button" onClick={()=>shareShop(myShop.id,myShop.name)}>
                  <Share2 size={16}/> Compartilhar loja</button>
              </>}
            </div></div>
          <div className={'seller-activation'+(myShop.status==='approved'?(myShop.is_open?' approved':' paused'):myShop.status==='suspended'?' suspended':'')}>
            <div className="activation-symbol">{myShop.status==='approved'?<CheckCircle2 size={28}/>:<Clock3 size={28}/>}</div>
            <div><strong>{myShop.status==='approved'?(myShop.is_open?'Sua loja está ativa!':'Sua loja está fechada'):myShop.status==='suspended'?'Loja suspensa':'Ativando sua loja'}</strong>
              <p>{myShop.status==='approved'?(!myShop.is_open?'A loja está fechada e não recebe novos pedidos. Abra quando quiser.':myProducts.length?'Sua loja está pronta para receber pedidos.':'Agora adicione seus produtos para começar a vender.'):
                myShop.status==='suspended'?'Fale com a administração do condomínio.':'Sua loja ficará disponível automaticamente.'}</p>
            </div>
          </div>
          {myShop.status==='approved'&&!myShop.logo_image&&<div className="seller-activation-help">
            <label className="simple-photo-uploader"><ImagePlus size={17}/>
              Adicionar foto da loja
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={e=>{const file=e.target.files?.[0];e.target.value='';choosePhoto(file,'logo');}}/>
            </label>
          </div>}
          <div className="seller-metrics"><div><small>Aguardando (carregados)</small><strong>{sellerOrders.filter(o=>o.status==='awaiting_confirmation').length}</strong></div><div><small>Vendas concluídas (carregadas)</small><strong>{money(sellerOrders.filter(o=>o.status==='completed').reduce((n,o)=>n+o.total_cents,0))}</strong></div></div>
          <div className="seller-tabs">
            <button className={sellerTab==='orders'?'active':''} onClick={()=>{setSellerTab('orders');loadSellerOrders().catch(fail);}}>Pedidos</button>
            <button className={sellerTab==='products'?'active':''} onClick={()=>setSellerTab('products')}>Produtos</button>
            <button className={sellerTab==='reviews'?'active':''} onClick={()=>{setSellerTab('reviews');loadSellerReviews().catch(fail);}}>
              Avaliações {sellerReviews.filter(r=>r.status==='pending').length>0&&
                <span className="review-pending-counter">{sellerReviews.filter(r=>r.status==='pending').length}</span>}
            </button>
            <button className={sellerTab==='insights'?'active':''} onClick={()=>setSellerTab('insights')}>Resultados</button>
            <button className={sellerTab==='fairs'?'active':''} onClick={()=>setSellerTab('fairs')}>Feiras</button>
            <button className={sellerTab==='settings'?'active':''} onClick={()=>setSellerTab('settings')}>Configurações</button>
          </div>

          {sellerTab==='insights'&&<SellerInsights condominiumId={viewer.condominium_id}/>}
          {sellerTab==='fairs'&&<SellerFairs condominiumId={viewer.condominium_id}/>}
          {sellerTab==='orders'&&(()=>{
            const counts=sellerOrderCounts(sellerOrders);
            const visible=sellerOrdersInSection(sellerOrders,sellerOrderView);
            return <>
              <div className="seller-order-sections" role="tablist" aria-label="Etapa dos pedidos">
                {sellerOrderSections.map(section=>
                  <button key={section.key} type="button" role="tab"
                    aria-selected={sellerOrderView===section.key}
                    className={sellerOrderView===section.key?'active':''}
                    onClick={()=>{setSellerOrderView(section.key);setExpandedSellerOrder(null);}}>
                    {section.label} <span className="seller-order-count">{counts[section.key]}</span>
                  </button>)}
              </div>
              <p className="seller-orders-count-note">Quantidades dos pedidos carregados.</p>
              {visible.length?<div className="order-list seller-compact-order-list">
                {visible.map(o=>{
                  const expanded=expandedSellerOrder===o.id;
                  return <article className="order-card seller-compact-order" key={o.id}>
                    <button type="button" className="seller-order-summary"
                      aria-expanded={expanded} aria-label={(expanded?'Ocultar':'Ver')+' detalhes do pedido #'+o.code}
                      onClick={()=>setExpandedSellerOrder(old=>old===o.id?null:o.id)}>
                      <span className="seller-order-summary-top"><strong>Pedido #{o.code}</strong><Pill tone={o.status==='completed'?'green':'orange'}>{statusLabel[o.status]??o.status}</Pill></span>
                      <span className="seller-order-customer">{o.buyer_name} · {o.fulfillment==='delivery'?o.tower+' · Ap. '+o.apartment:'Retirada'}</span>
                      <span className="seller-order-preview">{o.items.slice(0,2).map(item=>item.quantity+'× '+item.name).join(' · ')}{o.items.length>2?' · +'+(o.items.length-2)+' item(ns)':''}</span>
                      <span className="seller-order-summary-bottom"><small>{new Date(o.created_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small><strong>{money(o.total_cents)}</strong><span className="seller-order-detail-link">{expanded?'Ocultar detalhes':'Ver detalhes'}</span></span>
                    </button>
                    {['awaiting_confirmation','confirmed'].includes(o.status)&&
                      <div className="seller-order-quick-actions">
                        <button type="button" disabled={busy} className="mini-primary"
                          onClick={()=>void updateStatus(o.id,o.status==='awaiting_confirmation'?'confirmed':'completed')}>
                          {o.status==='awaiting_confirmation'?'Confirmar pedido':'Concluir pedido'}
                        </button>
                      </div>}
                    {expanded&&<div className="seller-order-expanded">
                      <div className="seller-order-lines">{o.items.map((item,index)=><div key={index}>
                        <strong>{item.quantity}× {item.name} — {money(item.unit_price_cents*item.quantity)}</strong>
                        {item.options?.map((opt,i)=><small key={i}>{opt.group}: {opt.quantity&&opt.quantity>1?opt.quantity+'x ':''}{opt.name}{opt.price_cents>0?' (+'+money(opt.price_cents*(opt.quantity??1))+')':''}</small>)}
                        {item.note&&<small>Obs. do produto: {item.note}</small>}
                      </div>)}</div>
                      {o.payment_method&&<p>Pagamento: {PAYMENT_LABELS[o.payment_method]}</p>}
                      {o.fulfillment==='delivery'&&<p>Entrega: {o.tower} · Ap. {o.apartment} · Taxa: {money(o.delivery_fee_cents??0)}</p>}
                      {o.delivery_day&&<p>Data: {String(o.delivery_day).slice(0,10)}</p>}
                      {o.delivery_window&&<p>Preferência: {o.delivery_window}</p>}
                      {o.note&&<p>Observação: {o.note}</p>}
                      {o.delivery_instructions?.length>0&&<p>Instruções: {o.delivery_instructions.join(', ')}</p>}
                      <div className="seller-order-expanded-footer">
                        <strong>Subtotal {money(o.subtotal_cents??o.total_cents)} · Total {money(o.total_cents)}</strong>
                        {['awaiting_confirmation','confirmed'].includes(o.status)&&
                          <button type="button" className="danger-text" disabled={busy}
                            onClick={()=>{if(window.confirm('Cancelar o pedido #'+o.code+'?'))void updateStatus(o.id,'cancelled');}}>Cancelar pedido</button>}
                      </div>
                    </div>}
                  </article>;
                })}
              </div>:<Empty title="Nenhum pedido nesta etapa"
                subtitle={sellerOrderView==='new'?'Os novos pedidos aparecerão aqui.':sellerOrderView==='ongoing'?'Pedidos confirmados aparecerão aqui.':'Pedidos concluídos e cancelados aparecerão aqui.'}/>}
              {!!sellerOrdersCursor&&<div className="orders-pagination">
                <button className="outline-button" type="button" disabled={sellerOrdersLoadingMore||busy}
                  onClick={async()=>{
                    setSellerOrdersLoadingMore(true);
                    try{await loadSellerOrders(sellerOrdersCursor);}catch(e){fail(e);}finally{setSellerOrdersLoadingMore(false);}
                  }}>{sellerOrdersLoadingMore?'Carregando pedidos...':'Ver pedidos anteriores'}</button>
              </div>}
            </>;
          })()}
          {sellerTab==='reviews'&&<>
            <div className="section-heading"><h2>Moderar avaliações</h2></div>
            <p className="muted moderation-help">Somente avaliações de compras concluídas entram nesta lista. Apenas as aprovadas aparecem publicamente e contam para a média da loja.</p>
            {myShop.status!=='approved'?<div className="info-banner">Sua loja precisa estar aprovada para moderar avaliações.</div>:
              sellerReviews.length?<div className="seller-review-list">
                {sellerReviews.map(r=><article className="seller-review-card" key={r.id}>
                  <div className="review-card-header">
                    <div><strong>Pedido #{r.order_code}</strong>
                      <RoundedStars value={r.rating} size={20}/></div>
                    <Pill tone={r.status==='approved'?'green':r.status==='pending'?'orange':'neutral'}>
                      {r.status==='pending'?'Aguardando moderação':r.status==='approved'?'Publicada':'Rejeitada'}
                    </Pill>
                  </div>
                  <p>{r.description}</p>
                  <small>{new Date(r.created_at).toLocaleDateString('pt-BR')}</small>
                  {r.status==='pending'&&<div className="moderation-actions">
                    <button className="primary-button" disabled={busy} onClick={()=>moderateReview(r.id,'approved')}>
                      <Check size={17}/> Aprovar e publicar
                    </button>
                    <button className="outline-button" disabled={busy} onClick={()=>moderateReview(r.id,'rejected')}>
                      Não publicar
                    </button>
                  </div>}
                </article>)}
              </div>:<Empty title="Sem avaliações até agora"
                subtitle="Quando alguém avaliar uma compra concluída, você poderá moderar o comentário por aqui."/>}
          </>}
          {sellerTab==='products'&&<><div className="section-heading"><h2>Seus produtos</h2><button className="mini-primary" disabled={myShop.status!=='approved'} onClick={()=>editProduct()}><Plus size={17}/>Adicionar</button></div>
            {editingProduct?<form className="white-panel form-stack product-editor" onSubmit={saveProduct}>
              <div className="section-heading"><h2>{productForm.id?'Editar produto':'Novo produto'}</h2><button type="button" className="product-editor-close" aria-label="Fechar editor do produto" title="Fechar" onClick={()=>setEditingProduct(false)}><X size={20}/></button></div>
              <label>Foto do produto<div className="image-upload">{productForm.image_url?<img src={productForm.image_url} alt="Prévia do produto"/>:<ImagePlus size={29}/>}<span>Selecionar foto (até 10 MB)</span><input aria-label="Enviar foto do produto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';choosePhoto(f,'product');}}/></div></label>
              <label>Nome<input required minLength={2} maxLength={100} value={productForm.name} onChange={e=>setProductForm(s=>({...s,name:e.target.value}))}/></label>
              <label>Descrição<textarea rows={3} maxLength={600} value={productForm.description} onChange={e=>setProductForm(s=>({...s,description:e.target.value}))}/></label>
              <label>Categoria<select required value={productForm.category_id} onChange={e=>setProductForm(x=>({...x,category_id:e.target.value}))}><option value="">Selecione uma categoria comercial</option>{commercialProductCategories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <p className="form-hint">Desapego é exclusivo para anúncios gratuitos entre moradores, publicados na área Desapego, não no catálogo de lojas.</p>
              <div className="field-grid"><label>Preço (R$)<input required type="number" min=".01" step=".01" value={productForm.price} onChange={e=>setProductForm(s=>({...s,price:e.target.value}))}/></label><label>Promocional (opcional)<input type="number" min=".01" step=".01" value={productForm.promo} onChange={e=>setProductForm(s=>({...s,promo:e.target.value}))}/></label></div>
              <div className="field-grid"><label>Estoque (opcional)<input type="number" min="0" step="1" value={productForm.stock} onChange={e=>setProductForm(s=>({...s,stock:e.target.value}))}/></label><label>Prazo de preparo<input maxLength={100} value={productForm.lead_time} onChange={e=>setProductForm(s=>({...s,lead_time:e.target.value}))} placeholder="Ex.: 1 dia"/></label></div>
              <section className="product-option-editor">
                <div className="section-heading"><h3>Opções do produto</h3>
                  <button type="button" className="outline-button" disabled={productForm.option_groups.length>=8}
                    onClick={()=>setProductForm(x=>({...x,option_groups:[...x.option_groups,{
                      id:clientUUID(),name:'',required:false,multiple:false,options:[{id:clientUUID(),name:'',price_cents:0}]
                    }]}))}><Plus size={15}/> Grupo</button>
                </div>
                <p className="helper-note">Ex.: Sabor, tamanho ou adicionais. Os valores são somados ao preço do produto.</p>
                {productForm.option_groups.map(group=><div className="option-group-editor" key={group.id}>
                  <label>Nome da opção<input required minLength={2} maxLength={65}
                    placeholder="Ex.: Cobertura" value={group.name}
                    onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,name:e.target.value}:g)}))}/></label>
                  <div className="option-flags">
                    <label><input type="checkbox" checked={group.required}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,required:e.target.checked,min_select:e.target.checked?Math.max(1,g.min_select??0):0}:g)}))}/> Obrigatório</label>
                    <label><input type="checkbox" checked={group.multiple}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,multiple:e.target.checked,max_select:e.target.checked?undefined:1,allow_quantity:e.target.checked?g.allow_quantity:false,min_select:e.target.checked?g.min_select:Math.min(1,g.min_select??(g.required?1:0))}:g)}))}/> Permitir várias opções</label>
                    {group.multiple&&<label><input type="checkbox" checked={group.allow_quantity??false}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,allow_quantity:e.target.checked,max_select:undefined}:g)}))}/> Permitir quantidade por opção</label>}
                  </div>
                  {group.multiple&&<div className="option-bounds">
                    <label>Mínimo de escolhas<input type="number" min={group.required?1:0} max={30} value={group.min_select??(group.required?1:0)}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,min_select:Number(e.target.value)}:g)}))}/></label>
                    <label>Máximo de escolhas<input type="number" min={1} max={30} value={group.max_select??selectionBounds(group).max}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,max_select:Number(e.target.value)}:g)}))}/></label>
                  </div>}
                  {group.options.map(opt=><div key={opt.id} className="option-choice-editor">
                    <label>Escolha<input required maxLength={70} placeholder="Ex.: Chocolate" value={opt.name}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,options:g.options.map(o=>o.id===opt.id?{...o,name:e.target.value}:o)}:g)}))}/></label>
                    <label>Adicional (R$)<MoneyInput cents={opt.price_cents} onValue={cents=>setProductForm(x=>({...x,
                      option_groups:x.option_groups.map(g=>g.id===group.id?{...g,options:g.options.map(o=>o.id===opt.id?{...o,price_cents:cents}:o)}:g)
                    }))}/></label>
                    <label className="option-available"><input type="checkbox" checked={opt.available!==false}
                      onChange={e=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,options:g.options.map(o=>o.id===opt.id?{...o,available:e.target.checked}:o)}:g)}))}/> Disponível</label>
                    <button type="button" className="option-remove" aria-label="Remover escolha"
                      disabled={group.options.length<=1} onClick={()=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,options:g.options.filter(o=>o.id!==opt.id)}:g)}))}><X size={16}/></button>
                  </div>)}
                  <div className="option-editor-footer">
                    <button type="button" className="quiet-link" disabled={group.options.length>=15}
                      onClick={()=>setProductForm(x=>({...x,option_groups:x.option_groups.map(g=>g.id===group.id?{...g,options:[...g.options,{id:clientUUID(),name:'',price_cents:0}]}:g)}))}>+ Adicionar escolha</button>
                    <button type="button" className="danger-text" onClick={()=>setProductForm(x=>({...x,option_groups:x.option_groups.filter(g=>g.id!==group.id)}))}>Remover grupo</button>
                  </div>
                </div>)}
              </section>
              <label>Exibição do produto
                <select value={productForm.visibility} onChange={e=>setProductForm(s=>({...s,visibility:e.target.value as Product['visibility']}))}>
                  <option value="available">Disponível — pode comprar</option>
                  <option value="unavailable">Indisponível — aparece em cinza</option>
                  <option value="hidden">Oculto — só você vê</option>
                </select>
              </label>
              <div className="product-editor-footer">
                {productForm.id&&<button type="button" disabled={busy} className="product-delete-button"
                  onClick={()=>setDeleteProductTarget(myProducts.find(p=>p.id===productForm.id)??null)}>
                  <Trash2 size={17}/> Excluir produto
                </button>}
                <button className="primary-button" disabled={busy} type="submit">{busy?'Salvando...':'Salvar produto'}<Check size={18}/></button>
              </div>
            </form>:myProducts.length?<div className="seller-product-list">
              {myProducts.map(p=><article className={'seller-product-item'+(p.visibility==='unavailable'?' is-unavailable':'')} key={p.id}>
                <button className="seller-product-edit" onClick={()=>editProduct(p)}>
                  <ProductPicture src={p.image_url} name={p.name}/><span><strong>{p.name}</strong>
                    <small>{money(price(p))} · {p.visibility==='available'?'Disponível':
                      p.visibility==='unavailable'?'Indisponível':'Oculto'}</small></span>
                  <ChevronRight size={18}/>
                </button>
                <div className="product-visibility-actions" role="group" aria-label={'Exibição de '+p.name}>
                  {(['available','unavailable','hidden'] as const).map(v=><button key={v} type="button"
                    disabled={busy} aria-pressed={p.visibility===v}
                    className={p.visibility===v?'selected':''}
                    onClick={()=>changeProductVisibility(p.id,v)}>
                      {v==='available'?'Disponível':v==='unavailable'?'Indisponível':'Oculto'}
                  </button>)}
                  <button type="button" className="product-list-delete" aria-label={'Excluir '+p.name}
                    disabled={busy} onClick={()=>setDeleteProductTarget(p)}><Trash2 size={15}/> Excluir</button>
                </div>
              </article>)}
            </div>:<Empty title="Seu catálogo está vazio" subtitle="Adicione o primeiro produto para começar a vender."/>}</>}
          {sellerTab==='settings'&&<form className="white-panel form-stack" onSubmit={saveShop}>
            {shopDraftDirty&&<div role="status" className="shop-draft-message"><strong>Alterações não salvas</strong><span>Os dados foram mantidos como rascunho nesta sessão. Clique em salvar para publicá-los.</span><button type="button" className="outline-button" disabled={busy} onClick={discardShopDraft}>Descartar alterações</button></div>}
            <label>Nome da loja<input required minLength={3} value={shopForm.name} onChange={e=>updateShopForm(s=>({...s,name:e.target.value}))}/></label>
            <label>Descrição<textarea rows={3} maxLength={500} value={shopForm.description} onChange={e=>updateShopForm(s=>({...s,description:e.target.value}))}/></label>
            <label>WhatsApp<input required value={shopForm.whatsapp} onChange={e=>updateShopForm(s=>({...s,whatsapp:e.target.value}))}/></label>
            <button type="button" className="outline-button" onClick={testShopWhatsApp}><MessageCircle size={17}/> Testar número no WhatsApp</button>
            <label>Foto de perfil da loja<div className="image-upload">{shopForm.logo_image?<img src={shopForm.logo_image} alt="Perfil da loja"/>:<ImagePlus size={30}/>}<span>Adicionar foto da loja</span><input aria-label="Enviar foto do perfil da loja" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';choosePhoto(file,'logo');}}/></div></label>
            <label>Foto de capa<div className="image-upload">{shopForm.cover_image?<img src={shopForm.cover_image} alt="Capa"/>:<ImagePlus size={30}/>}<span>Enviar foto de capa</span><input aria-label="Enviar foto de capa" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';choosePhoto(f,'cover');}}/></div></label>
            <label>Prazo de preparo<input maxLength={100} value={shopForm.lead_time} onChange={e=>updateShopForm(s=>({...s,lead_time:e.target.value}))} placeholder="Ex.: Até 2 horas"/></label>
            <label>Orientações para retirada<textarea rows={2} maxLength={250} value={shopForm.pickup_instructions} onChange={e=>updateShopForm(s=>({...s,pickup_instructions:e.target.value}))}/></label>
            <p className="muted seller-pause-note">Para abrir ou fechar a loja imediatamente, use o botão {myShop.is_open?'Fechar loja':'Abrir loja'} no topo deste painel.</p>
            <div className="shop-public-setting">
              <label className="check-label">
                <input type="checkbox" checked={shopForm.is_public} onChange={e=>{
                  const next=e.target.checked;
                  updateShopForm(s=>({...s,is_public:next}));
                  notify(next
                    ?'Loja pública selecionada: qualquer pessoa com o link poderá visualizar seus itens, mas somente moradores do condomínio podem comprar. Salve para aplicar.'
                    :'Loja privada selecionada: somente moradores do condomínio poderão visualizar e comprar. Salve para aplicar.');
                }}/>
                <span>Loja pública (visualização aberta por link)</span>
              </label>
              <small>Quando ativada, qualquer pessoa que receber o link pode visualizar sua loja e produtos, mas somente moradores do condomínio podem comprar.</small>
            </div>
            <label className="check-label"><input type="checkbox" checked={shopForm.delivery_enabled} onChange={e=>updateShopForm(s=>({...s,delivery_enabled:e.target.checked}))}/> Oferecer entrega</label>
            {shopForm.delivery_enabled&&<label>Taxa de entrega (R$)
              <MoneyInput cents={shopForm.delivery_fee_cents}
                onValue={cents=>updateShopForm(x=>({...x,delivery_fee_cents:cents}))}/>
              <small className="muted">Digite o valor em reais, por exemplo 5,50. Para entrega grátis, use 0,00.</small>
            </label>}
            <div className="offline-payment-settings"><h3>Formas de pagamento aceitas</h3>
              <p className="muted">Selecione pelo menos uma opção. O pagamento ocorre diretamente com o comprador.</p>
              {PAYMENT_METHODS.map(method=><label key={method} className="check-label">
                <input type="checkbox" checked={shopForm.payment_methods.includes(method)}
                  onChange={event=>updateShopForm(current=>({...current,payment_methods:event.target.checked?
                    [...current.payment_methods,method]:current.payment_methods.filter(item=>item!==method)}))}/>
                {PAYMENT_LABELS[method]}</label>)}
            </div>
            <label className="check-label"><input type="checkbox" checked={shopForm.pickup_enabled} onChange={e=>updateShopForm(s=>({...s,pickup_enabled:e.target.checked}))}/> Oferecer retirada</label>
            <button className="primary-button" disabled={busy} type="submit">Salvar configurações <Check size={18}/></button>
            <div className="shop-danger-zone"><h3>Encerrar loja</h3>
              <p>A exclusão remove sua loja da vitrine e seus produtos. Pedidos anteriores são preservados.
                Para excluir, finalize ou cancele os pedidos em andamento. Sua conta de morador continuará ativa.</p>
              <button type="button" className="shop-delete-trigger" disabled={busy}
                onClick={()=>{setShowDeleteShop(true);setShopDeleteConfirmation('');setError('');}}>
                <Trash2 size={17}/> Excluir minha loja</button>
            </div>
          </form>}
        </>}
      </>}

      {view==='fairs'&&<><button className="back-link" onClick={()=>go('home')}><ArrowLeft size={18}/> Início</button><FairMarketplace condominiumId={viewer.condominium_id} renderProduct={p=><ProductCard p={p} onClick={()=>openProduct(p)} favorite={favoriteIds.includes(p.id)} onFavorite={toggleFavorite}/>}/></>}
      {view==='giveaways'&&<><button className="back-link" onClick={()=>go('home')}><ArrowLeft size={18}/> Início</button><Giveaways viewerId={viewer.id}/></>}
      {view==='ads-admin'&&viewer.is_superadmin&&<>
        <button className="back-link" onClick={()=>go('account')}><ArrowLeft size={18}/> Minha conta</button>
        <div className="page-title"><h1>Elevadoor ADS</h1><p>Gerencie os anúncios dos condomínios.</p></div>
        <AdsAdmin tenants={tenants}/>
      </>}
      {view==='platform'&&viewer.is_superadmin&&<>
        <button className="back-link" onClick={()=>go('account')}><ArrowLeft size={18}/> Minha conta</button>
        <div className="page-title"><h1>Superadmin Elevadoor</h1><p>Gerencie os condomínios e alterne o ambiente administrado.</p></div>
        <nav className="management-tabs platform-growth-tabs" aria-label="Seções do Superadmin">{([['growth','Crescimento'],['condominiums','Condomínios'],['administrators','Administradores'],['campaigns','Campanhas']] as const).map(([key,label])=><button type="button" key={key} className={platformTab===key?'selected':''} onClick={()=>setPlatformTab(key)}>{label}</button>)}</nav>
        {platformTab==='growth'&&<PlatformGrowthDashboard api={api}/>}
        {platformTab==='campaigns'&&<DiscoveryCampaignsAdmin key={viewer.condominium_id} tenantId={viewer.condominium_id} api={api}/>}

        {platformTab==='condominiums'&&<section className="admin-section white-panel"><h2>Criar condomínio</h2>
          <form className="form-stack" onSubmit={createTenant}>
            <label>Nome<input required minLength={3} maxLength={100} value={tenantForm.name}
              onChange={e=>setTenantForm(v=>({...v,name:e.target.value}))}/></label>
            <label>Identificador no endereço<input required minLength={3} maxLength={60} value={tenantForm.slug}
              placeholder="morada-do-vale" onChange={e=>setTenantForm(v=>({...v,slug:e.target.value}))}/></label>
            <label>Código de acesso do condomínio<input required minLength={10} maxLength={150} value={tenantForm.invite_code}
              onChange={e=>setTenantForm(v=>({...v,invite_code:e.target.value}))}/></label>
            <div className="field-grid"><label>Identificação das torres<select value={tenantForm.tower_scheme}
              onChange={e=>setTenantForm(v=>({...v,tower_scheme:e.target.value}))}>
              <option value="letters">Letras (A, B...)</option><option value="numbers">Números (1, 2...)</option>
            </select></label>
            <label>Quantidade de torres<input type="number" min={1} max={30} required value={tenantForm.tower_count}
              onChange={e=>setTenantForm(v=>({...v,tower_count:Number(e.target.value)}))}/></label></div>
            <label>Domínio próprio (opcional, exige configuração de DNS e HTTPS)<input value={tenantForm.custom_domain}
              placeholder="morada.exemplo.com.br" onChange={e=>setTenantForm(v=>({...v,custom_domain:e.target.value}))}/></label>
            <button className="primary-button" disabled={busy} type="submit">Criar condomínio</button>
          </form>
        </section>}
        {platformTab==='condominiums'&&<section className="admin-section white-panel"><h2>Condomínios cadastrados</h2>
          <label>Buscar condomínio<input value={tenantSearch} onChange={e=>{setTenantSearch(e.target.value);setTenantPage(0);}} placeholder="Nome ou identificador" maxLength={100}/></label>
          <p className="muted">{tenantTotal} condomínios · página {tenantPage+1} de {tenantTotalPages}</p>
          {tenantList.map(t=><div key={t.id} className="admin-row"><strong>{t.name}</strong></div>)}
          {tenantTotalPages>1&&<div className="inline-actions"><button type="button" className="outline-button" disabled={tenantPage===0} onClick={()=>setTenantPage(v=>v-1)}>Anterior</button><span>{tenantPage+1} / {tenantTotalPages}</span><button type="button" className="outline-button" disabled={tenantPage>=tenantTotalPages-1} onClick={()=>setTenantPage(v=>v+1)}>Próxima</button></div>}
        </section>}
        {platformTab==='administrators'&&<section className="admin-section white-panel"><h2>Criar administrador local</h2>
          <form className="form-stack" onSubmit={provisionTenantAdmin}>
            <label>Condomínio<select required value={tenantAdmin.condominium_id}
              onChange={e=>setTenantAdmin(v=>({...v,condominium_id:e.target.value}))}>
              <option value="">Selecione</option>{tenants.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select></label>
            <label>Nome<input required minLength={2} value={tenantAdmin.name}
              onChange={e=>setTenantAdmin(v=>({...v,name:e.target.value}))}/></label>
            <label>E-mail<input required type="email" value={tenantAdmin.email}
              onChange={e=>setTenantAdmin(v=>({...v,email:e.target.value}))}/></label>
            <label>Senha inicial (mínimo 12 caracteres)<input required type="password" minLength={12}
              autoComplete="new-password" value={tenantAdmin.password}
              onChange={e=>setTenantAdmin(v=>({...v,password:e.target.value}))}/></label>
            <button className="primary-button" type="submit" disabled={busy}>Criar administrador</button>
          </form>
        </section>}
      </>}
      {view==='admin'&&viewer.role==='admin'&&<><button className="back-link" onClick={()=>go('account')}><ArrowLeft size={18}/> Minha conta</button><div className="page-title"><h1>Administração do condomínio</h1><p>Gerencie moradores, lojas e categorias da sua comunidade.</p></div>
        {adminData?<><nav className="management-tabs" aria-label="Seções da administração">{([['overview','Resumo'],['residents','Moradores'],['shops','Lojas'],['fairs','Feiras'],['categories','Categorias'],['settings','Configurações'],['reports','Denúncias']] as const).map(([key,label])=><button type="button" key={key} className={adminTab===key?'selected':''} onClick={()=>setAdminTab(key)}>{label}{key==='reports'&&reports.filter(r=>r.status==='open').length>0?' ('+reports.filter(r=>r.status==='open').length+')':''}</button>)}</nav>
        {adminTab==='overview'&&<div className="admin-stats"><div><strong>{adminData.stats.residents}</strong><span>Moradores ativos</span></div><div><strong>{adminData.stats.shops}</strong><span>Lojas ativas</span></div><div><strong>{adminData.stats.orders}</strong><span>Pedidos criados</span></div></div>}
        {adminTab==='settings'&&<PushComposer key={viewer.condominium_id}/>}
        {adminTab==='fairs'&&<AdminFairs condominiumId={viewer.condominium_id}/>}
        {adminTab==='residents'&&<AdminDirectory key={viewer.condominium_id+'-'+adminData.towers.join('|')} kind="users" condominiumId={viewer.condominium_id} towers={adminData.towers}
          onChanged={()=>{void loadAdmin().catch(fail);void loadHome().catch(fail);}}/>}
        {adminTab==='shops'&&<AdminDirectory kind="shops" condominiumId={viewer.condominium_id} towers={adminData.towers}
          onChanged={()=>{void loadAdmin().catch(fail);void loadHome().catch(fail);}}/>}
        {adminTab==='settings'&&<section className="admin-section white-panel">
          <h2><LayoutGrid size={20}/> Torres do condomínio</h2>
          <p className="muted">Defina como os moradores identificam as torres. Letras: A até AD. Números: 1 até 30. A alteração por posição mantém os moradores em sua torre correspondente.</p>
          <form className="form-stack tower-settings" onSubmit={saveTowers}>
            <div className="field-grid">
              <label>Identificação<select value={towerScheme} onChange={event=>setTowerScheme(event.target.value as TowerScheme)}>
                <option value="letters">Letras (A, B, C...)</option>
                <option value="numbers">Números (1, 2, 3...)</option>
              </select></label>
              <label>Quantidade de torres<input type="number" min="1" max="30" required
                value={towerCount} onChange={event=>setTowerCount(Number(event.target.value))}/></label>
            </div>
            <p className="muted tower-preview">Prévia: {Number.isInteger(towerCount)&&towerCount>=1&&towerCount<=30?
              towerLabels(towerScheme,towerCount).join(' · '):'Informe de 1 a 30 torres.'}</p>
            <small>Se houver moradores em torres que seriam removidas, a alteração será bloqueada. Cadastros existentes são ajustados quando a numeração muda para letras, e vice-versa.</small>
            <button type="submit" className="outline-button" disabled={busy||towerCount<1||towerCount>30||!Number.isInteger(towerCount)}>
              Salvar configuração das torres</button>
          </form>
        </section>}
        {adminTab==='categories'&&<section className="admin-section white-panel">
          <h2><LayoutGrid size={20}/> Categorias do condomínio</h2>
          <p className="muted">Toque em qualquer categoria para mostrar ou ocultar na Home, na busca e na seleção de produtos. As alterações são aplicadas a todo o condomínio.</p>
          <div className="admin-category-toggle-grid" role="group" aria-label="Ativar ou desativar categorias">
            {adminData.categories.map(c=><button type="button" key={c.id}
              className={'admin-category-toggle'+(c.is_active?' is-active':'')}
              aria-pressed={!!c.is_active}
              aria-label={(c.is_active?'Desativar ':'Ativar ')+c.name}
              disabled={busy} onClick={()=>toggleOptionalCategory(c)}>
              <span className="admin-category-symbol"><CategorySymbol name={c.name} icon={c.icon}/></span>
              <span className="admin-category-details"><strong>{c.name}</strong><small>{c.is_active?'Visível no condomínio':'Oculta para moradores'}</small></span>
              <span className="admin-category-indicator" aria-hidden="true"><span/></span>
            </button>)}
          </div>
          <h3 style={{margin:'20px 0 10px'}}>Adicionar categoria personalizada</h3>
          <form className="admin-category-form" onSubmit={createCategory}>
            <input required minLength={2} maxLength={60} value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Nome da nova categoria"/>
            <select value={categoryIcon} onChange={e=>setCategoryIcon(e.target.value)} aria-label="Ícone">
              <option value="cake-slice">Bolos</option><option value="sandwich">Alimentos</option>
              <option value="coffee">Bebidas</option><option value="pizza">Lanches</option>
              <option value="ice-cream-cone">Sobremesas</option><option value="shopping-basket">Mercadinho</option>
              <option value="sparkles">Beleza</option><option value="heart-pulse">Saúde</option>
              <option value="house">Casa</option><option value="smartphone">Eletrônicos</option>
              <option value="gift">Presentes</option><option value="shopping-bag">Outros</option>
              <option value="wrench">Serviços</option><option value="shirt">Moda</option>
            </select>
            <button className="outline-button" disabled={busy} type="submit"><Plus size={16}/>Adicionar</button>
          </form>
        </section>}
                        {adminTab==='reports'&&<section className="admin-section white-panel">
          <h2><ShieldCheck size={20}/> Denúncias de conteúdo
            {reportStatus==='open'&&reportTotal>0&&<span className="review-pending-counter">{reportTotal}</span>}</h2>
          <label>Situação<select value={reportStatus} onChange={e=>{setReportStatus(e.target.value);setReportPage(0);}}><option value="open">Pendentes</option><option value="resolved">Resolvidas</option><option value="all">Todas</option></select></label>
          <p className="muted">{reportTotal} denúncias · página {reportPage+1} de {reportPages}</p>
          {reports.length===0?<p className="muted">Nenhuma denúncia encontrada.</p>:
            <div className="content-report-list">
              {reports.map(r=><article className="content-report" key={r.id}>
                <strong>{r.target_type==='shop'?'Loja':'Produto'}: {r.target_name??'Indisponível'}</strong>
                <small>{r.reason==='image'?'Imagem imprópria':r.reason==='language'?'Linguagem ofensiva':r.reason==='inappropriate'?'Conteúdo inadequado':'Outro motivo'}</small>
                {r.details&&<p>{r.details}</p>}
                {r.status==='open'&&<div className="moderation-actions">
                  <button className="outline-button" disabled={busy} onClick={()=>resolveReport(r.id,'dismiss')}>Dispensar</button>
                  {r.target_type==='product'&&<button className="outline-button" disabled={busy} onClick={()=>resolveReport(r.id,'hide_product')}>Ocultar produto</button>}
                  <button className="danger-text" disabled={busy} onClick={()=>resolveReport(r.id,'suspend_shop')}>Suspender loja</button>
                </div>}
              </article>)}
            </div>}
          {reportPages>1&&<div className="inline-actions"><button type="button" className="outline-button" disabled={reportPage===0} onClick={()=>setReportPage(p=>p-1)}>Anterior</button><span>{reportPage+1} / {reportPages}</span><button type="button" className="outline-button" disabled={reportPage>=reportPages-1} onClick={()=>setReportPage(p=>p+1)}>Próxima</button></div>}
          {reports.some(r=>r.status==='resolved'&&r.target_type==='product'&&r.product_blocked)&&
            <div className="blocked-products">
              <h3>Produtos bloqueados</h3>
              {reports.filter(r=>r.status==='resolved'&&r.target_type==='product'&&r.product_blocked).map(r=>
                <div className="content-report" key={'blocked-'+r.id}>
                  <strong>{r.target_name??'Produto'}</strong>
                  <button type="button" className="outline-button" disabled={busy}
                    onClick={()=>unblockProduct(r.target_id)}>Permitir revisão do produto</button>
                </div>)}
            </div>}
        </section>}
{adminTab==='settings'&&<section className="admin-section white-panel">
  <h2><ShieldCheck size={20}/> Código do condomínio</h2>
  <p>Você escolhe o código. Quem o informar pode entrar após confirmar o e-mail.</p>
  <form className="form-stack" onSubmit={saveInvite}>
    <label>Novo código<input required minLength={10} maxLength={40}
      pattern="[A-Za-z0-9-]+" value={customCode} placeholder="Ex.: JARDIM-CAJU-2026"
      onChange={e=>setCustomCode(e.target.value)}/></label>
    <button className="outline-button" disabled={busy} type="submit">Salvar código</button>
  </form>
  {invite&&<div className="invite-code"><code>{invite}</code>
    <button onClick={()=>navigator.clipboard.writeText(invite).then(()=>notify('Código copiado.')).catch(fail)}>Copiar</button></div>}
  <small>O código anterior deixa de funcionar quando você salva outro. Compartilhe somente com moradores.</small>
</section>}
        </>:<Empty title="Carregando administração" subtitle="Confira sua conexão e tente novamente." action="Recarregar" onAction={()=>loadAdmin().catch(fail)}/>}
      </>}
      {reopenWhatsAppUrl&&<div className="share-fallback-overlay" role="presentation"
        onClick={()=>setReopenWhatsAppUrl(null)}>
        <section className="share-fallback-dialog" role="dialog" aria-modal="true"
          aria-label="Abrir conversa do pedido" onClick={event=>event.stopPropagation()}>
          <div className="share-fallback-heading"><div><h2>Abrir conversa do pedido</h2>
            <p>Seu pedido continua registrado no Elevadoor.</p></div>
            <button type="button" aria-label="Fechar opções do WhatsApp" onClick={()=>setReopenWhatsAppUrl(null)}><X size={19}/></button>
          </div>
          <div className="share-fallback-actions">
            <a href={orderWhatsAppLink(reopenWhatsAppUrl)} onClick={()=>setReopenWhatsAppUrl(null)}>
              <MessageCircle size={20}/> Enviar pedido</a>
            <a href={reopenWhatsAppUrl} target="_blank" rel="noopener noreferrer"
              onClick={()=>setReopenWhatsAppUrl(null)}>
              <Share2 size={20}/> Enviar pedido não abriu? Clique aqui</a>
          </div>
        </section>
      </div>}
      {shareFallback&&<div className="share-fallback-overlay" role="presentation"
        onClick={()=>setShareFallback(null)}>
        <section className="share-fallback-dialog" role="dialog" aria-modal="true" aria-label="Compartilhar loja"
          onClick={event=>event.stopPropagation()}>
          <div className="share-fallback-heading"><div><h2>Compartilhar loja</h2>
            <p>{shareFallback.name}</p></div>
            <button type="button" aria-label="Fechar opções de compartilhamento" onClick={()=>setShareFallback(null)}><X size={19}/></button>
          </div>
          {myShop&&myShop.status==='approved'&&shareFallback.shopId===myShop.id&&<div className="share-public-box">
            <div className="share-public-copy">
              <strong>{myShop.is_public?<><Globe size={14}/> Loja pública</>:<><Lock size={14}/> Loja privada</>}</strong>
              <small>{myShop.is_public
                ?'Qualquer pessoa com o link pode visualizar seus itens, mas somente moradores do condomínio podem comprar.'
                :'Somente moradores do condomínio podem acessar este link e comprar.'}</small>
            </div>
            <button type="button" disabled={busy}
              className={'share-public-toggle'+(myShop.is_public?' is-public':'')}
              onClick={()=>void toggleShopPublic()}>
              {myShop.is_public?'Tornar privada':'Tornar pública'}
            </button>
          </div>}
          <div className="share-social-grid">
            {[
              {label:'WhatsApp',key:'whatsapp',href:'https://wa.me/?text='+encodeURIComponent('Conheça esta loja no Elevadoor! '+shareFallback.link)},
              {label:'Facebook',key:'facebook',href:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareFallback.link)},
              {label:'X',key:'x',href:'https://twitter.com/intent/tweet?text='+encodeURIComponent('Conheça esta loja no Elevadoor!')+'&url='+encodeURIComponent(shareFallback.link)},
              {label:'Telegram',key:'telegram',href:'https://t.me/share/url?url='+encodeURIComponent(shareFallback.link)+'&text='+encodeURIComponent('Conheça esta loja!')},
              {label:'SMS',key:'sms',href:'sms:?body='+encodeURIComponent('Conheça esta loja! '+shareFallback.link)},
              {label:'E-mail',key:'email',href:'mailto:?subject='+encodeURIComponent('Conheça '+shareFallback.name)+'&body='+encodeURIComponent(shareFallback.link)},
            ].map(item=><a key={item.key} className="share-social-option" href={item.href}
              target={['sms','email'].includes(item.key)?undefined:'_blank'} rel="noopener noreferrer"
              onClick={()=>setShareFallback(null)}>
              <span className={'share-social-icon '+item.key}>{item.key==='whatsapp'?<MessageCircle/>:item.key==='facebook'?'f':item.key==='x'?'X':item.key==='telegram'?<Share2/>:item.key==='sms'?<MessageCircle/>:<FileText/>}</span>
              <span>{item.label}</span>
            </a>)}
            <button type="button" className="share-social-option" onClick={async()=>{
              if(navigator.share){try{await navigator.share({title:shareFallback.name,url:shareFallback.link});setShareFallback(null);}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))fail(e);}}
              else {await copyShopLink(shareFallback.link);notify('Link copiado. Cole no Instagram para compartilhar.');}
            }}><span className="share-social-icon instagram"><Share2/></span><span>Instagram</span></button>
            <button type="button" className="share-social-option" onClick={()=>copyShopLink(shareFallback.link)}>
              <span className="share-social-icon copy"><Share2/></span><span>Copiar link</span>
            </button>
            <button type="button" className="share-social-option" onClick={async()=>{
              if(navigator.share){try{await navigator.share({title:shareFallback.name,url:shareFallback.link});setShareFallback(null);}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))fail(e);}}
              else await copyShopLink(shareFallback.link);
            }}><span className="share-social-icon more"><Share2/></span><span>Mais</span></button>
          </div>
        </section>
      </div>}
      {reportTarget&&<div className="report-overlay" role="presentation" onClick={()=>setReportTarget(null)}>
        <section className="report-dialog" role="dialog" aria-modal="true" aria-label="Denunciar conteúdo" onClick={e=>e.stopPropagation()}>
          <button className="report-close" aria-label="Fechar denúncia" onClick={()=>setReportTarget(null)}><X size={21}/></button>
          <h2>Denunciar conteúdo</h2><p>{reportTarget.name}</p>
          <form className="form-stack" onSubmit={sendReport}>
            <label>Motivo<select value={reportReason} onChange={e=>setReportReason(e.target.value as typeof reportReason)}>
              <option value="image">Imagem imprópria</option>
              <option value="language">Palavras ofensivas</option>
              <option value="inappropriate">Conteúdo inadequado</option>
              <option value="other">Outro motivo</option>
            </select></label>
            <label>Detalhes (opcional)<textarea rows={3} maxLength={250} value={reportDetails}
              onChange={e=>setReportDetails(e.target.value)} placeholder="O que está errado?"/></label>
            <button className="primary-button" type="submit" disabled={busy}>Enviar denúncia</button>
          </form>
        </section>
      </div>}
    </main>

    {cropRequest&&<ImageCropper file={cropRequest.file} kind={cropRequest.kind}
      onCancel={()=>setCropRequest(null)}
      onApply={cropped=>{const kind=cropRequest.kind;setCropRequest(null);void upload(cropped,kind as 'product'|'cover'|'logo'|'avatar');}}/>}

    {cartCount>0&&view!=='cart'&&view!=='success'&&<button className="floating-cart" onClick={()=>go('cart')}><ShoppingBag size={19}/><span>{cartCount} {cartCount===1?'item':'itens'}</span><strong>{money(cartTotal)}</strong><ArrowRight size={18}/></button>}
    <nav className="bottom-nav" aria-label="Navegação principal">{bottomNav.map(([target,Icon,label])=><button key={target} className={view===target?'active':''} onClick={()=>go(target)}><Icon size={22} strokeWidth={view===target?2.4:1.8}/><span>{label}</span></button>)}</nav>
  </div>;
}
