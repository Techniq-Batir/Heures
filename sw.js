// Service worker de « Feuille d'Heures »
// - rend l'application installable sur le téléphone
// - garde une copie de la page pour l'ouvrir même sans réseau (chantier sans 4G)
// Stratégie « réseau d'abord, sans cache HTTP » : dès qu'il y a du réseau,
// le téléphone charge TOUJOURS la dernière version publiée sur GitHub.
// La copie locale ne sert que lorsqu'il n'y a pas de réseau.

const CACHE = 'feuille-heures-v3';
const PAGE = './index.html';
const CORE = [PAGE, './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

// Jamais en cache : envoi d'email, recherche d'adresses, fonds de carte, agenda, Google Sheets
const NO_CACHE = ['emailjs.com', 'geopf.fr', 'nominatim.openstreetmap.org', 'tile.openstreetmap.org', 'calendar.google.com', 'script.google.com', 'script.googleusercontent.com'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' }))))
            .then(() => self.skipWaiting()) // la nouvelle version prend la main tout de suite
    );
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
    if (url.searchParams.has('check')) return; // vérification de version : directement au serveur
    if (url.searchParams.has('callback')) return; // lecture du suivi des chantiers : jamais en cache

    // La page elle-même : toujours depuis le serveur, sans cache ; copie locale seulement hors réseau
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req.url, { cache: 'no-store' })
                .then((res) => {
                    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(PAGE, copy)); }
                    return res;
                })
                .catch(() => caches.match(PAGE))
        );
        return;
    }

    // Le reste (bibliothèques, icônes) : réseau d'abord, copie locale hors réseau
    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && (res.ok || res.type === 'opaque')) {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put(req, copy));
                }
                return res;
            })
            .catch(() => caches.match(req))
    );
});
