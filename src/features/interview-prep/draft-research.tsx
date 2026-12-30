"use client";

import { useEffect, useRef, useState } from "react";
import type { ResearchPlan } from "@/features/applications/models";
import { downloadPrepPdf } from "./pdf-export";
import { buildPrepDocument, concisePrepPointer } from "./prep-document";

export interface DraftResearchDetails {
  company: string;
  role: string;
  deadline: string;
  noticeEligibility: string;
  noticeProcess: string;
  interviewDate: string;
  jobDescription?: string;
}

type PrepRow = [string, { text: string; refs: number[] }[]];

export function DraftResearch({ details, className, plan, pending, disabled, onPendingChange, onPlan }: {
  details: DraftResearchDetails;
  className: string;
  plan: ResearchPlan | null;
  pending: boolean;
  disabled: boolean;
  onPendingChange: (pending: boolean) => void;
  onPlan: (plan: ResearchPlan) => void;
}) {
  const request = useRef<AbortController>(null);
  const [message, setMessage] = useState("");
  const input = JSON.stringify(details);
  const report = plan?.context === input ? buildPrepDocument(details, plan, undefined) : null;

  useEffect(() => () => request.current?.abort(), []);

  async function generatePrep() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    onPendingChange(true);
    setMessage(details.jobDescription ? "Matching the job description to interview reports and study resources…" :
      "Searching employer guidance and dated candidate reports…");
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: input,
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Research is unavailable. Try again.");
        return;
      }
      if (controller.signal.aborted) return;
      onPlan({ ...data, context: input });
      setMessage("");
    } catch {
      if (!controller.signal.aborted) setMessage("Research is unavailable. Try again.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) onPendingChange(false);
    }
  }

  return <section className={className} aria-labelledby="draft-prep-title">
    <h2 id="draft-prep-title">Interview prep</h2>
    <p className="field-hint">{details.jobDescription
      ? "Generate a study plan from this job description and company interview research."
      : `Generate a plan for ${details.company}. Add a job description for a more targeted plan.`}</p>
    <div className="button-row">
      <button type="button" className="primary" disabled={disabled || pending || !details.company.trim() || !details.role.trim()} onClick={generatePrep}>
        {pending ? "Searching…" : report ? "Regenerate interview prep" : "Generate interview prep"}
      </button>
      {report && <button type="button" className="secondary" onClick={(event) => {
        void downloadPrepPdf(event.currentTarget, report, setMessage);
      }}>Download PDF</button>}
    </div>
    {message && <p role="status">{message}</p>}
    {report && <>
      <div className="prep-table-wrap">
        <table className="prep-table" aria-label="Interview preparation plan">
          <tbody>
            {(report.rows as PrepRow[]).map(([label, bullets]) => <tr key={label}>
              <th scope="row">{label}</th>
              <td><ul>{bullets.map(({ text, refs }, index) => <li key={index}>
                {concisePrepPointer(text)}{refs.length > 0 && <sup> [{refs.join(", ")}]</sup>}
              </li>)}</ul></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {report.sources.length > 0 && <details className="research-sources">
        <summary>Sources ({report.sources.length})</summary>
        <ol>{report.sources.map(({ title, url }) => <li key={url}>
          <a href={url} target="_blank" rel="noreferrer">{title}</a>
        </li>)}</ol>
      </details>}
    </>}
  </section>;
}
