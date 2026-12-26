'use client';

import {useState} from 'react';
import {ArrowRight,Clock3,Globe,ShieldCheck,ShoppingBag,ShoppingBasket,Store,Truck,X} from 'lucide-react';
import {RoundedStars} from '@/components/RoundedStars';
import type {OptionGroup} from '@/lib/orders';

export type PublicShopProduct={
  id:string;shop_id:string;category_id:string;name:string;description:string;
  price_cents:number;promo_price_cents:number|null;image_url:string|null;
  stock:number|null;visibility:'available'|'unavailable'|'hidden';
  lead_time?:string;option_groups?:OptionGroup[];
};

export type PublicShopPayload={
  condominium:{name:string;slug:string};
  shop:{
    id:string;name:string;slug:string;description:string;
    cover_image:string|null;logo_image:string|null;
    is_open:boolean;is_public:boolean;
    delivery_enabled:boolean;pickup_enabled:boolean;delivery_fee_cents:number;
    payment_methods:string[];lead_time:string;pickup_instructions:string;
  };
  products:PublicShopProduct[];
  reviews:{
    summary:{average:number|null;count:number};
    reviews:{id:string;rating:number;description:string;created_at:string}[];
  };
};

const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const price=(p:PublicShopProduct)=>p.promo_price_cents??p.price_cents;

export function PublicShopView({
  data,onLogin,onRegister,
}:{
  data:PublicShopPayload;
  onLogin:()=>void;
  onRegister:()=>void;
}){
  const [inspecting,setInspecting]=useState<PublicShopProduct|null>(null);
  const {shop,condominium,products,reviews}=data;
  const offers=products.filter(
    p=>p.visibility==='available'&&p.promo_price_cents!=null&&p.promo_price_cents>0&&p.promo_price_cents<p.price_cents&&p.stock!==0
  );

  const renderCard=(p:PublicShopProduct)=>{
    const soldOut=p.stock===0;
    const closed=!shop.is_open;
    const unavailable=closed||soldOut||p.visibility==='unavailable';
    return (
      <article key={p.id} className={'product-card'+(unavailable?' is-unavailable':'')+(closed?' is-shop-closed':'')}>
        {unavailable&&<span className="unavailable-tag">{closed?'Loja fechada':soldOut?'Esgotado':'Indisponível'}</span>}
        <button type="button" className="product-open" onClick={()=>setInspecting(p)} aria-label={'Visualizar '+p.name}>
          <div className="product-card-media">
            <div className="product-photo">
              {p.image_url?<img src={p.image_url} alt={p.name} loading="lazy"/>:
                <div className="photo-placeholder"><ShoppingBasket size={34} strokeWidth={1.5}/><span>feito por vizinhos</span></div>}
            </div>
            {p.promo_price_cents!=null&&p.promo_price_cents<p.price_cents&&<span className="card-offer">Oferta</span>}
          </div>
          <div className="product-meta">
            <span className="product-name">{p.name}</span>
            <span className="muted ellipsis">{shop.name}</span>
            <div className="product-card-footer">
              <div className="product-prices">
                {p.promo_price_cents!=null&&p.promo_price_cents<p.price_cents&&<del>{money(p.price_cents)}</del>}
                <strong>{money(price(p))}</strong>
              </div>
            </div>
          </div>
        </button>
      </article>
    );
  };

  return (
    <div className="app-shell public-shop-shell">
      <header className="topbar public-shop-topbar">
        <div className="topbar-inner">
          <div className="brand-wordmark" aria-label="Elevadoor">elevadoor<span>.</span></div>
          <div className="public-shop-top-actions">
            <button type="button" className="outline-button" onClick={onLogin}>Sou morador · Entrar</button>
          </div>
        </div>
      </header>

      <main className="page-shell public-shop-main">
        <div className="public-shop-banner" role="status">
          <div className="public-shop-banner-copy">
            <strong><Globe size={15}/> Visualização pública · {condominium.name}</strong>
            <span>Você pode conhecer esta loja e seus itens. Compras são exclusivas para moradores do condomínio.</span>
          </div>
          <div className="public-shop-banner-actions">
            <button type="button" className="primary-button" onClick={onLogin}>Entrar <ArrowRight size={16}/></button>
            <button type="button" className="outline-button" onClick={onRegister}>Criar conta</button>
          </div>
        </div>

        <div className={'shop-cover'+(!shop.is_open?' is-shop-closed':'')}>
          {shop.cover_image?<img src={shop.cover_image} alt={'Capa '+shop.name}/>:<div className="shop-cover-fallback"><Store size={62}/></div>}
        </div>
        <div className={'shop-profile-photo'+(!shop.is_open?' is-shop-closed':'')}>
          <div className="shop-logo">{shop.logo_image?<img src={shop.logo_image} alt={'Foto da loja '+shop.name}/>:<Store size={27}/>}</div>
        </div>

        <div className="shop-head">
          <div>
            <h1>{shop.name}</h1>
            <p>{shop.description}</p>
          </div>
          <div className="shop-actions">
            <span className={'pill pill-'+(shop.is_open?'green':'neutral')}>{shop.is_open?'Aceitando pedidos':'Fechada'}</span>
          </div>
        </div>

        <div className="shop-rating" aria-label="Avaliação da loja">
          {reviews.summary.count?<>
            <RoundedStars value={reviews.summary.average??0} size={22}/>
            <strong>{(reviews.summary.average??0).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})} de 5</strong>
            <span>({reviews.summary.count} {reviews.summary.count===1?'avaliação':'avaliações'})</span>
          </>:<><RoundedStars value={0} size={22}/><span>Sem avaliação</span></>}
        </div>

        <div className="shop-benefits">
          <span><Truck size={17}/> {shop.delivery_enabled?'Entrega disponível':'Sem entrega'}</span>
          {shop.pickup_enabled&&<span><ShoppingBag size={17}/> Retirada</span>}
          {shop.lead_time&&<span><Clock3 size={17}/> {shop.lead_time}</span>}
        </div>

        {!shop.is_open&&<p className="shop-closed-notice" role="status">Loja fechada no momento. Os produtos estão disponíveis apenas para consulta.</p>}

        {offers.length>0&&<>
          <div className="section-heading"><h2>Ofertas</h2></div>
          <div className="shop-offers-scroll" role="region" aria-label="Ofertas da loja" tabIndex={0}>
            {offers.map(p=><div className="shop-offer-item" key={p.id}>{renderCard(p)}</div>)}
          </div>
        </>}

        <div className="section-heading"><h2>Produtos da loja</h2></div>
        {products.length?<div className="product-grid">{products.map(renderCard)}</div>:
          <div className="empty-state"><h3>Loja sem produtos no momento</h3><p>Em breve, novidades por aqui.</p></div>}

        <section className="shop-reviews-section">
          <div className="section-heading"><h2>Avaliações dos moradores</h2></div>
          {reviews.reviews.length?<div className="public-reviews-list">
            {reviews.reviews.map(review=><article key={review.id} className="public-review-card">
              <div className="review-card-header">
                <RoundedStars value={review.rating} size={19}/>
                <small>{new Date(review.created_at).toLocaleDateString('pt-BR')}</small>
              </div>
              <p>{review.description}</p>
              <small>Compra verificada · Morador do condomínio</small>
            </article>)}
          </div>:<div className="shop-reviews-empty">
            <RoundedStars value={0} size={24}/>
            <strong>Sem avaliação</strong>
            <span>As avaliações dos moradores aparecerão aqui.</span>
          </div>}
        </section>

        <footer className="public-shop-footer">
          <p><ShieldCheck size={15}/> Somente moradores do <strong>{condominium.name}</strong> podem fazer pedidos nesta loja.</p>
          <button type="button" className="outline-button" onClick={onLogin}>Sou morador · Entrar para comprar</button>
        </footer>
      </main>

      {inspecting&&<div className="share-fallback-overlay" role="presentation" onClick={()=>setInspecting(null)}>
        <section className="public-product-modal" role="dialog" aria-modal="true" aria-label={inspecting.name}
          onClick={e=>e.stopPropagation()}>
          <div className="public-product-modal-head">
            <h2>{inspecting.name}</h2>
            <button type="button" aria-label="Fechar detalhes" onClick={()=>setInspecting(null)}><X size={19}/></button>
          </div>
          <div className="product-photo product-photo-lg">
            {inspecting.image_url?<img src={inspecting.image_url} alt={inspecting.name}/>:
              <div className="photo-placeholder"><ShoppingBasket size={46} strokeWidth={1.5}/><span>feito por vizinhos</span></div>}
          </div>
          <div className="public-product-modal-body">
            <div className="product-prices" style={{flexDirection:'row',alignItems:'baseline',gap:10}}>
              {inspecting.promo_price_cents!=null&&inspecting.promo_price_cents<inspecting.price_cents&&<del>{money(inspecting.price_cents)}</del>}
              <strong style={{fontSize:22}}>{money(price(inspecting))}</strong>
            </div>
            {inspecting.description&&<p className="muted">{inspecting.description}</p>}
            {inspecting.lead_time&&<p className="muted" style={{display:'flex',alignItems:'center',gap:6}}><Clock3 size={15}/> {inspecting.lead_time}</p>}
            {!!inspecting.option_groups?.length&&<div className="public-product-options">
              {inspecting.option_groups.map(group=><div key={group.id} className="public-option-group">
                <strong>{group.name}</strong>
                <ul>
                  {group.options.filter(o=>o.available!==false).map(o=><li key={o.id}>
                    <span>{o.name}</span>
                    {o.price_cents>0&&<small>+{money(o.price_cents)}</small>}
                  </li>)}
                </ul>
              </div>)}
            </div>}
            <div className="public-product-readonly-note">
              <ShieldCheck size={16}/>
              <span>Modo somente visualização. Somente moradores do <strong>{condominium.name}</strong> podem comprar.</span>
            </div>
            <button type="button" className="primary-button" onClick={()=>{setInspecting(null);onLogin();}}>
              Sou morador · Entrar para comprar <ArrowRight size={17}/>
            </button>
          </div>
        </section>
      </div>}
    </div>
  );
}
