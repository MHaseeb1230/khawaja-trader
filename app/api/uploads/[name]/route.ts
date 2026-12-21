import { connection } from "next/server";
import { readLocalProductImage } from "@/lib/images";

type Context = { params: Promise<{ name: string }> };

export async function GET(_request: Request, context: Context) {
  await connection();
  const { name } = await context.params;
  const image = readLocalProductImage(name);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(image.bytes, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
