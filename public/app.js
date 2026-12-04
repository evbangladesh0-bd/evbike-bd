// app.js
let loadRemote = async () => ({bikes:[], showrooms:[], banners:{}, offers:[]}), initAdmin = () => {}, submitListing = async () => { throw new Error('Still loading, try again'); }, logLead = () => {};

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lang = 'en'; try { lang = localStorage.getItem('lang') === 'bn' ? 'bn' : 'en'; } catch {}
const L = (b, e) => lang === 'bn' ? b : e;
const nf = n => (+n || 0).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {maximumFractionDigits:0});
const tk = n => '৳' + nf(n);
const num = p => { const d = String(p||'').replace(/\D/g,''); return d ? (d.startsWith('880') ? d : '880' + d.replace(/^0/,'')) : ''; };
const tel = p => 'tel:+' + num(p), wa = (p, t) => /^8801\d{9}$/.test(num(p)) ? 'https://wa.me/' + num(p) + (t ? '?text=' + encodeURIComponent(t) : '') : '';
const dir = s => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;
const safeImg = u => /^(https:\/\/|\/img\/)/.test(u||'') ? esc(u) : '';
function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('show'),2200); }

// এখানে হোম পেজের টেক্সট আপডেট করা হয়েছে
const I18N = {
  nav_near:['কাছের শোরুম','Near Me'], near_t:['আপনার কাছের শোরুম','Showrooms near you'], offers_q:['অফার','Offers'],
  nav_bikes:['বাইক','Bikes'], nav_map:['ম্যাপ','Map'], nav_show:['শোরুম','Showrooms'], brands:['ব্র্যান্ড','Brands'],
  badge:['🌿 যাচাইকৃত শোরুম • সব ব্র্যান্ড • এক জায়গায়','🌿 Verified Showrooms • All Brands • One Place'],
  h1:['বাংলাদেশের সব <span class="hl">ইভি বাইক</span>,<br>দাম ও যাচাইকৃত শোরুম এক জায়গায়','All <span class="hl">EV Bikes</span> in Bangladesh,<br>Prices &amp; Verified Showrooms in One Place'],
  lead:['ইলেকট্রিক বাইক ও স্কুটারের দাম, রেঞ্জ আর স্পিড তুলনা করুন। পেট্রলের খরচ বাঁচান, কাছের যাচাইকৃত শোরুমে টেস্ট রাইড নিন, কল বা WhatsApp-এ সরাসরি কথা বলুন।','Compare EV bike and scooter prices, range and speed. Save on petrol, take a test ride at a verified showroom near you, and call or WhatsApp them directly.'],
  ph:['ব্র্যান্ড বা মডেল — যেমন Yadea, TAILG…','Brand or model — e.g. Yadea, TAILG…'],
  eb_bikes:['সব মডেল • সব দাম','All Models • All Prices'], t_bikes:['আপনার বাজেটে সেরা ইভি বাইক','The Best EV Bike for Your Budget'],
  lbl_brand:['ব্র্যান্ড','Brand'], lbl_price:['দাম','Price'], lbl_type:['ধরন','Type'], eb_map:['লাইভ ম্যাপ','Live Map'],
  banner:['🎯 আপনার অবস্থান থেকে কাছের শোরুম আগে দেখানো হচ্ছে','🎯 Showing showrooms nearest to you first'],
  eb_show:['ঠিকানা • ফোন • WhatsApp • Direction','Address • Phone • WhatsApp • Direction'],
  t_show:['কাছের শোরুমে টেস্ট রাইড নিন','Take a Test Ride at a Showroom Near You'], more:['আরো দেখুন','Show more']
};
function applyLang(){
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i]').forEach(el => { const v = I18N[el.dataset.i][lang==='bn'?0:1]; el.hasAttribute('data-html') || /<|&/.test(v) ? el.innerHTML = v : el.textContent = v; });
  document.querySelectorAll('[data-ip]').forEach(el => el.placeholder = I18N[el.dataset.ip][lang==='bn'?0:1]);
  $('langBtn').textContent = L('English','বাংলা');
  renderAll();
}

const merge = (base, rem) => { const m = new Map(base.map(b => [b.id, b])); rem.forEach(r => m.set(r.id, {...m.get(r.id), ...r})); return [...m.values()].filter(b => !b.deleted); };
let bikes = BIKES.slice(), showrooms = SHOWROOMS.slice();
const st = {nearBrand:'all', nearLimit:12, offer:false, mapBrand:'', brand:'all', price:'all', type:'all', div:'all', q:'', limit:24, loc:null};
const PRICES = [['all','সব দাম','Any price'],['u1','১ লাখের নিচে','Under 1 lakh'],['m','১–১.৫ লাখ','1–1.5 lakh'],['o','১.৫ লাখ+','1.5 lakh+']];
const TYPES = [['all','সব ধরন','All types'],['Scooter','স্কুটার','Scooter'],['Sport','স্পোর্ট','Sport'],['Motorcycle','মোটরসাইকেল','Motorcycle']];
const typeName = t => { const x = TYPES.find(y => y[0]===t); return x ? L(x[1],x[2]) : t; };
const priceOk = p => st.price==='all' || (st.price==='u1'&&p<100000) || (st.price==='m'&&p>=100000&&p<=150000) || (st.price==='o'&&p>150000);

const chip = (act, v, label, on) => `<button class="chip ${on?'active':''}" data-act="${act}" data-v="${esc(v)}">${esc(label)}</button>`;
function renderChips(){
  const brands = ['all', ...new Set(bikes.map(b=>b.brand))].sort((a,b)=>a==='all'?-1:b==='all'?1:a.localeCompare(b));
  $('brandChips').innerHTML = brands.map(b=>chip('brand',b,b==='all'?L('সব ব্র্যান্ড','All brands'):b,st.brand===b)).join('');
  $('priceChips').innerHTML = PRICES.map(([v,b,e])=>chip('price',v,L(b,e),st.price===v)).join('');
  $('typeChips').innerHTML = TYPES.filter(([v])=>v==='all'||bikes.some(b=>b.type===v)).map(([v,b,e])=>chip('type',v,L(b,e),st.type===v)).join('') + chip('offer','1',L('🔥 অফার আছে','🔥 Has offer'),st.offer);
  const divs = ['all', ...new Set(showrooms.map(s=>s.division).filter(Boolean))].sort((a,b)=>a==='all'?-1:b==='all'?1:a.localeCompare(b));
  if($('divChips')) $('divChips').innerHTML = divs.map(d=>chip('div',d,d==='all'?L('সব বিভাগ','All divisions'):d,st.div===d)).join('');
}
function renderBikes(){
  const q = st.q.toLowerCase();
  const list = bikes.filter(b => (st.brand==='all'||b.brand===st.brand) && (st.type==='all'||b.type===st.type) && priceOk(b.price) && (!st.offer || offersFor(b).length) && (!q || `${b.brand} ${b.name}`.toLowerCase().includes(q))).sort((a,b)=>a.price-b.price);
  $('resultCount').textContent = nf(list.length) + L('টি মডেল',' models');
  $('bikeGrid').innerHTML = list.length ? list.map(b => `<article class="bike-card">
    <div class="thumb${safeImg(b.image)?' sk':''}" data-act="open" data-v="${esc(b.id)}">${safeImg(b.image)?`<img src="${safeImg(b.image)}" alt="${esc(b.name)}" loading="lazy" decoding="async" onload="this.parentNode.classList.remove('sk')" onerror="this.parentNode.classList.remove('sk');this.remove()" style="${imgStyle(b)}">`:thumbPh(b)}<span class="range-badge">${nf(b.range)} ${L('কিমি','km')}</span></div>
    <div class="body"><div class="brandline">${esc(b.brand)}</div><h3>${esc(b.name)}</h3>
      <div class="price"><small>${L('আনুমানিক দাম','Est. price')}</small>${tk(b.price)}</div>${offerBadge(b)}
      <div class="spec-row"><div><b>${nf(b.range)} ${L('কিমি','km')}</b><small>${L('রেঞ্জ','Range')}</small></div><div><b>${nf(b.speed)}</b><small>${L('টপ স্পিড','Top speed')}</small></div><div><b>${nf(b.motor)}W</b><small>${L('মোটর','Motor')}</small></div></div>
      <div class="btns"><button class="btn-primary" data-act="open" data-v="${esc(b.id)}">${L('বিস্তারিত','Details')}</button></div></div></article>`).join('')
    : `<div class="empty" style="grid-column:1/-1">${L('কোনো মডেল মেলেনি। ফিল্টার বদলে দেখুন।','No models found. Try changing filters.')}</div>`;
}
const msgFor = (b, o) => 'আসসালামু আলাইকুম, আমি evbike.bd থেকে আপনাদের শোরুমের তথ্য পেয়েছি। ' + (b && o ? `আপনাদের অফারে ${b.brand} ${b.name} ৳${(+o.price).toLocaleString('en-US')} দেখেছি। এটা কি এখনো আছে? বিস্তারিত: https://evbike.bd/#bike-${b.id}` : b ? `${b.brand} ${b.name} (সাইটে দেখানো দাম ৳${(+b.price).toLocaleString('en-US')}) সম্পর্কে জানতে চাই। বাইকটি কি স্টকে আছে? বিস্তারিত: https://evbike.bd/#bike-${b.id}` : 'আপনাদের ইভি বাইকগুলো সম্পর্কে জানতে চাই।');
const ld = (s, b) => `data-brand="${esc(s.brand)}" data-dealer="${esc(s.name)}" data-area="${esc(s.area)}" data-bike="${b ? esc(b.brand + ' ' + b.name) : ''}"`;
const srCard = (s, b) => `<article class="sr-card ${s._d!=null&&s._d<15?'near':''}">
  <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="brand-tag">${esc(s.brand)} • ${esc(s.division)}</span>${s.verified?`<span class="brand-tag ok">✓ ${L('যাচাইকৃত','Verified')}</span>`:''}</div>
  <h3>${esc(s.name)}</h3><div class="sr-area">${esc(s.area)} ${s._d!=null?`<span class="dist">≈ ${s._d.toFixed(1)} ${L('কিমি','km')}</span>`:''}</div>
  <div class="sr-line"><i>📍</i><span>${esc(s.address)}</span></div>
  ${s.hours?`<div class="sr-line"><i>🕒</i><span>${esc(s.hours)}</span></div>`:''}
  ${s.phone?`<div class="sr-line"><i>📞</i><a href="${tel(s.phone)}">${esc(s.phone)}</a></div>`:''}
  <div class="sr-actions"><a class="dir" data-lead="dir" ${ld(s,b)} href="${dir(s)}" target="_blank" rel="noopener">🧭 Direction</a>${s.phone?`<a class="call" data-lead="call" ${ld(s,b)} href="${tel(s.phone)}">📞 ${L('কল','Call')}</a>`:''}${wa(s.phone,msgFor(b))?`<a class="wa" data-lead="wa" ${ld(s,b)} href="${wa(s.phone,msgFor(b))}" target="_blank" rel="noopener">💬 WhatsApp</a>`:''}</div></article>`;
const dist = (a,b,c,d) => { const r=x=>x*Math.PI/180, h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2; return 12742*Math.asin(Math.sqrt(h)); };

const brandColor = b => { let h = 0; for(const c of b) h = (h*31 + c.charCodeAt(0)) % 360; return `hsl(${h} 65% 38%)`; };
const initials = b => b.replace(/[^A-Za-z0-9 ]/g,'').split(' ').filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase() || '?';
function pinIcon(s){
  const logo = logoOf(s.brand), ini = esc(initials(s.brand));
  const inner = logo ? `<img src="${esc(logo)}" alt="" onerror="this.replaceWith(document.createTextNode('${ini}'))">` : ini;
  const z = logo ? 40 : 30;
  return L_.divIcon({className:'ev-pin', html:`<span class="dot ${logo?'lg':''}" style="background:${brandColor(s.brand)}">${inner}</span><span class="lbl">${esc(s.brand)}</span>`, iconSize:[z,z], iconAnchor:[z/2,z/2], popupAnchor:[0,-z/2]});
}

let map, layer;
function renderShowrooms(){
  let l = showrooms.slice();
  if(st.loc) l = l.map(s=>({...s,_d:dist(st.loc.lat,st.loc.lng,s.lat,s.lng)})).sort((a,b)=>a._d-b._d);
  layer.clearLayers();
  l.filter(s => !st.mapBrand || s.brand === st.mapBrand).forEach(s => { if(isFinite(s.lat)&&isFinite(s.lng)) L_.marker([s.lat,s.lng],{icon:pinIcon(s)}).bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.address)}<br><a href="${dir(s)}" target="_blank" rel="noopener">Direction</a>${s.phone?`<a href="${tel(s.phone)}">Call</a>`:''}${wa(s.phone)?`<a href="${wa(s.phone)}" target="_blank" rel="noopener">WhatsApp</a>`:''}`).addTo(layer); });
  if(st.mapBrand){ try{ map.fitBounds(layer.getBounds().pad(.2)); }catch{} }
}
function renderLegend(){
  const lg = $('mapLegend'); if(!lg) return;
  lg.classList.toggle('has-sel', !!st.mapBrand);
  lg.innerHTML = [...new Set(showrooms.map(s=>s.brand))].sort().map(b=>`<span data-act="legend" data-v="${esc(b)}" class="${st.mapBrand===b?'on':''}"><i style="background:${brandColor(b)}"></i>${esc(b)}</span>`).join('');
}
function renderAll(){
  renderLegend(); renderChips(); renderBikes(); renderShowrooms(); renderBanner(); bnUpdate();
  $('statBikes').textContent = nf(bikes.length)+'+'; $('statBrands').textContent = nf(new Set(bikes.map(b=>b.brand)).size)+'+'; $('statShowrooms').textContent = nf(showrooms.length)+'+';
}

function openBike(id){
  const b = bikes.find(x=>x.id===id); if(!b) return;
  track('view',{brand:b.brand,bike:b.brand+' '+b.name});
  let l = showrooms.filter(s => s.brand.includes(b.brand) || b.brand.includes(s.brand));
  if(st.loc){ l = l.map(s=>({...s,_d:dist(st.loc.lat,st.loc.lng,s.lat,s.lng)})).sort((a,c)=>a._d-c._d); const nr = l.filter(s => s._d <= 100); if(nr.length) l = nr; } else l.sort((a,c)=>(c.verified?1:0)-(a.verified?1:0));
  const desc = b.desc || L(`${b.brand} ${b.name} — ${nf(b.range)} কিমি রেঞ্জ ও ${nf(b.speed)} কিমি/ঘণ্টা টপ স্পিড। শোরুমে টেস্ট রাইড নিয়ে দাম, স্টক ও ওয়ারেন্টি লিখিতভাবে নিশ্চিত করুন।`, `${b.brand} ${b.name} — ${nf(b.range)} km range and ${nf(b.speed)} km/h top speed. Take a test ride and confirm price, stock and warranty in writing.`);
  const msg = encodeURIComponent(`Hi, I want to know about ${b.brand} ${b.name}`);
  $('bikeModalBody').innerHTML = `<button class="modal-close" data-act="close">✕</button>
    ${safeImg(b.image)?`<img src="${safeImg(b.image)}" alt="${esc(b.name)}" style="border-radius:12px;margin-bottom:14px">`:''}
    <span style="color:var(--brand);font-weight:800">${esc(b.brand)} • ${esc(typeName(b.type))}</span>
    <h2 style="font-size:26px;font-weight:800">${esc(b.name)}</h2><div style="font-size:26px;font-weight:800;margin-top:6px">${tk(b.price)}</div>
    <div class="m-stats"><div><small>${L('রেঞ্জ','Range')}</small>${nf(b.range)} ${L('কিমি','km')}</div><div><small>${L('টপ স্পিড','Top speed')}</small>${nf(b.speed)}</div><div><small>${L('মোটর','Motor')}</small>${nf(b.motor)}W</div><div><small>${L('ধরন','Type')}</small>${esc(typeName(b.type))}</div></div>
    <p style="color:var(--muted);white-space:pre-line">${esc(desc)}</p>
    <div class="modal-actions"><a class="p" href="https://evcharger.bd" target="_blank" rel="noopener">🔌 ${L('এই বাইকের চার্জার দেখুন','Find a charger')}</a></div>
    ${offerList(b)}<h4>${esc(b.brand)} ${L('-এর শোরুম',' showrooms')} (${nf(l.length)})</h4>${st.loc ? '' : `<button class="btn-outline" style="padding:8px 14px;border-radius:10px;font-size:13px;font-weight:700;margin-bottom:10px" data-act="near-bike" data-v="${esc(b.id)}">📍 ${L('কাছেরগুলো আগে দেখান','Show nearest first')}</button>`}
    <div class="showroom-grid">${l.slice(0,6).map(s=>srCard(s,b)).join('') || `<div class="empty">${L('এই ব্র্যান্ডের শোরুম এখনো তালিকায় নেই','No showrooms listed for this brand yet')}</div>`}</div>`;
  $('bikeModal').classList.add('show'); document.body.style.overflow='hidden';
}
const closeAll = () => { document.querySelectorAll('.modal-overlay').forEach(m=>m.classList.remove('show')); document.body.style.overflow=''; };

st.nearR = 25; st.nearMode = 'near'; st.nearUsed = 25;
const nearBase = () => {
  let l = showrooms.filter(s => st.nearBrand === 'all' || s.brand === st.nearBrand);
  if(!st.loc) return l.slice().sort((a, c) => (c.verified ? 1 : 0) - (a.verified ? 1 : 0) || a.brand.localeCompare(c.brand));
  l = l.map(s => ({...s, _d: dist(st.loc.lat, st.loc.lng, s.lat, s.lng)})).filter(s => isFinite(s._d)).sort((a, c) => a._d - c._d);
  if(st.nearMode === 'all') return l;
  let r = st.nearR; while(l.filter(s => s._d <= r).length < 3 && r < 100) r = r < 50 ? 50 : 100;
  st.nearUsed = r; return l.filter(s => s._d <= r);
};
function renderNear(){
  const brands = ['all', ...new Set(showrooms.map(s => s.brand))].sort((a, c) => a === 'all' ? -1 : c === 'all' ? 1 : a.localeCompare(c));
  $('nearChips').innerHTML = brands.map(b => chip('near-brand', b, b === 'all' ? L('সব ব্র্যান্ড','All brands') : b, st.nearBrand === b)).join('');
  const l = nearBase(), near = !!st.loc && st.nearMode === 'near';
  const shown = near ? l.slice(0, 30) : l.slice(0, st.nearLimit);
  const none = near ? L('১০০ কিমির ভেতরে কোনো শোরুম নেই। উপরের Showrooms বাটনে সব শোরুম দেখুন।','No showrooms within 100 km. Use the Showrooms button to see all.') : L('কোনো শোরুম নেই','No showrooms');
  $('nearGrid').innerHTML = shown.map(s => srCard(s)).join('') || `<div class="empty">${none}</div>`;
  $('nearMore').style.display = !near && l.length > st.nearLimit ? 'block' : 'none';
  $('nearFar').style.display = near && st.nearUsed < 100 ? 'block' : 'none';
  $('nearFar').textContent = L('আরও দূরে দেখুন','See farther') + ' (' + (st.nearUsed < 50 ? 50 : 100) + ' ' + L('কিমি','km') + ')';
  if(near) $('nearMsg').textContent = st.nearUsed > st.nearR
    ? L(`${nf(st.nearR)} কিমির ভেতরে কম শোরুম পাওয়া গেছে, তাই ${nf(st.nearUsed)} কিমির ভেতরের শোরুম দেখানো হচ্ছে`, `Few showrooms within ${st.nearR} km — showing within ${st.nearUsed} km`)
    : L(`📍 আপনার ${nf(st.nearUsed)} কিমির ভেতরের শোরুম`, `📍 Showrooms within ${st.nearUsed} km of you`);
}
function openNear(list){
  st.nearMode = list === 'all' ? 'all' : 'near'; st.nearR = 25; st.nearLimit = 12;
  $('nearModal').classList.add('show'); document.body.style.overflow = 'hidden';
  $('nearTitle').textContent = list === 'all' ? L('সব শোরুম','All showrooms') : L('আপনার কাছের শোরুম','Showrooms near you');
  renderNear();
  const msg = $('nearMsg');
  if(list === 'all'){ msg.textContent = st.loc ? L('📍 আপনার কাছের শোরুম আগে দেখানো হচ্ছে','📍 Nearest first') : ''; return; }
  if(st.loc) return;
  if(!navigator.geolocation){ msg.textContent = L('লোকেশন সাপোর্ট নেই, সব শোরুম দেখানো হচ্ছে','Location not supported — showing all'); return; }
  msg.textContent = L('আপনার অবস্থান খোঁজা হচ্ছে…','Finding your location…');
  navigator.geolocation.getCurrentPosition(p => {
    st.loc = {lat:p.coords.latitude, lng:p.coords.longitude}; renderNear();
    try { map.setView([st.loc.lat, st.loc.lng], 11); } catch {}
  }, () => { msg.textContent = L('লোকেশনের অনুমতি পাওয়া যায়নি, তাই সব শোরুম দেখানো হচ্ছে','Location not allowed — showing all showrooms'); }, {timeout:10000});
}
function nearForBike(id){
  if(!navigator.geolocation) return toast(L('এই ব্রাউজারে লোকেশন সাপোর্ট নেই','Location is not supported'));
  toast(L('অবস্থান খোঁজা হচ্ছে…','Finding your location…'));
  navigator.geolocation.getCurrentPosition(p => { st.loc = {lat:p.coords.latitude, lng:p.coords.longitude}; openBike(id); }, () => toast(L('লোকেশনের অনুমতি পাওয়া যায়নি','Location permission denied')), {timeout:10000});
}

// Event Listeners
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if(!t) return;
  const a = t.dataset.act, v = t.dataset.v;
  if(t.tagName==='A' && t.getAttribute('href')==='#') e.preventDefault();
  if(a==='close'){ if(t.classList.contains('modal-overlay') && e.target!==t) return; return closeAll(); }
  if(a==='brand'||a==='price'||a==='type'){ st[a]=v; renderChips(); return renderBikes(); }
  if(a==='div'){ st.div=v; st.limit=24; renderChips(); return renderShowrooms(); }
  if(a==='legend'){ st.mapBrand = st.mapBrand===v ? '' : v; renderLegend(); return renderShowrooms(); }
  if(a==='more'){ st.limit+=24; return renderShowrooms(); }
  if(a==='offer'){ st.offer = !st.offer; renderChips(); return renderBikes(); }
  if(a==='banner'){ st.brand = v; renderChips(); renderBikes(); return $('bikes').scrollIntoView({behavior:'smooth'}); }
  if(a==='bn-prev') return bnNext(-1);
  if(a==='bn-next') return bnNext(1);
  if(a==='open') return openBike(v);
  if(a==='near') return openNear();
  if(a==='showrooms') return openNear('all');
  if(a==='near-brand'){ st.nearBrand = v; st.nearLimit = 12; return renderNear(); }
  if(a==='near-more'){ st.nearLimit += 12; return renderNear(); }
  if(a==='near-far'){ st.nearR = st.nearUsed < 50 ? 50 : 100; return renderNear(); }
  if(a==='near-bike') return nearForBike(v);
  if(a==='offerjump'){ st.offer = true; renderChips(); renderBikes(); return $('bikes').scrollIntoView({behavior:'smooth'}); }
  if(a==='goto') return $(t.dataset.id).scrollIntoView({behavior:'smooth'});
  if(a==='lang'){ lang = lang==='bn'?'en':'bn'; try{ localStorage.setItem('lang',lang); }catch{} applyLang(); }
  if(a==='open-listing'){ $('listingModal').classList.add('show'); document.body.style.overflow='hidden'; }
});
document.addEventListener('keydown', e => { if(e.key==='Escape') closeAll(); });
$('searchInput').addEventListener('input', e => { st.q=e.target.value.trim(); renderBikes(); });
$('searchForm').addEventListener('submit', e => { e.preventDefault(); $('bikes').scrollIntoView({behavior:'smooth'}); });

// 5-click Admin Access
let clicks=0, timer; 
$('mainLogo').addEventListener('click', e => { clicks++; clearTimeout(timer); if(clicks>=5){ e.preventDefault(); clicks=0; $('adminModal').classList.add('show'); } else timer=setTimeout(()=>clicks=0,2000); });

// Listing Form Submit
$('listingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const msg = $('lsMsg');
    btn.disabled = true; msg.textContent = 'Submitting...'; msg.style.color = 'var(--muted)';
    try {
        await submitListing({
            name: $('lsName').value, brand: $('lsBrand').value, phone: $('lsPhone').value,
            address: $('lsAddress').value, area: $('lsArea').value, division: $('lsDivision').value
        });
        msg.textContent = 'Successfully submitted! Pending admin approval.'; msg.style.color = 'var(--brand)';
        e.target.reset();
        setTimeout(() => closeAll(), 3000);
    } catch (err) {
        msg.textContent = 'Error: ' + err.message; msg.style.color = 'var(--danger)';
        btn.disabled = false;
    }
});

// ---- Brand banner, lead tracking, deep links ----
let banners = {};
function renderBanner(){
  const el = $('brandBanner'); if(!el) return;
  const by = {}; bikes.forEach(b => (by[b.brand] ||= []).push(b));
  const list = Object.keys(by).filter(k => !(banners[k] && banners[k].hidden)).sort((a,b) => ((brandsCfg[b]&&brandsCfg[b].featured)?1:0) - ((brandsCfg[a]&&brandsCfg[a].featured)?1:0) || by[b].length - by[a].length || a.localeCompare(b));
  el.innerHTML = list.map((k, ix) => {
    const items = by[k], min = Math.min(...items.map(i => i.price)), cfg = banners[k] || {};
    const img = safeImg(cfg.image) || safeImg((items.find(i => safeImg(i.image)) || {}).image);
    const logo = logoOf(k);
    return `<div class="bn-slide${img ? ' sk' : ''}" data-act="banner" data-v="${esc(k)}" style="--c:${brandColor(k)}">${img ? `<img class="bn-img" src="${img}" alt="${esc(k)}" ${ix === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" onload="this.parentNode.classList.remove('sk')" onerror="this.parentNode.classList.remove('sk');this.remove()" style="object-fit:${cfg.fit === 'contain' ? 'contain' : 'cover'};object-position:${esc(cfg.pos || '50% 50%')}">` : ''}<div class="bn-txt">${logo ? `<img class="bn-logo" src="${esc(logo)}" alt="">` : ''}${brandsCfg[k] && brandsCfg[k].featured ? '<span class="bn-tag">⭐ Featured</span>' : ''}<h3>${esc(cfg.title || k)}</h3><p>${nf(items.length)} ${L('টি মডেল','models')} • ${L('দাম শুরু','From')} ${tk(min)}</p><span class="bn-btn">${L('সব বাইক দেখুন','View all bikes')} →</span></div></div>`;
  }).join('');
}
let bnPause = 0;
const bnNext = d => { const t = $('brandBanner'); if(!t) return; const w = t.clientWidth; if(d > 0 && t.scrollLeft + w >= t.scrollWidth - 4) t.scrollTo({left:0, behavior:'smooth'}); else t.scrollBy({left:d*w, behavior:'smooth'}); };
setInterval(() => { if(!document.hidden && Date.now() > bnPause) bnNext(1); }, 5000);
$('brandBanner').addEventListener('touchstart', () => { bnPause = Date.now() + 8000; }, {passive:true});
$('brandBanner').addEventListener('mouseenter', () => { bnPause = Date.now() + 8000; });

const dayStr = () => new Date(Date.now() + 216e5).toISOString().slice(0, 10);
function track(type, d){
  try { const k = `ld:${dayStr()}:${type}:${d.dealer || d.bike}`; if(localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch {}
  logLead({type, brand:d.brand || '', bike:d.bike || '', dealer:d.dealer || '', area:d.area || '', day:dayStr()});
}
document.addEventListener('click', e => { const a = e.target.closest('[data-lead]'); if(a) track(a.dataset.lead, a.dataset); }, true);

const route = () => {
  const h = location.hash;
  if(h.startsWith('#bike-')) openBike(decodeURIComponent(h.slice(6)));
  else if(h === '#list'){ $('listingModal').classList.add('show'); document.body.style.overflow = 'hidden'; }
};
window.addEventListener('hashchange', route);

// ---- Dealer offers + image styling ----
let offers = [], brandsCfg = {};
const imgStyle = o => `object-fit:${o.imgFit === 'contain' ? 'contain' : 'cover'};object-position:${esc(o.imgPos || '50% 50%')}`;
const offersFor = b => offers.filter(o => o.bikeId === b.id && o.until >= dayStr() && +o.price > 0 && +o.price < +b.price && showrooms.some(s => s.id === o.shopId)).sort((a, c) => a.price - c.price);
const offerBadge = b => { const f = offersFor(b); return f.length ? `<div class="offer-badge">🔥 ${L('ডিলার অফার','Dealer offer')}: ${tk(f[0].price)} ${L('থেকে','from')} • ${tk(b.price - f[0].price)} ${L('কম','less')}${f.length > 1 ? ` • ${nf(f.length)} ${L('টি শোরুমে','showrooms')}` : ''}</div>` : ''; };
const offerList = b => {
  const f = offersFor(b); if(!f.length) return '';
  return `<h4>🔥 ${L('ডিলার অফার','Dealer offers')}</h4><div class="offer-list">${f.map(o => { const s = showrooms.find(x => x.id === o.shopId), w = wa(s.phone, msgFor(b, o));
    return `<div class="offer-row"><div><b>${tk(o.price)}</b> <small>(${tk(b.price - o.price)} ${L('কম','less')})</small><div>${esc(s.name)} • ${esc(s.area)}</div><small>${L('মেয়াদ','Valid until')} ${esc(o.until)}${o.note ? ' • ' + esc(o.note) : ''}</small></div>${w ? `<a class="wa" data-lead="wa" ${ld(s, b)} href="${w}" target="_blank" rel="noopener">💬 WhatsApp</a>` : `<a class="call" data-lead="call" ${ld(s, b)} href="${tel(s.phone)}">📞</a>`}</div>`; }).join('')}</div><p class="offer-note">${L('দাম ও স্টক ডিলারের কাছে নিশ্চিত করুন।','Confirm price and stock with the dealer.')}</p>`;
};

// ---- Brand logos/featured, banner drag + counter, bike placeholder ----
const logoOf = b => (brandsCfg[b] && brandsCfg[b].logo) || (typeof BRAND_LOGOS !== 'undefined' && BRAND_LOGOS[b]) || '';
const thumbPh = b => { const lg = logoOf(b.brand); return lg ? `<img class="ph-logo" src="${esc(lg)}" alt="${esc(b.brand)}" loading="lazy">` : `<svg class="ph-svg" viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="#19c45e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="44" r="9"/><circle cx="48" cy="44" r="9"/><path d="M16 44l10-18h12l10 18M26 26l-3-8h-6M38 26l4-6h6"/></svg>`; };
const bnUpdate = () => { const t = $('brandBanner'), c = $('bnCount'); if(!t || !c) return; const n = t.children.length; c.textContent = n ? (Math.min(n, Math.round(t.scrollLeft / (t.clientWidth || 1)) + 1)) + ' / ' + n : ''; };
(() => {
  const t = $('brandBanner'); if(!t) return;
  let down = false, sx = 0, sl = 0, moved = false;
  t.addEventListener('scroll', bnUpdate, {passive:true});
  t.addEventListener('pointerdown', e => { if(e.pointerType === 'touch') return; down = true; moved = false; sx = e.clientX; sl = t.scrollLeft; t.classList.add('drag'); });
  window.addEventListener('pointermove', e => { if(!down) return; const dx = e.clientX - sx; if(Math.abs(dx) > 5) moved = true; t.scrollLeft = sl - dx; });
  window.addEventListener('pointerup', () => { if(!down) return; down = false; t.classList.remove('drag'); const w = t.clientWidth || 1; t.scrollTo({left: Math.round(t.scrollLeft / w) * w, behavior:'smooth'}); bnPause = Date.now() + 8000; setTimeout(() => { moved = false; }, 0); });
  t.addEventListener('click', e => { if(moved){ e.stopPropagation(); e.preventDefault(); } }, true);
})();

// Init
const L_ = window.L;
$('year').textContent = new Date().getFullYear();
map = L_.map('map',{center:[23.8,90.4],zoom:7,minZoom:6,maxBounds:[[19.5,86.5],[28,94.5]],maxBoundsViscosity:.9}); L_.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map); layer = (L_.markerClusterGroup ? L_.markerClusterGroup({maxClusterRadius:50,showCoverageOnHover:false}) : L_.layerGroup()).addTo(map);
const labels = () => $('map').classList.toggle('show-labels', map.getZoom() >= 9); map.on('zoomend', labels); labels();
const refresh = async (force = false) => {
  try {
    const r = await loadRemote(force);
    bikes = merge(BIKES, r.bikes || []); banners = r.banners || {}; offers = r.offers || []; brandsCfg = r.brands || {};
    if(r.showrooms && r.showrooms.length){ const k = s => s.brand+'|'+s.name; showrooms = [...new Map([...SHOWROOMS, ...r.showrooms].map(s => [k(s), s])).values()]; }
    renderAll();
  } catch(e) { console.error(e); }
};
// প্রথমে লোকাল ডেটা দিয়ে সাইট দেখানো হয়, Firebase পরে লোড হয় (দ্রুত প্রথম দেখা)
applyLang(); route();
import('./firebase.js').then(fb => {
  ({loadRemote, initAdmin, submitListing, logLead} = fb);
  initAdmin({getBikes: () => bikes, getShowrooms: () => showrooms, refresh: () => refresh(true)});
  refresh(false).then(route);
}).catch(e => console.error(e));
