# WatsonTax — AI Accountant on IBM watsonx

WatsonTax is an AI-powered accounting application designed for freelancers and small businesses, optimized to run natively on **IBM watsonx.ai**.

Upload photos of receipts, invoices, or PDFs, and WatsonTax will automatically recognize and extract transaction data using IBM Granite foundation models.

## ✨ Features

- **AI Document Analysis**: Powered by IBM watsonx.ai foundation models (`granite-vision`).
- **Orchestrate Integration**: Built-in support for IBM watsonx Orchestrate agents.
- **Multi-currency Support**: Automatic conversion based on historical exchange rates.
- **Customizable Fields**: Create specific AI prompts to extract the data you need.
- **IBM Cloud Storage**: Native integration with IBM Cloud Object Storage (COS).

## 🚀 Deployment on IBM Cloud Code Engine

This project is designed to be deployed as a containerized Next.js application.

### Prerequisites

- **IBM Cloud Account**
- **watsonx.ai Project ID** and API Key
- **IBM Cloud Object Storage** credentials
- **Supabase Project** (URL and Keys)

### Environment Variables

Copy `.env.example` to `.env` and fill in your credentials from IBM Cloud and Supabase.

## ⌨️ Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev -- -p 7331
```

Visit `http://localhost:7331` to access WatsonTax.
