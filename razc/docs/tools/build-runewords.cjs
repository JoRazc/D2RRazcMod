// Run from anywhere: node razc/docs/tools/build-runewords.cjs
// Source: the installed razc tables and the extracted official 3.4 tables.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const repo = path.resolve(__dirname, '../../..');
const mod = path.join(repo, 'razc/razc.mpq/data');
const vanilla = path.join(repo, 'convert_to_rotw/version_95032/cli_extract/data');
const out = path.join(repo, 'razc/docs/classic.battle.net/diablo2exp/items');
function readTable(root, name) {
  const [h, ...rows] = fs.readFileSync(path.join(root, 'global/excel', name + '.txt'), 'utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/).map(l => l.split('\t'));
  return rows.map(v => Object.fromEntries(h.map((k, i) => [k, v[i] || ''])));
}
function table(name) { return readTable(fs.existsSync(path.join(mod, 'global/excel', name + '.txt')) ? mod : vanilla, name); }
const strings = {};
for (const root of [vanilla, mod]) {
  const dir = path.join(root, 'local/lng/strings');
  for (const file of fs.readdirSync(dir).filter(f => /^item-.*\.json$/.test(f))) {
    const json = fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '').replace(/^\s*\/\/.*$/gm, '');
    for (const row of JSON.parse(json)) if (row.Key && row.enUS) strings[row.Key] = row.enUS.replace(/ÿc./g, '').trim();
  }
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const range = (a, b) => a === b || b === '' ? String(a) : `${a}–${b}`;
const props = Object.fromEntries(table('properties').map(r => [r.code, r]));
const groups = Object.fromEntries(table('propertygroups').map(r => [r.code, r]));
const skills = Object.fromEntries(table('skills').map(r => [r['*Id'] || r['*ID'], r.skill]));
const itemtypes = Object.fromEntries(table('itemtypes').map(r => [r.Code, r]));
const bases = ['weapons', 'armor'].flatMap(table).filter(r => r.code && +r.gemsockets > 0);
const gems = Object.fromEntries(table('gems').map(r => [r.code, r]));
const misc = Object.fromEntries(table('misc').map(r => [r.code, r]));
const official = Object.fromEntries(readTable(vanilla, 'runes').map(r => [r.Name, r]));
const tabNames = ['Bow and Crossbow (Amazon)', 'Passive and Magic (Amazon)', 'Javelin and Spear (Amazon)', 'Fire (Sorceress)', 'Lightning (Sorceress)', 'Cold (Sorceress)', 'Curses (Necromancer)', 'Poison and Bone (Necromancer)', 'Summoning (Necromancer)', 'Combat (Paladin)', 'Offensive Auras (Paladin)', 'Defensive Auras (Paladin)', 'Combat (Barbarian)', 'Combat Masteries (Barbarian)', 'Warcries (Barbarian)', 'Summoning (Druid)', 'Shape Shifting (Druid)', 'Elemental (Druid)', 'Traps (Assassin)', 'Shadow Disciplines (Assassin)', 'Martial Arts (Assassin)', 'Demon (Warlock)', 'Eldritch (Warlock)', 'Chaos (Warlock)'];
function isType(code, target) {
  if (!code) return false;
  if (code === target) return true;
  const r = itemtypes[code];
  return !!r && (isType(r.Equiv1, target) || isType(r.Equiv2, target));
}
const filters = [
  ['tors', 'Body armor', 'tors'], ['helm', 'Helm', 'helm'], ['shield', 'Shields (including grimoires)', 'shld'],
  ['grim', 'Grimoire', 'grim'], ['pala', 'Paladin shield', 'pala'], ['head', 'Necromancer shield', 'head'],
  ['weapon', 'Weapons (all)', 'weap'], ['swor', 'Sword', 'swor'], ['axe', 'Axe', 'axe'], ['mace', 'Mace / Morning Star / Flail', 'mace'],
  ['hamm', 'Hammer', 'hamm'], ['club', 'Club', 'club'], ['pole', 'Polearm', 'pole'], ['spea', 'Spear', 'spea'],
  ['staf', 'Staff', 'staf'], ['wand', 'Wand', 'wand'], ['scep', 'Scepter', 'scep'], ['knif', 'Dagger', 'knif'],
  ['h2h', 'Assassin claw', 'h2h'], ['bow', 'Bow', 'bow'], ['xbow', 'Crossbow', 'xbow'], ['orb', 'Sorceress orb', 'orb']
];
const typeLabels = { tors: 'Body Armor', helm: 'Helms', shld: 'Shields and Grimoires', grim: 'Grimoires', head: 'Necromancer Shields', ashd: 'Paladin Shields', pala: 'Paladin Shields', weap: 'Weapons', mele: 'Melee Weapons', miss: 'Bows and Crossbows', swor: 'Swords', axe: 'Axes', hamm: 'Hammers', mace: 'Maces (Mace, Morning Star, Flail)', club: 'Clubs', scep: 'Scepters', pole: 'Polearms', spea: 'Spears', staf: 'Staves', wand: 'Wands', h2h: 'Assassin Claws', knif: 'Daggers' };
function expand(code, param, lo, hi) {
  if (!groups[code]) return [{code, param, lo, hi}];
  const g = groups[code];
  assert(g.PickMode === '0', `Unsupported random property group ${code}`);
  return Array.from({length: 8}, (_, j) => j + 1).filter(i => g['Prop' + i]).flatMap(i => expand(g['Prop' + i], range(g['ParMin' + i], g['ParMax' + i]), g['ModMin' + i], g['ModMax' + i]));
}
function stat({code, param, lo, hi}) {
  let label = props[code]?.['*Tooltip'] || '';
  const value = range(lo, hi), skill = skills[param] || param;
  if (/^abs-(?:fire|cold|ltng|mag)%?$/.test(code)) {
    const kind = {fire:'Fire', cold:'Cold', ltng:'Lightning', mag:'Magic'}[code.split('-')[1].replace('%','')];
    return code.endsWith('%') ? `${kind} Absorb ${value}%` : `+${value} ${kind} Absorb`;
  }
  if (code === 'pierce-mag') return `−${value}% to Enemy Magic Resistance`;
  if (code === 'pierce-dmg') return `−${value}% to Enemy Physical Resistance`;
  if (code === 'ease') return `Requirements ${value}%`;
  if (code === 'dur') return `+${value} to Maximum Durability`;
  if (code === 'rep-dur') return `Repairs 1 Durability in ${100 / +(param || lo)} Seconds`;
  if (code === 'reanimate') return `${value}% Reanimate as: Returned`;
  if (code === 'pierce') return `${value}% Piercing Attack`;
  if (code === 'explosivearrow') return `Fires level ${value} Explosive Arrows or Bolts`;
  if (code === 'stupidity') return `Hit Blinds Target${+lo > 1 ? ' +' + value : ''}`;
  if (code === 'skilltab') { assert(tabNames[+param]); return `+${value} to ${tabNames[+param]} Skills`; }
  const events = {'hit-skill':'on Striking', 'att-skill':'on Attack', 'gethit-skill':'When Struck', 'kill-skill':'When You Kill an Enemy', 'death-skill':'When You Die', 'levelup-skill':'When You Level Up'};
  if (events[code]) return `${lo}% Chance to Cast Level ${hi} ${skill} ${events[code]}`;
  if (code === 'aura') return `Level ${value} ${skill} Aura When Equipped`;
  if (code === 'charged') return `Level ${hi} ${skill} (${lo} Charges)`;
  if (code === 'skill' || code === 'oskill') return `+${value} to ${skill}${code === 'skill' ? ' (Class Only)' : ''}`;
  if (code.endsWith('/lvl')) {
    const divisor = /^att/.test(code) ? 2 : 8;
    const perLevel = param ? String(+param / divisor) : range(String(+lo / divisor), String(+hi / divisor));
    const unit = label.replace(/\(Based on Character Level\)/i, '').replace(/^[+#% ]+/, '').trim();
    return `+${perLevel}${label.includes('%') ? '%' : ''} ${unit} per Character Level (rounded down)`;
  }
  if (code === 'dmg-pois') return `Adds ${range(String(Math.floor(+lo * +param / 256)), String(Math.floor(+hi * +param / 256)))} Poison Damage over ${+param / 25} Seconds`;
  if (code === 'dmg-elem') return `Adds ${lo}–${hi} Fire, Lightning and Cold Damage`;
  if (['dmg-fire','dmg-ltng','dmg-mag','dmg-cold','dmg-norm'].includes(code)) return label.replace('#',lo).replace('#',hi) + (code === 'dmg-cold' ? ` (${+param / 25} Seconds, Normal)` : '');
  if (code === 'pois-len') return `Poison Duration: ${range(String(+lo / 25), String(+hi / 25))} Seconds`;
  if (code === 'pois-min' || code === 'pois-max') return `+${range(String(+lo * 25 / 256), String(+hi * 25 / 256))} ${code === 'pois-min' ? 'Minimum' : 'Maximum'} Poison Damage per Second`;
  assert(label && (!label.includes('#') || label.split('#').length === 2), `Missing formatter ${code}`);
  return label.replace('#', value);
}
function properties(r, prefix) {
  const list = [];
  for (let i = 1; i <= (prefix === 'T1' ? 7 : 3); i++) {
    const key = field => prefix === 'T1' ? prefix + field + i : prefix + i + field;
    const code = r[key('Code')];
    if (code) list.push(...expand(code, r[key('Param')], r[key('Min')], r[key('Max')]));
  }
  return list;
}
function completedStats(source) {
  const merged = new Map(), elements = new Map();
  const elementalCodes = {'dmg-fire':'fire','dmg-ltng':'ltng','dmg-cold':'cold','dmg-mag':'mag','dmg-norm':'physical'};
  const scalarAliases = {swing1:'swing2',swing3:'swing2',cast1:'cast2',cast3:'cast2',balance1:'balance2',balance3:'balance2',move1:'move2',move3:'move2',block1:'block2',block3:'block2'};
  const flags = new Set(['indestruct','ethereal','nofreeze','half-freeze','ignore-ac','noheal','knock','rip','explosivearrow']);
  let poison = null;
  function add(code,param,lo,hi) {
    code=scalarAliases[code]||code;
    if (/^(?:skill|oskill|aura|charged|.*-skill)$/.test(code)) param=skills[param]||param;
    const key=code+'|'+param, old=merged.get(key);
    if (!old) merged.set(key,{code,param,lo:String(lo),hi:String(hi)});
    else if (flags.has(code)) { old.lo=String(Math.max(+old.lo,+lo));old.hi=String(Math.max(+old.hi,+hi)); }
    else if (code.endsWith('/lvl')) {
      old.param=String(+(old.param||old.lo)+ +(param||lo));old.lo='';old.hi='';
    } else if (code==='charged'||code==='aura'||code.endsWith('-skill')) merged.set(key+'|'+merged.size,{code,param,lo:String(lo),hi:String(hi)});
    else {old.lo=String(+old.lo + +lo);old.hi=String(+old.hi + +hi);}
  }
  function element(kind, min, max, length=0) {
    if(!elements.has(kind)) elements.set(kind,{minLo:0,minHi:0,maxLo:0,maxHi:0,length:0});
    const e=elements.get(kind);
    e.minLo+=min[0];e.minHi+=min[1];e.maxLo+=max[0];e.maxHi+=max[1];e.length+=length;
  }
  for(const s of source) {
    if(s.code==='res-all') {for(const c of ['res-fire','res-cold','res-ltng','res-pois'])add(c,'',s.lo,s.hi);continue;}
    if(s.code==='all-stats') {for(const c of ['str','dex','vit','enr'])add(c,'',s.lo,s.hi);continue;}
    if(s.code==='dmg-pois') {
      poison ||= {min:0,max:0,length:0,count:0};
      poison.min+=+s.lo;poison.max+=+s.hi;poison.length+=+s.param;poison.count++;continue;
    }
    if(s.code==='dmg-elem') {for(const kind of ['fire','ltng','cold'])element(kind,[+s.lo,+s.lo],[+s.hi,+s.hi],kind==='cold'?+s.param:0);continue;}
    if(elementalCodes[s.code]) {element(elementalCodes[s.code],[+s.lo,+s.lo],[+s.hi,+s.hi],s.code==='dmg-cold'?+s.param:0);continue;}
    const single=/^(fire|ltng|cold|mag)-(min|max)$/.exec(s.code);
    if(single) {element(single[1],single[2]==='min'?[+s.lo,+s.hi]:[0,0],single[2]==='max'?[+s.lo,+s.hi]:[0,0]);continue;}
    add(s.code,s.param,s.lo,s.hi);
  }
  // Recombine equal resistances/attributes after adding every rune contribution.
  for(const [codes,combined]of [[['res-fire','res-cold','res-ltng','res-pois'],'res-all'],[['str','dex','vit','enr'],'all-stats']]) {
    const records=codes.map(c=>merged.get(c+'|'));
    if(records.every(Boolean)&&records.every(r=>r.lo===records[0].lo&&r.hi===records[0].hi)){
      const result=new Map();for(const [key,value]of merged){if(key===codes[0]+'|')result.set(combined+'|',{...value,code:combined});else if(!codes.some(c=>key===c+'|'))result.set(key,value);}
      merged.clear();for(const [key,value]of result)merged.set(key,value);
    }
  }
  const lines=[...merged.values()].map(stat);
  for(const [kind,e]of elements){
    const endpoint=(lo,hi)=>lo===hi?String(lo):'('+range(String(lo),String(hi))+')';
    const label={fire:'Fire',ltng:'Lightning',cold:'Cold',mag:'Magic',physical:''}[kind];
    lines.push(`Adds ${endpoint(e.minLo,e.minHi)}–${endpoint(e.maxLo,e.maxHi)} ${label?label+' ':''}Damage${e.length?' ('+e.length/25+' Seconds, Normal)':''}`);
  }
  if(poison){
    // Weapon poison rates add; multiple sources on this item average their lengths.
    const length=Math.floor(poison.length/poison.count);
    lines.push(`Adds ${range(String(Math.floor(poison.min*length/256)),String(Math.floor(poison.max*length/256)))} Poison Damage over ${length/25} Seconds`);
  }
  return lines;
}
const rotwNames = new Set(['Authority','Void','Coven','Vigilance','Ritual']);
const eraLabels = {lod:'Diablo II / LoD', d2r:'New in D2R', rotw:'New in RotW', razc:'Custom razc'};
const rows = table('runes').filter(r => r.complete === '1');
const entries = rows.map(r => {
  const runeCodes = Array.from({length:6}, (_,i)=>r['Rune'+(i+1)]).filter(Boolean);
  assert(runeCodes.length >= 2 && runeCodes.every(c => gems[c] && misc[c]), r.Name);
  const allowed = Array.from({length:6}, (_,i)=>r['itype'+(i+1)]).filter(Boolean);
  const excluded = Array.from({length:3}, (_,i)=>r['etype'+(i+1)]).filter(Boolean);
  const fits = bases.filter(b => +b.gemsockets >= runeCodes.length && Math.max(...[b.type,b.type2].filter(Boolean).map(type => +(itemtypes[type]?.MaxSockets3 || 0))) >= runeCodes.length && allowed.some(t => isType(b.type,t)||isType(b.type2,t)) && !excluded.some(t => isType(b.type,t)||isType(b.type2,t)));
  assert(fits.length, `No compatible base for ${r.Name}`);
  const types = filters.filter(([, ,target]) => fits.some(b=>isType(b.type,target)||isType(b.type2,target))).map(([id])=>id);
  const name = strings[r.Name] || r['*Rune Name'];
  const era = !official[r.Name] || official[r.Name].complete !== '1' ? 'razc' : rotwNames.has(r['*Rune Name']) ? 'rotw' : /D2R/.test(r['*Patch Release']) ? 'd2r' : 'lod';
  const relevantKeys = Object.keys(r).filter(k=>/^(Rune\d|[ie]type\d|T1|complete|disallow|firstLadder|lastLadder)/.test(k));
  const changed = era !== 'razc' && relevantKeys.some(k=>r[k] !== (official[r.Name]?.[k] || ''));
  const wordStats = properties(r,'T1');
  const variants = [...new Set(fits.map(b=>b.gemapplytype))].map(mode => {
    const prefix = {'0':'weaponMod','1':'helmMod','2':'shieldMod'}[mode]; assert(prefix, `Unexpected gem mode ${mode}`);
    const sourceStats = [...wordStats,...runeCodes.flatMap(c=>properties(gems[c],prefix))];
    const label = mode === '2' ? (fits.some(b=>isType(b.type,'grim')) ? 'In shields / grimoires' : 'In shields') : mode === '1' ? (fits.some(b=>isType(b.type,'tors')) ? 'In body armor' : 'In helms') : 'In weapons';
    return {mode, label, types: filters.filter(([, ,target])=>fits.some(b=>b.gemapplytype===mode && (isType(b.type,target)||isType(b.type2,target)))).map(([id])=>id), stats:completedStats(sourceStats)};
  });
  const bonuses=variants[0].stats.filter(s=>variants.every(v=>v.stats.includes(s)));
  for(const v of variants)v.stats=v.stats.filter(s=>!bonuses.includes(s));
  const aliases = [r['*Rune Name']];
  const id=slug(name);
  const oldId=slug(r['*Rune Name']);
  const runeNames=runeCodes.map(c=>gems[c].name.replace(/ Rune$/,''));
  const visibleTypes = allowed.filter(t=>!allowed.some(other=>other!==t&&isType(t,other)));
  return {id,oldId,key:r.Name,name,aliases,era,changed,sockets:runeCodes.length,level:Math.max(...runeCodes.map(c=>+misc[c].levelreq)),runes:runeNames,allowed:visibleTypes.map(t=>{assert(typeLabels[t],t);return t==='shld'&&!fits.some(b=>isType(b.type,'grim'))?'Shields':typeLabels[t]}),excluded:excluded.map(t=>typeLabels[t]||t),types,bonuses,variants};
}).sort((a,b)=>a.name.localeCompare(b.name,'en'));
assert(new Set(entries.map(r=>r.id)).size===entries.length);
function card(r) {
  let keywords=[r.name,...r.aliases,...r.runes,...r.allowed,...r.bonuses,...r.variants.flatMap(v=>v.stats)].join(' ');
  for (const [phrase,short] of [['Faster Cast Rate','FCR'],['Faster Hit Recovery','FHR'],['Increased Attack Speed','IAS'],['Attack Rating','AR'],['Crushing Blow','CB'],['Deadly Strike','DS'],['Life stolen','LL'],['Mana stolen','ML'],['All Resistances','all res']]) if (keywords.toLowerCase().includes(phrase.toLowerCase())) keywords+=' '+short;
  const list = lines => '<ul class="stats">'+lines.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
  return `<tr class="runeword" id="${r.id}" data-types="${r.types.join(' ')}" data-sockets="${r.sockets}" data-era="${r.era}" data-runes="${r.runes.join(' ').toLowerCase()}" data-search="${esc(keywords.toLowerCase())}" data-key="${r.key}">
  <td class="word-name">${r.oldId!==r.id?`<span id="${r.oldId}" class="anchor"></span>`:''}<b><a href="#${r.id}">${esc(r.name)}</a></b><br><small>${eraLabels[r.era]}${r.changed?'<br><span class="modified">Modified in razc</span>':''}</small></td>
  <td class="word-base"><b>${r.sockets} Sockets</b><br>${r.allowed.map(esc).join('<br>')}${r.excluded.length?'<br>(except '+r.excluded.map(esc).join(', ')+')':''}<br><br><small>Required Level: ${r.level}*</small></td>
  <td class="rune-order">${r.runes.map(esc).join(' + ')}</td>
  <td class="word-stats">${list(r.bonuses)}${r.variants.filter(v=>v.stats.length).map(v=>`<div class="rune-variant" data-types="${v.types.join(' ')}"><h4>${v.label}</h4>${list(v.stats)}</div>`).join('')}</td></tr>`;
}
const content = `<div class="runewords-page">
<p>Current <b>razc</b> recipes and bonuses, updated for Diablo II: Resurrected <b>3.4.95032</b>.</p>
<form id="filters" class="filters" role="search" aria-label="Filter rune words"><div class="filter-fields"><label for="search">Search name, rune or bonus<br><input id="search" name="q" type="search" placeholder="e.g. Vex, fire, skills..." autocomplete="off"></label>
<label for="type">Item Type<br><select id="type" name="type"><option value="all">All Item Types</option>${filters.map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('')}</select></label><button type="reset">Clear Filters</button></div>
<fieldset><legend>Sockets</legend>${[2,3,4,5,6].map(n=>`<label><input type="checkbox" name="sockets" value="${n}"> ${n}</label>`).join('')}<small> No selection shows all.</small></fieldset>
<fieldset><legend>Edition</legend>${Object.entries(eraLabels).map(([id,label])=>`<label><input type="checkbox" name="era" value="${id}"> ${label}</label>`).join('')}</fieldset>
<details class="rules"><summary>Rune Word Rules and Notes</summary><ul><li>Use a non-magical item with exactly the required number of sockets. Insert the runes in the order shown.</li><li>Completed Stats include the bonuses from all inserted runes. Separate headings appear only for bonuses that differ between item types.</li><li>* Required Level is the highest rune requirement. The base item may require a higher level. Base damage, defense, staffmods and superior bonuses are not included.</li><li>Filters include only base types that can have enough sockets. Grimoires use shield rune bonuses. Maces do not include hammers or scepters.</li><li>These are razc values. “Modified in razc” indicates a change from the official 3.4 tables. Existing saved items may have older rolls. Edition labels show when a rune word was introduced, not online availability.</li></ul></details></form>
<noscript><p>Enable JavaScript to use the filters. All rune words and bonuses remain readable without it.</p></noscript>
<p id="result-count" role="status" aria-live="polite">${entries.length} rune words</p><div id="empty" hidden><b>No matching rune words.</b><p>Try another search or remove a filter.</p><button type="button" id="clear-empty">Clear All Filters</button></div>
<div class="rune-table-scroll"><table id="runewords" class="rune-table" border="0" cellpadding="5" cellspacing="1" width="100%"><thead><tr><th>Rune Word</th><th>Allowed Items</th><th>Rune Order</th><th>Completed Stats</th></tr></thead><tbody>${entries.map(card).join('\n')}</tbody></table></div></div>`;
const html = fs.readFileSync(path.join(__dirname,'runewords-shell.html'),'utf8').replace('{{RUNEWORDS_CONTENT}}',content);
const writes = new Map([['runewords.html',html]]);
function redirect(query,title) { return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} – razc</title><meta http-equiv="refresh" content="0;url=runewords.html${query}"><script>location.replace('runewords.html${query}'+location.hash)</script></head><body bgcolor="black" text="#AFAFAF" link="#928A70"><p><a href="runewords.html${query}">${title} – open the updated Rune Words page</a></p></body></html>\n`; }
for (const file of ['runewords-original.html','runewords-110.html','runewords-111.html']) writes.set(file,redirect('', 'All Rune Words'));
writes.set('runewords-d2r.html',redirect('?era=d2r,rotw','New D2R and Reign of the Warlock Rune Words'));
const manifest={version:'3.4.95032',count:entries.length,eras:Object.fromEntries(Object.keys(eraLabels).map(e=>[e,entries.filter(r=>r.era===e).length])),modified:entries.filter(r=>r.changed).map(r=>r.name)};
if (process.argv.includes('--check')) {
  for (const [file,content] of writes) assert(fs.readFileSync(path.join(out,file),'utf8')===content, `Outdated generated page: ${file}`);
} else for (const [file,content] of writes) fs.writeFileSync(path.join(out,file),content);
if (process.argv.includes('--audit')) fs.writeFileSync(path.join(repo,'migration_tools/runewords-docs-audit.json'),JSON.stringify({manifest,entries},null,2));
console.log(JSON.stringify(manifest,null,2));
