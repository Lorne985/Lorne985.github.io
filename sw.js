'use strict';
// Build the public file list with "node tests/pwa-assets.cjs --write" before release.
// BEGIN PUBLIC
const files = {
  "index.html": "pbS7P59b7x22YJTgP/i74oPUxBzZ7VyfTKz8FIpXAcw=",
  "manifest.webmanifest": "3m9XSOFx3EMQUO4r1TZ+o4kF2yCOHaEbuxm/3B3cZFQ=",
  "install.js": "WVII3PBY28Z8Jz5WvwBGJlgaTafRJHzsYUe2SanWdxo=",
  "motion.js": "osE9W9MGhJtJZ//gAF8drBb1sL70wOThfEcoMs6zVME=",
  "scene.js": "YoIWfAxWqGyfFl/uYOs1aYxGOrBs3ucXvz+NF7yumF8=",
  "room.js": "YeGtNQ2d+PQ+Tvyh0RRJAH4HTBU7cH+n9CdFXn3/GPw=",
  "extra-atlas.js": "A5llBr2qiI7BA2D8UbWmqXkXSAUOSVpW7YJbu9/3ZdI=",
  "data.js": "MYwsnKiYlXmH1Y+clCRk4G5F4nQUA1/bPK5lzeUua+0=",
  "weather.js": "4zxNmrqTaibIwPAie2d2YN935nEqfmQ/k0iLmRJLbec=",
  "shared.js": "7SAhjDtfCy6ZMl8vOAox6fLIA7fpsgqeeTwFkOAzXo4=",
  "room.css": "7j5A95Tjft052Lka8UdGAAaCF3CNKZkd9tiSLDUotmI=",
  "shared.css": "cnUZLgXuVGyTonTeiik/a474zIKnOLxhEgJRjCQg7dM=",
  "art/room.webp": "Q9UtXqQsZOrthUCuKqKDCyT2H9t95HRUi9KYwReNZDM=",
  "art/sky.webp": "dBTgFyqnBxAIkU1sUb+45S0cBi75twL+GDMalkebbhA=",
  "icons/home-180.png": "7dZ0i/fJhLELxylt9Twv3q4tWNEbQ9qE6aUem8NitGU=",
  "icons/home-192.png": "lYw53vdgXcBR+mCDSxDmqKmy4mcxK7RAPGCxTgH6pOs=",
  "icons/home-512.png": "Co8gS8n/dNxtkSDk3lFaLZMI3H8BPmjen8flxu2sKmw="
};
// END PUBLIC

const base = self.registration.scope;
const cacheName = 'myhome-public:' + base;
const resources = new Map(Object.entries(files).map(([name, digest]) => {
  const url = new URL(name, base).href;
  return [url, {url, key:url + '?rev=' + encodeURIComponent(digest), integrity:'sha256-' + digest}];
}));

// Fetch only immutable, verified bytes from the public list. Never cache a user's response.
async function asset(cache, item) {
  const saved = await cache.match(item.key);
  if (saved) return saved;
  const response = await fetch(item.url, {
    cache:'no-cache', credentials:'omit', redirect:'error', integrity:item.integrity
  });
  if (!response.ok) throw new Error('无法获取小屋资源');
  await cache.put(item.key,response.clone());
  return response;
}

self.addEventListener('install', event => {
  // Leave old file revisions intact while any tab still uses the previous worker.
  event.waitUntil(caches.open(cacheName).then(cache =>
    Promise.all(Array.from(resources.values(), item => asset(cache,item)))));
});

self.addEventListener('activate', event => {
  const keep = new Set(Array.from(resources.values(), item=>item.key));
  event.waitUntil(caches.open(cacheName).then(async cache => {
    const obsolete = (await cache.keys()).filter(request=>!keep.has(request.url));
    await Promise.all(obsolete.map(request=>cache.delete(request)));
  }));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method!=='GET' || req.headers.has('Authorization') || req.headers.has('Range')) return;
  let url = req.url;
  if (req.mode==='navigate' && [base,base+'?mode=cloud',base+'index.html?mode=cloud'].includes(url)) {
    // Serve the same public HTML; the address bar still carries the selected mode.
    url=base+'index.html';
  }
  const item=resources.get(url);
  if (!item) return;
  event.respondWith(caches.open(cacheName).then(cache=>asset(cache,item)));
});
