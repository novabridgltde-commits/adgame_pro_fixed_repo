import { router, partnerProcedure, adminProcedure } from "../trpc.js";
import { getPartnerDashboardStats } from "../services/statsService.js";
import { getPartnerStatsByCity, getAdminAlerts, getAdminMatrix } from "../services/advancedStatsService.js";
import prisma from "../prisma.js";

async function loadStats(ctx) {
  return getPartnerDashboardStats(ctx.user.id);
}

export const statsRouter = router({
  getDashboard: partnerProcedure.query(async ({ ctx }) => loadStats(ctx)),
  getPartnerDashboard: partnerProcedure.query(async ({ ctx }) => loadStats(ctx)),

  // ── BLOC 10 : Stats avancées par ville ────────────────────────
  getStatsByCity: partnerProcedure.query(async ({ ctx }) => {
    return getPartnerStatsByCity(ctx.user.id);
  }),

  // ── BLOC 11 : Alertes admin ────────────────────────────────────
  getAdminAlerts: adminProcedure.query(async () => {
    return getAdminAlerts();
  }),

  // ── BLOC 11 : Matrice Pub/Ville ───────────────────────────────
  getAdminMatrix: adminProcedure.query(async () => {
    return getAdminMatrix();
  }),

  // ── BLOC 9 : IA Optimisation — Score intelligent par pub/ville ─
  getAiOptimization: partnerProcedure.query(async ({ ctx }) => {
    try {
      const partnerId = ctx.user.id;

      // Récupérer les pubs approuvées du partenaire avec leurs livraisons
      const ads = await prisma.ad.findMany({
        where: { partnerId, status: "approved" },
        include: {
          adDeliveries: {
            include: { city: true },
          },
          impressions: true,
        },
      });

      const recommendations = [];

      for (const ad of ads) {
        for (const delivery of ad.adDeliveries) {
          const cityImpressions = ad.impressions.filter(
            (imp) => imp.cityId === delivery.cityId
          );
          const impressions = cityImpressions.length;
          const conversions = cityImpressions.filter((imp) => imp.completed).length;
          const conversionRate = impressions > 0 ? conversions / impressions : 0;
          const budget = ad.totalPrice || 0;
          const boost = delivery.boost || 1.0;

          // Score IA : (budget / (impressions + 10)) + boost
          let score = (budget / (impressions + 10)) + Math.min(boost, 5);

          // Bonus performance : si taux de conversion > 10%
          if (conversionRate > 0.1) score += 2;

          // Détection pub morte : > 100 impressions, 0 conversion
          let status = "active";
          let recommendation = "";

          if (impressions > 100 && conversions === 0) {
            status = "dead";
            recommendation = `Pub "${ad.title}" inactive dans ${delivery.city.name} : ${impressions} impressions sans conversion. Envisagez de modifier le contenu.`;
          } else if (conversionRate > 0.1) {
            status = "top";
            recommendation = `"${ad.title}" performe bien dans ${delivery.city.name} (${Math.round(conversionRate * 100)}% de conversion). Augmentez le budget ici.`;
          } else if (impressions < 10) {
            status = "new";
            recommendation = `"${ad.title}" vient de démarrer dans ${delivery.city.name}. Attendez plus d'impressions pour optimiser.`;
          } else {
            recommendation = `"${ad.title}" dans ${delivery.city.name} : score ${score.toFixed(2)}. Performance normale.`;
          }

          recommendations.push({
            adId: ad.id,
            adTitle: ad.title,
            cityId: delivery.cityId,
            cityName: delivery.city.name,
            score: Math.round(score * 100) / 100,
            impressions,
            conversions,
            conversionRate: Math.round(conversionRate * 1000) / 10,
            boost,
            status,
            recommendation,
          });
        }
      }

      // Trier par score décroissant
      recommendations.sort((a, b) => b.score - a.score);

      return {
        recommendations,
        summary: {
          total: recommendations.length,
          top: recommendations.filter(r => r.status === "top").length,
          dead: recommendations.filter(r => r.status === "dead").length,
          active: recommendations.filter(r => r.status === "active").length,
        },
      };
    } catch (error) {
      console.error("[getAiOptimization] Error:", error);
      return { recommendations: [], summary: { total: 0, top: 0, dead: 0, active: 0 } };
    }
  }),
});
