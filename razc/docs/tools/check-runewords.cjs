// Exercise the shipped filtering script against generated card metadata without a browser.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const dir=path.resolve(__dirname,'../classic.battle.net/diablo2exp/items');
const html=fs.readFileSync(path.join(dir,'runewords.html'),'utf8');
const decode=s=>s.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const cards=[...html.matchAll(/<tr class="runeword" id="([^"]+)"([^>]+)>/g)].map(m=>({id:m[1],dataset:Object.fromEntries([...m[2].matchAll(/data-([a-z]+)="([^"]*)"/g)].map(m=>[m[1],decode(m[2])])),hidden:false,querySelectorAll:()=>[]}));
const boxes=[...html.matchAll(/<input type="checkbox" name="([^"]+)" value="([^"]+)"/g)].map(m=>({name:m[1],value:m[2],checked:false}));
function run(query=''){
 const handlers={},search={value:'',focus(){}},type={value:'all',options:[{value:'all'},...[...html.matchAll(/<option value="([^"]+)">/g)].map(m=>({value:m[1]}))]},count={},empty={},clear={addEventListener(n,fn){handlers['clear-'+n]=fn}};
 cards.forEach(c=>{c.hidden=false});boxes.forEach(b=>{b.checked=false});
 const form={addEventListener(n,fn){handlers[n]=fn},querySelectorAll(selector){if(selector==='input[type="checkbox"]')return boxes;const m=selector.match(/name="([^"]+)"/);return boxes.filter(b=>b.name===m[1]&&(!selector.includes(':checked')||b.checked))},reset(){handlers.reset()}};
 const elements={filters:form,search,type,'result-count':count,empty,'clear-empty':clear};
 const context={document:{getElementById:id=>elements[id],querySelectorAll:()=>cards},location:{search:query,hash:'',pathname:'/runewords.html'},history:{replaceState(){}},URLSearchParams,setTimeout:fn=>fn()};
 vm.runInNewContext(fs.readFileSync(path.join(dir,'runewords.js'),'utf8'),context);
 return {visible:()=>cards.filter(c=>!c.hidden).map(c=>c.id),handlers,form,search,type,count,empty};
}
assert.equal(new Set(cards.map(c=>c.id)).size,100);
let app=run();assert.equal(app.visible().length,100);
app=run('?era=d2r,rotw');assert.equal(app.visible().length,21);assert(app.visible().includes('authority'));assert(!app.visible().includes('mystery'));
app=run('?type=tors&sockets=4');assert(app.visible().includes('stone'));assert(app.visible().includes('fortitude'));assert(!app.visible().includes('spirit'));
app=run('?type=grim&sockets=2');assert(app.visible().includes('rhyme'));assert(app.visible().includes('splendor'));assert(!app.visible().includes('spirit'));
app=run('?type=hamm&sockets=4');assert(app.visible().includes('hand-of-justice'));assert(!app.visible().includes('heart-of-the-oak'));assert(!app.visible().includes('oath'));
app=run('?type=mace&sockets=4');assert(app.visible().includes('heart-of-the-oak'));assert(app.visible().includes('oath'));
app=run('?type=pole&sockets=6');assert(app.visible().includes('breath-of-the-dying'));assert(!app.visible().includes('insight'));
app=run('?q=fcr');assert(app.visible().includes('spirit'));assert(app.visible().includes('heart-of-the-oak'));
app=run('?q=Lo');assert(app.visible().includes('fortitude'));assert(!app.visible().includes('lore'));
app=run('?q=Vex&type=helm');assert.deepEqual(app.visible(),['flickering-flame']);
app=run('?q=zzzz-no-match');assert.equal(app.visible().length,0);assert.equal(app.empty.hidden,false);app.handlers['clear-click']();assert.equal(app.visible().length,100);assert.equal(app.empty.hidden,true);
app=run('?type=swor&sockets=5,6');assert(app.visible().includes('call-to-arms'));assert(app.visible().includes('breath-of-the-dying'));
const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));assert(ids.has('eternity'));assert(ids.has('hustle-armor'));assert(ids.has('hustle-weapon'));
assert(!html.includes('undefined')&&!html.includes('NaN'));
assert.equal([...html.matchAll(/id="item-navigation"/g)].length,1);
assert.equal([...html.matchAll(/alt="Rune Words"/g)].length,1);
assert(!html.includes('Additional Bonuses from Runes'));
function statsFor(id){const row=html.match(new RegExp('<tr class="runeword" id="'+id+'"[\\s\\S]*?</tr>'));assert(row,id);return decode(row[0]);}
assert(statsFor('breath-of-the-dying').includes('+200% Damage to Undead'));
assert(statsFor('breath-of-the-dying').includes('7% Mana stolen per hit'));
assert(statsFor('flickering-flame').includes('+5% to Maximum Fire Resist'));
assert(statsFor('ancients-pledge').includes('Cold Resist +43%'));
assert(statsFor('ancients-pledge').includes('Fire Resist +48%'));
assert(statsFor('venom').includes('Adds 273 Poison Damage over 6 Seconds'));
assert(!statsFor('breath-of-the-dying').includes('rune-variant'));
assert(statsFor('spirit').includes('In weapons')&&statsFor('spirit').includes('In shields'));
for(const file of ['runewords-original.html','runewords-110.html','runewords-111.html','runewords-d2r.html']){const text=fs.readFileSync(path.join(dir,file),'utf8');assert(text.includes('runewords.html'));assert(text.includes('location.hash'));}
console.log('Passed: 100 unique cards; new editions; weapon and book compatibility; sockets; search; combined filters; empty state; reset; legacy links.');
