import { Player, SettlementTransfer } from '../types/golf';

/**
 * Given each player's net dollar balance (+ means owed money, - means owes money),
 * calculates the minimum set of peer-to-peer payouts to settle the group cleanly.
 */
export function computeSettlements(
  players: Player[],
  netByPlayer: Record<string, number>
): SettlementTransfer[] {
  const nameById = new Map(players.map((p) => [p.id, p.name]));

  const creditors: { id: string; amount: number }[] = [];
  const debtors: { id: string; amount: number }[] = [];

  for (const player of players) {
    const net = Math.round((netByPlayer[player.id] ?? 0) * 100) / 100;
    if (net > 0.005) {
      creditors.push({ id: player.id, amount: net });
    } else if (net < -0.005) {
      debtors.push({ id: player.id, amount: Math.abs(net) });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];
    const pay = Math.round(Math.min(creditor.amount, debtor.amount) * 100) / 100;

    if (pay > 0.005) {
      transfers.push({
        fromPlayerId: debtor.id,
        fromPlayerName: nameById.get(debtor.id) ?? 'Player',
        toPlayerId: creditor.id,
        toPlayerName: nameById.get(creditor.id) ?? 'Player',
        amount: pay,
      });
    }

    creditor.amount = Math.round((creditor.amount - pay) * 100) / 100;
    debtor.amount = Math.round((debtor.amount - pay) * 100) / 100;

    if (creditor.amount <= 0.005) cIdx += 1;
    if (debtor.amount <= 0.005) dIdx += 1;
  }

  return transfers;
}
