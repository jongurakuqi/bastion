import { RegisterInput, register } from "@/server/services/identity";

import { fail, ok, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = RegisterInput.parse(await request.json());
    return ok(await register(input, await requestContext()));
  } catch (err) {
    return fail(err);
  }
}
