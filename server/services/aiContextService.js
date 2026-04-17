import prisma from "../prisma.js";

/**
 * Récupère le contexte métier complet d'un partenaire pour l'IA.
 * @param {number} partnerId 
 * @returns {Promise<string>} Contexte formaté pour le prompt système
 */
export async function getPartnerBusinessContext(partnerId) {
  try {
    const now = new Date();
    const todayStart = new Date(now.setHours(0, 0, 0, 0));
    const todayEnd = new Date(now.setHours(23, 59, 59, 999));

    // 1. Récupérer les réservations du jour
    const reservations = await prisma.reservation.findMany({
      where: {
        partnerId,
        date: { gte: todayStart, lte: todayEnd },
        status: { not: 'cancelled' }
      },
      select: { id: true, date: true, status: true }
    });

    // 2. Récupérer les offres Flash Deals actives
    const activeOffers = await prisma.offer.findMany({
      where: {
        partnerId,
        isActive: true,
        endDate: { gte: new Date() }
      },
      select: { title: true, discount: true, type: true, promoCode: true, winnersCount: true, maxWinners: true }
    });

    // 3. Récupérer les infos de base du partenaire
    const partner = await prisma.partner.findUnique({
      where: { id: partnerId },
      select: { businessName: true, category: true, address: true, openingHours: true }
    });

    // Construction du bloc de contexte
    let context = `--- CONTEXTE RÉEL DU PARTENAIRE (${partner?.businessName || 'Inconnu'}) ---\n`;
    context += `Catégorie: ${partner?.category || 'N/A'}\n`;
    context += `Adresse: ${partner?.address || 'N/A'}\n`;
    context += `Horaires: ${JSON.stringify(partner?.openingHours || {})}\n\n`;

    context += `--- RÉSERVATIONS DU JOUR (${reservations.length}) ---\n`;
    if (reservations.length > 0) {
      reservations.forEach(r => {
        context += `- ID #${r.id}: ${r.date.toLocaleTimeString()} (${r.status})\n`;
      });
    } else {
      context += "Aucune réservation pour le moment.\n";
    }

    context += `\n--- OFFRES ET PROMOS ACTIVES ---\n`;
    if (activeOffers.length > 0) {
      activeOffers.forEach(o => {
        const remaining = o.maxWinners - o.winnersCount;
        context += `- ${o.title}: ${o.discount}${o.type === 'percentage' ? '%' : ' DT'} de remise. Code: ${o.promoCode} (${remaining} restants)\n`;
      });
    } else {
      context += "Aucune offre promotionnelle active.\n";
    }

    return context;
  } catch (error) {
    console.error("[aiContextService] Error fetching context:", error);
    return "Erreur lors de la récupération du contexte métier.";
  }
}
