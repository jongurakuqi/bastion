import { finishProvider, flowCode } from "@/server/services/oauth";
import { authReturn, requestContext, sessionRedirect } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    const result = await finishProvider(
      "google",
      {
        code: url.searchParams.get("code"),
        state: url.searchParams.get("state"),
        error: url.searchParams.get("error"),
        name: null,
      },
      await requestContext(),
    );
    return sessionRedirect(result.kind === "mfa_required" ? "/?mfa=1" : "/dashboard", result.issued);
  } catch (err) {
    return authReturn(flowCode("google", err));
  }
}
