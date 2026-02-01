/**
 * IBM watsonx.ai LLM Provider Configuration
 * 
 * watsonx is the only supported provider.
 * Configuration is done via environment variables (WATSONX_API_KEY, WATSONX_PROJECT_ID).
 */

export const PROVIDERS = [
  {
    key: "watsonx",
    label: "IBM watsonx.ai",
    apiKeyName: "watsonx_api_key",
    modelName: "watsonx_model_name",
    defaultModelName: "ibm/granite-vision-3-2-2b",
    apiDoc: "https://cloud.ibm.com/iam/apikeys",
    apiDocLabel: "IBM Cloud IAM Console",
    placeholder: "Configured via environment variables",
    help: {
      url: "https://dataplatform.cloud.ibm.com/docs/content/wsj/getting-started/overview-wx.html",
      label: "IBM watsonx.ai Documentation"
    },
    logo: "/logo/ibm.svg",
    models: [
      { id: "ibm/granite-vision-3-2-2b", name: "Granite Vision 3.2 2B" },
      { id: "ibm/granite-3-2-8b-instruct", name: "Granite 3.2 8B Instruct" },
      { id: "ibm/granite-3-2-2b-instruct", name: "Granite 3.2 2B Instruct" },
      { id: "meta-llama/llama-3-2-90b-vision-instruct", name: "Llama 3.2 90B Vision" },
    ]
  },
]

export const WATSONX_MODELS = [
  {
    id: "ibm/granite-vision-3-2-2b",
    name: "Granite Vision 3.2 2B",
    description: "Best for document extraction and OCR",
    useCase: "documents",
  },
  {
    id: "ibm/granite-3-2-8b-instruct",
    name: "Granite 3.2 8B Instruct",
    description: "Best for complex reasoning and text processing",
    useCase: "reasoning",
  },
  {
    id: "ibm/granite-3-2-2b-instruct",
    name: "Granite 3.2 2B Instruct",
    description: "Fast, lightweight tasks",
    useCase: "simple",
  },
  {
    id: "meta-llama/llama-3-2-90b-vision-instruct",
    name: "Llama 3.2 90B Vision",
    description: "Complex multi-page documents",
    useCase: "complex-documents",
  },
]
