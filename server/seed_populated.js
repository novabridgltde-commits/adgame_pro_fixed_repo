import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();


// ⚠️  GUARD DE SÉCURITÉ : Ne jamais exécuter en production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ seed_populated.js ne doit jamais être exécuté en production !');
  process.exit(1);
}
const citiesSeed = [
  ['Tunis', 'TN', 'Grand Tunis'],
  ['Sousse', 'TN', 'Centre-Est'],
  ['Sfax', 'TN', 'Sud-Est'],
  ['Bizerte', 'TN', 'Nord'],
  ['Nabeul', 'TN', 'Cap Bon'],
  ['Monastir', 'TN', 'Centre-Est'],
  ['Ariana', 'TN', 'Grand Tunis'],
  ['Gabès', 'TN', 'Sud-Est'],
];

const partnerSeed = [
  { email: 'partner1@adgame.tn', name: 'Gourmet Burger Owner', businessName: 'Gourmet Burger', type: 'Restaurant', city: 'Tunis', category: 'Food', phone: '71000001' },
  { email: 'partner2@adgame.tn', name: 'Fashion Hub Owner', businessName: 'Fashion Hub', type: 'Mode', city: 'Sousse', category: 'Retail', phone: '71000002' },
  { email: 'partner3@adgame.tn', name: 'Tech Store Owner', businessName: 'Tech Store', type: 'Électronique', city: 'Sfax', category: 'Tech', phone: '71000003' },
  { email: 'partner4@adgame.tn', name: 'Café de la Médina Owner', businessName: 'Café de la Médina', type: 'Café', city: 'Tunis', category: 'Food', phone: '71000004' },
  { email: 'partner5@adgame.tn', name: 'Pharma Plus Owner', businessName: 'Pharma Plus', type: 'Santé', city: 'Bizerte', category: 'Health', phone: '71000005' },
  { email: 'partner6@adgame.tn', name: 'Fit Life Gym Owner', businessName: 'Fit Life Gym', type: 'Sport', city: 'Nabeul', category: 'Fitness', phone: '71000006' },
  { email: 'partner7@adgame.tn', name: 'Bio Market Owner', businessName: 'Bio Market', type: 'Alimentation', city: 'Ariana', category: 'Retail', phone: '71000007' },
  { email: 'partner8@adgame.tn', name: 'Auto Repair Owner', businessName: 'Auto Repair', type: 'Service', city: 'Monastir', category: 'Services', phone: '71000008' },
  { email: 'partner9@adgame.tn', name: 'Beauty Zone Owner', businessName: 'Beauty Zone', type: 'Beauté', city: 'Gabès', category: 'Beauty', phone: '71000009' },
  { email: 'partner10@adgame.tn', name: 'Books & More Owner', businessName: 'Books & More', type: 'Loisirs', city: 'Sousse', category: 'Lifestyle', phone: '71000010' },
];

function addDays(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function code(prefix, index) {
  return `${prefix}${String(index).padStart(4, '0')}`;
}

async function main() {
  console.log('🌱 Seed enrichi AdGame Pro...');
  const passwordHash = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@adgame.tn' },
    update: { name: 'Admin AdGame', role: 'admin', passwordHash },
    create: { name: 'Admin AdGame', email: 'admin@adgame.tn', role: 'admin', passwordHash },
  });

  const cities = {};
  for (const [name, countryCode, region] of citiesSeed) {
    cities[name] = await prisma.city.upsert({
      where: { name },
      update: { countryCode, region, isAvailable: true, isForeignCity: false },
      create: { name, countryCode, region, isAvailable: true, isForeignCity: false },
    });
  }

  const partners = [];
  for (const item of partnerSeed) {
    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: { name: item.name, role: 'partner', passwordHash },
      create: { name: item.name, email: item.email, role: 'partner', passwordHash },
    });

    const partner = await prisma.partner.upsert({
      where: { userId: user.id },
      update: {
        businessName: item.businessName,
        businessType: item.type,
        city: item.city,
        address: `Avenue principale, ${item.city}`,
        phone: item.phone,
        category: item.category,
        description: `${item.businessName} est un commerce de démonstration pour les tests complets de la plateforme.`,
        validationStatus: 'approved',
        validatedById: admin.id,
        validatedAt: new Date(),
        acceptsAdCoins: true,
        coinDiscountPct: 10,
        isActive: true,
        isOpen: true,
        services: ['Promotion locale', 'Jeux marketing', 'Récompenses'],
        photos: [],
      },
      create: {
        userId: user.id,
        businessName: item.businessName,
        businessType: item.type,
        city: item.city,
        address: `Avenue principale, ${item.city}`,
        phone: item.phone,
        category: item.category,
        description: `${item.businessName} est un commerce de démonstration pour les tests complets de la plateforme.`,
        validationStatus: 'approved',
        validatedById: admin.id,
        validatedAt: new Date(),
        acceptsAdCoins: true,
        coinDiscountPct: 10,
        isActive: true,
        isOpen: true,
        services: ['Promotion locale', 'Jeux marketing', 'Récompenses'],
        photos: [],
      },
    });

    partners.push({ user, partner });
  }

  const mainUser = await prisma.user.upsert({
    where: { email: 'user@adgame.tn' },
    update: { name: 'Client Test', role: 'user', passwordHash, adCoins: 1250, totalEarned: 450, streak: 6 },
    create: { name: 'Client Test', email: 'user@adgame.tn', role: 'user', passwordHash, adCoins: 1250, totalEarned: 450, streak: 6 },
  });

  const extraUsers = [];
  for (let i = 1; i <= 12; i += 1) {
    const user = await prisma.user.upsert({
      where: { email: `user${i}@adgame.tn` },
      update: {
        name: `Utilisateur ${i}`,
        role: 'user',
        passwordHash,
        adCoins: 100 + i * 25,
        totalEarned: i * 20,
        streak: i % 7,
        isValidated: true,
      },
      create: {
        name: `Utilisateur ${i}`,
        email: `user${i}@adgame.tn`,
        role: 'user',
        passwordHash,
        adCoins: 100 + i * 25,
        totalEarned: i * 20,
        streak: i % 7,
        isValidated: true,
      },
    });
    extraUsers.push(user);
  }

  const allUsers = [mainUser, ...extraUsers];

  await prisma.subscription.upsert({
    where: { userId: partners[0].user.id },
    update: {
      planId: 'pro-monthly',
      planName: 'Pro Monthly',
      amount: 199,
      status: 'active',
      nextBillingDate: addDays(25),
      paidAt: new Date(),
    },
    create: {
      userId: partners[0].user.id,
      planId: 'pro-monthly',
      planName: 'Pro Monthly',
      amount: 199,
      status: 'active',
      nextBillingDate: addDays(25),
      paidAt: new Date(),
    },
  });

  const ads = [];
  for (let i = 0; i < 6; i += 1) {
    const { partner } = partners[i];
    const city = cities[partner.city] || cities['Tunis'];
    const invoice = await prisma.invoice.create({
      data: {
        partnerId: partner.id,
        amount: 250 + i * 40,
        status: 'paid',
        description: `Facture campagne ${partner.businessName}`,
      },
    });

    const ad = await prisma.ad.create({
      data: {
        title: `Campagne ${partner.businessName}`,
        partnerId: partner.id,
        status: 'approved',
        mediaUrl: 'https://res.cloudinary.com/demo/video/upload/dog.mp4',
        duration: 15 + i,
        totalPrice: 250 + i * 40,
        paymentStatus: 'paid',
        invoiceId: invoice.id,
        adCities: { create: [{ cityId: city.id }] },
        adDeliveries: { create: [{ cityId: city.id, impressions: 40 + i * 10, weight: 1.2, boost: 1.1 }] },
      },
    });
    ads.push({ ad, city, partner });
  }

  const gameTypes = ['wheel', 'quiz', 'scratch', 'lucky_draw', 'memory', 'vote'];
  const games = [];
  for (let i = 0; i < 6; i += 1) {
    const partner = partners[i].partner;
    const city = cities[partner.city] || cities['Tunis'];
    const adRef = ads[i]?.ad;
    const game = await prisma.game.create({
      data: {
        title: `${partner.businessName} ${gameTypes[i]} challenge`,
        description: `Jeu de démonstration ${gameTypes[i]} pour ${partner.businessName}.`,
        type: gameTypes[i],
        status: 'active',
        partnerId: partner.id,
        startDate: addDays(-2),
        endDate: addDays(20 + i),
        maxParticipations: 500,
        participationFrequency: 'once',
        winCondition: 'random',
        lots: [
          { label: 'Coupon 10%', qty: 20 },
          { label: 'Boisson offerte', qty: 10 },
        ],
        associatedAdId: adRef ? adRef.id : null,
        displayFrequency: '30min',
        totalParticipations: 0,
        pointsOnParticipation: 10,
        pointsOnWin: 100,
        config: { theme: 'demo', difficulty: i + 1 },
        isActive: true,
        gameCities: { create: [{ cityId: city.id }] },
      },
    });
    games.push({ game, city, partner });
  }

  for (let i = 0; i < games.length; i += 1) {
    const game = games[i].game;
    const sampleUsers = allUsers.slice(0, Math.min(5 + i, allUsers.length));
    for (let j = 0; j < sampleUsers.length; j += 1) {
      const user = sampleUsers[j];
      const status = j === 0 ? 'won' : j % 2 === 0 ? 'validated' : 'lost';
      const points = status === 'won' ? 100 : 10;
      await prisma.participation.create({
        data: {
          userId: user.id,
          gameId: game.id,
          status,
          participationNumber: `G${game.id}-${user.id}-${j}`,
          lotWon: status === 'won' ? 'Coupon 10%' : null,
          pointsEarned: points,
          watchedAd: j % 2 === 0,
          qrToken: `QR-${game.id}-${user.id}-${j}`,
        },
      });
      await prisma.adWatchLog.create({
        data: {
          userId: user.id,
          adId: ads[i]?.ad.id ?? null,
          gameId: game.id,
          watchToken: `WATCH-${game.id}-${user.id}-${j}`,
          watchedSec: 15,
          pointsEarned: 5,
        },
      });
    }
    await prisma.game.update({
      where: { id: game.id },
      data: { totalParticipations: sampleUsers.length },
    });
  }

  for (let i = 0; i < partners.length; i += 1) {
    const partner = partners[i].partner;
    await prisma.offer.create({
      data: {
        partnerId: partner.id,
        title: `Offre ${partner.businessName}`,
        description: 'Réduction promotionnelle de démonstration',
        conditions: 'Valable en magasin une seule fois',
        type: 'percentage',
        discount: 10 + i,
        promoCode: `OFFRE${100 + i}`,
        badgeText: 'Promo',
        startDate: addDays(-1),
        endDate: addDays(30),
        usageCount: i,
        usageLimit: 100,
        isActive: true,
      },
    });

    await prisma.reward.create({
      data: {
        partnerId: partner.id,
        title: `Récompense ${partner.businessName}`,
        description: 'Récompense accessible contre des AdCoins',
        category: partner.category || 'Promo',
        coinsRequired: 150 + i * 20,
        discountValue: 15,
        discountType: 'percentage',
        maxRedemptions: 50,
        usedCount: i,
        expiresAt: addDays(60),
        isActive: true,
      },
    });

    await prisma.autoReplyConfig.upsert({
      where: { partnerId: partner.id },
      update: {
        whatsappEnabled: i % 2 === 0,
        messengerEnabled: true,
        instagramDmEnabled: true,
        brandName: partner.businessName,
        aiMission: 'Répondre aux prospects, présenter les promotions et aider à la réservation.',
        phoneNumber: partner.phone,
        email: `${partner.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '')}@adgame.tn`,
        address: partner.address,
        businessHours: '09:00-22:00',
      },
      create: {
        partnerId: partner.id,
        whatsappEnabled: i % 2 === 0,
        messengerEnabled: true,
        instagramDmEnabled: true,
        brandName: partner.businessName,
        aiMission: 'Répondre aux prospects, présenter les promotions et aider à la réservation.',
        phoneNumber: partner.phone,
        email: `${partner.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '')}@adgame.tn`,
        address: partner.address,
        businessHours: '09:00-22:00',
      },
    });

    await prisma.socialPost.create({
      data: {
        partnerId: partner.id,
        network: i % 2 === 0 ? 'facebook' : 'instagram',
        status: i % 3 === 0 ? 'published' : 'scheduled',
        content: `Publication de démonstration pour ${partner.businessName}`,
        imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4',
        hashtags: ['adgame', 'promo', partner.city.toLowerCase()],
        scheduledAt: addDays(2),
        publishedAt: i % 3 === 0 ? addDays(-1) : null,
        platformUrl: 'https://example.com/post/demo',
        likesCount: 25 + i,
        commentsCount: 3 + i,
        sharesCount: 1 + i,
        reachCount: 100 + i * 40,
      },
    });

    await prisma.box.create({
      data: {
        name: `Box ${partner.city} ${i + 1}`,
        serial: `BOX-${i + 1}`,
        model: 'OBS-TV v2',
        ipAddress: `192.168.0.${10 + i}`,
        cityId: (cities[partner.city] || cities['Tunis']).id,
        partnerId: partner.id,
        status: i % 4 === 0 ? 'maintenance' : 'active',
        isOnline: i % 4 !== 0,
        lastSeen: new Date(),
      },
    });
  }

  for (let i = 0; i < 4; i += 1) {
    const city = Object.values(cities)[i];
    const playlist = await prisma.broadcastPlaylist.create({
      data: {
        cityId: city.id,
        name: `Playlist ${city.name}`,
        status: 'active',
      },
    });

    const cityAds = ads.filter((item) => item.city.id === city.id).slice(0, 2);
    for (let j = 0; j < cityAds.length; j += 1) {
      await prisma.broadcastItem.create({
        data: {
          playlistId: playlist.id,
          adId: cityAds[j].ad.id,
          position: j + 1,
        },
      });
      await prisma.adBroadcastLog.create({
        data: {
          adId: cityAds[j].ad.id,
          cityId: city.id,
          duration: cityAds[j].ad.duration,
        },
      });
    }
  }

  for (let i = 0; i < 8; i += 1) {
    const user = allUsers[i % allUsers.length];
    const partner = partners[i % partners.length].partner;
    await prisma.reservation.create({
      data: {
        partnerId: partner.id,
        userId: user.id,
        date: addDays(i + 1),
        status: i % 2 === 0 ? 'confirmed' : 'pending',
        service: 'Visite en boutique',
      },
    });
  }

  for (const user of allUsers.slice(0, 8)) {
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: 'promotion',
        title: 'Nouvelle campagne disponible',
        message: 'Un nouveau jeu et plusieurs récompenses sont disponibles dans votre ville.',
        link: '/dashboard',
      },
    });
  }

  const reward = await prisma.reward.findFirst({ orderBy: { id: 'asc' } });
  if (reward) {
    await prisma.rewardRedemption.create({
      data: {
        rewardId: reward.id,
        userId: mainUser.id,
        coinsSpent: reward.coinsRequired,
        couponCode: 'REWARD-DEMO-001',
      },
    });
  }

  console.log('✅ Seed enrichi terminé');
  console.log('Comptes principaux :');
  console.log('  Admin     admin@adgame.tn / password123');
  console.log('  Partenaire partner1@adgame.tn / password123');
  console.log('  Utilisateur user@adgame.tn / password123');
}

main()
  .catch((error) => {
    console.error('❌ Seed enrichi en échec');
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
