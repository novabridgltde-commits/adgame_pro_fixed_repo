/**
 * Advanced Stats Service — Bloc 10
 * Fournit des statistiques détaillées par ville et ROI pour les partenaires
 */

import prisma from "../prisma.js";

const statsCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Récupérer les stats détaillées par ville pour un partenaire
 * Inclut : impressions, vues, conversions, ROI par ville
 */
export async function getPartnerStatsByCity(partnerId) {
  const cacheKey = `stats-by-city-${partnerId}`;
  const now = Date.now();
  const cached = statsCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 7);

  const lastMonth = new Date();
  lastMonth.setDate(lastMonth.getDate() - 30);

  try {
    // Récupérer toutes les villes où le partenaire a des pubs
    const partnerAds = await prisma.ad.findMany({
      where: { partnerId },
      include: { adCities: { include: { city: true } } }
    });

    const cityIds = [...new Set(partnerAds.flatMap(ad => ad.adCities.map(ac => ac.city.id)))];

    // Récupérer les stats par ville
    const citiesStats = await Promise.all(
      cityIds.map(async (cityId) => {
        const city = await prisma.city.findUnique({ where: { id: cityId } });

        const [
          impressionsTotal,
          impressionsWeek,
          impressionsMonth,
          completedTotal,
          completedWeek,
          adDeliveries,
          totalPrice,
          broadcasts
        ] = await Promise.all([
          // Impressions totales
          prisma.adImpression.count({
            where: {
              cityId,
              ad: { partnerId }
            }
          }),

          // Impressions cette semaine
          prisma.adImpression.count({
            where: {
              cityId,
              ad: { partnerId },
              createdAt: { gte: lastWeek }
            }
          }),

          // Impressions ce mois
          prisma.adImpression.count({
            where: {
              cityId,
              ad: { partnerId },
              createdAt: { gte: lastMonth }
            }
          }),

          // Vues complètes
          prisma.adImpression.count({
            where: {
              cityId,
              ad: { partnerId },
              completed: true
            }
          }),

          // Vues complètes cette semaine
          prisma.adImpression.count({
            where: {
              cityId,
              ad: { partnerId },
              completed: true,
              createdAt: { gte: lastWeek }
            }
          }),

          // Récupérer les AdDelivery pour cette ville
          prisma.adDelivery.findMany({
            where: {
              cityId,
              ad: { partnerId }
            },
            include: { ad: true }
          }),

          // Prix total des pubs dans cette ville
          prisma.ad.aggregate({
            where: {
              partnerId,
              adCities: { some: { cityId } }
            },
            _sum: { totalPrice: true }
          }),

          // Logs de diffusion
          prisma.adBroadcastLog.count({
            where: {
              cityId,
              ad: { partnerId }
            }
          })
        ]);

        const completionRate = impressionsTotal > 0
          ? Math.round((completedTotal / impressionsTotal) * 100)
          : 0;

        // Calcul du ROI simplifié
        // ROI = (Impressions * Valeur moyenne par impression) / Budget
        // Valeur moyenne = 0.01 DT par impression (arbitraire, à ajuster)
        const budgetSpent = totalPrice._sum.totalPrice || 0;
        const estimatedRevenue = impressionsTotal * 0.01; // 0.01 DT par impression
        const roi = budgetSpent > 0 ? Math.round((estimatedRevenue / budgetSpent) * 100) : 0;

        return {
          cityId,
          cityName: city?.name || "Unknown",
          countryCode: city?.countryCode || "TN",
          impressions: {
            total: impressionsTotal,
            week: impressionsWeek,
            month: impressionsMonth
          },
          completions: {
            total: completedTotal,
            week: completedWeek,
            rate: completionRate
          },
          broadcasts: broadcasts,
          budget: budgetSpent,
          estimatedRevenue: Math.round(estimatedRevenue * 100) / 100,
          roi: roi,
          activeAds: adDeliveries.length,
          weight: adDeliveries.reduce((sum, d) => sum + d.weight, 0) / Math.max(1, adDeliveries.length)
        };
      })
    );

    // Trier par impressions (décroissant)
    citiesStats.sort((a, b) => b.impressions.total - a.impressions.total);

    const data = {
      partnerId,
      citiesStats,
      summary: {
        totalCities: citiesStats.length,
        totalImpressions: citiesStats.reduce((sum, c) => sum + c.impressions.total, 0),
        totalCompletions: citiesStats.reduce((sum, c) => sum + c.completions.total, 0),
        averageCompletionRate: citiesStats.length > 0
          ? Math.round(citiesStats.reduce((sum, c) => sum + c.completions.rate, 0) / citiesStats.length)
          : 0,
        totalBudget: citiesStats.reduce((sum, c) => sum + c.budget, 0),
        totalEstimatedRevenue: Math.round(
          citiesStats.reduce((sum, c) => sum + c.estimatedRevenue, 0) * 100
        ) / 100,
        averageROI: citiesStats.length > 0
          ? Math.round(citiesStats.reduce((sum, c) => sum + c.roi, 0) / citiesStats.length)
          : 0
      }
    };

    statsCache.set(cacheKey, { data, expiresAt: now + CACHE_TTL });
    return data;
  } catch (error) {
    console.error("[advancedStatsService] Error:", error);
    throw error;
  }
}

/**
 * Récupérer les alertes système pour l'admin (Bloc 11)
 * Détecte : villes < 2 pubs, pubs inactives, budgets épuisés
 */
export async function getAdminAlerts() {
  const cacheKey = "admin-alerts";
  const now = Date.now();
  const cached = statsCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  try {
    const alerts = [];

    // 1. Villes avec < 2 pubs approuvées
    const cities = await prisma.city.findMany({
      include: {
        adCities: {
          include: {
            ad: {
              where: { status: "approved" }
            }
          }
        }
      }
    });

    cities.forEach(city => {
      const approvedAds = city.adCities.filter(ac => ac.ad.status === "approved");
      if (approvedAds.length < 2) {
        alerts.push({
          type: "LOW_ADS",
          severity: "warning",
          city: city.name,
          message: `Seulement ${approvedAds.length} pub(s) approuvée(s) dans ${city.name}. Minimum recommandé : 2.`,
          timestamp: new Date()
        });
      }
    });

    // 2. Pubs inactives (status pending depuis > 7 jours)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const inactiveAds = await prisma.ad.findMany({
      where: {
        status: "pending",
        createdAt: { lt: sevenDaysAgo }
      },
      include: { partner: { include: { user: true } } }
    });

    inactiveAds.forEach(ad => {
      alerts.push({
        type: "INACTIVE_AD",
        severity: "info",
        adId: ad.id,
        adTitle: ad.title,
        partner: ad.partner?.user?.name || "Unknown",
        message: `Pub "${ad.title}" en attente depuis ${Math.floor((now - ad.createdAt.getTime()) / (1000 * 60 * 60 * 24))} jours.`,
        timestamp: ad.createdAt
      });
    });

    // 3. Pubs avec budget épuisé (impressions > budget * 100)
    const expensiveAds = await prisma.ad.findMany({
      where: { status: "approved" },
      include: {
        adDeliveries: true,
        partner: { include: { user: true } }
      }
    });

    expensiveAds.forEach(ad => {
      const totalImpressions = ad.adDeliveries.reduce((sum, d) => sum + d.impressions, 0);
      const budgetThreshold = ad.totalPrice * 100; // 1 DT = 100 impressions (arbitraire)

      if (totalImpressions > budgetThreshold && ad.totalPrice > 0) {
        alerts.push({
          type: "BUDGET_EXCEEDED",
          severity: "alert",
          adId: ad.id,
          adTitle: ad.title,
          partner: ad.partner?.user?.name || "Unknown",
          message: `Pub "${ad.title}" a dépassé son budget : ${totalImpressions} impressions pour un budget de ${budgetThreshold}.`,
          timestamp: new Date()
        });
      }
    });

    const data = {
      total: alerts.length,
      byType: {
        LOW_ADS: alerts.filter(a => a.type === "LOW_ADS").length,
        INACTIVE_AD: alerts.filter(a => a.type === "INACTIVE_AD").length,
        BUDGET_EXCEEDED: alerts.filter(a => a.type === "BUDGET_EXCEEDED").length
      },
      alerts: alerts.sort((a, b) => b.timestamp - a.timestamp)
    };

    statsCache.set(cacheKey, { data, expiresAt: now + CACHE_TTL });
    return data;
  } catch (error) {
    console.error("[getAdminAlerts] Error:", error);
    throw error;
  }
}

/**
 * Récupérer la matrice Pub/Ville pour l'admin (Bloc 11)
 */
export async function getAdminMatrix() {
  const cacheKey = "admin-matrix";
  const now = Date.now();
  const cached = statsCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  try {
    const ads = await prisma.ad.findMany({
      where: { status: "approved" },
      include: {
        partner: { include: { user: true } },
        adDeliveries: {
          include: { city: true }
        }
      }
    });

    const cities = await prisma.city.findMany();

    // Construire la matrice
    const matrix = ads.map(ad => {
      const row = {
        adId: ad.id,
        adTitle: ad.title,
        partner: ad.partner?.user?.name || "Unknown",
        totalPrice: ad.totalPrice,
        status: ad.status
      };

      cities.forEach(city => {
        const delivery = ad.adDeliveries.find(d => d.cityId === city.id);
        row[`city_${city.id}`] = {
          cityName: city.name,
          impressions: delivery?.impressions || 0,
          weight: delivery?.weight || 0,
          boost: delivery?.boost || 1.0,
          disabled: delivery?.disabled || false
        };
      });

      return row;
    });

    const data = {
      ads: matrix,
      cities: cities.map(c => ({ id: c.id, name: c.name, countryCode: c.countryCode })),
      timestamp: new Date()
    };

    statsCache.set(cacheKey, { data, expiresAt: now + CACHE_TTL });
    return data;
  } catch (error) {
    console.error("[getAdminMatrix] Error:", error);
    throw error;
  }
}
