"use client";

import { useEffect, useState, useTransition } from "react";

import styles from "@/app/page.module.css";
import {
  buildServiceDescription,
  formatIssuePlaceDate,
  formatPesoAmount,
  normalizeAmountText,
  numberToSpanishWords,
  toDateInputValue,
} from "@/lib/cuentas/formatters";
import type { AccountSummary, CreateBillingAccountPayload } from "@/lib/cuentas/types";
import type { BeneficiarySummary } from "@/lib/cuentas/types";

type AccountsResponse = {
  accounts: AccountSummary[];
  databaseConfigured: boolean;
  message?: string;
};

type BeneficiariesResponse = {
  beneficiaries: BeneficiarySummary[];
  databaseConfigured: boolean;
  message?: string;
};

type CreateResponse = {
  id: string;
  fileName: string;
  downloadUrl: string;
  message?: string;
};

const todayValue = toDateInputValue(new Date());

const defaultForm: CreateBillingAccountPayload = {
  accountNumber: 1,
  issueDate: todayValue,
  city: "Manizales - Caldas",
  beneficiaryName: "",
  documentNumber: "",
  amount: 0,
  amountText: "",
  weekNumber: 1,
  serviceStartDate: todayValue,
  serviceEndDate: todayValue,
  route: "",
  conceptText: "",
};

export function CuentaGenerator() {
  const [form, setForm] = useState<CreateBillingAccountPayload>(defaultForm);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiarySummary[]>([]);
  const [status, setStatus] = useState("Cargando historial...");
  const [databaseConfigured, setDatabaseConfigured] = useState(true);
  const [amountTextTouched, setAmountTextTouched] = useState(false);
  const [conceptTouched, setConceptTouched] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;

    async function loadAccounts() {
      const [accountsResponse, beneficiariesResponse] = await Promise.all([
        fetch("/api/accounts", { cache: "no-store" }),
        fetch("/api/beneficiaries", { cache: "no-store" }),
      ]);
      const data = (await accountsResponse.json()) as AccountsResponse;
      const beneficiariesData = (await beneficiariesResponse.json()) as BeneficiariesResponse;

      if (cancelled) {
        return;
      }

      if (!accountsResponse.ok) {
        setStatus(data.message ?? "No fue posible cargar el historial.");
        return;
      }

      setAccounts(data.accounts);
      setDatabaseConfigured(data.databaseConfigured);
      if (beneficiariesResponse.ok) {
        setBeneficiaries(beneficiariesData.beneficiaries);
      }
      setStatus(data.databaseConfigured ? "Listo para generar cuentas." : "Falta configurar la base de datos.");
    }

    loadAccounts().catch((error) => {
      if (!cancelled) {
        setStatus(error instanceof Error ? error.message : "No fue posible cargar el historial.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const suggestedAmountText = form.amount > 0 ? normalizeAmountText(numberToSpanishWords(form.amount)) : "";
  const resolvedAmountText = amountTextTouched ? form.amountText ?? "" : suggestedAmountText;
  const suggestedConceptText =
    form.weekNumber > 0 && form.route.trim()
      ? buildServiceDescription(form.weekNumber, form.serviceStartDate, form.serviceEndDate, form.route)
      : "";
  const resolvedConceptText = conceptTouched ? form.conceptText ?? "" : suggestedConceptText;

  function updateField<Key extends keyof CreateBillingAccountPayload>(field: Key, value: CreateBillingAccountPayload[Key]) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function syncBeneficiaryByDocument(documentNumber: string) {
    const match = beneficiaries.find((beneficiary) => beneficiary.documentNumber === documentNumber.trim());

    if (!match) {
      return;
    }

    setForm((current) => ({
      ...current,
      beneficiaryName: current.beneficiaryName.trim() ? current.beneficiaryName : match.name,
      documentNumber: match.documentNumber,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("Guardando cuenta y preparando el Word...");

    const payload: CreateBillingAccountPayload = {
      ...form,
      amountText: resolvedAmountText,
      conceptText: resolvedConceptText,
    };

    startTransition(async () => {
      const response = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as CreateResponse;

      if (!response.ok) {
        setStatus(data.message ?? "No fue posible crear la cuenta.");
        return;
      }

      const downloadResponse = await fetch(data.downloadUrl, { cache: "no-store" });

      if (!downloadResponse.ok) {
        setStatus("La cuenta se guardo, pero el Word no se pudo descargar.");
        return;
      }

      const blob = await downloadResponse.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = data.fileName;
      anchor.click();
      URL.revokeObjectURL(objectUrl);

      setAccounts((current) => [
        {
          id: data.id,
          accountNumber: form.accountNumber,
          issueDate: form.issueDate,
          beneficiaryName: form.beneficiaryName.toUpperCase(),
          documentNumber: form.documentNumber,
          amount: form.amount,
          route: form.route.toUpperCase(),
          weekNumber: form.weekNumber,
          createdAt: new Date().toISOString(),
        },
        ...current,
      ]);
      setBeneficiaries((current) => {
        const normalizedDocument = payload.documentNumber.trim();
        const existing = current.find((beneficiary) => beneficiary.documentNumber === normalizedDocument);

        if (existing) {
          return current.map((beneficiary) =>
            beneficiary.documentNumber === normalizedDocument
              ? { ...beneficiary, name: payload.beneficiaryName.toUpperCase() }
              : beneficiary,
          );
        }

        return [
          {
            id: crypto.randomUUID(),
            name: payload.beneficiaryName.toUpperCase(),
            documentNumber: normalizedDocument,
          },
          ...current,
        ];
      });
      setStatus(`Cuenta #${form.accountNumber} creada y descargada.`);
    });
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>Plantilla exacta en Word + base de datos</p>
          <h1>Generador de cuentas de cobro listo para Vercel.</h1>
          <p className={styles.lead}>
            El documento se produce sobre un archivo Word real tomado de tus ejemplos. El texto fijo se
            conserva y solo cambian los valores del formulario.
          </p>
          <div className={styles.statusRow}>
            <span className={styles.statusLabel}>Estado</span>
            <span>{status}</span>
          </div>
          <div className={styles.previewCard}>
            <p>{formatIssuePlaceDate(form.issueDate, form.city)}</p>
            <p>{`Cuenta de Cobro N°${form.accountNumber || ""}`}</p>
            <p>{form.beneficiaryName.toUpperCase() || "BENEFICIARIO"}</p>
            <p>{`CC. ${form.documentNumber || ""}`}</p>
            <p>{`La suma de $${form.amount > 0 ? formatPesoAmount(form.amount) : "0"}(${resolvedAmountText || "Valor en letras"}Mte)`}</p>
          </div>
        </div>

        <div className={styles.panel}>
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.grid}>
              <label>
                <span>N° de cuenta</span>
                <input type="number" min="1" value={form.accountNumber} onChange={(event) => updateField("accountNumber", Number(event.target.value))} required />
              </label>

              <label>
                <span>Fecha de emision</span>
                <input type="date" value={form.issueDate} onChange={(event) => updateField("issueDate", event.target.value)} required />
              </label>

              <label className={styles.fullWidth}>
                <span>Ciudad</span>
                <input type="text" value={form.city} onChange={(event) => updateField("city", event.target.value)} required />
              </label>

              <label className={styles.fullWidth}>
                <span>Beneficiario</span>
                <input type="text" list="beneficiaries-by-name" value={form.beneficiaryName} onChange={(event) => updateField("beneficiaryName", event.target.value)} required />
              </label>

              <label>
                <span>Cedula</span>
                <input
                  type="text"
                  list="beneficiaries-by-document"
                  value={form.documentNumber}
                  onChange={(event) => {
                    updateField("documentNumber", event.target.value);
                    syncBeneficiaryByDocument(event.target.value);
                  }}
                  required
                />
              </label>

              <label>
                <span>Valor en pesos</span>
                <input type="number" min="1" value={form.amount || ""} onChange={(event) => updateField("amount", Number(event.target.value || 0))} required />
              </label>

              <label className={styles.fullWidth}>
                <span>Valor en letras</span>
                <textarea
                  rows={2}
                  value={resolvedAmountText}
                  onChange={(event) => {
                    setAmountTextTouched(true);
                    updateField("amountText", event.target.value);
                  }}
                  placeholder="Se autocompleta con el valor numerico"
                />
              </label>

              <label>
                <span>Semana</span>
                <input type="number" min="1" max="53" value={form.weekNumber} onChange={(event) => updateField("weekNumber", Number(event.target.value))} required />
              </label>

              <label>
                <span>Ruta</span>
                <input type="text" value={form.route} onChange={(event) => updateField("route", event.target.value)} required />
              </label>

              <label>
                <span>Fecha inicial servicio</span>
                <input type="date" value={form.serviceStartDate} onChange={(event) => updateField("serviceStartDate", event.target.value)} required />
              </label>

              <label>
                <span>Fecha final servicio</span>
                <input type="date" value={form.serviceEndDate} onChange={(event) => updateField("serviceEndDate", event.target.value)} required />
              </label>

              <label className={styles.fullWidth}>
                <span>Descripcion del servicio</span>
                <textarea
                  rows={4}
                  value={resolvedConceptText}
                  onChange={(event) => {
                    setConceptTouched(true);
                    updateField("conceptText", event.target.value);
                  }}
                  placeholder="Se autocompleta con semana, fechas y ruta, pero la puedes editar."
                />
              </label>
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setAmountTextTouched(false);
                  setConceptTouched(false);
                  updateField("amountText", "");
                  updateField("conceptText", "");
                }}
              >
                Rellenar automaticamente
              </button>

              <button type="submit" className={styles.primaryButton} disabled={isPending || !databaseConfigured}>
                {isPending ? "Generando..." : "Guardar y descargar Word"}
              </button>
            </div>
          </form>

          <datalist id="beneficiaries-by-name">
            {beneficiaries.map((beneficiary) => (
              <option key={beneficiary.id} value={beneficiary.name}>{beneficiary.documentNumber}</option>
            ))}
          </datalist>

          <datalist id="beneficiaries-by-document">
            {beneficiaries.map((beneficiary) => (
              <option key={beneficiary.id} value={beneficiary.documentNumber}>{beneficiary.name}</option>
            ))}
          </datalist>

          {!databaseConfigured ? (
            <div className={styles.notice}>
              <strong>Base de datos pendiente.</strong>
              <p>Configura DATABASE_URL y ejecuta prisma db push para habilitar el guardado.</p>
            </div>
          ) : null}
        </div>
      </section>

      <section className={styles.historySection}>
        <div className={styles.sectionHeader}>
          <h2>Ultimas cuentas</h2>
          <p>Quedan registradas en la base de datos y se pueden volver a descargar cuando quieras.</p>
        </div>

        <div className={styles.historyTableWrapper}>
          <table className={styles.historyTable}>
            <thead>
              <tr>
                <th>Cuenta</th>
                <th>Fecha</th>
                <th>Beneficiario</th>
                <th>Ruta</th>
                <th>Valor</th>
                <th>Word</th>
              </tr>
            </thead>
            <tbody>
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyState}>
                    Aun no hay cuentas guardadas.
                  </td>
                </tr>
              ) : (
                accounts.map((account) => (
                  <tr key={account.id}>
                    <td>{account.accountNumber}</td>
                    <td>{account.issueDate}</td>
                    <td>{account.beneficiaryName}</td>
                    <td>{account.route}</td>
                    <td>{`$${formatPesoAmount(account.amount)}`}</td>
                    <td>
                      <a href={`/api/accounts/${account.id}/document`}>Descargar</a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
