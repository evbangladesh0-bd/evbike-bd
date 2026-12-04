// firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, getDocs, getDoc, doc, updateDoc, deleteDoc, addDoc, setDoc, query, where, writeBatch } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyB1KRjfU1QYuVN6GCNAUybmNPpE8Qd_23E",
    authDomain: "ev-bike-53505.firebaseapp.com",
    projectId: "ev-bike-53505",
    storageBucket: "ev-bike-53505.firebasestorage.app",
    messagingSenderId: "654742888648",
    appId: "1:654742888648:web:e7401469c0b5385c43c5fd"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
export { db, auth };

// ডেটা লোড
export async function loadRemote(force = false){
    if (!force) {
        try {
            const cached = sessionStorage.getItem('evbike_remote_data');
            if (cached) { const p = JSON.parse(cached); if (Date.now() - p.timestamp < 3600000) return p.data; }
        } catch (e) {}
    }
    let bikes = [], showrooms = [], banners = {}, brands = {}, offers = [];
    try {
        const bSnap = await getDocs(collection(db, "bikes"));
        bSnap.forEach(d => bikes.push({id: d.id, ...d.data()}));
        const sSnap = await getDocs(collection(db, "showrooms"));
        sSnap.forEach(d => showrooms.push({id: d.id, ...d.data()}));
    } catch(e) { console.log("Firebase Load Error", e); }
    try { const c = await getDoc(doc(db, "config", "banners")); if (c.exists()) banners = c.data().items || {}; } catch (e) {}
    try { const c = await getDoc(doc(db, "config", "brands")); if (c.exists()) brands = c.data().items || {}; } catch (e) {}
    try { (await getDocs(query(collection(db, "offers"), where("status", "==", "approved")))).forEach(d => offers.push({ id: d.id, ...d.data() })); } catch (e) {}
    const result = { bikes, showrooms, banners, brands, offers };
    // শুধু আসল ডেটা এলে ক্যাশ করা হয় (Firebase ব্যর্থ হলে খালি ফলাফল জমা থাকবে না)
    if (bikes.length || showrooms.length) { try { sessionStorage.setItem('evbike_remote_data', JSON.stringify({ timestamp: Date.now(), data: result })); } catch (e) {} }
    return result;
}

// ---- Lead tracking + image upload ----
export async function logLead(d) {
    if (auth.currentUser) return;
    try { await addDoc(collection(db, "leads"), { ...d, ts: new Date().toISOString() }); } catch (e) {}
}
async function toBlob(file, max = 800) {
    const bmp = await createImageBitmap(file), r = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/webp', .65));
}
async function uploadImage(file, max) {
    const u = auth.currentUser; if (!u || !file) throw new Error('Login first');
    const blob = await toBlob(file, max);
    const r = await fetch('/api/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + await u.getIdToken(), 'Content-Type': blob.type }, body: blob });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Upload failed'); return j.url;
}

// Listing submit (whitelisted fields only)
export async function submitListing(d) {
    const s = (k, n) => String(d[k] ?? '').trim().slice(0, n);
    return await addDoc(collection(db, "applications"), {
        name: s('name', 100), brand: s('brand', 60), phone: s('phone', 20),
        address: s('address', 200), area: s('area', 80), division: s('division', 30),
        status: 'pending', date: new Date().toISOString()
    });
}

// Admin panel
let ctx = { getBikes: () => [], refresh: async () => {} };
const $ = id => document.getElementById(id);
const content = () => $('adminContent');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function initAdmin({ getBikes, getShowrooms, refresh }) {
    ctx = { getBikes, getShowrooms, refresh };
    $('admLoginBtn').addEventListener('click', async () => {
        try { await signInWithEmailAndPassword(auth, $('admEmail').value, $('admPass').value); }
        catch (e) { $('admMsg').textContent = e.message; }
    });
    $('admLogoutBtn').addEventListener('click', () => signOut(auth));
    $('tabBikes').addEventListener('click', renderAdminBikes);
    $('tabRequests').addEventListener('click', renderAdminRequests);
    $('tabBanners').addEventListener('click', renderAdminBanners);
    $('tabStats').addEventListener('click', renderAdminStats);
    $('tabOffers').addEventListener('click', renderAdminOffers);
    $('tabDealers').addEventListener('click', renderAdminDealers);
    if ($('tabShowrooms')) $('tabShowrooms').addEventListener('click', renderAdminShowrooms);
    if ($('tabBrands')) $('tabBrands').addEventListener('click', renderAdminBrands);
    onAuthStateChanged(auth, user => {
        const on = !!user;
        $('adminLogin').style.display = on ? 'none' : 'block';
        $('adminPanel').style.display = on ? 'block' : 'none';
        if (on) renderAdminBikes();
    });
}



window.editBike = function (id) {
    const b = ctx.getBikes().find(x => x.id === id) || { type: 'Scooter' };
    const f = (k, label, type = 'text') => `<label class="fb-lbl">${label}</label><input class="admin-input" id="eb_${k}" type="${type}" value="${esc(b[k])}">`;
    content().innerHTML = `${f('brand', 'Brand')}${f('name', 'Name')}${f('price', 'Price (৳)', 'number')}${f('range', 'Range (km)', 'number')}${f('speed', 'Top speed (km/h)', 'number')}${f('motor', 'Motor (W)', 'number')}
        <label class="fb-lbl">Type</label><select class="admin-input" id="eb_type">${['Scooter', 'Sport', 'Motorcycle'].map(t => `<option ${b.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
        ${f('image', 'Image (upload or https:// link)')}<input type="file" accept="image/*" onchange="upImg('eb_image',this,'eb')" class="admin-input">${posCtl('eb', b.image, b.imgPos, b.imgFit, '2/1')}
        <label class="fb-lbl">Description</label><textarea class="admin-input" id="eb_desc" rows="3">${esc(b.desc)}</textarea>
        <button class="btn-primary fb-btn" onclick="saveBike('${esc(id)}')">Save</button>
        <button class="btn-outline fb-btn" onclick="renderAdminBikes()">Cancel</button>
        ${id ? `<button class="btn-outline fb-btn" style="color:var(--danger)" onclick="hideBike('${esc(id)}')">এই বাইক লুকান</button>` : ''}
        <p class="fb-msg" id="ebMsg"></p>`;
    prevImg('eb', b.image);
};

window.saveBike = async function (id) {
    const v = k => $('eb_' + k).value.trim();
    const data = { brand: v('brand'), name: v('name'), type: v('type'), image: v('image'), desc: v('desc'),
        price: Number(v('price')), range: Number(v('range')), speed: Number(v('speed')), motor: Number(v('motor')), imgPos: readPos('eb').pos, imgFit: readPos('eb').fit };
    if (!data.brand || !data.name || !(data.price > 0)) return $('ebMsg').textContent = 'Brand, name ও price দিন';
    if (data.image && !/^(https:\/\/|\/img\/)/.test(data.image)) return $('ebMsg').textContent = 'ছবি আপলোড করুন বা https:// লিংক দিন';
    try {
        if (id) await setDoc(doc(db, "bikes", id), data, { merge: true });
        else await addDoc(collection(db, "bikes"), data);
        await ctx.refresh(); renderAdminBikes();
    } catch (e) { $('ebMsg').textContent = 'Error: ' + e.message; }
};

window.hideBike = async function (id) {
    if (!confirm('এই বাইক সাইট থেকে লুকাবেন?')) return;
    try { await setDoc(doc(db, "bikes", id), { deleted: true }, { merge: true }); await ctx.refresh(); renderAdminBikes(); }
    catch (e) { alert('Error: ' + e.message); }
};

async function renderAdminRequests() {
    content().innerHTML = 'Loading...';
    try {
        const snap = await getDocs(collection(db, "applications"));
        let html = '';
        snap.forEach(d => {
            const x = d.data(), p = String(x.phone || '').replace(/\D/g, '');
            const w = p ? 'https://wa.me/' + (p.startsWith('880') ? p : '880' + p.replace(/^0/, '')) : '';
            html += `<div class="fb-row" style="flex-direction:column;align-items:flex-start;">
                <b>${esc(x.name)} (${esc(x.brand)})</b>
                <small>${esc(x.address)}, ${esc(x.area)}, ${esc(x.division)} - ${esc(x.phone)}</small>
                <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
                    ${w ? `<a class="btn-outline" style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700" href="${w}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
                    <button class="btn-primary" onclick="approveReq('${esc(d.id)}')">Approve</button>
                    <button class="btn-outline" onclick="deleteReq('${esc(d.id)}')">Delete</button>
                </div></div>`;
        });
        content().innerHTML = html || 'No pending requests.'; withSearch();
    } catch (e) { content().innerHTML = 'Error loading requests.'; }
}

window.approveReq = async function (id) {
    try {
        const snap = await getDoc(doc(db, "applications", id));
        if (!snap.exists()) return;
        const x = snap.data();
        const ll = (prompt('Google Maps থেকে লোকেশন (lat, lng) পেস্ট করুন, যেমন 23.8103, 90.4125', '') || '').split(',').map(parseFloat);
        if (ll.length < 2 || !isFinite(ll[0]) || !isFinite(ll[1])) return alert('লোকেশন সঠিক নয়, Approve হয়নি');
        await addDoc(collection(db, "showrooms"), {
            brand: x.brand, name: x.name, area: x.area, division: x.division, phone: x.phone, address: x.address,
            lat: ll[0], lng: ll[1], verified: confirm('শোরুমটি কি যাচাই করা হয়েছে? (OK = Verified)')
        });
        await deleteDoc(doc(db, "applications", id));
        await ctx.refresh(); renderAdminRequests();
    } catch (e) { alert('Error: ' + e.message); }
};

window.deleteReq = async function (id) {
    if (!confirm('এই আবেদন বাতিল করবেন?')) return;
    try { await deleteDoc(doc(db, "applications", id)); renderAdminRequests(); }
    catch (e) { alert('Error: ' + e.message); }
};

// ---- Image upload (R2) ----
window.upImg = async function (id, input, pre) {
    try { const u = await uploadImage(input.files[0]); $(id).value = u; if (pre) prevImg(pre, u); } catch (e) { alert(e.message); }
};

// ---- Banners tab ----
let bn = {}, bnBrands = [];
async function renderAdminBanners() {
    content().innerHTML = 'Loading...';
    try { const s = await getDoc(doc(db, "config", "banners")); bn = s.exists() ? (s.data().items || {}) : {}; } catch (e) { bn = {}; }
    drawBanners();
}
function drawBanners() {
    bnBrands = [...new Set(ctx.getBikes().map(b => b.brand))].sort();
    content().innerHTML = `<p class="fb-lbl">প্রতিটি ব্র্যান্ডের ব্যানার ছবি দিন (প্রস্তাবিত ১২০০×৫০০)। ছবি না দিলে বাইকের ছবি বা লোগো দেখাবে।</p><button class="btn-primary fb-btn" onclick="bnSave(this)" style="margin-bottom:12px">Save banners ↑</button>` +
        bnBrands.map((k, i) => { const c = bn[k] || {}; return `<div class="fb-row" style="flex-direction:column;align-items:stretch;gap:6px"><b>${esc(k)}</b>
            ${posCtl('bn' + i, c.image, c.pos, c.fit, '12/5')}
            <input type="file" accept="image/*" onchange="bnUp(${i},this)" class="admin-input">
            <input class="admin-input" placeholder="Title (optional)" value="${esc(c.title)}" onchange="bnSet(${i},'title',this.value)">
            <label><input type="checkbox" ${c.hidden ? 'checked' : ''} onchange="bnSet(${i},'hidden',this.checked)"> ব্যানারে লুকান</label></div>`; }).join('') +
        `<button class="btn-primary fb-btn" onclick="bnSave(this)">Save banners</button><p class="fb-msg" id="bnMsg"></p>`;
    bnBrands.forEach((b, i) => prevImg('bn' + i, (bn[b] || {}).image));
}
window.bnSet = (i, k, v) => { const b = bnBrands[i]; bn[b] = { ...(bn[b] || {}), [k]: v }; };
window.bnUp = async (i, input) => { try { const u = await uploadImage(input.files[0], 1200); syncPos(); bnSet(i, 'image', u); drawBanners(); } catch (e) { alert(e.message); } };
window.bnSave = async (btn) => {
    const t = btn ? btn.textContent : '';
    try {
        if (btn) { btn.disabled = true; btn.textContent = 'Saving… (অপেক্ষা করুন)'; }
        syncPos(); await setDoc(doc(db, "config", "banners"), { items: bn }); await ctx.refresh();
        if ($('bnMsg')) $('bnMsg').textContent = 'Saved ✓'; if (btn) btn.textContent = 'Saved ✓';
    } catch (e) { if ($('bnMsg')) $('bnMsg').textContent = 'Error: ' + e.message; if (btn) btn.textContent = 'Error!'; }
    setTimeout(() => { if (btn) { btn.textContent = t; btn.disabled = false; } }, 2000);
};

// ---- Stats tab ----
let statRows = [];
function renderAdminStats() {
    const m = new Date(Date.now() + 216e5).toISOString().slice(0, 7);
    content().innerHTML = `<label class="fb-lbl">মাস</label><input type="month" id="stMonth" class="admin-input" value="${m}"><button class="btn-primary fb-btn" onclick="loadStats()">দেখুন</button><div id="stOut"></div>`;
    loadStats();
}
window.loadStats = async function () {
    const m = $('stMonth').value, out = $('stOut'); out.textContent = 'Loading...';
    try {
        const snap = await getDocs(query(collection(db, "leads"), where('day', '>=', m + '-01'), where('day', '<=', m + '-31')));
        statRows = []; snap.forEach(d => statRows.push(d.data()));
        const n = t => statRows.filter(r => r.type === t).length;
        const tbl = (title, key, types, cols) => {
            const o = {}; statRows.forEach(r => { if (!types.includes(r.type)) return; const k = r[key] || '-'; (o[k] ||= { view: 0, wa: 0, call: 0, dir: 0 })[r.type]++; });
            const rows = Object.entries(o).sort((a, b) => cols.reduce((s, c) => s + b[1][c[0]], 0) - cols.reduce((s, c) => s + a[1][c[0]], 0)).slice(0, 15);
            return `<h4 style="margin:14px 0 6px">${title}</h4><div style="overflow-x:auto"><table style="width:100%;font-size:13px;border-collapse:collapse"><tr><th align="left"></th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr>${rows.map(([k, v]) => `<tr style="border-top:1px solid #eee"><td>${esc(k)}</td>${cols.map(c => `<td align="center">${v[c[0]]}</td>`).join('')}</tr>`).join('') || '<tr><td>—</td></tr>'}</table></div>`;
        };
        out.innerHTML = `<p style="margin:12px 0"><b>${n('view')}</b> views • <b>${n('wa')}</b> WhatsApp • <b>${n('call')}</b> calls • <b>${n('dir')}</b> directions</p>` +
            tbl('Brand', 'brand', ['wa', 'call', 'dir'], [['wa', 'WhatsApp'], ['call', 'Call'], ['dir', 'Direction']]) +
            tbl('Bike interest', 'bike', ['view', 'wa'], [['view', 'Views'], ['wa', 'WhatsApp']]) +
            tbl('Dealer', 'dealer', ['wa', 'call', 'dir'], [['wa', 'WhatsApp'], ['call', 'Call'], ['dir', 'Direction']]) +
            `<button class="btn-outline fb-btn" onclick="dlCsv()">Download CSV</button>`;
    } catch (e) { out.textContent = 'Error: ' + e.message; }
};
window.dlCsv = () => {
    const h = ['day', 'type', 'brand', 'bike', 'dealer', 'area'];
    const csv = [h.join(','), ...statRows.map(r => h.map(k => '"' + String(r[k] ?? '').replace(/"/g, '""') + '"').join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'leads-' + $('stMonth').value + '.csv'; a.click();
};

// ---- Image position controls (bike + banner) ----
const parsePos = p => { const m = String(p || '').match(/(\d+)%\s+(\d+)%/); return m ? [+m[1], +m[2]] : [50, 50]; };
function posCtl(pre, url, pos, fit, ratio) {
    const [x, y] = parsePos(pos);
    return `<div id="${pre}Prev" style="aspect-ratio:${ratio};background:#e8f5ee;border-radius:10px;overflow:hidden;margin:6px 0"></div>
    <label class="fb-lbl">← → <input type="range" id="${pre}X" min="0" max="100" value="${x}" oninput="prevImg('${pre}')"></label>
    <label class="fb-lbl">↑ ↓ <input type="range" id="${pre}Y" min="0" max="100" value="${y}" oninput="prevImg('${pre}')"></label>
    <label><input type="checkbox" id="${pre}F" ${fit === 'contain' ? 'checked' : ''} onchange="prevImg('${pre}')"> পুরো ছবি দেখান (না কেটে)</label>`;
}
window.prevImg = (pre, url) => {
    const p = $(pre + 'Prev'); if (!p) return; if (url !== undefined) p.dataset.src = url || '';
    const s = p.dataset.src; p.innerHTML = s ? `<img src="${esc(s)}" style="width:100%;height:100%;object-fit:${$(pre + 'F').checked ? 'contain' : 'cover'};object-position:${$(pre + 'X').value}% ${$(pre + 'Y').value}%">` : '';
};
const readPos = pre => ({ pos: $(pre + 'X').value + '% ' + $(pre + 'Y').value + '%', fit: $(pre + 'F').checked ? 'contain' : 'cover' });
function syncPos() { bnBrands.forEach((b, i) => { if ($('bn' + i + 'X')) { const r = readPos('bn' + i); bn[b] = { ...(bn[b] || {}), pos: r.pos, fit: r.fit }; } }); }

// ---- Dealers tab (import showrooms, create dealer accounts) ----
async function renderAdminDealers() {
    const srs = ctx.getShowrooms().filter(s => s.id).sort((a, b) => (a.brand + a.name).localeCompare(b.brand + b.name));
    let list = ''; try { (await getDocs(collection(db, "dealers"))).forEach(d => { const x = d.data(); list += `<div class="fb-row"><span>${esc(x.email)} → ${esc(x.shopName)}</span></div>`; }); } catch (e) {}
    content().innerHTML = `<button class="btn-outline fb-btn" onclick="importSr()">Import all showrooms (একবারই)</button>
        <h4 style="margin:14px 0 6px">নতুন ডিলার অ্যাকাউন্ট</h4>
        <label class="fb-lbl">শোরুম ${srs.length ? '' : '(আগে Import করুন)'}</label><select id="dlShop" class="admin-input">${srs.map(s => `<option value="${esc(s.id)}">${esc(s.brand)} — ${esc(s.name)} (${esc(s.area)})</option>`).join('')}</select>
        <label class="fb-lbl">ইমেইল</label><input id="dlEmail" class="admin-input" type="email">
        <label class="fb-lbl">অস্থায়ী পাসওয়ার্ড (৬+ অক্ষর)</label><input id="dlPass" class="admin-input" type="text">
        <button class="btn-primary fb-btn" onclick="mkDealer()">অ্যাকাউন্ট বানান</button><p class="fb-msg" id="dlMsg"></p>
        <h4 style="margin:14px 0 6px">বর্তমান ডিলার</h4>${list || 'এখনো কেউ নেই'}`;
}
window.importSr = async () => {
    const have = new Set(ctx.getShowrooms().filter(s => s.id).map(s => s.brand + '|' + s.name));
    const todo = SHOWROOMS.filter(s => !have.has(s.brand + '|' + s.name));
    if (!todo.length) return alert('সব শোরুম আগেই যোগ করা আছে');
    if (!confirm(todo.length + 'টি শোরুম Firestore-এ যোগ হবে। চালাবেন?')) return;
    try {
        for (let i = 0; i < todo.length; i += 400) { const b = writeBatch(db); todo.slice(i, i + 400).forEach(s => b.set(doc(collection(db, "showrooms")), { ...s })); await b.commit(); }
        await ctx.refresh(); alert('Import সম্পন্ন'); renderAdminDealers();
    } catch (e) { alert('Error: ' + e.message); }
};
window.mkDealer = async () => {
    const shopId = $('dlShop').value, email = $('dlEmail').value.trim(), pass = $('dlPass').value, sr = ctx.getShowrooms().find(s => s.id === shopId);
    if (!sr || !email || pass.length < 6) return $('dlMsg').textContent = 'শোরুম, ইমেইল ও ৬+ অক্ষরের পাসওয়ার্ড দিন';
    try {
        const sec = initializeApp(firebaseConfig, 'sec' + Date.now()), cred = await createUserWithEmailAndPassword(getAuth(sec), email, pass);
        await setDoc(doc(db, "dealers", cred.user.uid), { shopId, shopName: sr.name, email });
        await signOut(getAuth(sec));
        $('dlMsg').textContent = '✓ হয়েছে। ডিলারকে ইমেইল, পাসওয়ার্ড ও এই লিংক পাঠান: ' + location.origin + '/dealer/';
    } catch (e) { $('dlMsg').textContent = 'Error: ' + e.message; }
};

// ---- Offers tab (approve dealer offers) ----
async function renderAdminOffers() {
    content().innerHTML = 'Loading...';
    try {
        const rows = []; (await getDocs(collection(db, "offers"))).forEach(d => rows.push({ id: d.id, ...d.data() }));
        rows.sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || String(b.updated).localeCompare(String(a.updated)));
        const bikes = ctx.getBikes(), srs = ctx.getShowrooms(), n = x => (+x || 0).toLocaleString('en-US');
        content().innerHTML = rows.map(o => {
            const b = bikes.find(x => x.id === o.bikeId), list = b ? +b.price : 0, off = list ? Math.round((1 - o.price / list) * 100) : 0;
            const s = srs.find(x => x.id === o.shopId), p = String((s && s.phone) || '').replace(/\D/g, ''), w = p ? 'https://wa.me/' + (p.startsWith('880') ? p : '880' + p.replace(/^0/, '')) : '';
            return `<div class="fb-row" style="flex-direction:column;align-items:flex-start;gap:4px"><b>${esc(o.shopName)} — ${esc(o.bikeName)}</b>
                <small>List ৳${n(list)} → Offer ৳${n(o.price)} <span style="color:${off > 30 || off < 0 ? '#c00' : '#0a7a3a'};font-weight:700">(${off}%)</span> • until ${esc(o.until)} • <b>${esc(o.status)}</b></small>
                ${o.note ? `<small>${esc(o.note)}</small>` : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap">${w ? `<a class="btn-outline" style="padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700" href="${w}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
                ${o.status !== 'approved' ? `<button class="btn-primary" onclick="setOffer('${esc(o.id)}','approved')">Approve</button>` : ''}
                <button class="btn-outline" onclick="setOffer('${esc(o.id)}','rejected')">${o.status === 'approved' ? 'Remove' : 'Reject'}</button></div></div>`;
        }).join('') || 'কোনো অফার নেই।';
        withSearch();
    } catch (e) { content().innerHTML = 'Error: ' + e.message; }
}
window.setOffer = async (id, status) => { try { await updateDoc(doc(db, "offers", id), { status }); await ctx.refresh(); renderAdminOffers(); } catch (e) { alert(e.message); } };

// ---- Search helper for Requests / Offers ----
function withSearch() {
    const c = content(); if (!c.querySelector('.fb-row')) return;
    const i = document.createElement('input'); i.className = 'admin-input'; i.placeholder = '🔍 Search…';
    i.oninput = () => { const q = i.value.toLowerCase(); c.querySelectorAll('.fb-row').forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; }); };
    c.prepend(i);
}

// ---- Bikes tab with search ----
let bikeQ = '', bikeBrand = '', bikeNoImg = false;
function renderAdminBikes() {
    const brands = [...new Set(ctx.getBikes().map(b => b.brand))].sort();
    content().innerHTML = `<button class="btn-primary fb-btn" onclick="editBike('')">+ নতুন বাইক</button>
        <input id="bkQ" class="admin-input" placeholder="🔍 Search bike or brand…" value="${esc(bikeQ)}" oninput="bikeFilter()" style="margin-top:10px">
        <div style="display:flex;gap:8px;align-items:center"><select id="bkB" class="admin-input" onchange="bikeFilter()"><option value="">All brands</option>${brands.map(b => `<option ${b === bikeBrand ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
        <label style="display:flex;align-items:center;gap:6px;white-space:nowrap;margin-bottom:12px"><input type="checkbox" id="bkN" ${bikeNoImg ? 'checked' : ''} onchange="bikeFilter()"> ছবি নেই</label></div><div id="bkList"></div>`;
    bikeFilter();
}
window.renderAdminBikes = renderAdminBikes;
window.bikeFilter = () => {
    bikeQ = $('bkQ').value.trim().toLowerCase(); bikeBrand = $('bkB').value; bikeNoImg = $('bkN').checked;
    const l = ctx.getBikes().slice().sort((a, b) => (a.brand + a.name).localeCompare(b.brand + b.name))
        .filter(b => (!bikeBrand || b.brand === bikeBrand) && (!bikeNoImg || !b.image) && (!bikeQ || (b.brand + ' ' + b.name).toLowerCase().includes(bikeQ)));
    $('bkList').innerHTML = `<p class="fb-lbl">${l.length} bikes</p>` + l.slice(0, 60).map(b => `<div class="fb-row"><span>${esc(b.brand)} ${esc(b.name)} <small>৳${esc(b.price)} ${b.image ? '' : '• ছবি নেই'}</small></span><button class="btn-primary" onclick="editBike('${esc(b.id)}')">Edit</button></div>`).join('') + (l.length > 60 ? `<p class="fb-lbl">আরও ${l.length - 60}টি আছে, সার্চ করে খুঁজুন</p>` : '');
};

// ---- Showrooms tab ----
let srQ = '', srB = '';
function renderAdminShowrooms() {
    const list = ctx.getShowrooms(), brands = [...new Set(list.map(s => s.brand))].sort(), noId = list.filter(s => !s.id).length;
    content().innerHTML = `${noId ? `<p class="fb-lbl" style="color:#c00">${noId}টি শোরুম এখনো Firestore-এ নেই। Dealers ট্যাব থেকে আগে Import করুন, তারপর এডিট করা যাবে।</p>` : ''}
        <button class="btn-primary fb-btn" onclick="srEdit('')">+ নতুন শোরুম</button>
        <input id="srQ" class="admin-input" placeholder="🔍 Search name, area, phone…" value="${esc(srQ)}" oninput="srFilter()" style="margin-top:10px">
        <select id="srB" class="admin-input" onchange="srFilter()"><option value="">All brands</option>${brands.map(b => `<option ${b === srB ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select><div id="srList"></div>`;
    srFilter();
}
window.renderAdminShowrooms = renderAdminShowrooms;
window.srFilter = () => {
    srQ = $('srQ').value.trim().toLowerCase(); srB = $('srB').value;
    const l = ctx.getShowrooms().filter(s => s.id && (!srB || s.brand === srB) && (!srQ || [s.brand, s.name, s.area, s.phone, s.address].join(' ').toLowerCase().includes(srQ)));
    $('srList').innerHTML = `<p class="fb-lbl">${l.length} showrooms</p>` + l.slice(0, 50).map(s => `<div class="fb-row"><span>${esc(s.brand)} — ${esc(s.name)} <small>${esc(s.area)} • ${esc(s.phone)} ${s.verified ? '✓' : ''}</small></span><button class="btn-primary" onclick="srEdit('${esc(s.id)}')">Edit</button></div>`).join('') + (l.length > 50 ? `<p class="fb-lbl">আরও ${l.length - 50}টি আছে, সার্চ করে খুঁজুন</p>` : '');
};
window.srEdit = id => {
    const s = ctx.getShowrooms().find(x => x.id === id) || { division: 'Dhaka', verified: false };
    const f = (k, label, type = 'text') => `<label class="fb-lbl">${label}</label><input class="admin-input" id="sr_${k}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${esc(s[k])}">`;
    content().innerHTML = `${f('name', 'Showroom name')}${f('brand', 'Brand')}${f('phone', 'Phone')}${f('address', 'Address')}${f('area', 'Area')}${f('hours', 'Opening hours')}
        <label class="fb-lbl">Division</label><select id="sr_division" class="admin-input">${['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Barishal', 'Sylhet', 'Rangpur', 'Mymensingh'].map(d => `<option ${s.division === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
        ${f('lat', 'Latitude', 'number')}${f('lng', 'Longitude', 'number')}<p class="fb-lbl">Google Maps-এ দোকানের পিনে চেপে ধরলে lat, lng পাবেন।</p>
        <label><input type="checkbox" id="sr_verified" ${s.verified ? 'checked' : ''}> ✓ যাচাইকৃত (Verified)</label>
        <button class="btn-primary fb-btn" onclick="srSave('${esc(id)}')">Save</button><button class="btn-outline fb-btn" onclick="renderAdminShowrooms()">Cancel</button>
        ${id ? `<button class="btn-outline fb-btn" style="color:var(--danger)" onclick="srDel('${esc(id)}')">শোরুম মুছে ফেলুন</button>` : ''}<p class="fb-msg" id="srMsg"></p>`;
};
window.srSave = async id => {
    const v = k => $('sr_' + k).value.trim();
    const d = { name: v('name'), brand: v('brand'), phone: v('phone'), address: v('address'), area: v('area'), hours: v('hours'), division: $('sr_division').value, lat: Number(v('lat')), lng: Number(v('lng')), verified: $('sr_verified').checked };
    if (!d.name || !d.brand || !d.phone) return $('srMsg').textContent = 'নাম, ব্র্যান্ড ও ফোন দিন';
    if (!(d.lat > 19 && d.lat < 28 && d.lng > 86 && d.lng < 95)) return $('srMsg').textContent = 'Latitude/Longitude বাংলাদেশের ভেতরের হতে হবে';
    try { if (id) await setDoc(doc(db, "showrooms", id), d, { merge: true }); else await addDoc(collection(db, "showrooms"), d); await ctx.refresh(); renderAdminShowrooms(); }
    catch (e) { $('srMsg').textContent = 'Error: ' + e.message; }
};
window.srDel = async id => {
    if (!confirm('এই শোরুম মুছে ফেলবেন?')) return;
    try { await deleteDoc(doc(db, "showrooms", id)); await ctx.refresh(); renderAdminShowrooms(); } catch (e) { alert('Error: ' + e.message); }
};

// ---- Brands tab (logo + featured/sponsored) ----
let br = {}, brNames = [];
async function renderAdminBrands() {
    content().innerHTML = 'Loading...';
    try { const s = await getDoc(doc(db, "config", "brands")); br = s.exists() ? (s.data().items || {}) : {}; } catch (e) { br = {}; }
    drawBrands();
}
function drawBrands() {
    brNames = [...new Set([...ctx.getBikes().map(b => b.brand), ...ctx.getShowrooms().map(s => s.brand)])].sort();
    content().innerHTML = `<p class="fb-lbl">ব্র্যান্ডের লোগো দিন (স্বচ্ছ ব্যাকগ্রাউন্ড ভালো)। "Featured" টিক দিলে ব্যানারে সবার আগে ⭐ চিহ্নসহ দেখাবে, স্পনসর্ড ব্র্যান্ডের জন্য।</p><button class="btn-primary fb-btn" onclick="brSave(this)" style="margin-bottom:12px">Save brands ↑</button>` +
        brNames.map((k, i) => { const c = br[k] || {}, cur = c.logo || (typeof BRAND_LOGOS !== 'undefined' && BRAND_LOGOS[k]) || '';
            return `<div class="fb-row" style="align-items:center;gap:10px"><div style="width:54px;height:54px;background:#fff;border-radius:10px;display:grid;place-items:center;overflow:hidden;flex:none">${cur ? `<img src="${esc(cur)}" style="max-width:100%;max-height:100%;object-fit:contain">` : '—'}</div>
            <div style="flex:1;min-width:0"><b>${esc(k)}</b><input type="file" accept="image/*" onchange="brUp(${i},this)" class="admin-input" style="margin:4px 0"><label><input type="checkbox" ${c.featured ? 'checked' : ''} onchange="brSet(${i},'featured',this.checked)"> ⭐ Featured / Sponsored</label></div></div>`; }).join('') +
        `<button class="btn-primary fb-btn" onclick="brSave(this)">Save brands</button><p class="fb-msg" id="brMsg"></p>`;
}
window.brSet = (i, k, v) => { const b = brNames[i]; br[b] = { ...(br[b] || {}), [k]: v }; };
window.brUp = async (i, input) => { try { const u = await uploadImage(input.files[0], 400); brSet(i, 'logo', u); drawBrands(); } catch (e) { alert(e.message); } };
window.brSave = async btn => {
    const t = btn ? btn.textContent : '';
    try { if (btn) { btn.disabled = true; btn.textContent = 'Saving… (অপেক্ষা করুন)'; } await setDoc(doc(db, "config", "brands"), { items: br }); await ctx.refresh(); if ($('brMsg')) $('brMsg').textContent = 'Saved ✓'; if (btn) btn.textContent = 'Saved ✓'; }
    catch (e) { if ($('brMsg')) $('brMsg').textContent = 'Error: ' + e.message; if (btn) btn.textContent = 'Error!'; }
    setTimeout(() => { if (btn) { btn.textContent = t; btn.disabled = false; } }, 2000);
};
