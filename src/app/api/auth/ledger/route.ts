import { NextResponse } from "next/server";

import { writeAccountWorkbook } from "@/server/export/workbook";

export const dynamic = "force-dynamic";

/** Local download of the operator workbook. Production does not expose every account. */
export async function GET() {
  if (process.env.NODE_ENV === "production") return new NextResponse(null, { status: 404 });
  const bytes = await writeAccountWorkbook();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="bastion.xlsx"',
      "cache-control": "no-store",
    },
  });
}
