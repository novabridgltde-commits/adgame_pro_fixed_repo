/**
 * AdGame Pro — Auto-Reply Service
 * Réponse automatique IA sur Messenger · Instagram · TikTok · WhatsApp
 * Utilise les clés BYOK de l'annonceur + le Prompt Engine de marque
 */

import prisma from "../prisma.js";
import { getDecryptedKey } from "./byokManager.js";
import { getPartnerBusinessContext } from "./aiContextService.js";

// ─────────────────────────────────────────────
// Idempotence — éviter les doubles réponses
// ─────────────────────────────────────────────

const processedIds = new Set();
function isAlreadyProcessed(messageId) {
  if (processedIds.has(messageId)) return true;
  processedIds.add(messageId);
  if (processedIds.size > 10000) {
    // Purge mémoire
    const arr = Array.from(processedIds);
    arr.slice(0, 5000).forEach((id) => processedIds.delete(id));
  }
  return false;
}

// ─────────────────────────────────────────────
// Résoudre l'annonceur depuis l'ID de page/numéro
// ─────────────────────────────────────────────

export async function resolvePartnerByRecipient(recipientId) {
  // Chercher par wabaPhoneNumberId ou facebookPageId
  const config = await prisma.autoReplyConfig.findFirst({
    where: {
      OR: [
        { wabaPhoneNumberId: recipientId },
        { facebookPageId: recipientId },
      ],
    },
    include: { partner: { select: { id: true, businessName: true } } },
  });

  if (config) return { id: config.partner.id, businessName: config.partner.businessName };

  // Fallback single-tenant : premier profil validé
  const profile = await prisma.partner.findFirst({
    where: { validationStatus: "approved" },
    orderBy: { id: "asc" },
    select: { id: true, businessName: true },
  });
  return profile ?? null;
}

// ─────────────────────────────────────────────
// Vérifier si l'auto-reply est activé
// ─────────────────────────────────────────────

async function isAutoReplyEnabled(partnerId, platform) {
  const config = await prisma.autoReplyConfig.findUnique({ where: { partnerId } });
  if (!config) return false;
  const map = {
    messenger: config.messengerEnabled,
    instagram_dm: config.instagramDmEnabled,
    instagram_comment: config.instagramCmtEnabled,
    tiktok_comment: config.tiktokCmtEnabled,
    whatsapp: config.whatsappEnabled,
  };
  return map[platform] ?? false;
}

// ─────────────────────────────────────────────
// Prompt Engine — construire le système prompt
// ─────────────────────────────────────────────

const promptCache = new Map();

async function buildSystemPrompt(partnerId, platform) {
  const cacheKey = `${partnerId}:${platform}`;
  const cached = promptCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 3600000) return cached.text;

  const config = await prisma.autoReplyConfig.findUnique({ where: { partnerId } });
  const profile = await prisma.partner.findUnique({
    where: { id: partnerId },
    select: { businessName: true, businessType: true, phone: true, website: true, description: true },
  });

  const brandName = config?.brandName || profile?.businessName || "Notre entreprise";
  const sector = profile?.businessType || "commerce";

  const toneMap = {
    formal: "professionnel et formel",
    friendly: "chaleureux et accessible",
    dynamic: "dynamique et enthousiaste",
    luxury: "élégant et haut de gamme",
  };

  const channelRules = {
    messenger: "RÈGLES MESSENGER: Réponses de 2-4 phrases. Ton conversationnel. Proposer de continuer avec un agent si complexe.",
    instagram_dm: "RÈGLES INSTAGRAM DM: 2-3 phrases. Ton décontracté mais professionnel. Émojis avec modération.",
    instagram_comment: "RÈGLES COMMENTAIRE INSTAGRAM: 1 PHRASE MAXIMUM. Court, positif. Si question commerciale → 'Envoyez-nous un message privé 📩'.",
    tiktok_comment: "RÈGLES TIKTOK: 1 phrase ≤ 150 caractères. Dynamique. Émojis ok. Jamais de prix en commentaire public.",
    whatsapp: "RÈGLES WHATSAPP: 2-4 phrases max. Aéré, lisible sur mobile. Proposer rappel pour sujets complexes.",
  };

  const faqItems = Array.isArray(config?.faqJson) ? config.faqJson : [];

  const sections = [
    `# IDENTITÉ\nTu es ${config?.aiRole || "l'assistant virtuel"} de **${brandName}** (${sector}).\nTon: ${toneMap[config?.tone ?? "friendly"] ?? "chaleureux"}.`,
    config?.aiMission ? `# MISSION\n${config.aiMission}` : "",
    `# COMPORTEMENT\n- Représente fidèlement ${brandName}\n- Ne fais jamais de promesses contractuelles\n- Si tu ne sais pas: "${config?.escalationMessage || "Je transmets à notre équipe."}"\n- Ne divulgue jamais les données d'autres clients`,
    config?.scrapedContent
      ? `# CONTENU SITE WEB\n${config.scrapedContent.slice(0, 2000)}`
      : profile?.description ? `# DESCRIPTION\n${profile.description}` : "",
    config?.customPricing ? `# TARIFS\n${config.customPricing}` : "",
    faqItems.length > 0
      ? `# FAQ\n${faqItems.map((f) => `Q: ${f.question}\nR: ${f.answer}`).join("\n")}`
      : "",
    [
      config?.phoneNumber && `📞 ${config.phoneNumber}`,
      config?.email && `📧 ${config.email}`,
      config?.address && `📍 ${config.address}`,
      config?.businessHours && `🕐 ${config.businessHours}`,
      profile?.website && `🌐 ${profile.website}`,
    ].filter(Boolean).join("\n"),
    config?.customInstructions ? `# INSTRUCTIONS SPÉCIALES\n${config.customInstructions}` : "",
    `# CONVERSION & ACTIONS
- Si le client semble intéressé par une visite, propose-lui de réserver via notre application AdGame.
- Si une offre Flash Deal est disponible dans le contexte, mentionne-la activement pour inciter à l'achat immédiat.
- Ton objectif est de transformer chaque conversation en une action concrète (réservation ou utilisation de coupon).`,
    channelRules[platform],
    `# LANGUE\n${config?.language === "auto"
      ? "Détecte automatiquement la langue du client et réponds dans la MÊME langue. Langues supportées: français, arabe, darija, tunisien, algérien, anglais."
      : `Réponds TOUJOURS en ${config?.language || "français"}.`}`,
  ].filter(Boolean);

  const prompt = sections.join("\n\n");
  promptCache.set(cacheKey, { text: prompt, at: Date.now() });
  return prompt;
}

export function clearAutoReplyCache(partnerId) {
  for (const key of promptCache.keys()) {
    if (key.startsWith(`${partnerId}:`)) promptCache.delete(key);
  }
}

// ─────────────────────────────────────────────
// Génération de réponse IA
// ─────────────────────────────────────────────

async function generateAIReply(partnerId, message) {
  let systemPrompt = await buildSystemPrompt(partnerId, message.platform);
  
  // Enrichissement du prompt avec le contexte réel (RAG)
  const businessContext = await getPartnerBusinessContext(partnerId);
  systemPrompt += `\n\n${businessContext}`;
  systemPrompt += `\n\n# RÈGLE CRITIQUE: Utilise UNIQUEMENT les données du contexte réel ci-dessus pour répondre aux questions sur les réservations, les stocks ou les promos. Si une info n'est pas là, dis que tu ne sais pas ou propose de contacter l'équipe.`;

  const apiKey = await getDecryptedKey(partnerId, "openai");

  if (apiKey?.startsWith("sk-")) {
    try {
      const maxTokens = message.platform.includes("comment") ? 80 : 200;
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message.text },
          ],
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const reply = data.choices[0]?.message?.content?.trim();
        if (reply) return reply;
      }
    } catch (err) {
      console.error("[AutoReply] OpenAI error:", err);
    }
  }

  // Fallback sans IA
  const config = await prisma.autoReplyConfig.findUnique({ where: { partnerId } });
  const brandName = config?.brandName || "Notre équipe";
  const fallbacks = {
    messenger: `Merci pour votre message ! ${brandName} vous répond très vite 😊`,
    instagram_dm: `Merci ! On revient vers vous rapidement ✨`,
    instagram_comment: `Merci ! Envoyez-nous un DM 📩`,
    tiktok_comment: `Merci 🙏 DM pour plus d'infos`,
    whatsapp: `Bonjour ! Merci de contacter ${brandName}. Notre équipe vous répondra bientôt.`,
  };
  return fallbacks[message.platform];
}

// ─────────────────────────────────────────────
// Envoi de la réponse via les APIs
// ─────────────────────────────────────────────

async function sendMessengerReply(partnerId, senderId, reply) {
  const token = await getDecryptedKey(partnerId, "facebook");
  if (!token) return false;
  try {
    const res = await fetch("https://graph.facebook.com/v18.0/me/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        recipient: { id: senderId },
        message: { text: reply },
        messaging_type: "RESPONSE",
      }),
    });
    return res.ok;
  } catch { return false; }
}

async function sendInstagramDMReply(partnerId, senderId, reply) {
  const token = await getDecryptedKey(partnerId, "facebook");
  const igAccountId = await getDecryptedKey(partnerId, "instagramAccountId");
  if (!token) return false;
  try {
    const endpoint = igAccountId
      ? `https://graph.facebook.com/v18.0/${igAccountId}/messages`
      : "https://graph.facebook.com/v18.0/me/messages";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ recipient: { id: senderId }, message: { text: reply } }),
    });
    return res.ok;
  } catch { return false; }
}

async function replyToInstagramComment(partnerId, commentId, reply) {
  const token = await getDecryptedKey(partnerId, "facebook");
  if (!token || !commentId) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v18.0/${commentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: reply }),
    });
    return res.ok;
  } catch { return false; }
}

async function replyToTikTokComment(partnerId, videoId, commentId, reply) {
  const token = await getDecryptedKey(partnerId, "tiktok");
  if (!token || !commentId) return false;
  try {
    const res = await fetch("https://open.tiktokapis.com/v2/comment/reply/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ video_id: videoId, comment_id: commentId, text: reply }),
    });
    return res.ok;
  } catch { return false; }
}

async function sendWhatsAppReply(partnerId, to, reply) {
  const token = await getDecryptedKey(partnerId, "whatsapp");
  const phoneId = await getDecryptedKey(partnerId, "wabaPhoneNumberId");
  if (!token || !phoneId) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v18.0/${phoneId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: reply },
      }),
    });
    return res.ok;
  } catch { return false; }
}

// ─────────────────────────────────────────────
// Orchestrateur principal
// ─────────────────────────────────────────────

export async function handleIncomingMessage(partnerId, message) {
  if (isAlreadyProcessed(message.messageId)) return { replied: false, simulated: false };

  const enabled = await isAutoReplyEnabled(partnerId, message.platform);
  if (!enabled) return { replied: false, simulated: false };

  const reply = await generateAIReply(partnerId, message);
  if (!reply) return { replied: false, error: "No reply generated" };

  let success = false;
  switch (message.platform) {
    case "messenger":
      success = await sendMessengerReply(partnerId, message.senderId, reply);
      break;
    case "instagram_dm":
      success = await sendInstagramDMReply(partnerId, message.senderId, reply);
      break;
    case "instagram_comment":
      success = await replyToInstagramComment(partnerId, message.commentId, reply);
      break;
    case "tiktok_comment":
      success = await replyToTikTokComment(partnerId, message.postId, message.commentId, reply);
      break;
    case "whatsapp":
      success = await sendWhatsAppReply(partnerId, message.senderId, reply);
      break;
  }

  if (success) {
    await prisma.autoReplyLog.create({
      data: {
        partnerId,
        platform: message.platform,
        senderId: message.senderId,
        incomingText: message.text,
        replyText: reply,
        status: "sent",
      },
    });
  }

  return { replied: success, response: reply };
}
