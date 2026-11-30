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
export { db, auth };

export async function loadRemote(){
    let bikes = [], showrooms = [], banners = {}, offers = [];
    try {
        const bSnap = await getDocs(collection(db, "bikes"));
        bSnap.forEach(d => bikes.push({id: d.id, ...d.data()}));
        const sSnap = await getDocs(collection(db, "showrooms"));
        sSnap.forEach(d => showrooms.push({id: d.id, ...d.data()}));
    } catch(e) {}
    try { const c = await getDoc(doc(db, "config", "banners")); if (c.exists()) banners = c.data().items || {}; } catch (e) {}
    try { (await getDocs(query(collection(db, "offers"), where("status", "==", "approved")))).forEach(d => offers.push({ id: d.id, ...d.data() })); } catch (e) {}
    return { bikes, showrooms, banners, offers };
}

export async function logLead(d) {
    if (auth.currentUser) return;
    try { await addDoc(collection(db, "leads"), { ...d, ts: new Date().toISOString() }); } catch (e) {}
}

// 🚨 এখানে max=800 এবং quality=0.65 করা হয়েছে (ছবি ছোট হবে)
async function toBlob(file, max = 800) {
    const bmp = await createImageBitmap(file), r = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/webp', 0.65));
}

async function uploadImage(file) {
    const u = auth.currentUser; if (!u || !file) throw new Error('Login first');
    const blob = await toBlob(file);
    const r = await fetch('/api/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + await u.getIdToken(), 'Content-Type': blob.type }, body: blob });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Upload failed'); return j.url;
}

export async function submitListing(d) {
    const s = (k, n) => String(d[k] ?? '').trim().slice(0, n);
    return await addDoc(collection(db, "applications"), {
        name: s('name', 100), brand: s('brand', 60), phone: s('phone', 20),
        address: s('address', 200), area: s('area', 80), division: s('division', 30),
        status: 'pending', date: new Date().toISOString()
    });
}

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
    $('tabOffers').addEventListener('click', renderAdminOffers);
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

window.upImg = async function (id, input, pre) {
    try { const u = await uploadImage(input.files[0]); $(id).value = u; if (pre) prevImg(pre, u); } catch (e) { alert(e.message); }
};

window.prevImg = (pre, url) => {
    const p = $(pre + 'Prev'); if (!p) return; if (url !== undefined) p.dataset.src = url || '';
    const s = p.dataset.src; p.innerHTML = s ? `<img src="${esc(s)}" style="width:100%;height:100%;object-fit:cover;">` : '';
};
function posCtl(pre, url, pos, fit, ratio) { return `<div id="${pre}Prev" style="aspect-ratio:${ratio};background:#e8f5ee;border-radius:10px;overflow:hidden;margin:6px 0"></div>`; }
const readPos = pre => ({ pos: '50% 50%', fit: 'cover' });
