import {createHash,randomBytes} from 'node:crypto';
import {advertiserReport,reportRange} from '@/server/advertiser-report';
import {buildAdvertiserPdf} from '@/server/advertiser-report-pdf';
import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {query,transaction} from '@/lib/db';
import {bad} from '@/lib/api-error';
import {sessionCredential,type Viewer} from '@/lib/auth';

type Args={req:NextRequest;method:string;path:string;parts:string[];u:Viewer};
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const imagePattern=/^\/api\/media\/([0-9a-f-]{36})$/i;
const campaignSchema=z.object({
  condominium_id:z.string().uuid(),
  merchant_name:z.string().trim().min(2).max(100),
  headline:z.string().trim().min(2).max(140),
  description:z.string().trim().max(400),
  location:z.string().trim().min(2).max(120),
  image_url:z.string().regex(imagePattern,'Envie a imagem pelo upload.'),
  destination_url:z.string().url().max(2000).refine(v=>v.startsWith('https://'),'Use link HTTPS.'),
  starts_at:z.string().datetime({offset:true}),
  expires_at:z.string().datetime({offset:true}),
  enabled:z.boolean().default(false),
  contract_amount_cents:z.number().int().min(0).max(2147483647).default(0),
  billing_status:z.enum(['pending','invoiced','paid']).default('pending'),
  commercial_partner:z.string().trim().max(120).default('')
});
type CampaignInput=z.infer<typeof campaignSchema>;
const respond=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const read=(req:NextRequest)=>req.json().catch(()=>bad('JSON inválido.'));
function superadmin(u:Viewer){if(!u.is_superadmin||u.status!=='approved')bad('Acesso exclusivo do superadmin.',403);}
async function verifyImage(image:string,tenantId:string){
  const mediaId=imagePattern.exec(image)?.[1];
  if(!mediaId)bad('Envie a imagem pelo upload.');
  const found=await query(
    "SELECT id FROM media_assets WHERE id=$1 AND condominium_id=$2 AND shop_id IS NULL AND user_id IS NULL AND (storage_key IS NULL OR storage_key LIKE ($2::text || '/ads/%'))",
    [mediaId,tenantId]
  );
  if(!found.rowCount)bad('A imagem não pertence a este condomínio.',403);
}
async function validateCampaign(input:CampaignInput){
  if(new Date(input.expires_at)<=new Date(input.starts_at))bad('A expiração deve ser posterior ao início.');
  const condo=await query('SELECT id FROM condominiums WHERE id=$1 AND is_active=true',[input.condominium_id]);
  if(!condo.rowCount)bad('Condomínio inválido.');
}
async function recordMetric(req:NextRequest,u:Viewer,id:string,kind:'impression'|'click'){
  if(u.status!=='approved')bad('Conta indisponível.',403);
  // Web uses an HttpOnly cookie; the native app uses a scoped bearer session.
  // Both credentials are authenticated by viewer(req) before reaching this handler.
  const token=sessionCredential(req)?.token ?? '';
  if(!token)bad('Sessão inválida.',401);
  const day=new Date().toISOString().slice(0,10);
  // Hash a high-entropy cookie with day; no raw cookie or user identifier is stored.
  const viewerHash=createHash('sha256').update(day+':'+token).digest('hex');
  await transaction(async tx=>{
    const allowed=await tx.query(
      'SELECT a.id FROM advertising_campaigns a JOIN ads_settings s ON s.id=true AND s.enabled=true WHERE a.id=$1 AND a.condominium_id=$2 AND a.enabled=true AND a.starts_at<=now() AND a.expires_at>now()',
      [id,u.condominium_id]);
    if(!allowed.rowCount)bad('Anúncio indisponível.',404);
    const event=await tx.query(
      'INSERT INTO ad_metric_dedupe(campaign_id,day,event_type,viewer_hash) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING campaign_id',
      [id,day,kind,viewerHash]);
    if(event.rowCount){
      await tx.query(
        'INSERT INTO ad_metric_daily(campaign_id,day,impressions,clicks) VALUES($1,$2,$3,$4) '+
        'ON CONFLICT(campaign_id,day) DO UPDATE SET impressions=ad_metric_daily.impressions+EXCLUDED.impressions,clicks=ad_metric_daily.clicks+EXCLUDED.clicks',
        [id,day,kind==='impression'?1:0,kind==='click'?1:0]);
    }
  });
  return respond({ok:true});
}
export async function handleAdsApi({req,method,path,parts,u}:Args):Promise<NextResponse|null>{
  if(path==='ads'&&method==='GET'){
    const result=await query(
      "SELECT a.id,a.merchant_name,a.headline,a.description,a.location,a.image_url,a.destination_url FROM advertising_campaigns a JOIN ads_settings s ON s.id=true AND s.enabled=true WHERE a.condominium_id=$1 AND a.enabled=true AND a.starts_at<=now() AND a.expires_at>now() ORDER BY a.created_at DESC LIMIT 20",
      [u.condominium_id]);
    return respond({campaigns:result.rows});
  }
  if(parts[0]==='ads'&&parts.length===3&&method==='POST'&&['impression','click'].includes(parts[2])){
    if(!idPattern.test(parts[1]))bad('Anúncio inválido.');
    return recordMetric(req,u,parts[1],parts[2] as 'impression'|'click');
  }
  if(!path.startsWith('platform/ads'))return null;
  superadmin(u);
  if(parts[0]==='platform'&&parts[1]==='ads'&&idPattern.test(parts[2]||'')&&parts[3]==='report'){
    const campaignId=parts[2];
    if(parts.length===4&&method==='GET'){
      return respond(await advertiserReport(campaignId,reportRange(req.nextUrl.searchParams.get('range'))));
    }
    if(parts.length===5&&parts[4]==='pdf'&&method==='GET'){
      const report=await advertiserReport(campaignId,reportRange(req.nextUrl.searchParams.get('range')));
      const bytes=new Uint8Array(buildAdvertiserPdf(report));
      return new NextResponse(bytes,{headers:{
        'Content-Type':'application/pdf',
        'Content-Disposition':'attachment; filename="elevadoor-ads-'+campaignId.slice(0,8)+'.pdf"',
        'Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff'
      }});
    }
    if(parts.length===5&&parts[4]==='shares'&&method==='GET'){
      const found=await query('SELECT id FROM advertising_campaigns WHERE id=$1',[campaignId]);
      if(!found.rowCount)bad('Campanha não encontrada.',404);
      const links=await query(
        'SELECT id,created_at,expires_at,revoked_at FROM ad_report_shares WHERE campaign_id=$1 ORDER BY created_at DESC LIMIT 30',
        [campaignId]);
      return respond({shares:links.rows});
    }
    if(parts.length===5&&parts[4]==='shares'&&method==='POST'){
      const input=z.object({days:z.union([z.literal(7),z.literal(30),z.literal(90)])}).strict().parse(await read(req));
      const token=randomBytes(32).toString('hex');
      const digest=createHash('sha256').update(token).digest('hex');
      const share=await transaction(async tx=>{
        // Serialize link creation per campaign to enforce the active-link limit.
        const found=await tx.query('SELECT id FROM advertising_campaigns WHERE id=$1 FOR UPDATE',[campaignId]);
        if(!found.rowCount)bad('Campanha não encontrada.',404);
        const active=await tx.query<{count:number}>(
          'SELECT count(*)::int AS count FROM ad_report_shares WHERE campaign_id=$1 AND expires_at>now() AND revoked_at IS NULL',
          [campaignId]);
        if(active.rows[0]?.count>=5)bad('Revogue um link ativo antes de criar outro.',409);
        const created=await tx.query(
          "INSERT INTO ad_report_shares(campaign_id,token_hash,expires_at) VALUES($1,$2,now()+($3::int*interval '1 day')) RETURNING id,expires_at",
          [campaignId,digest,input.days]);
        return created.rows[0];
      });
      return respond({id:share.id,token,expires_at:share.expires_at},201);
    }
    if(parts.length===6&&parts[4]==='shares'&&idPattern.test(parts[5])&&method==='DELETE'){
      const share=await query(
        'UPDATE ad_report_shares SET revoked_at=now() WHERE id=$1 AND campaign_id=$2 AND revoked_at IS NULL RETURNING id',
        [parts[5],campaignId]);
      if(!share.rowCount)bad('Link não encontrado ou já revogado.',404);
      return respond({ok:true});
    }
    bad('Rota não encontrada.',404);
  }
  if(path==='platform/ads'&&method==='GET'){
    const page=Math.min(10000,Math.max(0,Number(req.nextUrl.searchParams.get('page')||0)));
    if(!Number.isInteger(page))bad('Página inválida.');
    const condominium=req.nextUrl.searchParams.get('condominium')||'all';
    if(condominium!=='all'&&!idPattern.test(condominium))bad('Condomínio inválido.');
    const billing=req.nextUrl.searchParams.get('billing')||'all';
    if(!['all','pending','invoiced','paid'].includes(billing))bad('Filtro inválido.');
    const status=req.nextUrl.searchParams.get('status')||'all';
    if(!['all','active','paused','scheduled','expired'].includes(status))bad('Filtro inválido.');
    const where=" WHERE ($1='all' OR a.condominium_id=$1::uuid) AND ($2='all' OR a.billing_status=$2) "+
      "AND ($3='all' OR ($3='active' AND a.enabled AND a.starts_at<=now() AND a.expires_at>now()) "+
      "OR ($3='paused' AND NOT a.enabled) OR ($3='scheduled' AND a.enabled AND a.starts_at>now()) "+
      "OR ($3='expired' AND a.expires_at<=now()))";
    const args=[condominium,billing,status];
    // Avoid casting the sentinel 'all' to uuid, which fails in PostgreSQL.
    const safeWhere=where.replace("a.condominium_id=$1::uuid","a.condominium_id=NULLIF($1,'all')::uuid");
    const [settings,count,campaigns]=await Promise.all([
      query('SELECT enabled FROM ads_settings WHERE id=true'),
      query<{total:number}>('SELECT count(*)::int AS total FROM advertising_campaigns a'+safeWhere,args),
      query("SELECT a.*,COALESCE(m.impressions,0)::int AS impressions,COALESCE(m.clicks,0)::int AS clicks "+
        "FROM advertising_campaigns a LEFT JOIN LATERAL (SELECT sum(impressions) AS impressions,sum(clicks) AS clicks FROM ad_metric_daily WHERE campaign_id=a.id) m ON true"+
        safeWhere+" ORDER BY a.created_at DESC,a.id DESC LIMIT 20 OFFSET $4",[...args,page*20])
    ]);
    const total=count.rows[0]?.total??0;
    return respond({enabled:settings.rows[0]?.enabled??false,campaigns:campaigns.rows,page,total,totalPages:Math.max(1,Math.ceil(total/20))});
  }
  if(path==='platform/ads/reports'&&method==='GET'){
    const [condominiums,partners,totals]=await Promise.all([
      query("SELECT a.condominium_id,c.name AS condominium_name,count(*)::int AS campaigns,sum(a.contract_amount_cents)::bigint AS contracted_cents,sum(CASE WHEN a.billing_status='paid' THEN a.contract_amount_cents ELSE 0 END)::bigint AS received_cents,sum(COALESCE(m.impressions,0))::bigint AS impressions,sum(COALESCE(m.clicks,0))::bigint AS clicks FROM advertising_campaigns a JOIN condominiums c ON c.id=a.condominium_id LEFT JOIN (SELECT campaign_id,sum(impressions) AS impressions,sum(clicks) AS clicks FROM ad_metric_daily GROUP BY campaign_id) m ON m.campaign_id=a.id GROUP BY a.condominium_id,c.name ORDER BY c.name"),
      query("SELECT commercial_partner,count(*)::int AS campaigns,sum(contract_amount_cents)::bigint AS contracted_cents,sum(CASE WHEN billing_status='paid' THEN contract_amount_cents ELSE 0 END)::bigint AS received_cents FROM advertising_campaigns WHERE commercial_partner<>'' GROUP BY commercial_partner ORDER BY commercial_partner"),
      query("SELECT count(*)::int AS campaigns,COALESCE(sum(contract_amount_cents),0)::bigint AS contracted_cents,COALESCE(sum(CASE WHEN billing_status='paid' THEN contract_amount_cents ELSE 0 END),0)::bigint AS received_cents FROM advertising_campaigns")
    ]);
    return respond({condominiums:condominiums.rows,partners:partners.rows,totals:totals.rows[0]});
  }
  if(path==='platform/ads/settings'&&method==='PATCH'){
    const b=z.object({enabled:z.boolean()}).strict().parse(await read(req));
    await query('UPDATE ads_settings SET enabled=$1,updated_at=now() WHERE id=true',[b.enabled]);
    return respond({ok:true});
  }
  if(path==='platform/ads'&&method==='POST'){
    const b=campaignSchema.strict().parse(await read(req));
    await validateCampaign(b);await verifyImage(b.image_url,b.condominium_id);
    const result=await query(
      'INSERT INTO advertising_campaigns(condominium_id,merchant_name,headline,description,location,image_url,destination_url,starts_at,expires_at,enabled,contract_amount_cents,billing_status,commercial_partner) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id',
      [b.condominium_id,b.merchant_name,b.headline,b.description,b.location,b.image_url,b.destination_url,b.starts_at,b.expires_at,b.enabled,b.contract_amount_cents,b.billing_status,b.commercial_partner]);
    return respond({id:result.rows[0].id},201);
  }
  if(parts[0]==='platform'&&parts[1]==='ads'&&parts.length===3&&idPattern.test(parts[2])){
    const id=parts[2];
    if(method==='PATCH'){
      const patch=campaignSchema.partial().strict().parse(await read(req));
      if(!Object.keys(patch).length)bad('Informe os campos para atualizar.');
      const found=await query('SELECT * FROM advertising_campaigns WHERE id=$1',[id]);
      if(!found.rowCount)bad('Anúncio não encontrado.',404);
      const current=found.rows[0];
      // Legacy external image URLs remain valid only when unchanged.
      const merged={...current,...patch};
      const dates={
        ...merged,
        starts_at:new Date(String(merged.starts_at)).toISOString(),
        expires_at:new Date(String(merged.expires_at)).toISOString()
      };
      const image=String(merged.image_url??'');
      const parsed=campaignSchema.omit({image_url:true}).parse(dates);
      await validateCampaign({...parsed,image_url:image});
      if(imagePattern.test(image))await verifyImage(image,parsed.condominium_id);
      else if(image!==current.image_url)bad('Envie a imagem pelo upload.');
      const result=await query(
        'UPDATE advertising_campaigns SET condominium_id=$1,merchant_name=$2,headline=$3,description=$4,location=$5,image_url=$6,destination_url=$7,starts_at=$8,expires_at=$9,enabled=$10,contract_amount_cents=$11,billing_status=$12,commercial_partner=$13,updated_at=now() WHERE id=$14 RETURNING id',
        [parsed.condominium_id,parsed.merchant_name,parsed.headline,parsed.description,parsed.location,image,parsed.destination_url,parsed.starts_at,parsed.expires_at,parsed.enabled,parsed.contract_amount_cents,parsed.billing_status,parsed.commercial_partner,id]);
      if(!result.rowCount)bad('Anúncio não encontrado.',404);
      return respond({ok:true});
    }
    if(method==='DELETE'){
      const deleted=await query('DELETE FROM advertising_campaigns WHERE id=$1 RETURNING id',[id]);
      if(!deleted.rowCount)bad('Anúncio não encontrado.',404);
      return respond({ok:true});
    }
  }
  return null;
}
