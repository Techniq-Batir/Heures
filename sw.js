// Service worker de « Feuille d'Heures »
// - rend l'application installable sur le téléphone
// - garde une copie de la page pour l'ouvrir même sans réseau (chantier sans 4G)
// Stratégie « réseau d'abord » : quand il y a du réseau, on charge toujours la dernière version publiée.

const CACHE = 'feuille-heures-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

// Jamais en cache : envoi d'email, recherche d'adresses, fonds de carte
const NO_CACHE = ['emailjs.com', 'geopf.fr', 'nominatim.openstreetmap.org', 'tile.openstreetmap.org', 'calendar.google.com'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (NO_CACHE.some((h) => url.hostname.endsWith(h))) return;

    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && (res.ok || res.type === 'opaque')) {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put(req, copy));
                }
                return res;
            })
            .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
});
