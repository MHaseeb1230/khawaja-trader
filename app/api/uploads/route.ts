import { NextResponse } from "next/server";
import { connection } from "next/server";
import { adminOk } from "@/lib/auth";
import { saveProductImage } from "@/lib/images";

export async function POST(request: Request) {
  await connection();
  if (!(await adminOk())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a photo first" }, { status: 400 });
    }
    const imageUrl = await saveProductImage(file);
    return NextResponse.json({ imageUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not upload the photo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
