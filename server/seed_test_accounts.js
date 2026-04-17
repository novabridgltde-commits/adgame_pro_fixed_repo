import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();


// ⚠️  GUARD DE SÉCURITÉ : Ne jamais exécuter en production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ seed_test_accounts.js ne doit jamais être exécuté en production !');
  process.exit(1);
}
async function main() {
  console.log('🌱 Seeding test accounts...');

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@adgame.tn' },
    update: {},
    create: {
      name: 'Admin AdGame',
      email: 'admin@adgame.tn',
      passwordHash,
      role: 'admin',
    },
  });
  console.log('✅ Admin created: admin@adgame.tn / password123');

  // 2. Partner
  const partnerUser = await prisma.user.upsert({
    where: { email: 'partner@adgame.tn' },
    update: {},
    create: {
      name: 'Partner Shop',
      email: 'partner@adgame.tn',
      passwordHash,
      role: 'partner',
    },
  });

  await prisma.partner.upsert({
    where: { userId: partnerUser.id },
    update: {},
    create: {
      userId: partnerUser.id,
      businessName: 'Partner Shop Inc.',
      businessType: 'Restaurant',
      city: 'Tunis',
      address: 'Avenue Habib Bourguiba',
      phone: '71000000',
      validationStatus: 'approved',
    },
  });
  console.log('✅ Partner created: partner@adgame.tn / password123');

  // 3. Regular User
  const user = await prisma.user.upsert({
    where: { email: 'user@adgame.tn' },
    update: {},
    create: {
      name: 'John Doe',
      email: 'user@adgame.tn',
      passwordHash,
      role: 'user',
      adCoins: 500,
    },
  });
  console.log('✅ User created: user@adgame.tn / password123');

  // 4. Cities
  const tunis = await prisma.city.upsert({
    where: { name: 'Tunis' },
    update: {},
    create: { name: 'Tunis', country: 'TN' },
  });
  console.log('✅ City created');

  console.log('🚀 Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
