/**
 * Client-side PREVIEW of the contract formula (03_API_CONTRACT business invariants).
 * The server remains the source of truth; it recomputes on accept.
 *   netProceeds = price × qty − transport − storage   (transport/storage are fixed charges)
 *   netProfit   = netProceeds − costPerKg × qty
 */
export function offerBreakdown(pricePerKg: number, quantityKg: number, costPerKg: number | undefined, transportCost: number, storageCost: number) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const revenue = round(pricePerKg * quantityKg);
  const production = costPerKg === undefined ? null : round(costPerKg * quantityKg);
  const netProceeds = round(revenue - transportCost - storageCost);
  const netProfit = production === null ? null : round(netProceeds - production);
  return { revenue, production, transportCost, storageCost, netProceeds, netProfit };
}
