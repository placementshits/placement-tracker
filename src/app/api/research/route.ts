import { getResearch, ResearchProviderError } from "@/features/interview-prep/research-provider";
import { jobDescriptionLimit } from "@/features/applications/models";
import { workspaceAccountId } from "@/lib/account-access";
import { trackerOrigin } from "@/lib/storage-mode";

const fieldLimits = {
  company: 100, role: 120, deadline: 10, noticeEligibility: 1200, noticeProcess: 1200, interviewDate: 10,
  jobDescription: jobDescriptionLimit,
};
const maximumRequestBytes = 42000;
const researchWindowMs = 10 * 60 * 1000;
const accountRequests = new Map<string, number>();
let windowEndsAt = 0;
let totalRequests = 0;

function reply(data: unknown, status = 200, retryAfter: number | null = null) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (retryAfter !== null) headers.set("Retry-After", String(retryAfter));
  return Response.json(data, { status, headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== trackerOrigin()) {
    return reply({ error: "Start a research request from the tracker." }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Send application details as JSON." }, 415);
  }

  const account = await workspaceAccountId();
  if (!account) return reply({ error: "Sign in to research interview preparation." }, 401);

  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return reply({ error: "Live interview research is unavailable. The server needs a Groq API key." }, 503);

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

  const now = Date.now();
  if (now >= windowEndsAt) {
    accountRequests.clear();
    totalRequests = 0;
    windowEndsAt = now + researchWindowMs;
  }
  const accountCount = accountRequests.get(account) ?? 0;
  if (accountCount >= 3 || totalRequests >= 30) {
    return reply({ error: "Research is at its usage limit. Try again in a few minutes." }, 429);
  }
  accountRequests.set(account, accountCount + 1);
  totalRequests += 1;

  const requestWindowEndsAt = windowEndsAt;
  try {
    return reply(await getResearch(details, key));
  } catch (error) {
    if (error instanceof ResearchProviderError) {
      if (error.status === 429 && windowEndsAt === requestWindowEndsAt) {
        accountRequests.set(account, Math.max(0, (accountRequests.get(account) ?? 1) - 1));
      }
      return reply({ error: error.message }, error.status, error.retryAfter);
    }
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "Research timed out. Try again."
      : "Interview prep could not be completed. Your application is still available to save.";
    return reply({ error: message }, 502);
  }
}
