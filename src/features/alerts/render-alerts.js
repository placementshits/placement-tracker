import { dateKey, formatDate } from "../../lib/dates";
import { element, get } from "../../lib/browser-dom";
import { weekItems } from "./schedule";

export function renderAlerts({ applications, today, openEditor, completeAction }) {
  const list = get("week-list");
  const items = weekItems(applications, dateKey(6));
  renderDueToday(items, today, openEditor);
  list.replaceChildren(...items.map(({ entry, date, title, type }) => {
    const item = element("li", "week-item");
    const details = element("div", "week-details");
    const open = element("button", "company-link", title);
    open.type = "button";
    open.addEventListener("click", () => openEditor(entry));
    details.append(open, element("span", "subline", entry.company + " · " + type));
    const overdue = date < today;
    item.append(details, element("span", overdue ? "week-date overdue" : "week-date", (overdue ? "Overdue · " : "") + formatDate(date)));
    if (type === "Next action") {
      const done = element("button", "secondary week-done", "Mark done");
      done.type = "button";
      done.setAttribute("aria-label", "Mark " + title + " for " + entry.company + " as done");
      done.addEventListener("click", async () => {
        done.disabled = true;
        if (await completeAction(entry.id)) {
          (list.querySelector("button") || document.getElementById("add-application"))?.focus();
        }
        done.disabled = false;
      });
      item.append(done);
    }
    return item;
  }));
  list.hidden = !items.length;
  get("week-empty").hidden = !!items.length;
}

function renderDueToday(items, today, openEditor) {
  const due = items.filter(({ date }) => date === today);
  get("due-today").hidden = due.length === 0;
  get("due-today-count").textContent = due.length + (due.length === 1 ? " item" : " items");
  get("due-today-items").replaceChildren(...due.map(({ entry, title }) => {
    const item = element("li");
    const open = element("button", "company-link", entry.company + " · " + title);
    open.type = "button";
    open.addEventListener("click", () => openEditor(entry));
    item.append(open);
    return item;
  }));
}
