import mongoose from 'mongoose';
import { AuditLog } from '../models/index.js';
import { emitStoreEvent } from './eventBus.js';

export function extractRequestContext(req) {
  if (!req) return { ipAddress: undefined, userAgent: undefined };
  const forwarded = req.headers?.['x-forwarded-for'];
  const ipAddress = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress;
  const userAgent = typeof req.get === 'function'
    ? req.get('user-agent')
    : req.headers?.['user-agent'];
  return {
    ipAddress: ipAddress ? String(ipAddress).slice(0, 100) : undefined,
    userAgent: userAgent ? String(userAgent).slice(0, 300) : undefined,
  };
}

export function logAudit({
  user = null,
  action,
  resource,
  resourceId = null,
  before = undefined,
  after = undefined,
  meta = undefined,
  req = null,
  ipAddress = undefined,
  userAgent = undefined,
}) {
  if (!action || !resource) return;
  const ctx = extractRequestContext(req);
  const resolvedUser = user ?? req?.user?._id ?? null;

  const entry = {
    user: resolvedUser,
    action: String(action),
    resource: String(resource),
    resourceId: resourceId != null ? String(resourceId) : undefined,
    details: {
      ...(before !== undefined ? { before } : {}),
      ...(after !== undefined ? { after } : {}),
      ...(meta !== undefined ? { meta } : {}),
    },
    ipAddress: ipAddress ?? ctx.ipAddress,
    userAgent: userAgent ?? ctx.userAgent,
    timestamp: new Date(),
  };

  setImmediate(() => {
    AuditLog.create(entry).catch((err) => {
      console.error('[AuditLog] Failed to persist audit entry:', err.message);
    });
    if (action !== 'ORDER_STATUS_TRANSITION') {
      emitStoreEvent({
        type: 'audit.logged',
        severity: 'info',
        title: `${entry.action} (${entry.resource})`,
        message: entry.resourceId ? `Resource #${entry.resourceId}` : 'Admin / system audit event',
        resource: entry.resource,
        resourceId: entry.resourceId || null,
        meta: { action: entry.action },
      });
    }
  });
}

export async function getAuditLogs({
  action,
  resource,
  userId,
  from,
  to,
  page = 1,
  limit = 25,
} = {}) {
  const filter = {};
  if (action) filter.action = String(action).trim();
  if (resource) filter.resource = String(resource).trim();
  if (userId && mongoose.isValidObjectId(userId)) filter.user = userId;
  if (from || to) {
    filter.timestamp = {};
    if (from) {
      const d = new Date(from);
      if (!Number.isNaN(d.getTime())) filter.timestamp.$gte = d;
    }
    if (to) {
      const d = new Date(to);
      if (!Number.isNaN(d.getTime())) filter.timestamp.$lte = d;
    }
    if (!Object.keys(filter.timestamp).length) delete filter.timestamp;
  }

  const lim = Math.min(100, Math.max(1, Number(limit) || 25));
  const pg = Math.max(1, Number(page) || 1);

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .skip((pg - 1) * lim)
      .limit(lim)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    total,
    page: pg,
    limit: lim,
    pages: Math.ceil(total / lim),
  };
}
