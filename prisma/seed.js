import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORY_COUNTS = {
  'Pernikahan': 13,
  'Ulang tahun': 10,
  'Wisuda': 10,
  'Sempro/Semhas': 10,
  'Bukber & Khitanan': 10,
  'Acara kantor': 10,
  'Aqiqah & Tasyakuran': 10,
  'Anniversary & Reuni': 10,
};

const seeds = [
  { id: 'kencana', name: 'Kencana', style: 'Royal Olive', category: 'Pernikahan', tag: 'Populer', event: 'THE WEDDING OF', names: 'Andhang & Athy', date: '31 · 05 · 2026', bg: '#7F6000', fg: '#FFFFFF' },
  { id: 'aurelia', name: 'Aurelia', style: 'Klasik', category: 'Pernikahan', tag: 'Populer', event: 'THE WEDDING OF', names: 'Nadia & Raka', date: '12 · 12 · 2026', bg: '#EFE6D3', fg: '#4A3A1E' },
  { id: 'verdant', name: 'Verdant', style: 'Botanikal', category: 'Pernikahan', tag: 'Baru', event: 'THE WEDDING OF', names: 'Salsa & Bima', date: '20 · 02 · 2027', bg: '#DDE3D3', fg: '#2F3B2A' },
  { id: 'noir', name: 'Noir', style: 'Modern', category: 'Pernikahan', tag: 'Populer', event: 'THE WEDDING OF', names: 'Tari & Dimas', date: '03 · 04 · 2027', bg: '#2A2926', fg: '#E8DCC0' },
  { id: 'blush', name: 'Blush', style: 'Romantis', category: 'Pernikahan', tag: 'Baru', event: 'THE WEDDING OF', names: 'Maya & Ardi', date: '15 · 05 · 2027', bg: '#F2DDD6', fg: '#5A3029' },
  { id: 'sage', name: 'Sage', style: 'Minimalis', category: 'Pernikahan', tag: 'Pilihan', event: 'THE WEDDING OF', names: 'Lia & Fajar', date: '10 · 07 · 2027', bg: '#E6EADF', fg: '#33402D' },
  { id: 'gala', name: 'Gala', style: 'Elegan', category: 'Ulang tahun', tag: 'Populer', event: 'HAPPY BIRTHDAY', names: 'Sinta 30', date: '08 · 03 · 2027', bg: '#F2DDD6', fg: '#5A3029' },
  { id: 'toga', name: 'Toga', style: 'Klasik', category: 'Wisuda', tag: 'Pilihan', event: 'GRADUATION', names: 'Bima, S.T.', date: '14 · 08 · 2027', bg: '#DCE6EA', fg: '#243B47' },
  { id: 'sidang', name: 'Sidang', style: 'Formal', category: 'Sempro/Semhas', tag: 'Akademik', event: 'SEMPRO / SEMHAS', names: 'Rani Putri', date: '18 · 06 · 2027', bg: '#E9E6E0', fg: '#2A2926' },
  { id: 'iftar', name: 'Iftar', style: 'Hangat', category: 'Bukber & Khitanan', tag: 'Hangat', event: 'BUKA PUASA BERSAMA', names: 'Bukber Alumni', date: '22 · 03 · 2027', bg: '#EADFC8', fg: '#4A3A1E' },
  { id: 'tirta', name: 'Tirta', style: 'Ceria', category: 'Bukber & Khitanan', tag: 'Ceria', event: 'UNDANGAN KHITANAN', names: 'Aksa', date: '24 · 01 · 2027', bg: '#DCE6EA', fg: '#243B47' },
  { id: 'forum', name: 'Forum', style: 'Formal', category: 'Acara kantor', tag: 'Profesional', event: 'ANNUAL GATHERING', names: 'Pride Summit', date: '12 · 09 · 2027', bg: '#E9E6E0', fg: '#2A2926' },
  { id: 'aqiqah-1', name: 'Cahaya', style: 'Hangat', category: 'Aqiqah & Tasyakuran', tag: 'Baru', event: 'AQIQAH & TASYAKURAN', names: 'Aksa Zahran', date: '05 · 04 · 2027', bg: '#FBF1DC', fg: '#66502D' },
  { id: 'anniv-1', name: 'Memoria', style: 'Klasik', category: 'Anniversary & Reuni', tag: 'Pilihan', event: 'ANNIVERSARY', names: '5 Tahun Bersama', date: '14 · 10 · 2027', bg: '#E8E0EE', fg: '#49364F' },
  // Template legacy agar kompatibel dengan undangan lama bila ada
  { id: 'salam', name: 'Salam', style: 'Fleksibel', category: 'Ucapan custom', tag: 'Custom', event: 'UCAPAN', names: 'Momen Spesial', date: '20 · 06 · 2027', bg: '#FBF8F2', fg: '#2A2926' },
];

const styles = [
  ['Luna', '#F2DDD6', '#5A3029'],
  ['Arunika', '#EADFC8', '#4A3A1E'],
  ['Senja', '#E6EADF', '#33402D'],
  ['Velvet', '#2A2926', '#E8DCC0'],
  ['Bloom', '#F4E8DF', '#67443A'],
  ['Aster', '#DCE6EA', '#243B47'],
  ['Nara', '#FBF1DC', '#66502D'],
  ['Elara', '#E8E0EE', '#49364F'],
  ['Kirana', '#E1E9DF', '#304532'],
  ['Mori', '#E9E6E0', '#2A2926'],
  ['Sora', '#DDE8EC', '#27424A'],
  ['Rumi', '#F1E2D1', '#634A31'],
];

const meta = {
  'Pernikahan': ['THE WEDDING OF', 'Nadia & Raka'],
  'Ulang tahun': ['HAPPY BIRTHDAY', 'Sinta 25'],
  'Wisuda': ['GRADUATION', 'Bima, S.T.'],
  'Sempro/Semhas': ['SEMPRO / SEMHAS', 'Rani Putri'],
  'Bukber & Khitanan': ['UNDANGAN ACARA', 'Keluarga Besar'],
  'Acara kantor': ['CORPORATE EVENT', 'Annual Gathering'],
  'Aqiqah & Tasyakuran': ['AQIQAH & TASYAKURAN', 'Buah Hati Kami'],
  'Anniversary & Reuni': ['ANNIVERSARY', 'Momen Berharga'],
};

const categoryKeys = Object.keys(CATEGORY_COUNTS);
const generated = categoryKeys.flatMap((cat) => {
  const base = seeds.filter((t) => t.category === cat);
  const items = [...base];
  for (let i = items.length; i < CATEGORY_COUNTS[cat]; i += 1) {
    const [name, bg, fg] = styles[(i + categoryKeys.indexOf(cat) * 2) % styles.length];
    const [event, names] = meta[cat] || ['SPECIAL EVENT', 'Tamu Undangan'];
    items.push({
      id: `${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}`,
      name,
      style: ['Minimalis', 'Modern', 'Elegan', 'Botanikal', 'Klasik'][i % 5],
      category: cat,
      tag: i === 0 ? 'Pilihan' : 'Bisa diedit',
      event,
      names,
      date: '20 · 06 · 2027',
      bg,
      fg,
    });
  }
  return items;
});

const allTemplates = [...generated, seeds.find((t) => t.id === 'salam')].filter(Boolean);

async function main() {
  for (const t of allTemplates) {
    await prisma.template.upsert({ where: { id: t.id }, update: t, create: t });
  }
  console.log(`Seed ${allTemplates.length} template selesai`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
