import { strFromU8, unzipSync } from "fflate";
import { parseCsv, toMinor } from "@/lib/amazon/parse";

// Parser for Amazon Ads' "Advertised product" report.

export interface AdSpend {
  sku: string;
  /** Before GST, as Amazon Ads reports it. */
  spendMinor: number;
}

export interface ParsedAdsReport {
  firstDay: string;
  lastDay: string;
  month: string;
  spend: AdSpend[];
}

const MAX_UNZIPPED_BYTES = 50 * 1024 * 1024;
const EXCEL_EPOCH_DAYS = 25_569;
const DAY_MS = 86_400_000;
const WRONG_FILE =
  'This is not the ads report. In Amazon Ads, create an "Advertised product" report and upload that file.';

const ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"',
};
const xmlText = (xml: string) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)]
    .map((match) => match[1])
    .join("")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
      if (name) {
        return ENTITIES[name] ?? all;
      }
      return String.fromCodePoint(Number.parseInt(hex ?? dec, hex ? 16 : 10));
    });

const columnIndex = (letters: string) =>
  [...letters].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0) - 1;

/** Rows of the first sheet. Cells left out of the file stay empty. */
function readSheet(file: Uint8Array): string[][] {
  let size = 0;
  const parts = unzipSync(file, {
    filter: ({ name, originalSize }) => {
      const wanted =
        name === "xl/sharedStrings.xml" || name === "xl/worksheets/sheet1.xml";
      if (wanted) {
        size += originalSize;
      }
      if (size > MAX_UNZIPPED_BYTES) {
        throw new Error("The ads report is too large.");
      }
      return wanted;
    },
  });
  const part = (name: string) => (parts[name] ? strFromU8(parts[name]) : "");
  const shared = [
    ...part("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g),
  ].map((match) => xmlText(match[1]));

  const rows = part("xl/worksheets/sheet1.xml").matchAll(
    /<row\b[^>]*>([\s\S]*?)<\/row>/g
  );
  return [...rows].map((row) => {
    const cells: string[] = [];
    for (const [, attributes, body = ""] of row[1].matchAll(
      /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g
    )) {
      const column = /\br="([A-Z]+)/.exec(attributes)?.[1];
      const value = /<v>([^<]*)<\/v>/.exec(body)?.[1] ?? "";
      if (column) {
        const isShared = /\bt="s"/.test(attributes);
        cells[columnIndex(column)] = isShared
          ? (shared[Number(value)] ?? "")
          : value || xmlText(body);
      }
    }
    return cells;
  });
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** First and last day of a cell: an Excel date or "Nov 02, 2026 - Nov 28, 2026". */
function daysIn(value: string): string[] {
  const serial = Number(value);
  if (serial > EXCEL_EPOCH_DAYS) {
    const date = new Date((Math.floor(serial) - EXCEL_EPOCH_DAYS) * DAY_MS);
    return [date.toISOString().slice(0, 10)];
  }
  const days = value.split(" - ").map((part) => {
    const match = /^([a-z]{3})[a-z]* (\d{1,2}), (\d{4})$/i.exec(part.trim());
    const month = match ? MONTHS.indexOf(match[1].toLowerCase()) + 1 : 0;
    return match && month > 0
      ? `${match[3]}-${String(month).padStart(2, "0")}-${match[2].padStart(2, "0")}`
      : null;
  });
  if (days.includes(null)) {
    throw new Error(`"${value}" is not a date this import understands`);
  }
  return days as string[];
}

/** Amazon's new reporting page gives a CSV, the older report centre an .xlsx. */
function readRows(file: Uint8Array): string[][] {
  const isZip = file[0] === 0x50 && file[1] === 0x4b;
  return isZip ? readSheet(file) : parseCsv(new TextDecoder().decode(file)); // drops the byte order mark
}

export function parseAdsReport(file: Uint8Array): ParsedAdsReport {
  let rows: string[][];
  try {
    rows = readRows(file);
  } catch {
    throw new Error(WRONG_FILE);
  }
  const header = (rows[0] ?? []).map((name) => name.trim().toLowerCase());
  const find = (...names: string[]) =>
    names.map((name) => header.indexOf(name)).find((i) => i >= 0) ?? -1;
  const skuColumn = find("advertised sku", "advertised product sku");
  const spendColumn = find("spend", "total cost");
  const currencyColumn = find("currency", "budget currency");
  const dateColumns = [
    find("date range", "start date", "date"),
    find("end date"),
  ].filter((i) => i >= 0);
  if (skuColumn < 0 || spendColumn < 0 || dateColumns.length === 0) {
    throw new Error(WRONG_FILE);
  }

  const bySku = new Map<string, number>();
  const days: string[] = [];
  for (const [i, row] of rows.entries()) {
    if (i === 0 || row.every((value) => !value?.trim())) {
      continue;
    }
    const get = (column: number) => (row[column] ?? "").trim();
    try {
      if (currencyColumn >= 0 && get(currencyColumn) !== "INR") {
        throw new Error("the currency is not INR");
      }
      for (const column of dateColumns) {
        days.push(...daysIn(get(column)));
      }
      // Spend keeps more than two decimals, so round only the total.
      const spend = Number(get(spendColumn).replace(/,/g, "") || 0);
      if (!(spend >= 0)) {
        throw new Error("the spend is not an amount");
      }
      const sku = get(skuColumn);
      bySku.set(sku, (bySku.get(sku) ?? 0) + spend);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unreadable";
      throw new Error(`Row ${i + 1}: ${reason}`);
    }
  }
  if (days.length === 0) {
    throw new Error("The ads report has no products.");
  }
  days.sort();
  const firstDay = days[0];
  const lastDay = days.at(-1) as string;
  const month = firstDay.slice(0, 7);
  if (lastDay.slice(0, 7) !== month) {
    throw new Error(
      `The ads report covers ${firstDay} to ${lastDay}. Choose one calendar month.`
    );
  }
  return {
    firstDay,
    lastDay,
    month,
    spend: [...bySku]
      .map(([sku, spend]) => ({ sku, spendMinor: toMinor(spend.toFixed(2)) }))
      .filter((row) => row.spendMinor > 0),
  };
}
