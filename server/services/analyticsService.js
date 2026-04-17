import prisma from "../prisma.js";
import { OpenAI } from "openai";

/**
 * Analytics Service — Système "Fort" avec Support BYOK
 * Gère l'agrégation temps réel, Heatmap, Funnel et Conseils IA
 * Utilise la clé OpenAI du partenaire (BYOK) en priorité, puis la clé globale en fallback
 */

export async function getRealtimeAnalytics(partnerId) {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    // 1. Heatmap Horaire (7 jours)
    const impressions = await prisma.adImpression.findMany({
      where: {
        ad: { partnerId },
        createdAt: { gte: sevenDaysAgo }
      },
      select: { createdAt: true }
    });

    const heatmap = Array(7).fill(0).map(() => Array(24).fill(0));
    impressions.forEach(imp => {
      const date = new Date(imp.createdAt);
      const day = date.getDay(); // 0-6 (Dim-Sam)
      const hour = date.getHours(); // 0-23
      heatmap[day][hour]++;
    });

    // 2. Funnel de Conversion (Vu -> Joué -> Gagné -> Réservé)
    const [views, plays, wins, reservations] = await Promise.all([
      prisma.adImpression.count({ where: { ad: { partnerId }, createdAt: { gte: sevenDaysAgo } } }),
      prisma.participation.count({ where: { game: { partnerId }, createdAt: { gte: sevenDaysAgo } } }),
      prisma.participation.count({ where: { game: { partnerId }, pointsEarned: { gt: 0 }, createdAt: { gte: sevenDaysAgo } } }),
      prisma.reservation.count({ where: { partnerId, createdAt: { gte: sevenDaysAgo } } })
    ]);

    const funnel = [
      { label: "Vues Pubs", value: views, color: "#3b82f6" },
      { label: "Participations", value: plays, color: "#8b5cf6" },
      { label: "Gagnants", value: wins, color: "#ec4899" },
      { label: "Réservations", value: reservations, color: "#f59e0b" }
    ];

    // 3. Performance par Jeu (Conversion Rate)
    const games = await prisma.game.findMany({
      where: { partnerId },
      include: {
        _count: {
          select: { participations: true }
        },
        ad: {
          select: {
            _count: {
              select: { impressions: true }
            }
          }
        }
      }
    });

    const gamePerformance = games.map(game => {
      const views = game.ad?._count.impressions || 0;
      const plays = game._count.participations || 0;
      const rate = views > 0 ? (plays / views) * 100 : 0;
      return {
        id: game.id,
        title: game.title,
        views,
        plays,
        conversionRate: Math.round(rate * 10) / 10
      };
    }).sort((a, b) => b.conversionRate - a.conversionRate);

    return {
      heatmap,
      funnel,
      gamePerformance,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error("[analyticsService] Error:", error);
    throw error;
  }
}

/**
 * Générer un conseil IA hebdomadaire basé sur les performances
 * Utilise la clé OpenAI du partenaire (BYOK) en priorité, puis la clé globale en fallback
 */
export async function getAiWeeklyAdvice(partnerId) {
  try {
    // Récupérer la clé OpenAI du partenaire (BYOK)
    const partner = await prisma.partner.findUnique({
      where: { userId: partnerId },
      select: { openaiKey: true }
    });

    // Priorité : clé du partenaire > clé globale
    const apiKey = partner?.openaiKey || process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return {
        advice: "Ajoutez votre clé OpenAI dans Paramètres → Social IA pour activer les conseils stratégiques personnalisés.",
        generatedAt: new Date().toISOString()
      };
    }

    // Créer l'instance OpenAI avec la clé appropriée
    const openai = new OpenAI({ apiKey });
    const stats = await getRealtimeAnalytics(partnerId);
    
    // Préparer les données pour le prompt
    const funnelSummary = stats.funnel.map(f => `${f.label}: ${f.value}`).join(", ");
    const topGame = stats.gamePerformance[0]?.title || "N/A";
    const worstGame = stats.gamePerformance[stats.gamePerformance.length - 1]?.title || "N/A";

    const prompt = `
      En tant qu'expert en marketing digital pour la plateforme AdGame Pro, analyse les performances hebdomadaires suivantes pour un partenaire :
      Données du Funnel : ${funnelSummary}
      Meilleur jeu : ${topGame} (Taux de conversion : ${stats.gamePerformance[0]?.conversionRate || 0}%)
      Jeu le moins performant : ${worstGame} (Taux de conversion : ${stats.gamePerformance[stats.gamePerformance.length - 1]?.conversionRate || 0}%)
      
      Fournis un conseil stratégique court (3-4 phrases), percutant et actionnable pour améliorer le ROI la semaine prochaine. 
      Utilise un ton professionnel mais encourageant. Réponds en français.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 200
    });

    return {
      advice: response.choices[0].message.content,
      generatedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error("[analyticsService] AI Advice Error:", error);
    return { 
      advice: "Analyse indisponible pour le moment. Continuez à optimiser vos campagnes !", 
      generatedAt: new Date().toISOString() 
    };
  }
}
