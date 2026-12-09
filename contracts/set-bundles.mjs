import {pinnedVersions} from './app-sets.mjs';
// Each app set sells as a Shopify Bundles product, "<set name> Set" (handle: Shopify's handleize of the
// name + "-set", e.g. celestial-magic-set), priced with the deal, exactly as the website sells it (theme
// snippets/wp-set-card.liquid and wp-set-deal.liquid). The apps read the bundle here, with the Storefront
// private token of the "Weezy Pop Mobile Apps" Headless storefront, so they show and sell only what that
// storefront can buy: no bundle (a draft, or not on the app storefront) means no set price.
const fail=(message,status=503)=>Object.assign(new Error(message),{status});
const amount=v=>{const n=Number(v);if(!Number.isFinite(n)||n<0)throw fail('A set price could not be read.');return n;};
const money=n=>n.toFixed(2);

/** Shopify's handleize: lower case, every run of other characters a single hyphen, none at the ends. */
export const handleize=name=>String(name??'').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export const bundleHandle=set=>`${handleize(set.name)}-set`;

/** Which of a bundle's variants is the set in a finish, as the theme's wp-set-deal 'bundle' mode picks it:
 *  the hardware ("… stainless steel …") must be the finish (2 points) and every other value naming the
 *  finish scores 1, so the silver set is all silver. Null when no variant has the finish's hardware. */
export function pickFinish(variants,finish){
 let best=null,bestScore=-1;
 for(const v of variants){
  let score=0;
  for(const {value} of v.selectedOptions??[]){
   const text=String(value).toLowerCase();
   if(text.includes('stainless'))score=text.includes(finish)?score+2:-100;
   else if(text.includes(finish))score+=1;
  }
  if(score>bestScore){best=v;bestScore=score;}
 }
 return bestScore>=0?best:null;
}

/** A product's short name, as the theme's wp-short-title cuts it: the title before its first separator
 *  (" – ", " - ", " | " or ":"); a collaboration prefix naming Weezy Pop gives way to the next part. */
export function shortTitle(title){
 const full=String(title??'').trim(),seps=[' – ',' - ',' | ',':'];
 const cut=text=>{let at=-1,len=0;for(const s of seps){const i=text.indexOf(s);if(i>=0&&(at<0||i<at)){at=i;len=s.length;}}return at<0?{head:text.trim(),rest:''}:{head:text.slice(0,at).trim(),rest:text.slice(at+len).trim()};};
 let {head,rest}=cut(full);
 if(/weezy\s*pop/i.test(head)&&rest)head=cut(rest).head;
 return head.length<3?full:head;
}

/** The way each Terry shoe's toe can point, which the set asks once (theme snippets/wp-terry-set-add.liquid; Nat,
 *  4 Nov: each shoe comes with its own three-piece adapter set, so Gold or Silver sets the chain and all five
 *  adapter sets). The source is the shoe's own product metafield custom.toe_directions (a list of "Left-facing" /
 *  "Right-facing", which Lou and Nat set on the product in Shopify admin; the website reads the same field). Until
 *  that metafield is filled in (needs a Shopify change: docs/SOURCE-OF-TRUTH.md), this copy of APO's
 *  "Choose your direction" stands in, by handle. Delete it once every shoe has the metafield.
 *  An entry is either a list (every version of that product) or, for a product whose colours point different ways,
 *  an object keyed by Colour value (matched ignoring case against the piece's Colour option), with '*' for a version
 *  with no matching colour. A colour's own entry wins over the product's metafield (one metafield can't say two
 *  directions); the list or '*' only stands in for it (pieceDirections). No shoe needs colour keys today.
 *  The Zia handles are swapped against their titles: ...-zia-platino-charm is the Rainbow shoe and
 *  ...-zia-rainbow-charm the Platino one. WP-116 merged them into the Rainbow product (handle ...-zia-platino-charm)
 *  with Colour Rainbow and Platino, and the Platino product went to Draft. WP-116 fixed Rainbow Left-facing and
 *  Platino Right-facing; WP-119, 9 Dec 2026, Pete: "that might have been a bug - i spoke to nat and she confirmed
 *  that both zia's can be left or right facing", so like Margaux each Zia asks the buyer which way. */
export const TOE_DIRECTIONS={
 'terry-de-havilland-x-weezy-pop-zia-rainbow-charm':['Left-facing','Right-facing'],
 'terry-de-havilland-x-weezy-pop-zia-platino-charm':['Left-facing','Right-facing'],
 'terry-de-havilland-x-weezy-pop-lillita-violet-pink-charm':['Left-facing'],
 'terry-de-havilland-x-weezy-pop-margaux-gold-wedge-charm':['Left-facing','Right-facing'],
 'terry-de-havilland-x-weezy-pop-margaux-silver-wedge-charm':['Left-facing','Right-facing'],
};

/** A list.single_line_text_field metafield's value ('["Left-facing","Right-facing"]') as up to 6 distinct
 *  answers of at most 60 characters (Shopify's limits on a line property); anything else is no answer. */
export function toeDirections(field){
 let list;try{list=JSON.parse(field?.value??'null');}catch{return null;}
 if(!Array.isArray(list))return null;
 const options=[...new Set(list.filter(o=>typeof o==='string').map(o=>o.trim()).filter(o=>o&&o.length<=60))];
 return options.length&&options.length<=6?options:null;
}

// A product's colour option, matched as app-image-settings.mjs colourOption() matches it.
const COLOUR_OPTION=/^(acrylic\s+)?colou?r$/i;
const colourValue=variant=>{const o=(variant?.selectedOptions??[]).find(o=>COLOUR_OPTION.test(String(o?.name??'').trim()));return typeof o?.value==='string'&&o.value.trim()?o.value.trim():null;};

/** The toe directions of one set piece (a product and one of its versions): the stand-in's entry for the version's
 *  colour, else the product's own custom.toe_directions metafield, else the stand-in's list or its '*' entry. Null
 *  when nothing says (the piece asks no toe question). */
export function pieceDirections(product,variant){
 const entry=TOE_DIRECTIONS[product?.handle];
 if(entry&&!Array.isArray(entry)){
  const colour=colourValue(variant)?.toLowerCase(),key=colour&&Object.keys(entry).find(k=>k!=='*'&&k.toLowerCase()===colour);
  if(key)return entry[key];
 }
 return toeDirections(product?.toeDirections)??(Array.isArray(entry)?entry:entry?.['*'])??null;
}

/** The name a set piece goes by in its toe property (WP-111, 9 Dec 2026; the theme's wp-terry-set-add names it by
 *  the same two rules, so the website and the apps send identical properties). The base is the short title with any
 *  trailing " in <one of the product's colour values>" removed, ignoring case; a version with a colour is
 *  "<base> in <colour>". So a Margaux listing titled "… in Gold" with no colour option, and one Margaux listing with
 *  Colour Gold and Silver (titled "… in Gold", "… in gold" or neither), all give "Margaux Wedge Shoe Charm in Gold"
 *  and "… in Silver". A `specific` version without a colour (a pinned copy, or one of several versions of one
 *  product in the same bundle) is "<short title> in <variant title>", never "Default Title". */
export function pieceName(product,variant,specific=false){
 const full=shortTitle(product?.title),colour=colourValue(variant);
 if(!colour){const title=String(variant?.title??'').trim();return specific&&title&&title!=='Default Title'?`${full} in ${title}`:full;}
 const colours=(product?.options??[]).filter(o=>COLOUR_OPTION.test(String(o?.name??'').trim())).flatMap(o=>(o.optionValues??[]).map(v=>v?.name)).filter(v=>typeof v==='string'&&v.trim());
 let base=full;
 for(const c of [colour,...colours]){const tail=` in ${c.trim()}`;if(base.length>tail.length&&base.toLowerCase().endsWith(tail.toLowerCase())){base=base.slice(0,-tail.length).trim();break;}}
 return `${base} in ${colour}`;
}

/** The bundle as the apps get it (APP-BUNDLES spec), or null when it can't be bought on the app storefront. */
export function shapeBundle(set,product){
 if(!product||product.availableForSale!==true)return null;
 const variants=product.variants?.nodes??[],finishes={};
 for(const finish of ['gold','silver']){
  const v=pickFinish(variants,finish);if(!v)continue;
  const components=(v.components?.nodes??[]).map(c=>({handle:c.productVariant?.product?.handle,variantID:String(c.productVariant?.id??'').split('/').at(-1),quantity:c.quantity,price:amount(c.productVariant?.price?.amount)}));
  if(!components.length||components.some(c=>!c.handle||!/^\d+$/.test(c.variantID)||!Number.isInteger(c.quantity)||c.quantity<1))continue;
  const price=amount(v.price?.amount),regular=components.reduce((n,c)=>n+c.price*c.quantity,0);
  finishes[finish]={variantID:String(v.id).split('/').at(-1),price:money(price),regular:money(regular),available:v.availableForSale===true,components:components.map(({price,...c})=>c)};
 }
 if(!Object.keys(finishes).length)return null;
 const currency=variants.find(v=>v.price?.currencyCode)?.price?.currencyCode??'GBP';
 const bundle={handle:product.handle,productID:String(product.id).split('/').at(-1),currency,finishes};
 // Pieces with questions of their own (the Terry shoes): one per distinct component version, named as the website
 // names them (pieceName), in set member order (a pinned handle's versions in its member_variant_ids order;
 // pieces not, or no longer, in the registry last, so a bundle edited before the registry still asks every shoe),
 // their directions per piece (pieceDirections: a colour's own stand-in entry, the shoe's own metafield, else the
 // stand-in above), so one product whose colours point different ways can ask each the right way.
 const pieces=new Map();
 for(const v of variants)for(const c of v.components?.nodes??[]){const pv=c.productVariant,p=pv?.product;if(!p?.handle)continue;
  const id=String(pv?.id??'').split('/').at(-1);if(!pieces.has(id))pieces.set(id,{id,handle:p.handle,product:p,variant:pv,seen:pieces.size,directions:pieceDirections(p,pv)});}
 const members=set?.member_handles??[],rank=h=>{const i=members.indexOf(h);return i<0?members.length:i;};
 const versionRank=x=>{const i=(set?.member_variant_ids?.[x.handle]??[]).indexOf(x.id);return i<0?Number.MAX_SAFE_INTEGER:i;};
 const asked=[...pieces.values()].filter(x=>x.directions).sort((a,b)=>rank(a.handle)-rank(b.handle)||versionRank(a)-versionRank(b)||a.seen-b.seen);
 if(asked.length){
  bundle.hardwareProperty='Hardware';
  const fixed={},questions=[],named=new Set();
  for(const x of asked){const name=pieceName(x.product,x.variant,asked.some(y=>y.handle===x.handle&&y.id!==x.id)||!!pinnedVersions(set,x.handle)?.includes(x.id)),property=`${name} toe`,options=x.directions;
   if(named.has(property))continue;named.add(property);
   if(options.length===1)fixed[property]=options[0];else questions.push({property,label:`${name}: which way should the toe point?`,options:[...options]});}
  if(Object.keys(fixed).length)bundle.properties=fixed;
  if(questions.length)bundle.questions=questions;
 }
 return bundle;
}

const PRODUCT_FIELDS='id handle availableForSale variants(first:20){nodes{id availableForSale price{amount currencyCode} selectedOptions{name value} components(first:30){nodes{quantity productVariant{id title selectedOptions{name value} price{amount} product{handle title toeDirections:metafield(namespace:"custom",key:"toe_directions"){value} options(first:5){name optionValues{name}}}}}}}}';

/** Reads every set's bundle in one Storefront query, priced in `country` (markets.mjs; the UK unless told).
 *  Returns Map(set id → bundle or null), or throws. */
export function createSetBundles({token=process.env.SHOPIFY_STOREFRONT_PRIVATE_TOKEN,fetcher=fetch,shop='weezypopshop.myshopify.com'}={}){
 return async (sets,country='GB')=>{
  const result=new Map();
  if(!token||!sets?.length){for(const s of sets??[])result.set(s.id,null);return result;}
  const query=`query AppSetBundles($country:CountryCode!) @inContext(country:$country){${sets.map((s,i)=>`b${i}:product(handle:${JSON.stringify(bundleHandle(s))}){${PRODUCT_FIELDS}}`).join(' ')}}`;
  const r=await fetcher(`https://${shop}/api/2026-07/graphql.json`,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{'Content-Type':'application/json','Shopify-Storefront-Private-Token':token},body:JSON.stringify({query,variables:{country}})});
  if(!r.ok)throw fail('Set bundles unavailable');
  const b=await r.json();if(b.errors?.length||!b.data)throw fail('Set bundles unavailable');
  sets.forEach((s,i)=>{let bundle=null;try{bundle=shapeBundle(s,b.data[`b${i}`]);}catch{bundle=null;}result.set(s.id,bundle);});
  return result;
 };
}
