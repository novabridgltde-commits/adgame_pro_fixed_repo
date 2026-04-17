import { getDecryptedKey } from "./byokManager.js";

/**
 * Génère une image publicitaire via DALL-E 3.
 * @param {number} partnerId 
 * @param {string} prompt - Description de l'image souhaitée
 * @param {string} size - '1024x1024', '1024x1792' (portrait), '1792x1024' (paysage)
 * @returns {Promise<string>} URL de l'image générée
 */
export async function generateSocialImage(partnerId, prompt, size = "1024x1024") {
  const apiKey = await getDecryptedKey(partnerId, "openai");
  if (!apiKey || !apiKey.startsWith("sk-")) {
    throw new Error("Clé OpenAI (BYOK) manquante ou invalide pour ce partenaire.");
  }

  try {
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt: prompt,
        n: 1,
        size: size,
        quality: "standard",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Erreur lors de la génération d'image.");
    }

    const data = await response.json();
    return data.data[0].url;
  } catch (error) {
    console.error("[imageGenerationService] Error:", error.message);
    throw error;
  }
}

/**
 * Transforme un texte de post social en un prompt visuel optimisé pour DALL-E 3.
 * @param {string} postText 
 * @param {string} businessCategory 
 * @returns {string} Prompt visuel enrichi
 */
export function createVisualPrompt(postText, businessCategory) {
  return `Professional social media advertisement for a ${businessCategory}. 
  The image should illustrate the following message: "${postText}". 
  Style: Modern, high-quality photography, vibrant colors, commercial lighting. 
  No text in the image. High resolution, 4k.`;
}
