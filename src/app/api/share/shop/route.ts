import {NextRequest,NextResponse} from 'next/server';
import {query} from '@/lib/db';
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
  const found=await query<{shop:string;condominium:string;condominium_slug:string;is_public:boolean}>(
    "SELECT s.name AS shop,c.name AS condominium,c.slug AS condominium_slug,COALESCE(s.is_public,false) AS is_public FROM shops s JOIN condominiums c ON c.id=s.condominium_id "+
    "WHERE s.slug=$1 AND s.status='approved' AND c.is_active=true"+scope+" LIMIT 1",params);
  if(!found.rowCount)return NextResponse.json({error:'Loja não encontrada.'},{status:404});
  return NextResponse.json(found.rows[0],{headers:{'Cache-Control':'public, s-maxage=60','Vary':'Host'}});
}
