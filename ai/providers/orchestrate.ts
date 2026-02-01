import { env } from "@/lib/env"

export interface OrchestrateRequest {
    agentId: string
    text: string
    sessionId?: string
    parameters?: Record<string, unknown>
}

export interface OrchestrateResponse {
    output: string
    sessionId: string
    confidence?: number
}

/**
 * Execute a sequence with IBM watsonx Orchestrate
 */
export async function runOrchestrateSequence(req: OrchestrateRequest): Promise<OrchestrateResponse> {
    if (!env.WATSONX_ORCHESTRATE_URL) {
        throw new Error("WATSONX_ORCHESTRATE_URL is not configured")
    }

    const response = await fetch(`${env.WATSONX_ORCHESTRATE_URL}/v1/agents/${req.agentId}/turn`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${env.WATSONX_API_KEY}`, // Uses same IAM key usually
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            input: {
                text: req.text,
            },
            session_id: req.sessionId,
            parameters: req.parameters,
        }),
    })

    if (!response.ok) {
        throw new Error(`Orchestrate API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    return {
        output: data.output?.text || "",
        sessionId: data.session_id,
        confidence: data.confidence,
    }
}
