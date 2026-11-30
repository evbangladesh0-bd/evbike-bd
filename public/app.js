// app.js
let loadRemote, initAdmin, submitListing, logLead;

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
function toast(m){ const t=$('toast'); if(!t) return; t.textContent=m; t.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('show'),2200); }

const I18N = {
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
  document.querySelectorAll('[data-i]').forEach(el => { 
    const dict = I18N[el.dataset.i]; 
    if(!dict) return; 
    const v = dict[lang==='bn'?0:1]; 
    el.hasAttribute('data-html') || /<|&/.test(v) ? el.innerHTML = v : el.textContent = v; 
  });
  document.querySelectorAll('[data-ip]').forEach(el => {
    const dict = I18N[el.dataset.ip];
    if(dict) el.placeholder = dict[lang==='bn'?0:1];
  });
  if($('langBtn')) $('langBtn').textContent = L('English','বাংলা');
  renderAll();
}

const merge = (base, rem) => { 
  const m = new Map(base.map(b => [b.id, b])); 
  rem.forEach(r => m.set(r.id, {...m.get(r.id), ...r})); 
  return [...m.values()].filter(b => !b.deleted); 
};

let bikes = typeof BIKES !== 'undefined' ? BIKES.slice() : [], showrooms = typeof SHOWROOMS !== 'undefined' ? SHOWROOMS.slice() : [];
let banners = {}, offers = [];

const st = {offer:false, mapBrand:'', brand:'all', price:'all', type:'all', div:'all', q:'', limit:24, loc:null};
const PRICES = [['all','সব দাম','Any price'],['u1','১ লাখের নিচে','Under 1 lakh'],['m','১–১.৫ লাখ','1–1.5 lakh'],['o','১.৫ লাখ+','1.5 lakh+']];
const TYPES = [['all','সব ধরন','All types'],['Scooter','স্কুটার','Scooter'],['Sport','স্পোর্ট','Sport'],['Motorcycle','মোটরসাইকেল','Motorcycle']];
const typeName = t => { const x = TYPES.find(y => y[0]===t); return x ? L(x[1],x[2]) : t; };
const priceOk = p => st.price==='all' || (st.price==='u1'&&p<100000) || (st.price==='m'&&p>=100000&&p<=150000) || (st.price==='o'&&p>150000);

const chip = (act, v, label, on) => `<button class="chip ${on?'active':''}" data-act="${act}" data-v="${esc(v)}">${esc(label)}</button>`;

function renderChips(){
  try {
    const brands = ['all', ...new Set(bikes.map(b=>b.brand))].sort((a,b)=>a==='all'?-1:b==='all'?1:a.localeCompare(b));
    if($('brandChips')) $('brandChips').innerHTML = brands.map(b=>chip('brand',b,b==='all'?L('সব ব্র্যান্ড','All brands'):b,st.brand===b)).join('');
    if($('priceChips')) $('priceChips').innerHTML = PRICES.map(([v,b,e])=>chip('price',v,L(b,e),st.price===v)).join('');
    if($('typeChips')) $('typeChips').innerHTML = TYPES.filter(([v])=>v==='all'||bikes.some(b=>b.type===v)).map(([v,b,e])=>chip('type',v,L(b,e),st.type===v)).join('') + chip('offer','1',L('🔥 অফার আছে','🔥 Has offer'),st.offer);
    const divs = ['all', ...new Set(showrooms.map(s=>s.division).filter(Boolean))].sort((a,b)=>a==='all'?-1:b==='all'?1:a.localeCompare(b));
    if($('divChips')) $('divChips').innerHTML = divs.map(d=>chip('div',d,d==='all'?L('সব বিভাগ','All divisions'):d,st.div===d)).join('');
  } catch (e) { console.error("Error rendering chips", e); }
}

function renderBikes(){
  try {
    const q = st.q.toLowerCase();
    const list = bikes.filter(b => (st.brand==='all'||b.brand===st.brand) && (st.type==='all'||b.type===st.type) && priceOk(b.price) && (!st.offer || offersFor(b).length) && (!q || `${b.brand} ${b.name}`.toLowerCase().includes(q))).sort((a,b)=>a.price-b.price);
    
    if($('resultCount')) $('resultCount').textContent = nf(list.length) + L('টি মডেল',' models');
    
    if($('bikeGrid')) {
      if(!list.length) {
        $('bikeGrid').innerHTML = `<div class="empty" style="grid-column:1/-1">${L('কোনো মডেল মেলেনি। ফিল্টার বদলে দেখুন।','No models found. Try changing filters.')}</div>`;
        return;
      }
      
      const html = list.map(b => {
        try {
          return `<article class="bike-card">
            <div class="thumb" data-act="open" data-v="${esc(b.id)}">
              ${safeImg(b.image)?`<img src="${safeImg(b.image)}" alt="${esc(b.name)}" loading="lazy" style="${imgStyle(b)}" onerror="this.style.display='none';this.parentElement.innerHTML='🏍️';">`:'🏍️'}
              <span class="range-badge">${nf(b.range)} ${L('কিমি','km')}</span>
            </div>
            <div class="body">
              <div class="brandline">${esc(b.brand)}</div>
              <h3>${esc(b.name)}</h3>
              <div class="price"><small>${L('আনুমানিক দাম','Est. price')}</small>${tk(b.price)}</div>
              ${offerBadge(b)}
              <div class="spec-row">
                <div><b>${nf(b.range)} ${L('কিমি','km')}</b><small>${L('রেঞ্জ','Range')}</small></div>
                <div><b>${nf(b.speed)}</b><small>${L('টপ স্পিড','Top speed')}</small></div>
                <div><b>${nf(b.motor)}W</b><small>${L('মোটর','Motor')}</small></div>
              </div>
              <div class="btns"><button class="btn-primary" data-act="open" data-v="${esc(b.id)}">${L('বিস্তারিত','Details')}</button></div>
            </div>
          </article>`;
        } catch (err) {
          console.error("Bike render error:", b, err);
          return '';
        }
      }).join('');
      
      $('bikeGrid').innerHTML = html;
    }
  } catch (e) { console.error("Error in renderBikes", e); }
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
  const logo = typeof BRAND_LOGOS !== 'undefined' && BRAND_LOGOS[s.brand], ini = esc(initials(s.brand));
  const inner = logo ? `<img src="${esc(logo)}" alt="" onerror="this.replaceWith(document.createTextNode('${ini}'))">` : ini;
  const z = logo ? 40 : 30;
  return L_.divIcon({className:'ev-pin', html:`<span class="dot ${logo?'lg':''}" style="background:${brandColor(s.brand)}">${inner}</span><span class="lbl">${esc(s.brand)}</span>`, iconSize:[z,z], iconAnchor:[z/2,z/2], popupAnchor:[0,-z/2]});
}

let map, layer;
function renderShowrooms(){
  try {
    let l = showrooms.filter(s => st.div==='all' || s.division===st.div);
    if(st.loc) l = l.map(s=>({...s,_d:dist(st.loc.lat,st.loc.lng,s.lat,s.lng)})).sort((a,b)=>a._d-b._d);
    if($('showroomCount')) $('showroomCount').textContent = nf(l.length) + L('টি শোরুম',' showrooms');
    if($('showroomGrid')) $('showroomGrid').innerHTML = l.slice(0, st.limit).map(s=>srCard(s)).join('') || `<div class="empty">${L('কোনো শোরুম নেই','No showrooms')}</div>`;
    if($('moreBtn')) $('moreBtn').style.display = l.length > st.limit ? 'block' : 'none';
    if(layer) layer.clearLayers();
    l.filter(s => !st.mapBrand || s.brand === st.mapBrand).forEach(s => { 
      if(isFinite(s.lat)&&isFinite(s.lng) && layer) L_.marker([s.lat,s.lng],{icon:pinIcon(s)}).bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.address)}<br><a href="${dir(s)}" target="_blank" rel="noopener">Direction</a>${s.phone?`<a href="${tel(s.phone)}">Call</a>`:''}${wa(s.phone)?`<a href="${wa(s.phone)}" target="_blank" rel="noopener">WhatsApp</a>`:''}`).addTo(layer); 
    });
    if(st.mapBrand && layer){ try{ map.fitBounds(layer.getBounds().pad(.2)); }catch{} }
  } catch(e) { console.error("Showrooms render error", e); }
}

function renderLegend(){
  try {
    const lg = $('mapLegend'); if(!lg) return;
    lg.classList.toggle('has-sel', !!st.mapBrand);
    lg.innerHTML = [...new Set(showrooms.map(s=>s.brand))].sort().map(b=>`<span data-act="legend" data-v="${esc(b)}" class="${st.mapBrand===b?'on':''}"><i style="background:${brandColor(b)}"></i>${esc(b)}</span>`).join('');
  } catch(e) { console.error("Legend error", e); }
}

function renderAll(){
  try { renderLegend(); } catch(e) { console.error(e); }
  try { renderChips(); } catch(e) { console.error(e); }
  try { renderBikes(); } catch(e) { console.error(e); }
  try { renderShowrooms(); } catch(e) { console.error(e); }
  try { renderBanner(); } catch(e) { console.error(e); }
  
  if($('statBikes')) $('statBikes').textContent = nf(bikes.length)+'+'; 
  if($('statBrands')) $('statBrands').textContent = nf(new Set(bikes.map(b=>b.brand)).size)+'+'; 
  if($('statShowrooms')) $('statShowrooms').textContent = nf(showrooms.length)+'+';
}

function openBike(id){
  const b = bikes.find(x=>x.id===id); if(!b) return;
  track('view',{brand:b.brand,bike:b.brand+' '+b.name});
  let l = showrooms.filter(s => s.brand.includes(b.brand) || b.brand.includes(s.brand));
  if(st.loc) l = l.map(s=>({...s,_d:dist(st.loc.lat,st.loc.lng,s.lat,s.lng)})).sort((a,c)=>a._d-c._d);
  const desc = b.desc || L(`${b.brand} ${b.name} — ${nf(b.range)} কিমি রেঞ্জ ও ${nf(b.speed)} কিমি/ঘণ্টা টপ স্পিড। শোরুমে টেস্ট রাইড নিয়ে দাম, স্টক ও ওয়ারেন্টি লিখিতভাবে নিশ্চিত করুন।`, `${b.brand} ${b.name} — ${nf(b.range)} km range and ${nf(b.speed)} km/h top speed. Take a test ride and confirm price, stock and warranty in writing.`);
  if($('bikeModalBody')) $('bikeModalBody').innerHTML = `<button class="modal-close" data-act="close">✕</button>
    ${safeImg(b.image)?`<img src="${safeImg(b.image)}" alt="${esc(b.name)}" style="border-radius:12px;margin-bottom:14px; background:#e8f5ee;" onerror="this.style.display='none';">`:''}
    <span style="color:var(--brand);font-weight:800">${esc(b.brand)} • ${esc(typeName(b.type))}</span>
    <h2 style="font-size:26px;font-weight:800">${esc(b.name)}</h2><div style="font-size:26px;font-weight:800;margin-top:6px">${tk(b.price)}</div>
    <div class="m-stats"><div><small>${L('রেঞ্জ','Range')}</small>${nf(b.range)} ${L('কিমি','km')}</div><div><small>${L('টপ স্পিড','Top speed')}</small>${nf(b.speed)}</div><div><small>${L('মোটর','Motor')}</small>${nf(b.motor)}W</div><div><small>${L('ধরন','Type')}</small>${esc(typeName(b.type))}</div></div>
    <p style="color:var(--muted);white-space:pre-line">${esc(desc)}</p>
    <div class="modal-actions"><a class="p" href="https://evcharger.bd" target="_blank" rel="noopener">🔌 ${L('এই বাইকের চার্জার দেখুন','Find a charger')}</a></div>
    ${offerList(b)}<h4>${esc(b.brand)} ${L('-এর শোরুম',' showrooms')} (${nf(l.length)})</h4>
    <div class="showroom-grid">${l.slice(0,6).map(s=>srCard(s,b)).join('') || `<div class="empty">${L('এই ব্র্যান্ডের শোরুম এখনো তালিকায় নেই','No showrooms listed for this brand yet')}</div>`}</div>`;
  if($('bikeModal')) { $('bikeModal').classList.add('show'); document.body.style.overflow='hidden'; }
}
const closeAll = () => { document.querySelectorAll('.modal-overlay').forEach(m=>m.classList.remove('show')); document.body.style.overflow=''; };

function nearMe(){
  if(st.loc){ st.loc=null; if($('nearBanner')) $('nearBanner').classList.remove('show'); return renderShowrooms(); }
  if(!navigator.geolocation) return toast(L('এই ব্রাউজারে লোকেশন সাপোর্ট নেই','Location is not supported'));
  toast(L('অবস্থান খোঁজা হচ্ছে…','Finding your location…'));
  navigator.geolocation.getCurrentPosition(p => {
    st.loc = {lat:p.coords.latitude, lng:p.coords.longitude}; st.limit = 24;
    if($('nearBanner')) $('nearBanner').classList.add('show'); if(map) map.setView([st.loc.lat,st.loc.lng], 11); renderShowrooms();
    if($('showrooms')) $('showrooms').scrollIntoView({behavior:'smooth'});
  }, () => toast(L('লোকেশনের অনুমতি পাওয়া যায়নি','Location permission denied')), {timeout:10000});
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if(!t) return;
  const a = t.dataset.act, v = t.dataset.v;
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
  if(a==='near') return nearMe();
  if(a==='goto') return $(t.dataset.id).scrollIntoView({behavior:'smooth'});
  if(a==='lang'){ lang = lang==='bn'?'en':'bn'; try{ localStorage.setItem('lang',lang); }catch{} applyLang(); }
  if(a==='open-listing'){ if($('listingModal')) { $('listingModal').classList.add('show'); document.body.style.overflow='hidden'; } }
});

document.addEventListener('keydown', e => { if(e.key==='Escape') closeAll(); });
if($('searchInput')) $('searchInput').addEventListener('input', e => { st.q=e.target.value.trim(); renderBikes(); });
if($('searchForm')) $('searchForm').addEventListener('submit', e => { e.preventDefault(); $('bikes').scrollIntoView({behavior:'smooth'}); });

let clicks=0, timer; 
if($('mainLogo')) $('mainLogo').addEventListener('click', e => { clicks++; clearTimeout(timer); if(clicks>=5){ e.preventDefault(); clicks=0; if($('adminModal')) $('adminModal').classList.add('show'); } else timer=setTimeout(()=>clicks=0,2000); });

if($('listingForm')) $('listingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if(!submitListing) return alert("Firebase is still loading. Please wait a moment.");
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

function renderBanner(){
  try {
    const el = $('brandBanner'); if(!el) return;
    const by = {}; bikes.forEach(b => (by[b.brand] ||= []).push(b));
    const list = Object.keys(by).filter(k => !(banners[k] && banners[k].hidden)).sort((a,b) => by[b].length - by[a].length || a.localeCompare(b));
    el.innerHTML = list.map(k => {
      const items = by[k], min = Math.min(...items.map(i => i.price)), cfg = banners[k] || {};
      const img = safeImg(cfg.image) || safeImg((items.find(i => safeImg(i.image)) || {}).image);
      const logo = typeof BRAND_LOGOS !== 'undefined' && BRAND_LOGOS[k];
      return `<div class="bn-slide" data-act="banner" data-v="${esc(k)}" style="--c:${brandColor(k)}">${img ? `<img class="bn-img" src="${img}" alt="${esc(k)}" loading="lazy" style="object-fit:${cfg.fit === 'contain' ? 'contain' : 'cover'};object-position:${esc(cfg.pos || '50% 50%')}; background:#e8f5ee;" onerror="this.style.display='none';">` : ''}<div class="bn-txt">${logo ? `<img class="bn-logo" src="${esc(logo)}" alt="">` : ''}<h3>${esc(cfg.title || k)}</h3><p>${nf(items.length)} ${L('টি মডেল','models')} • ${L('দাম শুরু','From')} ${tk(min)}</p><span class="bn-btn">${L('সব বাইক দেখুন','View all bikes')} →</span></div></div>`;
    }).join('');
  } catch(e) { console.error("Banner render error", e); }
}
let bnPause = 0;
const bnNext = d => { const t = $('brandBanner'); if(!t) return; const w = t.clientWidth; if(d > 0 && t.scrollLeft + w >= t.scrollWidth - 4) t.scrollTo({left:0, behavior:'smooth'}); else t.scrollBy({left:d*w, behavior:'smooth'}); };
setInterval(() => { if(!document.hidden && Date.now() > bnPause) bnNext(1); }, 5000);
if($('brandBanner')){
  $('brandBanner').addEventListener('touchstart', () => { bnPause = Date.now() + 8000; }, {passive:true});
  $('brandBanner').addEventListener('mouseenter', () => { bnPause = Date.now() + 8000; });
}

const dayStr = () => new Date(Date.now() + 216e5).toISOString().slice(0, 10);
function track(type, d){
  if(!logLead) return;
  try { const k = `ld:${dayStr()}:${type}:${d.dealer || d.bike}`; if(localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch {}
  logLead({type, brand:d.brand || '', bike:d.bike || '', dealer:d.dealer || '', area:d.area || '', day:dayStr()});
}
document.addEventListener('click', e => { const a = e.target.closest('[data-lead]'); if(a) track(a.dataset.lead, a.dataset); }, true);

const route = () => {
  const h = location.hash;
  if(h.startsWith('#bike-')) openBike(decodeURIComponent(h.slice(6)));
  else if(h === '#list'){ if($('listingModal')) { $('listingModal').classList.add('show'); document.body.style.overflow = 'hidden'; } }
};
window.addEventListener('hashchange', route);

const imgStyle = o => `object-fit:${o.imgFit === 'contain' ? 'contain' : 'cover'};object-position:${esc(o.imgPos || '50% 50%')};background:#e8f5ee;`;
const offersFor = b => offers.filter(o => o.bikeId === b.id && o.until >= dayStr() && +o.price > 0 && +o.price < +b.price && showrooms.some(s => s.id === o.shopId)).sort((a, c) => a.price - c.price);
const offerBadge = b => { const f = offersFor(b); return f.length ? `<div class="offer-badge">🔥 ${L('ডিলার অফার','Dealer offer')}: ${tk(f[0].price)} ${L('থেকে','from')} • ${tk(b.price - f[0].price)} ${L('কম','less')}${f.length > 1 ? ` • ${nf(f.length)} ${L('টি শোরুমে','showrooms')}` : ''}</div>` : ''; };
const offerList = b => {
  const f = offersFor(b); if(!f.length) return '';
  return `<h4>🔥 ${L('ডিলার অফার','Dealer offers')}</h4><div class="offer-list">${f.map(o => { const s = showrooms.find(x => x.id === o.shopId), w = wa(s.phone, msgFor(b, o));
    return `<div class="offer-row"><div><b>${tk(o.price)}</b> <small>(${tk(b.price - o.price)} ${L('কম','less')})</small><div>${esc(s.name)} • ${esc(s.area)}</div><small>${L('মেয়াদ','Valid until')} ${esc(o.until)}${o.note ? ' • ' + esc(o.note) : ''}</small></div>${w ? `<a class="wa" data-lead="wa" ${ld(s, b)} href="${w}" target="_blank" rel="noopener">💬 WhatsApp</a>` : `<a class="call" data-lead="call" ${ld(s, b)} href="${tel(s.phone)}">📞</a>`}</div>`; }).join('')}</div><p class="offer-note">${L('দাম ও স্টক ডিলারের কাছে নিশ্চিত করুন।','Confirm price and stock with the dealer.')}</p>`;
};

// ==========================================
// 🚀 INITIALIZATION
// ==========================================
const L_ = window.L;
if($('year')) $('year').textContent = new Date().getFullYear();
map = L_.map('map',{center:[23.8,90.4],zoom:7,minZoom:6,maxBounds:[[19.5,86.5],[28,94.5]],maxBoundsViscosity:.9}); 
L_.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map); 
layer = (L_.markerClusterGroup ? L_.markerClusterGroup({maxClusterRadius:50,showCoverageOnHover:false}) : L_.layerGroup()).addTo(map);
const labels = () => $('map').classList.toggle('show-labels', map.getZoom() >= 9); 
map.on('zoomend', labels); labels();

// 1. ডিফল্ট ডেটা দিয়ে সাইট রেন্ডার
applyLang();

// 2. Firebase ব্যাকগ্রাউন্ডে লোড হবে
import('./firebase.js').then(fb => {
    loadRemote = fb.loadRemote;
    initAdmin = fb.initAdmin;
    submitListing = fb.submitListing;
    logLead = fb.logLead;

    const refresh = async () => {
        // লোকাল ক্যাশে থেকে ডেটা
        const cached = localStorage.getItem('evbike_cached_data');
        if (cached) {
            try {
                const r = JSON.parse(cached);
                bikes = merge(typeof BIKES !== 'undefined' ? BIKES : [], r.bikes || []); 
                banners = r.banners || {}; 
                offers = r.offers || [];
                if(r.showrooms && r.showrooms.length){ 
                    const k = s => s.brand+'|'+s.name; 
                    showrooms = [...new Map([...(typeof SHOWROOMS !== 'undefined' ? SHOWROOMS : []), ...r.showrooms].map(s => [k(s), s])).values()]; 
                }
                renderAll();
            } catch(e) { console.warn("Cache parse error", e); }
        }

        // ফায়ারবেস থেকে নতুন ডেটা
        try {
            const r = await loadRemote();
            try {
                localStorage.setItem('evbike_cached_data', JSON.stringify(r)); 
            } catch (e) {
                console.warn("Storage full, cache could not be saved", e);
            }
            
            bikes = merge(typeof BIKES !== 'undefined' ? BIKES : [], r.bikes || []); 
            banners = r.banners || {}; 
            offers = r.offers || [];
            if(r.showrooms && r.showrooms.length){ 
                const k = s => s.brand+'|'+s.name; 
                showrooms = [...new Map([...(typeof SHOWROOMS !== 'undefined' ? SHOWROOMS : []), ...r.showrooms].map(s => [k(s), s])).values()]; 
            }
            renderAll();
            route();
        } catch(e) {
            console.error("Firebase data fetch failed", e);
        }
    };

    initAdmin({getBikes: () => bikes, getShowrooms: () => showrooms, refresh});
    refresh(); 
}).catch(err => {
    console.error("Failed to load Firebase module", err);
});
