// src/db/seed.ts
// Idempotent domain-authentic seeder for EV Hub (Ahmedabad & Gujarat EV ecosystem)
import { count } from 'drizzle-orm';
import { db } from './index.ts';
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
  tblVehiPay,
  tblVehicleImg,
  tblVehicles,
  tblWishlist,
} from './schema.ts';
import { hashSecret } from '../lib/security.ts';

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_ev_showroom_1796935888396.jpg',
  nexon: '/src/assets/images/ev_car_nexon_1796935890706.jpg',
  mgZs: '/src/assets/images/ev_car_mg_zs_1796935890731.jpg',
  scooter: '/src/assets/images/ev_scooter_ather_1796935889827.jpg',
  bike: '/src/assets/images/ev_bike_revolt_1796935890671.jpg',
  chargerHub: '/src/assets/images/charging_station_hub_1796935892388.jpg',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingVehicles = await db.select({ value: count() }).from(tblVehicles);
  if ((existingVehicles[0]?.value ?? 0) > 0) {
    return;
  }

  const demoPasswordHash = hashSecret('EvHub@2026');
  const demoAnswerHash = hashSecret('ahmedabad');

  await db.transaction(async (tx) => {
    const existingInTx = await tx.select({ value: count() }).from(tblMember);
    if ((existingInTx[0]?.value ?? 0) > 0) {
      return;
    }

    // 1. Seed Members (Seller/Buyer members — Admin account is claimed or accessed via Google Sign-In)
    const insertedMembers = await tx
      .insert(tblMember)
      .values([
        {
          role: 'member',
          fullName: 'Aarav Patel',
          email: 'aarav.patel@evhub.in',
          phoneNo: '+919825011402',
        password: demoPasswordHash,
        address: '14 Shivalik Enclave, Near St. Xavier College Road, Navrangpura',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380009',
        securityQuestion: 'Which city were you born in?',
        securityAnswer: demoAnswerHash,
        accountStatus: 'active',
      },
      {
        role: 'member',
        fullName: 'Meera Desai',
        email: 'meera.desai@evhub.in',
        phoneNo: '+919879144210',
        password: demoPasswordHash,
        address: 'B-402 Skyview Residency, Prahlad Nagar',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380015',
        securityQuestion: 'Which city were you born in?',
        securityAnswer: demoAnswerHash,
        accountStatus: 'active',
      },
      {
        role: 'member',
        fullName: 'Rohan Mehta',
        email: 'rohan.mehta@evhub.in',
        phoneNo: '+919909422188',
        password: demoPasswordHash,
        address: '28 Vesu Canal Road, Piplod',
        city: 'Surat',
        state: 'Gujarat',
        pincode: '395007',
        securityQuestion: 'Which city were you born in?',
        securityAnswer: demoAnswerHash,
        accountStatus: 'active',
      },
    ])
    .returning();

  const [aarav, meera, rohan] = insertedMembers;

  // 2. Seed CPOs (Charging Point Operators)
  const insertedCpos = await tx
    .insert(tblCpo)
    .values([
      {
        ownerName: 'Vikram Shah (VoltGrid Gujarat)',
        email: 'vikram@voltgrid.in',
        phoneNo: '+919824055910',
        password: demoPasswordHash,
        address: '414 Rudra Business Park, Mahadevnagar Tekra, Vastral',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '382418',
        idProofType: 'pan',
        idProofNum: 'ABCPV4821K',
        idProofDoc: '/docs/cpo/pan-vikram-shah.pdf',
        securityQuestion: 'Which city were you born in?',
        securityAnswer: demoAnswerHash,
        accountStatus: 'active',
      },
      {
        ownerName: 'Priya Joshi (Sabarmati FastCharge)',
        email: 'priya@sabarmaticharge.in',
        phoneNo: '+919898312744',
        password: demoPasswordHash,
        address: 'Plot 19, SG Highway Commercial Plaza, Bodakdev',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380054',
        idProofType: 'aadhaar',
        idProofNum: '481920471829',
        idProofDoc: '/docs/cpo/aadhaar-priya-joshi.pdf',
        securityQuestion: 'Which city were you born in?',
        securityAnswer: demoAnswerHash,
        accountStatus: 'active',
      },
    ])
    .returning();

  const [vikramCpo, priyaCpo] = insertedCpos;

  // 3. Seed Vehicles (Approved + 1 Pending for Admin moderation queue)
  const insertedVehicles = await tx
    .insert(tblVehicles)
    .values([
      {
        memberId: aarav.memberId,
        vehicleType: 'car',
        brand: 'Tata',
        model: 'Nexon EV Empowered+ LR',
        manufactureYear: 2024,
        batteryCapacityKwh: '40.50',
        rangeKm: 465,
        chargingPortType: 'CCS2',
        batteryHealthPercent: 97,
        odometerReading: 11400,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Pristine White',
        homeChargingTime: '6.50',
        topSpeed: '150.00',
        weight: '1400.00',
        powerConsumptionPerCharge: '40.50',
        price: '1345000.00',
        city: 'Ahmedabad',
        description:
          'Single-owner Nexon EV LR with 7.2kW wallbox charger, complete Tata service records, and zero accidents.',
        verifyStatus: 'approved',
      },
      {
        memberId: meera.memberId,
        vehicleType: 'car',
        brand: 'MG',
        model: 'ZS EV Exclusive Pro',
        manufactureYear: 2023,
        batteryCapacityKwh: '50.30',
        rangeKm: 461,
        chargingPortType: 'CCS2',
        batteryHealthPercent: 95,
        odometerReading: 19800,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Glaze Slate Blue',
        homeChargingTime: '8.50',
        topSpeed: '175.00',
        weight: '1610.00',
        powerConsumptionPerCharge: '50.30',
        price: '1690000.00',
        city: 'Ahmedabad',
        description:
          'Panoramic sunroof, ADAS Level 2, verified battery warranty valid until 2031, GarageWale inspected.',
        verifyStatus: 'approved',
      },
      {
        memberId: aarav.memberId,
        vehicleType: 'scooter',
        brand: 'Ather',
        model: '450X Gen 3 (3.7 kWh)',
        manufactureYear: 2024,
        batteryCapacityKwh: '3.70',
        rangeKm: 150,
        chargingPortType: 'Ather Grid / 5A',
        batteryHealthPercent: 96,
        odometerReading: 4850,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Space Grey',
        homeChargingTime: '4.30',
        topSpeed: '90.00',
        weight: '111.60',
        powerConsumptionPerCharge: '3.70',
        price: '118000.00',
        city: 'Ahmedabad',
        description:
          'Pro Pack active with Google Maps navigation, Warp mode, and portable home charger included.',
        verifyStatus: 'approved',
      },
      {
        memberId: rohan.memberId,
        vehicleType: 'bike',
        brand: 'Revolt',
        model: 'RV400 BRZ',
        manufactureYear: 2023,
        batteryCapacityKwh: '3.24',
        rangeKm: 150,
        chargingPortType: '15A Portable',
        batteryHealthPercent: 93,
        odometerReading: 7900,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Cosmic Black',
        homeChargingTime: '4.50',
        topSpeed: '85.00',
        weight: '108.00',
        powerConsumptionPerCharge: '3.24',
        price: '104000.00',
        city: 'Surat',
        description:
          'Removable lithium-ion battery, fresh Pirelli tyres, ideal daily urban commuter with low running cost.',
        verifyStatus: 'approved',
      },
      {
        memberId: meera.memberId,
        vehicleType: 'car',
        brand: 'Tata',
        model: 'Tiago EV XZ+ Tech Lux',
        manufactureYear: 2024,
        batteryCapacityKwh: '24.00',
        rangeKm: 315,
        chargingPortType: 'CCS2',
        batteryHealthPercent: 98,
        odometerReading: 6200,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Daytona White',
        homeChargingTime: '3.60',
        topSpeed: '120.00',
        weight: '1235.00',
        powerConsumptionPerCharge: '24.00',
        price: '840000.00',
        city: 'Gandhinagar',
        description:
          'Compact city EV with 7.2kW AC fast charger, leatherette seats, and ZConnect telematics.',
        verifyStatus: 'approved',
      },
      {
        memberId: rohan.memberId,
        vehicleType: 'scooter',
        brand: 'Ola Electric',
        model: 'S1 Pro Gen 2',
        manufactureYear: 2024,
        batteryCapacityKwh: '4.00',
        rangeKm: 195,
        chargingPortType: 'Hypercharger / 5A',
        batteryHealthPercent: 94,
        odometerReading: 5100,
        numOfOwners: 1,
        rcAvailable: 'yes',
        color: 'Matte Graphite',
        homeChargingTime: '6.50',
        topSpeed: '120.00',
        weight: '116.00',
        powerConsumptionPerCharge: '4.00',
        price: '112000.00',
        city: 'Vadodara',
        description:
          'Flat footboard Gen 2 chassis, Hyper mode, MoveOS 4 cruise control, complete insurance.',
        verifyStatus: 'pending',
      },
    ])
    .returning();

  const imageMap = [
    GENERATED_IMAGES.nexon,
    GENERATED_IMAGES.mgZs,
    GENERATED_IMAGES.scooter,
    GENERATED_IMAGES.bike,
    GENERATED_IMAGES.nexon,
    GENERATED_IMAGES.scooter,
  ];

  await tx.insert(tblVehicleImg).values(
    insertedVehicles.map((v, idx) => ({
      vehicleId: v.vehicleId,
      imgUrl: imageMap[idx] ?? GENERATED_IMAGES.nexon,
    })),
  );

  // 4. Seed Wishlist & Sample Completed Vehicle Payment
  await tx.insert(tblWishlist).values([
    { memberId: aarav.memberId, vehicleId: insertedVehicles[1].vehicleId },
    { memberId: meera.memberId, vehicleId: insertedVehicles[2].vehicleId },
  ]);

  await tx.insert(tblVehiPay).values([
    {
      vehicleId: insertedVehicles[4].vehicleId,
      buyerId: aarav.memberId,
      sellerId: meera.memberId,
      amount: '25000.00',
      paymentMode: 'upi',
      transactionId: 'EVH-VEH-849201-A91B',
      paymentStatus: 'success',
      paymentRemark: 'Booking token confirmed via UPI escrow',
    },
  ]);

  // 5. Seed Charging Points (Verified + 1 Pending for Admin Verification)
  const insertedCps = await tx
    .insert(tblChargingPoint)
    .values([
      {
        cpoId: priyaCpo.cpoId,
        stationName: 'Navrangpura Xavier Plaza DC Hub',
        latitude: '23.036500',
        longitude: '72.561100',
        address: 'Commerce Six Roads, Near St. Xavier College, Navrangpura',
        city: 'Ahmedabad',
        pincode: '380009',
        consumerNum: 'TOR-AHM-88294102',
        billOwnerName: 'Priya Joshi',
        electricityBillUrl: '/docs/bills/torrent-navrangpura-2026.pdf',
        chargerBrand: 'Exicom Harmony',
        serialNum: 'EXC-60KW-AHM01',
        connectorType: 'CCS2',
        powerKwh: '60.00',
        verifyStatus: 'verified',
        adminRemarks: 'Consumer number verified against Torrent Power bill.',
        verifiedAt: new Date(),
      },
      {
        cpoId: vikramCpo.cpoId,
        stationName: 'Vastral Rudra Business Park FastCharge',
        latitude: '22.998500',
        longitude: '72.660100',
        address: 'Rudra Business Park, Mahadevnagar Tekra, Vastral',
        city: 'Ahmedabad',
        pincode: '382418',
        consumerNum: 'TOR-AHM-77412095',
        billOwnerName: 'Vikram Shah',
        electricityBillUrl: '/docs/bills/torrent-vastral-2026.pdf',
        chargerBrand: 'Delta UltraFast',
        serialNum: 'DLT-120KW-VAS04',
        connectorType: 'CCS2',
        powerKwh: '120.00',
        verifyStatus: 'verified',
        adminRemarks: 'GarageWale partner station verified.',
        verifiedAt: new Date(),
      },
      {
        cpoId: priyaCpo.cpoId,
        stationName: 'SG Highway Bodakdev EV Lounge',
        latitude: '23.041700',
        longitude: '72.507400',
        address: 'SG Highway Service Lane, Opp. Rajpath Club, Bodakdev',
        city: 'Ahmedabad',
        pincode: '380054',
        consumerNum: 'TOR-AHM-66320188',
        billOwnerName: 'Priya Joshi',
        electricityBillUrl: '/docs/bills/torrent-sg-2026.pdf',
        chargerBrand: 'ABB Terra AC/DC',
        serialNum: 'ABB-50KW-SGH09',
        connectorType: 'Type 2',
        powerKwh: '22.00',
        verifyStatus: 'verified',
        adminRemarks: 'Verified active dual Type-2 AC station.',
        verifiedAt: new Date(),
      },
      {
        cpoId: vikramCpo.cpoId,
        stationName: 'GIFT City Tower One Charging Bay',
        latitude: '23.162800',
        longitude: '72.683600',
        address: 'GIFT One Parking Level 1, GIFT City',
        city: 'Gandhinagar',
        pincode: '382355',
        consumerNum: 'GIFT-PWR-9910442',
        billOwnerName: 'Vikram Shah',
        electricityBillUrl: '/docs/bills/gift-city-2026.pdf',
        chargerBrand: 'Statiq Pro DC',
        serialNum: 'STQ-60KW-GFT02',
        connectorType: 'CCS2',
        powerKwh: '60.00',
        verifyStatus: 'verified',
        adminRemarks: 'GIFT Power utility bill matched.',
        verifiedAt: new Date(),
      },
      {
        cpoId: vikramCpo.cpoId,
        stationName: 'Vesu Surat Express ChargePoint',
        latitude: '21.145800',
        longitude: '72.775100',
        address: 'VIP Road, Near VR Mall, Vesu',
        city: 'Surat',
        pincode: '395007',
        consumerNum: 'DGVCL-SRT-5519082',
        billOwnerName: 'Vikram Shah',
        electricityBillUrl: '/docs/bills/dgvcl-surat-2026.pdf',
        chargerBrand: 'ChargeZone Hyper',
        serialNum: 'CGZ-30KW-SRT11',
        connectorType: 'CHAdeMO',
        powerKwh: '30.00',
        verifyStatus: 'verified',
        adminRemarks: 'Verified multi-standard hub.',
        verifiedAt: new Date(),
      },
      {
        cpoId: priyaCpo.cpoId,
        stationName: 'Prahlad Nagar Corporate Park Hub',
        latitude: '23.012400',
        longitude: '72.510500',
        address: '100 Feet Anand Nagar Road, Prahlad Nagar',
        city: 'Ahmedabad',
        pincode: '380015',
        consumerNum: 'TOR-AHM-51209334',
        billOwnerName: 'Priya Joshi',
        electricityBillUrl: '/docs/bills/torrent-prahlad-2026.pdf',
        chargerBrand: 'Tata Power EZ Charge',
        serialNum: 'TPE-50KW-PRN03',
        connectorType: 'CCS2',
        powerKwh: '50.00',
        verifyStatus: 'pending',
        adminRemarks: null,
      },
    ])
    .returning();

  await tx.insert(tblChargingPointImg).values(
    insertedCps.map((cp) => ({
      cpId: cp.cpId,
      imgUrl: GENERATED_IMAGES.chargerHub,
    })),
  );

  // 6. Seed Advertisement Plans (6.9 TBL_Advt_Plan)
  const insertedPlans = await tx
    .insert(tblAdvtPlan)
    .values([
      {
        planName: 'Home Page Showcase Banner',
        advtFormat: 'image',
        location: 'home_page',
        price: '799.00',
        planStatus: 'active',
      },
      {
        planName: 'Marketplace Search Spotlight',
        advtFormat: 'image',
        location: 'while_searching',
        price: '499.00',
        planStatus: 'active',
      },
      {
        planName: 'Station Directory Featured Card',
        advtFormat: 'gif',
        location: 'station_page',
        price: '599.00',
        planStatus: 'active',
      },
      {
        planName: 'EV Video Campaign Hero',
        advtFormat: 'video',
        location: 'home_page',
        price: '1299.00',
        planStatus: 'active',
      },
    ])
    .returning();

  // 7. Seed Advertisements & Ad Payments (6.10 & 6.11)
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const insertedAds = await tx
    .insert(tblAdvertisement)
    .values([
      {
        cpoId: vikramCpo.cpoId,
        planId: insertedPlans[0].planId,
        title: '120kW Vastral FastCharge — 20% Off Night Tariff',
        advtFormat: 'image',
        advtUpload: GENERATED_IMAGES.chargerHub,
        whereToPlace: 'home_page',
        durationDays: 14,
        price: '11186.00',
        startDate: today,
        endDate: nextMonth,
        status: 'active',
      },
      {
        cpoId: priyaCpo.cpoId,
        planId: insertedPlans[2].planId,
        title: 'Navrangpura Xavier Plaza CCS2 — 80% in 38 Min',
        advtFormat: 'image',
        advtUpload: GENERATED_IMAGES.hero,
        whereToPlace: 'station_page',
        durationDays: 10,
        price: '5990.00',
        startDate: today,
        endDate: nextMonth,
        status: 'active',
      },
    ])
    .returning();

  await tx.insert(tblAdvtPay).values([
    {
      advtId: insertedAds[0].advtId,
      cpoId: vikramCpo.cpoId,
      amount: '11186.00',
      paymentMode: 'upi',
      transactionId: 'EVH-ADV-910244-F21C',
      payStatus: 'success',
      remarks: 'Activated on UPI payment',
    },
    {
      advtId: insertedAds[1].advtId,
      cpoId: priyaCpo.cpoId,
      amount: '5990.00',
      paymentMode: 'card',
      transactionId: 'EVH-ADV-910388-C78E',
      payStatus: 'success',
      remarks: 'Verified corporate card',
    },
  ]);

  // 8. Seed Feedback (6.12 TBL_Feedback)
  await tx.insert(tblFeedback).values([
    {
      memberId: aarav.memberId,
      cpoId: null,
      ratings: 5,
      comments:
        'Battery health percentage and verified seller RC checks made buying my Nexon EV completely transparent.',
    },
    {
      memberId: meera.memberId,
      cpoId: null,
      ratings: 5,
      comments:
        'Finally a dedicated EV-only marketplace without sifting through petrol cars, plus live CCS2 station discovery.',
    },
    {
      memberId: null,
      cpoId: vikramCpo.cpoId,
      ratings: 4,
      comments:
        'The electricity bill verification builds genuine driver trust and our Vastral station ad drove 3x more check-ins.',
    },
  ]);

  // 9. Seed Complaints (6.13 TBL_Complaint)
  await tx.insert(tblComplaint).values([
    {
      memberId: rohan.memberId,
      cpoId: null,
      subject: 'Update odometer proof on Surat Revolt RV400 listing',
      description:
        'I uploaded a clearer dashboard photo showing 7,900 km and want to confirm it reflects on the public spec sheet.',
      status: 'resolved',
      adminResponse:
        'Verified your updated dashboard record and refreshed the listing specifications.',
      resolvedOn: new Date(),
    },
    {
      memberId: null,
      cpoId: priyaCpo.cpoId,
      subject: 'Pending verification for Prahlad Nagar 50kW CCS2 hub',
      description:
        'Uploaded the Torrent Power commercial bill yesterday; requesting expedited review before weekend launch.',
      status: 'open',
      adminResponse: null,
    },
  ]);
  });
}
