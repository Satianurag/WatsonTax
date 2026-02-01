/**
 * WatsonTax - IBM watsonx.ai LLM Provider
 * 
 * Native REST API implementation - no LangChain dependency.
 * Uses IBM watsonx.ai foundation models for document analysis.
 */

// =============================================================================
// Types
// =============================================================================

export type WatsonxModel =
  | "ibm/granite-vision-3-2-2b"
  | "ibm/granite-3-2-8b-instruct"
  | "ibm/granite-3-2-2b-instruct"
  | "meta-llama/llama-3-2-90b-vision-instruct"

export interface LLMConfig {
  apiKey: string
  projectId: string
  serviceUrl: string
  model: WatsonxModel
}

export interface LLMRequest {
  prompt: string
  schema?: Record<string, unknown>
  attachments?: AttachmentInput[]
}

export interface AttachmentInput {
  contentType: string
  base64: string
  filename?: string
}

export interface LLMResponse {
  output: Record<string, string>
  tokensUsed?: number
  provider: "watsonx"
  model: WatsonxModel
  error?: string
}

interface WatsonxTokenResponse {
  access_token: string
  expiration: number
  token_type: string
}

interface WatsonxGenerateResponse {
  results: Array<{
    generated_text: string
    generated_token_count?: number
    input_token_count?: number
    stop_reason?: string
  }>
}

// =============================================================================
// Configuration
// =============================================================================

function getConfig(): LLMConfig {
  const apiKey = process.env.WATSONX_API_KEY
  const projectId = process.env.WATSONX_PROJECT_ID
  const serviceUrl = process.env.WATSONX_URL || "https://us-south.ml.cloud.ibm.com"

  if (!apiKey) {
    throw new Error("WATSONX_API_KEY environment variable is required")
  }
  if (!projectId) {
    throw new Error("WATSONX_PROJECT_ID environment variable is required")
  }

  return {
    apiKey,
    projectId,
    serviceUrl,
    model: "ibm/granite-vision-3-2-2b",
  }
}

// =============================================================================
// Token Management
// =============================================================================

let cachedToken: { token: string; expiry: number } | null = null

async function getAccessToken(apiKey: string): Promise<string> {
  // Check if we have a valid cached token
  if (cachedToken && Date.now() < cachedToken.expiry - 60000) {
    return cachedToken.token
  }

  const response = await fetch("https://iam.cloud.ibm.com/identity/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "urn:ibm:params:oauth:grant-type:apikey",
      apikey: apiKey,
    }),
  })

  if (!response.ok) {
    throw new Error(`Failed to get IBM access token: ${response.status}`)
  }

  const data: WatsonxTokenResponse = await response.json()

  cachedToken = {
    token: data.access_token,
    expiry: data.expiration * 1000,
  }

  return data.access_token
}

// =============================================================================
// Model Selection
// =============================================================================

function selectModel(req: LLMRequest): WatsonxModel {
  // If attachments contain images, use vision model
  if (req.attachments && req.attachments.length > 0) {
    const hasImages = req.attachments.some(att =>
      att.contentType.startsWith("image/")
    )
    if (hasImages) {
      // Use Granite Vision for most document extraction
      // Fall back to Llama for complex multi-page documents
      if (req.attachments.length > 3) {
        return "meta-llama/llama-3-2-90b-vision-instruct"
      }
      return "ibm/granite-vision-3-2-2b"
    }
  }

  // For text-only requests, use Granite 8B for better reasoning
  if (req.prompt.length > 4000) {
    return "ibm/granite-3-2-8b-instruct"
  }

  // Lightweight model for simple queries
  return "ibm/granite-3-2-2b-instruct"
}

// =============================================================================
// Core Request Function
// =============================================================================

async function requestWatsonx(config: LLMConfig, req: LLMRequest): Promise<LLMResponse> {
  const selectedModel = selectModel(req)

  try {
    const accessToken = await getAccessToken(config.apiKey)

    // Build the prompt with schema instructions
    let fullPrompt = req.prompt
    if (req.schema) {
      const schemaStr = JSON.stringify(req.schema, null, 2)
      fullPrompt = `${req.prompt}\n\nRespond with valid JSON matching this schema:\n${schemaStr}\n\nJSON Response:`
    }

    // Build request body
    const requestBody: Record<string, unknown> = {
      model_id: selectedModel,
      project_id: config.projectId,
      input: fullPrompt,
      parameters: {
        decoding_method: "greedy",
        max_new_tokens: 4096,
        min_new_tokens: 1,
        stop_sequences: [],
        repetition_penalty: 1,
      },
    }

    // Add image data for vision models if attachments present
    if (req.attachments && req.attachments.length > 0 && selectedModel.includes("vision")) {
      const images = req.attachments
        .filter(att => att.contentType.startsWith("image/"))
        .map(att => ({
          type: "image",
          data: att.base64,
          media_type: att.contentType,
        }))

      if (images.length > 0) {
        requestBody.input = {
          text: fullPrompt,
          images: images,
        }
      }
    }

    const response = await fetch(`${config.serviceUrl}/ml/v1/text/generation?version=2024-05-20`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`watsonx API error: ${response.status} - ${errorText}`)
    }

    const data: WatsonxGenerateResponse = await response.json()

    if (!data.results || data.results.length === 0) {
      throw new Error("No results from watsonx")
    }

    const generatedText = data.results[0].generated_text
    const tokensUsed = (data.results[0].input_token_count || 0) + (data.results[0].generated_token_count || 0)

    // Parse JSON response if schema was provided
    let output: Record<string, string>
    if (req.schema) {
      try {
        // Extract JSON from the response
        const jsonMatch = generatedText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          output = JSON.parse(jsonMatch[0])
        } else {
          output = JSON.parse(generatedText)
        }
      } catch {
        console.warn("Failed to parse JSON response, returning raw text")
        output = { text: generatedText }
      }
    } else {
      output = { text: generatedText }
    }

    return {
      output,
      tokensUsed,
      provider: "watsonx",
      model: selectedModel,
    }
  } catch (error) {
    console.error("watsonx request failed:", error)
    return {
      output: {},
      provider: "watsonx",
      model: selectedModel,
      error: error instanceof Error ? error.message : "watsonx request failed",
    }
  }
}

// =============================================================================
// Public API - Compatible with existing codebase
// =============================================================================

// Legacy-compatible settings interface (for gradual migration)
export interface LLMSettings {
  providers: Array<{
    provider: string
    apiKey: string
    model: string
  }>
}

/**
 * Main entry point for LLM requests
 * Ignores legacy settings and uses watsonx directly
 */
export async function requestLLM(_settings: LLMSettings, req: LLMRequest): Promise<LLMResponse> {
  const config = getConfig()
  return requestWatsonx(config, req)
}

/**
 * Check if watsonx is properly configured
 */
export function isWatsonxConfigured(): boolean {
  try {
    getConfig()
    return true
  } catch {
    return false
  }
}

/**
 * Get available models
 */
export function getAvailableModels(): WatsonxModel[] {
  return [
    "ibm/granite-vision-3-2-2b",
    "ibm/granite-3-2-8b-instruct",
    "ibm/granite-3-2-2b-instruct",
    "meta-llama/llama-3-2-90b-vision-instruct"
  ]
}
