import { Suspense } from "react";
import { SolanaNewspaper } from "@/components/modules/market/SolanaNewspaper";
export default function NewsPage() { return <Suspense fallback={<p className="py-10 text-fg-soft">Opening Solana News…</p>}><SolanaNewspaper /></Suspense>; }
