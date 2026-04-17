/**
 * BLOC 4 — Broadcast Engine Intelligent — V21 patch (JS — converti depuis .ts)
 */

import prisma from "../prisma.js";

function calculateWeight(budget, impressions, boost = 1.0) {
  const cappedBoost = Math.min(boost, 5);
  return (budget / (impressions + 10)) + cappedBoost;
}

function weightedPick(items) {
  if (items.length === 0) return null;
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return items[Math.floor(Math.random() * items.length)];
  let random = Math.random() * totalWeight;
  for (const item of items) {
    random -= item.weight;
    if (random <= 0) return item;
  }
  return items[items.length - 1];
}

export async function buildSmartPlaylist(cityId, maxSize = 20) {
  try {
    const deliveries = await prisma.adDelivery.findMany({
      where: { cityId, disabled: false },
      include: {
        ad: { select: { id: true, title: true, mediaUrl: true, duration: true, totalPrice: true } },
      },
    });

    if (deliveries.length === 0) {
      const fallbackAds = await prisma.ad.findMany({ where: { status: "approved" }, take: 10 });
      return fallbackAds.map((ad) => ({
        id: ad.id, adId: ad.id, cityId, impressions: 0, weight: 1.0, boost: 1.0, disabled: false,
        ad: { id: ad.id, title: ad.title, mediaUrl: ad.mediaUrl, duration: ad.duration, totalPrice: ad.totalPrice },
      }));
    }

    const playlist = [];
    const recentlyPlayed = new Set();
    let attempts = 0;

    while (playlist.length < maxSize && attempts < 50) {
      attempts++;
      const withWeights = deliveries
        .filter((d) => !d.disabled)
        .map((d) => ({ ...d, weight: calculateWeight(d.ad.totalPrice, d.impressions, d.boost) }));
      if (withWeights.length === 0) break;
      const selected = weightedPick(withWeights);
      if (!selected) break;
      const last = playlist[playlist.length - 1];
      if (last && last.adId === selected.adId) continue;
      if (withWeights.length > 3 && recentlyPlayed.has(selected.adId)) continue;
      playlist.push(selected);
      recentlyPlayed.add(selected.adId);
      if (recentlyPlayed.size > 3) recentlyPlayed.delete(recentlyPlayed.values().next().value);
    }

    return playlist;
  } catch (error) {
    console.error("[broadcastEngine] buildSmartPlaylist error:", error);
    const fallbackAds = await prisma.ad.findMany({ where: { status: "approved" }, take: 10, orderBy: { createdAt: "desc" } });
    return fallbackAds.map((ad) => ({
      id: ad.id, adId: ad.id, cityId, impressions: 0, weight: 1.0, boost: 1.0, disabled: false,
      ad: { id: ad.id, title: ad.title, mediaUrl: ad.mediaUrl, duration: ad.duration, totalPrice: ad.totalPrice },
    }));
  }
}

export async function recordAdPlayback(adDeliveryId, cityId) {
  await prisma.adDelivery.update({
    where: { id: adDeliveryId },
    data: { impressions: { increment: 1 }, lastPlayedAt: new Date() },
  });
}

export async function disableAdForCity(adId, cityId) {
  await prisma.adDelivery.update({ where: { adId_cityId: { adId, cityId } }, data: { disabled: true } });
}

export async function enableAdForCity(adId, cityId) {
  await prisma.adDelivery.update({ where: { adId_cityId: { adId, cityId } }, data: { disabled: false } });
}

export async function boostAdForCity(adId, cityId, boostFactor = 2.0) {
  const cappedBoost = Math.min(boostFactor, 5);
  await prisma.adDelivery.update({ where: { adId_cityId: { adId, cityId } }, data: { boost: cappedBoost } });
}
