/**
 * analytics.js — Router tRPC Advanced Analytics
 */

import { z } from "zod";
import { router, publicProcedure, protectedProcedure, adminProcedure, partnerProcedure } from "../trpc.js";
import { getRealtimeAnalytics, getAiWeeklyAdvice } from "../services/analyticsService.js";
import {
  getBoxStats, getBoxHistory, getPartnerAnalytics,
  getAdminAnalytics, getProofOfPlay, aggregateDailyStats,
} from "../services/boxAnalyticsService.js";
import prisma from "../prisma.js";
import { randomUUID } from "crypto";

export const analyticsRouter = router({

  // ── EXISTANT préservé ────────────────────────────────────────────────
  getRealtime:    partnerProcedure.query(async ({ ctx }) => getRealtimeAnalytics(ctx.user.id)),
  getWeeklyAdvice:partnerProcedure.query(async ({ ctx }) => getAiWeeklyAdvice(ctx.user.id)),

  // ── TRACKING PLAYBACK (TvPlayer) ─────────────────────────────────────
  startPlayback: publicProcedure
    .input(z.object({
      boxId: z.number(), serial: z.string(), contentUrl: z.string(),
      contentLabel: z.string().optional(), partnerId: z.number().optional(), cityId: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      // Vérifier que le serial correspond à la box
      const box = await prisma.box.findUnique({ where: { id: input.boxId } });
      if (!box || box.serial !== input.serial) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Serial invalide pour cette box" });
      }
      
      const record = await prisma.contentPlayback.create({
        data: {
          id: randomUUID(), boxId: input.boxId, contentUrl: input.contentUrl,
          contentLabel: input.contentLabel ?? null, partnerId: input.partnerId ?? null,
          cityId: input.cityId ?? null, startedAt: new Date(),
        },
      });
      return { playbackId: record.id, startedAt: record.startedAt };
    }),

  stopPlayback: publicProcedure
    .input(z.object({ playbackId: z.string(), boxId: z.number(), serial: z.string(), endedAt: z.string().optional() }))
    .mutation(async ({ input }) => {
      // Vérifier que le serial correspond à la box
      const box = await prisma.box.findUnique({ where: { id: input.boxId } });
      if (!box || box.serial !== input.serial) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Serial invalide pour cette box" });
      }
      
      const ended = input.endedAt ? new Date(input.endedAt) : new Date();
      const rec = await prisma.contentPlayback.findUnique({ where: { id: input.playbackId } });
      if (!rec) return { success: false };
      const duration = Math.max(0, Math.round((ended.getTime() - rec.startedAt.getTime()) / 1000));
      await prisma.contentPlayback.update({ where: { id: input.playbackId }, data: { endedAt: ended, duration } });
      return { success: true, duration };
    }),

  // ── STATS PAR BOX ────────────────────────────────────────────────────
  getBoxStats: adminProcedure
    .input(z.object({ boxId: z.number() }))
    .query(async ({ input }) => getBoxStats(input.boxId)),

  getBoxHistory: adminProcedure
    .input(z.object({ boxId: z.number(), days: z.number().default(7) }))
    .query(async ({ input }) => getBoxHistory(input.boxId, input.days)),

  getAllBoxesStatus: adminProcedure.query(async () => {
    const boxes = await prisma.box.findMany({ include: { city: true }, orderBy: { lastSeen: "desc" } });
    const since7d = new Date(Date.now() - 7 * 86400000);
    const pings = await prisma.boxLog.groupBy({
      by: ["boxId"], where: { event: "ping", timestamp: { gte: since7d } },
      _sum: { durationSec: true }, _count: { id: true },
    });
    const pingMap = Object.fromEntries(pings.map(p => [p.boxId, { uptimeSec: p._sum.durationSec || 0, count: p._count.id }]));
    return boxes.map(box => {
      const s = pingMap[box.id] || { uptimeSec: 0, count: 0 };
      const uptimePct = Math.min(100, Math.round((s.uptimeSec / (7 * 86400)) * 100));
      const minOff = box.lastSeen ? Math.round((Date.now() - box.lastSeen.getTime()) / 60000) : null;
      return { ...box, uptimePct, uptimeSec: s.uptimeSec, pings7d: s.count, minutesOffline: minOff,
        alertLevel: !box.isOnline && minOff && minOff > 60 ? "high" : !box.isOnline ? "medium" : "ok" };
    });
  }),

  // ── STATS PAR PARTENAIRE ─────────────────────────────────────────────
  getPartnerStats: partnerProcedure
    .input(z.object({ partnerId: z.number().optional() }))
    .query(async ({ ctx, input }) => getPartnerAnalytics(input.partnerId ?? ctx.user.id)),

  // ── ADMIN GLOBAL ─────────────────────────────────────────────────────
  getAdminDashboard: adminProcedure.query(async () => getAdminAnalytics()),

  getSmartInsights: adminProcedure.query(async () => {
    const since7d = new Date(Date.now() - 7 * 86400000);
    const [offlineBoxes, inactiveBoxes, topCities, peakHours] = await Promise.all([
      prisma.box.findMany({ where: { isOnline: false, status: "active", lastSeen: { lt: new Date(Date.now() - 3600000) } }, include: { city: true }, take: 20 }),
      prisma.box.findMany({ where: { isOnline: true, NOT: { playbacks: { some: { startedAt: { gte: new Date(Date.now() - 86400000) } } } } }, include: { city: true }, take: 10 }),
      prisma.contentPlayback.groupBy({ by: ["cityId"], where: { startedAt: { gte: since7d }, cityId: { not: null } }, _count: { id: true }, _sum: { duration: true }, orderBy: { _count: { id: "desc" } }, take: 5 }),
      prisma.contentPlayback.findMany({ where: { startedAt: { gte: since7d } }, select: { startedAt: true, duration: true } }),
    ]);

    const hourMap = Array(24).fill(0);
    peakHours.forEach(p => { hourMap[p.startedAt.getHours()] += (p.duration || 0); });
    const bestHours = hourMap.map((sec, h) => ({ h, sec })).sort((a, b) => b.sec - a.sec).slice(0, 3)
      .map(({ h }) => ({ hour: h, label: `${String(h).padStart(2,"0")}h–${String(h+1).padStart(2,"0")}h` }));

    const cityIds = topCities.map(c => c.cityId).filter(Boolean);
    const cityNames = await prisma.city.findMany({ where: { id: { in: cityIds } }, select: { id: true, name: true } });
    const cityMap = Object.fromEntries(cityNames.map(c => [c.id, c.name]));

    return {
      alerts: [
        ...offlineBoxes.map(b => ({ type: "box_offline", severity: "high", message: `Box "${b.name}" (${b.city?.name||"?"}) hors ligne`, detail: b.lastSeen ? `Dernière vue: ${b.lastSeen.toLocaleString("fr-FR")}` : "Jamais connectée" })),
        ...inactiveBoxes.map(b => ({ type: "no_playback", severity: "medium", message: `Box "${b.name}" en ligne sans diffusion depuis 24h`, detail: "Vérifiez le flux assigné" })),
      ],
      insights: [
        ...topCities.map((c, i) => ({ type: "top_city", message: `🏆 #${i+1} ${cityMap[c.cityId]||c.cityId} — ${c._count.id} diffusions` })),
        ...bestHours.map(h => ({ type: "peak_hour", message: `⏰ Créneau fort : ${h.label}` })),
      ],
      offlineCount: offlineBoxes.length,
      inactiveCount: inactiveBoxes.length,
    };
  }),

  // ── PROOF OF PLAY ─────────────────────────────────────────────────────
  getProofOfPlay: partnerProcedure
    .input(z.object({ partnerId: z.number().optional(), from: z.string().optional(), to: z.string().optional() }))
    .query(async ({ ctx, input }) => getProofOfPlay(input.partnerId ?? ctx.user.id, input.from, input.to)),

  exportProofOfPlayCsv: partnerProcedure
    .input(z.object({ partnerId: z.number().optional(), from: z.string().optional(), to: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const data = await getProofOfPlay(input.partnerId ?? ctx.user.id, input.from, input.to);
      const header = "Date,Heure,Box,IP,Ville,Contenu,Durée\n";
      const lines = data.rows.map(r => [r.date, r.time, `"${r.boxName}"`, r.boxIp, `"${r.city}"`, `"${r.content}"`, r.duration].join(","));
      return { csv: header + lines.join("\n"), filename: `proof-of-play-${Date.now()}.csv`, summary: data.summary };
    }),

  // ── CRON ─────────────────────────────────────────────────────────────
  runDailyAggregation: adminProcedure
    .input(z.object({ date: z.string().optional() }))
    .mutation(async ({ input }) => aggregateDailyStats(input.date ? new Date(input.date) : new Date())),
});
