import { z } from "zod";

const envSchema = z.object({
    // App Config
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.string().or(z.number()).default(3000),
    BASE_URL: z.string().url().default("http://localhost:3000"),

    // Watsonx Config
    WATSONX_API_KEY: z.string().min(1, "WATSONX_API_KEY is required"),
    WATSONX_PROJECT_ID: z.string().min(1, "WATSONX_PROJECT_ID is required"),
    WATSONX_URL: z.string().url(),
    WATSONX_ORCHESTRATE_URL: z.string().url(),

    // IBM COS Config
    IBM_COS_ENDPOINT: z.string().min(1, "IBM_COS_ENDPOINT is required"),
    IBM_COS_REGION: z.string().min(1, "IBM_COS_REGION is required"),
    IBM_COS_BUCKET: z.string().min(1, "IBM_COS_BUCKET is required"),
    IBM_COS_ACCESS_KEY: z.string().min(1, "IBM_COS_ACCESS_KEY is required"),
    IBM_COS_SECRET_KEY: z.string().min(1, "IBM_COS_SECRET_KEY is required"),

    // Supabase Config
    NEXT_PUBLIC_SUPABASE_URL: z.string().url("NEXT_PUBLIC_SUPABASE_URL is required"),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),

    // Resend (Email)
    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM_EMAIL: z.string().optional(),
    RESEND_AUDIENCE_ID: z.string().optional(),

    // Stripe
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

export const env = envSchema.parse(process.env);
