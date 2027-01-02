// Parser for Seller Central's monthly "Date Range Transaction Report" CSV.

export interface AmazonTransactionRow {
  description: string;
  feesMinor: number;
  orderId: string;
  otherMinor: number;
  postedAt: Date;
  postedOn: string;
  quantity: number;
  salesMinor: number;
  /** The part of feesMinor in Amazon's "selling fees" column. */
  sellingFeesMinor: number;
  sku: string;
  taxMinor: number;
  totalMinor: number;
  type: string;
  withheldMinor: number;
}

export interface ParsedAmazonReport {
  month: string;
  rows: AmazonTransactionRow[];
}

const SALES = [
  "product sales",
  "shipping credits",
  "gift wrap credits",
  "promotional rebates",
];
const TAX = ["total sales tax liable(gst before adjusting tcs)"];
const WITHHELD = ["tcs-cgst", "tcs-sgst", "tcs-igst", "tds (section 194-o)"];
const FEES = ["selling fees", "fba fees", "other transaction fees"];
const REQUIRED = [
  "date/time",
  "type",
  "order id",
  "sku",
  "description",
  "quantity",
  ...SALES,
  ...TAX,
  ...WITHHELD,
  ...FEES,
  "other",
  "total",
];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const endRow = () => {
    row.push(field);
    rows.push(row);
    row = [];
    field = "";
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = false;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      endRow();
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field || row.length > 0) {
    endRow();
  }
  return rows;
}

export function toMinor(value: string): number {
  const clean = value.replace(/[,\s]/g, "");
  if (!clean) {
    return 0;
  }
  if (!/^-?\d*\.?\d+$/.test(clean)) {
    throw new Error(`"${value}" is not an amount`);
  }
  return Math.round(Number(clean) * 100);
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DATE =
  /^(\d{1,2}) ([a-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})\s*([ap])\.?m\.?\s*(utc|gmt|ist|gmt\+5:30)$/i;
const IST_OFFSET_MS = 330 * 60_000;

export function parseAmazonDate(value: string): Date {
  const match = DATE.exec(value.trim().replace(/\s+/g, " "));
  const month = match ? MONTHS.indexOf(match[2].toLowerCase()) : -1;
  if (!match || month < 0) {
    throw new Error(`"${value}" is not a date this import understands`);
  }
  const hour =
    (Number(match[4]) % 12) + (match[7].toLowerCase() === "p" ? 12 : 0);
  const utc = Date.UTC(
    Number(match[3]),
    month,
    Number(match[1]),
    hour,
    Number(match[5]),
    Number(match[6])
  );
  const isIndia = /ist|5:30/i.test(match[8]);
  return new Date(isIndia ? utc - IST_OFFSET_MS : utc);
}

/** Calendar date in India, YYYY-MM-DD. */
export function indiaDate(value: Date): string {
  return new Date(value.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function parseAmazonReport(text: string): ParsedAmazonReport {
  const table = parseCsv(text.replace(/^\uFEFF/, ""));
  const headerIndex = table.findIndex((cells) => {
    const names = cells.map((cell) => cell.trim().toLowerCase());
    return names.includes("date/time") && names.includes("settlement id");
  });
  if (headerIndex < 0) {
    throw new Error(
      "This is not Amazon's monthly transaction report. Download it from Payments > Reports Repository, report type Transaction."
    );
  }
  const columns = new Map(
    table[headerIndex].map((cell, i) => [cell.trim().toLowerCase(), i])
  );
  const missing = REQUIRED.filter((name) => !columns.has(name));
  if (missing.length > 0) {
    throw new Error(`The report is missing columns: ${missing.join(", ")}`);
  }

  const rows: AmazonTransactionRow[] = [];
  for (let i = headerIndex + 1; i < table.length; i += 1) {
    const cells = table[i];
    if (cells.every((cell) => !cell.trim())) {
      continue;
    }
    const get = (name: string) =>
      (cells[columns.get(name) as number] ?? "").trim();
    const sum = (names: string[]) =>
      names.reduce((total, name) => total + toMinor(get(name)), 0);
    try {
      const postedAt = parseAmazonDate(get("date/time"));
      const row: AmazonTransactionRow = {
        postedAt,
        postedOn: indiaDate(postedAt),
        type: get("type"),
        orderId: get("order id"),
        sku: get("sku"),
        description: get("description").slice(0, 500),
        quantity: Math.abs(Math.trunc(Number(get("quantity")) || 0)),
        salesMinor: sum(SALES),
        taxMinor: sum(TAX),
        withheldMinor: sum(WITHHELD),
        feesMinor: sum(FEES),
        sellingFeesMinor: toMinor(get("selling fees")),
        otherMinor: toMinor(get("other")),
        totalMinor: toMinor(get("total")),
      };
      const parts =
        row.salesMinor +
        row.taxMinor +
        row.withheldMinor +
        row.feesMinor +
        row.otherMinor;
      // A new money column at Amazon would otherwise silently skew profit.
      if (Math.abs(parts - row.totalMinor) > 2) {
        throw new Error("the amounts do not add up to the total");
      }
      rows.push(row);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unreadable";
      throw new Error(`Line ${i + 1}: ${reason}`);
    }
  }
  if (rows.length === 0) {
    throw new Error("The report has no transactions.");
  }
  const months = [...new Set(rows.map((row) => row.postedOn.slice(0, 7)))];
  if (months.length > 1) {
    throw new Error(
      `The report covers more than one month (${months.sort().join(", ")}). Download one month at a time.`
    );
  }
  return { month: months[0], rows };
}
