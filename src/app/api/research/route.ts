import { getResearch } from "@/features/interview-prep/research-provider";

const fieldLimits = {
  company: 100, role: 120, deadline: 10, noticeEligibility: 1200, noticeProcess: 1200, interviewDate: 10,
};
const maximumRequestBytes = 12000;

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return reply({ error: "Start a research request from the tracker." }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Send application details as JSON." }, 415);
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) return reply({ error: "Set OPENAI_API_KEY in .env.local and restart the tracker to use live search." }, 503);

  let input: Record<string, unknown>;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing request body");
    const decoder = new TextDecoder();
    let bytes = 0;
    let body = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maximumRequestBytes) {
        await reader.cancel();
        return reply({ error: "The notice details exceed the research limit." }, 413);
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    input = JSON.parse(body + decoder.decode());
    if (!input || typeof input !== "object") throw new Error("Invalid request body");
  } catch {
    return reply({ error: "Enter a company and role before starting research." }, 400);
  }

  const details = Object.fromEntries(Object.entries(fieldLimits).map(([field, maximum]) => {
    const value = input[field];
    return [field, typeof value === "string" ? value.trim().slice(0, maximum) : ""];
  }));
  if (!details.company || !details.role) return reply({ error: "Enter a company and role before starting research." }, 400);

  try {
    return reply(await getResearch(details, key));
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "Research timed out. Try again."
      : "The research provider could not complete the request. Check API access or try again.";
    return reply({ error: message }, 502);
  }
}
