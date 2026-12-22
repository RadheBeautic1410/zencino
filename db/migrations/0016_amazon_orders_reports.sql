CREATE TABLE "amazon_orders_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"month" text NOT NULL,
	"filename" text NOT NULL,
	"first_day" date NOT NULL,
	"last_day" date NOT NULL,
	"lines" jsonb NOT NULL,
	"imported_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "amazon_orders_reports_month_unique" UNIQUE("month")
);
