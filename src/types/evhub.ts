// src/types/evhub.ts

export type UserRole = 'member' | 'cpo' | 'admin';

export interface AuthUser {
  role: UserRole;
  id: number;
  memberId?: number;
  cpoId?: number;
  fullName: string;
  ownerName?: string;
  email: string;
  phoneNo: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  idProofType?: string;
  idProofNum?: string;
  idProofDoc?: string;
  securityQuestion?: string;
  accountStatus: string;
  deactivationReason?: string | null;
  registeredOn?: string;
  profilePhotoDocUrl?: string | null;
}

export interface VehicleListing {
  vehicleId: number;
  memberId: number;
  vehicleType: 'scooter' | 'bike' | 'car' | 'e_rickshaw' | string;
  brand: string;
  model: string;
  manufactureYear: number;
  batteryCapacityKwh: number;
  rangeKm: number | null;
  chargingPortType: string;
  batteryHealthPercent: number | null;
  odometerReading: number;
  numOfOwners: number;
  rcAvailable: string | null;
  color: string | null;
  homeChargingTime: number;
  topSpeed: number | null;
  weight: number | null;
  powerConsumptionPerCharge: number | null;
  price: number;
  city: string;
  description: string | null;
  verifyStatus: string;
  rejectionReason: string | null;
  listedOn: string;
  updatedOn: string | null;
  images: string[];
  sellerName: string;
  sellerCity: string;
  sellerPhone: string | null;
  sellerEmail: string | null;
}

export interface ChargingPoint {
  cpId: number;
  cpoId: number;
  stationName: string;
  latitude: number;
  longitude: number;
  address: string;
  city: string;
  pincode: string;
  chargerBrand: string;
  serialNum: string;
  connectorType: string;
  powerKwh: number;
  verifyStatus: string;
  adminRemarks: string | null;
  createdAt: string;
  verifiedAt: string | null;
  operatorName: string;
  operatorPhone: string | null;
  images: string[];
  consumerNum?: string;
  billOwnerName?: string;
  electricityBillUrl?: string;
}

export interface AdvtPlan {
  planId: number;
  planName: string;
  advtFormat: 'image' | 'gif' | 'video' | string;
  location: 'home_page' | 'while_searching' | 'station_page' | 'other' | string;
  price: number;
  planStatus: 'active' | 'inactive' | string;
  createdOn: string;
}

export interface Advertisement {
  advtId: number;
  cpoId: number;
  planId: number;
  title: string;
  advtFormat: string;
  advtUpload: string;
  whereToPlace: string;
  durationDays: number;
  price: number;
  startDate: string | null;
  endDate: string | null;
  status: string;
  advtRegisteredOn: string;
  cpoName: string;
  cpoCity: string;
  planName: string;
}

export interface VehiclePayment {
  paymentId: number;
  vehicleId: number;
  buyerId: number;
  sellerId: number;
  amount: number;
  paymentMode: string;
  transactionId: string | null;
  paymentDateTime: string;
  paymentStatus: string;
  paymentRemark: string | null;
  vehicleTitle: string;
  buyerName: string;
  sellerName: string;
}

export interface AdvtPayment {
  advtPayId: number;
  advtId: number;
  cpoId: number;
  amount: number;
  paymentMode: string;
  transactionId: string;
  payDatetime: string;
  payStatus: string;
  remarks: string | null;
  advtTitle: string;
  cpoName: string;
}

export interface FeedbackEntry {
  feedbackId: number;
  memberId: number | null;
  cpoId: number | null;
  ratings: number;
  comments: string | null;
  uploadedOn: string;
  updatedOn: string | null;
  authorName: string;
  authorRole: string;
  authorCity: string;
}

export interface ComplaintEntry {
  complaintId: number;
  memberId: number | null;
  cpoId: number | null;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | string;
  adminResponse: string | null;
  raisedOn: string;
  resolvedOn: string | null;
  raisedBy: string;
  raisedByRole: string;
}

export interface PlatformStats {
  approvedVehicles: number;
  verifiedStations: number;
  activeOperators: number;
  activeMembers: number;
  avgRating: number;
  feedbackCount: number;
}

export type ActiveRoute = 'home' | 'marketplace' | 'chargers' | 'community' | 'portal';
