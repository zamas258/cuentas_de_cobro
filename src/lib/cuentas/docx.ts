import fs from "node:fs/promises";
import path from "node:path";

import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import type { Document as XmlDocument, Element as XmlElement } from "@xmldom/xmldom";
import PizZip from "pizzip";

import {
  buildServiceDescription,
  formatIssuePlaceDate,
  formatPesoAmount,
  normalizeAmountText,
  normalizeBeneficiaryName,
  normalizeRoute,
  numberToSpanishWords,
} from "@/lib/cuentas/formatters";
import type { CreateBillingAccountPayload, DocxTemplateData } from "@/lib/cuentas/types";

const TEMPLATE_PATH = path.join(process.cwd(), "templates", "cuenta-base.docx");

const TEMPLATE_ANCHORS = {
  issuePlaceDate: "06 de julio de 2026, Manizales - Caldas",
  accountLine: "Cuenta de Cobro",
  beneficiaryName: "JOSE ADRIAN RIOS VARGAS",
  documentNumber: "CC. 75.069.553",
  amountLine: "La suma de $",
  serviceDescription: "Transporte de personal durante la semana 27",
};

function getParagraphText(paragraph: XmlElement) {
  const textNodes = Array.from(paragraph.getElementsByTagName("w:t"));

  return textNodes.map((node) => node.textContent ?? "").join("").trim();
}

function findParagraphBySnippet(documentNode: XmlDocument, snippet: string) {
  const paragraphs = Array.from(documentNode.getElementsByTagName("w:p"));

  return paragraphs.find((paragraph) => getParagraphText(paragraph).includes(snippet));
}

function replaceParagraphText(documentNode: XmlDocument, paragraph: XmlElement, newText: string) {
  const paragraphProperties = Array.from(paragraph.childNodes).find(
    (child) => child.nodeType === child.ELEMENT_NODE && (child as XmlElement).tagName === "w:pPr",
  );

  const firstRun = Array.from(paragraph.childNodes).find(
    (child) => child.nodeType === child.ELEMENT_NODE && (child as XmlElement).tagName === "w:r",
  ) as XmlElement | undefined;

  const runProperties = Array.from(firstRun?.childNodes ?? []).find(
    (child) => child.nodeType === child.ELEMENT_NODE && (child as XmlElement).tagName === "w:rPr",
  );

  while (paragraph.firstChild) {
    paragraph.removeChild(paragraph.firstChild);
  }

  if (paragraphProperties) {
    paragraph.appendChild(paragraphProperties.cloneNode(true));
  }

  const run = documentNode.createElement("w:r");

  if (runProperties) {
    run.appendChild(runProperties.cloneNode(true));
  }

  const text = documentNode.createElement("w:t");
  text.appendChild(documentNode.createTextNode(newText));

  if (newText.trim() !== newText) {
    text.setAttribute("xml:space", "preserve");
  }

  run.appendChild(text);
  paragraph.appendChild(run);
}

function buildTemplateData(payload: CreateBillingAccountPayload): DocxTemplateData {
  const normalizedName = normalizeBeneficiaryName(payload.beneficiaryName);
  const normalizedRoute = normalizeRoute(payload.route);
  const amountText = normalizeAmountText(payload.amountText || numberToSpanishWords(payload.amount));
  const serviceDescription = payload.conceptText?.trim()
    ? payload.conceptText.trim()
    : buildServiceDescription(
        payload.weekNumber,
        payload.serviceStartDate,
        payload.serviceEndDate,
        normalizedRoute,
      );

  return {
    issuePlaceDate: formatIssuePlaceDate(payload.issueDate, payload.city),
    accountNumber: String(payload.accountNumber),
    beneficiaryName: normalizedName,
    documentNumber: payload.documentNumber.trim(),
    amountNumber: formatPesoAmount(payload.amount),
    amountText,
    serviceDescription,
  };
}

export function buildDocFileName(payload: { accountNumber: number; beneficiaryName: string }) {
  const safeName = normalizeBeneficiaryName(payload.beneficiaryName).replace(/[^A-Z0-9]+/g, " ").trim();

  return `CUENTA-DE-COBRO-${payload.accountNumber}-${safeName.replace(/\s+/g, "-")}.docx`;
}

export async function generateBillingAccountDocx(payload: CreateBillingAccountPayload) {
  const templateData = buildTemplateData(payload);
  const fileBuffer = await fs.readFile(TEMPLATE_PATH);
  const zip = new PizZip(fileBuffer);
  const documentXml = zip.file("word/document.xml")?.asText();

  if (!documentXml) {
    throw new Error("No fue posible leer el contenido del documento base.");
  }

  const documentNode = new DOMParser().parseFromString(documentXml, "text/xml");
  const issuePlaceDateParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.issuePlaceDate);
  const accountParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.accountLine);
  const beneficiaryParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.beneficiaryName);
  const documentParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.documentNumber);
  const amountParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.amountLine);
  const conceptParagraph = findParagraphBySnippet(documentNode, TEMPLATE_ANCHORS.serviceDescription);

  if (
    !issuePlaceDateParagraph ||
    !accountParagraph ||
    !beneficiaryParagraph ||
    !documentParagraph ||
    !amountParagraph ||
    !conceptParagraph
  ) {
    throw new Error("La estructura del documento base no coincide con la plantilla esperada.");
  }

  replaceParagraphText(documentNode, issuePlaceDateParagraph, templateData.issuePlaceDate);
  replaceParagraphText(documentNode, accountParagraph, `Cuenta de Cobro N°${templateData.accountNumber}`);
  replaceParagraphText(documentNode, beneficiaryParagraph, templateData.beneficiaryName);
  replaceParagraphText(documentNode, documentParagraph, `CC. ${templateData.documentNumber}`);
  replaceParagraphText(
    documentNode,
    amountParagraph,
    `La suma de $${templateData.amountNumber}(${templateData.amountText}Mte)`,
  );
  replaceParagraphText(documentNode, conceptParagraph, templateData.serviceDescription);

  zip.file("word/document.xml", new XMLSerializer().serializeToString(documentNode));

  return Buffer.from(zip.generate({ type: "nodebuffer", compression: "DEFLATE" }));
}
