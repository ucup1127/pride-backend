import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { getPlan } from '../config/plans.js';
import { findActivePackageOrder } from './package-access.service.js';
import { sendWhatsappMessage } from './whatsapp.service.js';

const error = (message, status) => Object.assign(new Error(message), { status });
const PENDING_STATUSES = ['pending', 'review', 'underpaid', 'overpaid'];

function envFallbackConfig() {
  const bankValid = Boolean(
    env.PAYMENT_BANK_NAME
    && env.PAYMENT_BANK_ACCOUNT_NUMBER
    && env.PAYMENT_BANK_ACCOUNT_NUMBER !== '0000000000'
    && env.PAYMENT_BANK_ACCOUNT_HOLDER,
  );
  const qrisValid = Boolean(env.PAYMENT_QRIS_IMAGE_URL);
  const ewalletValid = Boolean(
    env.PAYMENT_EWALLET_NAME
    && env.PAYMENT_EWALLET_NUMBER
    && env.PAYMENT_EWALLET_ACCOUNT_HOLDER,
  );

  return {
    id: 'default',
    bankEnabled: bankValid,
    bankName: env.PAYMENT_BANK_NAME || '',
    bankAccountNumber: env.PAYMENT_BANK_ACCOUNT_NUMBER || '',
    bankAccountHolder: env.PAYMENT_BANK_ACCOUNT_HOLDER || '',
    qrisEnabled: qrisValid,
    qrisLabel: env.PAYMENT_QRIS_LABEL || 'QRIS',
    qrisMerchantName: env.PAYMENT_QRIS_MERCHANT_NAME || '',
    qrisImageUrl: env.PAYMENT_QRIS_IMAGE_URL || '',
    ewalletEnabled: ewalletValid,
    ewalletName: env.PAYMENT_EWALLET_NAME || '',
    ewalletNumber: env.PAYMENT_EWALLET_NUMBER || '',
    ewalletAccountHolder: env.PAYMENT_EWALLET_ACCOUNT_HOLDER || '',
    updatedBy: null,
    updatedAt: null,
    source: 'env',
  };
}

async function resolvePaymentConfig() {
  const stored = await prisma.paymentSetting.findUnique({ where: { id: 'default' } });
  if (stored) {
    return { ...stored, source: 'database' };
  }
  return envFallbackConfig();
}

function formatInstruction(method, cfg) {
  if (method === 'bank_transfer') {
    if (!cfg.bankEnabled || !cfg.bankName || !cfg.bankAccountNumber || !cfg.bankAccountHolder) {
      return null;
    }
    return {
      method: 'bank_transfer',
      provider: cfg.bankName,
      accountNumber: cfg.bankAccountNumber,
      accountHolder: cfg.bankAccountHolder,
    };
  }

  if (method === 'qris') {
    if (!cfg.qrisEnabled || !cfg.qrisImageUrl) {
      return null;
    }
    return {
      method: 'qris',
      provider: cfg.qrisLabel || 'QRIS',
      merchantName: cfg.qrisMerchantName || 'Pride Studio',
      qrisImageUrl: cfg.qrisImageUrl,
    };
  }

  if (method === 'ewallet') {
    if (!cfg.ewalletEnabled || !cfg.ewalletName || !cfg.ewalletNumber || !cfg.ewalletAccountHolder) {
      return null;
    }
    return {
      method: 'ewallet',
      provider: cfg.ewalletName,
      accountNumber: cfg.ewalletNumber,
      accountHolder: cfg.ewalletAccountHolder,
    };
  }

  return null;
}

export async function getPaymentOptions() {
  const cfg = await resolvePaymentConfig();
  return [
    formatInstruction('bank_transfer', cfg),
    formatInstruction('qris', cfg),
    formatInstruction('ewallet', cfg),
  ].filter(Boolean);
}

function publicOrder(order) {
  return {
    id: order.id,
    plan: order.plan,
    amount: order.amount,
    paymentMethod: order.paymentMethod,
    contactPhone: order.contactPhone,
    status: order.status,
    expiresAt: order.expiresAt,
    transferAmount: order.transferAmount,
    transferSenderName: order.transferSenderName,
    transferReference: order.transferReference,
    transferDate: order.transferDate,
    transferProofUrl: order.transferProofUrl,
    refundAmount: order.refundAmount,
    adminFee: order.adminFee,
    reviewNote: order.reviewNote,
    paidAt: order.paidAt,
    reviewedAt: order.reviewedAt,
    reviewedBy: order.reviewedBy,
    createdAt: order.createdAt,
  };
}

export async function createOrder(userId, { plan: planId, paymentMethod, phone }) {
  const plan = getPlan(planId);
  if (!plan) throw error('Paket tidak dikenal', 400);

  const cfg = await resolvePaymentConfig();
  const instructions = formatInstruction(paymentMethod, cfg);
  if (!instructions) {
    throw error('Metode pembayaran yang dipilih belum diaktifkan atau belum dikonfigurasi oleh admin.', 400);
  }

  const [activeOrder, unresolvedOrder] = await Promise.all([
    findActivePackageOrder(userId),
    prisma.order.findFirst({
      where: { userId, status: { in: PENDING_STATUSES } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  if (activeOrder) {
    throw error('Paket aktif sudah tersedia di akun ini. Hubungi admin untuk perubahan paket.', 409);
  }
  if (unresolvedOrder && unresolvedOrder.expiresAt > new Date()) {
    throw error('Selesaikan atau tunggu pesanan sebelumnya kedaluwarsa sebelum membuat pesanan baru.', 409);
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const order = await prisma.order.create({
    data: {
      userId,
      plan: plan.id,
      amount: plan.amount,
      paymentMethod,
      contactPhone: phone,
      status: 'pending',
      expiresAt,
    },
  });

  return { order: publicOrder(order), instructions };
}

export async function submitTransfer(userId, orderId, details) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (order.userId !== userId) throw error('Akses ditolak', 403);
  if (order.status !== 'pending' && order.status !== 'expired') {
    throw error('Pesanan ini sudah dilaporkan atau telah diproses.', 409);
  }

  const transferDate = new Date(details.transferDate);
  if (Number.isNaN(transferDate.getTime())) throw error('Tanggal transfer tidak valid', 400);
  if (transferDate > new Date()) throw error('Tanggal transfer tidak boleh di masa depan', 400);
  if (order.expiresAt && transferDate > order.expiresAt) {
    throw error('Waktu pembayaran melewati batas 24 jam pesanan. Buat pesanan baru.', 400);
  }

  const status = details.amount < order.amount
    ? 'underpaid'
    : details.amount > order.amount
      ? 'overpaid'
      : 'review';

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      status,
      transferAmount: details.amount,
      transferSenderName: details.senderName,
      transferReference: details.reference,
      transferDate,
      ...(details.proofImageUrl ? { transferProofUrl: details.proofImageUrl } : {}),
    },
  });

  return publicOrder(updated);
}

export async function getOrder(userId, orderId) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (order.userId !== userId) throw error('Akses ditolak', 403);

  const cfg = await resolvePaymentConfig();
  if (order.status === 'pending' && (!order.expiresAt || order.expiresAt <= new Date())) {
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: 'expired' },
    });
    return {
      order: publicOrder(updated),
      instructions: formatInstruction(updated.paymentMethod, cfg),
    };
  }
  return {
    order: publicOrder(order),
    instructions: formatInstruction(order.paymentMethod, cfg),
  };
}

export async function cancelOrder(userId, orderId) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (order.userId !== userId) throw error('Akses ditolak', 403);
  if (order.status !== 'pending') {
    throw error('Hanya pesanan yang masih menunggu pembayaran yang dapat dibatalkan.', 409);
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: 'cancelled' },
  });
  return publicOrder(updated);
}

export async function getAccess(userId) {
  const order = await findActivePackageOrder(userId);
  if (!order) return { active: false, package: null, invitationCount: 0 };

  const plan = getPlan(order.plan);
  const invitationCount = order.publishedCount;
  return {
    active: true,
    package: {
      id: plan.id,
      name: plan.name,
      amount: plan.amount,
      invitationLimit: plan.invitationLimit,
      galleryLimit: plan.galleryLimit,
      expiresAt: order.expiresAt,
    },
    invitationCount,
    remainingInvitations: Math.max(0, plan.invitationLimit - invitationCount),
  };
}

export async function listAdminOrders({ status, search, page, pageSize, light = false }) {
  const where = status && status !== 'all' ? { status } : {};
  if (search) {
    where.OR = [
      { id: { contains: search, mode: 'insensitive' } },
      { contactPhone: { contains: search, mode: 'insensitive' } },
      { transferSenderName: { contains: search, mode: 'insensitive' } },
      { transferReference: { contains: search, mode: 'insensitive' } },
      {
        user: {
          is: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  const orderSelect = light
    ? {
        id: true,
        plan: true,
        amount: true,
        paymentMethod: true,
        contactPhone: true,
        status: true,
        expiresAt: true,
        transferAmount: true,
        transferSenderName: true,
        transferReference: true,
        transferDate: true,
        refundAmount: true,
        adminFee: true,
        reviewNote: true,
        paidAt: true,
        reviewedAt: true,
        reviewedBy: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      }
    : undefined;

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      ...(orderSelect
        ? { select: orderSelect }
        : { include: { user: { select: { id: true, name: true, email: true } } } }),
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where }),
  ]);
  return {
    orders: orders.map((order) => ({
      ...publicOrder(order),
      user: order.user,
    })),
    total,
    page,
    pageSize,
  };
}

export async function getAdminSummary() {
  const now = new Date();
  const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const [
    activePackages,
    users,
    totalInvitations,
    publishedInvitations,
    refunds,
    groupedStatuses,
    groupedPlans,
    paymentOptions,
    recentWindowOrders,
  ] = await Promise.all([
    prisma.order.count({
      where: {
        status: 'paid',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    }),
    prisma.user.count(),
    prisma.undangan.count(),
    prisma.undangan.count({ where: { status: 'published' } }),
    prisma.order.aggregate({ where: { status: 'refunded' }, _sum: { refundAmount: true } }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.order.groupBy({
      by: ['plan'],
      where: { status: 'paid' },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    getPaymentOptions(),
    prisma.order.findMany({
      where: { createdAt: { gte: sixMonthsStart } },
      select: { amount: true, status: true, createdAt: true },
    }),
  ]);

  const statusCounts = Object.fromEntries(
    groupedStatuses.map((item) => [item.status, item._count._all]),
  );
  const totalOrders = groupedStatuses.reduce((sum, item) => sum + item._count._all, 0);
  const pendingOrders = statusCounts.pending || 0;
  const pendingReviews = (statusCounts.review || 0) + (statusCounts.underpaid || 0) + (statusCounts.overpaid || 0);
  const paidOrders = statusCounts.paid || 0;
  const refundedOrders = statusCounts.refunded || 0;
  const grossRevenue = groupedPlans.reduce((sum, item) => sum + (item._sum.amount || 0), 0);
  const refundTotal = refunds._sum.refundAmount || 0;

  const monthBuckets = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('id-ID', { month: 'short' });
    monthBuckets.push({ key, label, paidRevenue: 0, pendingAmount: 0, paidCount: 0, pendingCount: 0 });
  }
  const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));
  for (const row of recentWindowOrders) {
    const d = new Date(row.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    if (row.status === 'paid') {
      bucket.paidRevenue += row.amount || 0;
      bucket.paidCount += 1;
    } else if (PENDING_STATUSES.includes(row.status)) {
      bucket.pendingAmount += row.amount || 0;
      bucket.pendingCount += 1;
    }
  }

  return {
    totalOrders,
    pendingOrders,
    pendingReviews,
    paidOrders,
    activePackages,
    refundedOrders,
    users,
    totalInvitations,
    publishedInvitations,
    grossRevenue,
    refundTotal,
    netRevenue: grossRevenue - refundTotal,
    paymentConfigured: paymentOptions.length > 0,
    activePaymentMethods: paymentOptions.map((item) => item.method),
    monthlySeries: monthBuckets,
    statusCounts,
    planBreakdown: groupedPlans
      .filter((item) => Boolean(item.plan))
      .map((item) => ({
        plan: item.plan,
        count: item._count._all,
        revenue: item._sum.amount || 0,
      })),
  };
}

export async function approveOrder(orderId, adminId) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (order.status !== 'review' || order.transferAmount !== order.amount) {
    throw error('Hanya pembayaran dengan nominal tepat yang dapat disetujui.', 409);
  }

  const approval = await prisma.order.updateMany({
    where: { id: orderId, status: 'review', transferAmount: order.amount },
    data: {
      status: 'paid',
      paidAt: new Date(),
      reviewedAt: new Date(),
      reviewedBy: adminId,
      expiresAt: null,
    },
  });
  if (approval.count !== 1) throw error('Pesanan sudah diproses admin lain.', 409);
  const updated = await prisma.order.findUnique({ where: { id: orderId } });

  if (updated.contactPhone) {
    await sendWhatsappMessage(
      updated.contactPhone,
      `Pembayaran Pride untuk paket ${getPlan(updated.plan).name} telah diverifikasi. Paket aktif. Buka dashboard: ${env.CORS_ORIGIN.split(',')[0].trim().replace(/\/+$/, '')}/dashboard`,
    );
  }
  return publicOrder(updated);
}

export async function rejectOrder(orderId, adminId, { note }) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (!PENDING_STATUSES.includes(order.status)) {
    throw error('Pesanan yang sudah selesai tidak dapat ditolak.', 409);
  }

  const rejection = await prisma.order.updateMany({
    where: { id: orderId, status: order.status },
    data: {
      status: 'rejected',
      reviewNote: note,
      reviewedAt: new Date(),
      reviewedBy: adminId,
    },
  });
  if (rejection.count !== 1) throw error('Pesanan sudah diproses admin lain.', 409);
  const updated = await prisma.order.findUnique({ where: { id: orderId } });

  if (updated.contactPhone) {
    await sendWhatsappMessage(
      updated.contactPhone,
      `Pembayaran Pride untuk pesanan ${updated.id} belum dapat diverifikasi. Catatan admin: ${note}`,
    );
  }
  return publicOrder(updated);
}

export async function refundOrder(orderId, adminId, { refundAmount, adminFee, note }) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw error('Pesanan tidak ditemukan', 404);
  if (!['review', 'underpaid', 'overpaid'].includes(order.status) || order.transferAmount === null) {
    throw error('Refund hanya dapat dicatat untuk pembayaran yang sedang ditinjau.', 409);
  }
  if (refundAmount + adminFee !== order.transferAmount) {
    throw error('Nominal refund dan biaya admin harus sama dengan jumlah pembayaran yang diterima.', 400);
  }

  const refund = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: order.status,
      transferAmount: order.transferAmount,
    },
    data: {
      status: 'refunded',
      refundAmount,
      adminFee,
      reviewNote: note,
      reviewedAt: new Date(),
      reviewedBy: adminId,
    },
  });
  if (refund.count !== 1) throw error('Pesanan sudah diproses admin lain.', 409);
  const updated = await prisma.order.findUnique({ where: { id: orderId } });

  if (updated.contactPhone) {
    await sendWhatsappMessage(
      updated.contactPhone,
      `Pembayaran Pride untuk pesanan ${updated.id} belum dapat diproses. Paket tidak diaktifkan. Refund yang dicatat admin: Rp${refundAmount.toLocaleString('id-ID')}; biaya admin: Rp${adminFee.toLocaleString('id-ID')}. Catatan: ${note}`,
    );
  }
  return publicOrder(updated);
}

export async function listAdminUsers({ search, page, pageSize }) {
  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};

  const now = new Date();
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { orders: true, undangan: true } },
        orders: {
          where: {
            status: 'paid',
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: { paidAt: 'desc' },
          take: 1,
          select: { id: true, plan: true, paidAt: true, expiresAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      orderCount: user._count.orders,
      invitationCount: user._count.undangan,
      activeOrder: user.orders[0] || null,
    })),
    total,
    page,
    pageSize,
  };
}

export async function updateAdminUserRole(targetUserId, adminId, role) {
  if (targetUserId === adminId) {
    throw error('Tidak dapat mengubah role akun admin yang sedang Anda gunakan.', 400);
  }
  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) throw error('Pengguna tidak ditemukan', 404);

  return prisma.user.update({
    where: { id: targetUserId },
    data: { role },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
}

export async function listAdminInvitations({ search, status, page, pageSize }) {
  const where = {};
  if (status && status !== 'all') where.status = status;
  if (search) {
    where.OR = [
      { judul: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
      { user: { is: { email: { contains: search, mode: 'insensitive' } } } },
      { user: { is: { name: { contains: search, mode: 'insensitive' } } } },
    ];
  }

  const [invitations, total] = await prisma.$transaction([
    prisma.undangan.findMany({
      where,
      select: {
        id: true,
        judul: true,
        slug: true,
        status: true,
        isPublic: true,
        publishedAt: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
        template: { select: { id: true, name: true, category: true } },
        _count: { select: { guests: true, rsvp: true, wishes: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.undangan.count({ where }),
  ]);

  return { invitations, total, page, pageSize };
}

export async function getAdminPaymentSettings() {
  return resolvePaymentConfig();
}

export async function updateAdminPaymentSettings(adminId, data) {
  const saved = await prisma.paymentSetting.upsert({
    where: { id: 'default' },
    update: {
      bankEnabled: data.bankEnabled,
      bankName: data.bankName,
      bankAccountNumber: data.bankAccountNumber,
      bankAccountHolder: data.bankAccountHolder,
      qrisEnabled: data.qrisEnabled,
      qrisLabel: data.qrisLabel || 'QRIS',
      qrisMerchantName: data.qrisMerchantName,
      qrisImageUrl: data.qrisImageUrl,
      ewalletEnabled: data.ewalletEnabled,
      ewalletName: data.ewalletName,
      ewalletNumber: data.ewalletNumber,
      ewalletAccountHolder: data.ewalletAccountHolder,
      updatedBy: adminId,
    },
    create: {
      id: 'default',
      bankEnabled: data.bankEnabled,
      bankName: data.bankName,
      bankAccountNumber: data.bankAccountNumber,
      bankAccountHolder: data.bankAccountHolder,
      qrisEnabled: data.qrisEnabled,
      qrisLabel: data.qrisLabel || 'QRIS',
      qrisMerchantName: data.qrisMerchantName,
      qrisImageUrl: data.qrisImageUrl,
      ewalletEnabled: data.ewalletEnabled,
      ewalletName: data.ewalletName,
      ewalletNumber: data.ewalletNumber,
      ewalletAccountHolder: data.ewalletAccountHolder,
      updatedBy: adminId,
    },
  });

  return { ...saved, source: 'database' };
}

export async function createAdminResetLink(targetUserId) {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, name: true },
  });
  if (!user) throw error('Pengguna tidak ditemukan', 404);

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({
      where: {
        userId: user.id,
        OR: [{ usedAt: { not: null } }, { expiresAt: { lte: new Date() } }],
      },
    }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    }),
  ]);

  const frontendOrigin = (env.APP_URL || env.CORS_ORIGIN.split(',')[0] || 'http://localhost:5173')
    .trim()
    .replace(/\/+$/, '');
  const resetUrl = `${frontendOrigin}/reset-sandi?token=${encodeURIComponent(rawToken)}`;

  return {
    email: user.email,
    resetUrl,
    expiresAt,
  };
}

export async function assignAdminUserPackage(targetUserId, adminId, planId) {
  const plan = getPlan(planId);
  if (!plan) throw error('Paket tidak dikenal', 400);

  const user = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!user) throw error('Pengguna tidak ditemukan', 404);

  const activeOrder = await findActivePackageOrder(targetUserId);
  if (activeOrder) {
    const updated = await prisma.order.update({
      where: { id: activeOrder.id },
      data: {
        plan: plan.id,
        amount: plan.amount,
        reviewedAt: new Date(),
        reviewedBy: adminId,
        reviewNote: `Paket diperbarui admin ke ${plan.name}`,
        ...(plan.durationDays === null ? { expiresAt: null } : {}),
      },
    });
    return publicOrder(updated);
  }

  const created = await prisma.order.create({
    data: {
      userId: targetUserId,
      plan: plan.id,
      amount: plan.amount,
      paymentMethod: 'admin_manual',
      status: 'paid',
      paidAt: new Date(),
      reviewedAt: new Date(),
      reviewedBy: adminId,
      reviewNote: `Diaktifkan langsung oleh admin (${plan.name})`,
    },
  });
  return publicOrder(created);
}
