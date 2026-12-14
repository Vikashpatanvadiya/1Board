export function matchesMemo(text: string, week: string, expectedHash: string): boolean {
  try { const memo = JSON.parse(text); return memo.week === week && memo.hash === expectedHash && Number.isFinite(memo.timestamp); } catch { return false; }
}
