const V='siyrat-v11';
const CORE=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-180.png','./world3d.js','./three.module.min.js','./addons/controls/OrbitControls.js','./addons/utils/BufferGeometryUtils.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.pathname.includes('/audio/'))return;
  if(r.mode==='navigate'||u.pathname.endsWith('index.html')){
    // tarmoq birinchi (yangilanishlar uchun), bo'lmasa kesh
    e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(k=>k.put('./index.html',c));return res}).catch(()=>caches.match('./index.html')));return;
  }
  // shriftlar va boshqa fayllar: kesh birinchi
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(V).then(k=>k.put(r,c))}return res}).catch(()=>m)));
});
