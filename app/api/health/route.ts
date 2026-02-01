import { NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"

/**
 * Health check endpoint for IBM Cloud Code Engine
 * Verifies application connectivity and database availability
 */
export async function GET() {
    const health = {
        status: "healthy",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        components: {
            database: "unknown",
            storage: "managed",
            ai: "watsonx"
        }
    }

    try {
        // Check database connectivity
        await supabaseAdmin.from("users").select("count", { count: "exact", head: true })
        health.components.database = "connected"
    } catch (error) {
        console.error("Health check database error:", error)
        health.status = "degraded"
        health.components.database = "disconnected"
    }

    const status = health.status === "healthy" ? 200 : 503
    return NextResponse.json(health, { status })
}
