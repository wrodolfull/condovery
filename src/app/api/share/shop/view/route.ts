import {NextRequest,NextResponse} from 'next/server';
import {query} from '@/lib/db';
import {buyerAvailableStockSQL} from '@/lib/pending-stock';
import {tenantForRequest} from '@/lib/tenant-host';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const valid=/^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export async function GET(req:NextRequest){
  const slug=req.nextUrl.searchParams.get('slug')||'';
  const condo=req.nextUrl.searchParams.get('condominio')||'';
  if(slug.length>80||!valid.test(slug))return NextResponse.json({error:'Loja não encontrada.'},{status:404});
  if(condo&&(condo.length>80||!valid.test(condo)))return NextResponse.json({error:'Loja não encontrada.'},{status:404});

  let tenant:Awaited<ReturnType<typeof tenantForRequest>>;
  try{tenant=await tenantForRequest(req);}catch{return NextResponse.json({error:'Loja não encontrada.'},{status:404});}

  const params:string[]=[slug];
  let scope='';
  if(tenant){params.push(tenant.id);scope+=' AND s.condominium_id=$'+params.length;}
  if(condo){params.push(condo);scope+=' AND c.slug=$'+params.length;}

  const found=await query<{
    id:string;condominium_id:string;condominium_name:string;condominium_slug:string;
    name:string;slug:string;description:string;cover_image:string|null;logo_image:string|null;
    is_open:boolean;is_public:boolean;delivery_enabled:boolean;pickup_enabled:boolean;
    delivery_fee_cents:number;payment_methods:string[];lead_time:string;pickup_instructions:string;
  }>(
    "SELECT s.id,s.condominium_id,c.name AS condominium_name,c.slug AS condominium_slug,"+
    "s.name,s.slug,s.description,s.cover_image,s.logo_image,s.is_open,s.is_public,"+
    "s.delivery_enabled,s.pickup_enabled,s.delivery_fee_cents,s.payment_methods,s.lead_time,s.pickup_instructions "+
    "FROM shops s JOIN condominiums c ON c.id=s.condominium_id "+
    "WHERE s.slug=$1 AND s.status='approved' AND s.is_public=true AND c.is_active=true"+scope+" LIMIT 1",
    params
  );

  if(!found.rowCount)return NextResponse.json({error:'Loja não encontrada.'},{status:404});
  const row=found.rows[0];

  const [products,totals,reviews]=await Promise.all([
    query(
      "SELECT p.id,p.shop_id,p.category_id,p.name,p.description,p.price_cents,p.promo_price_cents,p.image_url,"+
      buyerAvailableStockSQL+",p.visibility,p.lead_time,p.option_groups "+
      "FROM products p WHERE p.shop_id=$1 AND p.condominium_id=$2 AND p.visibility<>'hidden' AND p.deleted_at IS NULL "+
      "AND EXISTS (SELECT 1 FROM categories c WHERE c.id=p.category_id AND c.condominium_id=p.condominium_id AND c.is_active=true) "+
      "ORDER BY p.created_at DESC",
      [row.id,row.condominium_id]
    ),
    query<{average:number|null;count:number}>(
      "SELECT ROUND(AVG(rating)::numeric,1)::float AS average,COUNT(*)::int AS count "+
      "FROM shop_reviews WHERE condominium_id=$1 AND shop_id=$2 AND status='approved'",
      [row.condominium_id,row.id]
    ),
    query<{id:string;rating:number;description:string;created_at:string}>(
      "SELECT id,rating,description,created_at FROM shop_reviews "+
      "WHERE condominium_id=$1 AND shop_id=$2 AND status='approved' ORDER BY created_at DESC LIMIT 30",
      [row.condominium_id,row.id]
    ),
  ]);

  return NextResponse.json({
    condominium:{name:row.condominium_name,slug:row.condominium_slug},
    shop:{
      id:row.id,name:row.name,slug:row.slug,description:row.description,
      cover_image:row.cover_image,logo_image:row.logo_image,
      is_open:row.is_open,is_public:row.is_public,
      delivery_enabled:row.delivery_enabled,pickup_enabled:row.pickup_enabled,
      delivery_fee_cents:row.delivery_fee_cents,payment_methods:row.payment_methods,
      lead_time:row.lead_time,pickup_instructions:row.pickup_instructions,
    },
    products:products.rows,
    reviews:{
      summary:{average:totals.rows[0]?.average??null,count:totals.rows[0]?.count??0},
      reviews:reviews.rows,
    },
  },{headers:{'Cache-Control':'public, s-maxage=30','Vary':'Host'}});
}
