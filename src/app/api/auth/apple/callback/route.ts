import { finishProvider, flowCode } from "@/server/services/oauth";
import { authReturn, requestContext, sessionRedirect } from "@/server/http";

export const dynamic = "force-dynamic";

function field(form: FormData, name: string): string | null {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
}

export async function POST(request: Request) {
  const form = await request.formData();
  try {
    const result = await finishProvider(
      "apple",
      {
        code: field(form, "code"),
        state: field(form, "state"),
        error: field(form, "error"),
        name: field(form, "user"),
      },
      await requestContext(),
    );
    return sessionRedirect(result.kind === "mfa_required" ? "/?mfa=1" : "/dashboard", result.issued);
  } catch (err) {
    return authReturn(flowCode("apple", err));
  }
}
