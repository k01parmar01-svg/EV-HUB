// src/db/schema.ts
// Complete 13-table relational schema derived from EV Hub Data Dictionary (Section 6)
import { relations } from 'drizzle-orm';
import {
  char,
  date,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

// 6.1 TBL_Member
export const tblMember = pgTable('tbl_member', {
  memberId: serial('member_id').primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  role: varchar('role', { length: 20 }).notNull().default('member'), // 'member' | 'admin'
  fullName: varchar('full_name', { length: 50 }).notNull(),
  email: varchar('email', { length: 50 }).notNull().unique(),
  phoneNo: varchar('phone_no', { length: 13 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  address: text('address').notNull(),
  city: varchar('city', { length: 30 }).notNull(),
  state: varchar('state', { length: 30 }).notNull(),
  pincode: char('pincode', { length: 6 }).notNull(),
  securityQuestion: varchar('security_question', { length: 60 }).notNull(),
  securityAnswer: varchar('security_answer', { length: 255 }).notNull(),
  accountStatus: varchar('account_status', { length: 20 }).notNull().default('active'), // 'active' | 'deactivated'
  deactivationReason: varchar('deactivation_reason', { length: 60 }),
  registeredOn: timestamp('registered_on').defaultNow().notNull(),
  updatedOn: timestamp('updated_on'),
  profilePhotoDocUrl: varchar('profile_photo_doc_url', { length: 255 }),
});

// 6.2 TBL_CPO (Charging Point Operator)
export const tblCpo = pgTable('tbl_cpo', {
  cpoId: serial('cpo_id').primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  ownerName: varchar('owner_name', { length: 50 }).notNull(),
  email: varchar('email', { length: 50 }).notNull().unique(),
  phoneNo: varchar('phone_no', { length: 13 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  address: text('address').notNull(),
  city: varchar('city', { length: 30 }).notNull(),
  state: varchar('state', { length: 30 }).notNull(),
  pincode: char('pincode', { length: 6 }).notNull(),
  idProofType: varchar('id_proof_type', { length: 20 }).notNull(), // 'aadhaar' | 'pan'
  idProofNum: varchar('id_proof_num', { length: 30 }).notNull().unique(),
  idProofDoc: varchar('id_proof_doc', { length: 255 }).notNull(),
  securityQuestion: varchar('security_question', { length: 60 }).notNull(),
  securityAnswer: varchar('security_answer', { length: 255 }).notNull(),
  accountStatus: varchar('account_status', { length: 20 }).notNull().default('active'), // 'active' | 'deactivated'
  deactivationReason: varchar('deactivation_reason', { length: 60 }),
  registeredOn: timestamp('registered_on').defaultNow().notNull(),
  updatedOn: timestamp('updated_on'),
});

// 6.3 TBL_Vehicles
export const tblVehicles = pgTable('tbl_vehicles', {
  vehicleId: serial('vehicle_id').primaryKey(),
  memberId: integer('member_id')
    .references(() => tblMember.memberId)
    .notNull(),
  vehicleType: varchar('vehicle_type', { length: 20 }).notNull(), // 'scooter' | 'bike' | 'car' | 'e_rickshaw'
  brand: varchar('brand', { length: 50 }).notNull(),
  model: varchar('model', { length: 50 }).notNull(),
  manufactureYear: integer('manufacture_year').notNull(),
  batteryCapacityKwh: numeric('battery_capacity_kwh', { precision: 5, scale: 2 }).notNull(),
  rangeKm: integer('range_km'),
  chargingPortType: varchar('charging_port_type', { length: 20 }).notNull(),
  batteryHealthPercent: integer('battery_health_percent'),
  odometerReading: integer('odometer_reading').notNull(),
  numOfOwners: integer('num_of_owners').notNull(),
  rcAvailable: varchar('rc_available', { length: 10 }), // 'yes' | 'no'
  color: varchar('color', { length: 20 }),
  homeChargingTime: numeric('home_charging_time', { precision: 5, scale: 2 }).notNull(),
  topSpeed: numeric('top_speed', { precision: 5, scale: 2 }),
  weight: numeric('weight', { precision: 6, scale: 2 }),
  powerConsumptionPerCharge: numeric('power_consumption_per_charge', { precision: 7, scale: 2 }),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  city: varchar('city', { length: 30 }).notNull(),
  description: varchar('description', { length: 200 }),
  verifyStatus: varchar('verify_status', { length: 20 }).notNull().default('pending'), // 'pending' | 'approved' | 'rejected' | 'sold' | 'deactivated' | 'deleted'
  rejectionReason: varchar('rejection_reason', { length: 60 }),
  listedOn: timestamp('listed_on').defaultNow().notNull(),
  updatedOn: timestamp('updated_on'),
});

// 6.4 TBL_Vehicle_IMG
export const tblVehicleImg = pgTable('tbl_vehicle_img', {
  vehiImgId: serial('vehi_img_id').primaryKey(),
  vehicleId: integer('vehicle_id')
    .references(() => tblVehicles.vehicleId, { onDelete: 'cascade' })
    .notNull(),
  imgUrl: varchar('img_url', { length: 255 }).notNull(),
  uploadedOn: timestamp('uploaded_on').defaultNow().notNull(),
});

// 6.5 TBL_Wishlist
export const tblWishlist = pgTable('tbl_wishlist', {
  wishlistId: serial('wishlist_id').primaryKey(),
  memberId: integer('member_id')
    .references(() => tblMember.memberId, { onDelete: 'cascade' })
    .notNull(),
  vehicleId: integer('vehicle_id')
    .references(() => tblVehicles.vehicleId, { onDelete: 'cascade' })
    .notNull(),
  addedOn: timestamp('added_on').defaultNow().notNull(),
});

// 6.6 TBL_Vehi_Pay
export const tblVehiPay = pgTable('tbl_vehi_pay', {
  paymentId: serial('payment_id').primaryKey(),
  vehicleId: integer('vehicle_id')
    .references(() => tblVehicles.vehicleId)
    .notNull(),
  buyerId: integer('buyer_id')
    .references(() => tblMember.memberId)
    .notNull(),
  sellerId: integer('seller_id')
    .references(() => tblMember.memberId)
    .notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  paymentMode: varchar('payment_mode', { length: 20 }).notNull(), // 'upi' | 'card' | 'net_banking' | 'cash'
  transactionId: varchar('transaction_id', { length: 50 }).unique(),
  paymentDateTime: timestamp('payment_date_time').defaultNow().notNull(),
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('pending'), // 'pending' | 'success' | 'failed' | 'refunded'
  paymentRemark: varchar('payment_remark', { length: 100 }),
});

// 6.7 TBL_ChargingPoint
export const tblChargingPoint = pgTable('tbl_charging_point', {
  cpId: serial('cp_id').primaryKey(),
  cpoId: integer('cpo_id')
    .references(() => tblCpo.cpoId)
    .notNull(),
  stationName: varchar('station_name', { length: 50 }).notNull(),
  latitude: numeric('latitude', { precision: 9, scale: 6 }).notNull(),
  longitude: numeric('longitude', { precision: 9, scale: 6 }).notNull(),
  address: text('address').notNull(),
  city: varchar('city', { length: 50 }).notNull(),
  pincode: char('pincode', { length: 6 }).notNull(),
  consumerNum: varchar('consumer_num', { length: 30 }).notNull(),
  billOwnerName: varchar('bill_owner_name', { length: 30 }).notNull(),
  electricityBillUrl: varchar('electricity_bill_url', { length: 255 }).notNull(),
  chargerBrand: varchar('charger_brand', { length: 50 }).notNull(),
  serialNum: varchar('serial_num', { length: 50 }).notNull(),
  connectorType: varchar('connector_type', { length: 30 }).notNull(),
  powerKwh: numeric('power_kwh', { precision: 5, scale: 2 }).notNull(),
  verifyStatus: varchar('verify_status', { length: 20 }).notNull().default('pending'), // 'pending' | 'verified' | 'rejected' | 'deactivated'
  adminRemarks: varchar('admin_remarks', { length: 60 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at'),
  verifiedAt: timestamp('verified_at'),
});

// 6.8 TBL_ChargingPoint_IMG
export const tblChargingPointImg = pgTable('tbl_charging_point_img', {
  cpImgId: serial('cp_img_id').primaryKey(),
  cpId: integer('cp_id')
    .references(() => tblChargingPoint.cpId, { onDelete: 'cascade' })
    .notNull(),
  imgUrl: varchar('img_url', { length: 255 }).notNull(),
  uploadedOn: timestamp('uploaded_on').defaultNow().notNull(),
});

// 6.9 TBL_Advt_Plan
export const tblAdvtPlan = pgTable('tbl_advt_plan', {
  planId: serial('plan_id').primaryKey(),
  planName: varchar('plan_name', { length: 50 }).notNull(),
  advtFormat: varchar('advt_format', { length: 20 }).notNull(), // 'image' | 'gif' | 'video'
  location: varchar('location', { length: 30 }).notNull(), // 'home_page' | 'while_searching' | 'station_page' | 'other'
  price: numeric('price', { precision: 8, scale: 2 }).notNull(),
  planStatus: varchar('plan_status', { length: 20 }).notNull().default('active'), // 'active' | 'inactive'
  createdOn: timestamp('created_on').defaultNow().notNull(),
});

// 6.10 TBL_Advertisement
export const tblAdvertisement = pgTable('tbl_advertisement', {
  advtId: serial('advt_id').primaryKey(),
  cpoId: integer('cpo_id')
    .references(() => tblCpo.cpoId)
    .notNull(),
  planId: integer('plan_id')
    .references(() => tblAdvtPlan.planId)
    .notNull(),
  title: varchar('title', { length: 50 }).notNull(),
  advtFormat: varchar('advt_format', { length: 20 }).notNull(),
  advtUpload: varchar('advt_upload', { length: 255 }).notNull(),
  whereToPlace: varchar('where_to_place', { length: 30 }).notNull(),
  durationDays: integer('duration_days').notNull().default(7),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  status: varchar('status', { length: 20 }).notNull().default('pending'), // 'pending' | 'active' | 'expired' | 'deactivated'
  advtRegisteredOn: timestamp('advt_registered_on').defaultNow().notNull(),
});

// 6.11 TBL_Advt_Pay
export const tblAdvtPay = pgTable('tbl_advt_pay', {
  advtPayId: serial('advt_pay_id').primaryKey(),
  advtId: integer('advt_id')
    .references(() => tblAdvertisement.advtId)
    .notNull(),
  cpoId: integer('cpo_id')
    .references(() => tblCpo.cpoId)
    .notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  paymentMode: varchar('payment_mode', { length: 20 }).notNull(), // 'upi' | 'card' | 'netbanking'
  transactionId: varchar('transaction_id', { length: 50 }).notNull(),
  payDatetime: timestamp('pay_datetime').defaultNow().notNull(),
  payStatus: varchar('pay_status', { length: 20 }).notNull().default('pending'), // 'pending' | 'success' | 'failed'
  remarks: varchar('remarks', { length: 30 }),
});

// 6.12 TBL_Feedback
export const tblFeedback = pgTable('tbl_feedback', {
  feedbackId: serial('feedback_id').primaryKey(),
  memberId: integer('member_id').references(() => tblMember.memberId),
  cpoId: integer('cpo_id').references(() => tblCpo.cpoId),
  ratings: integer('ratings').notNull(),
  comments: varchar('comments', { length: 200 }),
  uploadedOn: timestamp('uploaded_on').defaultNow().notNull(),
  updatedOn: timestamp('updated_on'),
});

// 6.13 TBL_Complaint
export const tblComplaint = pgTable('tbl_complaint', {
  complaintId: serial('complaint_id').primaryKey(),
  memberId: integer('member_id').references(() => tblMember.memberId),
  cpoId: integer('cpo_id').references(() => tblCpo.cpoId),
  subject: varchar('subject', { length: 150 }).notNull(),
  description: text('description').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('open'), // 'open' | 'in_progress' | 'resolved'
  adminResponse: text('admin_response'),
  raisedOn: timestamp('raised_on').defaultNow().notNull(),
  resolvedOn: timestamp('resolved_on'),
});

// Drizzle Relations
export const memberRelations = relations(tblMember, ({ many }) => ({
  vehicles: many(tblVehicles),
  wishlist: many(tblWishlist),
  feedbacks: many(tblFeedback),
  complaints: many(tblComplaint),
}));

export const cpoRelations = relations(tblCpo, ({ many }) => ({
  chargingPoints: many(tblChargingPoint),
  advertisements: many(tblAdvertisement),
  advtPayments: many(tblAdvtPay),
  feedbacks: many(tblFeedback),
  complaints: many(tblComplaint),
}));

export const vehicleRelations = relations(tblVehicles, ({ one, many }) => ({
  seller: one(tblMember, {
    fields: [tblVehicles.memberId],
    references: [tblMember.memberId],
  }),
  images: many(tblVehicleImg),
}));

export const chargingPointRelations = relations(tblChargingPoint, ({ one, many }) => ({
  operator: one(tblCpo, {
    fields: [tblChargingPoint.cpoId],
    references: [tblCpo.cpoId],
  }),
  images: many(tblChargingPointImg),
}));
