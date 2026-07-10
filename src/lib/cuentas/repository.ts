import { prisma } from "@/lib/prisma";
import { normalizeBeneficiaryName } from "@/lib/cuentas/formatters";
import { toDatabaseDate, toDateInputValue } from "@/lib/cuentas/formatters";
import type {
  AccountSummary,
  BeneficiarySummary,
  CreateBillingAccountPayload,
} from "@/lib/cuentas/types";

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function listBillingAccounts(): Promise<AccountSummary[]> {
  const records = await prisma.billingAccount.findMany({
    include: {
      beneficiary: true,
    },
    orderBy: [{ accountNumber: "desc" }],
    take: 20,
  });

  return records.map((record) => ({
    id: record.id,
    accountNumber: record.accountNumber,
    issueDate: toDateInputValue(record.issueDate),
    beneficiaryName: record.beneficiary.name,
    documentNumber: record.beneficiary.documentNumber,
    amount: record.amount,
    route: record.route,
    weekNumber: record.weekNumber,
    createdAt: record.createdAt.toISOString(),
  }));
}

export async function listBeneficiaries(): Promise<BeneficiarySummary[]> {
  const records = await prisma.beneficiary.findMany({
    orderBy: [{ name: "asc" }],
  });

  return records.map((record) => ({
    id: record.id,
    name: record.name,
    documentNumber: record.documentNumber,
  }));
}

export async function createBillingAccount(payload: CreateBillingAccountPayload) {
  const beneficiaryName = normalizeBeneficiaryName(payload.beneficiaryName);
  const documentNumber = payload.documentNumber.trim();

  return prisma.billingAccount.create({
    data: {
      accountNumber: payload.accountNumber,
      issueDate: toDatabaseDate(payload.issueDate),
      city: payload.city,
      beneficiary: {
        connectOrCreate: {
          where: {
            documentNumber,
          },
          create: {
            name: beneficiaryName,
            documentNumber,
          },
        },
      },
      amount: payload.amount,
      amountText: payload.amountText ?? "",
      weekNumber: payload.weekNumber,
      serviceStartDate: toDatabaseDate(payload.serviceStartDate),
      serviceEndDate: toDatabaseDate(payload.serviceEndDate),
      route: payload.route,
      conceptText: payload.conceptText ?? "",
    },
    include: {
      beneficiary: true,
    },
  });
}

export async function getBillingAccountById(id: string) {
  const record = await prisma.billingAccount.findUnique({
    where: { id },
    include: {
      beneficiary: true,
    },
  });

  if (!record) {
    return null;
  }

  return {
    id: record.id,
    accountNumber: record.accountNumber,
    issueDate: toDateInputValue(record.issueDate),
    city: record.city,
    beneficiaryName: record.beneficiary.name,
    documentNumber: record.beneficiary.documentNumber,
    amount: record.amount,
    amountText: record.amountText,
    weekNumber: record.weekNumber,
    serviceStartDate: toDateInputValue(record.serviceStartDate),
    serviceEndDate: toDateInputValue(record.serviceEndDate),
    route: record.route,
    conceptText: record.conceptText,
    createdAt: record.createdAt.toISOString(),
  };
}
