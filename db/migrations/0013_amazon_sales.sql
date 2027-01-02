CREATE TABLE "amazon_expenses" (
	"id" text PRIMARY KEY NOT NULL,
	"month" text NOT NULL,
	"category" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"amount_minor" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amazon_expense_positive" CHECK ("amazon_expenses"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "amazon_imports" (
	"id" text PRIMARY KEY NOT NULL,
	"month" text NOT NULL,
	"filename" text NOT NULL,
	"row_count" integer NOT NULL,
	"imported_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amazon_imports_month_unique" UNIQUE("month")
);
--> statement-breakpoint
CREATE TABLE "amazon_product_costs" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"effective_from" date NOT NULL,
	"purchase_minor" integer NOT NULL,
	"packaging_minor" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amazon_cost_nonnegative" CHECK ("amazon_product_costs"."purchase_minor" >= 0 AND "amazon_product_costs"."packaging_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "amazon_products" (
	"id" text PRIMARY KEY NOT NULL,
	"sku" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"asin" text,
	"variant_id" text,
	"selling_price_minor" integer,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amazon_products_sku_unique" UNIQUE("sku"),
	CONSTRAINT "amazon_product_price" CHECK ("amazon_products"."selling_price_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "amazon_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"import_id" text NOT NULL,
	"posted_at" timestamp with time zone NOT NULL,
	"posted_on" date NOT NULL,
	"type" text NOT NULL,
	"order_id" text DEFAULT '' NOT NULL,
	"sku" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"sales_minor" integer DEFAULT 0 NOT NULL,
	"tax_minor" integer DEFAULT 0 NOT NULL,
	"withheld_minor" integer DEFAULT 0 NOT NULL,
	"fees_minor" integer DEFAULT 0 NOT NULL,
	"other_minor" integer DEFAULT 0 NOT NULL,
	"total_minor" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "amazon_product_costs" ADD CONSTRAINT "amazon_product_costs_product_id_amazon_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."amazon_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amazon_products" ADD CONSTRAINT "amazon_products_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amazon_transactions" ADD CONSTRAINT "amazon_transactions_import_id_amazon_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."amazon_imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "amazon_expenses_month_idx" ON "amazon_expenses" USING btree ("month");--> statement-breakpoint
CREATE UNIQUE INDEX "amazon_product_costs_date_unq" ON "amazon_product_costs" USING btree ("product_id","effective_from");--> statement-breakpoint
CREATE INDEX "amazon_products_variant_idx" ON "amazon_products" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "amazon_transactions_import_idx" ON "amazon_transactions" USING btree ("import_id");--> statement-breakpoint
CREATE INDEX "amazon_transactions_sku_idx" ON "amazon_transactions" USING btree ("sku");