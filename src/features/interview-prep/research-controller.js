import { element, formValues, get } from "../../lib/browser-dom";
import { buildPrepDocument, concisePrepPointer } from "./prep-document";

export function createResearchController({ form, prepItems, addPrepItem }) {
  const researchButton = get("run-research");
  const researchFields = ["company", "role", "deadline", "noticeEligibility", "noticeProcess"];
  let currentResearch = null;
  let researchRequest = null;
  let exampleResearch = null;

  function researchDetails() {
    const jobDescription = form.elements.namedItem("jobDescription").value.trim();
    return { ...formValues(form, researchFields), interviewDate: get("prep-date").value,
      ...(jobDescription && { jobDescription }) };
  }

  function researchForApplication() {
    return currentResearch?.context === JSON.stringify(researchDetails()) ? currentResearch : null;
  }

  function cancelResearch() {
    researchRequest?.abort();
    researchRequest = null;
    researchButton.disabled = false;
  }


  function prepDraft() {
    const checklist = [...prepItems.children].map((item) => ({
      text: item.dataset.prepText, done: item.querySelector("input").checked,
    }));
    const pending = get("prep-new-item").value.trim();
    if (pending) checklist.push({ text: pending, done: false });
    return { topics: get("prep-topics").value.trim(), checklist };
  }

  function updatePrepPdfButton() {
    const { company, role } = exampleResearch?.details ?? researchDetails();
    get("download-prep-pdf").disabled = !company || !role;
  }

  function prepPdfForEditor() {
    if (exampleResearch) return buildPrepDocument(exampleResearch.details, exampleResearch);
    return buildPrepDocument(researchDetails(), researchForApplication(), prepDraft());
  }


  function showResearch(plan, message, canApply = false) {
    get("research-status").textContent = message;
    get("research-results").hidden = !plan;
    get("use-research").hidden = !canApply;
    const container = get("research-plan");
    container.replaceChildren();
    updatePrepPdfButton();
    if (!plan) return;

    const { rows, sources } = buildPrepDocument(plan.details ?? researchDetails(), plan);
    const wrap = element("div", "prep-table-wrap");
    const table = element("table", "prep-table");
    table.setAttribute("aria-label", "Interview preparation plan");
    const headings = table.createTHead().insertRow();
    for (const label of ["Area", "Prep pointers"]) {
      const cell = element("th", "", label);
      cell.scope = "col";
      headings.append(cell);
    }
    const body = table.createTBody();
    for (const [label, bullets] of rows) {
      const row = body.insertRow();
      const heading = element("th", "", label);
      heading.scope = "row";
      row.append(heading);
      const cell = row.insertCell();
      const list = element("ul");
      for (const { text, refs } of bullets.slice(0, 3)) {
        const item = element("li", "", concisePrepPointer(text));
        if (refs.length) item.append(element("span", "prep-ref", " [" + refs.join(", ") + "]"));
        list.append(item);
      }
      cell.append(list);
      if (bullets.length > 3) cell.append(element("p", "prep-more", (bullets.length - 3) + " more in the PDF"));
    }
    wrap.append(table);
    container.append(wrap);
    if (sources.length) {
      const section = element("details", "research-sources");
      section.append(element("summary", "", "Sources (" + sources.length + ")"));
      const list = element("ol");
      for (const { title, url } of sources) {
        const item = element("li");
        const link = element("a", "", title);
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        item.append(link);
        list.append(item);
      }
      section.append(list);
      container.append(section);
    }
  }

  function showSavedResearch() {
    const plan = researchForApplication();
    const message = plan
      ? "Web research checked " + new Date(plan.checkedAt).toLocaleDateString() + "."
      : "Review the company and role before searching.";
    showResearch(plan, message, !!plan);
  }

  function resetInterviewResearch(savedPlan = null) {
    cancelResearch();
    exampleResearch = null;
    currentResearch = savedPlan;
    showSavedResearch();
  }

  async function runInterviewResearch() {
    const details = researchDetails();
    if (!details.company || !details.role) {
      get("research-status").textContent = "Enter the company and role before searching.";
      return;
    }
    cancelResearch();
    const request = new AbortController();
    const context = JSON.stringify(details);
    researchRequest = request;
    exampleResearch = null;
    researchButton.disabled = true;
    showResearch(null, details.jobDescription ? "Matching the job description to interview reports and study resources…" :
      "Searching official recruitment pages and dated candidate reports…");
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: context,
        signal: request.signal,
      });
      const plan = await response.json();
      if (!response.ok) throw new Error(plan.error);
      if (researchRequest !== request) return;
      if (context !== JSON.stringify(researchDetails())) {
        showResearch(null, "The application details changed. Search again for the updated details.");
        return;
      }
      currentResearch = { ...plan, context };
      showSavedResearch();
    } catch (error) {
      if (researchRequest !== request) return;
      const message = error instanceof TypeError
        ? "Research is unavailable. Try again in a moment, or view the sourced example."
        : error.message;
      showResearch(researchForApplication(), message, !!researchForApplication());
    } finally {
      if (researchRequest === request) cancelResearch();
    }
  }

  function useResearchForPrep() {
    const plan = researchForApplication();
    if (!plan || exampleResearch) return;
    const recommendations = plan.items.filter(({ evidence }) => evidence === "recommendation");
    const topicField = get("prep-topics");
    const lines = new Set(topicField.value.split("\n").filter(Boolean));
    for (const { category, text } of recommendations) {
      if (["dsa", "core", "networking", "jd_topics"].includes(category) && [...lines, text].join("\n").length <= topicField.maxLength) lines.add(text);
      if (category === "checklist" && ![...prepItems.children].some((item) => item.dataset.prepText === text)) addPrepItem({ text });
    }
    topicField.value = [...lines].join("\n");
    get("research-status").textContent = "Topics and checklist added. Save the application to keep your plan.";
  }

  function showResearchExample() {
    cancelResearch();
    const oa = { title: "Amazon university SDE online assessment", url: "https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/university/software-development-engineer" };
    const fundamentals = { title: "Amazon software development interview topics", url: "https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-topics" };
    const candidate = { title: "September 2026 on-campus SDE intern report", url: "https://leetcode.com/discuss/post/8536395/amazon-sde-intern-interview-experience-o-1c4x/" };
    const previous = { title: "July 2025 Bengaluru SDE intern report", url: "https://www.jointaro.com/interviews/companies/amazon/experiences/sde-intern-bengaluru-july-1-2025-no-offer-positive-4f33f47e/" };
    const items = [
      ["today", "recommendation", "Try Amazon’s practice assessment, then solve one graph traversal problem and explain its time and space complexity.", [oa, candidate]],
      ["interview", "candidate_report", "One September 2026 campus candidate reported a technical round and a hiring-manager round that began with a project discussion.", [candidate]],
      ["interview", "unconfirmed", "The exact round order and question format for your campus drive are unconfirmed. Check the recruiter’s invitation.", []],
      ["assessment", "official", "Amazon’s university internship guide describes coding, workstyles, and a feedback survey. It estimates about 90 minutes for the assessment.", [oa]],
      ["previous_questions", "candidate_report", "A July 2025 candidate in Bengaluru described a binary-search problem about distributing extra parcels while minimizing the maximum load. This was one candidate’s assessment.", [previous]],
      ["dsa", "recommendation", "Start with arrays and binary search, then review breadth-first search and union-find. The graph topics come from one dated campus report.", [previous, candidate]],
      ["core", "recommendation", "Revise object-oriented design, database fundamentals, operating systems, and networking fundamentals. Amazon lists these as broad software interview topics.", [fundamentals]],
      ["projects", "recommendation", "Prepare a short walkthrough of one project. Explain your contribution, one technical decision, how you tested it, and a trade-off. A campus report described an in-depth project discussion.", [candidate]],
      ["checklist", "recommendation", "Complete the practice assessment and review your chosen coding language.", [oa]],
      ["checklist", "recommendation", "Verify your round order and topics with your recruiting contact.", [fundamentals]],
      ["checklist", "recommendation", "Rehearse two examples of handling a missed deadline or getting unblocked.", [candidate]],
    ].map(([category, evidence, text, sources]) => ({ category, evidence, text, sources }));
    exampleResearch = {
      details: { company: "Amazon", role: "Software Development Engineer Intern" },
      checkedAt: "2026-12-17T12:00:00Z",
      items,
    };
    showResearch(exampleResearch, "Sourced example · reviewed December 17, 2026.");
  }

  function syncResearchInput(target) {
    if (["company", "role"].includes(target.name) || target.id === "placement-notice-text") updatePrepPdfButton();
    if (!exampleResearch && currentResearch && !researchRequest && (researchFields.includes(target.name) || target.name === "jobDescription" ||
      ["prep-date", "placement-notice-text"].includes(target.id) || target.dataset.field)) showSavedResearch();
  }

  return { cancelResearch, researchForApplication, resetInterviewResearch, runInterviewResearch, showResearchExample, syncResearchInput, prepDraft, prepPdfForEditor, useResearchForPrep };
}
