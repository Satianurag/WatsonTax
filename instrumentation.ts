// WatsonTax - IBM watsonx.ai instrumentation
// Minimal version for production hygiene

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Enforce env validation
    await import('./lib/env');
  }
}

export const onRequestError = (err: any) => {
  console.error('Request error:', err);
};
