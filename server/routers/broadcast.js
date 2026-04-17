import { z } from "zod";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

// Fonction de rotation aléatoire (shuffle)
function shuffle(array) {
  return array.sort(() => Math.random() - 0.5);
}

export const broadcastRouter = router({
  // ── GET playlist by city ──────────────────────────────────────
  getPlaylistByCity: publicProcedure
    .input(z.object({ cityId: z.number() }))
    .query(async ({ input }) => {
      const ads = await prisma.ad.findMany({
        where: {
          status: "approved",
          adCities: {
            some: { cityId: input.cityId }
          }
        },
        orderBy: { createdAt: "desc" }
      });
      if (ads.length === 0) {
        // Fallback: dernieres pubs approuvees globales
        const fallback = await prisma.ad.findMany({
          where: { status: "approved" },
          take: 10,
          orderBy: { createdAt: "desc" }
        });
        return shuffle(fallback);
      }
      return shuffle(ads);
    }),

  // ── POST log playback ─────────────────────────────────────────
  // FIX: validation boxId+serial obligatoire pour éviter la fraude d'impressions
  logPlayback: publicProcedure
    .input(z.object({
      adId: z.number(),
      cityId: z.number().optional(),
      boxId: z.number(),
      serial: z.string(),
      duration: z.number()
    }))
    .mutation(async ({ input }) => {
      // Vérifier que le serial correspond à la box déclarée
      const box = await prisma.box.findUnique({ where: { id: input.boxId } });
      if (!box || box.serial !== input.serial) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Serial invalide pour cette box" });
      }
      return prisma.adBroadcastLog.create({
        data: {
          adId: input.adId,
          cityId: input.cityId,
          boxId: input.boxId,
          duration: input.duration,
          timestamp: new Date()
        }
      });
    }),

  // ── GET active playlist for MiniPlayer ──────────────────────
  // ── BLOC 5 : Avec cache Redis + fallback ────────────────────
  getActivePlaylist: publicProcedure
    .input(z.object({ cityId: z.number().optional() }))
    .query(async ({ input }) => {
      const cityId = input.cityId || 1; // Tunis par defaut
      
      try {
        const { getPlaylistFromCache, setPlaylistInCache, isRedisAvailable } = await import("../services/playlistCache.js");
        const { buildSmartPlaylist: buildPlaylist } = await import("../services/broadcastEngine.js");

        // BLOC 5 : Verifier le cache Redis d'abord
        const redisAvailable = await isRedisAvailable();
        if (redisAvailable) {
          const cached = await getPlaylistFromCache(cityId);
          if (cached) {
            return cached;
          }
        }

        // Fallback : recalcul direct
        const playlist = await buildPlaylist(cityId, 20);

        // Mettre en cache si Redis disponible
        if (redisAvailable) {
          await setPlaylistInCache(cityId, playlist);
        }

        return playlist;
      } catch (error) {
        console.error("[getActivePlaylist] Error:", error.message);
        // Fallback ultime : random ads
        const ads = await prisma.ad.findMany({
          where: { status: "approved" },
          take: 10,
          orderBy: { createdAt: "desc" }
        });
        return shuffle(ads);
      }
    }),

  // ── BLOC 3 : getAdsByCity — pubs approuvees pour une ville ──────────────
  getAdsByCity: publicProcedure
    .input(z.object({ cityId: z.number() }))
    .query(async ({ input }) => {
      const ads = await prisma.ad.findMany({
        where: {
          status: "approved",
          adCities: { some: { cityId: input.cityId } }
        },
        include: { adDeliveries: { where: { cityId: input.cityId } } }
      });
      return ads;
    }),

  // ── BLOC 3 : getAdDeliveriesByCity — flux de diffusion par ville ────────
  getAdDeliveriesByCity: publicProcedure
    .input(z.object({ cityId: z.number() }))
    .query(async ({ input }) => {
      const deliveries = await prisma.adDelivery.findMany({
        where: { cityId: input.cityId, disabled: false },
        include: { ad: true },
        orderBy: { weight: "desc" }
      });
      return deliveries;
    }),

  // ── BLOC 4 : buildSmartPlaylist — algorithme intelligent de selection ────
  // ── BLOC 5 : Avec cache Redis + fallback ────────────────────────────────
  // FIX: protectedProcedure — données commerciales sensibles (poids, boost, scores)
  buildSmartPlaylist: protectedProcedure
    .input(z.object({ cityId: z.number(), maxSize: z.number().default(20) }))
    .query(async ({ input }) => {
      try {
        const { getPlaylistFromCache, setPlaylistInCache, isRedisAvailable } = await import("../services/playlistCache.js");
        const { buildSmartPlaylist: buildPlaylist } = await import("../services/broadcastEngine.js");

        // BLOC 5 : Verifier le cache Redis d'abord
        const redisAvailable = await isRedisAvailable();
        if (redisAvailable) {
          const cached = await getPlaylistFromCache(input.cityId);
          if (cached) {
            return cached;
          }
        }

        // Recalcul direct si cache miss ou Redis indisponible
        const playlist = await buildPlaylist(input.cityId, input.maxSize);

        // Mettre en cache si Redis disponible
        if (redisAvailable) {
          await setPlaylistInCache(input.cityId, playlist);
        }

        return playlist;
      } catch (error) {
        console.error("[buildSmartPlaylist] Error:", error.message);
        // Fallback ultime : pubs globales
        const ads = await prisma.ad.findMany({
          where: { status: "approved" },
          take: input.maxSize,
          orderBy: { createdAt: "desc" }
        });
        return ads;
      }
    }),

  // ── GET stats par ville ───────────────────────────────────────────────
  getStatsByCity: protectedProcedure.query(async () => {
    const cities = await prisma.city.findMany({
      include: {
        _count: { select: { adCities: true } },
      },
      orderBy: { name: "asc" },
    });
    return cities.map(c => ({
      id: c.id,
      name: c.name,
      adCount: c._count.adCities,
      isActive: true,
    }));
  }),

  // ── GET liste des chaînes/écrans ──────────────────────────────────────
  listChannels: protectedProcedure.query(async () => {
    const cities = await prisma.city.findMany({ orderBy: { name: "asc" } });
    return cities.map(c => ({
      id: c.id,
      name: `Chaîne ${c.name}`,
      cityId: c.id,
      isLive: true,
    }));
  }),

  // ── GET stats globales broadcast ──────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const [totalAds, totalCities, totalDeliveries] = await Promise.all([
      prisma.ad.count({ where: { status: "approved" } }),
      prisma.city.count(),
      prisma.adDelivery.aggregate({ _sum: { impressions: true } }),
    ]);
    return {
      totalAds,
      totalCities,
      totalImpressions: totalDeliveries._sum.impressions ?? 0,
    };
  }),

  // ── GET OBS playlist ──────────────────────────────────────────────────
  getObsPlaylist: publicProcedure
    .input(z.object({ cityId: z.number(), token: z.string() }))
    .query(async ({ input }) => {
      const secret = process.env.OBS_SECRET;
      if (!secret) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "OBS_SECRET non configuré" });
      // Comparaison timing-safe pour éviter les timing attacks
      let valid = false;
      try {
        const { timingSafeEqual } = await import("crypto");
        const a = Buffer.from(input.token);
        const b = Buffer.from(secret);
        valid = a.length === b.length && timingSafeEqual(a, b);
      } catch { valid = false; }
      if (!valid) throw new TRPCError({ code: "UNAUTHORIZED" });
      return prisma.ad.findMany({
        where: { status: "approved", adCities: { some: { cityId: input.cityId } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      });
    }),

  // ── POST ensure playlist for a city ──────────────────────────────────
  ensurePlaylist: adminProcedure
    .input(z.object({ cityId: z.number() }))
    .mutation(async ({ input }) => {
      const existing = await prisma.broadcastPlaylist.findFirst({
        where: { cityId: input.cityId, status: "active" },
      });
      if (existing) return existing;
      return prisma.broadcastPlaylist.create({
        data: { cityId: input.cityId, name: `Playlist Ville ${input.cityId}`, status: "active" },
      });
    }),

  // ── POST add ad to playlist ───────────────────────────────────────────
  addAdToPlaylist: adminProcedure
    .input(z.object({ playlistId: z.number(), adId: z.number() }))
    .mutation(async ({ input }) => {
      const count = await prisma.broadcastItem.count({ where: { playlistId: input.playlistId } });
      return prisma.broadcastItem.create({
        data: { playlistId: input.playlistId, adId: input.adId, position: count + 1 },
        include: { ad: true },
      });
    }),

  // ── DELETE remove ad from playlist ───────────────────────────────────
  removeAdFromPlaylist: adminProcedure
    .input(z.object({ playlistItemId: z.number() }))
    .mutation(async ({ input }) => {
      await prisma.broadcastItem.delete({ where: { id: input.playlistItemId } });
      return { success: true };
    }),

  // ── POST reorder playlist ─────────────────────────────────────────────
  reorderPlaylist: adminProcedure
    .input(z.object({ playlistId: z.number(), itemId: z.number(), direction: z.enum(["up", "down"]) }))
    .mutation(async ({ input }) => {
      const item = await prisma.broadcastItem.findUnique({ where: { id: input.itemId } });
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });
      const newPos = input.direction === "up" ? item.position - 1 : item.position + 1;
      const neighbor = await prisma.broadcastItem.findFirst({
        where: { playlistId: input.playlistId, position: newPos },
      });
      if (neighbor) {
        await prisma.broadcastItem.update({ where: { id: neighbor.id }, data: { position: item.position } });
      }
      return prisma.broadcastItem.update({ where: { id: input.itemId }, data: { position: newPos } });
    }),

  // ── POST push ad to channel ───────────────────────────────────────────
  pushAdToChannel: adminProcedure
    .input(z.object({ cityId: z.number(), adId: z.number() }))
    .mutation(async ({ input }) => {
      let playlist = await prisma.broadcastPlaylist.findFirst({
        where: { cityId: input.cityId, status: "active" },
      });
      if (!playlist) {
        playlist = await prisma.broadcastPlaylist.create({
          data: { cityId: input.cityId, name: `Playlist Ville ${input.cityId}`, status: "active" },
        });
      }
      const count = await prisma.broadcastItem.count({ where: { playlistId: playlist.id } });
      return prisma.broadcastItem.create({
        data: { playlistId: playlist.id, adId: input.adId, position: count + 1 },
        include: { ad: true },
      });
    }),
});
