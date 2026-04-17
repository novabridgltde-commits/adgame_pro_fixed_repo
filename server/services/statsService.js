import prisma from "../prisma.js";

// Cache simple en mémoire avec TTL de 5 minutes
const statsCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function getPartnerDashboardStats(partnerId) {
  const now = Date.now();
  const cached = statsCache.get(partnerId);

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 7);

  // 1. Récupération des counts directs
  const [
    broadcastsToday, broadcastsWeek, broadcastsTotal,
    impressionsToday, impressionsWeek, impressionsTotal,
    completedImpressions,
    gameStats,
    resPending, resConfirmed, resTotal,
    qrScans,
    activeGamesCount,
    referralCount,
    topAdsRaw
  ] = await Promise.all([
    // Broadcasts
    prisma.adBroadcastLog.count({ where: { ad: { partnerId }, timestamp: { gte: today } } }),
    prisma.adBroadcastLog.count({ where: { ad: { partnerId }, timestamp: { gte: lastWeek } } }),
    prisma.adBroadcastLog.count({ where: { ad: { partnerId } } }),
    
    // Impressions
    prisma.adImpression.count({ where: { ad: { partnerId }, createdAt: { gte: today } } }),
    prisma.adImpression.count({ where: { ad: { partnerId }, createdAt: { gte: lastWeek } } }),
    prisma.adImpression.count({ where: { ad: { partnerId } } }),
    
    // Completion Rate calculation
    prisma.adImpression.count({ where: { ad: { partnerId }, completed: true } }),

    // Jeux & Participations
    prisma.participation.aggregate({
      where: { game: { partnerId } },
      _count: { id: true },
      _sum: { pointsEarned: true },
    }),

    // Réservations
    prisma.reservation.count({ where: { partnerId, status: 'pending' } }),
    prisma.reservation.count({ where: { partnerId, status: 'confirmed' } }),
    prisma.reservation.count({
      where: {
        partnerId,
        createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }
      }
    }),

    // Scans QR
    prisma.gameQrToken.count({
      where: { game: { partnerId }, usedAt: { not: null } }
    }),

    // Jeux actifs
    prisma.game.count({
      where: { partnerId, isActive: true }
    }),

    // Parrainages (utilisateurs inscrits via un parrainage lié à ce partenaire ou ses jeux)
    prisma.referralEvent.count({
      where: { referrer: { partner: { userId: partnerId } } }
    }),

    // Top Ads (Utilisation de groupBy pour les impressions)
    prisma.adImpression.groupBy({
      by: ['adId'],
      where: { ad: { partnerId } },
      _count: { _all: true },
      orderBy: { _count: { adId: 'desc' } },
      take: 5
    })
  ]);

  // Récupérer les détails des publicités et calculer le taux de complétion par pub
  const topAds = await Promise.all(topAdsRaw.map(async (item) => {
    const ad = await prisma.ad.findUnique({ where: { id: item.adId }, select: { title: true } });
    const completed = await prisma.adImpression.count({ where: { adId: item.adId, completed: true } });
    const total = item._count._all;
    return {
      id: item.adId,
      title: ad?.title || `Ad #${item.adId}`,
      impressions: total,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  }));

  const completionRate = impressionsTotal > 0 
    ? Math.round((completedImpressions / impressionsTotal) * 100) 
    : 0;

  const data = {
    broadcasts: {
      today: broadcastsToday,
      week: broadcastsWeek,
      total: broadcastsTotal,
    },
    impressions: {
      today: impressionsToday,
      week: impressionsWeek,
      total: impressionsTotal,
    },
    games: {
      active: activeGamesCount,
      totalPlays: gameStats._count.id || 0,
      coinsDistributed: gameStats._sum.pointsEarned || 0,
    },
    reservations: {
      pending: resPending,
      confirmed: resConfirmed,
      thisMonth: resTotal,
    },
    qrScans,
    referralCount,
    completionRate,
    topAds,
  };

  statsCache.set(partnerId, { data, expiresAt: now + CACHE_TTL });

  return data;
}
