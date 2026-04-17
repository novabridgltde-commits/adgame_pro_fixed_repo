/**
 * boxAnalyticsService.js
 * Calculs analytics : uptime box, playback partenaire, insights admin
 */

import prisma from "../prisma.js";
import { randomUUID } from "crypto";

// ── Helpers ────────────────────────────────────────────────────────────────

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fmt(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ── 1. STATS PAR BOX ──────────────────────────────────────────────────────

export async function getBoxStats(boxId) {
  const box = await prisma.box.findUnique({
    where: { id: boxId },
    include: { city: true },
  });
  if (!box) throw new Error("Box introuvable");

  const since30d = daysAgo(30);

  // Ping logs (uptime)
  const pings = await prisma.boxLog.findMany({
    where: { boxId, event: "ping", timestamp: { gte: since30d } },
    orderBy: { timestamp: "asc" },
  });

  // Playbacks
  const playbacks = await prisma.contentPlayback.findMany({
    where: { boxId, startedAt: { gte: since30d } },
    orderBy: { startedAt: "desc" },
    take: 200,
  });

  const totalUptimeSec = pings.reduce((s, p) => s + (p.durationSec || 60), 0);
  const totalPlaybackSec = playbacks.reduce((s, p) => s + (p.duration || 0), 0);
  const totalOfflineSec = Math.max(0, 30 * 86400 - totalUptimeSec);
  const uptimePct = Math.min(100, Math.round((totalUptimeSec / (30 * 86400)) * 100));

  // Contenu le plus joué
  const contentMap = {};
  playbacks.forEach(p => {
    const k = p.contentLabel || p.contentUrl;
    contentMap[k] = (contentMap[k] || 0) + (p.duration || 0);
  });
  const topContent = Object.entries(contentMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, sec]) => ({ label, seconds: sec, formatted: fmt(sec) }));

  // Uptime par jour (30 derniers jours)
  const dailyStats = await prisma.boxDailyStats.findMany({
    where: { boxId, date: { gte: since30d } },
    orderBy: { date: "asc" },
  });

  // Alertes
  const alerts = [];
  if (!box.isOnline) {
    const lastSeen = box.lastSeen;
    if (lastSeen) {
      const minutesOffline = Math.round((Date.now() - lastSeen.getTime()) / 60000);
      if (minutesOffline > 5) {
        alerts.push({ type: "offline", message: `Box hors ligne depuis ${minutesOffline} min`, severity: minutesOffline > 60 ? "high" : "medium" });
      }
    } else {
      alerts.push({ type: "never_seen", message: "Box jamais connectée", severity: "high" });
    }
  }
  if (uptimePct < 50) {
    alerts.push({ type: "low_uptime", message: `Uptime faible : ${uptimePct}% sur 30 jours`, severity: "medium" });
  }

  return {
    box: { id: box.id, name: box.name, ipAddress: box.ipAddress, boxType: box.boxType, city: box.city?.name, isOnline: box.isOnline, lastSeen: box.lastSeen, assignedFluxUrl: box.assignedFluxUrl, fluxLabel: box.fluxLabel },
    summary: {
      totalUptimeSec, totalPlaybackSec, totalOfflineSec, uptimePct,
      totalUptimeFmt: fmt(totalUptimeSec),
      totalPlaybackFmt: fmt(totalPlaybackSec),
      playbackCount: playbacks.length,
    },
    topContent,
    dailyStats,
    recentPlaybacks: playbacks.slice(0, 10),
    alerts,
  };
}

export async function getBoxHistory(boxId, days = 7) {
  const since = daysAgo(days);
  const logs = await prisma.boxLog.findMany({
    where: { boxId, timestamp: { gte: since } },
    orderBy: { timestamp: "desc" },
    take: 500,
  });
  const playbacks = await prisma.contentPlayback.findMany({
    where: { boxId, startedAt: { gte: since } },
    orderBy: { startedAt: "desc" },
    take: 100,
  });
  return { logs, playbacks };
}

// ── 2. STATS PAR PARTENAIRE ───────────────────────────────────────────────

export async function getPartnerAnalytics(partnerId) {
  const since30d = daysAgo(30);
  const since7d  = daysAgo(7);

  const [all30, all7] = await Promise.all([
    prisma.contentPlayback.findMany({
      where: { partnerId, startedAt: { gte: since30d } },
      select: { boxId: true, cityId: true, duration: true, startedAt: true, contentLabel: true },
    }),
    prisma.contentPlayback.findMany({
      where: { partnerId, startedAt: { gte: since7d } },
      select: { boxId: true, duration: true, startedAt: true },
    }),
  ]);

  const totalDisplays  = all30.length;
  const totalDuration  = all30.reduce((s, p) => s + (p.duration || 0), 0);
  const uniqueBoxes    = new Set(all30.map(p => p.boxId)).size;
  const uniqueCities   = new Set(all30.filter(p => p.cityId).map(p => p.cityId)).size;

  // Fréquence : diffusions par jour
  const dayMap = {};
  all30.forEach(p => {
    const day = startOfDay(p.startedAt).toISOString().split("T")[0];
    dayMap[day] = (dayMap[day] || 0) + 1;
  });
  const dailyFrequency = Object.entries(dayMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  // Top contenus
  const contentMap = {};
  all30.forEach(p => {
    const k = p.contentLabel || "Sans libellé";
    contentMap[k] = { count: (contentMap[k]?.count || 0) + 1, duration: (contentMap[k]?.duration || 0) + (p.duration || 0) };
  });
  const topContent = Object.entries(contentMap)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([label, d]) => ({ label, count: d.count, duration: d.duration, durationFmt: fmt(d.duration) }));

  // Daily stats agrégé
  const dailyStats = await prisma.partnerDailyStats.findMany({
    where: { partnerId, date: { gte: since30d } },
    orderBy: { date: "asc" },
  });

  return {
    summary: {
      totalDisplays, totalDuration, uniqueBoxes, uniqueCities,
      totalDurationFmt: fmt(totalDuration),
      avgDurationSec: totalDisplays > 0 ? Math.round(totalDuration / totalDisplays) : 0,
    },
    dailyFrequency,
    topContent,
    dailyStats,
    last7dDisplays: all7.length,
  };
}

// ── 3. DASHBOARD ADMIN GLOBAL ─────────────────────────────────────────────

export async function getAdminAnalytics() {
  const since30d = daysAgo(30);
  const since24h = new Date(Date.now() - 86400000);

  const [
    totalBoxes, onlineBoxes, offlineBoxes,
    totalPlaybacks, playbacks30d,
    cityStats, topPartners,
    recentAlerts,
  ] = await Promise.all([
    prisma.box.count(),
    prisma.box.count({ where: { isOnline: true } }),
    prisma.box.count({ where: { isOnline: false } }),
    prisma.contentPlayback.count(),
    prisma.contentPlayback.findMany({
      where: { startedAt: { gte: since30d } },
      select: { boxId: true, cityId: true, duration: true, startedAt: true, partnerId: true },
    }),
    // Uptime moyen par ville
    prisma.city.findMany({
      include: {
        boxes: { select: { id: true, isOnline: true, lastSeen: true } },
      },
    }),
    // Top partenaires par durée totale
    prisma.contentPlayback.groupBy({
      by: ["partnerId"],
      where: { startedAt: { gte: since30d }, partnerId: { not: null } },
      _sum: { duration: true },
      _count: { id: true },
      orderBy: { _sum: { duration: "desc" } },
      take: 10,
    }),
    // Boxes offline > 30min
    prisma.box.findMany({
      where: {
        isOnline: false,
        status: "active",
        lastSeen: { lt: new Date(Date.now() - 30 * 60000), gte: since24h },
      },
      include: { city: true },
      take: 20,
    }),
  ]);

  // Diffusions par jour
  const dayMap = {};
  playbacks30d.forEach(p => {
    const day = startOfDay(p.startedAt).toISOString().split("T")[0];
    dayMap[day] = { count: (dayMap[day]?.count || 0) + 1, duration: (dayMap[day]?.duration || 0) + (p.duration || 0) };
  });
  const dailyDiffusion = Object.entries(dayMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({ date, count: d.count, duration: d.duration }));

  // Stats par ville
  const cityAnalytics = cityStats.map(city => {
    const cityPlaybacks = playbacks30d.filter(p => p.cityId === city.id);
    const onlineCount = city.boxes.filter(b => b.isOnline).length;
    return {
      id: city.id, name: city.name,
      boxCount: city.boxes.length,
      onlineCount,
      uptimePct: city.boxes.length > 0 ? Math.round((onlineCount / city.boxes.length) * 100) : 0,
      displays: cityPlaybacks.length,
      totalDuration: cityPlaybacks.reduce((s, p) => s + (p.duration || 0), 0),
    };
  }).filter(c => c.boxCount > 0).sort((a, b) => b.displays - a.displays);

  // Enrichir top partenaires avec noms
  const partnerIds = topPartners.map(p => p.partnerId).filter(Boolean);
  const partnerProfiles = await prisma.partner.findMany({
    where: { id: { in: partnerIds } },
    select: { id: true, businessName: true },
  });
  const partnerMap = Object.fromEntries(partnerProfiles.map(p => [p.id, p.businessName]));

  const topPartnersEnriched = topPartners.map(p => ({
    partnerId: p.partnerId,
    name: partnerMap[p.partnerId] || `Partenaire #${p.partnerId}`,
    totalDuration: p._sum.duration || 0,
    totalDurationFmt: fmt(p._sum.duration || 0),
    displays: p._count.id,
  }));

  // Alertes globales
  const alerts = [];
  recentAlerts.forEach(box => {
    const min = box.lastSeen ? Math.round((Date.now() - box.lastSeen.getTime()) / 60000) : null;
    alerts.push({
      type: "box_offline",
      boxId: box.id,
      boxName: box.name,
      city: box.city?.name,
      message: `${box.name} (${box.city?.name}) hors ligne${min ? ` depuis ${min} min` : ""}`,
      severity: min && min > 120 ? "high" : "medium",
    });
  });

  // Boxes jamais connectées
  const neverSeen = await prisma.box.findMany({
    where: { lastSeen: null, status: "active" },
    include: { city: true },
    take: 10,
  });
  neverSeen.forEach(box => {
    alerts.push({ type: "never_connected", boxId: box.id, boxName: box.name, city: box.city?.name, message: `${box.name} jamais connectée`, severity: "low" });
  });

  // Uptime moyen global
  const allBoxes = await prisma.box.findMany({ select: { isOnline: true } });
  const globalUptimePct = allBoxes.length > 0 ? Math.round((onlineBoxes / allBoxes.length) * 100) : 0;

  return {
    kpis: {
      totalBoxes, onlineBoxes, offlineBoxes, globalUptimePct,
      totalDisplays30d: playbacks30d.length,
      totalDuration30d: playbacks30d.reduce((s, p) => s + (p.duration || 0), 0),
      totalDuration30dFmt: fmt(playbacks30d.reduce((s, p) => s + (p.duration || 0), 0)),
    },
    dailyDiffusion,
    cityAnalytics,
    topPartners: topPartnersEnriched,
    alerts,
  };
}

// ── 4. PROOF OF PLAY (rapport partenaire) ────────────────────────────────

export async function getProofOfPlay(partnerId, fromDate, toDate) {
  const from = fromDate ? new Date(fromDate) : daysAgo(30);
  const to   = toDate   ? new Date(toDate)   : new Date();

  const playbacks = await prisma.contentPlayback.findMany({
    where: { partnerId, startedAt: { gte: from, lte: to } },
    include: { box: { include: { city: true } } },
    orderBy: { startedAt: "asc" },
  });

  const rows = playbacks.map(p => ({
    date: p.startedAt.toLocaleDateString("fr-FR"),
    time: p.startedAt.toLocaleTimeString("fr-FR"),
    boxName: p.box?.name || "-",
    boxIp: p.box?.ipAddress || "-",
    city: p.box?.city?.name || "-",
    content: p.contentLabel || p.contentUrl,
    duration: p.duration ? fmt(p.duration) : "-",
    durationSec: p.duration || 0,
  }));

  const totalDuration = rows.reduce((s, r) => s + r.durationSec, 0);
  const uniqueBoxes = new Set(playbacks.map(p => p.boxId)).size;
  const uniqueCities = new Set(playbacks.filter(p => p.box?.city).map(p => p.box.city.name)).size;

  return {
    meta: { partnerId, from: from.toISOString(), to: to.toISOString(), generatedAt: new Date().toISOString() },
    summary: { totalDisplays: rows.length, totalDuration, totalDurationFmt: fmt(totalDuration), uniqueBoxes, uniqueCities },
    rows,
  };
}

// ── 5. AGRÉGATION QUOTIDIENNE (cron) ─────────────────────────────────────

export async function aggregateDailyStats(targetDate = new Date()) {
  const day = startOfDay(targetDate);
  const dayEnd = new Date(day.getTime() + 86400000);

  // Toutes les boxes actives
  const boxes = await prisma.box.findMany({ where: { status: "active" }, select: { id: true } });

  for (const { id: boxId } of boxes) {
    const pings = await prisma.boxLog.findMany({
      where: { boxId, event: "ping", timestamp: { gte: day, lt: dayEnd } },
      select: { durationSec: true },
    });
    const fluxChanges = await prisma.boxLog.count({
      where: { boxId, event: "flux_change", timestamp: { gte: day, lt: dayEnd } },
    });
    const uptimeSec   = pings.reduce((s, p) => s + (p.durationSec || 60), 0);
    const pingCount   = pings.length;

    const playbacks   = await prisma.contentPlayback.aggregate({
      where: { boxId, startedAt: { gte: day, lt: dayEnd } },
      _sum: { duration: true },
    });
    const playbackSec = playbacks._sum.duration || 0;

    await prisma.boxDailyStats.upsert({
      where: { boxId_date: { boxId, date: day } },
      create: { id: randomUUID(), boxId, date: day, uptimeSec, playbackSec, offlineSec: Math.max(0, 86400 - uptimeSec), pingCount, fluxChanges },
      update: { uptimeSec, playbackSec, offlineSec: Math.max(0, 86400 - uptimeSec), pingCount, fluxChanges },
    });
  }

  // Agrégation partenaires
  const partnerIds = await prisma.contentPlayback.findMany({
    where: { startedAt: { gte: day, lt: dayEnd }, partnerId: { not: null } },
    select: { partnerId: true },
    distinct: ["partnerId"],
  });

  for (const { partnerId } of partnerIds) {
    if (!partnerId) continue;
    const rows = await prisma.contentPlayback.findMany({
      where: { partnerId, startedAt: { gte: day, lt: dayEnd } },
      select: { boxId: true, cityId: true, duration: true },
    });
    const totalDisplays = rows.length;
    const totalDuration = rows.reduce((s, r) => s + (r.duration || 0), 0);
    const uniqueBoxes   = new Set(rows.map(r => r.boxId)).size;
    const uniqueCities  = new Set(rows.filter(r => r.cityId).map(r => r.cityId)).size;

    await prisma.partnerDailyStats.upsert({
      where: { partnerId_date: { partnerId, date: day } },
      create: { id: randomUUID(), partnerId, date: day, totalDisplays, totalDuration, uniqueBoxes, uniqueCities },
      update: { totalDisplays, totalDuration, uniqueBoxes, uniqueCities },
    });
  }

  return { aggregated: boxes.length, day: day.toISOString() };
}
