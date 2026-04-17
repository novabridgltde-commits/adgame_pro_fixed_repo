/**
 * BLOC 5 — Resilience Service
 * 
 * Gestion de la résilience du système en cas de défaillance Redis
 * - Détection de la disponibilité de Redis
 * - Fallback automatique vers le calcul direct
 * - Monitoring et alertes
 */

import redis from "../redis.js";

let redisHealthy = true;
let lastHealthCheckTime = Date.now();
const HEALTH_CHECK_INTERVAL = 5000; // 5 secondes

/**
 * Vérifier la santé de Redis
 */
export async function checkRedisHealth() {
  try {
    await redis.ping();
    if (!redisHealthy) {
      console.log("[Resilience] Redis is back online");
      redisHealthy = true;
    }
    lastHealthCheckTime = Date.now();
    return true;
  } catch (error) {
    if (redisHealthy) {
      console.warn("[Resilience] Redis is down:", error.message);
      redisHealthy = false;
    }
    return false;
  }
}

/**
 * Démarrer le monitoring de la santé de Redis
 */
export function startHealthMonitoring() {
  setInterval(async () => {
    await checkRedisHealth();
  }, HEALTH_CHECK_INTERVAL);
  console.log("[Resilience] Health monitoring started");
}

/**
 * Récupérer l'état de santé de Redis
 */
export function isRedisHealthy() {
  return redisHealthy;
}

/**
 * Wrapper pour les opérations Redis avec fallback
 * @param {Function} operation - Opération Redis à exécuter
 * @param {Function} fallback - Fonction de fallback si Redis échoue
 * @returns {Promise} Résultat de l'opération ou du fallback
 */
export async function withRedisResilience(operation, fallback) {
  try {
    if (!redisHealthy) {
      console.warn("[Resilience] Redis is down, using fallback");
      return await fallback();
    }
    return await operation();
  } catch (error) {
    console.error("[Resilience] Operation failed:", error.message);
    console.log("[Resilience] Falling back to direct computation");
    redisHealthy = false;
    try {
      return await fallback();
    } catch (fallbackError) {
      console.error("[Resilience] Fallback also failed:", fallbackError.message);
      throw fallbackError;
    }
  }
}

/**
 * Wrapper pour les opérations de cache avec fallback
 * @param {Function} cacheGetter - Fonction pour récupérer du cache
 * @param {Function} directCompute - Fonction pour calculer directement
 * @returns {Promise} Résultat du cache ou du calcul direct
 */
export async function withCacheResilience(cacheGetter, directCompute) {
  try {
    if (redisHealthy) {
      const cached = await cacheGetter();
      if (cached !== null && cached !== undefined) {
        return cached;
      }
    }
  } catch (error) {
    console.warn("[Resilience] Cache operation failed:", error.message);
    redisHealthy = false;
  }

  // Fallback : calcul direct
  try {
    return await directCompute();
  } catch (error) {
    console.error("[Resilience] Direct computation failed:", error.message);
    throw error;
  }
}

/**
 * Récupérer les statistiques de résilience
 */
export function getResilienceStats() {
  return {
    redisHealthy,
    lastHealthCheckTime,
    uptime: Date.now() - lastHealthCheckTime
  };
}
