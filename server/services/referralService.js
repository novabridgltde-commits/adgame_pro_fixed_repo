import prisma from "../prisma.js";

/**
 * Gère la logique de parrainage lors de l'inscription d'un nouvel utilisateur.
 */
export async function handleReferralOnRegister(newUserId, referralCode) {
  if (!referralCode) return;

  try {
    // 1. Trouver le parrain
    const referrer = await prisma.user.findUnique({
      where: { referralCode }
    });

    if (!referrer || referrer.id === newUserId) return;

    // 2. Vérifier si un événement de parrainage existe déjà pour ce couple (sécurité)
    const existingEvent = await prisma.referralEvent.findUnique({
      where: {
        referrerId_referredId: {
          referrerId: referrer.id,
          referredId: newUserId
        }
      }
    });

    if (existingEvent) return;

    // 3. Calculer les gains et paliers
    const newReferralCount = referrer.referralCount + 1;
    let bonusCoins = 10; // Base: 10 coins par inscription
    let milestone = null;

    // Paliers bonus
    if (newReferralCount === 5) {
      bonusCoins += 50;
      milestone = "5_REFERRALS";
    } else if (newReferralCount === 10) {
      bonusCoins += 100;
      milestone = "10_REFERRALS";
    } else if (newReferralCount === 25) {
      bonusCoins += 500;
      milestone = "AMBASSADOR";
    }

    // 4. Transaction atomique pour mettre à jour le parrain et créer l'événement
    await prisma.$transaction([
      // Créer l'événement de parrainage
      prisma.referralEvent.create({
        data: {
          referrerId: referrer.id,
          referredId: newUserId,
          coinsAwarded: bonusCoins,
          milestone
        }
      }),
      // Mettre à jour le parrain
      prisma.user.update({
        where: { id: referrer.id },
        data: {
          referralCount: { increment: 1 },
          referralCoins: { increment: bonusCoins },
          adCoins: { increment: bonusCoins },
          isAmbassador: newReferralCount >= 25 ? true : referrer.isAmbassador
        }
      }),
      // Marquer le filleul
      prisma.user.update({
        where: { id: newUserId },
        data: { referredBy: referralCode }
      }),
      // Notifier le parrain
      prisma.notification.create({
        data: {
          userId: referrer.id,
          type: "system",
          title: "🎁 Nouveau parrainage !",
          message: `Félicitations ! Un nouvel utilisateur s'est inscrit avec votre code. Vous avez gagné ${bonusCoins} AdCoins.`
        }
      })
    ]);

  } catch (error) {
    console.error("[ReferralService] Error handling referral:", error);
    // On échoue silencieusement pour ne pas bloquer l'inscription
  }
}
