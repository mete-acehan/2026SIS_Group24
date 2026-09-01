export function GET() {
  return Response.json({
    status: "ok",
    service: "convene-api",
    timestamp: new Date().toISOString(),
  });
}
