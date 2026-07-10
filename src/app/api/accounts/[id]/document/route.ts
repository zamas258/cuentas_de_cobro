import { NextResponse } from "next/server";

import { buildDocFileName, generateBillingAccountDocx } from "@/lib/cuentas/docx";
import { getBillingAccountById, isDatabaseConfigured } from "@/lib/cuentas/repository";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ id: string }>;
  },
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "La base de datos aun no esta configurada." },
      { status: 503 },
    );
  }

  const { id } = await context.params;
  const record = await getBillingAccountById(id);

  if (!record) {
    return NextResponse.json({ message: "La cuenta solicitada no existe." }, { status: 404 });
  }

  const buffer = await generateBillingAccountDocx(record);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${buildDocFileName(record)}"`,
      "Cache-Control": "no-store",
    },
  });
}
