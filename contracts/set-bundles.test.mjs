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

// WP-116: the two Zia listings become one (the Rainbow product, handle …-zia-platino-charm, gets Colour Rainbow and
// Platino); each colour keeps its own one toe direction, so the set's fixed properties stay exactly as today.
const ZR=`${T}zia-platino-charm`,ZP=`${T}zia-rainbow-charm`,L=`${T}lillita-violet-pink-charm`;
const ziaColours={options:[{name:'Colour',optionValues:[{name:'Rainbow'},{name:'Platino'}]}]};
const margauxMerged=[shoe(MG,'5','Margaux Wedge Shoe Charm | Terry de Havilland',{colour:'Gold',product:colours}),shoe(MG,'6','Margaux Wedge Shoe Charm | Terry de Havilland',{colour:'Silver',product:colours})];
const lillita=shoe(L,'4','Lillita Platform Shoe Charm in Violet & Pink | Terry de Havilland');
const ziasMerged=title=>[shoe(ZR,'3',title,{colour:'Rainbow',product:ziaColours}),shoe(ZR,'7',title,{colour:'Platino',product:ziaColours})];
const terry=[MG,ZR,L],pinnedTerry={...today,member_handles:terry,member_quantities:{[MG]:2,[ZR]:2},member_variant_ids:{[MG]:['5','6'],[ZR]:['3','7']}};
const ziaProps={'Zia Platform Shoe Charm in Rainbow toe':'Left-facing','Zia Platform Shoe Charm in Platino toe':'Right-facing'};
const lillitaProp={'Lillita Platform Shoe Charm in Violet & Pink toe':'Left-facing'};
const margauxQs=['Margaux Wedge Shoe Charm in Gold','Margaux Wedge Shoe Charm in Silver'].map(name=>({property:`${name} toe`,label:`${name}: which way should the toe point?`,options:['Left-facing','Right-facing']}));

test('today’s two Zia listings give exactly today’s properties and questions',()=>{
 const before=bundleOf([...zias,shoe(MG,'5','Margaux Wedge Shoe Charm in Gold | Terry de Havilland'),shoe(MS,'6','Margaux Wedge Shoe Charm in Silver | Terry de Havilland')]);
 for(const [set,label] of [[today,'today'],[merged,'Margaux merged in the registry']]){
  const b=shapeBundle(set,before);
  assert.deepEqual(b.properties,{...ziaProps,...lillitaProp},label);
  assert.deepEqual(Object.keys(b.properties),['Zia Platform Shoe Charm in Rainbow toe','Zia Platform Shoe Charm in Platino toe','Lillita Platform Shoe Charm in Violet & Pink toe'],label);
  assert.deepEqual(b.questions,margauxQs,label);
  assert.equal(b.hardwareProperty,'Hardware');
 }
});

test('one Zia listing with Colour Rainbow and Platino, pinned in the set, keeps each colour’s own toe direction',()=>{
 for(const title of ['Zia Platform Shoe Charm | Terry de Havilland','Zia Platform Shoe Charm in Rainbow | Terry de Havilland','Zia Platform Shoe Charm in rainbow | Terry de Havilland']){
  const b=shapeBundle(pinnedTerry,bundleOf([...ziasMerged(title),lillita,...margauxMerged]));
  assert.deepEqual(b.properties,{...ziaProps,...lillitaProp},title);
  assert.deepEqual(Object.keys(b.properties),['Zia Platform Shoe Charm in Rainbow toe','Zia Platform Shoe Charm in Platino toe','Lillita Platform Shoe Charm in Violet & Pink toe'],`${title}: set member order, then pinned order`);
  assert.deepEqual(b.questions,margauxQs,title);
  assert.deepEqual(b.finishes.gold.components.filter(c=>c.handle===ZR).map(c=>c.variantID),['3','7']);
 }
 const swapped=shapeBundle({...pinnedTerry,member_variant_ids:{...pinnedTerry.member_variant_ids,[ZR]:['7','3']}},bundleOf([...ziasMerged('Zia Platform Shoe Charm | Terry de Havilland'),lillita,...margauxMerged]));
 assert.deepEqual(Object.keys(swapped.properties).slice(0,2),['Zia Platform Shoe Charm in Platino toe','Zia Platform Shoe Charm in Rainbow toe'],'versions follow member_variant_ids');
 assert.deepEqual(swapped.properties,{...ziaProps,...lillitaProp});
});

test('between the bundle repoint and the registry save, either way round, both Zia properties stay right',()=>{
 const zia=x=>Object.fromEntries(Object.entries(x.properties).filter(([k])=>k.startsWith('Zia')));
 // Bundle already on the merged Zia, registry still lists both Zia listings unpinned.
 const unpinned={...today,member_handles:[MG,ZR,ZP,L],member_quantities:{[MG]:2},member_variant_ids:{[MG]:['5','6']}};
 for(const title of ['Zia Platform Shoe Charm in Rainbow | Terry de Havilland','Zia Platform Shoe Charm | Terry de Havilland']){
  const b=shapeBundle(unpinned,bundleOf([...ziasMerged(title),lillita,...margauxMerged]));
  assert.deepEqual(b.properties,{...ziaProps,...lillitaProp},`bundle first: ${title}`);
  assert.deepEqual(Object.keys(b.properties),[...Object.keys(ziaProps),...Object.keys(lillitaProp)]);
 }
 // Registry pinned already, bundle still on the two Zia listings (the Rainbow product's single Default Title version).
 const b=shapeBundle(pinnedTerry,bundleOf([...zias,...margauxMerged]));
 assert.deepEqual(zia(b),ziaProps,'registry first');
 assert.deepEqual(b.properties,{...ziaProps,...lillitaProp});
 assert.deepEqual(b.questions,margauxQs);
 // Registry pinned, product merged (its first version now Rainbow) but the bundle still holds the old Platino listing.
 const half=shapeBundle(pinnedTerry,bundleOf([shoe(ZR,'3','Zia Platform Shoe Charm in Rainbow | Terry de Havilland',{colour:'Rainbow',product:ziaColours}),zias[1],lillita,...margauxMerged]));
 assert.deepEqual(zia(half),ziaProps,'product merged, bundle not yet repointed');
});

test('a toe stand-in can go by colour, with a fallback; a colour’s own entry beats the metafield, the fallback does not',async()=>{
 const {pieceDirections,TOE_DIRECTIONS}=await import('./set-bundles.mjs');
 assert.deepEqual(TOE_DIRECTIONS[ZR],{'*':['Left-facing'],Rainbow:['Left-facing'],Platino:['Right-facing']});
 assert.deepEqual(TOE_DIRECTIONS[ZP],['Right-facing']);
 const v=colour=>colour?{selectedOptions:[{name:'Colour',value:colour}]}:{title:'Default Title',selectedOptions:[{name:'Title',value:'Default Title'}]};
 const own=value=>({toeDirections:{value:JSON.stringify(value)}});
 assert.deepEqual(pieceDirections({handle:ZR},v('Rainbow')),['Left-facing']);
 assert.deepEqual(pieceDirections({handle:ZR},v('PLATINO')),['Right-facing'],'colour matched ignoring case');
 assert.deepEqual(pieceDirections({handle:ZR},v()),['Left-facing'],'no colour: the * fallback');
 assert.deepEqual(pieceDirections({handle:ZR},v('Glitter')),['Left-facing'],'unknown colour: the * fallback');
 assert.deepEqual(pieceDirections({handle:ZR,...own(['Right-facing','Left-facing'])},v('Platino')),['Right-facing'],'colour entry beats the metafield');
 assert.deepEqual(pieceDirections({handle:ZR,...own(['Right-facing','Left-facing'])},v()),['Right-facing','Left-facing'],'metafield beats the * fallback');
 assert.deepEqual(pieceDirections({handle:MG,...own(['Left-facing'])},v('Gold')),['Left-facing'],'metafield beats a list stand-in, as before');
 assert.deepEqual(pieceDirections({handle:MG},v('Gold')),['Left-facing','Right-facing']);
 assert.equal(pieceDirections({handle:'not-a-shoe'},v()),null);
 assert.deepEqual(pieceDirections({handle:'boot',...own(['Left-facing'])},v()),['Left-facing']);
 // Colour-only entries without '*' (none today) ask nothing of a version with another colour.
 TOE_DIRECTIONS['test-shoe']={Red:['Left-facing']};
 try{assert.equal(pieceDirections({handle:'test-shoe'},v('Blue')),null);assert.deepEqual(pieceDirections({handle:'test-shoe'},v('red')),['Left-facing']);}
 finally{delete TOE_DIRECTIONS['test-shoe'];}
});
