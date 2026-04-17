import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();


// ⚠️  GUARD DE SÉCURITÉ : Ne jamais exécuter en production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ seed_10_partners.js ne doit jamais être exécuté en production !');
  process.exit(1);
}
async function main() {
  console.log('🌱 Seeding 10 diverse partners...');
  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Admin
  await prisma.user.upsert({
    where: { email: 'admin@adgame.tn' },
    update: {},
    create: {
      name: 'Admin AdGame',
      email: 'admin@adgame.tn',
      passwordHash,
      role: 'admin',
    },
  });

  // 2. Cities
  const cities = ['Tunis', 'Sousse', 'Sfax', 'Bizerte', 'Gabès', 'Nabeul', 'Kairouan', 'Gafsa', 'Monastir', 'Ariana'];
  for (const cityName of cities) {
    await prisma.city.upsert({
      where: { name: cityName },
      update: {},
      create: { name: cityName, countryCode: 'TN' },
    });
  }

  // 3. 10 Partners
  const partnersData = [
    { name: 'Gourmet Burger', type: 'Restaurant', city: 'Tunis', email: 'partner1@adgame.tn' },
    { name: 'Fashion Hub', type: 'Vêtements', city: 'Sousse', email: 'partner2@adgame.tn' },
    { name: 'Tech Store', type: 'Électronique', city: 'Sfax', email: 'partner3@adgame.tn' },
    { name: 'Café de la Médina', type: 'Café', city: 'Tunis', email: 'partner4@adgame.tn' },
    { name: 'Pharma Plus', type: 'Santé', city: 'Bizerte', email: 'partner5@adgame.tn' },
    { name: 'Fit Life Gym', type: 'Sport', city: 'Nabeul', email: 'partner6@adgame.tn' },
    { name: 'Bio Market', type: 'Alimentation', city: 'Ariana', email: 'partner7@adgame.tn' },
    { name: 'Auto Repair', type: 'Service', city: 'Monastir', email: 'partner8@adgame.tn' },
    { name: 'Beauty Zone', type: 'Beauté', city: 'Kairouan', email: 'partner9@adgame.tn' },
    { name: 'Books & More', type: 'Loisirs', city: 'Gafsa', email: 'partner10@adgame.tn' },
  ];

  for (let i = 0; i < partnersData.length; i++) {
    const data = partnersData[i];
    const user = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        name: data.name + ' Owner',
        email: data.email,
        passwordHash,
        role: 'partner',
      },
    });

    await prisma.partner.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        businessName: data.name,
        businessType: data.type,
        city: data.city,
        address: 'Rue de la Liberté, ' + data.city,
        phone: '71' + (100000 + i).toString(),
        validationStatus: 'approved',
      },
    });
    console.log(`✅ Partner ${i+1} created: ${data.email} (${data.name})`);
  }

  // 4. Regular User
  await prisma.user.upsert({
    where: { email: 'user@adgame.tn' },
    update: {},
    create: {
      name: 'Client Test',
      email: 'user@adgame.tn',
      passwordHash,
      role: 'user',
      adCoins: 1000,
    },
  });

  console.log('🚀 Seeding complete! All accounts use password: password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
