import { NextResponse } from "next/server";

import { buildDocFileName } from "@/lib/cuentas/docx";
import { createBillingAccountSchema } from "@/lib/cuentas/schema";
import { createBillingAccount, isDatabaseConfigured, listBillingAccounts } from "@/lib/cuentas/repository";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ accounts: [], databaseConfigured: false });
  }

  try {
    const accounts = await listBillingAccounts();

    return NextResponse.json({ accounts, databaseConfigured: true });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "No fue posible consultar las cuentas registradas.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Configura DATABASE_URL y ejecuta prisma db push antes de guardar cuentas." },
      { status: 503 },
    );
  }

  const json = await request.json();
  const parsed = createBillingAccountSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: parsed.error.issues[0]?.message ?? "Los datos del formulario no son validos.",
      },
      { status: 400 },
    );
  }

  try {
    const record = await createBillingAccount(parsed.data);

    return NextResponse.json(
      {
        id: record.id,
        fileName: buildDocFileName(parsed.data),
        downloadUrl: `/api/accounts/${record.id}/document`,
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "No fue posible guardar la cuenta.",
      },
      { status: 500 },
    );
  }
}
