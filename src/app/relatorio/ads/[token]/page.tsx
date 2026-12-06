import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {AdvertiserReportView} from '@/components/AdvertiserReportView';

export const metadata:Metadata={
  title:'Relatório de publicidade | Elevadoor ADS',
  description:'Resultados de campanha publicitária no Elevadoor.',
  robots:{index:false,follow:false,noarchive:true,nosnippet:true},
  other:{referrer:'no-referrer'}
};
export default async function PublicAdReport({params}:{params:Promise<{token:string}>}){
  const {token}=await params;
  if(!/^[a-f0-9]{64}$/i.test(token))notFound();
  return <AdvertiserReportView token={token}/>;
}
