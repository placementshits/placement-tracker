// Keep company aliases and verified recruitment domains together.
const stripeDomains = ["stripe.com"];
const amazonDomains = ["amazon.jobs", "atoz.amazon"];
const employerDomains = new Map([
  ["stripe", stripeDomains],
  ["stripe inc", stripeDomains],
  ["amazon", amazonDomains],
  ["amazon web services", amazonDomains],
  ["aws", amazonDomains],
]);

export function classifyEvidence(company, evidence, sources) {
  if (evidence !== "official") return evidence;
  if (!sources.length) return "unconfirmed";

  const employer = company.toLowerCase().trim().replace(/[,\.]/g, "").replace(/\s+/g, " ");
  const verifiedDomains = employerDomains.get(employer);
  const allFirstParty = verifiedDomains && sources.every(({ url }) => {
    const parsed = URL.parse(url);
    return parsed?.protocol === "https:" && !parsed.username && !parsed.password && !parsed.port
      && verifiedDomains.includes(parsed.hostname.replace(/^www\./, ""));
  });
  return allFirstParty ? "official" : "candidate_report";
}
