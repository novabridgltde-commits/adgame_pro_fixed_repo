/**
 * Tracking Router — Bloc 12
 * Expose les APIs de tracking et logging pour les annonces
 */

import { z } from "zod";
import { router, publicProcedure, partnerProcedure, adminProcedure } from "../trpc.js";
import prisma from "../prisma.js";
import {
  trackAdImpression,
  trackBroadcast,
  getAdImpressionLogs,
  getAdBroadcastLogs,
  getAdTrackingStats,
  cleanupOldLogs
} from "../services/trackingService.js";

export const trackingRouter = router({
  // ── POST track impression ──────────────────────────────────────
  // BLOC 12 : Enregistrer chaque lecture d'annonce
  recordImpression: publicProcedure
    .input(z.object({
      adId: z.number(),
      cityId: z.number().optional(),
      userId: z.number().optional(),
      sessionToken: z.string(),
      watchedSec: z.number().min(0),
      completed: z.boolean().default(false),
      source: z.enum(["app", "tv", "box", "web"]).default("app")
    }))
    .mutation(async ({ input }) => {
      return trackAdImpression(input);
    }),

  // ── POST track broadcast ───────────────────────────────────────
  // BLOC 12 : Enregistrer une diffusion sur écran/box
  recordBroadcast: publicProcedure
    .input(z.object({
      adId: z.number(),
      boxId: z.number().optional(),
      cityId: z.number().optional(),
      duration: z.number().min(0).default(0)
    }))
    .mutation(async ({ input }) => {
      return trackBroadcast(input);
    }),

  // ── GET impression logs ────────────────────────────────────────
  // BLOC 12 : Récupérer les logs de lecture pour une pub
  getImpressionLogs: partnerProcedure
    .input(z.object({
      adId: z.number(),
      limit: z.number().min(1).max(1000).default(100),
      offset: z.number().min(0).default(0),
      cityId: z.number().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional()
    }))
    .query(async ({ ctx, input }) => {
      // Vérifier que le partenaire est propriétaire de la pub
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) {
        throw new Error("Pub non trouvée ou accès refusé");
      }

      return getAdImpressionLogs(input.adId, {
        limit: input.limit,
        offset: input.offset,
        cityId: input.cityId,
        startDate: input.startDate,
        endDate: input.endDate
      });
    }),

  // ── GET broadcast logs ─────────────────────────────────────────
  // BLOC 12 : Récupérer les logs de diffusion pour une pub
  getBroadcastLogs: partnerProcedure
    .input(z.object({
      adId: z.number(),
      limit: z.number().min(1).max(1000).default(100),
      offset: z.number().min(0).default(0),
      cityId: z.number().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional()
    }))
    .query(async ({ ctx, input }) => {
      // Vérifier que le partenaire est propriétaire de la pub
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) {
        throw new Error("Pub non trouvée ou accès refusé");
      }

      return getAdBroadcastLogs(input.adId, {
        limit: input.limit,
        offset: input.offset,
        cityId: input.cityId,
        startDate: input.startDate,
        endDate: input.endDate
      });
    }),

  // ── GET tracking stats ─────────────────────────────────────────
  // BLOC 12 : Récupérer les stats de tracking pour une pub
  getTrackingStats: partnerProcedure
    .input(z.object({ adId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Vérifier que le partenaire est propriétaire de la pub
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) {
        throw new Error("Pub non trouvée ou accès refusé");
      }

      return getAdTrackingStats(input.adId);
    }),

  // ── POST cleanup old logs (Admin only) ──────────────────────────
  // BLOC 12 : Nettoyer les logs anciens
  cleanupLogs: adminProcedure
    .input(z.object({ daysOld: z.number().min(1).default(90) }))
    .mutation(async ({ input }) => {
      return cleanupOldLogs(input.daysOld);
    })
});
