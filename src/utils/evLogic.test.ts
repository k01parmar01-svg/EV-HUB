import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAdTotalPrice,
  calculateDistanceKm,
  computeCampaignWindow,
  estimateChargingCostINR,
  filterAndSortVehicles,
  formatINR,
  sanitizeImageUrl,
  validateIdProof,
  validatePhoneNo,
  validatePincode,
} from './evLogic';

test('formatINR formats Indian currency cleanly', () => {
  assert.equal(formatINR(1150000), '₹11,50,000');
  assert.equal(formatINR('95000'), '₹95,000');
});

test('calculateAdTotalPrice multiplies daily rate and clamps duration', () => {
  assert.equal(calculateAdTotalPrice(499, 7), 3493);
  assert.equal(calculateAdTotalPrice(1200, 0), 1200);
  assert.equal(calculateAdTotalPrice(-10, 5), 0);
});

test('computeCampaignWindow calculates accurate end date', () => {
  const result = computeCampaignWindow('2026-12-10', 14);
  assert.equal(result.startDate, '2026-12-10');
  assert.equal(result.endDate, '2026-12-24');
});

test('calculateDistanceKm computes distance between Ahmedabad landmarks accurately', () => {
  // Navrangpura to Vastral is roughly 10-13 km
  const km = calculateDistanceKm(23.0365, 72.5611, 22.9985, 72.6601);
  assert.ok(km > 9 && km < 14, `Expected 9-14 km, got ${km}`);
});

test('filterAndSortVehicles filters by type, city, maxPrice, and sorts', () => {
  const sample = [
    {
      vehicleId: 1,
      brand: 'Tata',
      model: 'Nexon EV Max',
      vehicleType: 'car',
      city: 'Ahmedabad',
      chargingPortType: 'CCS2',
      price: 1250000,
      rangeKm: 437,
      batteryHealthPercent: 95,
      manufactureYear: 2024,
      listedOn: '2026-10-01',
    },
    {
      vehicleId: 2,
      brand: 'Ather',
      model: '450X Gen 3',
      vehicleType: 'scooter',
      city: 'Surat',
      chargingPortType: 'Ather Grid / 5A',
      price: 112000,
      rangeKm: 146,
      batteryHealthPercent: 92,
      manufactureYear: 2023,
      listedOn: '2026-10-05',
    },
  ];

  const cars = filterAndSortVehicles(sample, { vehicleType: 'car' });
  assert.equal(cars.length, 1);
  assert.equal(cars[0].model, 'Nexon EV Max');

  const budget = filterAndSortVehicles(sample, { maxPrice: 200000 });
  assert.equal(budget.length, 1);
  assert.equal(budget[0].brand, 'Ather');

  const byPrice = filterAndSortVehicles(sample, { sortBy: 'price_asc' });
  assert.equal(byPrice[0].vehicleId, 2);
});

test('sanitizeImageUrl rejects javascript and data URIs', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)', '/fallback.jpg'), '/fallback.jpg');
  assert.equal(sanitizeImageUrl('data:text/html,<script>', '/fallback.jpg'), '/fallback.jpg');
  assert.equal(
    sanitizeImageUrl('/src/assets/images/ev_car_nexon.jpg', '/fallback.jpg'),
    '/src/assets/images/ev_car_nexon.jpg',
  );
});

test('validators check Indian pincode, phone, Aadhaar, and PAN formats', () => {
  assert.equal(validatePincode('380009'), true);
  assert.equal(validatePincode('3800'), false);
  assert.equal(validatePhoneNo('+919213503304'), true);
  assert.equal(validatePhoneNo('12345'), false);
  assert.equal(validateIdProof('aadhaar', '482910384712'), true);
  assert.equal(validateIdProof('pan', 'ABCDE1234F'), true);
  assert.equal(validateIdProof('pan', 'INVALID'), false);
  assert.equal(estimateChargingCostINR(40.5, 8), 324);
});
