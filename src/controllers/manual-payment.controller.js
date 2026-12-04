import * as paymentService from '../services/payment.service.js';
import { created, ok } from '../utils/response.js';

function parsePagination(query) {
  const page = Number(query.page || 1);
  const requestedPageSize = Number(query.pageSize || 20);
  if (!Number.isInteger(page) || page < 1) {
    throw Object.assign(new Error('Nomor halaman tidak valid.'), { status: 400 });
  }
  if (!Number.isInteger(requestedPageSize) || requestedPageSize < 1) {
    throw Object.assign(new Error('Ukuran halaman tidak valid.'), { status: 400 });
  }
  return {
    page,
    pageSize: Math.min(requestedPageSize, 50),
    search: typeof query.search === 'string' ? query.search.trim().slice(0, 120) : '',
  };
}

export async function createOrder(req, res, next) {
  try {
    return created(res, await paymentService.createOrder(req.user.sub, req.body), 'Pesanan dibuat');
  } catch (error) {
    next(error);
  }
}

export async function getPaymentOptions(_req, res, next) {
  try {
    return ok(res, await paymentService.getPaymentOptions());
  } catch (error) {
    next(error);
  }
}

export async function submitTransfer(req, res, next) {
  try {
    return ok(res, await paymentService.submitTransfer(req.user.sub, req.params.id, req.body), 'Laporan pembayaran dikirim');
  } catch (error) {
    next(error);
  }
}

export async function getOrder(req, res, next) {
  try {
    return ok(res, await paymentService.getOrder(req.user.sub, req.params.id));
  } catch (error) {
    next(error);
  }
}

export async function cancelOrder(req, res, next) {
  try {
    return ok(res, await paymentService.cancelOrder(req.user.sub, req.params.id), 'Pesanan dibatalkan');
  } catch (error) {
    next(error);
  }
}

export async function getAccess(req, res, next) {
  try {
    return ok(res, await paymentService.getAccess(req.user.sub));
  } catch (error) {
    next(error);
  }
}

export async function listAdminOrders(req, res, next) {
  try {
    const statuses = new Set([
      'all',
      'pending',
      'review',
      'underpaid',
      'overpaid',
      'paid',
      'refunded',
      'expired',
      'rejected',
      'cancelled',
    ]);
    const status = req.query.status || 'all';
    if (typeof status !== 'string' || !statuses.has(status)) {
      throw Object.assign(new Error('Filter status tidak valid.'), { status: 400 });
    }
    const pagination = parsePagination(req.query);

    return ok(res, await paymentService.listAdminOrders({
      status,
      ...pagination,
    }));
  } catch (error) {
    next(error);
  }
}

export async function getAdminSummary(_req, res, next) {
  try {
    return ok(res, await paymentService.getAdminSummary());
  } catch (error) {
    next(error);
  }
}

export async function approveOrder(req, res, next) {
  try {
    return ok(res, await paymentService.approveOrder(req.params.id, req.user.sub), 'Pembayaran disetujui; paket diaktifkan');
  } catch (error) {
    next(error);
  }
}

export async function rejectOrder(req, res, next) {
  try {
    return ok(res, await paymentService.rejectOrder(req.params.id, req.user.sub, req.body), 'Pesanan ditolak');
  } catch (error) {
    next(error);
  }
}

export async function refundOrder(req, res, next) {
  try {
    return ok(res, await paymentService.refundOrder(req.params.id, req.user.sub, req.body), 'Refund dicatat');
  } catch (error) {
    next(error);
  }
}

export async function listAdminUsers(req, res, next) {
  try {
    return ok(res, await paymentService.listAdminUsers(parsePagination(req.query)));
  } catch (error) {
    next(error);
  }
}

export async function updateAdminUserRole(req, res, next) {
  try {
    return ok(res, await paymentService.updateAdminUserRole(req.params.id, req.user.sub, req.body.role), 'Role pengguna diperbarui');
  } catch (error) {
    next(error);
  }
}

export async function listAdminInvitations(req, res, next) {
  try {
    const status = req.query.status || 'all';
    if (typeof status !== 'string' || !['all', 'draft', 'published'].includes(status)) {
      throw Object.assign(new Error('Filter status undangan tidak valid.'), { status: 400 });
    }
    return ok(res, await paymentService.listAdminInvitations({
      status,
      ...parsePagination(req.query),
    }));
  } catch (error) {
    next(error);
  }
}

export async function getAdminPaymentSettings(_req, res, next) {
  try {
    return ok(res, await paymentService.getAdminPaymentSettings());
  } catch (error) {
    next(error);
  }
}

export async function updateAdminPaymentSettings(req, res, next) {
  try {
    return ok(res, await paymentService.updateAdminPaymentSettings(req.user.sub, req.body), 'Pengaturan pembayaran disimpan');
  } catch (error) {
    next(error);
  }
}

export async function createAdminResetLink(req, res, next) {
  try {
    return ok(res, await paymentService.createAdminResetLink(req.params.id), 'Tautan reset kata sandi dibuat');
  } catch (error) {
    next(error);
  }
}

export async function assignAdminUserPackage(req, res, next) {
  try {
    return ok(
      res,
      await paymentService.assignAdminUserPackage(req.params.id, req.user.sub, req.body.plan),
      'Paket pengguna diperbarui',
    );
  } catch (error) {
    next(error);
  }
}
