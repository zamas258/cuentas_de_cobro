const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const UNITS = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
];

const TEENS: Record<number, string> = {
  10: "diez",
  11: "once",
  12: "doce",
  13: "trece",
  14: "catorce",
  15: "quince",
  16: "dieciseis",
  17: "diecisiete",
  18: "dieciocho",
  19: "diecinueve",
};

const TWENTIES: Record<number, string> = {
  20: "veinte",
  21: "veintiuno",
  22: "veintidos",
  23: "veintitres",
  24: "veinticuatro",
  25: "veinticinco",
  26: "veintiseis",
  27: "veintisiete",
  28: "veintiocho",
  29: "veintinueve",
};

const TENS: Record<number, string> = {
  30: "treinta",
  40: "cuarenta",
  50: "cincuenta",
  60: "sesenta",
  70: "setenta",
  80: "ochenta",
  90: "noventa",
};

const HUNDREDS: Record<number, string> = {
  100: "ciento",
  200: "doscientos",
  300: "trescientos",
  400: "cuatrocientos",
  500: "quinientos",
  600: "seiscientos",
  700: "setecientos",
  800: "ochocientos",
  900: "novecientos",
};

function padDay(day: number) {
  return day.toString().padStart(2, "0");
}

function parseDateParts(dateValue: string) {
  const [year, month, day] = dateValue.split("-").map(Number);

  return { year, month, day };
}

function capitalize(value: string) {
  if (!value) {
    return value;
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
}

function normalizeSpaces(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function apocopate(word: string) {
  return word
    .replace(/veintiuno$/u, "veintiun")
    .replace(/ y uno$/u, " y un")
    .replace(/ uno$/u, " un");
}

function convertTens(value: number): string {
  if (value < 10) {
    return UNITS[value];
  }

  if (value < 20) {
    return TEENS[value];
  }

  if (value < 30) {
    return TWENTIES[value];
  }

  const tenValue = Math.floor(value / 10) * 10;
  const remainder = value % 10;

  if (remainder === 0) {
    return TENS[tenValue];
  }

  return `${TENS[tenValue]} y ${UNITS[remainder]}`;
}

function convertHundreds(value: number): string {
  if (value < 100) {
    return convertTens(value);
  }

  if (value === 100) {
    return "cien";
  }

  const hundredValue = Math.floor(value / 100) * 100;
  const remainder = value % 100;
  const hundredWord = HUNDREDS[hundredValue] ?? "";

  if (remainder === 0) {
    return hundredWord;
  }

  return `${hundredWord} ${convertTens(remainder)}`;
}

export function formatIssuePlaceDate(issueDate: string, city: string) {
  const { year, month, day } = parseDateParts(issueDate);

  return `${padDay(day)} de ${MONTHS[month - 1]} de ${year}, ${city.trim()}`;
}

export function formatPesoAmount(amount: number) {
  return new Intl.NumberFormat("es-CO").format(amount);
}

export function numberToSpanishWords(value: number) {
  const normalizedValue = Number(value);

  if (!Number.isFinite(normalizedValue) || !Number.isInteger(normalizedValue) || normalizedValue < 0 || normalizedValue > 999_999_999) {
    throw new Error("El valor en pesos debe ser un entero entre 0 y 999999999.");
  }

  if (normalizedValue === 0) {
    return "Cero";
  }

  const millions = Math.floor(normalizedValue / 1_000_000);
  const thousandsRemainder = normalizedValue % 1_000_000;
  const thousands = Math.floor(thousandsRemainder / 1000);
  const remainder = thousandsRemainder % 1000;
  const parts: string[] = [];

  if (millions === 1) {
    parts.push("un millon");
  } else if (millions > 1) {
    parts.push(`${apocopate(convertHundreds(millions))} millones`);
  }

  if (thousands === 1) {
    parts.push("mil");
  } else if (thousands > 1) {
    parts.push(`${apocopate(convertHundreds(thousands))} mil`);
  }

  if (remainder > 0) {
    parts.push(convertHundreds(remainder));
  }

  return capitalize(normalizeSpaces(parts.join(" ")));
}

export function buildServiceDescription(
  weekNumber: number,
  serviceStartDate: string,
  serviceEndDate: string,
  route: string,
) {
  const start = parseDateParts(serviceStartDate);
  const end = parseDateParts(serviceEndDate);

  return [
    `Transporte de personal durante la semana ${weekNumber}`,
    `con fecha del dia ${padDay(start.day)} del mes de ${MONTHS[start.month - 1]} de ${start.year}`,
    `al dia ${padDay(end.day)} del mes de ${MONTHS[end.month - 1]} del ${end.year}`,
    `Cubriendo la ruta de: ${route.trim().toUpperCase()}.`,
  ].join(" ");
}

export function normalizeBeneficiaryName(value: string) {
  return normalizeSpaces(value).toUpperCase();
}

export function normalizeRoute(value: string) {
  return normalizeSpaces(value).toUpperCase();
}

export function normalizeAmountText(value: string) {
  return capitalize(normalizeSpaces(value));
}

export function toDatabaseDate(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

export function toDateInputValue(date: Date | string) {
  if (typeof date === "string") {
    return date.slice(0, 10);
  }

  return date.toISOString().slice(0, 10);
}
