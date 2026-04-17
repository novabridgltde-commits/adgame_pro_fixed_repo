/**
 * QR Code generation utilities.
 * Uses QR Server API (free, no key needed).
 * In production with high volume: switch to local 'qrcode' npm package.
 */

const APP_URL = import.meta.env.VITE_APP_URL ?? "https://adgame.tn";

export function generateQrUrl(data, size = 200) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}&color=000000&bgcolor=FFFFFF&margin=4`;
}

export function getGameQrUrl(gameId) {
  return generateQrUrl(`${APP_URL}/wheel/${gameId}`);
}

export function getPartnerQrUrl(userId) {
  return generateQrUrl(`${APP_URL}/partner/${userId}`);
}

export function getPromoQrUrl(promoCode) {
  return generateQrUrl(`${APP_URL}/promotions?code=${promoCode}`);
}
