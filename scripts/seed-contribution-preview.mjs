import { PrismaClient } from '@prisma/client';
import { createPrismaAdapter } from '../src/lib/prisma-adapter.mjs';
const url = process.env.BOOK_CONTRIBUTION_TEST_DATABASE_URL;
if (url !== 'postgresql://postgres@127.0.0.1:55443/contributions_test') throw Error('Dedicated local contribution database required');
const db = new PrismaClient({ adapter: createPrismaAdapter(url) });
try {
  for (let i = 1; i <= 24; i++) {
    const id = `contribution-preview-${i}`;
    await db.bookInventoryItem.upsert({ where: { id }, update: {}, create: {
      id, sku: id, slug: id, title: i === 1 ? 'A new chapter' : `Stories to share ${i}`,
      titleAr: i === 1 ? 'فصل جديد' : `قصص للمشاركة ${i}`, author: 'Phoenix Library', authorAr: 'مكتبة فينيكس',
      descriptionEn: 'A book ready for its next reader. Explore the Phoenix collection and give a story a new home.',
      descriptionAr: 'كتاب ينتظر قارئه التالي. اكتشف مجموعة فينيكس وامنح قصةً بيتًا جديدًا.',
      category: 'FICTION', categories: ['FICTION'], language: 'ENGLISH', condition: 'GOOD', priceCents: 500,
      stockQuantity: 100, isPublished: true, status: 'AVAILABLE',
      editions: { create: { id: `${id}-edition`, label: 'Paperback', stockQuantity: 100 } },
    } });
  }
  await db.ebook.upsert({ where: { slug: 'manal-366-days' }, update: {}, create: { slug: 'manal-366-days', titleEn: '366 Mistakes That Lead to Business Failure', titleAr: '٣٦٦ خطأ يؤدي إلى فشل الأعمال', author: 'Dr. Manal Hassoun', priceCents: 999, published: false } });
  await db.user.upsert({ where: { email: 'contribution-admin@example.invalid' }, update: {}, create: { id: 'contribution-preview-admin', email: 'contribution-admin@example.invalid', name: 'Local review', password: 'unused-local-fixture', role: 'ADMIN' } });
  await db.bookWhishSettings.upsert({ where: { id: 'checkout-payment-methods' }, update: {}, create: { id: 'checkout-payment-methods', updatedBy: 'local-preview', config: { CASH: true, WHISH: false, BANK_AUDI: false } } });
  console.log('Local preview seeded: 24 books, $9.99 ebook and local review account. No external services configured.');
} finally { await db.$disconnect(); }
