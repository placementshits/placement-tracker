const sections = [
  {
    heading: "Projects",
    researchRow: "Projects",
    points: [
      "Explain the problem and who the project helps.",
      "Show the feature you personally built.",
      "Draw the request flow from the UI to the API and database.",
      "Explain one design trade-off you made.",
      "Demo one failure case and how you handle it.",
      "Document the setup steps in your README.",
    ],
    resources: [
      { title: "GitHub README guide", url: "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes" },
    ],
  },
  {
    heading: "DSA",
    researchRow: "DSA topics",
    points: [
      "Arrays and hashing: solve Two Sum with a hash map.",
      "Sliding window: practice longest substring without repeats.",
      "Stacks: use Valid Parentheses to practice push and pop.",
      "Binary search: practice finding a boundary in a sorted array.",
      "Trees and graphs: trace BFS and DFS on a small example.",
      "For each solution, state time and space complexity.",
    ],
    resources: [
      { title: "LeetCode Top Interview 150", url: "https://leetcode.com/studyplan/top-interview-150/" },
    ],
  },
  {
    heading: "Networking",
    researchRow: "Core subjects",
    points: [
      "DNS: trace how a domain name resolves to an IP address.",
      "TCP vs. UDP: give one use case for each.",
      "TCP: explain SYN, SYN-ACK, and ACK.",
      "HTTP: identify the method, headers, and status code in DevTools.",
      "HTTPS: explain what TLS adds to an HTTP connection.",
    ],
    resources: [
      { title: "Cloudflare DNS guide", url: "https://www.cloudflare.com/learning/dns/what-is-dns/" },
      { title: "Cloudflare TCP/IP guide", url: "https://www.cloudflare.com/learning/ddos/glossary/tcp-ip/" },
      { title: "MDN HTTP overview", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview" },
      { title: "Cloudflare TLS guide", url: "https://www.cloudflare.com/learning/ssl/transport-layer-security-tls/" },
    ],
  },
];

const networkingTopic = /\b(?:dns|tcp|udp|https?|tls|tcp\/ip|osi|network(?:ing|s)?|ip address)\b/i;
const kitResources = placementKit.flatMap(group => group.resources);
const genericWords = new Set(["experience", "skills", "knowledge", "engineering", "software", "development", "applications", "working", "familiarity", "basic", "and", "with", "using"]);
const words = text => text.toLowerCase().match(/[a-z0-9][a-z0-9+#.]{1,}/g) ?? [];

function findKitResources(topics) {
  const selected = new Map();
  for (const topic of topics) {
    const keywords = words(topic).filter(word => !genericWords.has(word));
    let best;
    let bestScore = 0;
    for (const resource of kitResources) {
      const name = new Set(words(resource.name));
      const description = new Set(words(resource.description));
      const score = keywords.reduce((sum, word) => sum + (name.has(word) ? 3 : description.has(word) ? 1 : 0), 0);
      if (score > bestScore) { best = resource; bestScore = score; }
    }
    if (best) selected.set(best.url, best);
    if (selected.size === 5) break;
  }
  return [...selected.values()];
}

export function addPdfStudyGuide(prep) {
  const sources = [];
  const sourceNumbers = new Map();
  function reference(source) {
    if (!sourceNumbers.has(source.url)) {
      sources.push(source);
      sourceNumbers.set(source.url, sources.length);
    }
    return sourceNumbers.get(source.url);
  }

  function resourcePoint(text, url, title) {
    return { text, url, refs: [reference({ url, title })] };
  }

  function sourcedPoints(labels, include = () => true, maximum = 5) {
    return prep.rows.filter(([label]) => labels.includes(label)).flatMap(([, bullets]) => bullets)
      .filter(({ text, refs }) => refs.length && !/\bUnconfirmed\b/i.test(text) && include(text))
      .slice(0, maximum).map(({ text, refs }) => {
        const cited = refs.map(number => prep.sources[number - 1]).filter(Boolean);
        return { text, refs: cited.map(reference), url: cited[0]?.url };
      });
  }

  const jdTopics = prep.jdTopics ?? [];
  const jdPoints = [
    ...jdTopics.map(topic => ({ text: "From the JD: " + topic, refs: [] })),
    ...sourcedPoints(["JD priorities"], () => true, 6),
  ];
  const reports = sourcedPoints(["Process", "Assessment"],
    text => /\b(?:Candidate report|Official guidance)\b/i.test(text), 6);
  const rows = [
    ...(jdPoints.length ? [["JD priorities", jdPoints]] : []),
    ...(reports.length ? [["Company reports", reports]] : []),
  ];

  for (const { heading, points, resources, researchRow } of sections) {
    const sectionLabels = heading === "Networking" ? ["Networking", researchRow] : [researchRow];
    const companyPoints = sourcedPoints(sectionLabels, heading === "Networking" ? text => networkingTopic.test(text) : () => true, 3);
    rows.push([heading, [
      ...companyPoints,
      ...points.map(text => ({ text, refs: [] })),
      ...resources.map(({ title, url }) => resourcePoint("Study: " + title, url, "Study resource · " + title)),
    ]]);
  }

  const kitPoints = findKitResources(jdTopics).map(({ name, url }) => resourcePoint("Study: " + name, url, "Placement Kit · " + name));
  if (jdTopics.length || prep.checkedAt) {
    kitPoints.push(resourcePoint("Browse more resources in Placement Kit.", "https://www.placementgo.com/placement-kit", "PlacementGo Placement Kit"));
    rows.push(["Placement Kit", kitPoints]);
  }
  return { ...prep, rows, sources };
}
import placementKit from "../placement-kit/resources.json" with { type: "json" };
