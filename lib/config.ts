import { env } from "./env"

const config = {
  app: {
    title: "WatsonTax",
    description: "Your personal AI accountant",
    version: process.env.npm_package_version || "0.6.0",
    baseURL: env.BASE_URL,
    supportEmail: "support@example.com",
  },
  upload: {
    acceptedMimeTypes: "image/*,.pdf,.doc,.docx,.xls,.xlsx",
    images: {
      maxWidth: 1800,
      maxHeight: 1800,
      quality: 90,
    },
    pdfs: {
      maxPages: 10,
      dpi: 150,
      quality: 90,
      maxWidth: 1500,
      maxHeight: 1500,
    },
  },
  watsonx: {
    apiKey: env.WATSONX_API_KEY,
    projectId: env.WATSONX_PROJECT_ID,
    serviceUrl: env.WATSONX_URL,
    orchestrateUrl: env.WATSONX_ORCHESTRATE_URL,
  },
  storage: {
    endpoint: env.IBM_COS_ENDPOINT,
    region: env.IBM_COS_REGION,
    bucket: env.IBM_COS_BUCKET,
    accessKeyId: env.IBM_COS_ACCESS_KEY,
    secretAccessKey: env.IBM_COS_SECRET_KEY,
  },
  auth: {
    secret: "",
    loginUrl: "/enter",
    disableSignup: false,
  },
  stripe: {
    secretKey: "",
    webhookSecret: "",
    paymentSuccessUrl: "",
    paymentCancelUrl: "",
  },
  email: {
    apiKey: "",
    from: "WatsonTax <noreply@example.com>",
    audienceId: "",
  },
} as const

export default config
