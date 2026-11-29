// firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, getDocs, getDoc, doc, updateDoc, deleteDoc, addDoc, setDoc, query, where } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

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

// ডেটা লোড
export async function loadRemote(){
    let bikes = [], showrooms = [], banners = {};
    try {
        const bSnap = await getDocs(collection(db, "bikes"));
        bSnap.forEach(d => bikes.push({id: d.id, ...d.data()}));
        const sSnap = await getDocs(collection(db, "showrooms"));
        sSnap.forEach(d => showrooms.push({id: d.id, ...d.data()}));
    } catch(e) { console.log("Firebase Load Error", e); }
    try { const c = await getDoc(doc(db, "config", "banners")); if (c.exists()) banners = c.data().items || {}; } catch (e) {}
    return { bikes, showrooms, banners };
}

// ---- Lead tracking + image upload ----
export async function logLead(d) {
    if (auth.currentUser) return;
    try { await addDoc(collection(db, "leads"), { ...d, ts: new Date().toISOString() }); } catch (e) {}
}
async function toBlob(file, max = 1200) {
    const bmp = await createImageBitmap(file), r = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/webp', .82));
}
async function uploadImage(file) {
    const u = auth.currentUser; if (!u || !file) throw new Error('Login first');
    const blob = await toBlob(file);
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

export function initAdmin({ getBikes, refresh }) {
    ctx = { getBikes, refresh };
    $('admLoginBtn').addEventListener('click', async () => {
        try { await signInWithEmailAndPassword(auth, $('admEmail').value, $('admPass').value); }
        catch (e) { $('admMsg').textContent = e.message; }
    });
    $('admLogoutBtn').addEventListener('click', () => signOut(auth));
    $('tabBikes').addEventListener('click', renderAdminBikes);
    $('tabRequests').addEventListener('click', renderAdminRequests);
    $('tabBanners').addEventListener('click', renderAdminBanners);
    $('tabStats').addEventListener('click', renderAdminStats);
    onAuthStateChanged(auth, user => {
        const on = !!user;
        $('adminLogin').style.display = on ? 'none' : 'block';
        $('adminPanel').style.display = on ? 'block' : 'none';
        if (on) renderAdminBikes();
    });
}

function renderAdminBikes() {
    const bikes = ctx.getBikes().slice().sort((a, b) => (a.brand + a.name).localeCompare(b.brand + b.name));
    content().innerHTML = `<button class="btn-primary fb-btn" onclick="editBike('')">+ নতুন বাইক</button>` +
        bikes.map(b => `<div class="fb-row"><span>${esc(b.brand)} ${esc(b.name)} <small>৳${esc(b.price)}</small></span>
            <button class="btn-primary" onclick="editBike('${esc(b.id)}')">Edit</button></div>`).join('');
}
window.renderAdminBikes = renderAdminBikes;

window.editBike = function (id) {
    const b = ctx.getBikes().find(x => x.id === id) || { type: 'Scooter' };
    const f = (k, label, type = 'text') => `<label class="fb-lbl">${label}</label><input class="admin-input" id="eb_${k}" type="${type}" value="${esc(b[k])}">`;
    content().innerHTML = `${f('brand', 'Brand')}${f('name', 'Name')}${f('price', 'Price (৳)', 'number')}${f('range', 'Range (km)', 'number')}${f('speed', 'Top speed (km/h)', 'number')}${f('motor', 'Motor (W)', 'number')}
        <label class="fb-lbl">Type</label><select class="admin-input" id="eb_type">${['Scooter', 'Sport', 'Motorcycle'].map(t => `<option ${b.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
        ${f('image', 'Image (upload or https:// link)')}<input type="file" accept="image/*" onchange="upImg('eb_image',this)" class="admin-input">
        <label class="fb-lbl">Description</label><textarea class="admin-input" id="eb_desc" rows="3">${esc(b.desc)}</textarea>
        <button class="btn-primary fb-btn" onclick="saveBike('${esc(id)}')">Save</button>
        <button class="btn-outline fb-btn" onclick="renderAdminBikes()">Cancel</button>
        ${id ? `<button class="btn-outline fb-btn" style="color:var(--danger)" onclick="hideBike('${esc(id)}')">এই বাইক লুকান</button>` : ''}
        <p class="fb-msg" id="ebMsg"></p>`;
};

window.saveBike = async function (id) {
    const v = k => $('eb_' + k).value.trim();
    const data = { brand: v('brand'), name: v('name'), type: v('type'), image: v('image'), desc: v('desc'),
        price: Number(v('price')), range: Number(v('range')), speed: Number(v('speed')), motor: Number(v('motor')) };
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
        content().innerHTML = html || 'No pending requests.';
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
window.upImg = async function (id, input) {
    try { $(id).value = await uploadImage(input.files[0]); } catch (e) { alert(e.message); }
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
    content().innerHTML = `<p class="fb-lbl">প্রতিটি ব্র্যান্ডের ব্যানার ছবি দিন (প্রস্তাবিত ১২০০×৫০০)। ছবি না দিলে বাইকের ছবি বা লোগো দেখাবে।</p>` +
        bnBrands.map((k, i) => { const c = bn[k] || {}; return `<div class="fb-row" style="flex-direction:column;align-items:stretch;gap:6px"><b>${esc(k)}</b>
            ${c.image ? `<img src="${esc(c.image)}" style="max-height:80px;object-fit:cover;border-radius:8px">` : ''}
            <input type="file" accept="image/*" onchange="bnUp(${i},this)" class="admin-input">
            <input class="admin-input" placeholder="Title (optional)" value="${esc(c.title)}" onchange="bnSet(${i},'title',this.value)">
            <label><input type="checkbox" ${c.hidden ? 'checked' : ''} onchange="bnSet(${i},'hidden',this.checked)"> ব্যানারে লুকান</label></div>`; }).join('') +
        `<button class="btn-primary fb-btn" onclick="bnSave()">Save banners</button><p class="fb-msg" id="bnMsg"></p>`;
}
window.bnSet = (i, k, v) => { const b = bnBrands[i]; bn[b] = { ...(bn[b] || {}), [k]: v }; };
window.bnUp = async (i, input) => { try { bnSet(i, 'image', await uploadImage(input.files[0])); drawBanners(); } catch (e) { alert(e.message); } };
window.bnSave = async () => {
    try { await setDoc(doc(db, "config", "banners"), { items: bn }); await ctx.refresh(); $('bnMsg').textContent = 'Saved ✓'; }
    catch (e) { $('bnMsg').textContent = 'Error: ' + e.message; }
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
