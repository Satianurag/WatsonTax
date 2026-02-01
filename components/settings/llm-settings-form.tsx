"use client"

import { fieldsToJsonSchema } from "@/ai/schema"
import { saveSettingsAction } from "@/app/(app)/settings/actions"
import { FormError } from "@/components/forms/error"
import { FormTextarea } from "@/components/forms/simple"
import { Button } from "@/components/ui/button"
import { Card, CardTitle } from "@/components/ui/card"
import { Field } from "@/prisma/client"
import { CircleCheckBig, Edit } from "lucide-react"
import Link from "next/link"
import { useActionState } from "react"
import { PROVIDERS } from "@/lib/llm-providers"

export default function LLMSettingsForm({
  settings,
  fields,
}: {
  settings: Record<string, string>
  fields: Field[]
}) {
  const [saveState, saveAction, pending] = useActionState(saveSettingsAction, null)

  const watsonx = PROVIDERS[0]

  return (
    <>
      <form action={saveAction} className="space-y-4">
        <div className="bg-muted rounded-xl p-6 border border-blue-100 shadow-sm mb-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="p-2 bg-blue-600 rounded-lg text-white font-bold text-xs">AI</span>
            <h3 className="font-bold text-lg">{watsonx.label}</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            WatsonTax is configured to use enterprise-grade IBM watsonx.ai foundation models.
            All AI operations are processed through your managed IBM Cloud environment.
          </p>
          <div className="flex items-center gap-2 text-xs font-mono bg-white/50 p-2 rounded border">
            <span className="text-blue-600">MODEL_ID:</span>
            <span>{process.env.NEXT_PUBLIC_WATSONX_MODEL || watsonx.defaultModelName}</span>
          </div>
        </div>

        <FormTextarea
          title="System Prompt for AI Analysis"
          name="prompt_analyse_new_file"
          defaultValue={settings.prompt_analyse_new_file}
          className="h-96 font-mono text-sm"
          description="Adjust how AI extracts data from your receipts and invoices. You can guide it to handle specific tax rules or custom fields."
        />

        <div className="flex flex-row items-center gap-4">
          <Button type="submit" disabled={pending} className="bg-blue-600 hover:bg-blue-700">
            {pending ? "Saving..." : "Save Analysis Rules"}
          </Button>
          {saveState?.success && (
            <p className="text-green-500 flex flex-row items-center gap-2 font-medium">
              <CircleCheckBig className="w-5 h-5" />
              Settings saved!
            </p>
          )}
        </div>

        {saveState?.error && <FormError>{saveState.error}</FormError>}
      </form>

      <Card className="flex flex-col gap-4 p-6 bg-slate-50 border-slate-200 mt-12 rounded-xl">
        <CardTitle className="flex flex-row justify-between items-center gap-2">
          <span className="text-md font-bold text-slate-700">
            Extraction Schema
          </span>
          <Link
            href="/settings/fields"
            className="text-xs font-semibold underline inline-flex flex-row items-center gap-1 text-blue-600"
          >
            <Edit className="w-4 h-4" /> Edit Fields
          </Link>
        </CardTitle>
        <p className="text-sm text-slate-500">
          This is the JSON schema sent to watsonx.ai to ensure structured data extraction.
          Modify fields to change what information is captured.
        </p>
        <pre className="text-xs bg-white p-4 rounded-lg border border-slate-200 overflow-auto max-h-60 text-slate-600 font-mono">
          {JSON.stringify(fieldsToJsonSchema(fields), null, 2)}
        </pre>
      </Card>
    </>
  )
}
