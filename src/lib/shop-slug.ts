export function slugifyShopName(name:string):string{
  const value=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70).replace(/-+$/,'');
  return value||'loja';
}
export function shopSharePath(slug:string,condominiumSlug?:string|null):string{
  const cleanCondo=condominiumSlug?.trim();
  if(cleanCondo&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(cleanCondo)){
    return '/'+encodeURIComponent(cleanCondo)+'/loja/'+encodeURIComponent(slug);
  }
  return '/loja/'+encodeURIComponent(slug);
}
export function extractShopSlugFromPath(pathname:string):{condominiumSlug:string|null;shopSlug:string}|null{
  const segments=pathname.split('/').filter(Boolean);
  if(segments.length===2&&segments[0]==='loja'){
    try{return {condominiumSlug:null,shopSlug:decodeURIComponent(segments[1])};}catch{return null;}
  }
  if(segments.length===3&&segments[1]==='loja'){
    try{return {condominiumSlug:decodeURIComponent(segments[0]),shopSlug:decodeURIComponent(segments[2])};}catch{return null;}
  }
  return null;
}
