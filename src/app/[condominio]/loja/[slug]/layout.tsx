import type {Metadata} from 'next';
import {query} from '@/lib/db';
import {shopSharePath} from '@/lib/shop-slug';

export const dynamic='force-dynamic';
const validSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
export async function generateMetadata({params}:{params:Promise<{condominio:string;slug:string}>}):Promise<Metadata>{
  const {condominio,slug}=await params;
  if(!validSlug.test(condominio)||condominio.length>80||!validSlug.test(slug)||slug.length>80)
    return {title:'Loja no Elevadoor'};
  try{
    const result=await query<{name:string;condominium:string;condominium_slug:string;logo_image:string|null}>(
      "SELECT s.name,c.name AS condominium,c.slug AS condominium_slug,s.logo_image FROM shops s "+
      "JOIN condominiums c ON c.id=s.condominium_id "+
      "WHERE s.slug=$1 AND c.slug=$2 AND s.status='approved' AND c.is_active=true LIMIT 1",
      [slug,condominio]
    );
    const shop=result.rows[0];if(!shop)return {title:'Loja no Elevadoor'};
    const title=shop.name+' | Elevadoor';
    const description='Conheça '+shop.name+', uma loja do condomínio '+shop.condominium+'. Entre na sua conta para ver produtos e ofertas.';
    const base=process.env.APP_URL||'http://localhost:3000';
    const url=new URL(shopSharePath(slug,shop.condominium_slug),base).toString();
    const image=shop.logo_image?.startsWith('/api/media/')
      ? new URL('/api/share/shop/image?slug='+encodeURIComponent(slug)+'&condominio='+encodeURIComponent(shop.condominium_slug),base).toString()
      : undefined;
    return {
      title,description,
      openGraph:{title,description,type:'website',url,images:image?[{url:image,alt:'Logo da loja '+shop.name}]:[]},
      twitter:{card:image?'summary_large_image':'summary',title,description,images:image?[image]:[]}
    };
  }catch{return {title:'Loja no Elevadoor'};}
}
export default function CondoShopLayout({children}:{children:React.ReactNode}){return children;}
