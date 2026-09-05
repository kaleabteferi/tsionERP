export type CreditStatus = 'good' | 'near' | 'over';

// A supermarket is "near limit" past 80% of its credit_limit, "over limit"
// past 100%. Used for badges/alerts on Dashboard, Supermarkets, Receivables.
export function creditStatus(outstanding: number, creditLimit: number): CreditStatus {
  if (!creditLimit || creditLimit <= 0) return outstanding > 0 ? 'over' : 'good';
  if (outstanding > creditLimit) return 'over';
  if (outstanding > creditLimit * 0.8) return 'near';
  return 'good';
}

export function creditStatusLabel(status: CreditStatus): string {
  switch (status) {
    case 'over': return 'Over Limit';
    case 'near': return 'Near Limit';
    default: return 'Good';
  }
}

export function creditUsagePct(outstanding: number, creditLimit: number): number {
  if (!creditLimit || creditLimit <= 0) return outstanding > 0 ? 100 : 0;
  return Math.min(100, Math.round((outstanding / creditLimit) * 100));
}
