/**
 * BLOC 5 — Playlist Cache Service
 * 
 * Gestion de la mise en cache Redis des playlists par ville
 * Clé : playlist:city:{cityId}
 * TTL : 30 secondes (reconstruction automatique)
 */

import redis from "../redis.js";

const CACHE_TTL = 30; // 30 secondes
const CACHE_KEY_PREFIX = "playlist:city:";

/**
 * Récupérer la playlist en cache pour une ville
 * @param {number} cityId - ID de la ville
 * @returns {Promise<Array|null>} Playlist en cache ou null si expirée/absente
 */
export async function getPlaylistFromCache(cityId) {
  try {
    const key = `${CACHE_KEY_PREFIX}${cityId}`;
    const cached = await redis.get(key);
    if (cached) {
      console.log(`[Cache] HIT playlist:city:${cityId}`);
      return JSON.parse(cached);
    }
    console.log(`[Cache] MISS playlist:city:${cityId}`);
    return null;
  } catch (error) {
    console.error(`[Cache] Error retrieving playlist for city ${cityId}:`, error.message);
    return null; // Fallback : recalcul direct
  }
}

/**
 * Stocker la playlist en cache pour une ville
 * @param {number} cityId - ID de la ville
 * @param {Array} playlist - Playlist à mettre en cache
 * @returns {Promise<boolean>} true si succès, false sinon
 */
export async function setPlaylistInCache(cityId, playlist) {
  try {
    const key = `${CACHE_KEY_PREFIX}${cityId}`;
    await redis.setex(key, CACHE_TTL, JSON.stringify(playlist));
    console.log(`[Cache] SET playlist:city:${cityId} (TTL: ${CACHE_TTL}s)`);
    return true;
  } catch (error) {
    console.error(`[Cache] Error setting playlist for city ${cityId}:`, error.message);
    return false;
  }
}

/**
 * Invalider la playlist en cache pour une ville
 * @param {number} cityId - ID de la ville
 * @returns {Promise<boolean>} true si succès
 */
export async function invalidatePlaylistCache(cityId) {
  try {
    const key = `${CACHE_KEY_PREFIX}${cityId}`;
    await redis.del(key);
    console.log(`[Cache] INVALIDATED playlist:city:${cityId}`);
    return true;
  } catch (error) {
    console.error(`[Cache] Error invalidating playlist for city ${cityId}:`, error.message);
    return false;
  }
}

/**
 * Invalider toutes les playlists en cache
 * @returns {Promise<boolean>} true si succès
 */
export async function invalidateAllPlaylistCaches() {
  try {
    const keys = await redis.keys(`${CACHE_KEY_PREFIX}*`);
    if (keys.length > 0) {
      await redis.del(...keys);
      console.log(`[Cache] INVALIDATED ${keys.length} playlists`);
    }
    return true;
  } catch (error) {
    console.error("[Cache] Error invalidating all playlists:", error.message);
    return false;
  }
}

/**
 * Vérifier la santé de la connexion Redis
 * @returns {Promise<boolean>} true si Redis est disponible
 */
export async function isRedisAvailable() {
  try {
    await redis.ping();
    return true;
  } catch (error) {
    console.warn("[Cache] Redis unavailable:", error.message);
    return false;
  }
}
