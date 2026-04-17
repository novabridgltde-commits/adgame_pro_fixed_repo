import { z } from "zod";
import { router, partnerProcedure, publicProcedure, protectedProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";
import { generateWatchToken } from "../services/securityService.js";

export const adsRouter = router({
  // ── GET calculate price with breakdown (BLOC 2.2) ──────────────────────
  calculatePrice: partnerProcedure
    .input(z.object({ cityIds: z.array(z.number()) }))
    .query(async ({ input }) => {
      const cities = await prisma.city.findMany({ where: { id: { in: input.cityIds } } });
      const nationalCities = cities.filter(c => !c.isForeignCity);
      const foreignCities = cities.filter(c => c.isForeignCity);
      
      // BLOC 2.2 : Pricing dynamique
      // Pack 400 DT (3 villes TN incluses), +100 DT/ville TN sup., +200 DT/ville etrangere
      const BASE_PACK = 400;
      const extraNational = Math.max(0, nationalCities.length - 3);
      const priceExtra = (extraNational * 100) + (foreignCities.length * 200);
      const totalPrice = BASE_PACK + priceExtra;
      
      return {
        totalPrice,
        breakdown: {
          basePack: BASE_PACK,
          baseCities: 3,
          extraNational,
          extraNationalPrice: extraNational * 100,
          foreignCities: foreignCities.length,
          foreignCitiesPrice: foreignCities.length * 200,
          pricePerExtraNational: 100,
          pricePerForeignCity: 200
        },
        cities: { national: nationalCities.length, foreign: foreignCities.length }
      };
    }),

  // ── POST submit ad with cities (BLOC 2.2 + BLOC 3 injection) ──────────────
  submitWithCities: partnerProcedure
    .input(z.object({
      title: z.string().min(2),
      mediaUrl: z.string().url(),
      duration: z.number().min(5).max(60),
      cityIds: z.array(z.number()).min(1)
    }))
    .mutation(async ({ ctx, input }) => {
      const cities = await prisma.city.findMany({ where: { id: { in: input.cityIds } } });
      const nationalCities = cities.filter(c => !c.isForeignCity);
      const foreignCities = cities.filter(c => c.isForeignCity);
      
      const BASE_PACK = 400;
      const extraNational = Math.max(0, nationalCities.length - 3);
      const totalPrice = BASE_PACK + (extraNational * 100) + (foreignCities.length * 200);

      // BLOC 3 : Creer l'Ad + AdCity + AdDelivery (injection automatique)
      return prisma.ad.create({
        data: {
          title: input.title,
          mediaUrl: input.mediaUrl,
          duration: input.duration,
          partnerId: ctx.user.id,
          status: "pending",
          totalPrice,
          paymentStatus: totalPrice > 0 ? "unpaid" : "paid",
          adCities: {
            create: input.cityIds.map(id => ({ cityId: id }))
          },
          // BLOC 3 : Creer les AdDelivery pour chaque ville (flux independant)
          adDeliveries: {
            create: input.cityIds.map(id => ({
              cityId: id,
              impressions: 0,
              weight: 1.0,
              boost: 1.0,
              disabled: false
            }))
          }
        },
        include: { adCities: { include: { city: true } }, adDeliveries: true }
      });
    }),

  // ── GET my ads with cursor pagination ─────────────────────────────────
  getMine: partnerProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      cursor: z.number().optional()
    }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.ad.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.user.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { id: "desc" },
        include: { adCities: { include: { city: true } }, adDeliveries: true }
      });

      let nextCursor = undefined;
      if (items.length > input.limit) {
        const nextItem = items.pop();
        nextCursor = nextItem.id;
      }

      return { items, nextCursor };
    }),

  // ── GET ad status ─────────────────────────────────────────────
  getStatus: partnerProcedure
    .input(z.object({ adId: z.number() }))
    .query(async ({ ctx, input }) => {
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND" });
      return { status: ad.status, paymentStatus: ad.paymentStatus };
    }),

  // ── POST pay for ad (BLOC 2.2) ──────────────────────────────────────────
  pay: partnerProcedure
    .input(z.object({ adId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND" });
      if (ad.paymentStatus === "paid") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Deja paye" });
      }
      // Simuler le paiement (en production : integration Stripe/PayPal)
      const updated = await prisma.ad.update({
        where: { id: input.adId },
        data: { paymentStatus: "paid", status: "pending" }
      });
      return { status: updated.status, paymentStatus: updated.paymentStatus };
    }),

  // ── POST approve ad (BLOC 5 : déclencher rebuild) ───────────────────────
  approveAd: partnerProcedure
    .input(z.object({ adId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND" });
      
      const updated = await prisma.ad.update({
        where: { id: input.adId },
        data: { status: "approved" }
      });

      // BLOC 5 : Déclencher la reconstruction des playlists pour les villes de cette pub
      try {
        const { rebuildPlaylistForCity } = await import("../services/queueManager.js");
        const adCities = await prisma.adCity.findMany({ where: { adId: input.adId } });
        for (const ac of adCities) {
          await rebuildPlaylistForCity(ac.cityId);
        }
      } catch (error) {
        console.warn("[ads.approveAd] Queue error (non-blocking):", error.message);
      }

      return updated;
    }),

  // ── POST create ad (simple — used by components/PartnerAdsManager) ────
  create: partnerProcedure
    .input(z.object({
      title: z.string().min(2),
      mediaUrl: z.string(),
      duration: z.number().min(1).max(300),
      cityIds: z.array(z.number()).optional().default([]),
    }))
    .mutation(async ({ ctx, input }) => {
      return prisma.ad.create({
        data: {
          title: input.title,
          mediaUrl: input.mediaUrl,
          duration: input.duration,
          partnerId: ctx.user.id,
          status: "pending",
          totalPrice: 0,
          paymentStatus: "unpaid",
          adCities: input.cityIds.length > 0
            ? { create: input.cityIds.map(id => ({ cityId: id })) }
            : undefined,
        },
        include: { adCities: { include: { city: true } } },
      });
    }),

  // ── DELETE ad ─────────────────────────────────────────────────────────
  delete: partnerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ad = await prisma.ad.findFirst({
        where: { id: input.id, partnerId: ctx.user.id },
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND", message: "Publicité introuvable" });
      await prisma.adCity.deleteMany({ where: { adId: input.id } });
      await prisma.adDelivery.deleteMany({ where: { adId: input.id } });
      await prisma.ad.delete({ where: { id: input.id } });
      return { success: true };
    }),

  // ── GET list ads (public-facing, for playlist managers) ───────────────
  list: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().default(0),
      status: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const where = input.status ? { status: input.status } : {};
      const items = await prisma.ad.findMany({
        where,
        take: input.limit,
        skip: input.offset,
        orderBy: { createdAt: "desc" },
        include: { adCities: { include: { city: true } } },
      });
      return { items };
    }),

  // ── GET ad for watching (with signed token) ───────────────────────────
  getForWatch: protectedProcedure
    .input(z.object({ adId: z.number() }))
    .query(async ({ ctx, input }) => {
      const ad = await prisma.ad.findUnique({
        where: { id: input.adId, status: "approved" }
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND", message: "Publicité non disponible" });

      // Générer un token signé pour sécuriser le futur gain de points
      const watchToken = generateWatchToken(ctx.user.id, ad.id);

      return {
        ad,
        watchToken
      };
    }),
});
