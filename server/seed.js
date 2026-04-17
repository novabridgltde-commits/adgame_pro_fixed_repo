import prisma from "./prisma.js";

// ⚠️  GUARD DE SÉCURITÉ : Ne jamais exécuter en production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ seed.js ne doit jamais être exécuté en production !');
  process.exit(1);
}
import bcrypt from "bcryptjs";

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  // Admin
  await prisma.user.upsert({
    where: { email: "admin@adgame.com" },
    update: {},
    create: {
      email: "admin@adgame.com",
      name: "Admin",
      passwordHash,
      role: "admin",
    },
  });

  // Partner
  const p_user = await prisma.user.upsert({
    where: { email: "partner@adgame.com" },
    update: {},
    create: {
      email: "partner@adgame.com",
      name: "Partner Test",
      passwordHash,
      role: "partner",
    },
  });

  await prisma.partner.upsert({
    where: { userId: p_user.id },
    update: {},
    create: {
      userId: p_user.id,
      businessName: "Partner Business",
      validationStatus: "approved",
    },
  });

  // Cities — liste complète avec régions, disponibilité et classification
  const citiesData = [
    // ── Tunisie — Grand Tunis ──────────────────────────────────────────
    { name: "Tunis",          countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Grand Tunis" },
    { name: "Ariana",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Grand Tunis" },
    { name: "Ben Arous",      countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Grand Tunis" },
    { name: "Manouba",        countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Grand Tunis" },
    // ── Tunisie — Nord ────────────────────────────────────────────────
    { name: "Bizerte",        countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Nord" },
    { name: "Béja",           countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Nord" },
    { name: "Jendouba",       countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Nord" },
    { name: "Siliana",        countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Nord" },
    { name: "Le Kef",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Nord" },
    // ── Tunisie — Cap Bon & Centre-Est ────────────────────────────────
    { name: "Nabeul",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Cap Bon" },
    { name: "Sousse",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Centre-Est" },
    { name: "Monastir",       countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Centre-Est" },
    { name: "Mahdia",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Centre-Est" },
    { name: "Kairouan",       countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Centre" },
    { name: "Kasserine",      countryCode: "TN", isForeignCity: false, isAvailable: false, region: "Centre-Ouest" },
    { name: "Sidi Bouzid",    countryCode: "TN", isForeignCity: false, isAvailable: false, region: "Centre-Ouest" },
    // ── Tunisie — Sud ─────────────────────────────────────────────────
    { name: "Sfax",           countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Sud-Est" },
    { name: "Gabès",          countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Sud-Est" },
    { name: "Médenine",       countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Sud-Est" },
    { name: "Tozeur",         countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Sud-Ouest" },
    { name: "Gafsa",          countryCode: "TN", isForeignCity: false, isAvailable: true,  region: "Sud-Ouest" },
    { name: "Kebili",         countryCode: "TN", isForeignCity: false, isAvailable: false, region: "Sud" },
    { name: "Tataouine",      countryCode: "TN", isForeignCity: false, isAvailable: false, region: "Sud" },
    // ── Algérie ───────────────────────────────────────────────────────
    { name: "Alger",          countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Oran",           countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Constantine",    countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Annaba",         countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Sétif",          countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Béjaïa",         countryCode: "DZ", isForeignCity: true,  isAvailable: true,  region: null },
    // ── Libye ─────────────────────────────────────────────────────────
    { name: "Tripoli",        countryCode: "LY", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Djerba (côté LY)", countryCode: "LY", isForeignCity: true, isAvailable: false, region: null },
    { name: "Zuwara",         countryCode: "LY", isForeignCity: true,  isAvailable: false, region: null },
    // ── France ────────────────────────────────────────────────────────
    { name: "Paris",          countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Marseille",      countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Lyon",           countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Nice",           countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Toulouse",       countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Strasbourg",     countryCode: "FR", isForeignCity: true,  isAvailable: true,  region: null },
    // ── Italie ────────────────────────────────────────────────────────
    { name: "Rome",           countryCode: "IT", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Milan",          countryCode: "IT", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Naples",         countryCode: "IT", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Turin",          countryCode: "IT", isForeignCity: true,  isAvailable: false, region: null },
    { name: "Palerme",        countryCode: "IT", isForeignCity: true,  isAvailable: false, region: null },
    // ── Canada ────────────────────────────────────────────────────────
    { name: "Montréal",       countryCode: "CA", isForeignCity: true,  isAvailable: true,  region: null },
    { name: "Québec",         countryCode: "CA", isForeignCity: true,  isAvailable: false, region: null },
  ];

  for (const city of citiesData) {
    await prisma.city.upsert({
      where: { name: city.name },
      update: {
        countryCode: city.countryCode,
        isForeignCity: city.isForeignCity,
        isAvailable: city.isAvailable,
        region: city.region ?? null,
      },
      create: {
        name: city.name,
        countryCode: city.countryCode,
        isForeignCity: city.isForeignCity,
        isAvailable: city.isAvailable,
        region: city.region ?? null,
      },
    });
  }

  const tunis = await prisma.city.findUnique({ where: { name: "Tunis" } });

  // Ad
  if (tunis) {
    await prisma.ad.create({
      data: {
        title: "Publicité TV Test",
        mediaUrl: "https://res.cloudinary.com/demo/video/upload/dog.mp4",
        duration: 15,
        status: "approved",
        partnerId: p_user.id,
        adCities: {
          create: { cityId: tunis.id }
        }
      }
    });
  }

  console.log("Seed completed with cities!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
