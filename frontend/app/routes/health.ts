export function loader() {
  return Response.json({ ready: true }, { headers: { "Cache-Control": "no-store" } });
}
