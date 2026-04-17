/**
 * BLOC 5 — Queue Manager Service
 * 
 * Gestion centralisée de la file d'attente BullMQ
 * - Création de la queue build-playlist
 * - Démarrage du Worker
 * - Gestion des jobs
 */

import { Queue } from "bullmq";
import { createPlaylistBuilder, schedulePeriodicRebuild, triggerPlaylistRebuild } from "../workers/playlistBuilder.js";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

let queue = null;
let worker = null;

/**
 * Initialiser la queue et le worker
 */
export async function initializeQueue() {
  try {
    // Créer la queue
    queue = new Queue("build-playlist", {
      connection: { url: REDIS_URL, maxRetriesPerRequest: null },
    });

    console.log("[Queue] Queue initialized");

    // Créer et démarrer le worker
    worker = createPlaylistBuilder();
    console.log("[Queue] Worker started");

    // Planifier la reconstruction périodique
    await schedulePeriodicRebuild(queue);

    return { queue, worker };
  } catch (error) {
    console.error("[Queue] Error initializing queue:", error.message);
    throw error;
  }
}

/**
 * Récupérer la queue
 */
export function getQueue() {
  if (!queue) {
    throw new Error("Queue not initialized. Call initializeQueue() first.");
  }
  return queue;
}

/**
 * Déclencher la reconstruction d'une playlist pour une ville
 */
export async function rebuildPlaylistForCity(cityId) {
  if (!queue) {
    throw new Error("Queue not initialized");
  }
  return triggerPlaylistRebuild(queue, cityId);
}

/**
 * Arrêter le worker et la queue
 */
export async function shutdownQueue() {
  try {
    if (worker) {
      await worker.close();
      console.log("[Queue] Worker stopped");
    }
    if (queue) {
      await queue.close();
      console.log("[Queue] Queue stopped");
    }
  } catch (error) {
    console.error("[Queue] Error shutting down queue:", error.message);
  }
}
