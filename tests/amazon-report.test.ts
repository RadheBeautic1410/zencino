import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { parseAdsReport } from "../lib/amazon/ads";
import { buildFeeReport } from "../lib/amazon/fees";
import { groupByOrderMonth, parseOrdersReport } from "../lib/amazon/orders";
import {
  parseAmazonDate,
  parseAmazonReport,
  toMinor,
} from "../lib/amazon/parse";
import { buildMonthReport, costOn } from "../lib/amazon/report";

const HEADER =
  "date/time,settlement id,type,order id,sku,description,quantity,marketplace,account type,fulfillment,order city,order state,order postal,product sales,shipping credits,gift wrap credits,promotional rebates,Total sales tax liable(GST before adjusting TCS),TCS-CGST,TCS-SGST,TCS-IGST,TDS (Section 194-O),selling fees,fba fees,other transaction fees,other,total,Transaction Status,Transaction Release Date";

interface Line {
  day?: string;
  desc?: string;
  fees?: number;
  order?: string;
  other?: number;
  qty?: number;
  sales?: number;
  sku?: string;
  tax?: number;
  tcs?: number;
  total?: string;
  type: string;
}
const line = (l: Line) => {
  const { sales = 0, tax = 0, tcs = 0, fees = 0, other = 0 } = l;
  const total = l.total ?? (sales + tax + tcs + fees + other).toFixed(2);
  return `"${l.day ?? "5 Nov 2026 3:27:57 am UTC"}",1,${l.type},${l.order ?? ""},${l.sku ?? ""},"${l.desc ?? ""}",${l.qty ?? ""},amazon.in,,,City,State,395001,"${sales.toLocaleString("en-IN")}",0,0,0,${tax},0,0,${tcs},0,${fees},0,0,"${other}","${total}",Released,`;
};
const file = (...lines: Line[]) =>
  ["Includes Amazon Marketplace", HEADER, ...lines.map(line)].join("\r\n");

const SAMPLE = file(
  {
    type: "Order",
    order: "A",
    sku: "S1",
    qty: 2,
    sales: 1000,
    tax: 50,
    tcs: -5,
    fees: -100,
  },
  {
    type: "Order",
    order: "B",
    sku: "S2",
    qty: 1,
    sales: 500,
    tax: 25,
    fees: -50,
  },
  {
    type: "Refund",
    order: "A",
    sku: "S1",
    qty: 1,
    sales: -500,
    tax: -25,
    fees: 20,
  },
  { type: "Shipping Services", order: "B", desc: "Easy Ship", fees: -60 },
  { type: "Service Fee", desc: "Cost of Advertising", fees: -80, other: -14.4 },
  { type: "Service Fee", desc: "Subscription", fees: -10 },
  { type: "Transfer", desc: "To account", other: -700 }
);

test("amounts and dates are read exactly", () => {
  assert.equal(toMinor("-1,03,182.78"), -10_318_278);
  assert.equal(toMinor(""), 0);
  assert.throws(() => toMinor("abc"));
  assert.equal(
    parseAmazonDate("30 Nov 2026 12:05:00 pm UTC").toISOString(),
    "2026-11-30T12:05:00.000Z"
  );
  assert.throws(() => parseAmazonDate("2026-11-30"));
});

test("report month follows India time and buyer location is dropped", () => {
  const parsed = parseAmazonReport(
    file({ type: "Order", order: "A", day: "31 Oct 2026 8:00:00 pm UTC" })
  );
  assert.equal(parsed.month, "2026-11");
  assert.doesNotMatch(JSON.stringify(parsed), /City|State|395001/);
});

test("wrong files, mixed months and unbalanced rows are refused", () => {
  assert.throws(() => parseAmazonReport("a,b\n1,2"), /transaction report/);
  assert.throws(
    () =>
      parseAmazonReport(
        file(
          { type: "Order" },
          { type: "Order", day: "5 Dec 2026 3:00:00 am UTC" }
        )
      ),
    /more than one month/
  );
  assert.throws(
    () => parseAmazonReport(file({ type: "Order", sales: 10, total: "99" })),
    /do not add up/
  );
});

test("cost uses the price in force, and the first price before that", () => {
  const costs = [
    { effectiveFrom: "2026-11-01", purchaseMinor: 200, packagingMinor: 0 },
    { effectiveFrom: "2026-06-01", purchaseMinor: 100, packagingMinor: 0 },
  ];
  assert.equal(costOn(costs, "2026-10-31")?.purchaseMinor, 100);
  assert.equal(costOn(costs, "2026-11-01")?.purchaseMinor, 200);
  assert.equal(costOn(costs, "2026-01-01")?.purchaseMinor, 100);
  assert.equal(costOn([], "2026-01-01"), null);
});

test("profit leaves out GST, TCS and transfers and flags missing costs", () => {
  const { rows } = parseAmazonReport(SAMPLE);
  const costs = new Map([
    [
      "S1",
      [
        {
          effectiveFrom: "2026-01-01",
          purchaseMinor: 10_000,
          packagingMinor: 500,
        },
      ],
    ],
  ]);
  const lost = buildMonthReport(rows, costs, 1000, "lost");
  assert.equal(lost.orders, 2);
  assert.equal(lost.units, 3);
  assert.equal(lost.returns, 1);
  assert.equal(lost.salesMinor, 150_000);
  assert.equal(lost.refundsMinor, -50_000);
  assert.equal(lost.amazonFeesMinor, -14_000);
  assert.equal(lost.shippingMinor, -6000);
  assert.equal(lost.adsMinor, -9440);
  assert.equal(lost.costMinor, 21_000);
  assert.equal(lost.profitMinor, 48_560);
  assert.deepEqual(lost.missingCostSkus, ["S2"]);
  // Shipping that names only the order still lands on its product.
  assert.equal(lost.skus.find((s) => s.sku === "S2")?.feesMinor, -11_000);
  assert.equal(lost.skus.find((s) => s.sku === "S2")?.profitMinor, null);

  // Ads are shared by sales (1000 and 500) without losing a paisa.
  assert.deepEqual(
    lost.skus.map((s) => s.adsMinor),
    [-6293, -3147]
  );

  const restocked = buildMonthReport(rows, costs, 1000, "restocked");
  assert.equal(restocked.profitMinor, 58_560);
});

test("fees are split by type and product", () => {
  const { rows } = parseAmazonReport(
    file(
      { type: "Order", order: "A", sku: "S1", qty: 1, sales: 100, fees: -10 },
      { type: "Order", order: "B", sku: "S1", qty: 1, sales: 100, fees: -10 },
      { type: "Order", order: "B", sku: "S2", qty: 1, sales: 200, fees: -20 },
      { type: "Refund", order: "A", sku: "S1", qty: 1, sales: -100, fees: -5 },
      { type: "Shipping Services", order: "A", desc: "Easy Ship", fees: -60 },
      {
        type: "Amazon Fees",
        order: "B",
        desc: "Amazon Easy Ship Charges",
        fees: -60.01,
      },
      { type: "Service Fee", desc: "Cost of Advertising", fees: -80 }
    )
  );
  const fees = buildFeeReport(rows);
  const s1 = fees?.skus.find((s) => s.sku === "S1");
  const s2 = fees?.skus.find((s) => s.sku === "S2");
  assert.equal(s1?.referralMinor, 2000);
  assert.equal(s1?.returnFeeMinor, 500);
  // The shared order's shipping is split without losing a paisa.
  assert.equal(s1?.shippingMinor, 9001);
  assert.equal(s2?.shippingMinor, 3000);
  assert.equal(fees?.total.totalMinor, 16_501);
  assert.equal(
    buildMonthReport(rows, new Map(), 0, "lost").shippingMinor,
    -12_001
  );
  // Only order A is a single unit on its own.
  assert.deepEqual(
    fees?.usual.map((u) => [u.sku, u.totalMinor]),
    [["S1", 7000]]
  );
  assert.equal(
    buildFeeReport(rows.map((r) => ({ ...r, sellingFeesMinor: null }))),
    null
  );
});

const adsFile = (...rows: (number | string)[][]) => {
  const cell = (value: number | string, i: number, row: number) => {
    const ref = `${String.fromCharCode(65 + i)}${row + 1}`;
    return typeof value === "number"
      ? `<c r="${ref}"><v>${value}</v></c>`
      : `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
  };
  const sheet = [
    ["Start Date", "End Date", "Currency", "Advertised SKU", "Spend"],
    ...rows,
  ]
    .map(
      (r, n) =>
        `<row r="${n + 1}">${r.map((v, i) => cell(v, i, n)).join("")}</row>`
    )
    .join("");
  return zipSync({ "xl/worksheets/sheet1.xml": strToU8(sheet) });
};

test("ads report gives spend by product for one month", () => {
  // 46327 is 1 November 2026.
  const parsed = parseAdsReport(
    adsFile(
      [46_327, 46_356, "INR", "S1", 10.004],
      [46_327, 46_356, "INR", "S1", 20.004],
      [46_327, 46_356, "INR", "A&amp;B", 70],
      [46_327, 46_356, "INR", "S9", 0]
    )
  );
  assert.deepEqual(parsed, {
    firstDay: "2026-11-01",
    lastDay: "2026-11-30",
    month: "2026-11",
    spend: [
      { sku: "S1", spendMinor: 3001 },
      { sku: "A&B", spendMinor: 7000 },
    ],
  });
  assert.throws(
    () => parseAdsReport(adsFile([46_327, 46_357, "INR", "S1", 1])),
    /one calendar month/
  );
  assert.throws(
    () => parseAdsReport(adsFile([46_327, 46_356, "USD", "S1", 1])),
    /not INR/
  );
  assert.throws(() => parseAdsReport(strToU8("a,b")), /not the ads report/);
});

test("ads report from the new reporting page is a CSV", () => {
  const csv = [
    "\uFEFFBudget currency,Date range,Advertised product SKU,Total cost",
    'INR,"Nov 02, 2026 - Nov 28, 2026",S1,"1,682.74000"',
    'INR,"Nov 01, 2026 - Nov 01, 2026",S2,6.75',
  ].join("\n");
  assert.deepEqual(parseAdsReport(strToU8(csv)), {
    firstDay: "2026-11-01",
    lastDay: "2026-11-28",
    month: "2026-11",
    spend: [
      { sku: "S1", spendMinor: 168_274 },
      { sku: "S2", spendMinor: 675 },
    ],
  });
});

test("real ad spend decides each product's share of billed ads", () => {
  const { rows } = parseAmazonReport(SAMPLE);
  const report = buildMonthReport(rows, new Map(), 0, "lost", [
    { sku: "S2", spendMinor: 3000 },
    { sku: "UNSOLD", spendMinor: 1000 },
  ]);
  const ads = new Map(report.skus.map((s) => [s.sku, s.adsMinor]));
  assert.ok(ads.get("S1") === 0); // also accepts -0
  assert.equal(ads.get("S2"), -7080);
  assert.equal(ads.get("UNSOLD"), -2360);
  assert.equal(report.adsMinor, -9440);
});

const ORDER_COLUMNS = [
  "amazon-order-id",
  "order-item-id",
  "purchase-date",
  "product-name",
  "sku",
  "quantity",
  "currency",
  "item-price",
  "item-tax",
  "shipping-price",
  "shipping-tax",
  "gift-wrap-price",
  "gift-wrap-tax",
  "item-promotion-discount",
  "ship-promotion-discount",
  "ship-city",
];
const ordersFile = (
  ...rows: [order: string, date: string, qty: number, price: number][]
) =>
  [
    ORDER_COLUMNS,
    ...rows.map(([order, date, qty, price]) => [
      order,
      `item-${order}`,
      date,
      `Title ${order}`,
      "S1",
      qty,
      "INR",
      price,
      (price * 5) / 105,
      ...["", "", "", "", "", "", "SURAT"],
    ]),
  ]
    .map((cells) => cells.join("\t"))
    .join("\r\n");

test("orders report follows India time and skips cancelled items", () => {
  const first = ordersFile(
    ["A", "2026-10-31T19:00:00+00:00", 1, 105],
    ["X", "2026-11-03T09:00:00+00:00", 0, 999]
  );
  const second = ordersFile(
    ["A", "2026-10-31T19:00:00+00:00", 1, 105],
    ["B", "2026-11-30T18:00:00+00:00", 2, 210]
  );
  const parsed = parseOrdersReport([first, second]);
  assert.equal(parsed.month, "2026-11");
  assert.deepEqual(
    parsed.lines.map((l) => [l.orderId, l.quantity, l.salesMinor, l.taxMinor]),
    [
      ["A", 1, 10_000, 500],
      ["B", 2, 20_000, 1000],
    ]
  );
  assert.doesNotMatch(JSON.stringify(parsed), /SURAT/);
  assert.throws(
    () =>
      parseOrdersReport([
        first,
        ordersFile(["C", "2026-11-30T19:00:00+00:00", 1, 105]),
      ]),
    /one calendar month/
  );
  assert.throws(() => parseOrdersReport(["a\tb"]), /All Orders report/);
});

test("orders count in the month they were placed", () => {
  const order = (id: string, day: string): Line => ({
    type: "Order",
    order: id,
    sku: "S1",
    qty: 1,
    sales: 100,
    tax: 5,
    fees: -10,
    day,
  });
  const ship = (id: string, day: string): Line => ({
    type: "Shipping Services",
    order: id,
    desc: "Easy Ship",
    fees: -60,
    day,
  });
  const NOV = "5 Nov 2026 3:00:00 am UTC";
  const DEC = "5 Dec 2026 3:00:00 am UTC";
  const posted = (...lines: Line[]) => {
    const { month, rows } = parseAmazonReport(file(...lines));
    return rows.map((row) => ({ ...row, month }));
  };
  const november = posted(
    order("OCT", NOV),
    ship("OCT", NOV),
    order("N1", NOV),
    ship("N1", NOV),
    {
      type: "Refund",
      order: "OLD",
      sku: "S1",
      qty: 1,
      sales: -100,
      day: NOV,
    }
  );
  const december = posted(order("N2", DEC), ship("N2", DEC));
  const { lines } = parseOrdersReport([
    ordersFile(
      ["N1", "2026-11-04T09:00:00+00:00", 1, 105],
      ["N2", "2026-11-30T09:00:00+00:00", 1, 105]
    ),
  ]);
  const orders = new Map([["2026-11", lines]]);

  // Before December's payments arrive, N2 counts without fees.
  const early = groupByOrderMonth(november, orders).get("2026-11");
  assert.equal(early?.waiting.orders, 1);
  assert.equal(early?.waiting.priceMinor, 10_500);
  assert.deepEqual(early?.elsewhere, { orders: 1, priceMinor: 10_500 });
  const before = buildMonthReport(
    [...(early?.rows ?? []), ...(early?.waiting.rows ?? [])],
    new Map(),
    0,
    "lost"
  );
  assert.equal(before.salesMinor + before.taxMinor, 21_000);
  assert.equal(before.shippingMinor, -6000);
  assert.equal(before.refundsMinor, -10_000);

  // Afterwards its sale and fees land in November, not December.
  const months = groupByOrderMonth([...november, ...december], orders);
  const late = months.get("2026-11");
  assert.equal(late?.waiting.orders, 0);
  const after = buildMonthReport(late?.rows ?? [], new Map(), 0, "lost");
  assert.equal(after.salesMinor + after.taxMinor, 21_000);
  assert.equal(after.shippingMinor, -12_000);
  assert.equal(months.get("2026-12")?.rows.length, 0);
  assert.equal(months.get("2026-12")?.elsewhere.orders, 1);

  // Without an orders report, months stay as Amazon posted them.
  assert.equal(
    groupByOrderMonth(november, new Map()).get("2026-11")?.rows.length,
    5
  );
});
