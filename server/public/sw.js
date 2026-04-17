const CACHE_NAME = 'adgame-video-cache-v1';
const VIDEO_CACHE_KEY = 'last-video-update';

// Liste des vidéos à mettre en cache (sera mise à jour dynamiquement via message)
let videosToCache = [];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  console.log('[SW] Service Worker installé');
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
  console.log('[SW] Service Worker activé');
});

// Intercepter les requêtes pour servir depuis le cache si offline
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Ne gérer que les vidéos MP4 ou les flux HLS si possible
  if (url.pathname.endsWith('.mp4') || url.pathname.endsWith('.m3u8')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          console.log('[SW] Vidéo servie depuis le cache:', url.pathname);
          return response;
        }
        return fetch(event.request).then((networkResponse) => {
          // Optionnel: mettre en cache à la volée si nécessaire
          return networkResponse;
        }).catch(() => {
          console.log('[SW] Échec réseau et pas de cache pour:', url.pathname);
        });
      })
    );
  }
});

// Gérer les messages du client (pour la mise à jour des vidéos)
self.addEventListener('message', (event) => {
  if (event.data.type === 'UPDATE_VIDEOS') {
    videosToCache = event.data.urls;
    updateVideoCache(videosToCache);
  }
});

async function updateVideoCache(urls) {
  const cache = await caches.open(CACHE_NAME);
  console.log('[SW] Début de la mise à jour du cache vidéo (', urls.length, 'vidéos)');
  
  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cache.put(url, response);
        console.log('[SW] Vidéo mise en cache:', url);
      }
    } catch (error) {
      console.error('[SW] Erreur lors de la mise en cache de:', url, error);
    }
  }
  
  // Enregistrer la date de mise à jour
  await idbSet(VIDEO_CACHE_KEY, Date.now());
}

// Utilitaire simple pour IndexedDB (car localStorage n'est pas dispo en SW)
function idbSet(key, value) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('AdGameDB', 1);
    request.onupgradeneeded = (e) => e.target.result.createObjectStore('settings');
    request.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').put(value, key);
      tx.oncomplete = () => resolve();
    };
    request.onerror = (e) => reject(e);
  });
}
