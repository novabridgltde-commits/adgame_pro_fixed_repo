// @ts-check
// Shared type definitions (JSDoc-compatible for IDE support)

/**
 * @typedef {Object} User
 * @property {number} id
 * @property {string} name
 * @property {string} email
 * @property {"user"|"partner"|"admin"} role
 * @property {string} [phone]
 * @property {string} [avatar]
 * @property {Date} createdAt
 */

/**
 * @typedef {Object} Game
 * @property {number} id
 * @property {string} title
 * @property {string} description
 * @property {"qr_code"|"quiz"|"lucky_draw"|"treasure_hunt"|"advent_calendar"|"wheel"|"scratch"|"memory"|"vote"|"photo_contest"} type
 * @property {"pending"|"active"|"rejected"|"completed"} status
 * @property {number} partnerId
 * @property {Date} startDate
 * @property {Date} endDate
 * @property {number} maxParticipations
 * @property {"once"|"daily"|"unlimited"} participationFrequency
 * @property {"random"|"first"|"score"} winCondition
 * @property {GameLot[]} lots
 * @property {number} [associatedAdId]
 * @property {number[]} cities
 * @property {"10min"|"30min"|"1h"} displayFrequency
 * @property {number} totalParticipations
 * @property {Date} createdAt
 */

/**
 * @typedef {Object} GameLot
 * @property {number} id
 * @property {number} gameId
 * @property {string} name
 * @property {number} quantity
 * @property {string} description
 * @property {boolean} showToParticipants
 */

/**
 * @typedef {Object} Ad
 * @property {number} id
 * @property {string} title
 * @property {string} description
 * @property {number} partnerId
 * @property {"draft"|"pending"|"approved"|"rejected"} status
 * @property {"ai"|"template"|"upload"} type
 * @property {string} [videoUrl]
 * @property {string} [thumbnailUrl]
 * @property {number} duration
 * @property {string} [style]
 * @property {number} [aiScore]
 * @property {Date} createdAt
 */

/**
 * @typedef {Object} Participation
 * @property {number} id
 * @property {number} userId
 * @property {number} gameId
 * @property {"pending"|"won"|"lost"} status
 * @property {string} participationNumber
 * @property {Date} createdAt
 * @property {string} [lotWon]
 */

/**
 * @typedef {Object} Offer
 * @property {number} id
 * @property {number} partnerId
 * @property {string} title
 * @property {"percentage"|"fixed"|"buy_one_get_one"|"gift"} type
 * @property {number} discount
 * @property {string} promoCode
 * @property {Date} startDate
 * @property {Date} endDate
 * @property {number} usageCount
 * @property {boolean} isActive
 */

/**
 * @typedef {Object} Partner
 * @property {number} id
 * @property {number} userId
 * @property {string} businessName
 * @property {string} address
 * @property {string} city
 * @property {number} lat
 * @property {number} lng
 * @property {string} category
 * @property {string} phone
 * @property {Record<string, string>} openingHours
 * @property {number} rating
 * @property {number} reviewCount
 * @property {boolean} isActive
 */

/**
 * @typedef {Object} BroadcastBox
 * @property {number} id
 * @property {number} partnerId
 * @property {string} name
 * @property {string} [ipAddress]
 * @property {number} [cityId]
 * @property {boolean} isOnline
 * @property {"active"|"offline"|"maintenance"} status
 * @property {Date} [lastSeen]
 */

/**
 * @typedef {Object} Message
 * @property {number} id
 * @property {number} fromUserId
 * @property {number} toUserId
 * @property {string} content
 * @property {boolean} isRead
 * @property {Date} createdAt
 */

/**
 * @typedef {Object} Reservation
 * @property {number} id
 * @property {number} userId
 * @property {number} partnerId
 * @property {string} service
 * @property {number} price
 * @property {number} duration
 * @property {Date} date
 * @property {"pending"|"confirmed"|"cancelled"} status
 */

/**
 * @typedef {Object} City
 * @property {number} id
 * @property {string} name
 * @property {string} country
 * @property {boolean} isForeignCity
 */

export {};
