import { LoginForm } from "@/components/auth/login-form"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { ColoredText } from "@/components/ui/colored-text"
import Image from "next/image"

export default async function LoginPage() {
  return (
    <Card className="w-full max-w-xl mx-auto p-8 flex flex-col items-center justify-center gap-4 border-none shadow-none bg-transparent">
      <Image src="/logo/512.png" alt="Logo" width={144} height={144} className="w-36 h-36 mb-4" />
      <CardTitle className="text-4xl font-bold mb-2">
        <ColoredText>Welcome back</ColoredText>
      </CardTitle>
      <p className="text-muted-foreground mb-8 text-center">
        Sign in to your WatsonTax Cloud account
      </p>
      <CardContent className="w-full">
        <LoginForm />
      </CardContent>
    </Card>
  )
}
