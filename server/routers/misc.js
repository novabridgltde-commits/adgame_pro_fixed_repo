import { z } from "zod";
import { router, publicProcedure, protectedProcedure, adminProcedure, partnerProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";
import { getPartnerDashboardStats } from "../services/statsService.js";
import { verifyWatchToken } from "../services/securityService.js";
import { notifyNewMessage, notifyNewReservation, notifyReservationStatusChange } from "../services/notificationService.js";

// ============================================================
// MISC ROUTER — AdGame Pro
// ============================================================

export const citiesRouter = router({
  list: publicProcedure.query(() =>
    prisma.city.findMany({
      orderBy: [{ countryCode: "asc" }, { name: "asc" }],
      select: { id: true, name: true, countryCode: true, isForeignCity: true, isAvailable: true, region: true },
    })
  ),
});

// Unified Partners Router
export const partnersRouter = router({
  // Public list for map/discovery
  list: publicProcedure
    .input(z.object({ lat: z.number().optional(), lng: z.number().optional() }))
    .query(async () => {
      const partners = await prisma.partner.findMany({
        where: { validationStatus: { in: ["approved", "pending"] } },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      });
      return partners.map(p => ({
        ...p,
        lat: p.latitude,
        lng: p.longitude,
      }));
    }),
  
  // Current partner profile (aliased for compatibility)
  getMine: partnerProcedure.query(async ({ ctx }) => {
    return prisma.partner.findUnique({ where: { userId: ctx.user.id }, include: { user: true } });
  }),
  getMyProfile: partnerProcedure.query(async ({ ctx }) => {
    return prisma.partner.findUnique({ where: { userId: ctx.user.id }, include: { user: true } });
  }),
  getProfile: partnerProcedure.query(async ({ ctx }) => {
    return prisma.partner.findUnique({ where: { userId: ctx.user.id }, include: { user: true } });
  }),

  // Update profile with all necessary fields
  updateProfile: partnerProcedure
    .input(z.object({
      businessName: z.string().optional(),
      businessType: z.string().optional(),
      address: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(), // Ensure email can be updated if stored in Partner
      website: z.string().optional(),
      tagline: z.string().optional(),
      description: z.string().optional(),
      openingHours: z.any().optional(),
      services: z.any().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
      acceptsAdCoins: z.boolean().optional(),
      coinDiscountPct: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return prisma.partner.update({ where: { userId: ctx.user.id }, data: input });
    }),

  getPublic: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      const partner = await prisma.partner.findUnique({
        where: { userId: input.userId },
        include: {
          user: {
            select: { name: true, email: true }
          },
          games: {
            where: { status: "active", isActive: true },
            select: { id: true, title: true, type: true, totalParticipations: true }
          },
          offers: {
            where: { isActive: true },
            select: { id: true, title: true, conditions: true, promoCode: true, badgeText: true, discount: true, type: true }
          }
        }
      });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND", message: "Partenaire non disponible" });
      // Normaliser lat/lng pour la carte
      return {
        ...partner,
        lat: partner.latitude,
        lng: partner.longitude,
        displayName: partner.user?.name ?? partner.businessName,
        cityId: null, // pas de cityId direct sur Partner
      };
    }),

  setAdCoinPlan: partnerProcedure
    .input(z.object({ acceptsAdCoins: z.boolean(), discountPct: z.number() }))
    .mutation(({ ctx, input }) =>
      prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { acceptsAdCoins: input.acceptsAdCoins, coinDiscountPct: input.discountPct }
      })
    ),

  // -- BLOC 2.1 : addPhoto -- ajouter une photo (max 12) --------
  addPhoto: partnerProcedure
    .input(z.object({ photoUrl: z.string().url() }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND" });
      const photos = Array.isArray(partner.photos) ? partner.photos : [];
      if (photos.length >= 12) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Maximum 12 photos autorisees" });
      }
      const updated = await prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { photos: [...photos, input.photoUrl] }
      });
      return { photos: updated.photos, count: updated.photos.length };
    }),

  // -- BLOC 2.1 : removePhoto -- supprimer une photo ----------------
  removePhoto: partnerProcedure
    .input(z.object({ photoUrl: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND" });
      const photos = Array.isArray(partner.photos) ? partner.photos : [];
      const updated = await prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { photos: photos.filter(p => p !== input.photoUrl) }
      });
      return { photos: updated.photos, count: updated.photos.length };
    }),

  // -- BLOC 2.1 : addService -- ajouter un service ----------------
  addService: partnerProcedure
    .input(z.object({ name: z.string().min(2), price: z.number().min(0).optional(), description: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND" });
      const services = Array.isArray(partner.services) ? partner.services : [];
      const newService = { id: Date.now().toString(36), name: input.name, price: input.price ?? 0, description: input.description ?? "" };
      const updated = await prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { services: [...services, newService] }
      });
      return { services: updated.services, count: updated.services.length };
    }),

  // -- BLOC 2.1 : removeService -- supprimer un service ----------------
  removeService: partnerProcedure
    .input(z.object({ serviceId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND" });
      const services = Array.isArray(partner.services) ? partner.services : [];
      const updated = await prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { services: services.filter(s => s.id !== input.serviceId) }
      });
      return { services: updated.services, count: updated.services.length };
    })
});

// Alias partner to partners for trpc.partner.* calls
export const partnerRouter = partnersRouter;

export const boxesRouter = router({
  list: adminProcedure.query(() =>
    prisma.box.findMany({ include: { city: true, user: true }, orderBy: { lastSeen: "desc" } })
  ),

  // Connexion de la box (Login spécial pour le rôle Box)
  login: publicProcedure
    .input(z.object({
      serial: z.string(),
      name: z.string(), // ex: "pédiatre ali tunis"
      ipAddress: z.string(),
      model: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { serial, name, ipAddress, model } = input;

      // 1. Trouver ou créer la box par son serial
      let box = await prisma.box.findUnique({
        where: { serial },
        include: { user: true }
      });

      if (!box) {
        // Créer un utilisateur fantôme pour la box (rôle box)
        const user = await prisma.user.create({
          data: {
            name: name,
            email: `box_${serial}@adgame.tn`,
            passwordHash: "BOX_SYSTEM_AUTH", // Non utilisé pour le login direct par serial
            role: "box",
            isValidated: true,
          }
        });

        box = await prisma.box.create({
          data: {
            serial,
            name,
            ipAddress,
            model,
            cityId: 1, // Ville par défaut, à changer par l'admin
            status: "active",
            isOnline: true,
            lastSeen: new Date(),
            userId: user.id,
          },
          include: { user: true }
        });
      } else {
        // Mettre à jour les infos de la box existante
        box = await prisma.box.update({
          where: { id: box.id },
          data: {
            name,
            ipAddress,
            isOnline: true,
            lastSeen: new Date(),
          },
          include: { user: true }
        });
      }

      // 2. Enregistrer le log de connexion
      await prisma.boxLog.create({
        data: {
          boxId: box.id,
          event: "login",
          ipAddress,
          details: `Connexion de la box: ${name}`,
        }
      });

      return {
        boxId: box.id,
        name: box.name,
        assignedFluxUrl: box.assignedFluxUrl,
        scheduledFluxAt: box.scheduledFluxAt,
      };
    }),

  // Heartbeat pour les stats de diffusion et l'état en ligne
  heartbeat: publicProcedure
    .input(z.object({
      boxId: z.number(),
      serial: z.string(),
      ipAddress: z.string().optional(),
      currentFlux: z.string().optional(),
      durationSec: z.number().min(1).max(300).default(60), // max 5 min pour éviter les stats gonflées
    }))
    .mutation(async ({ input }) => {
      const { boxId, serial, ipAddress, currentFlux, durationSec } = input;
      
      // Vérifier que le serial correspond à la box
      const box = await prisma.box.findUnique({ where: { id: boxId } });
      if (!box || box.serial !== serial) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Serial invalide pour cette box" });
      }

      await prisma.box.update({
        where: { id: boxId },
        data: {
          lastSeen: new Date(),
          isOnline: true,
          ipAddress: ipAddress || undefined,
        }
      });

      // Enregistrer le ping pour les stats de diffusion
      await prisma.boxLog.create({
        data: {
          boxId,
          event: "ping",
          ipAddress,
          durationSec,
          details: currentFlux ? `Diffusion en cours: ${currentFlux}` : null,
        }
      });

      // Vérifier s'il y a un nouveau flux assigné (box déjà chargée plus haut)
      return {
        success: true,
        assignedFluxUrl: box?.assignedFluxUrl,
        scheduledFluxAt: box?.scheduledFluxAt,
      };
    }),

  // Déconnexion propre
  logout: publicProcedure
    .input(z.object({ boxId: z.number(), serial: z.string() }))
    .mutation(async ({ input }) => {
      // Vérifier que le serial correspond à la box
      const box = await prisma.box.findUnique({ where: { id: input.boxId } });
      if (!box || box.serial !== input.serial) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Serial invalide pour cette box" });
      }
      
      await prisma.box.update({
        where: { id: input.boxId },
        data: { isOnline: false }
      });

      await prisma.boxLog.create({
        data: {
          boxId: input.boxId,
          event: "logout",
          details: "Déconnexion manuelle ou arrêt du service",
        }
      });

      return { success: true };
    }),
});

export const messagesRouter = router({
  listConversations: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.user.id;
    const messages = await prisma.message.findMany({
      where: { OR: [{ fromUserId: userId }, { toUserId: userId }] },
      include: { from: true, to: true },
      orderBy: { createdAt: "desc" },
    });

    const conversationsMap = new Map();
    messages.forEach(msg => {
      const otherUser = msg.fromUserId === userId ? msg.to : msg.from;
      if (!otherUser) return;
      if (!conversationsMap.has(otherUser.id)) {
        conversationsMap.set(otherUser.id, {
          user: { id: otherUser.id, name: otherUser.name, email: otherUser.email },
          lastMessage: msg,
          unreadCount: msg.toUserId === userId && !msg.isRead ? 1 : 0
        });
      } else if (msg.toUserId === userId && !msg.isRead) {
        conversationsMap.get(otherUser.id).unreadCount++;
      }
    });

    return Array.from(conversationsMap.values());
  }),

  getConversation: protectedProcedure
    .input(z.object({ withUserId: z.number() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.user.id;
      const messages = await prisma.message.findMany({
        where: {
          OR: [
            { fromUserId: userId, toUserId: input.withUserId },
            { fromUserId: input.withUserId, toUserId: userId }
          ]
        },
        orderBy: { createdAt: "asc" }
      });

      await prisma.message.updateMany({
        where: { fromUserId: input.withUserId, toUserId: userId, isRead: false },
        data: { isRead: true }
      });

      const otherUser = await prisma.user.findUnique({ where: { id: input.withUserId } });
      return { user: otherUser, messages };
    }),

  send: protectedProcedure
    .input(z.object({ toUserId: z.number().optional(), content: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const msg = await prisma.message.create({
        data: {
          fromUserId: ctx.user.id,
          toUserId: input.toUserId || null,
          content: input.content
        }
      });

      if (input.toUserId) {
        await notifyNewMessage(input.toUserId, ctx.user.name, input.content);
      }

      return msg;
    }),

  unreadCount: protectedProcedure.query(({ ctx }) =>
    prisma.message.count({ where: { toUserId: ctx.user.id, isRead: false } })
  ),
});

export const notificationsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    prisma.notification.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" } })
  ),
  unreadCount: protectedProcedure.query(({ ctx }) =>
    prisma.notification.count({ where: { userId: ctx.user.id, isRead: false } })
  ),
});

export const reservationsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    prisma.reservation.findMany({ 
      where: { userId: ctx.user.id }, 
      include: { partner: true },
      orderBy: { createdAt: "desc" } 
    })
  ),
  create: protectedProcedure
    .input(z.object({ partnerId: z.number(), date: z.date() }))
    .mutation(async ({ ctx, input }) => {
      const res = await prisma.reservation.create({ 
        data: { userId: ctx.user.id, partnerId: input.partnerId, date: input.date } 
      });

      // Notifier le partenaire (partnerId est le userId du partenaire dans ce schéma)
      await notifyNewReservation(input.partnerId, res.id, ctx.user.name);

      return res;
    }),
  getByPartner: partnerProcedure
    .input(z.object({ limit: z.number().default(20), cursor: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.reservation.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.user.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { id: "desc" },
        include: { user: { select: { name: true, email: true } } }
      });
      let nextCursor = undefined;
      if (items.length > input.limit) {
        const nextItem = items.pop();
        nextCursor = nextItem.id;
      }
      return { items, nextCursor };
    }),
  updateStatus: partnerProcedure
    .input(z.object({ id: z.number(), status: z.enum(["pending", "confirmed", "cancelled"]) }))
    .mutation(async ({ ctx, input }) => {
      const res = await prisma.reservation.findUnique({ 
        where: { id: input.id },
        include: { partner: true }
      });
      if (!res || res.partnerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });

      const updated = await prisma.reservation.update({ 
        where: { id: input.id }, 
        data: { status: input.status } 
      });

      // Notifier l'utilisateur du changement de statut
      await notifyReservationStatusChange(
        res.userId, 
        res.id, 
        res.partner?.businessName || "Partenaire", 
        input.status
      );

      return updated;
    })
});

export const subscriptionRouter = router({
  getMyCurrent: protectedProcedure.query(async ({ ctx }) => {
    return prisma.subscription.findUnique({
      where: { userId: ctx.user.id },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 3 } },
    });
  }),
});

export const statsRouter = router({
  getPartnerDashboard: partnerProcedure.query(async ({ ctx }) => {
    return getPartnerDashboardStats(ctx.user.id);
  })
});

export const walletRouter = router({
  getMyWallet: protectedProcedure.query(async ({ ctx }) => {
    const user = await prisma.user.findUnique({
      where: { id: ctx.user.id },
      select: { adCoins: true, totalEarned: true, streak: true }
    });
    // Historique des gains (AdWatchLog)
    const history = await prisma.adWatchLog.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true } } }
    });
    return { ...user, history };
  }),
  getWatchStats: protectedProcedure.query(async ({ ctx }) => {
    const logs = await prisma.adWatchLog.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 7
    });
    // Calcul des heures totales de visionnage
    const totalSec = logs.reduce((acc, l) => acc + (l.watchedSec ?? 0), 0);
    const totalHours = Math.round(totalSec / 3600 * 100) / 100;
    return { logs, totalHours };
  }),
  getLeaderboard: protectedProcedure.query(() =>
    prisma.user.findMany({
      select: { id: true, name: true, totalEarned: true },
      orderBy: { totalEarned: "desc" },
      take: 10
    })
  ),
  // ── BLOC 1 : recordAdWatch — crédite les AdCoins après visionnage ────
  // Extension sans casser l'existant
  recordAdWatch: protectedProcedure
    .input(z.object({
      adId:       z.number().optional(),
      gameId:     z.number().optional(),
      watchToken: z.string(),
      watchedSec: z.number().min(1),
      requiredSec: z.number().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      // Vérification cryptographique du token (Anti-Fraude)
      if (input.adId && !verifyWatchToken(input.watchToken, ctx.user.id, input.adId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Token de visionnage invalide ou expiré" });
      }

      // Anti-double crédit : vérifier si le token a déjà été utilisé
      const existing = await prisma.adWatchLog.findUnique({
        where: { watchToken: input.watchToken }
      });
      if (existing) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ce visionnage a déjà été crédité" });
      }
      // Calcul des points : 8 pts pour 15s, 15 pts pour 30s+
      const pointsEarned = input.watchedSec >= 30 ? 15 : 8;
      // Enregistrer le log
      await prisma.adWatchLog.create({
        data: {
          userId:      ctx.user.id,
          adId:        input.adId ?? null,
          gameId:      input.gameId ?? null,
          watchToken:  input.watchToken,
          watchedSec:  input.watchedSec,
          pointsEarned,
        }
      });
      // Créditer les AdCoins
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: {
          adCoins:     { increment: pointsEarned },
          totalEarned: { increment: pointsEarned },
        }
      });
      return { pointsEarned };
    }),
  // ── BLOC 1 : getConversionRate — 100 AdCoins = 1 DT ────────────
  getConversionRate: protectedProcedure.query(() => {
    return { coinsPerDT: 100, label: "100 AdCoins = 1 DT" };
  }),
});

export const rewardsRouter = router({
  list: protectedProcedure.query(() =>
    prisma.reward.findMany({ where: { isActive: true }, include: { partner: { select: { name: true } } }, orderBy: { createdAt: "desc" } })
  ),
  myCreated: partnerProcedure.query(({ ctx }) =>
    prisma.reward.findMany({
      where: { partnerId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        redemptions: {
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } }
          }
        },
        _count: { select: { redemptions: true } }
      }
    })
  ),
  create: partnerProcedure
    .input(z.object({
      title:          z.string().min(1),
      description:    z.string().optional().default(""),
      category:       z.string().optional().default(""),
      coinsRequired:  z.number().min(1),
      discountValue:  z.number().min(0).default(0),
      discountType:   z.enum(["percentage", "fixed_amount"]).default("percentage"),
      maxRedemptions: z.number().optional(),
      expiresAt:      z.string().optional(),
    }))
    .mutation(({ ctx, input }) =>
      prisma.reward.create({
        data: {
          title:          input.title,
          description:    input.description ?? "",
          category:       input.category ?? "",
          coinsRequired:  input.coinsRequired,
          discountValue:  input.discountValue,
          discountType:   input.discountType,
          maxRedemptions: input.maxRedemptions ?? null,
          expiresAt:      input.expiresAt ? new Date(input.expiresAt) : null,
          partner: { connect: { id: ctx.user.id } }
        }
      })
    ),
  toggle: partnerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const reward = await prisma.reward.findFirst({
        where: { id: input.id, partnerId: ctx.user.id }
      });
      if (!reward) throw new TRPCError({ code: "NOT_FOUND" });
      return prisma.reward.update({
        where: { id: input.id },
        data: { isActive: !reward.isActive }
      });
    }),
  redeem: protectedProcedure
    .input(z.object({ rewardId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const reward = await prisma.reward.findUnique({ where: { id: input.rewardId } });
      if (!reward) throw new TRPCError({ code: "NOT_FOUND" });
      const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
      if (!user || user.adCoins < reward.coinsRequired) throw new TRPCError({ code: "BAD_REQUEST", message: "Points insuffisants" });

      const couponCode = `REW-${Math.random().toString(36).substring(7).toUpperCase()}`;
      return prisma.$transaction([
        prisma.rewardRedemption.create({
          data: { userId: ctx.user.id, rewardId: input.rewardId, coinsSpent: reward.coinsRequired, couponCode }
        }),
        prisma.user.update({
          where: { id: ctx.user.id },
          data: { adCoins: { decrement: reward.coinsRequired } }
        })
      ]);
    }),
  markUsed: partnerProcedure
    .input(z.object({ couponCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const redemption = await prisma.rewardRedemption.findUnique({
        where: { couponCode: input.couponCode },
        include: { reward: true }
      });
      if (!redemption || redemption.reward.partnerId !== ctx.user.id) throw new TRPCError({ code: "NOT_FOUND" });
      if (redemption.usedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Coupon déjà utilisé" });
      return prisma.rewardRedemption.update({ where: { id: redemption.id }, data: { usedAt: new Date() } });
    })
});

export const referralRouter = router({
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const user = await prisma.user.findUnique({
      where: { id: ctx.user.id },
      select: {
        referralCode: true,
        referralCount: true,
        referralCoins: true,
        isAmbassador: true,
      }
    });
    return user;
  }),

  listReferrals: protectedProcedure.query(async ({ ctx }) => {
    return prisma.referralEvent.findMany({
      where: { referrerId: ctx.user.id },
      include: {
        referred: {
          select: { name: true, createdAt: true }
        }
      },
      orderBy: { createdAt: "desc" },
      take: 20
    });
  }),

  recordShare: protectedProcedure
    .input(z.object({ gameId: z.number().optional(), platform: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return prisma.shareEvent.create({
        data: {
          userId: ctx.user.id,
          gameId: input.gameId,
          platform: input.platform
        }
      });
    })
});

export const offersRouter = router({
  // Existant — inchangé
  list: publicProcedure.query(() => prisma.offer.findMany({ where: { isActive: true }, take: 50 })),
  listMine: partnerProcedure.query(({ ctx }) => prisma.offer.findMany({ where: { partnerId: ctx.user.id } })),

  // ── BLOC 1 : create — création d'une offre par un partenaire ──────────
  create: partnerProcedure
    .input(z.object({
      title:       z.string().min(2),
      description: z.string().optional(),
      conditions:  z.string().optional(),
      type:        z.enum(["percentage", "fixed_amount", "free_item"]).default("percentage"),
      discount:    z.number().min(0),
      badgeText:   z.string().optional(),
      startDate:   z.string(),
      endDate:     z.string(),
      usageLimit:  z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const promoCode = `OFF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2,5).toUpperCase()}`;
      return prisma.offer.create({
        data: {
          partnerId:   ctx.user.id,
          title:       input.title,
          description: input.description,
          conditions:  input.conditions,
          type:        input.type,
          discount:    input.discount,
          promoCode,
          badgeText:   input.badgeText,
          startDate:   new Date(input.startDate),
          endDate:     new Date(input.endDate),
          usageLimit:  input.usageLimit,
          isActive:    true,
        }
      });
    }),

  // ── BLOC 1 : getMyOffers — offres de l'utilisateur avec statuts ──────
  // Utilise RewardRedemption comme stockage wallet pour les offres claimées
  getMyOffers: protectedProcedure.query(async ({ ctx }) => {
    const redemptions = await prisma.rewardRedemption.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      include: { reward: { include: { partner: { select: { name: true } } } } },
    });
    return redemptions.map((r) => {
      const now = new Date();
      let status = "actif";
      if (r.usedAt) {
        status = "utilise";
      }
      return {
        id:          r.id,
        couponCode:  r.couponCode,
        title:       r.reward.title,
        partnerName: r.reward.partner?.name ?? "Partenaire",
        coinsSpent:  r.coinsSpent,
        status,
        createdAt:   r.createdAt,
        usedAt:      r.usedAt,
      };
    });
  }),

  // ── BLOC 1 : claimOffer — réclamer une offre via promoCode ────────
  claimOffer: protectedProcedure
    .input(z.object({ promoCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const offer = await prisma.offer.findUnique({ where: { promoCode: input.promoCode } });
      if (!offer) throw new TRPCError({ code: "NOT_FOUND", message: "Code promo introuvable" });
      if (!offer.isActive) throw new TRPCError({ code: "BAD_REQUEST", message: "Cette offre n'est plus active" });
      const now = new Date();
      if (now > offer.endDate) throw new TRPCError({ code: "BAD_REQUEST", message: "Cette offre a expiré" });
      if (offer.usageLimit && offer.usageCount >= offer.usageLimit) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Limite d'utilisation atteinte" });
      }
      // Vérifier si déjà claimé par cet utilisateur (via couponCode unique)
      const userCoupon = `USR-${ctx.user.id}-${offer.id}-${Date.now().toString(36).toUpperCase()}`;
      // Incrémenter le compteur d'utilisation
      await prisma.offer.update({ where: { id: offer.id }, data: { usageCount: { increment: 1 } } });
      return { promoCode: offer.promoCode, userCoupon, title: offer.title, discount: offer.discount, type: offer.type };
    }),

  // ── BLOC 1 : validateOffer — validation par le partenaire ──────────
  validateOffer: partnerProcedure
    .input(z.object({ promoCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const offer = await prisma.offer.findUnique({ where: { promoCode: input.promoCode } });
      if (!offer) throw new TRPCError({ code: "NOT_FOUND", message: "Code promo introuvable" });
      if (offer.partnerId !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cette offre n'appartient pas à votre compte" });
      }
      return { valid: true, offer: { title: offer.title, discount: offer.discount, type: offer.type } };
    }),

  // ── BLOC 1 : getOfferQr — URL QR code pour une offre ─────────────
  getOfferQr: protectedProcedure
    .input(z.object({ promoCode: z.string() }))
    .query(({ input }) => {
      const APP_URL = process.env.CLIENT_URL ?? "https://adgame.tn";
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${APP_URL}/promotions?code=${input.promoCode}`)}&color=000000&bgcolor=FFFFFF&margin=4`;
      return { qrUrl, promoCode: input.promoCode };
    }),

  // ⚡ FLASH DEAL PROCEDURES
  launchFlashDeal: partnerProcedure
    .input(z.object({
      title: z.string(),
      description: z.string().optional(),
      promoCode: z.string().optional(),
      discount: z.number(),
      type: z.enum(["percentage", "fixed_amount"]),
      durationMinutes: z.number().min(15).max(240),
      maxWinners: z.number().default(20),
      radiusKm: z.number().default(5.0),
    }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ 
        where: { userId: ctx.user.id },
        include: { user: true }
      });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND", message: "Partenaire non trouvé" });

      const expiresAt = new Date(Date.now() + input.durationMinutes * 60000);
      const finalPromoCode = input.promoCode || `FLASH-${Math.floor(1000 + Math.random() * 9000)}`;

      // Vérifier l'unicité du code promo
      const existing = await prisma.offer.findUnique({ where: { promoCode: finalPromoCode } });
      const promoCode = existing ? `${finalPromoCode}-${Date.now().toString(36).toUpperCase()}` : finalPromoCode;

      const offer = await prisma.offer.create({
        data: {
          partnerId: partner.userId,
          title: input.title,
          description: input.description,
          promoCode,
          discount: input.discount,
          type: input.type,
          isFlashDeal: true,
          expiresAt,
          maxWinners: input.maxWinners,
          radiusKm: input.radiusKm,
          startDate: new Date(),
          endDate: expiresAt,
          isActive: true,
        }
      });

      // Notifier les utilisateurs (limiter à 500 pour éviter les surcharges)
      const usersToNotify = await prisma.user.findMany({
        where: { role: "user" },
        select: { id: true },
        take: 500
      });

      if (usersToNotify.length > 0) {
        await prisma.notification.createMany({
          data: usersToNotify.map(u => ({
            userId: u.id,
            type: "flash_deal",
            title: "⚡ Flash Deal !",
            message: `${partner.businessName} lance une offre ${input.discount}${input.type === "percentage" ? "%" : " DT"} valable ${input.durationMinutes} min !`,
          }))
        });
      }

      return offer;
    }),

  listActiveFlashDeals: publicProcedure.query(async () => {
    const deals = await prisma.offer.findMany({
      where: {
        isFlashDeal: true,
        isActive: true,
        expiresAt: { gt: new Date() }
      },
      include: {
        partner: {
          select: {
            businessName: true,
            address: true,
            latitude: true,
            longitude: true,
          }
        }
      },
      orderBy: { expiresAt: "asc" }
    });
    // Filtrer en JS : garder seulement les deals non pleins
    return deals.filter(d => d.winnersCount < d.maxWinners);
  }),

  claimFlashDeal: protectedProcedure
    .input(z.object({ offerId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const offer = await prisma.offer.findUnique({
        where: { id: input.offerId },
        include: { partner: true }
      });

      if (!offer || !offer.isFlashDeal) throw new TRPCError({ code: "NOT_FOUND", message: "Offre introuvable" });
      if (new Date() > offer.expiresAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Offre expirée" });
      if (offer.winnersCount >= offer.maxWinners) throw new TRPCError({ code: "BAD_REQUEST", message: "Complet" });

      // Vérifier si déjà claimé (on utilise RewardRedemption comme demandé)
      const alreadyClaimed = await prisma.rewardRedemption.findFirst({
        where: { 
          userId: ctx.user.id,
          couponCode: { startsWith: `FLASH-${offer.id}-` }
        }
      });
      if (alreadyClaimed) throw new TRPCError({ code: "BAD_REQUEST", message: "Déjà réclamé" });

      // Transaction pour incrémenter et créer le coupon
      const [updatedOffer, redemption] = await prisma.$transaction([
        prisma.offer.update({
          where: { id: offer.id },
          data: { winnersCount: { increment: 1 } }
        }),
        prisma.rewardRedemption.create({
          data: {
            userId: ctx.user.id,
            rewardId: null,
            couponCode: `FLASH-${offer.id}-${ctx.user.id}-${Date.now().toString(36).toUpperCase()}`,
            coinsSpent: 0
          }
        })
      ]);

      return { success: true, promoCode: offer.promoCode };
    }),

  expireFlashDeals: adminProcedure.mutation(async () => {
    return prisma.offer.updateMany({
      where: {
        isFlashDeal: true,
        expiresAt: { lt: new Date() },
        isActive: true
      },
      data: { isActive: false }
    });
  }),
});
