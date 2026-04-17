/**
 * Tracking Service — Bloc 12
 * Enregistre chaque lecture d'annonce avec logging détaillé
 * Inclut : adId, cityId, timestamp, durée, userId
 */

import prisma from "../prisma.js";

/**
 * Enregistrer une impression d'annonce
 * Appelé à chaque fois qu'une pub est lue
 */
export async function trackAdImpression(data) {
  const {
    adId,
    cityId,
    userId,
    sessionToken,
    watchedSec = 0,
    completed = false,
    source = "app"
  } = data;

  try {
    // Créer l'enregistrement d'impression
    const impression = await prisma.adImpression.create({
      data: {
        adId,
        cityId: cityId || null,
        userId: userId || null,
        sessionToken,
        watchedSec,
        completed,
        source,
        createdAt: new Date()
      }
    });

    // Mettre à jour les AdDelivery (impressions + lastPlayedAt)
    if (cityId) {
      try {
        await prisma.adDelivery.update({
          where: {
            adId_cityId: { adId, cityId }
          },
          data: {
            impressions: { increment: 1 },
            lastPlayedAt: new Date()
          }
        });
      } catch (err) {
        console.warn(`[trackingService] AdDelivery update failed for ad ${adId} in city ${cityId}:`, err.message);
      }
    }

    // Logger l'événement
    console.log(`[TRACKING] Ad #${adId} viewed in city #${cityId} by user #${userId} (${watchedSec}s, completed: ${completed})`);

    return impression;
  } catch (error) {
    console.error("[trackingService] Error tracking impression:", error);
    throw error;
  }
}

/**
 * Enregistrer un log de diffusion (Broadcast)
 * Appelé quand une pub est diffusée sur un écran/box
 */
export async function trackBroadcast(data) {
  const {
    adId,
    boxId,
    cityId,
    duration = 0
  } = data;

  try {
    const log = await prisma.adBroadcastLog.create({
      data: {
        adId,
        boxId: boxId || null,
        cityId: cityId || null,
        duration,
        timestamp: new Date()
      }
    });

    console.log(`[TRACKING] Broadcast: Ad #${adId} on box #${boxId} in city #${cityId} (${duration}s)`);

    return log;
  } catch (error) {
    console.error("[trackingService] Error tracking broadcast:", error);
    throw error;
  }
}

/**
 * Récupérer les logs de lecture pour une pub
 */
export async function getAdImpressionLogs(adId, options = {}) {
  const {
    limit = 100,
    offset = 0,
    cityId = null,
    userId = null,
    startDate = null,
    endDate = null
  } = options;

  try {
    const where = { adId };

    if (cityId) where.cityId = cityId;
    if (userId) where.userId = userId;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [logs, total] = await Promise.all([
      prisma.adImpression.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
        include: {
          user: { select: { id: true, name: true, email: true } },
          city: { select: { id: true, name: true } }
        }
      }),
      prisma.adImpression.count({ where })
    ]);

    return {
      logs,
      total,
      limit,
      offset,
      hasMore: offset + limit < total
    };
  } catch (error) {
    console.error("[trackingService] Error fetching impression logs:", error);
    throw error;
  }
}

/**
 * Récupérer les logs de diffusion pour une pub
 */
export async function getAdBroadcastLogs(adId, options = {}) {
  const {
    limit = 100,
    offset = 0,
    cityId = null,
    boxId = null,
    startDate = null,
    endDate = null
  } = options;

  try {
    const where = { adId };

    if (cityId) where.cityId = cityId;
    if (boxId) where.boxId = boxId;

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate);
      if (endDate) where.timestamp.lte = new Date(endDate);
    }

    const [logs, total] = await Promise.all([
      prisma.adBroadcastLog.findMany({
        where,
        orderBy: { timestamp: "desc" },
        take: limit,
        skip: offset
      }),
      prisma.adBroadcastLog.count({ where })
    ]);

    return {
      logs,
      total,
      limit,
      offset,
      hasMore: offset + limit < total
    };
  } catch (error) {
    console.error("[trackingService] Error fetching broadcast logs:", error);
    throw error;
  }
}

/**
 * Récupérer les statistiques de tracking pour une pub
 */
export async function getAdTrackingStats(adId) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);

    const [
      totalImpressions,
      impressionsToday,
      impressionsWeek,
      completedImpressions,
      completedToday,
      completedWeek,
      totalBroadcasts,
      broadcastsToday,
      broadcastsWeek,
      avgWatchedSec
    ] = await Promise.all([
      prisma.adImpression.count({ where: { adId } }),
      prisma.adImpression.count({ where: { adId, createdAt: { gte: today } } }),
      prisma.adImpression.count({ where: { adId, createdAt: { gte: lastWeek } } }),
      prisma.adImpression.count({ where: { adId, completed: true } }),
      prisma.adImpression.count({ where: { adId, completed: true, createdAt: { gte: today } } }),
      prisma.adImpression.count({ where: { adId, completed: true, createdAt: { gte: lastWeek } } }),
      prisma.adBroadcastLog.count({ where: { adId } }),
      prisma.adBroadcastLog.count({ where: { adId, timestamp: { gte: today } } }),
      prisma.adBroadcastLog.count({ where: { adId, timestamp: { gte: lastWeek } } }),
      prisma.adImpression.aggregate({
        where: { adId },
        _avg: { watchedSec: true }
      })
    ]);

    const completionRate = totalImpressions > 0
      ? Math.round((completedImpressions / totalImpressions) * 100)
      : 0;

    return {
      adId,
      impressions: {
        total: totalImpressions,
        today: impressionsToday,
        week: impressionsWeek
      },
      completions: {
        total: completedImpressions,
        today: completedToday,
        week: completedWeek,
        rate: completionRate
      },
      broadcasts: {
        total: totalBroadcasts,
        today: broadcastsToday,
        week: broadcastsWeek
      },
      avgWatchedSec: Math.round(avgWatchedSec._avg.watchedSec || 0)
    };
  } catch (error) {
    console.error("[trackingService] Error fetching tracking stats:", error);
    throw error;
  }
}

/**
 * Nettoyer les logs anciens (> 90 jours)
 * À appeler régulièrement (ex: cron job)
 */
export async function cleanupOldLogs(daysOld = 90) {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const [deletedImpressions, deletedBroadcasts] = await Promise.all([
      prisma.adImpression.deleteMany({
        where: { createdAt: { lt: cutoffDate } }
      }),
      prisma.adBroadcastLog.deleteMany({
        where: { timestamp: { lt: cutoffDate } }
      })
    ]);

    console.log(
      `[CLEANUP] Deleted ${deletedImpressions.count} impressions and ${deletedBroadcasts.count} broadcasts older than ${daysOld} days`
    );

    return {
      deletedImpressions: deletedImpressions.count,
      deletedBroadcasts: deletedBroadcasts.count
    };
  } catch (error) {
    console.error("[trackingService] Error cleaning up logs:", error);
    throw error;
  }
}
