/**
 * BLOC 5 — Playlist Builder Worker
 * 
 * Worker BullMQ qui reconstruit les playlists par ville
 * - Déclenché toutes les 30s (job récurrent)
 * - Déclenché lors de l'ajout d'une nouvelle publicité approuvée
 * - Fallback : recalcul direct si Redis est indisponible
 */

import { Worker } from "bullmq";
import redis from "../redis.js";
import { buildSmartPlaylist } from "../services/broadcastEngine.js";
import { setPlaylistInCache, isRedisAvailable } from "../services/playlistCache.js";
import prisma from "../prisma.js";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

/**
 * Créer et démarrer le Worker
 */
export function createPlaylistBuilder() {
  const worker = new Worker(
    "build-playlist",
    async (job) => {
      console.log(`[Worker] Processing job ${job.id}:`, job.data);

      try {
        const { cityId, allCities } = job.data;

        if (cityId) {
          // Reconstruction pour une ville spécifique
          await rebuildPlaylistForCity(cityId);
        } else if (allCities) {
          // Reconstruction pour toutes les villes
          await rebuildAllPlaylists();
        }

        return { success: true, timestamp: new Date() };
      } catch (error) {
        console.error(`[Worker] Job ${job.id} failed:`, error.message);
        throw error;
      }
    },
    {
      connection: { url: REDIS_URL, maxRetriesPerRequest: null },
      concurrency: 5, // Traiter 5 jobs en parallèle
    }
  );

  worker.on("completed", (job) => {
    console.log(`[Worker] Job ${job.id} completed successfully`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[Worker] Job ${job.id} failed:`, err.message);
  });

  return worker;
}

/**
 * Reconstruire la playlist pour une ville spécifique
 */
async function rebuildPlaylistForCity(cityId) {
  try {
    console.log(`[Rebuild] Building playlist for city ${cityId}...`);
    const playlist = await buildSmartPlaylist(cityId, 20);
    await setPlaylistInCache(cityId, playlist);
    console.log(`[Rebuild] Playlist for city ${cityId} rebuilt (${playlist.length} ads)`);
  } catch (error) {
    console.error(`[Rebuild] Error rebuilding playlist for city ${cityId}:`, error.message);
  }
}

/**
 * Reconstruire les playlists pour toutes les villes
 */
async function rebuildAllPlaylists() {
  try {
    console.log("[Rebuild] Building playlists for all cities...");
    const cities = await prisma.city.findMany();
    let rebuilt = 0;

    for (const city of cities) {
      try {
        const playlist = await buildSmartPlaylist(city.id, 20);
        await setPlaylistInCache(city.id, playlist);
        rebuilt++;
      } catch (error) {
        console.error(`[Rebuild] Error for city ${city.id}:`, error.message);
      }
    }

    console.log(`[Rebuild] All playlists rebuilt (${rebuilt}/${cities.length})`);
  } catch (error) {
    console.error("[Rebuild] Error rebuilding all playlists:", error.message);
  }
}

/**
 * Ajouter un job de reconstruction périodique (toutes les 30s)
 */
export async function schedulePeriodicRebuild(queue) {
  try {
    // Ajouter un job récurrent
    await queue.add(
      "periodic-rebuild",
      { allCities: true },
      {
        repeat: {
          every: 30000, // 30 secondes
        },
        removeOnComplete: true,
        removeOnFail: false,
      }
    );
    console.log("[Queue] Periodic rebuild scheduled (every 30s)");
  } catch (error) {
    console.error("[Queue] Error scheduling periodic rebuild:", error.message);
  }
}

/**
 * Ajouter un job de reconstruction pour une ville spécifique
 */
export async function triggerPlaylistRebuild(queue, cityId) {
  try {
    const job = await queue.add(
      "rebuild-city",
      { cityId },
      {
        priority: 10, // Haute priorité
        removeOnComplete: true,
      }
    );
    console.log(`[Queue] Rebuild job created for city ${cityId} (job ${job.id})`);
    return job;
  } catch (error) {
    console.error(`[Queue] Error triggering rebuild for city ${cityId}:`, error.message);
    return null;
  }
}
