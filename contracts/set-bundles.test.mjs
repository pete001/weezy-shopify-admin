import test from 'node:test';
import assert from 'node:assert/strict';
import {pieceName,shapeBundle,createSetBundles} from './set-bundles.mjs';
// The fuller bundle tests live beside the app service's copy (weezy-app service/set-bundles.test.mjs); these cover
// the toe names (WP-111) so the canonical copy proves them too.
const T='terry-de-havilland-x-weezy-pop-',MG=`${T}margaux-gold-wedge-charm`,MS=`${T}margaux-silver-wedge-charm`;
const GOLD='18k gold pvd plated stainless steel (Non-Tarnish)',SILVER='Silver - stainless steel (Non-Tarnish)';
const colours={options:[{name:'Colour',optionValues:[{name:'Gold'},{name:'Silver'}]}]};
const shoe=(handle,id,title,{colour,product={}}={})=>({quantity:1,productVariant:{id:`gid://shopify/ProductVariant/${id}`,title:colour??'Default Title',selectedOptions:[{name:colour?'Colour':'Title',value:colour??'Default Title'}],price:{amount:'47.5'},product:{handle,title,...product}}});
const chain=finish=>({quantity:1,productVariant:{id:`gid://shopify/ProductVariant/${finish==='gold'?1:2}`,title:finish,selectedOptions:[],price:{amount:'18.0'},product:{handle:'multifunctional-paperclip-chain',title:'Paperclip Necklace & Bag Chain'}}});
const zias=[shoe(`${T}zia-platino-charm`,'3','Zia Platform Shoe Charm in Rainbow | Terry de Havilland'),shoe(`${T}zia-rainbow-charm`,'2','Zia Platform Shoe Charm in Platino | Terry de Havilland'),shoe(`${T}lillita-violet-pink-charm`,'4','Lillita Platform Shoe Charm in Violet & Pink | Terry de Havilland')];
const bundleOf=shoes=>({id:'gid://shopify/Product/9',handle:'terry-de-havilland-shoe-collection-set',availableForSale:true,variants:{nodes:[['10',GOLD,'gold'],['11',SILVER,'silver']].map(([id,hardware,finish])=>({id:`gid://shopify/ProductVariant/${id}`,availableForSale:true,price:{amount:'237.5',currencyCode:'GBP'},selectedOptions:[{name:'Hardware Material',value:hardware}],components:{nodes:[chain(finish),...shoes]}}))}});
const toes=b=>b.questions.map(q=>q.property);
const today={id:'t',name:'Terry de Havilland Shoe Collection',member_handles:[MG,`${T}zia-platino-charm`,`${T}zia-rainbow-charm`,`${T}lillita-violet-pink-charm`,MS]};
const merged={...today,member_handles:today.member_handles.slice(0,4),member_quantities:{[MG]:2},member_variant_ids:{[MG]:['5','6']}};

test('a piece is named from its short title, the colour moved to the end once',()=>{
 assert.equal(pieceName({title:'Margaux Wedge Shoe Charm in Gold | Terry de Havilland'},{selectedOptions:[{name:'Title',value:'Default Title'}],title:'Default Title'}),'Margaux Wedge Shoe Charm in Gold');
 for(const title of ['Margaux Wedge Shoe Charm in Gold | Terry de Havilland','Margaux Wedge Shoe Charm | Terry de Havilland'])
  for(const colour of ['Gold','Silver'])assert.equal(pieceName({title,...colours},{selectedOptions:[{name:'Colour',value:colour}]}),`Margaux Wedge Shoe Charm in ${colour}`);
 assert.equal(pieceName({title:'Zia Platform Shoe Charm in Platino | Terry de Havilland'},{title:'Default Title'},true),'Zia Platform Shoe Charm in Platino');
 assert.equal(pieceName({title:'Boot Charm'},{title:'Tall'},true),'Boot Charm in Tall','two versions without a colour keep apart');
});

test('today’s two Margaux listings and one merged listing give the same toe names, whichever changes first',()=>{
 const before=bundleOf([...zias,shoe(MG,'5','Margaux Wedge Shoe Charm in Gold | Terry de Havilland'),shoe(MS,'6','Margaux Wedge Shoe Charm in Silver | Terry de Havilland')]);
 const after=title=>bundleOf([...zias,shoe(MG,'5',title,{colour:'Gold',product:colours}),shoe(MG,'6',title,{colour:'Silver',product:colours})]);
 const want=['Margaux Wedge Shoe Charm in Gold toe','Margaux Wedge Shoe Charm in Silver toe'];
 assert.deepEqual(toes(shapeBundle(today,before)),want,'today');
 assert.deepEqual(toes(shapeBundle(today,after('Margaux Wedge Shoe Charm in Gold | Terry de Havilland'))),want,'bundle repointed before the registry, old title');
 assert.deepEqual(toes(shapeBundle(merged,after('Margaux Wedge Shoe Charm | Terry de Havilland'))),want,'merged and retitled');
 assert.deepEqual(toes(shapeBundle(merged,before)),want,'registry saved before the bundle: the old Silver listing still asked');
 assert.deepEqual(toes(shapeBundle({...merged,member_variant_ids:{[MG]:['6','5']}},after('Margaux Wedge Shoe Charm | Terry de Havilland'))),[...want].reverse(),'copy order follows the pinned list');
 const b=shapeBundle(merged,after('Margaux Wedge Shoe Charm | Terry de Havilland'));
 assert.deepEqual(Object.keys(b.properties),['Zia Platform Shoe Charm in Rainbow toe','Zia Platform Shoe Charm in Platino toe','Lillita Platform Shoe Charm in Violet & Pink toe']);
 assert.deepEqual(b.finishes.gold.components.filter(c=>c.handle===MG).map(c=>c.variantID),['5','6']);
});

test('the Storefront query asks each component for its version and its product’s options',async()=>{
 let body;await createSetBundles({token:'t',fetcher:async(url,init)=>{body=JSON.parse(init.body);return {ok:true,json:async()=>({data:{b0:null}})};}})([today]);
 assert.match(body.query,/productVariant\{id title selectedOptions\{name value\} price\{amount\} product\{handle title toeDirections:metafield\(namespace:"custom",key:"toe_directions"\)\{value\} options\(first:5\)\{name optionValues\{name\}\}\}\}/);
});

test('the website’s two naming rules: the colour is stripped ignoring case, and a pinned copy without a colour takes its version’s title',()=>{
 for(const title of ['Margaux Wedge Shoe Charm in gold | Terry de Havilland','Margaux Wedge Shoe Charm IN GOLD | Terry de Havilland'])
  assert.equal(pieceName({title,...colours},{selectedOptions:[{name:'Colour',value:'Silver'}]}),'Margaux Wedge Shoe Charm in Silver',title);
 assert.deepEqual(toes(shapeBundle(merged,bundleOf([...zias,shoe(MG,'5','Margaux Wedge Shoe Charm in gold | Terry de Havilland',{colour:'Gold',product:colours}),shoe(MG,'6','Margaux Wedge Shoe Charm in gold | Terry de Havilland',{colour:'Silver',product:colours})]))),['Margaux Wedge Shoe Charm in Gold toe','Margaux Wedge Shoe Charm in Silver toe']);
 const boot=(id,title)=>({quantity:1,productVariant:{id:`gid://shopify/ProductVariant/${id}`,title,selectedOptions:[{name:'Size',value:title}],price:{amount:'40'},product:{handle:'boot',title:'Boot Charm',toeDirections:{value:'["Left-facing","Right-facing"]'}}}});
 const pinnedBoot={id:'b',name:'Boots',member_handles:['boot'],member_quantities:{boot:2},member_variant_ids:{boot:['31','32']}};
 assert.deepEqual(toes(shapeBundle(pinnedBoot,bundleOf([boot('31','Tall')]))),['Boot Charm in Tall toe'],'pinned, even with one version in the bundle');
 assert.deepEqual(toes(shapeBundle({...pinnedBoot,member_quantities:undefined},bundleOf([boot('31','Tall')]))),['Boot Charm toe'],'not pinned, one version: the short title');
 assert.equal(pieceName({title:'Boot Charm'},{title:'Default Title'},true),'Boot Charm','never "Default Title"');
});
