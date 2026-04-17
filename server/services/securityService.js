import crypto from 'crypto';

// FIX: ENCRYPTION_KEY obligatoire en production (même guard que byokManager.js)
// Ne jamais utiliser de fallback hardcodé en production.
// Générer avec : openssl rand -hex 32
function getSecret() {
  const key = process.env.ENCRYPTION_KEY;
  if (key && key.length >= 32) {
    return key;
  }
  if (process.env.NODE_ENV === 'production') {
    console.error(
      '[SECURITY] ENCRYPTION_KEY must be set in production. ' +
      'Generate with: openssl rand -hex 32'
    );
    process.exit(1);
  }
  console.warn(
    '[securityService] ENCRYPTION_KEY not set — using dev fallback. ' +
    'Add ENCRYPTION_KEY=$(openssl rand -hex 32) to your .env'
  );
  return 'adgame_default_dev_secret_32chars!';
}

const SECRET = getSecret();

/**
 * Génère un token de visionnage signé pour un utilisateur et une publicité spécifique.
 * @param {number} userId
 * @param {number} adId
 * @returns {string} Token signé (format: payload.signature)
 */
export function generateWatchToken(userId, adId) {
  const payload = JSON.stringify({
    u: userId,
    a: adId,
    t: Date.now()
  });
  const hmac = crypto.createHmac('sha256', SECRET);
  hmac.update(payload);
  const signature = hmac.digest('hex');
  return `${Buffer.from(payload).toString('base64')}.${signature}`;
}

/**
 * Vérifie la validité d'un token de visionnage.
 * FIX: comparaison de signature en timing-safe via crypto.timingSafeEqual
 * @param {string} token
 * @param {number} userId
 * @param {number} adId
 * @returns {boolean}
 */
export function verifyWatchToken(token, userId, adId) {
  try {
    const [payloadB64, signature] = token.split('.');
    if (!payloadB64 || !signature) return false;

    const payloadStr = Buffer.from(payloadB64, 'base64').toString();
    const payload = JSON.parse(payloadStr);

    // FIX: comparaison timing-safe pour éviter les timing attacks
    const hmac = crypto.createHmac('sha256', SECRET);
    hmac.update(payloadStr);
    const expectedSignature = hmac.digest('hex');

    let sigValid = false;
    try {
      const a = Buffer.from(signature);
      const b = Buffer.from(expectedSignature);
      sigValid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
    if (!sigValid) return false;

    // Vérifier la cohérence des données
    if (payload.u !== userId || payload.a !== adId) return false;

    // Vérifier l'expiration (token valide 1 heure max après génération)
    const ONE_HOUR = 60 * 60 * 1000;
    if (Date.now() - payload.t > ONE_HOUR) return false;

    return true;
  } catch (e) {
    return false;
  }
}
