import { z } from "zod";
import { router, adminProcedure } from "../trpc.js";
import prisma from "../prisma.js";

export const adminRouter = router({

  // ── CITIES ─────────────────────────────────────────────────────
  addCity: adminProcedure
    .input(z.object({ name: z.string().min(1), countryCode: z.string().default("TN"), isForeignCity: z.boolean().default(false) }))
    .mutation(async ({ input }) => {
      const { name, countryCode, isForeignCity } = input;
      return prisma.city.create({ data: { name, countryCode, isForeignCity } });
    }),

  // ── BOXES ──────────────────────────────────────────────────────
  listBoxes: adminProcedure.query(() =>
    prisma.box.findMany({ include: { city: true, user: true }, orderBy: { lastSeen: "desc" } })
  ),

  getBoxesByCity: adminProcedure.query(async () => {
    const cities = await prisma.city.findMany({
      include: {
        boxes: {
          include: { user: true }
        }
      },
      orderBy: { name: "asc" }
    });
    return cities;
  }),

  assignFluxToBoxes: adminProcedure
    .input(z.object({
      boxIds: z.array(z.number()),
      fluxUrl: z.string().url(),
      fluxLabel: z.string().optional(),   // libellé ex: "Contenu pédiatre Sousse"
      scheduledAt: z.string().optional(), // ISO date string
    }))
    .mutation(async ({ input }) => {
      const { boxIds, fluxUrl, fluxLabel, scheduledAt } = input;
      const scheduledDate = scheduledAt ? new Date(scheduledAt) : null;

      await prisma.box.updateMany({
        where: { id: { in: boxIds } },
        data: {
          assignedFluxUrl: fluxUrl,
          scheduledFluxAt: scheduledDate,
          fluxLabel: fluxLabel ?? null,
        },
      });

      // Log l'événement pour chaque box
      for (const boxId of boxIds) {
        await prisma.boxLog.create({
          data: {
            boxId,
            event: "flux_change",
            details: `Flux assigné${fluxLabel ? ` [${fluxLabel}]` : ""}: ${fluxUrl}${scheduledDate ? ` (Programmé pour ${scheduledDate.toLocaleString()})` : " (Immédiat)"}`,
          }
        });
      }

      return { success: true, updatedCount: boxIds.length };
    }),

  // Changer le type d'établissement d'une box
  updateBoxType: adminProcedure
    .input(z.object({
      id: z.number(),
      boxType: z.string(), // "pediatre" | "coiffeur" | "pharmacie" | "general" | …
    }))
    .mutation(async ({ input }) => {
      return prisma.box.update({
        where: { id: input.id },
        data: { boxType: input.boxType },
      });
    }),

  // Lister boxes d'une ville avec filtre type optionnel
  listBoxesByCity: adminProcedure
    .input(z.object({
      cityId: z.number(),
      boxType: z.string().optional(),
    }))
    .query(async ({ input }) => {
      return prisma.box.findMany({
        where: {
          cityId: input.cityId,
          ...(input.boxType ? { boxType: input.boxType } : {}),
        },
        include: { city: true },
        orderBy: [{ boxType: "asc" }, { name: "asc" }],
      });
    }),

  getBoxLogs: adminProcedure
    .input(z.object({ boxId: z.number(), limit: z.number().default(50) }))
    .query(({ input }) => {
      return prisma.boxLog.findMany({
        where: { boxId: input.boxId },
        orderBy: { timestamp: "desc" },
        take: input.limit,
      });
    }),

  getBoxStats: adminProcedure
    .input(z.object({ boxId: z.number() }))
    .query(async ({ input }) => {
      const logs = await prisma.boxLog.findMany({
        where: { boxId: input.boxId, event: "ping" },
        orderBy: { timestamp: "desc" },
      });

      // Calcul simple du temps de diffusion total (somme des durationSec des pings)
      const totalDiffusionSec = logs.reduce((acc, log) => acc + log.durationSec, 0);
      
      const lastLogin = await prisma.boxLog.findFirst({
        where: { boxId: input.boxId, event: "login" },
        orderBy: { timestamp: "desc" }
      });

      return {
        totalDiffusionHours: Math.round((totalDiffusionSec / 3600) * 100) / 100,
        lastLoginAt: lastLogin?.timestamp || null,
        pingCount: logs.length
      };
    }),

  addBox: adminProcedure
    .input(z.object({ name: z.string().min(2), ipAddress: z.string(), cityId: z.number(), partnerId: z.number().optional() }))
    .mutation(async ({ input }) => {
      const { name, ipAddress, cityId, partnerId } = input;
      return prisma.box.create({
        data: {
          name,
          ipAddress,
          cityId,
          ...(partnerId ? { partnerId } : {}),
          status: "active",
          isOnline: false,
        },
      });
    }),

  updateBox: adminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      status: z.enum(["active","offline","maintenance","blocked"]).optional(),
      boxType: z.string().optional(),
      ipAddress: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return prisma.box.update({ where: { id }, data });
    }),

  blockBox: adminProcedure
    .input(z.object({ id: z.number(), blocked: z.boolean() }))
    .mutation(async ({ input }) =>
      prisma.box.update({ where: { id: input.id }, data: { status: input.blocked ? "blocked" : "active" } })
    ),

  deleteBox: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const { id } = input;
      return prisma.box.delete({ where: { id } });
    }),

  // ── STATS ──────────────────────────────────────────────────────
  getStats: adminProcedure.query(async () => {
    const [pendingAds, pendingGames, totalUsers, totalPartners] = await Promise.all([
      prisma.ad.count({ where: { status: "pending" } }),
      prisma.game.count({ where: { status: "pending" } }),
      prisma.user.count({ where: { role: "user" } }),
      prisma.user.count({ where: { role: "partner" } }),
    ]);

    return { pendingAds, pendingGames, totalUsers, totalPartners };
  }),

  // ── USERS ──────────────────────────────────────────────────────
  listUsers: adminProcedure.query(async () => {
    const items = await prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return { items };
  }),

  blockUser: adminProcedure
    .input(z.object({ userId: z.number(), blocked: z.boolean() }))
    .mutation(async ({ input }) =>
      prisma.user.update({ where: { id: input.userId }, data: { isBlocked: input.blocked } })
    ),

  // ── ADS ────────────────────────────────────────────────────────
  validateAd: adminProcedure
    .input(z.object({ adId: z.number(), approved: z.boolean() }))
    .mutation(async ({ input }) => {
      return prisma.ad.update({
        where: { id: input.adId },
        data: { status: input.approved ? "approved" : "rejected" },
      });
    }),

  // ── GAMES ──────────────────────────────────────────────────────
  validateGame: adminProcedure
    .input(z.object({ gameId: z.number(), approved: z.boolean(), rejectionReason: z.string().optional() }))
    .mutation(async ({ input }) => {
      return prisma.game.update({
        where: { id: input.gameId },
        data: {
          status: input.approved ? "active" : "rejected",
          rejectionReason: input.rejectionReason,
        },
      });
    }),

  // ── ADS MODERATION (noms exacts appelés par AdminPanel) ────────
  listPendingAds: adminProcedure.query(() =>
    prisma.ad.findMany({
      where: { status: "pending" },
      include: { adCities: { include: { city: true } } },
      orderBy: { createdAt: "desc" },
    })
  ),

  approveAd: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const ad = await prisma.ad.update({
        where: { id: input.id },
        data: { status: "approved" },
      });
      try {
        const { rebuildPlaylistForCity } = await import("../services/queueManager.js");
        const adCities = await prisma.adCity.findMany({ where: { adId: input.id } });
        for (const ac of adCities) await rebuildPlaylistForCity(ac.cityId);
      } catch (e) { console.warn("[admin.approveAd] queue:", e.message); }
      return ad;
    }),

  rejectAd: adminProcedure
    .input(z.object({ id: z.number(), reason: z.string().optional() }))
    .mutation(({ input }) =>
      prisma.ad.update({ where: { id: input.id }, data: { status: "rejected" } })
    ),

  // ── PARTNERS MODERATION ────────────────────────────────────────
  listPendingPartners: adminProcedure.query(() =>
    prisma.partner.findMany({
      where: { validationStatus: "pending" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    })
  ),

  validatePartner: adminProcedure
    .input(z.object({ partnerId: z.number(), approved: z.boolean(), reason: z.string().optional() }))
    .mutation(({ input }) =>
      prisma.partner.update({
        where: { id: input.partnerId },
        data: { validationStatus: input.approved ? "approved" : "rejected" },
      })
    ),

  // ── USERS ──────────────────────────────────────────────────────
  deleteUser: adminProcedure
    .input(z.object({ userId: z.number() }))
    .mutation(({ input }) => prisma.user.delete({ where: { id: input.userId } })),

  // ── BROADCAST MESSAGE ──────────────────────────────────────────
  sendBroadcastMessage: adminProcedure
    .input(z.object({ message: z.string().min(1), targetRole: z.string().optional() }))
    .mutation(async ({ input }) => {
      const where = input.targetRole ? { role: input.targetRole } : {};
      const users = await prisma.user.findMany({ where, select: { id: true } });
      await prisma.notification.createMany({
        data: users.map(u => ({
          userId: u.id,
          type: "broadcast",
          title: "Message de l'administration",
          message: input.message,
        })),
        skipDuplicates: true,
      });
      return { sent: users.length };
    }),

  // ── SUBSCRIPTIONS ──────────────────────────────────────────────
  listSubscriptions: adminProcedure.query(() =>
    prisma.subscription.findMany({
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
  ),

  updateSubscriptionStatus: adminProcedure
    .input(z.object({ id: z.number(), status: z.string() }))
    .mutation(({ input }) =>
      prisma.subscription.update({ where: { id: input.id }, data: { status: input.status } })
    ),

  // ── FLUXES (Ajouté pour corriger les erreurs du dashboard) ──────────
  listFluxes: adminProcedure.query(async () => {
    const playlists = await prisma.broadcastPlaylist.findMany({
      include: { city: true, items: { include: { ad: true } } },
      orderBy: { createdAt: "desc" },
    });
    
    // Mapper pour le frontend (streamUrl)
    return playlists.map(p => ({
      ...p,
      isActive: p.status === "active",
      streamUrl: p.items[0]?.ad?.mediaUrl || "",
      boxCount: 0, // À implémenter si besoin
      adIds: p.items.map(i => i.adId),
      gameIds: []
    }));
  }),

  createFlux: adminProcedure
    .input(z.object({ name: z.string(), description: z.string().optional(), streamUrl: z.string().optional() }))
    .mutation(async ({ input }) => {
      // Créer une publicité "système" pour porter l'URL YouTube
      const ad = await prisma.ad.create({
        data: {
          title: input.name,
          mediaUrl: input.streamUrl || "",
          duration: 3600, // 1 heure par défaut
          status: "approved",
          partnerId: 1, // Admin par défaut
          adCities: { create: { cityId: 1 } }
        }
      });
      
      // Créer la playlist associée
      return prisma.broadcastPlaylist.create({
        data: {
          name: input.name,
          cityId: 1,
          status: "active",
          items: { create: { adId: ad.id, position: 1 } }
        },
      });
    }),

  updateFlux: adminProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(({ input }) =>
      prisma.broadcastPlaylist.update({ where: { id: input.id }, data: { status: input.isActive ? "active" : "inactive" } })
    ),

  deleteFlux: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(({ input }) => prisma.broadcastPlaylist.delete({ where: { id: input.id } })),

  // ── RECENT ACTIVITY (Ajouté pour corriger les erreurs du dashboard) ──
  getRecentActivity: adminProcedure.query(async () => {
    const [ads, games, users] = await Promise.all([
      prisma.ad.findMany({ take: 5, orderBy: { createdAt: "desc" }, include: { partner: true } }),
      prisma.game.findMany({ take: 5, orderBy: { createdAt: "desc" }, include: { partner: true } }),
      prisma.user.findMany({ take: 5, orderBy: { createdAt: "desc" } }),
    ]);
    const activities = [
      ...ads.map(a => ({ id: `ad-${a.id}`, type: "ad", message: `Nouvelle pub: ${a.title}`, user: a.partner?.name || "Inconnu", time: a.createdAt })),
      ...games.map(g => ({ id: `game-${g.id}`, type: "game", message: `Nouveau jeu: ${g.title}`, user: g.partner?.name || "Inconnu", time: g.createdAt })),
      ...users.map(u => ({ id: `user-${u.id}`, type: "user", message: `Nouvel utilisateur: ${u.name}`, user: u.email, time: u.createdAt })),
    ].sort((a, b) => b.time.getTime() - a.time.getTime()).slice(0, 10);
    return activities;
  }),

  listPendingGames: adminProcedure.query(() =>
    prisma.game.findMany({
      where: { status: "pending" },
      include: { partner: true },
      orderBy: { createdAt: "desc" },
    })
  ),
});
