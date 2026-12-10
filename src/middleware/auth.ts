// src/middleware/auth.ts
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import { db } from '../db/index.ts';
import { tblCpo, tblMember } from '../db/schema.ts';

export interface AuthUserContext {
  role: 'member' | 'cpo' | 'admin';
  id: number;
  email: string;
  name: string;
  authProvider: 'firebase' | 'evhub';
}

export interface AuthRequest extends Request {
  authUser?: AuthUserContext;
}

const OWNER_ADMIN_EMAIL = 'parmarkrish761@gmail.com';

async function resolveAuthUser(token: string): Promise<AuthUserContext | null> {
  // 1. Check EV Hub signed session token
  if (token.startsWith('evh.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;

    if (payload.role === 'cpo') {
      const rows = await db
        .select()
        .from(tblCpo)
        .where(eq(tblCpo.cpoId, payload.id))
        .limit(1);
      const cpo = rows[0];
      if (!cpo || cpo.accountStatus !== 'active') return null;
      return {
        role: 'cpo',
        id: cpo.cpoId,
        email: cpo.email,
        name: cpo.ownerName,
        authProvider: 'evhub',
      };
    }

    const rows = await db
      .select()
      .from(tblMember)
      .where(eq(tblMember.memberId, payload.id))
      .limit(1);
    const member = rows[0];
    if (!member || member.accountStatus !== 'active') return null;
    const effectiveRole = member.role === 'admin' ? 'admin' : 'member';
    return {
      role: effectiveRole,
      id: member.memberId,
      email: member.email,
      name: member.fullName,
      authProvider: 'evhub',
    };
  }

  // 2. Cryptographically verify Firebase Auth Google ID token
  const decoded = await adminAuth.verifyIdToken(token);
  const email = (decoded.email ?? '').toLowerCase();
  if (!email) return null;

  // Check if linked CPO exists
  const existingCpo = await db
    .select()
    .from(tblCpo)
    .where(eq(tblCpo.email, email))
    .limit(1);
  if (existingCpo[0]) {
    if (existingCpo[0].accountStatus !== 'active') return null;
    return {
      role: 'cpo',
      id: existingCpo[0].cpoId,
      email: existingCpo[0].email,
      name: existingCpo[0].ownerName,
      authProvider: 'firebase',
    };
  }

  // Check or atomically upsert Member (grant admin role to workspace owner email)
  const existingMember = await db
    .select()
    .from(tblMember)
    .where(eq(tblMember.email, email))
    .limit(1);

  if (existingMember[0]) {
    if (existingMember[0].accountStatus !== 'active') return null;
    if (!existingMember[0].firebaseUid) {
      await db
        .update(tblMember)
        .set({ firebaseUid: decoded.uid })
        .where(eq(tblMember.memberId, existingMember[0].memberId));
    }
    const effectiveRole =
      existingMember[0].role === 'admin' || email === OWNER_ADMIN_EMAIL ? 'admin' : 'member';
    return {
      role: effectiveRole,
      id: existingMember[0].memberId,
      email: existingMember[0].email,
      name: existingMember[0].fullName,
      authProvider: 'firebase',
    };
  }

  const displayName = (decoded.name ?? email.split('@')[0] ?? 'EV Member').slice(0, 50);
  const uniquePhone = `+91${Math.floor(7000000000 + Math.random() * 2999999999)}`;
  const isOwnerAdmin = email === OWNER_ADMIN_EMAIL;
  const inserted = await db
    .insert(tblMember)
    .values({
      firebaseUid: decoded.uid,
      role: isOwnerAdmin ? 'admin' : 'member',
      fullName: displayName,
      email,
      phoneNo: uniquePhone,
      password: 'firebase-oauth-managed',
      address: 'Navrangpura, Ahmedabad',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pincode: '380009',
      securityQuestion: 'What is your favorite EV brand?',
      securityAnswer: 'firebase-oauth-managed',
      accountStatus: 'active',
      profilePhotoDocUrl: decoded.picture ? decoded.picture.slice(0, 255) : null,
    })
    .onConflictDoUpdate({
      target: tblMember.email,
      set: { firebaseUid: decoded.uid },
    })
    .returning();

  const created = inserted[0];
  return {
    role: created.role === 'admin' ? 'admin' : 'member',
    id: created.memberId,
    email: created.email,
    name: created.fullName,
    authProvider: 'firebase',
  };
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const resolved = await resolveAuthUser(token);
        if (resolved) req.authUser = resolved;
      } catch {
        // Ignore invalid optional token
      }
    }
  }
  next();
};

export const requireAuth = (allowedRoles?: Array<'member' | 'cpo' | 'admin'>) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const resolved = await resolveAuthUser(token);
      if (!resolved) {
        res.status(401).json({ error: 'Session invalid, expired, or account deactivated.' });
        return;
      }
      if (allowedRoles && !allowedRoles.includes(resolved.role)) {
        res.status(403).json({ error: 'You do not have permission to perform this action.' });
        return;
      }
      req.authUser = resolved;
      next();
    } catch (error) {
      console.error('Auth verification failed:', error);
      res.status(401).json({ error: 'Invalid authentication token.' });
    }
  };
};
