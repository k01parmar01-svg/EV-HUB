// src/server/authRoutes.ts
import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { tblCpo, tblMember } from '../db/schema.ts';
import { hashSecret, signSessionToken, verifySecret } from '../lib/security.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  sanitizeImageUrl,
  validateIdProof,
  validatePhoneNo,
  validatePincode,
} from '../utils/evLogic.ts';

export const authRouter = Router();

function sanitizeMember(m: typeof tblMember.$inferSelect) {
  return {
    role: m.role === 'admin' ? ('admin' as const) : ('member' as const),
    id: m.memberId,
    memberId: m.memberId,
    fullName: m.fullName,
    email: m.email,
    phoneNo: m.phoneNo,
    address: m.address,
    city: m.city,
    state: m.state,
    pincode: m.pincode,
    securityQuestion: m.securityQuestion,
    accountStatus: m.accountStatus,
    deactivationReason: m.deactivationReason,
    registeredOn: m.registeredOn,
    updatedOn: m.updatedOn,
    profilePhotoDocUrl: m.profilePhotoDocUrl,
  };
}

function sanitizeCpo(c: typeof tblCpo.$inferSelect) {
  return {
    role: 'cpo' as const,
    id: c.cpoId,
    cpoId: c.cpoId,
    fullName: c.ownerName,
    ownerName: c.ownerName,
    email: c.email,
    phoneNo: c.phoneNo,
    address: c.address,
    city: c.city,
    state: c.state,
    pincode: c.pincode,
    idProofType: c.idProofType,
    idProofNum: c.idProofNum,
    idProofDoc: c.idProofDoc,
    securityQuestion: c.securityQuestion,
    accountStatus: c.accountStatus,
    deactivationReason: c.deactivationReason,
    registeredOn: c.registeredOn,
    updatedOn: c.updatedOn,
  };
}

// Current session user profile
authRouter.get('/me', requireAuth(), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    if (authUser.role === 'cpo') {
      const rows = await db
        .select()
        .from(tblCpo)
        .where(eq(tblCpo.cpoId, authUser.id))
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: 'CPO account not found.' });
        return;
      }
      res.json({ user: sanitizeCpo(rows[0]) });
      return;
    }

    const rows = await db
      .select()
      .from(tblMember)
      .where(eq(tblMember.memberId, authUser.id))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }
    res.json({ user: sanitizeMember(rows[0]) });
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

// Admin bootstrap status (supports env ADMIN_PASSCODE or first-run claim)
authRouter.get('/admin/status', async (_req, res) => {
  try {
    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
    const admins = await db
      .select({ memberId: tblMember.memberId, email: tblMember.email })
      .from(tblMember)
      .where(eq(tblMember.role, 'admin'))
      .limit(1);
    res.json({
      envConfigured: Boolean(envPasscode && envPasscode.length > 0),
      adminClaimed: admins.length > 0,
    });
  } catch (error) {
    console.error('GET /api/auth/admin/status error:', error);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

// One-time first-run Admin setup/claim (locked once claimed or when ADMIN_PASSCODE is set)
authRouter.post('/admin/claim', async (req, res) => {
  try {
    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
    if (envPasscode && envPasscode.length > 0) {
      res.status(403).json({
        error: 'Admin passcode is managed by server environment configuration.',
      });
      return;
    }

    const existingAdmin = await db
      .select({ memberId: tblMember.memberId })
      .from(tblMember)
      .where(eq(tblMember.role, 'admin'))
      .limit(1);
    if (existingAdmin.length > 0) {
      res.status(409).json({
        error: 'An Admin account has already been configured. Please sign in instead.',
      });
      return;
    }

    const fullName = String(req.body?.fullName ?? 'EV Hub Administrator').trim().slice(0, 50);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 50);
    const password = String(req.body?.password ?? '');

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    const inserted = await db
      .insert(tblMember)
      .values({
        role: 'admin',
        fullName: fullName || 'EV Hub Administrator',
        email,
        phoneNo: '+919213503304',
        password: hashSecret(password),
        address: 'SHOP-414, Rudra Business Park, Mahadevnagar Tekra, Vastral',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '382418',
        securityQuestion: 'Partner company name?',
        securityAnswer: hashSecret('garagewale'),
        accountStatus: 'active',
      })
      .returning();

    const admin = inserted[0];
    const token = signSessionToken({
      role: 'admin',
      id: admin.memberId,
      email: admin.email,
      name: admin.fullName,
    });

    res.status(201).json({ token, user: sanitizeMember(admin) });
  } catch (error) {
    console.error('POST /api/auth/admin/claim error:', error);
    res.status(500).json({ error: 'Unable to set up admin account. Email may already exist.' });
  }
});

// Admin Sign In (verifies env ADMIN_PASSCODE override or stored admin password hash)
authRouter.post('/admin/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }

    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
    if (envPasscode && envPasscode.length > 0) {
      if (password !== envPasscode) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      // Ensure an admin row exists for audit links
      let admins = await db
        .select()
        .from(tblMember)
        .where(eq(tblMember.role, 'admin'))
        .limit(1);
      if (!admins[0]) {
        admins = await db
          .insert(tblMember)
          .values({
            role: 'admin',
            fullName: 'EV Hub Administrator',
            email: email || 'admin@evhub.in',
            phoneNo: '+919213503304',
            password: hashSecret(envPasscode),
            address: 'SHOP-414, Rudra Business Park, Vastral',
            city: 'Ahmedabad',
            state: 'Gujarat',
            pincode: '382418',
            securityQuestion: 'Partner company name?',
            securityAnswer: hashSecret('garagewale'),
            accountStatus: 'active',
          })
          .returning();
      }
      const admin = admins[0];
      const token = signSessionToken({
        role: 'admin',
        id: admin.memberId,
        email: admin.email,
        name: admin.fullName,
      });
      res.json({ token, user: sanitizeMember(admin) });
      return;
    }

    if (!email) {
      res.status(400).json({ error: 'Please enter your admin email and password.' });
      return;
    }

    const rows = await db
      .select()
      .from(tblMember)
      .where(eq(tblMember.email, email))
      .limit(1);
    const admin = rows[0];
    if (!admin || admin.role !== 'admin' || !verifySecret(password, admin.password)) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    const token = signSessionToken({
      role: 'admin',
      id: admin.memberId,
      email: admin.email,
      name: admin.fullName,
    });
    res.json({ token, user: sanitizeMember(admin) });
  } catch (error) {
    console.error('POST /api/auth/admin/login error:', error);
    res.status(500).json({ error: 'Unable to sign in as Admin.' });
  }
});

// Member Registration (DFD 1.0)
authRouter.post('/register/member', async (req, res) => {
  try {
    const fullName = String(req.body?.fullName ?? '').trim().slice(0, 50);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 50);
    const phoneNo = String(req.body?.phoneNo ?? '').trim().replace(/\s+/g, '').slice(0, 13);
    const password = String(req.body?.password ?? '');
    const address = String(req.body?.address ?? '').trim();
    const city = String(req.body?.city ?? '').trim().slice(0, 30);
    const state = String(req.body?.state ?? '').trim().slice(0, 30);
    const pincode = String(req.body?.pincode ?? '').trim();
    const securityQuestion = String(req.body?.securityQuestion ?? '').trim().slice(0, 60);
    const securityAnswer = String(req.body?.securityAnswer ?? '').trim().toLowerCase();

    if (!fullName || !email || !email.includes('@') || !address || !city || !state) {
      res.status(400).json({ error: 'All required member registration fields must be filled.' });
      return;
    }
    if (!validatePhoneNo(phoneNo)) {
      res.status(400).json({ error: 'Enter a valid 10 to 13 digit phone number (e.g. +919825011402).' });
      return;
    }
    if (!validatePincode(pincode)) {
      res.status(400).json({ error: 'Enter a valid 6-digit postal pincode.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (!securityQuestion || !securityAnswer) {
      res.status(400).json({ error: 'Please select a security question and provide an answer.' });
      return;
    }

    const inserted = await db
      .insert(tblMember)
      .values({
        role: 'member',
        fullName,
        email,
        phoneNo,
        password: hashSecret(password),
        address,
        city,
        state,
        pincode,
        securityQuestion,
        securityAnswer: hashSecret(securityAnswer),
        accountStatus: 'active',
      })
      .returning();

    const member = inserted[0];
    const token = signSessionToken({
      role: 'member',
      id: member.memberId,
      email: member.email,
      name: member.fullName,
    });
    res.status(201).json({ token, user: sanitizeMember(member) });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ??
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'An account with this email or phone number already exists.' });
      return;
    }
    console.error('POST /api/auth/register/member error:', error);
    res.status(500).json({ error: 'Unable to complete member registration.' });
  }
});

// CPO Registration (DFD 1.0)
authRouter.post('/register/cpo', async (req, res) => {
  try {
    const ownerName = String(req.body?.ownerName ?? '').trim().slice(0, 50);
    const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 50);
    const phoneNo = String(req.body?.phoneNo ?? '').trim().replace(/\s+/g, '').slice(0, 13);
    const password = String(req.body?.password ?? '');
    const address = String(req.body?.address ?? '').trim();
    const city = String(req.body?.city ?? '').trim().slice(0, 30);
    const state = String(req.body?.state ?? '').trim().slice(0, 30);
    const pincode = String(req.body?.pincode ?? '').trim();
    const idProofType = String(req.body?.idProofType ?? '').trim().toLowerCase();
    const idProofNum = String(req.body?.idProofNum ?? '').trim().toUpperCase().slice(0, 30);
    const idProofDoc = String(req.body?.idProofDoc ?? '/docs/cpo/submitted-id.pdf').trim().slice(0, 255);
    const securityQuestion = String(req.body?.securityQuestion ?? '').trim().slice(0, 60);
    const securityAnswer = String(req.body?.securityAnswer ?? '').trim().toLowerCase();

    if (!ownerName || !email || !email.includes('@') || !address || !city || !state) {
      res.status(400).json({ error: 'All required CPO registration fields must be filled.' });
      return;
    }
    if (!validatePhoneNo(phoneNo)) {
      res.status(400).json({ error: 'Enter a valid 10 to 13 digit mobile number.' });
      return;
    }
    if (!validatePincode(pincode)) {
      res.status(400).json({ error: 'Enter a valid 6-digit postal pincode.' });
      return;
    }
    if (idProofType !== 'aadhaar' && idProofType !== 'pan') {
      res.status(400).json({ error: 'ID proof type must be Aadhaar or PAN.' });
      return;
    }
    if (!validateIdProof(idProofType, idProofNum)) {
      res.status(400).json({
        error:
          idProofType === 'aadhaar'
            ? 'Enter a valid 12-digit Aadhaar number.'
            : 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (!securityQuestion || !securityAnswer) {
      res.status(400).json({ error: 'Please select a security question and provide an answer.' });
      return;
    }

    const inserted = await db
      .insert(tblCpo)
      .values({
        ownerName,
        email,
        phoneNo,
        password: hashSecret(password),
        address,
        city,
        state,
        pincode,
        idProofType,
        idProofNum,
        idProofDoc: sanitizeImageUrl(idProofDoc, '/docs/cpo/submitted-id.pdf'),
        securityQuestion,
        securityAnswer: hashSecret(securityAnswer),
        accountStatus: 'active',
      })
      .returning();

    const cpo = inserted[0];
    const token = signSessionToken({
      role: 'cpo',
      id: cpo.cpoId,
      email: cpo.email,
      name: cpo.ownerName,
    });
    res.status(201).json({ token, user: sanitizeCpo(cpo) });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ??
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({
        error: 'A CPO account with this email, phone number, or ID proof number already exists.',
      });
      return;
    }
    console.error('POST /api/auth/register/cpo error:', error);
    res.status(500).json({ error: 'Unable to complete CPO registration.' });
  }
});

// Member & CPO Login (DFD 4.3.1 — 2.1)
authRouter.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const accountType = String(req.body?.accountType ?? 'member').toLowerCase();

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    if (accountType === 'cpo') {
      const rows = await db.select().from(tblCpo).where(eq(tblCpo.email, email)).limit(1);
      const cpo = rows[0];
      if (!cpo || !verifySecret(password, cpo.password)) {
        res.status(401).json({ error: 'Invalid CPO email or password.' });
        return;
      }
      if (cpo.accountStatus !== 'active') {
        res.status(403).json({
          error: `Account deactivated${cpo.deactivationReason ? `: ${cpo.deactivationReason}` : '.'}`,
        });
        return;
      }
      const token = signSessionToken({
        role: 'cpo',
        id: cpo.cpoId,
        email: cpo.email,
        name: cpo.ownerName,
      });
      res.json({ token, user: sanitizeCpo(cpo) });
      return;
    }

    const rows = await db.select().from(tblMember).where(eq(tblMember.email, email)).limit(1);
    const member = rows[0];
    if (!member || !verifySecret(password, member.password)) {
      res.status(401).json({ error: 'Invalid member email or password.' });
      return;
    }
    if (member.accountStatus !== 'active') {
      res.status(403).json({
        error: `Account deactivated${member.deactivationReason ? `: ${member.deactivationReason}` : '.'}`,
      });
      return;
    }
    const role = member.role === 'admin' ? 'admin' : 'member';
    const token = signSessionToken({
      role,
      id: member.memberId,
      email: member.email,
      name: member.fullName,
    });
    res.json({ token, user: sanitizeMember(member) });
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// Forgot Password Step 1: Lookup Security Question (DFD 4.3.1 — 2.2)
authRouter.post('/forgot-password/lookup', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const accountType = String(req.body?.accountType ?? 'member').toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Please enter your registered email address.' });
      return;
    }

    if (accountType === 'cpo') {
      const rows = await db
        .select({ securityQuestion: tblCpo.securityQuestion })
        .from(tblCpo)
        .where(eq(tblCpo.email, email))
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: 'No CPO account found for that email.' });
        return;
      }
      res.json({ securityQuestion: rows[0].securityQuestion });
      return;
    }

    const rows = await db
      .select({ securityQuestion: tblMember.securityQuestion })
      .from(tblMember)
      .where(eq(tblMember.email, email))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'No Member account found for that email.' });
      return;
    }
    res.json({ securityQuestion: rows[0].securityQuestion });
  } catch (error) {
    console.error('POST /api/auth/forgot-password/lookup error:', error);
    res.status(500).json({ error: 'Unable to look up security question.' });
  }
});

// Forgot Password Step 2: Verify Answer & Reset Password (DFD 4.3.1 — 2.2)
authRouter.post('/forgot-password/reset', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const accountType = String(req.body?.accountType ?? 'member').toLowerCase();
    const securityAnswer = String(req.body?.securityAnswer ?? '').trim().toLowerCase();
    const newPassword = String(req.body?.newPassword ?? '');

    if (!email || !securityAnswer || newPassword.length < 6) {
      res.status(400).json({
        error: 'Provide your email, security answer, and a new password (at least 6 characters).',
      });
      return;
    }

    if (accountType === 'cpo') {
      const rows = await db.select().from(tblCpo).where(eq(tblCpo.email, email)).limit(1);
      if (!rows[0] || !verifySecret(securityAnswer, rows[0].securityAnswer)) {
        res.status(401).json({ error: 'Security answer did not match.' });
        return;
      }
      await db
        .update(tblCpo)
        .set({ password: hashSecret(newPassword), updatedOn: new Date() })
        .where(eq(tblCpo.cpoId, rows[0].cpoId));
      res.json({ message: 'CPO password updated successfully. You may now sign in.' });
      return;
    }

    const rows = await db.select().from(tblMember).where(eq(tblMember.email, email)).limit(1);
    if (!rows[0] || !verifySecret(securityAnswer, rows[0].securityAnswer)) {
      res.status(401).json({ error: 'Security answer did not match.' });
      return;
    }
    await db
      .update(tblMember)
      .set({ password: hashSecret(newPassword), updatedOn: new Date() })
      .where(eq(tblMember.memberId, rows[0].memberId));
    res.json({ message: 'Member password updated successfully. You may now sign in.' });
  } catch (error) {
    console.error('POST /api/auth/forgot-password/reset error:', error);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

// Change Password (DFD 4.3.1 — 2.3)
authRouter.post('/change-password', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    if (authUser.role === 'cpo') {
      const rows = await db.select().from(tblCpo).where(eq(tblCpo.cpoId, authUser.id)).limit(1);
      if (!rows[0] || !verifySecret(currentPassword, rows[0].password)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      await db
        .update(tblCpo)
        .set({ password: hashSecret(newPassword), updatedOn: new Date() })
        .where(eq(tblCpo.cpoId, authUser.id));
      res.json({ message: 'Password updated successfully.' });
      return;
    }

    const rows = await db.select().from(tblMember).where(eq(tblMember.memberId, authUser.id)).limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (rows[0].password !== 'firebase-oauth-managed' && !verifySecret(currentPassword, rows[0].password)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    await db
      .update(tblMember)
      .set({ password: hashSecret(newPassword), updatedOn: new Date() })
      .where(eq(tblMember.memberId, authUser.id));
    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('POST /api/auth/change-password error:', error);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

// Update Profile (DFD 4.3.2 — 3.3)
authRouter.put('/profile', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const fullName = String(req.body?.fullName ?? req.body?.ownerName ?? '').trim().slice(0, 50);
    const phoneNo = String(req.body?.phoneNo ?? '').trim().replace(/\s+/g, '').slice(0, 13);
    const address = String(req.body?.address ?? '').trim();
    const city = String(req.body?.city ?? '').trim().slice(0, 30);
    const state = String(req.body?.state ?? '').trim().slice(0, 30);
    const pincode = String(req.body?.pincode ?? '').trim();

    if (!fullName || !address || !city || !state) {
      res.status(400).json({ error: 'Name, address, city, and state are required.' });
      return;
    }
    if (!validatePhoneNo(phoneNo)) {
      res.status(400).json({ error: 'Enter a valid 10 to 13 digit phone number.' });
      return;
    }
    if (!validatePincode(pincode)) {
      res.status(400).json({ error: 'Enter a valid 6-digit pincode.' });
      return;
    }

    if (authUser.role === 'cpo') {
      const updated = await db
        .update(tblCpo)
        .set({
          ownerName: fullName,
          phoneNo,
          address,
          city,
          state,
          pincode,
          updatedOn: new Date(),
        })
        .where(eq(tblCpo.cpoId, authUser.id))
        .returning();
      res.json({ user: sanitizeCpo(updated[0]) });
      return;
    }

    const profilePhotoDocUrl = req.body?.profilePhotoDocUrl
      ? sanitizeImageUrl(String(req.body.profilePhotoDocUrl), '')
      : null;

    const updated = await db
      .update(tblMember)
      .set({
        fullName,
        phoneNo,
        address,
        city,
        state,
        pincode,
        profilePhotoDocUrl: profilePhotoDocUrl || null,
        updatedOn: new Date(),
      })
      .where(eq(tblMember.memberId, authUser.id))
      .returning();
    res.json({ user: sanitizeMember(updated[0]) });
  } catch (error) {
    console.error('PUT /api/auth/profile error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// Self-Deactivate Profile (DFD 4.3.2 — 3.4)
authRouter.delete('/profile', requireAuth(['member', 'cpo']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    if (authUser.role === 'cpo') {
      await db
        .update(tblCpo)
        .set({
          accountStatus: 'deactivated',
          deactivationReason: 'Self-deactivated by operator',
          updatedOn: new Date(),
        })
        .where(eq(tblCpo.cpoId, authUser.id));
    } else {
      await db
        .update(tblMember)
        .set({
          accountStatus: 'deactivated',
          deactivationReason: 'Self-deactivated by member',
          updatedOn: new Date(),
        })
        .where(eq(tblMember.memberId, authUser.id));
    }
    res.json({ message: 'Account deactivated successfully.' });
  } catch (error) {
    console.error('DELETE /api/auth/profile error:', error);
    res.status(500).json({ error: 'Unable to deactivate profile.' });
  }
});
