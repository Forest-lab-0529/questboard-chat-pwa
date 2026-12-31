const C='qb-v119';self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['index.html','quest.html','css/style.css','js/store.js','js/utils.js']))));self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))})
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=(e.notification.data&&e.notification.data.url)||'quest.html';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if('focus'in c){c.navigate(url);return c.focus()}}
    return clients.openWindow(url);
  }));
});
