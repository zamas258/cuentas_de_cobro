export type AccountSummary = {
  id: string;
  accountNumber: number;
  issueDate: string;
  beneficiaryName: string;
  documentNumber: string;
  amount: number;
  route: string;
  weekNumber: number;
  createdAt: string;
};

export type BeneficiarySummary = {
  id: string;
  name: string;
  documentNumber: string;
};

export type CreateBillingAccountPayload = {
  accountNumber: number;
  issueDate: string;
  city: string;
  beneficiaryName: string;
  documentNumber: string;
  amount: number;
  amountText?: string;
  weekNumber: number;
  serviceStartDate: string;
  serviceEndDate: string;
  route: string;
  conceptText?: string;
};

export type DocxTemplateData = {
  issuePlaceDate: string;
  accountNumber: string;
  beneficiaryName: string;
  documentNumber: string;
  amountNumber: string;
  amountText: string;
  serviceDescription: string;
};
