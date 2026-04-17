/**
 * BLOC 5 — Bootstrap Server
 * 
 * Initialisation du serveur avec Redis et BullMQ
 * - Connexion Redis
 * - Initialisation de la queue
 * - Démarrage du monitoring
 */

import { initializeQueue, shutdownQueue } from "./services/queueManager.js";
import { startHealthMonitoring } from "./services/resilience.js";
import redis from "./redis.js";

let isInitialized = false;

/**
 * Initialiser le serveur (Redis + Queue + Monitoring)
 */
export async function bootstrapServer() {
  if (isInitialized) {
    console.log("[Bootstrap] Server already initialized");
    return;
  }

  try {
    console.log("[Bootstrap] Starting server initialization...");

    // Initialiser Redis
    console.log("[Bootstrap] Connecting to Redis...");
    await redis.ping();
    console.log("[Bootstrap] Redis connected");

    // Initialiser la queue BullMQ
    console.log("[Bootstrap] Initializing BullMQ queue...");
    await initializeQueue();
    console.log("[Bootstrap] BullMQ queue initialized");

    // Démarrer le monitoring de la santé
    console.log("[Bootstrap] Starting health monitoring...");
    startHealthMonitoring();
    console.log("[Bootstrap] Health monitoring started");

    isInitialized = true;
    console.log("[Bootstrap] Server initialization completed successfully");
  } catch (error) {
    console.error("[Bootstrap] Server initialization failed:", error.message);
    console.warn("[Bootstrap] Continuing without Redis/Queue (fallback mode)");
    isInitialized = true; // Marquer comme initialisé même en cas d'erreur
  }
}

/**
 * Arrêter le serveur (cleanup)
 */
export async function shutdownServer() {
  try {
    console.log("[Bootstrap] Shutting down server...");
    await shutdownQueue();
    await redis.quit();
    console.log("[Bootstrap] Server shutdown completed");
  } catch (error) {
    console.error("[Bootstrap] Error during shutdown:", error.message);
  }
}

/**
 * Vérifier si le serveur est initialisé
 */
export function isServerInitialized() {
  return isInitialized;
}
