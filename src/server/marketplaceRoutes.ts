// src/server/marketplaceRoutes.ts
import { Router } from 'express';
import { and, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  tblMember,
  tblVehiPay,
  tblVehicleImg,
  tblVehicles,
  tblWishlist,
} from '../db/schema.ts';
import { GENERATED_IMAGES } from '../db/seed.ts';
import { generateTransactionId } from '../lib/security.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { sanitizeImageUrl } from '../utils/evLogic.ts';

export const marketplaceRouter = Router();

function defaultImageForType(type: string): string {
  switch (type) {
    case 'scooter':
      return GENERATED_IMAGES.scooter;
    case 'bike':
      return GENERATED_IMAGES.bike;
    default:
      return GENERATED_IMAGES.nexon;
  }
}

// List vehicles (public: approved; member scope=mine: own listings; admin scope=admin: all)
marketplaceRouter.get('/vehicles', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const scope = String(req.query['scope'] ?? 'public');
    const authUser = req.authUser;

    let rows: Array<typeof tblVehicles.$inferSelect>;
    if (scope === 'mine') {
      if (!authUser || (authUser.role !== 'member' && authUser.role !== 'admin')) {
        res.status(401).json({ error: 'Sign in as a Member to view your listings.' });
        return;
      }
      rows = await db
        .select()
        .from(tblVehicles)
        .where(
          and(
            eq(tblVehicles.memberId, authUser.id),
            ne(tblVehicles.verifyStatus, 'deleted'),
          ),
        )
        .orderBy(desc(tblVehicles.listedOn));
    } else if (scope === 'admin') {
      if (!authUser || authUser.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      rows = await db
        .select()
        .from(tblVehicles)
        .orderBy(desc(tblVehicles.listedOn));
    } else {
      rows = await db
        .select()
        .from(tblVehicles)
        .where(eq(tblVehicles.verifyStatus, 'approved'))
        .orderBy(desc(tblVehicles.listedOn));
    }

    const vehicleIds = rows.map((r) => r.vehicleId);
    const memberIds = Array.from(new Set(rows.map((r) => r.memberId)));

    const images =
      vehicleIds.length > 0
        ? await db
            .select()
            .from(tblVehicleImg)
            .where(inArray(tblVehicleImg.vehicleId, vehicleIds))
        : [];

    const sellers =
      memberIds.length > 0
        ? await db
            .select({
              memberId: tblMember.memberId,
              fullName: tblMember.fullName,
              city: tblMember.city,
              phoneNo: tblMember.phoneNo,
              email: tblMember.email,
              accountStatus: tblMember.accountStatus,
            })
            .from(tblMember)
            .where(inArray(tblMember.memberId, memberIds))
        : [];

    const sellerMap = new Map(sellers.map((s) => [s.memberId, s]));
    const imgMap = new Map<number, string[]>();
    for (const img of images) {
      const list = imgMap.get(img.vehicleId) ?? [];
      list.push(img.imgUrl);
      imgMap.set(img.vehicleId, list);
    }

    const isAuthed = Boolean(authUser);
    const payload = rows.map((v) => {
      const seller = sellerMap.get(v.memberId);
      const vImages = imgMap.get(v.vehicleId);
      return {
        ...v,
        price: Number(v.price),
        batteryCapacityKwh: Number(v.batteryCapacityKwh),
        homeChargingTime: Number(v.homeChargingTime),
        topSpeed: v.topSpeed ? Number(v.topSpeed) : null,
        weight: v.weight ? Number(v.weight) : null,
        powerConsumptionPerCharge: v.powerConsumptionPerCharge
          ? Number(v.powerConsumptionPerCharge)
          : null,
        images:
          vImages && vImages.length > 0 ? vImages : [defaultImageForType(v.vehicleType)],
        sellerName: seller?.fullName ?? 'Verified EV Owner',
        sellerCity: seller?.city ?? v.city,
        sellerPhone: isAuthed ? seller?.phoneNo ?? null : null,
        sellerEmail: isAuthed ? seller?.email ?? null : null,
      };
    });

    res.json({ vehicles: payload });
  } catch (error) {
    console.error('GET /api/vehicles error:', error);
    res.status(500).json({ error: 'Unable to load electric vehicle listings.' });
  }
});

// Add new EV listing (Member — DFD 4.3.3 — 4.1)
marketplaceRouter.post('/vehicles', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const vehicleType = String(req.body?.vehicleType ?? 'car').toLowerCase();
    const allowedTypes = ['scooter', 'bike', 'car', 'e_rickshaw'];
    if (!allowedTypes.includes(vehicleType)) {
      res.status(400).json({ error: 'Invalid vehicle type.' });
      return;
    }

    const brand = String(req.body?.brand ?? '').trim().slice(0, 50);
    const model = String(req.body?.model ?? '').trim().slice(0, 50);
    const manufactureYear = Number(req.body?.manufactureYear);
    const batteryCapacityKwh = Number(req.body?.batteryCapacityKwh);
    const rangeKm = req.body?.rangeKm ? Number(req.body.rangeKm) : null;
    const chargingPortType = String(req.body?.chargingPortType ?? 'CCS2').trim().slice(0, 20);
    const batteryHealthPercent = req.body?.batteryHealthPercent
      ? Number(req.body.batteryHealthPercent)
      : null;
    const odometerReading = Number(req.body?.odometerReading);
    const numOfOwners = Number(req.body?.numOfOwners ?? 1);
    const rcAvailable = req.body?.rcAvailable === 'no' ? 'no' : 'yes';
    const color = String(req.body?.color ?? '').trim().slice(0, 20) || null;
    const homeChargingTime = Number(req.body?.homeChargingTime);
    const topSpeed = req.body?.topSpeed ? Number(req.body.topSpeed) : null;
    const weight = req.body?.weight ? Number(req.body.weight) : null;
    const powerConsumptionPerCharge = req.body?.powerConsumptionPerCharge
      ? Number(req.body.powerConsumptionPerCharge)
      : batteryCapacityKwh;
    const price = Number(req.body?.price);
    const city = String(req.body?.city ?? '').trim().slice(0, 30);
    const description = String(req.body?.description ?? '').trim().slice(0, 200) || null;
    const rawImg = req.body?.imgUrl ? String(req.body.imgUrl) : '';
    const imgUrl = sanitizeImageUrl(rawImg, defaultImageForType(vehicleType));

    if (
      !brand ||
      !model ||
      !city ||
      !Number.isFinite(manufactureYear) ||
      manufactureYear < 2012 ||
      manufactureYear > 2027 ||
      !Number.isFinite(batteryCapacityKwh) ||
      batteryCapacityKwh <= 0 ||
      !Number.isFinite(odometerReading) ||
      odometerReading < 0 ||
      !Number.isFinite(homeChargingTime) ||
      homeChargingTime <= 0 ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      res.status(400).json({ error: 'Please provide valid vehicle specifications and price.' });
      return;
    }

    const inserted = await db
      .insert(tblVehicles)
      .values({
        memberId: authUser.id,
        vehicleType,
        brand,
        model,
        manufactureYear,
        batteryCapacityKwh: batteryCapacityKwh.toFixed(2),
        rangeKm: rangeKm && Number.isFinite(rangeKm) ? Math.round(rangeKm) : null,
        chargingPortType,
        batteryHealthPercent:
          batteryHealthPercent && Number.isFinite(batteryHealthPercent)
            ? Math.min(100, Math.max(1, Math.round(batteryHealthPercent)))
            : null,
        odometerReading: Math.round(odometerReading),
        numOfOwners: Math.max(1, Math.round(numOfOwners)),
        rcAvailable,
        color,
        homeChargingTime: homeChargingTime.toFixed(2),
        topSpeed: topSpeed && Number.isFinite(topSpeed) ? topSpeed.toFixed(2) : null,
        weight: weight && Number.isFinite(weight) ? weight.toFixed(2) : null,
        powerConsumptionPerCharge: Number.isFinite(powerConsumptionPerCharge)
          ? powerConsumptionPerCharge.toFixed(2)
          : null,
        price: price.toFixed(2),
        city,
        description,
        verifyStatus: 'pending',
      })
      .returning();

    const vehicle = inserted[0];
    await db.insert(tblVehicleImg).values({
      vehicleId: vehicle.vehicleId,
      imgUrl,
    });

    res.status(201).json({
      vehicle: {
        ...vehicle,
        price: Number(vehicle.price),
        batteryCapacityKwh: Number(vehicle.batteryCapacityKwh),
        homeChargingTime: Number(vehicle.homeChargingTime),
        images: [imgUrl],
      },
    });
  } catch (error) {
    console.error('POST /api/vehicles error:', error);
    res.status(500).json({ error: 'Unable to submit vehicle listing.' });
  }
});

// Update EV listing (Member owns it — e.g., edit price after negotiation, DFD 4.3.3 — 4.3)
marketplaceRouter.put('/vehicles/:id', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const vehicleId = Number(req.params['id']);
    if (!Number.isInteger(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }

    const existing = await db
      .select()
      .from(tblVehicles)
      .where(eq(tblVehicles.vehicleId, vehicleId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }
    if (authUser.role !== 'admin' && existing[0].memberId !== authUser.id) {
      res.status(403).json({ error: 'You can only edit your own vehicle listings.' });
      return;
    }

    const price = req.body?.price !== undefined ? Number(req.body.price) : Number(existing[0].price);
    const odometerReading =
      req.body?.odometerReading !== undefined
        ? Number(req.body.odometerReading)
        : existing[0].odometerReading;
    const city = req.body?.city ? String(req.body.city).trim().slice(0, 30) : existing[0].city;
    const description =
      req.body?.description !== undefined
        ? String(req.body.description).trim().slice(0, 200)
        : existing[0].description;

    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Price must be a positive amount.' });
      return;
    }

    const updated = await db
      .update(tblVehicles)
      .set({
        price: price.toFixed(2),
        odometerReading: Math.max(0, Math.round(odometerReading)),
        city,
        description,
        updatedOn: new Date(),
      })
      .where(eq(tblVehicles.vehicleId, vehicleId))
      .returning();

    res.json({ vehicle: { ...updated[0], price: Number(updated[0].price) } });
  } catch (error) {
    console.error('PUT /api/vehicles/:id error:', error);
    res.status(500).json({ error: 'Unable to update vehicle listing.' });
  }
});

// Delete / Deactivate vehicle listing (Member or Admin — DFD 4.3.3 — 4.4)
marketplaceRouter.delete('/vehicles/:id', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const vehicleId = Number(req.params['id']);
    if (!Number.isInteger(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }

    const existing = await db
      .select()
      .from(tblVehicles)
      .where(eq(tblVehicles.vehicleId, vehicleId))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }
    if (authUser.role !== 'admin' && existing[0].memberId !== authUser.id) {
      res.status(403).json({ error: 'You can only remove your own vehicle listings.' });
      return;
    }

    const mode = String(req.query['mode'] ?? 'deactivate');
    const nextStatus = mode === 'delete' && authUser.role !== 'admin' ? 'deleted' : 'deactivated';

    await db
      .update(tblVehicles)
      .set({ verifyStatus: nextStatus, updatedOn: new Date() })
      .where(eq(tblVehicles.vehicleId, vehicleId));

    res.json({ message: `Vehicle listing ${nextStatus}.` });
  } catch (error) {
    console.error('DELETE /api/vehicles/:id error:', error);
    res.status(500).json({ error: 'Unable to update vehicle listing status.' });
  }
});

// Admin Approve / Reject / Deactivate / Reactivate vehicle listing
marketplaceRouter.patch('/admin/vehicles/:id/status', requireAuth(['admin']), async (req, res) => {
  try {
    const vehicleId = Number(req.params['id']);
    const status = String(req.body?.status ?? '').toLowerCase();
    const rejectionReason = String(req.body?.rejectionReason ?? '').trim().slice(0, 60) || null;
    const allowed = ['approved', 'rejected', 'deactivated', 'pending'];

    if (!Number.isInteger(vehicleId) || !allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid vehicle ID or verification status.' });
      return;
    }

    const updated = await db
      .update(tblVehicles)
      .set({
        verifyStatus: status,
        rejectionReason: status === 'rejected' ? rejectionReason : null,
        updatedOn: new Date(),
      })
      .where(eq(tblVehicles.vehicleId, vehicleId))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }

    res.json({ vehicle: updated[0] });
  } catch (error) {
    console.error('PATCH /api/admin/vehicles/:id/status error:', error);
    res.status(500).json({ error: 'Unable to update vehicle verification status.' });
  }
});

// Wishlist (DFD 4.3.3 — 4.5 & 4.6)
marketplaceRouter.get('/wishlist', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(tblWishlist)
      .where(eq(tblWishlist.memberId, req.authUser!.id))
      .orderBy(desc(tblWishlist.addedOn));
    res.json({ wishlist: rows });
  } catch (error) {
    console.error('GET /api/wishlist error:', error);
    res.status(500).json({ error: 'Unable to load wishlist.' });
  }
});

marketplaceRouter.post('/wishlist/:vehicleId', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const vehicleId = Number(req.params['vehicleId']);
    if (!Number.isInteger(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    const existing = await db
      .select()
      .from(tblWishlist)
      .where(
        and(
          eq(tblWishlist.memberId, req.authUser!.id),
          eq(tblWishlist.vehicleId, vehicleId),
        ),
      )
      .limit(1);
    if (existing[0]) {
      res.json({ item: existing[0] });
      return;
    }
    const inserted = await db
      .insert(tblWishlist)
      .values({ memberId: req.authUser!.id, vehicleId })
      .returning();
    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('POST /api/wishlist/:vehicleId error:', error);
    res.status(500).json({ error: 'Unable to add vehicle to wishlist.' });
  }
});

marketplaceRouter.delete('/wishlist/:vehicleId', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const vehicleId = Number(req.params['vehicleId']);
    if (!Number.isInteger(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    await db
      .delete(tblWishlist)
      .where(
        and(
          eq(tblWishlist.memberId, req.authUser!.id),
          eq(tblWishlist.vehicleId, vehicleId),
        ),
      );
    res.json({ message: 'Removed from wishlist.' });
  } catch (error) {
    console.error('DELETE /api/wishlist/:vehicleId error:', error);
    res.status(500).json({ error: 'Unable to remove vehicle from wishlist.' });
  }
});

// Vehicle Purchase Payment (DFD 4.3.7 — 8.1)
marketplaceRouter.post('/payments/vehicle', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const vehicleId = Number(req.body?.vehicleId);
    const paymentMode = String(req.body?.paymentMode ?? 'upi').toLowerCase();
    const paymentRemark = String(req.body?.paymentRemark ?? '').trim().slice(0, 100) || null;
    const allowedModes = ['upi', 'card', 'net_banking', 'cash'];

    if (!Number.isInteger(vehicleId) || !allowedModes.includes(paymentMode)) {
      res.status(400).json({ error: 'Invalid vehicle or payment mode.' });
      return;
    }

    const vRows = await db
      .select()
      .from(tblVehicles)
      .where(eq(tblVehicles.vehicleId, vehicleId))
      .limit(1);
    const vehicle = vRows[0];
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }
    if (vehicle.verifyStatus !== 'approved') {
      res.status(400).json({ error: 'This electric vehicle is no longer available for purchase.' });
      return;
    }
    if (vehicle.memberId === authUser.id) {
      res.status(400).json({ error: 'You cannot purchase your own listed vehicle.' });
      return;
    }

    const txId = generateTransactionId('VEH');
    const inserted = await db
      .insert(tblVehiPay)
      .values({
        vehicleId: vehicle.vehicleId,
        buyerId: authUser.id,
        sellerId: vehicle.memberId,
        amount: vehicle.price,
        paymentMode,
        transactionId: txId,
        paymentStatus: 'success',
        paymentRemark: paymentRemark ?? `Full purchase settled via ${paymentMode.toUpperCase()}`,
      })
      .returning();

    await db
      .update(tblVehicles)
      .set({ verifyStatus: 'sold', updatedOn: new Date() })
      .where(eq(tblVehicles.vehicleId, vehicle.vehicleId));

    res.status(201).json({
      payment: { ...inserted[0], amount: Number(inserted[0].amount) },
    });
  } catch (error) {
    console.error('POST /api/payments/vehicle error:', error);
    res.status(500).json({ error: 'Unable to process vehicle payment.' });
  }
});

// View Vehicle Payments (DFD 4.3.7 — 8.2)
marketplaceRouter.get('/payments/vehicle', requireAuth(['member', 'admin']), async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const rows =
      authUser.role === 'admin'
        ? await db.select().from(tblVehiPay).orderBy(desc(tblVehiPay.paymentDateTime))
        : await db
            .select()
            .from(tblVehiPay)
            .where(or(eq(tblVehiPay.buyerId, authUser.id), eq(tblVehiPay.sellerId, authUser.id)))
            .orderBy(desc(tblVehiPay.paymentDateTime));

    const vIds = Array.from(new Set(rows.map((r) => r.vehicleId)));
    const mIds = Array.from(new Set(rows.flatMap((r) => [r.buyerId, r.sellerId])));

    const vehicles =
      vIds.length > 0
        ? await db
            .select({
              vehicleId: tblVehicles.vehicleId,
              brand: tblVehicles.brand,
              model: tblVehicles.model,
            })
            .from(tblVehicles)
            .where(inArray(tblVehicles.vehicleId, vIds))
        : [];
    const members =
      mIds.length > 0
        ? await db
            .select({ memberId: tblMember.memberId, fullName: tblMember.fullName })
            .from(tblMember)
            .where(inArray(tblMember.memberId, mIds))
        : [];

    const vMap = new Map(vehicles.map((v) => [v.vehicleId, `${v.brand} ${v.model}`]));
    const mMap = new Map(members.map((m) => [m.memberId, m.fullName]));

    res.json({
      payments: rows.map((p) => ({
        ...p,
        amount: Number(p.amount),
        vehicleTitle: vMap.get(p.vehicleId) ?? `Vehicle #${p.vehicleId}`,
        buyerName: mMap.get(p.buyerId) ?? `Member #${p.buyerId}`,
        sellerName: mMap.get(p.sellerId) ?? `Member #${p.sellerId}`,
      })),
    });
  } catch (error) {
    console.error('GET /api/payments/vehicle error:', error);
    res.status(500).json({ error: 'Unable to load vehicle payments.' });
  }
});
