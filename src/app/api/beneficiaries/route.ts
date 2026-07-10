import { NextResponse } from "next/server";

import { isDatabaseConfigured, listBeneficiaries } from "@/lib/cuentas/repository";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ beneficiaries: [], databaseConfigured: false });
  }

  try {
    const beneficiaries = await listBeneficiaries();

    return NextResponse.json({ beneficiaries, databaseConfigured: true });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "No fue posible consultar los beneficiarios.",
      },
      { status: 500 },
    );
  }
}