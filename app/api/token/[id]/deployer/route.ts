import { NextResponse } from "next/server";
import { getDeployerHistory } from "@/lib/solana/deployer";
export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json(await getDeployerHistory("")); }
