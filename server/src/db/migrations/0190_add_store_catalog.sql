CREATE TABLE "store_entitlements" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"listing_id" integer NOT NULL,
	"source" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_entitlements_source_chk" CHECK ("store_entitlements"."source" in ('free', 'purchase', 'grant'))
);
--> statement-breakpoint
CREATE TABLE "store_listings" (
	"id" serial PRIMARY KEY NOT NULL,
	"book_id" integer NOT NULL,
	"summary" text,
	"kind" varchar(20) NOT NULL,
	"audience" varchar(20) DEFAULT 'both' NOT NULL,
	"access" varchar(10) NOT NULL,
	"price_vnd" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_listings_kind_chk" CHECK ("store_listings"."kind" in ('material', 'ebook', 'audiobook')),
	CONSTRAINT "store_listings_audience_chk" CHECK ("store_listings"."audience" in ('public', 'school', 'both')),
	CONSTRAINT "store_listings_access_chk" CHECK ("store_listings"."access" in ('free', 'paid')),
	CONSTRAINT "store_listings_status_chk" CHECK ("store_listings"."status" in ('draft', 'published')),
	CONSTRAINT "store_listings_price_chk" CHECK (("store_listings"."access" = 'free' and "store_listings"."price_vnd" = 0) or ("store_listings"."access" = 'paid' and "store_listings"."price_vnd" > 0))
);
--> statement-breakpoint
CREATE TABLE "store_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"listing_id" integer NOT NULL,
	"amount_vnd" integer NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_orders_status_chk" CHECK ("store_orders"."status" in ('pending', 'paid', 'cancelled')),
	CONSTRAINT "store_orders_amount_chk" CHECK ("store_orders"."amount_vnd" > 0)
);
--> statement-breakpoint
ALTER TABLE "store_entitlements" ADD CONSTRAINT "store_entitlements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_entitlements" ADD CONSTRAINT "store_entitlements_listing_id_store_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."store_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_listings" ADD CONSTRAINT "store_listings_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_listing_id_store_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."store_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "store_entitlements_user_listing_uidx" ON "store_entitlements" USING btree ("user_id","listing_id");--> statement-breakpoint
CREATE INDEX "store_entitlements_listing_idx" ON "store_entitlements" USING btree ("listing_id");--> statement-breakpoint
CREATE UNIQUE INDEX "store_listings_book_id_uidx" ON "store_listings" USING btree ("book_id");--> statement-breakpoint
CREATE INDEX "store_listings_status_published_idx" ON "store_listings" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "store_orders_user_idx" ON "store_orders" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "store_orders_status_idx" ON "store_orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "store_orders_pending_user_listing_uidx" ON "store_orders" USING btree ("user_id","listing_id") WHERE "store_orders"."status" = 'pending';