import { getViewer } from "@/server/auth/viewer";
import { suggestionCover } from "@/server/event-admin";

/** The picture a student sent with an event request: only they and the moderators can open it (RLS). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer || viewer.access !== "ok") return new Response(null, { status: 404 });
  const image = await suggestionCover(viewer.id, (await params).id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
