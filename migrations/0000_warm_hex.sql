CREATE TABLE "bot_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"bot_id" integer NOT NULL,
	"start_date" timestamp DEFAULT now(),
	"end_date" timestamp,
	"active" boolean DEFAULT true,
	"amount" integer NOT NULL,
	"last_payment_date" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "bots" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"strategy" text NOT NULL,
	"config" json NOT NULL,
	"active" boolean DEFAULT false,
	"is_suspended" boolean DEFAULT false,
	"suspension_reason" text,
	"profit_loss" integer DEFAULT 0,
	"trades" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"webhook_key" text NOT NULL,
	"api_key" text NOT NULL,
	"creator_earnings" integer DEFAULT 0,
	"is_published" boolean DEFAULT false,
	"subscription_price" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "exchange_credentials" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"exchange" text NOT NULL,
	"api_key" text NOT NULL,
	"api_secret" text NOT NULL,
	"passphrase" text,
	"active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "support_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false,
	"admin_response" text,
	"response_user_id" integer,
	"created_at" timestamp DEFAULT now(),
	"responded_at" timestamp,
	"status" text DEFAULT 'open'
);
--> statement-breakpoint
CREATE TABLE "trading_signals" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"bot_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"source" text NOT NULL,
	"pair" text NOT NULL,
	"action" text NOT NULL,
	"price" double precision NOT NULL,
	"quantity" double precision,
	"expires" timestamp,
	"status" text DEFAULT 'pending' NOT NULL,
	"executed_at" timestamp,
	"profit_loss" double precision,
	"message" text,
	"strategy" text,
	"interval" text,
	"webhook_received" boolean DEFAULT false,
	"webhook_received_at" timestamp,
	"webhook_processing_time" integer,
	"signal_processed" boolean DEFAULT false,
	"signal_processed_at" timestamp,
	"signal_processing_time" integer,
	"api_signal_sent" boolean DEFAULT false,
	"api_signal_sent_at" timestamp,
	"api_signal_time" integer,
	"exchange_order_id" text,
	"exchange_name" text,
	"exchange_confirmed" boolean DEFAULT false,
	"exchange_confirmed_at" timestamp,
	"exchange_response_time" integer,
	"time_to_send" integer,
	"time_to_execute" integer,
	"time_to_complete" integer,
	"account_balance" double precision,
	"error_message" text
);
--> statement-breakpoint
CREATE TABLE "trading_signals_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"sequence_id" serial NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	"signal_data" json NOT NULL,
	"priority" integer DEFAULT 5,
	"status" text DEFAULT 'pending' NOT NULL,
	"locked_by" text,
	"locked_at" timestamp,
	"processed_at" timestamp,
	"error_message" text,
	"retry_count" integer DEFAULT 0,
	"webhook_id" text,
	"result_signal_id" text,
	"checksum" text
);
--> statement-breakpoint
CREATE TABLE "two_factor_verification_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"is_used" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_action_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"action_type" text NOT NULL,
	"reason" text,
	"admin_id" integer NOT NULL,
	"action_date" timestamp DEFAULT now(),
	"additional_data" json
);
--> statement-breakpoint
CREATE TABLE "user_bot_activations" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"bot_id" integer NOT NULL,
	"activated_at" timestamp DEFAULT now(),
	"active" boolean DEFAULT true
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text,
	"email" text NOT NULL,
	"password" text NOT NULL,
	"membership_tier" text DEFAULT 'free',
	"membership_expiry" timestamp,
	"membership_status" text DEFAULT 'active',
	"signals_used_today" integer DEFAULT 0,
	"signals_reset_at" timestamp,
	"discount_code" text,
	"phone" text,
	"is_admin" boolean DEFAULT false,
	"role" text DEFAULT 'user',
	"is_deleted" boolean DEFAULT false,
	"is_blocked" boolean DEFAULT false,
	"block_reason" text,
	"deleted_at" timestamp,
	"blocked_at" timestamp,
	"two_factor_enabled" boolean DEFAULT false,
	"two_factor_method" text,
	"two_factor_secret" text,
	"two_fa_setup_code" text,
	"two_fa_setup_method" text,
	"email_verified" boolean DEFAULT false,
	"email_verification_token" text,
	"email_verification_expiry" timestamp,
	"email_notifications" boolean DEFAULT false,
	"sms_notifications" boolean DEFAULT false,
	"forced_logout" boolean DEFAULT true,
	"last_login" timestamp,
	"reset_token" text,
	"reset_token_expiry" timestamp,
	"stripe_customer_id" text,
	"stripe_subscription_id" text,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "two_factor_verification_tokens" ADD CONSTRAINT "two_factor_verification_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;