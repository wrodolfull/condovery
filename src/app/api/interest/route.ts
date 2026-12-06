import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {createHmac} from 'node:crypto';
import {query} from '@/lib/db';
import {ApiError} from '@/lib/api-error';
import {protectMutation} from '@/lib/request-protection';

export const runtime='nodejs';
const schema=z.object({
 name:z.string().trim().min(2).max(90),
 condominium:z.string().trim().min(2).max(140),
 contact:z.string().trim().min(6).max(180),
 role:z.enum(['sindico','administradora','morador','outro']),
 website:z.string().max(250).optional().default('')
}).strict();

export async function POST(req:NextRequest){
 try{
  protectMutation(req,'POST');
  const raw=await req.text();
  if(Buffer.byteLength(raw,'utf8')>4096)return NextResponse.json({error:'Dados muito grandes.'},{status:413});
  let payload:unknown;
  try{payload=JSON.parse(raw);}catch{return NextResponse.json({error:'JSON inválido.'},{status:400});}
  const parsed=schema.safeParse(payload);
  if(!parsed.success)return NextResponse.json({error:'Confira os dados informados.'},{status:400});
  if(parsed.data.website)return NextResponse.json({ok:true},{status:201});
  // Store only a keyed one-way IP digest for request throttling; never trust client-spoofable X-Forwarded-For.
  const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
   ||req.headers.get('cf-connecting-ip')?.trim()
   ||req.headers.get('x-real-ip')?.trim()
   ||'unknown';
  const secret=process.env.INTEREST_RATE_SALT||process.env.SESSION_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY||'elevadoor-dev-interest-key';
  const ipHash=createHmac('sha256',secret).update('interest:'+ip).digest('hex');
  const recent=await query<{count:string}>("SELECT count(*)::text AS count FROM marketing_leads WHERE ip_hash=$1 AND created_at>now()-interval '1 hour'",[ipHash]);
  if(Number(recent.rows[0]?.count||0)>=5)return NextResponse.json({error:'Muitas solicitações. Tente novamente mais tarde.'},{status:429});
  await query('INSERT INTO marketing_leads(name,condominium,contact,role,ip_hash) VALUES($1,$2,$3,$4,$5)',[
   parsed.data.name,parsed.data.condominium,parsed.data.contact,parsed.data.role,ipHash
  ]);
  return NextResponse.json({ok:true},{status:201,headers:{'Cache-Control':'no-store'}});
 }catch(error){
  if(error instanceof ApiError)return NextResponse.json({error:error.message},{status:error.status,headers:{'Cache-Control':'no-store'}});
  return NextResponse.json({error:'Não foi possível registrar seu interesse agora.'},{status:503});
 }
}
