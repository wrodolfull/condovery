import assert from 'node:assert/strict';
import test from 'node:test';
import {extractShopSlugFromPath,slugifyShopName,shopSharePath} from '../src/lib/shop-slug';
test('slugifies the storefront name without accents or unsafe punctuation',()=>{
 assert.equal(slugifyShopName('Flor do Forno'),'flor-do-forno');
 assert.equal(slugifyShopName('  Pães & Doces!  '),'paes-doces');
 assert.equal(slugifyShopName('123 Loja'),'123-loja');
 assert.equal(slugifyShopName('!!!'),'loja');
 assert.equal(shopSharePath('flor-do-forno'),'/loja/flor-do-forno');
 assert.equal(shopSharePath('docr-vizinha','morada-do-vale'),'/morada-do-vale/loja/docr-vizinha');
 assert.deepEqual(extractShopSlugFromPath('/morada-do-vale/loja/docr-vizinha'),{
  condominiumSlug:'morada-do-vale',
  shopSlug:'docr-vizinha',
 });
 assert.deepEqual(extractShopSlugFromPath('/loja/docr-vizinha'),{
  condominiumSlug:null,
  shopSlug:'docr-vizinha',
 });
 assert.equal(extractShopSlugFromPath('/conheca'),null);
});
