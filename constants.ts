
import { CommissionSlab } from './types';

export const BUSINESS_CATEGORIES = [
  "Home Needs - Furnishing",
  "Electronics & Appliances",
  "Groceries & Essentials",
  "Personal Care",
  "Kitchenware",
  "Stationery",
  "Toys & Games"
];

export const COMMISSION_SLABS: CommissionSlab[] = [
  { min: 0, max: 300, rate: 0.02 },
  { min: 300, max: 400, rate: 0.04 },
  { min: 400, max: 500, rate: 0.06 },
  { min: 500, max: 700, rate: 0.08 },
  { min: 700, max: 900, rate: 0.13 },
  { min: 900, max: 1200, rate: 0.16 },
  { min: 1200, max: null, rate: 0.18 }
];

export const FIXED_INWARDING_FEE = 5;
export const FIXED_FULFILLMENT_FEE = 50;
export const STORAGE_FEE_RATE_PER_CM3_PER_DAY = 0.00051; // Derived from image example
