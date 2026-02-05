
export interface ProductDetails {
  category: string;
  sellingPrice: number;
  productCost: number;
  length: number;
  breadth: number;
  height: number;
  daysToSell: number;
}

export interface ValidationErrors {
  sellingPrice?: string;
  productCost?: string;
  length?: string;
  breadth?: string;
  height?: string;
  daysToSell?: string;
}

export interface CalculationResult {
  inwardingFee: number;
  storageFee: number;
  fulfillmentFee: number;
  categoryCommission: number;
  totalCommission: number;
  settlementPrice: number;
  commissionPercentage: number;
  netProfit: number;
  marginPercentage: number;
}

export interface CommissionSlab {
  min: number;
  max: number | null;
  rate: number;
}

// Updated to match supported aspect ratios for nano banana series: "1:1", "3:4", "4:3", "9:16", and "16:9"
export type AspectRatio = "1:1" | "3:4" | "4:3" | "9:16" | "16:9";

export interface AIState {
  loading: boolean;
  response: string | null;
  imageUrl: string | null;
  thinking: boolean;
}
