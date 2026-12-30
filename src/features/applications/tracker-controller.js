import { element, formValues, get, addOptions } from "../../lib/browser-dom";
import { dateKey, formatDate } from "../../lib/dates";
import { browserStorage } from "../../lib/storage";
import { loadWorkspace as fetchWorkspace, saveWorkspace, WorkspaceError } from "../../lib/workspace-storage";
import { statuses, activeStatuses, eligibilityOptions, roundOutcomes, fieldNames, profileFields } from "./models";
import { dismissMailImport, inboxRequest, notifyMailImports, syncPlacementMailbox, todayPlacementImports } from "../placement-inbox/mail-import";
import { inboxPollInterval, reportInboxImport, watchInboxActivity } from "../placement-inbox/inbox-activity";
import { safePlacementFormUrl } from "../placement-inbox/placement-email";
import { parsePlacementNotice } from "../notices/parse-placement-notice";
import { eligibilityCheck } from "../student-profile/eligibility";
import { renderAlerts } from "../alerts/render-alerts";
import { deadlineNotificationsEnabled, setDeadlineNotifications, notifyDueApplications } from "../alerts/deadline-notifications";
import { canDownloadReminder, downloadReminder } from "../alerts/calendar";
import { createResearchController } from "../interview-prep/research-controller";
import { prepPdfForApplication } from "../interview-prep/prep-document";
import { downloadPrepPdf } from "../interview-prep/pdf-export";

export function initializeTracker(accountId) {
  const statusColors = { "Form filling": "warn", Applied: "info", Assessment: "info", Interview: "warn", Offer: "good", Rejected: "bad" };
  const eligibilityColors = { Eligible: "good", "Check requirements": "warn", "Not eligible": "bad" };
  const form = get("application-form");
  const dialog = get("application-dialog");
  const profileForm = get("profile-form");
  const profileDialog = get("profile-dialog");
  const roundList = get("round-list");
  const prepItems = get("prep-items");
  const notice = get("notice");
  const applicationViews = [...document.querySelectorAll("[data-application-view]")];
  const notificationButton = get("deadline-notifications");
  const notificationStatus = get("deadline-notification-status");
  const events = new AbortController();
  const listen = (target, type, callback) => target.addEventListener(type, callback, { signal: events.signal });
  const {
    cancelResearch, prepDraft, prepPdfForEditor, researchForApplication,
    resetInterviewResearch, runInterviewResearch, showResearchExample, syncResearchInput, useResearchForPrep,
  } = createResearchController({ form, prepItems, addPrepItem });


  let applications = [];
  let profile = {};
  let activityRequest;
  let storageReadable = false;
  let saving = false;
  let revision = 0;
  let editingId = null;
  let opener = null;
  let renderedDay = "";
  let applicationView = "all";
  let noticeValues = {};
  let noticeRounds = [];
  let inboxRefreshPending = false;


  function renderReminderOption() {
    const values = formValues(form, ["company", "role", "status", "deadline"]);
    get("deadline-reminder").hidden = !canDownloadReminder(values);
  }


  async function commit(nextApplications, message, nextProfile = profile) {
    if (!storageReadable) {
      return "Your tracker is unavailable. Reload before making changes.";
    }
    if (saving) return "Wait for the current save to finish.";
    saving = true;
    try {
      const saved = await saveWorkspace(accountId, { revision, applications: nextApplications, profile: nextProfile });
      if (events.signal.aborted) return "";
      revision = saved.revision;
      applications = nextApplications;
      profile = nextProfile;
      render();
      void refreshActivity();
      refreshImportButton();
      notice.textContent = message;
      return "";
    } catch (error) {
      return error instanceof WorkspaceError ? error.message : "Your changes could not be saved.";
    } finally { saving = false; }
  }

  async function completeAction(id) {
    const updated = applications.map((entry) => entry.id === id ? { ...entry, actionDone: true } : entry);
    const error = await commit(updated, "Next action completed.");
    if (error) notice.textContent = error;
    return !error;
  }

  function renderMailAlerts(today) {
    const todayImports = todayPlacementImports(applications, today);
    get("today-inbox-alerts").hidden = !todayImports.length;
    get("today-inbox-count").textContent = todayImports.length === 1 ? "1 notice added to your tracker"
      : todayImports.length + " notices added to your tracker";
    get("today-inbox-list").replaceChildren(...todayImports.slice(0, 5).map((entry) => {
      const item = element("li", "week-item");
      const details = element("div", "week-details");
      const open = element("button", "company-link", entry.company + " · " + entry.role);
      open.type = "button";
      open.addEventListener("click", () => openEditor(entry));
      details.append(open, element("span", "subline", entry.status || "Saved"));
      item.append(details, element("span", "week-date", entry.deadline ? "Due " + formatDate(entry.deadline) : "Deadline to confirm"));
      return item;
    }));
  }

  function selectApplicationView(view) {
    applicationView = view;
    get("search").value = "";
    get("status-filter").value = "";
    for (const button of applicationViews) {
      button.setAttribute("aria-pressed", String(button.dataset.applicationView === view));
    }
    render();
  }

  function renderNotificationControl(message = "") {
    const supported = typeof Notification !== "undefined";
    const enabled = supported && Notification.permission === "granted" && deadlineNotificationsEnabled(accountId);
    notificationButton.disabled = !supported || Notification.permission === "denied";
    notificationButton.textContent = enabled ? "Turn off deadline notifications" : "Enable deadline notifications";
    notificationStatus.textContent = message || (!supported
      ? "Desktop notifications aren’t available in this browser. Due dates still appear below."
      : Notification.permission === "denied"
        ? "Notifications are blocked in your browser. You can allow them in site settings."
        : "Deadline notifications work while this dashboard is open.");
  }

  function render() {
    const today = dateKey();
    renderedDay = today;
    const due = renderAlerts({ applications, today, openEditor, completeAction });
    const dueIds = new Set(due.map(({ entry }) => entry.id));
    const ongoing = applications.filter(({ status }) => status === "Form filling" || activeStatuses.includes(status));
    get("ongoing-view-count").textContent = ongoing.length;
    get("due-view-count").textContent = dueIds.size;
    if (storageReadable) void notifyDueApplications(accountId, today, due, events.signal, () => {
      window.focus();
      selectApplicationView("due");
      applicationViews.find((button) => button.dataset.applicationView === "due")?.focus();
    });
    renderMailAlerts(today);
    renderNextInterview(today);
    const deadlineLimit = dateKey(7);
    get("total-count").textContent = applications.length;
    get("active-count").textContent = ongoing.length;
    get("offer-count").textContent = applications.filter(({ status }) => status === "Offer" || status === "Selected").length;
    get("deadline-count").textContent = applications.filter(({ status, deadline, actionDone }) =>
      (status === "Saved" || (status === "Form filling" && !actionDone)) && deadline >= today && deadline <= deadlineLimit
    ).length;

    const query = get("search").value.trim().toLowerCase();
    const statusFilter = get("status-filter").value;
    const visible = applicationView === "ongoing" ? ongoing
      : applicationView === "due" ? applications.filter(({ id }) => dueIds.has(id)) : applications;
    get("applications-title").textContent = applicationView === "ongoing" ? "Ongoing applications"
      : applicationView === "due" ? "Applications due today" : "My Applications";
    const results = visible.filter(({ company, role, status }) =>
      (!statusFilter || statusFilter === status) &&
      (company.toLowerCase().includes(query) || role.toLowerCase().includes(query))
    );
    // Saved openings with deadlines come first. Other rows keep newest-first order.
    const sortKey = ({ status, deadline }) => status === "Saved" && deadline ? deadline : "9999-12-31";
    results.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

    get("application-rows").replaceChildren(...results.map((entry) => applicationRow(entry, today)));
    get("table-wrap").hidden = results.length === 0;
    get("empty").hidden = results.length > 0;
    get("empty-title").textContent = !visible.length && applicationView === "ongoing" ? "No ongoing applications"
      : !visible.length && applicationView === "due" ? "Nothing due today"
        : applications.length ? "No matching applications" : "No applications yet";
    get("empty-message").textContent = !visible.length && applicationView === "ongoing"
      ? "Applications with a form to fill, an assessment, or an interview appear here, along with submitted applications."
      : !visible.length && applicationView === "due" ? "Check Next steps this week for upcoming deadlines and rounds."
        : applications.length ? "Try a different search or status filter."
          : "Add a company and role to start tracking your placement search.";
  }

  function relatedApplicationItem(entry, details, date = "") {
    const item = element("li", "week-item");
    const content = element("div", "week-details");
    const open = element("button", "company-link", entry.company);
    open.type = "button";
    open.addEventListener("click", () => openEditor(entry));
    content.append(open, element("span", "subline", details));
    item.append(content);
    if (date) item.append(element("span", "week-date", date));
    return item;
  }

  function renderNextInterview(today) {
    let next;
    for (const entry of applications) {
      if (entry.status === "Rejected" || entry.status === "Selected") continue;
      for (const round of entry.rounds) {
        if (!round.date || round.date < today || !["Planned", "Scheduled"].includes(round.outcome)) continue;
        if (!next || round.date < next.round.date) next = { entry, round };
      }
    }
    get("next-interview").hidden = !next;
    get("next-interview-list").replaceChildren(...(next
      ? [relatedApplicationItem(next.entry, next.round.name, formatDate(next.round.date))]
      : []));
  }

  async function refreshActivity() {
    const request = fetch("/api/workspace?view=activity", {
      cache: "no-store",
      signal: events.signal,
      headers: { "x-workspace-account": accountId },
    });
    activityRequest = request;
    try {
      const response = await request;
      if (!response.ok) return;
      const { events: activity } = await response.json();
      if (events.signal.aborted || activityRequest !== request) return;
      const items = [];
      for (const event of activity) {
        const entry = applications.find(({ id }) => id === event.applicationId);
        if (!entry) continue;
        const label = event.type === "status_changed"
          ? (event.previousStatus || "Saved") + " → " + (event.status || "Saved")
          : event.type === "created" ? "Application added" : "Application saved";
        items.push(relatedApplicationItem(entry, label, formatDate(dateKey(0, new Date(event.occurredAt)))));
      }
      get("dashboard-activity-list").replaceChildren(...items);
      get("dashboard-activity").hidden = items.length === 0;
    } catch { /* Activity can refresh independently of the tracker. */ }
  }

  function applicationRow(entry, today) {
    const row = element("tr");
    const company = row.insertCell();
    const open = element("button", "company-link", entry.company);
    open.type = "button";
    open.dataset.entryId = entry.id;
    open.setAttribute("aria-label", "View or edit " + entry.company + " — " + entry.role);
    open.addEventListener("click", () => openEditor(entry));
    company.append(open);
    if (entry.source) company.append(element("span", "subline", entry.source));
    row.insertCell().textContent = entry.role;

    const status = element("select", "badge status-select " + (statusColors[entry.status] || ""));
    status.setAttribute("aria-label", "Status for " + entry.company + " — " + entry.role);
    addOptions(status, statuses);
    status.value = entry.status;
    status.addEventListener("change", async () => {
      const updated = applications.map((item) => item.id === entry.id ? { ...item, status: status.value } : item);
      status.disabled = true;
      const error = await commit(updated, "Status updated.");
      if (events.signal.aborted) return;
      if (error) {
        notice.textContent = error;
        status.value = entry.status;
        status.disabled = false;
        return;
      }
      const newRow = [...get("application-rows").rows].find((item) => item.querySelector(".company-link").dataset.entryId === entry.id);
      (newRow?.querySelector("select") || get("status-filter")).focus();
    });
    row.insertCell().append(status);
    const eligibility = row.insertCell();
    eligibility.append(element("span", "badge " + eligibilityColors[entry.eligibility], entry.eligibility));
    const check = eligibilityCheck(entry, profile);
    if (check.label) eligibility.append(element("span", "badge profile-badge " + check.tone, "Profile: " + check.label));

    const nextCell = row.insertCell();
    const nextRound = activeStatuses.includes(entry.status)
      ? entry.rounds.find(({ outcome }) => ["Planned", "Scheduled", "Awaiting result"].includes(outcome))
      : null;
    let nextStep;
    if (!entry.actionDone && entry.nextAction) {
      nextStep = { name: entry.nextAction, date: entry.actionDate, dateLabel: "Action due" };
    } else if (nextRound) {
      nextStep = { name: nextRound.name, date: nextRound.date, dateLabel: "Round" };
    } else if (entry.status === "Saved" && entry.deadline) {
      nextStep = { name: "Apply", date: entry.deadline, dateLabel: "Due" };
    }
    nextCell.textContent = nextStep?.name || "—";
    if (nextStep?.date) {
      const overdue = nextStep.dateLabel !== "Round" && nextStep.date < today;
      const label = overdue ? "Overdue" : nextStep.dateLabel;
      nextCell.append(element("span", overdue ? "subline overdue" : "subline", label + " · " + formatDate(nextStep.date)));
    }
    const formUrl = safePlacementFormUrl(entry.placementFormUrl ?? "");
    if (formUrl && entry.status === "Form filling" && !entry.actionDone) {
      const formLink = element("a", "subline", "Open application form");
      formLink.href = formUrl;
      formLink.target = "_blank";
      formLink.rel = "noopener noreferrer";
      nextCell.append(formLink);
    }
    const checklist = entry.prep?.checklist;
    if (checklist?.length) {
      const done = checklist.filter(({ done }) => done).length;
      nextCell.append(element("span", "subline", "Prep · " + done + "/" + checklist.length + " done"));
    }
    const exportButton = element("button", "secondary prep-download", "Download PDF");
    exportButton.type = "button";
    exportButton.setAttribute("aria-label", "Download prep PDF for " + entry.company + " — " + entry.role);
    exportButton.addEventListener("click", () => {
      void downloadPrepPdf(exportButton, prepPdfForApplication(entry), (message) => { notice.textContent = message; });
    });
    row.insertCell().append(exportButton);
    return row;
  }

  function updateRoundLabels() {
    [...roundList.children].forEach((round, index) => {
      const title = "Round " + (index + 1);
      round.querySelector("h3").textContent = title;
      round.querySelector("button").setAttribute("aria-label", "Remove " + title.toLowerCase());
    });
  }

  function addRound(values = {}) {
    const round = element("div", "round");
    const header = element("div", "round-header");
    const remove = element("button", "danger", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      round.remove();
      updateRoundLabels();
      syncPrepDate();
      get("add-round").focus();
    });
    header.append(element("h3"), remove);

    const fields = element("div", "field-grid");
    const name = element("input");
    name.dataset.field = "name";
    name.required = true;
    name.maxLength = 100;
    name.placeholder = "e.g. Technical interview";
    const date = element("input");
    date.type = "date";
    date.dataset.field = "date";
    const outcome = element("select");
    outcome.dataset.field = "outcome";
    addOptions(outcome, roundOutcomes);
    const notes = element("textarea");
    notes.dataset.field = "notes";
    notes.maxLength = 1000;
    notes.rows = 2;

    for (const [labelText, control] of [["Round name", name], ["Outcome", outcome], ["Round date", date], ["Notes", notes]]) {
      const label = element("label", "", labelText);
      control.value = values[control.dataset.field] ?? control.value;
      label.append(control);
      fields.append(label);
    }
    round.append(header, fields);
    roundList.append(round);
    updateRoundLabels();
    return name;
  }

  function nextInterviewRound() {
    return [...roundList.children].find((round) => {
      const outcome = round.querySelector('[data-field="outcome"]').value;
      const name = round.querySelector('[data-field="name"]').value;
      return ["Planned", "Scheduled"].includes(outcome) && /\binterview\b/i.test(name);
    });
  }

  function syncPrepDate() {
    const interview = nextInterviewRound();
    get("prep-date").value = interview?.querySelector('[data-field="date"]').value ?? "";
  }

  function addPrepItem({ text, done = false }) {
    const item = element("li");
    item.dataset.prepText = text;
    const label = element("label", "check-field");
    const checkbox = element("input");
    checkbox.type = "checkbox";
    checkbox.checked = done;
    label.append(checkbox, element("span", "", text));
    const remove = element("button", "danger", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + text);
    remove.addEventListener("click", () => {
      item.remove();
      get("prep-new-item").focus();
    });
    item.append(label, remove);
    prepItems.append(item);
  }

  function addPendingPrepItem() {
    const input = get("prep-new-item");
    const text = input.value.trim();
    if (text) addPrepItem({ text });
    input.value = "";
  }

  function setFormError(message) {
    get("form-error").textContent = message;
    get("form-error").hidden = !message;
    if (message) get("form-error").scrollIntoView({ block: "nearest" });
  }

  function renderEligibilityResult() {
    const check = eligibilityCheck(formValues(form, fieldNames), profile);
    const label = check.label ? check.label + ". " : "";
    get("eligibility-result").textContent = label + check.reasons.join(" ");
  }

  function fillFromPlacementNotice(text) {
    const { rounds, ...values } = parsePlacementNotice(text);
    for (const [name, value] of Object.entries(values)) {
      const field = form.elements.namedItem(name);
      if (field.value === (noticeValues[name] ?? "")) field.value = value;
    }
    noticeValues = values;

    const unmodified = noticeRounds.filter(({ node, saved }) =>
      node.isConnected && [...node.querySelectorAll("[data-field]")].every((field) =>
        field.value === (saved[field.dataset.field] ?? "")
      )
    );
    for (const { node } of unmodified) node.remove();
    const edited = noticeRounds.filter(({ node }) => node.isConnected);
    noticeRounds = edited.concat(rounds.filter(({ name }) => !edited.some(({ saved }) => saved.name === name))
      .map((saved) => ({ saved, node: addRound(saved).closest(".round") })));
    updateRoundLabels();
    syncPrepDate();
    renderReminderOption();

    const missing = [
      !values.company && "company",
      !values.role && "role",
      !values.deadline && "deadline",
    ].filter(Boolean);
    get("notice-feedback").textContent = !text.trim()
      ? "Labeled lines work best. Include a year in each date."
      : missing.length
        ? "Check or enter the " + missing.join(", ") + " below."
        : "Review the filled details and placement rounds, then save the application.";
  }

  function openEditor(entry, pasteNotice = false) {
    opener = document.activeElement;
    editingId = entry?.id ?? null;
    form.reset();
    roundList.replaceChildren();
    prepItems.replaceChildren();
    noticeValues = {};
    noticeRounds = [];
    get("notice-entry").hidden = !pasteNotice;
    get("notice-details").hidden = !pasteNotice && !entry?.noticeEligibility && !entry?.noticeProcess;
    get("dialog-title").textContent = entry ? "Edit application" : "Add application";
    get("delete-application").hidden = !entry;
    setFormError("");
    if (entry) {
      for (const name of fieldNames) form.elements.namedItem(name).value = entry[name] ?? "";
      form.elements.namedItem("actionDone").checked = !!entry.actionDone;
      for (const round of entry.rounds) addRound(round);
      get("prep-topics").value = entry.prep?.topics ?? "";
      for (const item of entry.prep?.checklist ?? []) addPrepItem(item);
    }
    syncPrepDate();
    renderEligibilityResult();
    renderReminderOption();
    resetInterviewResearch(entry?.research ?? null);
    dialog.showModal();
    if (pasteNotice) {
      fillFromPlacementNotice("");
      get("placement-notice-text").focus();
    }
  }

  get("status-filter").options.length = 1;
  form.elements.namedItem("status").options.length = 0;
  form.elements.namedItem("eligibility").options.length = 0;
  addOptions(get("status-filter"), statuses);
  addOptions(form.elements.namedItem("status"), statuses);
  addOptions(form.elements.namedItem("eligibility"), eligibilityOptions);
  function importCandidates() {
    const ids = new Set(applications.map(({ id }) => id));
    let localApplications = [];
    let localProfile = {};
    try { localApplications = browserStorage.loadApplications().filter(({ id }) => !ids.has(id)); } catch { /* no readable applications */ }
    if (!Object.values(profile).some(Boolean)) {
      try { localProfile = browserStorage.loadProfile(); } catch { /* no readable profile */ }
    }
    return { localApplications, localProfile, hasProfile: Object.values(localProfile).some(Boolean) };
  }

  function refreshImportButton() {
    const { localApplications, hasProfile } = importCandidates();
    get("import-local-workspace").hidden = !localApplications.length && !hasProfile;
  }

  get("edit-profile").disabled = true;
  listen(get("import-local-workspace"), "click", async () => {
    const { localApplications, localProfile, hasProfile } = importCandidates();
    if (!localApplications.length && !hasProfile) return;
    if (!window.confirm("Copy the saved data from this browser into the account you’re currently signed into?")) return;
    const error = await commit([...applications, ...localApplications], "Browser data copied to your tracker.", hasProfile ? localProfile : profile);
    if (error && !events.signal.aborted) notice.textContent = error;
  });

  listen(get("search"), "input", render);
  listen(get("status-filter"), "change", render);
  for (const button of applicationViews) {
    listen(button, "click", () => selectApplicationView(button.dataset.applicationView));
  }
  renderNotificationControl();
  listen(notificationButton, "click", async () => {
    if (typeof Notification === "undefined") return;
    try {
      if (deadlineNotificationsEnabled(accountId) && Notification.permission === "granted") {
        setDeadlineNotifications(accountId, false);
        if (!events.signal.aborted) renderNotificationControl("Deadline notifications are off.");
        return;
      }
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (events.signal.aborted) return;
      if (permission !== "granted") {
        renderNotificationControl();
        return;
      }
      setDeadlineNotifications(accountId, true);
      renderNotificationControl("Deadline notifications are on while this dashboard is open.");
      render();
    } catch {
      if (!events.signal.aborted) renderNotificationControl("Couldn’t turn on deadline notifications in this browser.");
    }
  });
  listen(get("paste-placement-notice"), "click", () => openEditor(null, true));
  listen(get("placement-notice-text"), "input", (event) => {
    fillFromPlacementNotice(event.target.value);
    if (event.inputType === "insertFromPaste" && get("research-on-paste").checked) {
      void runInterviewResearch();
    }
  });
  listen(get("run-research"), "click", runInterviewResearch);
  listen(get("research-example"), "click", showResearchExample);
  listen(get("use-research"), "click", useResearchForPrep);
  listen(get("download-prep-pdf"), "click", (event) => {
    void downloadPrepPdf(event.currentTarget, prepPdfForEditor(), setFormError);
  });
  listen(get("add-round"), "click", () => addRound().focus());
  listen(roundList, "input", (event) => {
    if (["name", "date", "outcome"].includes(event.target.dataset.field)) syncPrepDate();
  });
  listen(get("prep-date"), "change", (event) => {
    const date = event.target.value;
    const interview = nextInterviewRound();
    if (interview) interview.querySelector('[data-field="date"]').value = date;
    else if (date) addRound({ name: "Interview", date, outcome: "Scheduled" });
  });
  listen(get("add-prep-item"), "click", () => {
    addPendingPrepItem();
    get("prep-new-item").focus();
  });
  listen(get("prep-new-item"), "keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      addPendingPrepItem();
    }
  });
  listen(get("close-dialog"), "click", () => dialog.close());
  listen(get("cancel-dialog"), "click", () => dialog.close());
  listen(form, "input", (event) => {
    syncResearchInput(event.target);
    if (event.target.name === "nextAction") form.elements.namedItem("actionDone").checked = false;
    if (["company", "role", "status", "deadline"].includes(event.target.name)) renderReminderOption();
    if (["cgpa", "branches", "backlogs", "acceptedBranches", "acceptedYears", "maxBacklogs"].includes(event.target.name)) {
      renderEligibilityResult();
    }
  });
  listen(get("download-reminder"), "click", () => {
    const details = formValues(form, ["company", "role", "status", "deadline"]);
    downloadReminder({ ...details, id: editingId ?? undefined });
  });
  listen(get("edit-profile"), "click", () => {
    for (const name of profileFields) profileForm.elements.namedItem(name).value = profile[name] ?? "";
    get("profile-error").hidden = true;
    profileDialog.showModal();
  });
  listen(get("cancel-profile"), "click", () => profileDialog.close());
  listen(get("close-profile"), "click", () => profileDialog.close());
  listen(profileDialog, "close", refreshAfterInboxImport);
  listen(profileForm, "submit", async (event) => {
    event.preventDefault();
    const nextProfile = formValues(profileForm, profileFields);
    const error = await commit(applications, "Profile saved. Eligibility checks are up to date.", nextProfile);
    if (events.signal.aborted) return;
    if (error) {
      get("profile-error").textContent = error;
      get("profile-error").hidden = false;
      return;
    }
    profileDialog.close();
  });
  listen(dialog, "close", () => {
    cancelResearch();
    refreshAfterInboxImport();
    const updatedOpener = opener?.dataset.entryId && [...document.querySelectorAll(".company-link")]
      .find((button) => button.dataset.entryId === opener.dataset.entryId);
    (opener?.isConnected ? opener : updatedOpener || get("add-application")).focus();
  });

  listen(form, "submit", async (event) => {
    event.preventDefault();
    const details = formValues(form, fieldNames);
    const rounds = [...roundList.children].map((round) => Object.fromEntries(
      [...round.querySelectorAll("[data-field]")].map((control) => [control.dataset.field, control.value.trim()])
    ));
    if (!details.company || !details.role || rounds.some(({ name }) => !name)) {
      setFormError("Enter a company, a role, and a name for every round.");
      return;
    }
    if (details.actionDate && !details.nextAction) {
      setFormError("Enter a next action for the date you selected.");
      return;
    }
    addPendingPrepItem();
    const prep = prepDraft();
    const previous = applications.find(({ id }) => id === editingId);
    const entry = {
      ...previous,
      id: editingId ?? crypto.randomUUID(), ...details,
      actionDone: !!details.nextAction && form.elements.namedItem("actionDone").checked,
      rounds,
      prep,
      research: researchForApplication(),
    };
    const updated = editingId
      ? applications.map((item) => item.id === editingId ? entry : item)
      : [entry, ...applications];
    const error = await commit(updated, editingId ? "Application updated." : "Application added.");
    if (error) {
      if (!events.signal.aborted) setFormError(error);
      return;
    }
    if (!events.signal.aborted) dialog.close();
  });

  listen(get("delete-application"), "click", async () => {
    if (!window.confirm("Delete this application and its placement rounds?")) return;
    const deletedId = editingId;
    const error = await commit(applications.filter(({ id }) => id !== deletedId), "Application deleted.");
    if (!error && deletedId?.startsWith("mail:")) dismissMailImport(accountId, deletedId);
    if (events.signal.aborted) return;
    if (error) setFormError(error);
    else dialog.close();
  });

  async function loadWorkspace() {
    try {
      const workspace = await fetchWorkspace(accountId, events.signal);
      if (events.signal.aborted || workspace.revision < revision) return;
      ({ revision, applications, profile } = workspace);
      storageReadable = true;
      get("workspace-status").textContent = "Your private tracker is ready";
      get("edit-profile").disabled = false;
      render();
      refreshImportButton();
      void refreshActivity();
    } catch (error) {
      if (events.signal.aborted) return;
      get("workspace-status").textContent = error instanceof WorkspaceError ? error.message : "Your tracker could not be loaded.";
    }
  }

  const connectEmail = get("dashboard-connect-email");
  let mailStatusRequest;
  let mailboxStatusKnown = false;

  function refreshMailConnection() {
    if (mailStatusRequest) return mailStatusRequest;
    mailStatusRequest = inboxRequest("status", undefined, events.signal).then(({ provider, providers }) => {
      const connected = Boolean(provider || providers?.length);
      if (!events.signal.aborted) {
        mailboxStatusKnown = true;
        connectEmail.hidden = connected;
        connectEmail.toggleAttribute("data-disconnected", !connected);
      }
      return connected;
    }).catch(() => {
      if (!events.signal.aborted && !mailboxStatusKnown) connectEmail.hidden = false;
      return false;
    }).finally(() => {
      mailStatusRequest = undefined;
    });
    return mailStatusRequest;
  }

  async function syncMailbox() {
    if (document.hidden || checkingMailbox || Date.now() - lastMailboxCheck < inboxPollInterval - 1000) return;
    checkingMailbox = true;
    lastMailboxCheck = Date.now();
    try {
      const connected = await refreshMailConnection();
      if (!connected || saving || dialog.open || profileDialog.open || events.signal.aborted) return;
      const { added } = await syncPlacementMailbox(accountId, events.signal);
      if (added.length && !events.signal.aborted) {
        notifyMailImports(added.length);
      }
    } catch { /* The Inbox shows connection and scan details. Keep the tracker usable. */ }
    finally { checkingMailbox = false; }
  }

  let checkingMailbox = false;
  let lastMailboxCheck = 0;
  function refreshAfterInboxImport() {
    if (!inboxRefreshPending || dialog.open || profileDialog.open) return;
    inboxRefreshPending = false;
    void loadWorkspace();
  }
  const stopInboxWatch = watchInboxActivity(accountId, (importsChanged) => {
    if (!importsChanged) return;
    inboxRefreshPending = true;
    refreshAfterInboxImport();
  });
  void loadWorkspace().then(syncMailbox);
  const inboxClock = setInterval(syncMailbox, inboxPollInterval);
  function refreshDate() {
    if (storageReadable && renderedDay !== dateKey()) {
      render();
      if (dialog.open) renderReminderOption();
    }
  }
  listen(document, "visibilitychange", refreshDate);
  listen(window, "focus", () => {
    renderNotificationControl();
    refreshDate();
    void refreshMailConnection();
    void syncMailbox();
    if (!saving && !dialog.open && !profileDialog.open) void loadWorkspace();
  });
  const clock = setInterval(refreshDate, 60_000);

  return () => {
    events.abort();
    cancelResearch();
    clearInterval(clock);
    clearInterval(inboxClock);
    stopInboxWatch();
  };
}
