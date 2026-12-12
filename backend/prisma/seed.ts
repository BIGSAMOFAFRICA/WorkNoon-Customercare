import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

const DEV_DEMO_CUSTOMERS = [
  {
    email: 'elena.vance@northstar-ops.com',
    password: 'CustomerPassword123!',
    fullName: 'Elena Vance',
    company: 'Northstar Operations Ltd.',
    phone: '+1 (415) 890-3412',
    location: 'San Francisco, CA',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Visa ending in 4821 (Original Payment)',
  },
  {
    email: 'marcus.chen@apexlogistics.io',
    password: 'CustomerPassword123!',
    fullName: 'Marcus Chen',
    company: 'Apex Logistics',
    phone: '+1 (212) 555-0194',
    location: 'New York, NY',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Mastercard ending in 1094 (Original Payment)',
  },
  {
    email: 'priya.nair@luminahealth.co',
    password: 'CustomerPassword123!',
    fullName: 'Priya Nair',
    company: 'Lumina Health Systems',
    phone: '+1 (650) 555-0148',
    location: 'Palo Alto, CA',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Worknoon Wallet Credit (Instant)',
  },
];

async function main() {
  const isProduction = process.env.NODE_ENV === 'production';

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@worknoon.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'Worknoon Admin';

  if (!adminPassword || adminPassword.length < 12) {
    throw new Error(
      'ADMIN_PASSWORD must be set in environment variables and be at least 12 characters long.'
    );
  }

  const adminPasswordHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      fullName: adminName,
      company: 'WORKNOON',
      role: UserRole.ADMIN,
      tier: 'Administrator',
      isDemoAccount: !isProduction,
    },
  });

  console.log(`Seeded admin account: ${adminEmail}`);

  if (!isProduction) {
    for (const demo of DEV_DEMO_CUSTOMERS) {
      const passwordHash = await bcrypt.hash(demo.password, BCRYPT_ROUNDS);
      await prisma.user.upsert({
        where: { email: demo.email },
        update: {
          fullName: demo.fullName,
          company: demo.company,
          phone: demo.phone,
          location: demo.location,
          tier: demo.tier,
          defaultPayoutMethod: demo.defaultPayoutMethod,
          passwordHash,
          role: UserRole.CUSTOMER,
          isDemoAccount: true,
        },
        create: {
          email: demo.email,
          passwordHash,
          fullName: demo.fullName,
          company: demo.company,
          phone: demo.phone,
          location: demo.location,
          tier: demo.tier,
          defaultPayoutMethod: demo.defaultPayoutMethod,
          role: UserRole.CUSTOMER,
          isDemoAccount: true,
        },
      });
    }
    console.log(`Seeded ${DEV_DEMO_CUSTOMERS.length} development demo customer accounts.`);
  }
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
