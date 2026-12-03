export interface MemberPurchase {
  id: string;
  cycle_id: string;
  invoice_number: string;
  eligible_gold_value_paise: number;
  making_charges_paise: number;
  discount_rate: number;
  discount_amount_paise: number;
  final_making_charges_paise: number;
  milestone_number: number;
  status: string;
  created_at: string;
  finalized_at: string | null;
}

export interface Stamp {
  milestone: number;
  rate: number;
  invoice: string;
  purchase: string;
  earned: string;
}

export interface Wallet {
  cycle: number;
  state: string;
  rates: number[];
  minimum: number;
  restart: boolean;
  earned: Stamp[];
  totalSavings: string;
  cycleSavings: string;
  totalPurchases: number;
  last: MemberPurchase | null;
}

export interface Claim {
  id: string;
  invoice_number: string;
  gold: number;
  making: number;
  rate: number;
  discount: number;
  final: number;
  milestone: number;
  status: string;
  expires_at: string;
}

export interface Notice {
  id: string;
  template: string;
  created_at: string;
  read_at: string | null;
  payload: {invoice?: string; rate?: number; discount?: number; milestone?: number};
}
