import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type OrderStatus } from '@prisma/client';
import { hashPassword } from '../src/utils/password.ts';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const PRODUCTS_SEED = [
  {
    sku: 'WN-HW-101',
    name: 'Ergonomic Studio Desk Lamp (Matte Black)',
    description: 'Adjustable LED task lamp with auto-dimming ambient sensor.',
    category: 'Workspace Hardware',
    price: 148.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-SW-201',
    name: 'Worknoon Pro Team Add-on (3 Seats)',
    description: 'Monthly workspace collaboration and priority support seat pack.',
    category: 'Software & Subscriptions',
    price: 87.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-HW-102',
    name: 'USB-C Thunderbolt Dock 12-in-1',
    description: 'Dual 4K display dock with 100W power delivery and gigabit Ethernet.',
    category: 'Workspace Hardware',
    price: 219.5,
    isFinalSale: false,
  },
  {
    sku: 'WN-HW-103',
    name: 'Noise-Canceling Conference Headset',
    description: 'Wireless ANC headset with boom mic for clear remote meetings.',
    category: 'Workspace Hardware',
    price: 189.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-HW-104',
    name: 'Aluminum Vertical Laptop Stand',
    description: 'Space-saving dual-slot anodized aluminum desk stand.',
    category: 'Workspace Hardware',
    price: 64.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-HW-105',
    name: 'Mechanical Tactile Keyboard (TKL)',
    description: 'Tenkeyless wireless mechanical keyboard with quiet tactile switches.',
    category: 'Workspace Hardware',
    price: 135.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-SW-202',
    name: 'Worknoon Analytics Monthly Plan',
    description: 'Advanced reporting and export suite for customer operations.',
    category: 'Software & Subscriptions',
    price: 49.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-ACC-301',
    name: 'Braided USB-C Cable Bundle (Clearance)',
    description: '3-pack of 2m braided charging cables. Clearance item — final sale.',
    category: 'Accessories',
    price: 29.0,
    isFinalSale: true,
  },
  {
    sku: 'WN-ACC-302',
    name: 'Custom Monogrammed Wool Desk Mat',
    description: 'Bespoke merino wool desk mat. Personalized items are final sale.',
    category: 'Accessories',
    price: 55.0,
    isFinalSale: true,
  },
  {
    sku: 'WN-HW-106',
    name: '4K Studio Webcam with Privacy Shutter',
    description: 'HDR autofocus webcam with dual beamforming microphones.',
    category: 'Workspace Hardware',
    price: 129.0,
    isFinalSale: false,
  },
  {
    sku: 'WN-HW-107',
    name: '4K Conference Display System',
    description: 'High-value demonstration product for administrator-review workflows.',
    category: 'Workspace Hardware',
    price: 650.0,
    isFinalSale: false,
  },
];

const SYNTHETIC_CUSTOMERS = [
  {
    email: 'elena.vance@northstar-ops.com',
    fullName: 'Elena Vance',
    company: 'Northstar Operations Ltd.',
    phone: '+1 (415) 890-3412',
    addressLine1: '450 Mission St, Suite 400',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94105',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Visa ending in 4821 (Original Payment)',
  },
  {
    email: 'marcus.chen@apexlogistics.io',
    fullName: 'Marcus Chen',
    company: 'Apex Logistics',
    phone: '+1 (212) 555-0194',
    addressLine1: '215 Park Ave South',
    city: 'New York',
    state: 'NY',
    postalCode: '10003',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Mastercard ending in 1094 (Original Payment)',
  },
  {
    email: 'priya.nair@luminahealth.co',
    fullName: 'Priya Nair',
    company: 'Lumina Health Systems',
    phone: '+1 (650) 555-0148',
    addressLine1: '1800 Embarcadero Rd',
    city: 'Palo Alto',
    state: 'CA',
    postalCode: '94303',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Worknoon Wallet Credit (Instant)',
  },
  {
    email: 'daniel.brooks@harborventures.com',
    fullName: 'Daniel Brooks',
    company: 'Harbor Ventures',
    phone: '+1 (617) 555-0132',
    addressLine1: '100 Federal St, Floor 12',
    city: 'Boston',
    state: 'MA',
    postalCode: '02110',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Visa ending in 3319 (Original Payment)',
  },
  {
    email: 'sofia.ramirez@solarisdesign.co',
    fullName: 'Sofia Ramirez',
    company: 'Solaris Design Studio',
    phone: '+1 (512) 555-0177',
    addressLine1: '600 Congress Ave',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Amex ending in 9004 (Original Payment)',
  },
  {
    email: 'liam.oconnor@emeraldcloud.net',
    fullName: "Liam O'Connor",
    company: 'Emerald Cloud',
    phone: '+1 (206) 555-0161',
    addressLine1: '1201 Third Ave',
    city: 'Seattle',
    state: 'WA',
    postalCode: '98101',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Visa ending in 7720 (Original Payment)',
  },
  {
    email: 'amara.osei@kestrelanalytics.com',
    fullName: 'Amara Osei',
    company: 'Kestrel Analytics',
    phone: '+1 (312) 555-0125',
    addressLine1: '233 S Wacker Dr',
    city: 'Chicago',
    state: 'IL',
    postalCode: '60606',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Mastercard ending in 5541 (Original Payment)',
  },
  {
    email: 'noah.lindqvist@nordicfreight.io',
    fullName: 'Noah Lindqvist',
    company: 'Nordic Freight',
    phone: '+1 (612) 555-0188',
    addressLine1: '800 Nicollet Mall',
    city: 'Minneapolis',
    state: 'MN',
    postalCode: '55402',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Visa ending in 6190 (Original Payment)',
  },
  {
    email: 'chloe.bennett@veridianlabs.org',
    fullName: 'Chloe Bennett',
    company: 'Veridian Labs',
    phone: '+1 (303) 555-0144',
    addressLine1: '1700 Lincoln St',
    city: 'Denver',
    state: 'CO',
    postalCode: '80203',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Worknoon Wallet Credit (Instant)',
  },
  {
    email: 'mateo.silva@crestlinegroup.com',
    fullName: 'Mateo Silva',
    company: 'Crestline Group',
    phone: '+1 (305) 555-0199',
    addressLine1: '1450 Brickell Ave',
    city: 'Miami',
    state: 'FL',
    postalCode: '33131',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Visa ending in 2048 (Original Payment)',
  },
  {
    email: 'hannah.kim@cobaltrobotics.ai',
    fullName: 'Hannah Kim',
    company: 'Cobalt Robotics',
    phone: '+1 (404) 555-0113',
    addressLine1: '191 Peachtree St NE',
    city: 'Atlanta',
    state: 'GA',
    postalCode: '30303',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Mastercard ending in 8832 (Original Payment)',
  },
  {
    email: 'ethan.wright@summitmedia.co',
    fullName: 'Ethan Wright',
    company: 'Summit Media',
    phone: '+1 (615) 555-0150',
    addressLine1: '505 Union St',
    city: 'Nashville',
    state: 'TN',
    postalCode: '37219',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Visa ending in 4417 (Original Payment)',
  },
  {
    email: 'zara.patel@horizonbio.com',
    fullName: 'Zara Patel',
    company: 'Horizon Bio',
    phone: '+1 (858) 555-0172',
    addressLine1: '4350 La Jolla Village Dr',
    city: 'San Diego',
    state: 'CA',
    postalCode: '92122',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Amex ending in 1205 (Original Payment)',
  },
  {
    email: 'lucas.meyer@ironwoodbuild.com',
    fullName: 'Lucas Meyer',
    company: 'Ironwood Build',
    phone: '+1 (503) 555-0169',
    addressLine1: '1120 NW Couch St',
    city: 'Portland',
    state: 'OR',
    postalCode: '97209',
    tier: 'Worknoon Standard',
    defaultPayoutMethod: 'Visa ending in 9901 (Original Payment)',
  },
  {
    email: 'olivia.grant@beaconfintech.io',
    fullName: 'Olivia Grant',
    company: 'Beacon FinTech',
    phone: '+1 (704) 555-0183',
    addressLine1: '201 S Tryon St',
    city: 'Charlotte',
    state: 'NC',
    postalCode: '28202',
    tier: 'Worknoon Plus Member',
    defaultPayoutMethod: 'Mastercard ending in 7310 (Original Payment)',
  },
];

interface OrderSeedSpec {
  orderNumber: string;
  customerEmail: string;
  orderDate: string;
  status: OrderStatus;
  paymentMethod: string;
  notes?: string;
  items: Array<{
    sku: string;
    quantity: number;
    itemConditionNote?: string;
  }>;
}

const highValueOrderDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const ORDERS_SEED: OrderSeedSpec[] = [
  // Elena Vance (recent, older, damaged, multi-item, final-sale)
  {
    orderNumber: 'WN-90482',
    customerEmail: 'elena.vance@northstar-ops.com',
    orderDate: '2026-12-06T14:20:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 4821',
    items: [
      { sku: 'WN-HW-101', quantity: 1 },
      { sku: 'WN-ACC-301', quantity: 1 },
    ],
  },
  {
    orderNumber: 'WN-90319',
    customerEmail: 'elena.vance@northstar-ops.com',
    orderDate: '2026-12-02T09:15:00Z',
    status: 'PROCESSING',
    paymentMethod: 'Visa •••• 4821',
    items: [{ sku: 'WN-SW-201', quantity: 1 }],
  },
  {
    orderNumber: 'WN-89710',
    customerEmail: 'elena.vance@northstar-ops.com',
    orderDate: '2026-10-18T11:30:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 4821',
    notes: 'Customer reported cracked left earcup hinge on arrival.',
    items: [
      {
        sku: 'WN-HW-103',
        quantity: 1,
        itemConditionNote: 'Damaged on arrival: left earcup hinge cracked',
      },
      { sku: 'WN-HW-104', quantity: 1 },
    ],
  },
  // Marcus Chen
  {
    orderNumber: 'WN-90410',
    customerEmail: 'marcus.chen@apexlogistics.io',
    orderDate: '2026-12-05T16:45:00Z',
    status: 'SHIPPED',
    paymentMethod: 'Mastercard •••• 1094',
    items: [{ sku: 'WN-HW-102', quantity: 1 }],
  },
  {
    orderNumber: 'WN-89115',
    customerEmail: 'marcus.chen@apexlogistics.io',
    orderDate: '2026-09-22T10:10:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Mastercard •••• 1094',
    notes: 'Wrong color/variant shipped in warehouse pick.',
    items: [
      {
        sku: 'WN-HW-104',
        quantity: 2,
        itemConditionNote: 'Incorrect variant delivered (silver single-slot)',
      },
    ],
  },
  // Priya Nair
  {
    orderNumber: 'WN-90501',
    customerEmail: 'priya.nair@luminahealth.co',
    orderDate: '2026-12-09T12:00:00Z',
    status: 'PENDING',
    paymentMethod: 'Worknoon Wallet Credit',
    items: [
      { sku: 'WN-HW-106', quantity: 2 },
      { sku: 'WN-ACC-302', quantity: 1 },
    ],
  },
  {
    orderNumber: 'WN-88650',
    customerEmail: 'priya.nair@luminahealth.co',
    orderDate: '2026-09-04T08:30:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Worknoon Wallet Credit',
    items: [{ sku: 'WN-HW-105', quantity: 1 }],
  },
  // Daniel Brooks
  {
    orderNumber: 'WN-90280',
    customerEmail: 'daniel.brooks@harborventures.com',
    orderDate: '2026-11-28T15:00:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 3319',
    items: [{ sku: 'WN-SW-202', quantity: 1 }],
  },
  {
    orderNumber: 'WN-88400',
    customerEmail: 'daniel.brooks@harborventures.com',
    orderDate: '2026-08-19T17:20:00Z',
    status: 'CANCELLED',
    paymentMethod: 'Visa •••• 3319',
    notes: 'Cancelled prior to carrier dispatch.',
    items: [{ sku: 'WN-HW-101', quantity: 1 }],
  },
  // Sofia Ramirez
  {
    orderNumber: 'WN-90455',
    customerEmail: 'sofia.ramirez@solarisdesign.co',
    orderDate: '2026-12-07T10:15:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Amex •••• 9004',
    items: [
      { sku: 'WN-HW-105', quantity: 1 },
      { sku: 'WN-ACC-302', quantity: 2 },
    ],
  },
  {
    orderNumber: 'WN-89300',
    customerEmail: 'sofia.ramirez@solarisdesign.co',
    orderDate: '2026-10-02T13:45:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Amex •••• 9004',
    items: [{ sku: 'WN-HW-106', quantity: 1 }],
  },
  // Liam O'Connor
  {
    orderNumber: 'WN-90390',
    customerEmail: 'liam.oconnor@emeraldcloud.net',
    orderDate: '2026-12-04T11:20:00Z',
    status: 'SHIPPED',
    paymentMethod: 'Visa •••• 7720',
    items: [{ sku: 'WN-HW-102', quantity: 1 }],
  },
  {
    orderNumber: 'WN-88920',
    customerEmail: 'liam.oconnor@emeraldcloud.net',
    orderDate: '2026-09-15T14:00:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 7720',
    items: [{ sku: 'WN-ACC-301', quantity: 2 }],
  },
  // Amara Osei
  {
    orderNumber: 'WN-90490',
    customerEmail: 'amara.osei@kestrelanalytics.com',
    orderDate: '2026-12-08T16:10:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Mastercard •••• 5541',
    items: [
      { sku: 'WN-SW-201', quantity: 1 },
      { sku: 'WN-SW-202', quantity: 1 },
    ],
  },
  {
    orderNumber: 'WN-89550',
    customerEmail: 'amara.osei@kestrelanalytics.com',
    orderDate: '2026-10-25T09:50:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Mastercard •••• 5541',
    items: [{ sku: 'WN-HW-103', quantity: 2 }],
  },
  // Noah Lindqvist
  {
    orderNumber: 'WN-90150',
    customerEmail: 'noah.lindqvist@nordicfreight.io',
    orderDate: '2026-11-20T13:30:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 6190',
    items: [{ sku: 'WN-HW-101', quantity: 1 }],
  },
  {
    orderNumber: 'WN-88710',
    customerEmail: 'noah.lindqvist@nordicfreight.io',
    orderDate: '2026-08-29T10:00:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 6190',
    items: [{ sku: 'WN-HW-104', quantity: 1 }],
  },
  // Chloe Bennett
  {
    orderNumber: 'WN-90470',
    customerEmail: 'chloe.bennett@veridianlabs.org',
    orderDate: '2026-12-06T18:05:00Z',
    status: 'PROCESSING',
    paymentMethod: 'Worknoon Wallet Credit',
    items: [{ sku: 'WN-HW-106', quantity: 1 }],
  },
  {
    orderNumber: 'WN-89412',
    customerEmail: 'chloe.bennett@veridianlabs.org',
    orderDate: '2026-10-12T11:40:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Worknoon Wallet Credit',
    items: [{ sku: 'WN-ACC-301', quantity: 1 }],
  },
  // Mateo Silva
  {
    orderNumber: 'WN-90330',
    customerEmail: 'mateo.silva@crestlinegroup.com',
    orderDate: '2026-12-01T15:25:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 2048',
    items: [
      { sku: 'WN-HW-102', quantity: 1 },
      { sku: 'WN-HW-105', quantity: 1 },
    ],
  },
  // Hannah Kim
  {
    orderNumber: 'WN-90498',
    customerEmail: 'hannah.kim@cobaltrobotics.ai',
    orderDate: '2026-12-09T09:00:00Z',
    status: 'SHIPPED',
    paymentMethod: 'Mastercard •••• 8832',
    items: [{ sku: 'WN-HW-103', quantity: 1 }],
  },
  {
    orderNumber: 'WN-89010',
    customerEmail: 'hannah.kim@cobaltrobotics.ai',
    orderDate: '2026-09-18T14:30:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Mastercard •••• 8832',
    items: [{ sku: 'WN-SW-202', quantity: 1 }],
  },
  // Ethan Wright
  {
    orderNumber: 'WN-90210',
    customerEmail: 'ethan.wright@summitmedia.co',
    orderDate: '2026-11-24T12:15:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 4417',
    items: [
      { sku: 'WN-HW-101', quantity: 1 },
      { sku: 'WN-HW-104', quantity: 1 },
    ],
  },
  // Zara Patel
  {
    orderNumber: 'WN-90460',
    customerEmail: 'zara.patel@horizonbio.com',
    orderDate: '2026-12-05T10:50:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Amex •••• 1205',
    items: [{ sku: 'WN-SW-201', quantity: 2 }],
  },
  {
    orderNumber: 'WN-88840',
    customerEmail: 'zara.patel@horizonbio.com',
    orderDate: '2026-09-09T16:45:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Amex •••• 1205',
    items: [{ sku: 'WN-ACC-302', quantity: 1 }],
  },
  // Lucas Meyer
  {
    orderNumber: 'WN-90190',
    customerEmail: 'lucas.meyer@ironwoodbuild.com',
    orderDate: '2026-11-22T08:20:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 9901',
    items: [{ sku: 'WN-HW-105', quantity: 1 }],
  },
  // Olivia Grant
  {
    orderNumber: 'WN-90512',
    customerEmail: 'olivia.grant@beaconfintech.io',
    orderDate: '2026-12-10T11:05:00Z',
    status: 'PENDING',
    paymentMethod: 'Mastercard •••• 7310',
    items: [
      { sku: 'WN-HW-102', quantity: 1 },
      { sku: 'WN-HW-106', quantity: 1 },
    ],
  },
  {
    orderNumber: 'WN-89620',
    customerEmail: 'olivia.grant@beaconfintech.io',
    orderDate: '2026-10-29T13:15:00Z',
    status: 'DELIVERED',
    paymentMethod: 'Mastercard •••• 7310',
    items: [{ sku: 'WN-SW-202', quantity: 1 }],
  },
  {
    orderNumber: 'WN-90650',
    customerEmail: 'elena.vance@northstar-ops.com',
    orderDate: highValueOrderDate,
    status: 'DELIVERED',
    paymentMethod: 'Visa •••• 4821',
    notes: 'Synthetic high-value review demonstration order.',
    items: [{ sku: 'WN-HW-107', quantity: 1 }],
  },
];

async function main() {
  const isProduction = process.env.NODE_ENV === 'production';

  // 1. Seed Admin from environment variables
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@worknoon.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'Worknoon Admin';

  if (
    !adminPassword ||
    adminPassword.length < 12 ||
    (isProduction && /replace-with|change-me|placeholder/i.test(adminPassword))
  ) {
    throw new Error(
      'ADMIN_PASSWORD must be a unique value of at least 12 characters.'
    );
  }

  const adminPasswordHash = await hashPassword(adminPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      fullName: adminName,
      company: 'WORKNOON',
      role: 'ADMIN',
      tier: 'Administrator',
      isDemoAccount: !isProduction,
    },
  });

  if (isProduction) {
    console.log('Production seed complete: synthetic customers and orders were skipped.');
    return;
  }

  // 2. Seed Products (idempotent by SKU)
  const productBySku = new Map<string, { id: string; price: number }>();
  for (const prod of PRODUCTS_SEED) {
    const record = await prisma.product.upsert({
      where: { sku: prod.sku },
      update: {
        name: prod.name,
        description: prod.description,
        category: prod.category,
        price: prod.price,
        isFinalSale: prod.isFinalSale,
      },
      create: prod,
    });
    productBySku.set(prod.sku, { id: record.id, price: Number(record.price) });
  }

  // 3. Seed 15 Synthetic Customers + Customer Profiles
  const customerPasswordHash = await hashPassword('CustomerPassword123!');
  const customerByEmail = new Map<string, { customerId: string; shippingAddress: string }>();

  for (const cust of SYNTHETIC_CUSTOMERS) {
    const location = `${cust.city}, ${cust.state}`;
    const user = await prisma.user.upsert({
      where: { email: cust.email },
      update: {
        fullName: cust.fullName,
        company: cust.company,
        phone: cust.phone,
        location,
        tier: cust.tier,
        defaultPayoutMethod: cust.defaultPayoutMethod,
        passwordHash: customerPasswordHash,
        role: 'CUSTOMER',
        isDemoAccount: !isProduction,
      },
      create: {
        email: cust.email,
        passwordHash: customerPasswordHash,
        fullName: cust.fullName,
        company: cust.company,
        phone: cust.phone,
        location,
        tier: cust.tier,
        defaultPayoutMethod: cust.defaultPayoutMethod,
        role: 'CUSTOMER',
        isDemoAccount: !isProduction,
      },
    });

    const customerRecord = await prisma.customer.upsert({
      where: { userId: user.id },
      update: {
        addressLine1: cust.addressLine1,
        city: cust.city,
        state: cust.state,
        postalCode: cust.postalCode,
        country: 'USA',
        phone: cust.phone,
        company: cust.company,
        tier: cust.tier,
        defaultPayoutMethod: cust.defaultPayoutMethod,
      },
      create: {
        userId: user.id,
        addressLine1: cust.addressLine1,
        city: cust.city,
        state: cust.state,
        postalCode: cust.postalCode,
        country: 'USA',
        phone: cust.phone,
        company: cust.company,
        tier: cust.tier,
        defaultPayoutMethod: cust.defaultPayoutMethod,
      },
    });

    customerByEmail.set(cust.email, {
      customerId: customerRecord.id,
      shippingAddress: `${cust.addressLine1}, ${cust.city}, ${cust.state} ${cust.postalCode}`,
    });
  }

  // 4. Seed Orders & OrderItems (idempotent by orderNumber & [orderId, productId])
  for (const orderSpec of ORDERS_SEED) {
    const owner = customerByEmail.get(orderSpec.customerEmail);
    if (!owner) continue;

    let subtotal = 0;
    const resolvedItems = orderSpec.items.map((item) => {
      const prod = productBySku.get(item.sku);
      if (!prod) {
        throw new Error(`Missing product SKU in seed: ${item.sku}`);
      }
      const lineTotal = Number((prod.price * item.quantity).toFixed(2));
      subtotal += lineTotal;
      return {
        productId: prod.id,
        quantity: item.quantity,
        unitPrice: prod.price,
        lineTotal,
        itemConditionNote: item.itemConditionNote ?? null,
      };
    });

    const total = Number(subtotal.toFixed(2));

    const order = await prisma.order.upsert({
      where: { orderNumber: orderSpec.orderNumber },
      update: {
        customerId: owner.customerId,
        orderDate: new Date(orderSpec.orderDate),
        status: orderSpec.status,
        subtotal: total,
        total,
        paymentMethod: orderSpec.paymentMethod,
        shippingAddress: owner.shippingAddress,
        notes: orderSpec.notes ?? null,
      },
      create: {
        orderNumber: orderSpec.orderNumber,
        customerId: owner.customerId,
        orderDate: new Date(orderSpec.orderDate),
        status: orderSpec.status,
        subtotal: total,
        total,
        paymentMethod: orderSpec.paymentMethod,
        shippingAddress: owner.shippingAddress,
        notes: orderSpec.notes ?? null,
      },
    });

    for (const item of resolvedItems) {
      await prisma.orderItem.upsert({
        where: {
          orderId_productId: {
            orderId: order.id,
            productId: item.productId,
          },
        },
        update: {
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          itemConditionNote: item.itemConditionNote,
        },
        create: {
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          itemConditionNote: item.itemConditionNote,
        },
      });
    }
  }

  const [customerCount, productCount, orderCount] = await Promise.all([
    prisma.customer.count(),
    prisma.product.count(),
    prisma.order.count(),
  ]);

  console.log(
    `Seed complete: ${customerCount} customers, ${productCount} products, ${orderCount} orders.`
  );
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
