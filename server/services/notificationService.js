import prisma from "../prisma.js";

/**
 * Envoie une notification in-app à un utilisateur.
 * @param {number} userId 
 * @param {string} type - 'reservation', 'message', 'flash_deal', 'system'
 * @param {string} title 
 * @param {string} message 
 * @param {object} metadata - Données supplémentaires (ex: { reservationId: 123 })
 */
export async function sendNotification(userId, type, title, message, metadata = {}) {
  try {
    return await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        metadata: metadata ? JSON.stringify(metadata) : null,
        isRead: false
      }
    });
  } catch (error) {
    console.error("[notificationService] Error sending notification:", error);
  }
}

/**
 * Notifie un partenaire d'une nouvelle réservation.
 */
export async function notifyNewReservation(partnerUserId, reservationId, customerName) {
  return sendNotification(
    partnerUserId,
    'reservation',
    '📅 Nouvelle réservation',
    `Vous avez reçu une nouvelle réservation de la part de ${customerName}.`,
    { reservationId }
  );
}

/**
 * Notifie un utilisateur du changement de statut de sa réservation.
 */
export async function notifyReservationStatusChange(userId, reservationId, businessName, status) {
  const statusLabels = {
    confirmed: 'confirmée ✅',
    cancelled: 'annulée ❌',
    pending: 'en attente ⏳'
  };
  
  return sendNotification(
    userId,
    'reservation',
    '📅 Mise à jour réservation',
    `Votre réservation chez ${businessName} est désormais ${statusLabels[status] || status}.`,
    { reservationId, status }
  );
}

/**
 * Notifie un utilisateur d'un nouveau message.
 */
export async function notifyNewMessage(toUserId, fromName, content) {
  const truncatedContent = content.length > 50 ? content.substring(0, 47) + '...' : content;
  return sendNotification(
    toUserId,
    'message',
    `💬 Nouveau message de ${fromName}`,
    truncatedContent,
    { fromName }
  );
}
