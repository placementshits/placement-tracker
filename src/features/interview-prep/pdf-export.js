import { addPdfStudyGuide } from "./prep-study-guide";

const prepPdfWidth = 595;
const prepPdfHeight = 842;

function wrapPrepText(context, text, width) {
  const lines = [];
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  let line = "";
  for (const word of String(text).trim().split(/\s+/u)) {
    const next = line ? line + " " + word : word;
    if (context.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    if (context.measureText(word).width <= width) {
      line = word;
      continue;
    }
    for (const { segment } of graphemes.segment(word)) {
      if (line && context.measureText(line + segment).width > width) {
        lines.push(line);
        line = "";
      }
      line += segment;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawPrepPages(prep) {
  const scale = 2;
  const margin = 39;
  const right = prepPdfWidth - margin;
  const bottom = prepPdfHeight - 58;
  const column = margin + 126;
  const leading = 15;
  const normal = '11px "Segoe UI", Arial, sans-serif';
  const bold = 'bold 11px "Segoe UI", Arial, sans-serif';
  const small = '9px "Segoe UI", Arial, sans-serif';
  const pages = [];
  let page;
  let context;
  let y;

  function text(value, x, top, font, color = "#202a40") {
    context.font = font;
    context.fillStyle = color;
    context.fillText(value, x, top);
  }

  function rule(top) {
    context.fillStyle = "#dce1ea";
    context.fillRect(margin, top, right - margin, 0.75);
  }

  function startPage(tableHeader) {
    const canvas = document.createElement("canvas");
    canvas.width = prepPdfWidth * scale;
    canvas.height = prepPdfHeight * scale;
    page = { canvas, links: [] };
    pages.push(page);
    context = canvas.getContext("2d");
    context.scale(scale, scale);
    context.textBaseline = "top";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, prepPdfWidth, prepPdfHeight);
    context.fillStyle = "#3548bd";
    context.fillRect(margin, 33, 34, 3);
    text("INTERVIEW PREP", margin, 45, small, "#3548bd");
    const title = 'bold 20px "Segoe UI", Arial, sans-serif';
    context.font = title;
    y = 63;
    for (const line of wrapPrepText(context, prep.company, right - margin)) {
      text(line, margin, y, title);
      y += 25;
    }
    context.font = normal;
    for (const line of wrapPrepText(context, prep.role, right - margin)) {
      text(line, margin, y, normal, "#505b73");
      y += 15;
    }
    if (prep.checkedAt) {
      text("Research reviewed " + new Date(prep.checkedAt).toLocaleDateString(undefined, { dateStyle: "medium" }), margin, y + 1, small, "#505b73");
      y += 15;
    }
    y += 11;
    if (tableHeader) {
      context.fillStyle = "#eef1f7";
      context.fillRect(margin, y, right - margin, 24);
      text("Area", margin + 10, y + 6, bold);
      text("Prep pointers", column + 10, y + 6, bold);
      y += 24;
    }
    rule(prepPdfHeight - 43);
    text("PlacementGo", margin, prepPdfHeight - 33, small, "#505b73");
    text("Page " + pages.length, right - 38, prepPdfHeight - 33, small, "#505b73");
  }

  startPage(true);
  for (const [heading, bullets] of prep.rows) {
    context.font = normal;
    const lines = bullets.flatMap(({ text: value, refs, url }) => {
      const suffix = refs.length ? " [" + refs.join(", ") + "]" : "";
      return wrapPrepText(context, value + suffix, right - column - 32)
        .map((line, index) => ({ line, first: index === 0, url }));
    });
    let index = 0;
    while (index < lines.length) {
      if (bottom - y < 30) startPage(true);
      const count = Math.min(lines.length - index, Math.floor((bottom - y - 14) / leading));
      const height = count * leading + 14;
      context.fillStyle = "#f6f7fa";
      context.fillRect(margin, y, column - margin, height);
      rule(y);
      text(heading, margin + 10, y + 7, bold);
      if (index) text("(continued)", margin + 10, y + 19, small, "#505b73");
      for (const [offset, { line, first, url }] of lines.slice(index, index + count).entries()) {
        const top = y + 7 + offset * leading;
        if (first) text("•", column + 10, top, normal, "#3548bd");
        text(line, column + 23, top, normal, url ? "#263caa" : undefined);
        if (url) page.links.push({ url, x: column + 23, y: top, width: context.measureText(line).width, height: leading });
      }
      y += height;
      index += count;
    }
  }
  rule(y);

  if (prep.sources.length) {
    if (y + 78 > bottom) startPage(false);
    y += 14;
    text("Sources", margin, y, bold);
    y += 20;
    for (const [index, source] of prep.sources.entries()) {
      context.font = small;
      const title = wrapPrepText(context, (index + 1) + ". " + source.title, right - margin);
      const url = wrapPrepText(context, source.url, right - margin);
      if (y + (title.length + url.length) * 13 + 7 > bottom) {
        startPage(false);
        text("Sources (continued)", margin, y, bold);
        y += 20;
      }
      for (const line of title) {
        text(line, margin, y, small);
        y += 13;
      }
      for (const line of url) {
        if (y + 13 > bottom) startPage(false);
        text(line, margin, y, small, "#263caa");
        page.links.push({ url: source.url, x: margin, y, width: context.measureText(line).width, height: 12 });
        y += 13;
      }
      y += 7;
    }
  }
  return pages;
}

function encodePrepPdf(pages) {
  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let size = 0;
  function append(value) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    size += bytes.byteLength;
  }
  function object(id, value, stream) {
    offsets[id] = size;
    append(id + " 0 obj\n" + value + "\n");
    if (stream) {
      append("stream\n");
      append(stream);
      append("\nendstream\n");
    }
    append("endobj\n");
  }

  append("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const pageIds = pages.map((_, index) => 3 + 3 * index);
  object(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pageIds.map((id) => id + " 0 R").join(" ") + "] >>");
  let annotationId = 3 + pages.length * 3;
  for (const [index, page] of pages.entries()) {
    const id = pageIds[index];
    const annotations = page.links.map((link) => {
      const linkId = annotationId++;
      const uri = new URL(link.url).href.replace(/([\\()])/g, "\\$1");
      const rect = [link.x, prepPdfHeight - link.y - link.height, link.x + link.width, prepPdfHeight - link.y]
        .map((value) => value.toFixed(2)).join(" ");
      object(linkId, "<< /Type /Annot /Subtype /Link /Rect [" + rect + "] /Border [0 0 0] /A << /S /URI /URI (" + uri + ") >> >>");
      return linkId + " 0 R";
    });
    const mediaBox = prepPdfWidth + " " + prepPdfHeight;
    object(id, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + mediaBox + "] /Resources << /XObject << /Pg " + (id + 1) + " 0 R >> >> /Contents " + (id + 2) + " 0 R /Annots [" + annotations.join(" ") + "] >>");
    object(id + 1, "<< /Type /XObject /Subtype /Image /Width " + page.width + " /Height " + page.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + page.jpeg.byteLength + " >>", page.jpeg);
    const commands = encoder.encode("q " + prepPdfWidth + " 0 0 " + prepPdfHeight + " 0 0 cm /Pg Do Q");
    object(id + 2, "<< /Length " + commands.byteLength + " >>", commands);
  }
  const xref = size;
  append("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, "0") + " 00000 n \n");
  append("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  return new Blob(chunks, { type: "application/pdf" });
}

async function createPrepPdf(prep) {
  const pages = [];
  for (const { canvas, links } of drawPrepPages(prep)) {
    const jpeg = await new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Could not render the PDF.")), "image/jpeg", 0.94
    ));
    pages.push({ jpeg: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height, links });
  }
  return encodePrepPdf(pages);
}

export async function downloadPrepPdf(button, prep, reportError) {
  if (!prep.company || !prep.role) return;
  button.disabled = true;
  try {
    const file = await createPrepPdf(addPdfStudyGuide(prep));
    const link = document.createElement("a");
    const name = (prep.company + "-" + prep.role).normalize("NFKD").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 90);
    const url = URL.createObjectURL(file);
    link.href = url;
    link.download = (name || "placement") + "-interview-prep.pdf";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    reportError("The prep PDF could not be created. Try downloading it again.");
  } finally {
    button.disabled = false;
  }
}
