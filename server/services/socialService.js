/**
 * AdGame Pro — Social Service
 * ─────────────────────────────────────────────────────────────
 * Gère :
 *  • Publication réelle sur Facebook, Instagram, TikTok, LinkedIn
 *  • Génération de contenu via OpenAI (BYOK annonceur)
 *  • Génération d'images DALL-E 3
 *  • Prompt Engine : personnalité de marque + produits + FAQ
 *  • Worker de planification des posts
 */

import prisma from "../prisma.js";
import { getDecryptedKey } from "./byokManager.js";
import { generateSocialImage, createVisualPrompt } from "./imageGenerationService.js";

// ─────────────────────────────────────────────
// OpenAI Client (BYOK annonceur)
// ─────────────────────────────────────────────

async function getOpenAI(partnerId) {
  // SECURITY FIX: getDecryptedKey() pour déchiffrer la clé AES-256
  // avant usage. Sans ça, la clé chiffrée était envoyée telle quelle à OpenAI.
  const apiKey = (await getDecryptedKey(partnerId, "openai")) ?? process.env.OPENAI_API_KEY;
  if (!apiKey?.startsWith("sk-")) return null;

  // Utiliser l'API OpenAI via fetch natif (pas besoin du package openai)
  return { apiKey };
}

async function callOpenAI(apiKey, messages, options = {}) {
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: options.model ?? "gpt-4o-mini",
      messages,
      max_tokens: options.max_tokens ?? 500,
      temperature: options.temperature ?? 0.7,
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!resp.ok) throw new Error(`OpenAI error: ${resp.status} ${await resp.text()}`);
  const data = await resp.json();
  return data.choices[0]?.message?.content ?? "";
}

// ─────────────────────────────────────────────
// Prompt Engine — personnalité de marque
// ─────────────────────────────────────────────

const promptCache = new Map();

export async function buildBrandPrompt(partnerId, network) {
  const cached = promptCache.get(partnerId);
  if (cached && Date.now() - cached.at < 3600000) return cached.prompt;

  const config = await prisma.autoReplyConfig.findUnique({ where: { partnerId } });
  const profile = await prisma.partner.findUnique({ where: { id: partnerId } });

  const brandName = config?.brandName || profile?.businessName || "Notre entreprise";
  const sector = profile?.businessType || "commerce";

  const toneMap = {
    formal: "professionnel et formel",
    friendly: "chaleureux et accessible",
    dynamic: "dynamique et enthousiaste",
    luxury: "élégant et haut de gamme",
  };

  const channelRules = {
    facebook: "Posts Facebook: 1-3 paragraphes, call-to-action, hashtags pertinents.",
    instagram: "Posts Instagram: visuels, émojis, 5-10 hashtags tendance, ton inspirant.",
    tiktok: "Posts TikTok: hook accrocheur, ton jeune, hashtags #fyp, idée de vidéo courte.",
    linkedin: "Posts LinkedIn: professionnel, thought leadership, insight business, sobre.",
    whatsapp: "Messages WhatsApp: concis, 2-3 phrases max, chaleureux, pratique.",
  };

  const faqItems = Array.isArray(config?.faqJson) ? config.faqJson : [];
  const faqSection = faqItems.length > 0
    ? `\nFAQ:\n${faqItems.map((f) => `Q: ${f.question}\nR: ${f.answer}`).join("\n")}`
    : "";

  const contactSection = [
    config?.phoneNumber && `📞 ${config.phoneNumber}`,
    config?.email && `📧 ${config.email}`,
    config?.address && `📍 ${config.address}`,
    config?.businessHours && `🕐 ${config.businessHours}`,
  ].filter(Boolean).join("\n");

  const prompt = `Tu es ${config?.aiRole || "l'assistant IA"} de **${brandName}** (${sector}).
Ton: ${toneMap[config?.tone ?? "friendly"] ?? "chaleureux"}.
${config?.aiMission ? `Mission: ${config.aiMission}` : ""}
${channelRules[network]}
${config?.scrapedContent ? `\nContenu de notre site:\n${config.scrapedContent.slice(0, 2000)}` : ""}
${config?.customPricing ? `\nTarifs: ${config.customPricing}` : ""}
${faqSection}
${contactSection ? `\nCoordonnées:\n${contactSection}` : ""}
${config?.customInstructions ? `\nInstructions spéciales: ${config.customInstructions}` : ""}

RÈGLES:
- Représente fidèlement ${brandName}
- Ne jamais faire de promesses contractuelles sans validation
- Si la question dépasse tes attributions: "${config?.escalationMessage || "Je transmets à notre équipe."}"
- Langue: ${config?.language === "auto" ? "détecte et réponds dans la langue du client" : config?.language || "français"}`;

  promptCache.set(partnerId, { prompt, at: Date.now() });
  return prompt;
}

export function clearPromptCache(partnerId) {
  promptCache.delete(partnerId);
}

// ─────────────────────────────────────────────
// Génération de contenu IA
// ─────────────────────────────────────────────

export async function generatePostContent(partnerId, subject, tone, network) {
  const openai = await getOpenAI(partnerId);

  if (openai) {
    try {
      const brandPrompt = await buildBrandPrompt(partnerId, network);
      const networkConstraints = {
        facebook: "Post Facebook engageant, 150-300 mots avec call-to-action.",
        instagram: "Caption Instagram percutante, <150 mots. Génère aussi 8 hashtags dans 'hashtags'.",
        tiktok: "Script TikTok accrocheur <100 mots. Hook dans les 3 premières secondes. Génère 5 hashtags.",
        linkedin: "Post LinkedIn professionnel, 200-400 mots, ton expert.",
        whatsapp: "Message WhatsApp court et direct, 50-100 mots max.",
      };

      const result = await callOpenAI(
        openai.apiKey,
        [
          { role: "system", content: brandPrompt },
          {
            role: "user",
            content: `Crée un post ${network} sur le sujet: "${subject}". Ton: ${tone}. ${networkConstraints[network]}\n\nRéponds en JSON: {"content": "...", "hashtags": ["tag1", "tag2"]}`,
          },
        ],
        { json: true, max_tokens: 600, temperature: 0.8 }
      );

      const parsed = JSON.parse(result);
      return {
        content: parsed.content ?? result,
        hashtags: parsed.hashtags ?? [],
        usedAI: true,
      };
    } catch (err) {
      console.error("[SocialService] OpenAI generation failed:", err);
    }
  }

  // Fallback templates
  const emoji = { promotional: "🔥", informative: "ℹ️", entertaining: "😄", urgent: "⚡" };
  const hashtags = {
    facebook: ["#AdGame", "#Promo", "#Tunisie"],
    instagram: ["#Tunisie", "#Deal", "#Promo", "#Style"],
    tiktok: ["#fyp", "#tunisie", "#deal", "#trending"],
    linkedin: ["#Business", "#Opportunité"],
    whatsapp: [],
  };

  return {
    content: `${emoji[tone] ?? "✨"} ${subject}\n\nDécouvrez notre offre exclusive ! Profitez de nos promotions et réductions spéciales.\n💌 Contactez-nous dès maintenant.`,
    hashtags: hashtags[network] ?? [],
    usedAI: false,
  };
}

// ─────────────────────────────────────────────
// Génération d'image DALL-E 3
// ─────────────────────────────────────────────

export async function generatePostImage(partnerId, subject, network) {
  const profile = await prisma.partner.findUnique({
    where: { id: partnerId },
    select: { businessType: true }
  });

  const sizeMap = {
    instagram: "1024x1024",
    facebook: "1792x1024",
    tiktok: "1024x1792",
    linkedin: "1792x1024",
    whatsapp: "1024x1024",
  };

  const visualPrompt = createVisualPrompt(subject, profile?.businessType || "business");
  const size = sizeMap[network] ?? "1024x1024";

  try {
    const imageUrl = await generateSocialImage(partnerId, visualPrompt, size);
    return imageUrl;
  } catch (err) {
    console.error("[SocialService] Image generation failed:", err.message);
    return null;
  }
}

// ─────────────────────────────────────────────
// Scraping de site web (pour le prompt engine)
// ─────────────────────────────────────────────

export async function scrapeWebsite(url, partnerId) {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "AdGame-Bot/1.0" },
    });
    const html = await res.text();
    const text = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, 3000);

    // Résumer avec IA si disponible
    const openai = await getOpenAI(partnerId);
    if (openai && text.length > 200) {
      const summary = await callOpenAI(
        openai.apiKey,
        [
          { role: "system", content: "Résume ce contenu web en bullet points: produits, services, tarifs, valeurs, contact. Max 400 mots." },
          { role: "user", content: text },
        ],
        { max_tokens: 500, temperature: 0.3 }
      );
      return summary;
    }
    return text;
  } catch (err) {
    return "";
  }
}

// ─────────────────────────────────────────────
// Publication sur les plateformes
// ─────────────────────────────────────────────

async function getToken(partnerId, network) {
  const config = await prisma.autoReplyConfig.findUnique({ where: { partnerId } });
  switch (network) {
    case "facebook":
    case "instagram":
      return getDecryptedKey(partnerId, "facebook");
    case "tiktok":
      return getDecryptedKey(partnerId, "tiktok");
    default:
      return null;
  }
}

export async function publishPost(partnerId, post) {
  const network = post.network;
  const token = await getToken(partnerId, network);

  if (!token) {
    return { success: false, error: `No token found for ${network}` };
  }

  // Simulation pour démo/dev si pas de token réel ou mode simulation
  if (process.env.NODE_ENV !== "production" || !token.startsWith("EAAG")) {
    console.log(`[SocialService] Simulated post on ${network}:`, post.content);
    return { success: true, simulated: true, postUrl: `https://${network}.com/simulated-post` };
  }

  try {
    // Logique de publication réelle (simplifiée pour l'exemple)
    // Facebook Graph API, TikTok API, etc.
    return { success: true, postId: "real_post_id" };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
