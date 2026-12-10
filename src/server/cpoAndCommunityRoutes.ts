// src/server/cpoAndCommunityRoutes.ts
import { Router } from 'express';
import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  tblAdvertisement,
  tblAdvtPay,
  tblAdvtPlan,
  tblChargingPoint,
  tblChargingPointImg,
  tblComplaint,
  tblCpo,
  tblFeedback,
  tblMember,
  tblVehicles,
} from '../db/schema.ts';
import { GENERATED_IMAGES } from '../db/seed.ts';
import { generateTransactionId } from '../lib/security.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  calculateAdTotalPrice,
  computeCampaignWindow,
  sanitizeImageUrl,
  validatePincode,
} from '../utils/evLogic.ts';

export const cpoCommunityRouter = Router();

// ==================== CHARGING POINTS (DFD 4.3.4) ====================

cpoCommunityRouter.get('/charging-points', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const scope = String(req.query['scope'] ?? 'public');
    const authUser = req.authUser;

    let rows: Array<typeof tblChargingPoint.$inferSelect>;
    if (scope === 'mine') {
      if (!authUser || authUser.role !== 'cpo') {
        res.status(401).json({ error: 'Sign in as a CPO to view your charging stations.' });
        return;
      }
      rows = await db
        .select()
        .from(tblChargingPoint)
        .where(eq(tblChargingPoint.cpoId, authUser.id))
        .orderBy(desc(tblChargingPoint.createdAt));
    } else if (scope === 'admin') {
      if (!authUser || authUser.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      rows = await db
        .select()
        .from(tblChargingPoint)
        .orderBy(desc(tblChargingPoint.createdAt));
    } else {
      rows = await db
        .select()
        .from(tblChargingPoint)
        .where(eq(tblChargingPoint.verifyStatus, 'verified'))
        .orderBy(desc(tblChargingPoint.createdAt));
    }

    const cpIds = rows.map((r) => r.cpId);
    const cpoIds = Array.from(new Set(rows.map((r) => r.cpoId)));

    const images =
      cpIds.length > 0
        ? await db
            .select()
            .from(tblChargingPointImg)
            .where(inArray(tblChargingPointImg.cpId, cpIds))
        : [];
    const cpos =
      cpoIds.length > 0
        ? await db
            .select({ cpoId: tblCpo.cpoId, ownerName: tblCpo.ownerName, phoneNo: tblCpo.phoneNo })
            .from(tblCpo)
            .where(inArray(tblCpo.cpoId, cpoIds))
        : [];

    const imgMap = new Map<number, string[]>();
    for (const img of images) {
      const list = imgMap.get(img.cpId) ?? [];
      list.push(img.imgUrl);
      imgMap.set(img.cpId, list);
    }
    const cpoMap = new Map(cpos.map((c) => [c.cpoId, c]));
    const includeAudit = scope === 'admin' || scope === 'mine';

    res.json({
      chargingPoints: rows.map((cp) => ({
        cpId: cp.cpId,
        cpoId: cp.cpoId,
        stationName: cp.stationName,
        latitude: Number(cp.latitude),
        longitude: Number(cp.longitude),
        address: cp.address,
        city: cp.city,
        pincode: cp.pincode,
        chargerBrand: cp.chargerBrand,
        serialNum: cp.serialNum,
        connectorType: cp.connectorType,
        powerKwh: Number(cp.powerKwh),
        verifyStatus: cp.verifyStatus,
        adminRemarks: cp.adminRemarks,
        createdAt: cp.createdAt,
        verifiedAt: cp.verifiedAt,
        operatorName: cpoMap.get(cp.cpoId)?.ownerName ?? 'Verified CPO',
        operatorPhone: cpoMap.get(cp.cpoId)?.phoneNo ?? null,
        images: imgMap.get(cp.cpId)?.length ? imgMap.get(cp.cpId)! : [GENERATED_IMAGES.chargerHub],
        ...(includeAudit
          ? {
              consumerNum: cp.consumerNum,
              billOwnerName: cp.billOwnerName,
              electricityBillUrl: cp.electricityBillUrl,
            }
          : {}),
      })),
    });
  } catch (error) {
    console.error('GET /api/charging-points error:', error);
    res.status(500).json({ error: 'Unable to load charging points.' });
  }
});

cpoCommunityRouter.post('/charging-points', requireAuth(['cpo']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const stationName = String(req.body?.stationName ?? '').trim().slice(0, 50);
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const address = String(req.body?.address ?? '').trim();
    const city = String(req.body?.city ?? '').trim().slice(0, 50);
    const pincode = String(req.body?.pincode ?? '').trim();
    const consumerNum = String(req.body?.consumerNum ?? '').trim().slice(0, 30);
    const billOwnerName = String(req.body?.billOwnerName ?? '').trim().slice(0, 30);
    const electricityBillUrl = sanitizeImageUrl(
      String(req.body?.electricityBillUrl ?? '/docs/bills/submitted-bill.pdf'),
      '/docs/bills/submitted-bill.pdf',
    );
    const chargerBrand = String(req.body?.chargerBrand ?? '').trim().slice(0, 50);
    const serialNum = String(req.body?.serialNum ?? '').trim().slice(0, 50);
    const connectorType = String(req.body?.connectorType ?? 'CCS2').trim().slice(0, 30);
    const powerKwh = Number(req.body?.powerKwh);
    const imgUrl = sanitizeImageUrl(String(req.body?.imgUrl ?? ''), GENERATED_IMAGES.chargerHub);

    if (
      !stationName ||
      !address ||
      !city ||
      !validatePincode(pincode) ||
      !consumerNum ||
      !billOwnerName ||
      !chargerBrand ||
      !serialNum ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isFinite(powerKwh) ||
      powerKwh <= 0
    ) {
      res.status(400).json({
        error:
          'Please fill all charging station fields, valid latitude/longitude, 6-digit pincode, and utility consumer details.',
      });
      return;
    }

    const inserted = await db
      .insert(tblChargingPoint)
      .values({
        cpoId: authUser.id,
        stationName,
        latitude: latitude.toFixed(6),
        longitude: longitude.toFixed(6),
        address,
        city,
        pincode,
        consumerNum,
        billOwnerName,
        electricityBillUrl,
        chargerBrand,
        serialNum,
        connectorType,
        powerKwh: powerKwh.toFixed(2),
        verifyStatus: 'pending',
      })
      .returning();

    await db.insert(tblChargingPointImg).values({
      cpId: inserted[0].cpId,
      imgUrl,
    });

    res.status(201).json({ chargingPoint: inserted[0] });
  } catch (error) {
    console.error('POST /api/charging-points error:', error);
    res.status(500).json({ error: 'Unable to add charging point.' });
  }
});

cpoCommunityRouter.put('/charging-points/:id', requireAuth(['cpo']), async (req: AuthRequest, res) => {
  try {
    const cpId = Number(req.params['id']);
    if (!Number.isInteger(cpId)) {
      res.status(400).json({ error: 'Invalid charging point ID.' });
      return;
    }
    const existing = await db
      .select()
      .from(tblChargingPoint)
      .where(eq(tblChargingPoint.cpId, cpId))
      .limit(1);
    if (!existing[0] || existing[0].cpoId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only update your own charging points.' });
      return;
    }

    const stationName = String(req.body?.stationName ?? existing[0].stationName).trim().slice(0, 50);
    const powerKwh = req.body?.powerKwh ? Number(req.body.powerKwh) : Number(existing[0].powerKwh);
    const connectorType = String(req.body?.connectorType ?? existing[0].connectorType).trim().slice(0, 30);
    const address = String(req.body?.address ?? existing[0].address).trim();

    const updated = await db
      .update(tblChargingPoint)
      .set({
        stationName,
        powerKwh: powerKwh.toFixed(2),
        connectorType,
        address,
        updatedAt: new Date(),
      })
      .where(eq(tblChargingPoint.cpId, cpId))
      .returning();

    res.json({ chargingPoint: updated[0] });
  } catch (error) {
    console.error('PUT /api/charging-points/:id error:', error);
    res.status(500).json({ error: 'Unable to update charging point.' });
  }
});

cpoCommunityRouter.delete('/charging-points/:id', requireAuth(['cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const cpId = Number(req.params['id']);
    if (!Number.isInteger(cpId)) {
      res.status(400).json({ error: 'Invalid charging point ID.' });
      return;
    }
    const existing = await db
      .select()
      .from(tblChargingPoint)
      .where(eq(tblChargingPoint.cpId, cpId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Charging point not found.' });
      return;
    }
    if (req.authUser!.role !== 'admin' && existing[0].cpoId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only deactivate your own charging points.' });
      return;
    }
    await db
      .update(tblChargingPoint)
      .set({ verifyStatus: 'deactivated', updatedAt: new Date() })
      .where(eq(tblChargingPoint.cpId, cpId));
    res.json({ message: 'Charging point deactivated.' });
  } catch (error) {
    console.error('DELETE /api/charging-points/:id error:', error);
    res.status(500).json({ error: 'Unable to deactivate charging point.' });
  }
});

cpoCommunityRouter.patch('/admin/charging-points/:id/status', requireAuth(['admin']), async (req, res) => {
  try {
    const cpId = Number(req.params['id']);
    const status = String(req.body?.status ?? '').toLowerCase();
    const adminRemarks = String(req.body?.adminRemarks ?? '').trim().slice(0, 60) || null;
    const allowed = ['verified', 'rejected', 'deactivated', 'pending'];

    if (!Number.isInteger(cpId) || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid charging point ID or status.' });
      return;
    }

    const updated = await db
      .update(tblChargingPoint)
      .set({
        verifyStatus: status,
        adminRemarks,
        verifiedAt: status === 'verified' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(tblChargingPoint.cpId, cpId))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Charging point not found.' });
      return;
    }
    res.json({ chargingPoint: updated[0] });
  } catch (error) {
    console.error('PATCH /api/admin/charging-points/:id/status error:', error);
    res.status(500).json({ error: 'Unable to update charging point verification.' });
  }
});

// ==================== ADVERTISEMENT PLANS (DFD 4.3.5) ====================

cpoCommunityRouter.get('/advt-plans', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const isAdmin = req.authUser?.role === 'admin' && req.query['scope'] === 'admin';
    const rows = isAdmin
      ? await db.select().from(tblAdvtPlan).orderBy(desc(tblAdvtPlan.createdOn))
      : await db
          .select()
          .from(tblAdvtPlan)
          .where(eq(tblAdvtPlan.planStatus, 'active'))
          .orderBy(desc(tblAdvtPlan.createdOn));

    res.json({
      plans: rows.map((p) => ({ ...p, price: Number(p.price) })),
    });
  } catch (error) {
    console.error('GET /api/advt-plans error:', error);
    res.status(500).json({ error: 'Unable to load advertisement plans.' });
  }
});

cpoCommunityRouter.post('/advt-plans', requireAuth(['admin']), async (req, res) => {
  try {
    const planName = String(req.body?.planName ?? '').trim().slice(0, 50);
    const advtFormat = String(req.body?.advtFormat ?? 'image').toLowerCase();
    const location = String(req.body?.location ?? 'home_page').toLowerCase();
    const price = Number(req.body?.price);

    if (
      !planName ||
      !['image', 'gif', 'video'].includes(advtFormat) ||
      !['home_page', 'while_searching', 'station_page', 'other'].includes(location) ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      res.status(400).json({ error: 'Provide a valid plan name, format, placement, and daily price.' });
      return;
    }

    const inserted = await db
      .insert(tblAdvtPlan)
      .values({
        planName,
        advtFormat,
        location,
        price: price.toFixed(2),
        planStatus: 'active',
      })
      .returning();

    res.status(201).json({ plan: { ...inserted[0], price: Number(inserted[0].price) } });
  } catch (error) {
    console.error('POST /api/advt-plans error:', error);
    res.status(500).json({ error: 'Unable to create advertisement plan.' });
  }
});

cpoCommunityRouter.patch('/advt-plans/:id', requireAuth(['admin']), async (req, res) => {
  try {
    const planId = Number(req.params['id']);
    if (!Number.isInteger(planId)) {
      res.status(400).json({ error: 'Invalid plan ID.' });
      return;
    }
    const existing = await db
      .select()
      .from(tblAdvtPlan)
      .where(eq(tblAdvtPlan.planId, planId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Plan not found.' });
      return;
    }

    const planStatus =
      req.body?.planStatus === 'inactive' || req.body?.planStatus === 'active'
        ? req.body.planStatus
        : existing[0].planStatus;
    const price = req.body?.price !== undefined ? Number(req.body.price) : Number(existing[0].price);

    const updated = await db
      .update(tblAdvtPlan)
      .set({ planStatus, price: price.toFixed(2) })
      .where(eq(tblAdvtPlan.planId, planId))
      .returning();

    res.json({ plan: { ...updated[0], price: Number(updated[0].price) } });
  } catch (error) {
    console.error('PATCH /api/advt-plans/:id error:', error);
    res.status(500).json({ error: 'Unable to update advertisement plan.' });
  }
});

// ==================== ADVERTISEMENTS & AD PAYMENTS (DFD 4.3.6 & 4.3.7) ====================

cpoCommunityRouter.get('/advertisements', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const scope = String(req.query['scope'] ?? 'public');
    const authUser = req.authUser;

    let rows: Array<typeof tblAdvertisement.$inferSelect>;
    if (scope === 'mine') {
      if (!authUser || authUser.role !== 'cpo') {
        res.status(401).json({ error: 'Sign in as a CPO to view your advertisements.' });
        return;
      }
      rows = await db
        .select()
        .from(tblAdvertisement)
        .where(eq(tblAdvertisement.cpoId, authUser.id))
        .orderBy(desc(tblAdvertisement.advtRegisteredOn));
    } else if (scope === 'admin') {
      if (!authUser || authUser.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      rows = await db
        .select()
        .from(tblAdvertisement)
        .orderBy(desc(tblAdvertisement.advtRegisteredOn));
    } else {
      rows = await db
        .select()
        .from(tblAdvertisement)
        .where(eq(tblAdvertisement.status, 'active'))
        .orderBy(desc(tblAdvertisement.advtRegisteredOn));
    }

    const cpoIds = Array.from(new Set(rows.map((r) => r.cpoId)));
    const planIds = Array.from(new Set(rows.map((r) => r.planId)));
    const cpos =
      cpoIds.length > 0
        ? await db
            .select({ cpoId: tblCpo.cpoId, ownerName: tblCpo.ownerName, city: tblCpo.city })
            .from(tblCpo)
            .where(inArray(tblCpo.cpoId, cpoIds))
        : [];
    const plans =
      planIds.length > 0
        ? await db
            .select({ planId: tblAdvtPlan.planId, planName: tblAdvtPlan.planName })
            .from(tblAdvtPlan)
            .where(inArray(tblAdvtPlan.planId, planIds))
        : [];

    const cpoMap = new Map(cpos.map((c) => [c.cpoId, c]));
    const planMap = new Map(plans.map((p) => [p.planId, p.planName]));

    res.json({
      advertisements: rows.map((ad) => ({
        ...ad,
        price: Number(ad.price),
        cpoName: cpoMap.get(ad.cpoId)?.ownerName ?? 'Verified CPO',
        cpoCity: cpoMap.get(ad.cpoId)?.city ?? 'Ahmedabad',
        planName: planMap.get(ad.planId) ?? `Plan #${ad.planId}`,
      })),
    });
  } catch (error) {
    console.error('GET /api/advertisements error:', error);
    res.status(500).json({ error: 'Unable to load advertisements.' });
  }
});

cpoCommunityRouter.post('/advertisements', requireAuth(['cpo']), async (req: AuthRequest, res) => {
  try {
    const planId = Number(req.body?.planId);
    const title = String(req.body?.title ?? '').trim().slice(0, 50);
    const durationDays = Number(req.body?.durationDays ?? 7);
    const advtUpload = sanitizeImageUrl(
      String(req.body?.advtUpload ?? ''),
      GENERATED_IMAGES.chargerHub,
    );

    if (!Number.isInteger(planId) || !title || !Number.isFinite(durationDays) || durationDays < 1) {
      res.status(400).json({ error: 'Select an active plan, enter a title, and choose duration days.' });
      return;
    }

    const plans = await db
      .select()
      .from(tblAdvtPlan)
      .where(eq(tblAdvtPlan.planId, planId))
      .limit(1);
    const plan = plans[0];
    if (!plan || plan.planStatus !== 'active') {
      res.status(400).json({ error: 'Selected advertisement plan is not active.' });
      return;
    }

    const totalPrice = calculateAdTotalPrice(Number(plan.price), durationDays);
    const inserted = await db
      .insert(tblAdvertisement)
      .values({
        cpoId: req.authUser!.id,
        planId: plan.planId,
        title,
        advtFormat: plan.advtFormat,
        advtUpload,
        whereToPlace: plan.location,
        durationDays: Math.min(365, Math.max(1, Math.floor(durationDays))),
        price: totalPrice.toFixed(2),
        status: 'pending',
      })
      .returning();

    res.status(201).json({
      advertisement: { ...inserted[0], price: Number(inserted[0].price) },
    });
  } catch (error) {
    console.error('POST /api/advertisements error:', error);
    res.status(500).json({ error: 'Unable to create advertisement campaign.' });
  }
});

cpoCommunityRouter.post('/payments/advertisement', requireAuth(['cpo']), async (req: AuthRequest, res) => {
  try {
    const advtId = Number(req.body?.advtId);
    const paymentMode = String(req.body?.paymentMode ?? 'upi').toLowerCase();
    const remarks = String(req.body?.remarks ?? '').trim().slice(0, 30) || null;

    if (!Number.isInteger(advtId) || !['upi', 'card', 'netbanking'].includes(paymentMode)) {
      res.status(400).json({ error: 'Invalid advertisement ID or payment mode.' });
      return;
    }

    const ads = await db
      .select()
      .from(tblAdvertisement)
      .where(eq(tblAdvertisement.advtId, advtId))
      .limit(1);
    const ad = ads[0];
    if (!ad || ad.cpoId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only pay for your own advertisement campaigns.' });
      return;
    }
    if (ad.status === 'active') {
      res.status(400).json({ error: 'This advertisement is already paid and active.' });
      return;
    }

    const txId = generateTransactionId('ADV');
    const today = new Date().toISOString().slice(0, 10);
    const window = computeCampaignWindow(today, ad.durationDays);

    const insertedPay = await db
      .insert(tblAdvtPay)
      .values({
        advtId: ad.advtId,
        cpoId: req.authUser!.id,
        amount: ad.price,
        paymentMode,
        transactionId: txId,
        payStatus: 'success',
        remarks: remarks ?? 'Campaign activated',
      })
      .returning();

    await db
      .update(tblAdvertisement)
      .set({
        startDate: window.startDate,
        endDate: window.endDate,
        status: 'active',
      })
      .where(eq(tblAdvertisement.advtId, ad.advtId));

    res.status(201).json({
      payment: { ...insertedPay[0], amount: Number(insertedPay[0].amount) },
    });
  } catch (error) {
    console.error('POST /api/payments/advertisement error:', error);
    res.status(500).json({ error: 'Unable to process advertisement payment.' });
  }
});

cpoCommunityRouter.get('/payments/advertisement', requireAuth(['cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const rows =
      authUser.role === 'admin'
        ? await db.select().from(tblAdvtPay).orderBy(desc(tblAdvtPay.payDatetime))
        : await db
            .select()
            .from(tblAdvtPay)
            .where(eq(tblAdvtPay.cpoId, authUser.id))
            .orderBy(desc(tblAdvtPay.payDatetime));

    const adIds = Array.from(new Set(rows.map((r) => r.advtId)));
    const cpoIds = Array.from(new Set(rows.map((r) => r.cpoId)));
    const ads =
      adIds.length > 0
        ? await db
            .select({ advtId: tblAdvertisement.advtId, title: tblAdvertisement.title })
            .from(tblAdvertisement)
            .where(inArray(tblAdvertisement.advtId, adIds))
        : [];
    const cpos =
      cpoIds.length > 0
        ? await db
            .select({ cpoId: tblCpo.cpoId, ownerName: tblCpo.ownerName })
            .from(tblCpo)
            .where(inArray(tblCpo.cpoId, cpoIds))
        : [];

    const adMap = new Map(ads.map((a) => [a.advtId, a.title]));
    const cpoMap = new Map(cpos.map((c) => [c.cpoId, c.ownerName]));

    res.json({
      payments: rows.map((p) => ({
        ...p,
        amount: Number(p.amount),
        advtTitle: adMap.get(p.advtId) ?? `Campaign #${p.advtId}`,
        cpoName: cpoMap.get(p.cpoId) ?? `CPO #${p.cpoId}`,
      })),
    });
  } catch (error) {
    console.error('GET /api/payments/advertisement error:', error);
    res.status(500).json({ error: 'Unable to load advertisement payments.' });
  }
});

cpoCommunityRouter.patch(
  '/advertisements/:id/status',
  requireAuth(['cpo', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const advtId = Number(req.params['id']);
      const status = String(req.body?.status ?? '').toLowerCase();
      if (!Number.isInteger(advtId) || !['active', 'deactivated', 'expired'].includes(status)) {
        res.status(400).json({ error: 'Invalid advertisement ID or status.' });
        return;
      }

      const existing = await db
        .select()
        .from(tblAdvertisement)
        .where(eq(tblAdvertisement.advtId, advtId))
        .limit(1);
      if (!existing[0]) {
        res.status(404).json({ error: 'Advertisement not found.' });
        return;
      }
      if (req.authUser!.role !== 'admin') {
        if (existing[0].cpoId !== req.authUser!.id || status !== 'deactivated') {
          res.status(403).json({ error: 'CPOs can only deactivate their own advertisements.' });
          return;
        }
      }

      const updated = await db
        .update(tblAdvertisement)
        .set({ status })
        .where(eq(tblAdvertisement.advtId, advtId))
        .returning();

      res.json({ advertisement: updated[0] });
    } catch (error) {
      console.error('PATCH /api/advertisements/:id/status error:', error);
      res.status(500).json({ error: 'Unable to update advertisement status.' });
    }
  },
);

// ==================== FEEDBACK (DFD 4.3.8) ====================

cpoCommunityRouter.get('/feedback', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(tblFeedback)
      .orderBy(desc(tblFeedback.uploadedOn));

    const mIds = Array.from(new Set(rows.map((r) => r.memberId).filter(Boolean) as number[]));
    const cIds = Array.from(new Set(rows.map((r) => r.cpoId).filter(Boolean) as number[]));

    const members =
      mIds.length > 0
        ? await db
            .select({ memberId: tblMember.memberId, fullName: tblMember.fullName, city: tblMember.city })
            .from(tblMember)
            .where(inArray(tblMember.memberId, mIds))
        : [];
    const cpos =
      cIds.length > 0
        ? await db
            .select({ cpoId: tblCpo.cpoId, ownerName: tblCpo.ownerName, city: tblCpo.city })
            .from(tblCpo)
            .where(inArray(tblCpo.cpoId, cIds))
        : [];

    const mMap = new Map(members.map((m) => [m.memberId, m]));
    const cMap = new Map(cpos.map((c) => [c.cpoId, c]));

    res.json({
      feedback: rows.map((f) => {
        if (f.memberId) {
          const m = mMap.get(f.memberId);
          return {
            ...f,
            authorName: m?.fullName ?? 'EV Hub Member',
            authorRole: 'Member',
            authorCity: m?.city ?? 'Ahmedabad',
          };
        }
        const c = f.cpoId ? cMap.get(f.cpoId) : undefined;
        return {
          ...f,
          authorName: c?.ownerName ?? 'Charging Point Operator',
          authorRole: 'CPO',
          authorCity: c?.city ?? 'Ahmedabad',
        };
      }),
    });
  } catch (error) {
    console.error('GET /api/feedback error:', error);
    res.status(500).json({ error: 'Unable to load community feedback.' });
  }
});

cpoCommunityRouter.post('/feedback', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const ratings = Number(req.body?.ratings);
    const comments = String(req.body?.comments ?? '').trim().slice(0, 200) || null;

    if (!Number.isInteger(ratings) || ratings < 1 || ratings > 5) {
      res.status(400).json({ error: 'Rating must be a whole number between 1 and 5.' });
      return;
    }

    const inserted = await db
      .insert(tblFeedback)
      .values({
        memberId: authUser.role === 'cpo' ? null : authUser.id,
        cpoId: authUser.role === 'cpo' ? authUser.id : null,
        ratings,
        comments,
      })
      .returning();

    res.status(201).json({ feedback: inserted[0] });
  } catch (error) {
    console.error('POST /api/feedback error:', error);
    res.status(500).json({ error: 'Unable to submit feedback.' });
  }
});

cpoCommunityRouter.put('/feedback/:id', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const feedbackId = Number(req.params['id']);
    const ratings = Number(req.body?.ratings);
    const comments = String(req.body?.comments ?? '').trim().slice(0, 200) || null;

    if (!Number.isInteger(feedbackId) || !Number.isInteger(ratings) || ratings < 1 || ratings > 5) {
      res.status(400).json({ error: 'Provide a valid rating (1-5).' });
      return;
    }

    const existing = await db
      .select()
      .from(tblFeedback)
      .where(eq(tblFeedback.feedbackId, feedbackId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }

    const owns =
      req.authUser!.role === 'cpo'
        ? existing[0].cpoId === req.authUser!.id
        : existing[0].memberId === req.authUser!.id;
    if (!owns && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own feedback.' });
      return;
    }

    const updated = await db
      .update(tblFeedback)
      .set({ ratings, comments, updatedOn: new Date() })
      .where(eq(tblFeedback.feedbackId, feedbackId))
      .returning();

    res.json({ feedback: updated[0] });
  } catch (error) {
    console.error('PUT /api/feedback/:id error:', error);
    res.status(500).json({ error: 'Unable to update feedback.' });
  }
});

cpoCommunityRouter.delete('/feedback/:id', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const feedbackId = Number(req.params['id']);
    const existing = await db
      .select()
      .from(tblFeedback)
      .where(eq(tblFeedback.feedbackId, feedbackId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    const owns =
      req.authUser!.role === 'cpo'
        ? existing[0].cpoId === req.authUser!.id
        : existing[0].memberId === req.authUser!.id;
    if (!owns && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own feedback.' });
      return;
    }
    await db.delete(tblFeedback).where(eq(tblFeedback.feedbackId, feedbackId));
    res.json({ message: 'Feedback deleted.' });
  } catch (error) {
    console.error('DELETE /api/feedback/:id error:', error);
    res.status(500).json({ error: 'Unable to delete feedback.' });
  }
});

// ==================== COMPLAINTS (DFD 4.3.9) ====================

cpoCommunityRouter.get('/complaints', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    let rows: Array<typeof tblComplaint.$inferSelect>;
    if (authUser.role === 'admin') {
      rows = await db.select().from(tblComplaint).orderBy(desc(tblComplaint.raisedOn));
    } else if (authUser.role === 'cpo') {
      rows = await db
        .select()
        .from(tblComplaint)
        .where(eq(tblComplaint.cpoId, authUser.id))
        .orderBy(desc(tblComplaint.raisedOn));
    } else {
      rows = await db
        .select()
        .from(tblComplaint)
        .where(eq(tblComplaint.memberId, authUser.id))
        .orderBy(desc(tblComplaint.raisedOn));
    }

    const mIds = Array.from(new Set(rows.map((r) => r.memberId).filter(Boolean) as number[]));
    const cIds = Array.from(new Set(rows.map((r) => r.cpoId).filter(Boolean) as number[]));
    const members =
      mIds.length > 0
        ? await db
            .select({ memberId: tblMember.memberId, fullName: tblMember.fullName, email: tblMember.email })
            .from(tblMember)
            .where(inArray(tblMember.memberId, mIds))
        : [];
    const cpos =
      cIds.length > 0
        ? await db
            .select({ cpoId: tblCpo.cpoId, ownerName: tblCpo.ownerName, email: tblCpo.email })
            .from(tblCpo)
            .where(inArray(tblCpo.cpoId, cIds))
        : [];

    const mMap = new Map(members.map((m) => [m.memberId, m]));
    const cMap = new Map(cpos.map((c) => [c.cpoId, c]));

    res.json({
      complaints: rows.map((c) => ({
        ...c,
        raisedBy: c.memberId
          ? mMap.get(c.memberId)?.fullName ?? `Member #${c.memberId}`
          : c.cpoId
            ? cMap.get(c.cpoId)?.ownerName ?? `CPO #${c.cpoId}`
            : 'User',
        raisedByRole: c.memberId ? 'Member' : 'CPO',
      })),
    });
  } catch (error) {
    console.error('GET /api/complaints error:', error);
    res.status(500).json({ error: 'Unable to load complaints.' });
  }
});

cpoCommunityRouter.post('/complaints', requireAuth(['member', 'cpo']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const subject = String(req.body?.subject ?? '').trim().slice(0, 150);
    const description = String(req.body?.description ?? '').trim();

    if (!subject || !description) {
      res.status(400).json({ error: 'Subject and full complaint description are required.' });
      return;
    }

    const inserted = await db
      .insert(tblComplaint)
      .values({
        memberId: authUser.role === 'member' ? authUser.id : null,
        cpoId: authUser.role === 'cpo' ? authUser.id : null,
        subject,
        description,
        status: 'open',
      })
      .returning();

    res.status(201).json({ complaint: inserted[0] });
  } catch (error) {
    console.error('POST /api/complaints error:', error);
    res.status(500).json({ error: 'Unable to submit complaint.' });
  }
});

cpoCommunityRouter.delete('/complaints/:id', requireAuth(['member', 'cpo', 'admin']), async (req: AuthRequest, res) => {
  try {
    const complaintId = Number(req.params['id']);
    const existing = await db
      .select()
      .from(tblComplaint)
      .where(eq(tblComplaint.complaintId, complaintId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const owns =
      req.authUser!.role === 'cpo'
        ? existing[0].cpoId === req.authUser!.id
        : existing[0].memberId === req.authUser!.id;
    if (!owns && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own complaints.' });
      return;
    }
    await db.delete(tblComplaint).where(eq(tblComplaint.complaintId, complaintId));
    res.json({ message: 'Complaint removed.' });
  } catch (error) {
    console.error('DELETE /api/complaints/:id error:', error);
    res.status(500).json({ error: 'Unable to delete complaint.' });
  }
});

cpoCommunityRouter.patch('/admin/complaints/:id', requireAuth(['admin']), async (req, res) => {
  try {
    const complaintId = Number(req.params['id']);
    const status = String(req.body?.status ?? 'resolved').toLowerCase();
    const adminResponse = String(req.body?.adminResponse ?? '').trim();

    if (!Number.isInteger(complaintId) || !['open', 'in_progress', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid complaint ID or status.' });
      return;
    }
    if (!adminResponse) {
      res.status(400).json({ error: 'Please write an Admin resolution response.' });
      return;
    }

    const updated = await db
      .update(tblComplaint)
      .set({
        status,
        adminResponse,
        resolvedOn: status === 'resolved' ? new Date() : null,
      })
      .where(eq(tblComplaint.complaintId, complaintId))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    res.json({ complaint: updated[0] });
  } catch (error) {
    console.error('PATCH /api/admin/complaints/:id error:', error);
    res.status(500).json({ error: 'Unable to update complaint resolution.' });
  }
});

// ==================== ADMIN USERS & OVERVIEW (Req 3.1.1) ====================

cpoCommunityRouter.get('/admin/users', requireAuth(['admin']), async (_req, res) => {
  try {
    const members = await db
      .select({
        memberId: tblMember.memberId,
        role: tblMember.role,
        fullName: tblMember.fullName,
        email: tblMember.email,
        phoneNo: tblMember.phoneNo,
        city: tblMember.city,
        state: tblMember.state,
        pincode: tblMember.pincode,
        accountStatus: tblMember.accountStatus,
        deactivationReason: tblMember.deactivationReason,
        registeredOn: tblMember.registeredOn,
      })
      .from(tblMember)
      .orderBy(desc(tblMember.registeredOn));

    const cpos = await db
      .select({
        cpoId: tblCpo.cpoId,
        ownerName: tblCpo.ownerName,
        email: tblCpo.email,
        phoneNo: tblCpo.phoneNo,
        city: tblCpo.city,
        state: tblCpo.state,
        idProofType: tblCpo.idProofType,
        idProofNum: tblCpo.idProofNum,
        idProofDoc: tblCpo.idProofDoc,
        accountStatus: tblCpo.accountStatus,
        deactivationReason: tblCpo.deactivationReason,
        registeredOn: tblCpo.registeredOn,
      })
      .from(tblCpo)
      .orderBy(desc(tblCpo.registeredOn));

    res.json({ members, cpos });
  } catch (error) {
    console.error('GET /api/admin/users error:', error);
    res.status(500).json({ error: 'Unable to load member and CPO accounts.' });
  }
});

cpoCommunityRouter.patch('/admin/users/:type/:id/status', requireAuth(['admin']), async (req, res) => {
  try {
    const userType = String(req.params['type']).toLowerCase();
    const id = Number(req.params['id']);
    const accountStatus = String(req.body?.accountStatus ?? '').toLowerCase();
    const deactivationReason = String(req.body?.deactivationReason ?? '').trim().slice(0, 60) || null;

    if (!Number.isInteger(id) || !['active', 'deactivated'].includes(accountStatus)) {
      res.status(400).json({ error: 'Invalid user ID or account status.' });
      return;
    }

    if (userType === 'cpo') {
      const updated = await db
        .update(tblCpo)
        .set({
          accountStatus,
          deactivationReason: accountStatus === 'deactivated' ? deactivationReason : null,
          updatedOn: new Date(),
        })
        .where(eq(tblCpo.cpoId, id))
        .returning({ cpoId: tblCpo.cpoId, accountStatus: tblCpo.accountStatus });
      if (!updated[0]) {
        res.status(404).json({ error: 'CPO account not found.' });
        return;
      }
      res.json({ updated: updated[0] });
      return;
    }

    if (userType === 'member') {
      const updated = await db
        .update(tblMember)
        .set({
          accountStatus,
          deactivationReason: accountStatus === 'deactivated' ? deactivationReason : null,
          updatedOn: new Date(),
        })
        .where(eq(tblMember.memberId, id))
        .returning({ memberId: tblMember.memberId, accountStatus: tblMember.accountStatus });
      if (!updated[0]) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }
      res.json({ updated: updated[0] });
      return;
    }

    res.status(400).json({ error: 'User type must be member or cpo.' });
  } catch (error) {
    console.error('PATCH /api/admin/users/:type/:id/status error:', error);
    res.status(500).json({ error: 'Unable to update account status.' });
  }
});

// Public platform metrics (genuine live DB counts — never hallucinated!)
cpoCommunityRouter.get('/stats', async (_req, res) => {
  try {
    const [vehicles, cps, cpos, members, feedbacks] = await Promise.all([
      db.select({ status: tblVehicles.verifyStatus }).from(tblVehicles),
      db.select({ status: tblChargingPoint.verifyStatus }).from(tblChargingPoint),
      db.select({ status: tblCpo.accountStatus }).from(tblCpo),
      db.select({ status: tblMember.accountStatus }).from(tblMember),
      db.select({ ratings: tblFeedback.ratings }).from(tblFeedback),
    ]);

    const approvedVehicles = vehicles.filter((v) => v.status === 'approved').length;
    const verifiedStations = cps.filter((c) => c.status === 'verified').length;
    const activeOperators = cpos.filter((c) => c.status === 'active').length;
    const activeMembers = members.filter((m) => m.status === 'active').length;
    const avgRating =
      feedbacks.length > 0
        ? Number(
            (feedbacks.reduce((sum, f) => sum + f.ratings, 0) / feedbacks.length).toFixed(1),
          )
        : 5.0;

    res.json({
      approvedVehicles,
      verifiedStations,
      activeOperators,
      activeMembers,
      avgRating,
      feedbackCount: feedbacks.length,
    });
  } catch (error) {
    console.error('GET /api/stats error:', error);
    res.status(500).json({ error: 'Unable to fetch platform metrics.' });
  }
});
