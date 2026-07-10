import { z } from "zod";

export const createBillingAccountSchema = z
  .object({
    accountNumber: z.coerce.number().int().positive(),
    issueDate: z.string().date(),
    city: z.string().trim().min(3).max(120),
    beneficiaryName: z.string().trim().min(5).max(160),
    documentNumber: z.string().trim().min(5).max(40),
    amount: z.coerce.number().int().positive().max(999_999_999),
    amountText: z.string().trim().max(200).optional().or(z.literal("")),
    weekNumber: z.coerce.number().int().min(1).max(53),
    serviceStartDate: z.string().date(),
    serviceEndDate: z.string().date(),
    route: z.string().trim().min(3).max(40),
    conceptText: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((value) => value.serviceEndDate >= value.serviceStartDate, {
    message: "La fecha final no puede ser anterior a la inicial.",
    path: ["serviceEndDate"],
  });

export type CreateBillingAccountInput = z.infer<typeof createBillingAccountSchema>;
