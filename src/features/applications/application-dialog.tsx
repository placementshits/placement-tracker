import { jobDescriptionLimit } from "./models";

export function ApplicationDialog() {
  return (
    <dialog id="application-dialog" aria-labelledby="dialog-title">
        <form id="application-form">
        <div className="dialog-header">
          <h2 id="dialog-title">Add application</h2>
          <div className="dialog-header-actions">
            <button type="button" className="secondary" id="download-prep-pdf" disabled>Download PDF</button>
            <button type="button" className="icon-button" id="close-dialog" aria-label="Close application editor">×</button>
          </div>
        </div>
        <div className="dialog-content">
          <fieldset id="notice-entry" hidden>
            <legend>Placement notice</legend>
            <label>Paste notice <textarea id="placement-notice-text" rows={5} maxLength={12000} placeholder="Paste the notice from your placement cell" aria-describedby="notice-feedback"></textarea></label>
            <label className="check-field"><input type="checkbox" id="research-on-paste" /> Search the web automatically after I paste a notice</label>
            <p className="field-hint notice-feedback" id="notice-feedback" aria-live="polite"></p>
          </fieldset>
          <fieldset id="notice-details" hidden>
            <legend>From the notice</legend>
            <div className="field-grid">
              <label>Eligibility <textarea name="noticeEligibility" rows={3} maxLength={1200}></textarea></label>
              <label>Hiring process <textarea name="noticeProcess" rows={3} maxLength={1200}></textarea></label>
            </div>
          </fieldset>
          <fieldset className="research-section">
            <legend>Research a prep plan</legend>
            <label>Job description (optional)<textarea name="jobDescription" rows={4} maxLength={jobDescriptionLimit}
              placeholder="Paste the role requirements to tailor interview prep" /></label>
            <div className="research-actions">
              <button type="button" className="secondary" id="run-research">Search the web for a prep plan</button>
              <button type="button" className="secondary" id="research-example">View sourced example</button>
            </div>
            <p className="field-hint research-status" id="research-status" aria-live="polite">Review the company and role before searching.</p>
            <section id="research-results" aria-label="Research results" hidden>
              <div id="research-plan"></div>
              <button type="button" className="secondary" id="use-research" hidden>Add recommendations to Interview Prep</button>
            </section>
          </fieldset>
          <fieldset>
            <legend>Application</legend>
            <div className="field-grid">
              <label>Company <input name="company" required maxLength={100} autoFocus placeholder="e.g. Infosys" /></label>
              <label>Role <input name="role" required maxLength={120} placeholder="e.g. Software Engineer Trainee" /></label>
              <label>Status <select name="status"></select></label>
              <label>Source <select name="source"><option value="">Select source</option><option>Campus</option><option>Off-campus</option><option>Referral</option></select></label>
              <label>Application deadline <input name="deadline" type="date" /></label>
              <label>Application form link <input name="placementFormUrl" type="url" pattern="https://.*" maxLength={1200} placeholder="https://…" /></label>
              <label>Next action <input name="nextAction" maxLength={160} placeholder="e.g. Complete online assessment" /></label>
              <label>Next-action date <input name="actionDate" type="date" /></label>
              <label className="check-field"><input name="actionDone" type="checkbox" /> Next action completed</label>
            </div>
            <div className="deadline-reminder" id="deadline-reminder" hidden>
              <button type="button" className="secondary" id="download-reminder">Download calendar reminder</button>
              <p className="field-hint">Import the calendar file to get an alert the day before. For a deadline tomorrow, the alert is at 9 AM on the due date.</p>
            </div>
          </fieldset>
          <fieldset>
            <legend>Eligibility</legend>
            <div className="field-grid">
              <label>My eligibility status <select name="eligibility"></select></label>
              <label>Minimum CGPA <input name="cgpa" maxLength={30} placeholder="e.g. 7.0 / 10" /></label>
              <label>Eligible branches or batches <input name="branches" maxLength={160} placeholder="e.g. CSE and IT, 2027 batch" /></label>
              <label>Backlog rules <input name="backlogs" maxLength={160} placeholder="e.g. No active backlogs" /></label>
            </div>
            <div className="eligibility-rules">
              <p className="field-hint">Add the company’s exact rules for an automatic check against My profile. Use comma-separated values for branches and years.</p>
              <div className="field-grid">
                <label>Accepted branch codes <input name="acceptedBranches" maxLength={160} placeholder="e.g. CSE, IT" /></label>
                <label>Accepted graduation years <input name="acceptedYears" maxLength={80} placeholder="e.g. 2027, 2028" pattern="[0-9]{4}(\s*,\s*[0-9]{4})*" /></label>
                <label>Maximum active backlogs <input name="maxBacklogs" type="number" min="0" step="1" placeholder="e.g. 0" /></label>
              </div>
              <p className="eligibility-result" id="eligibility-result" aria-live="polite"></p>
            </div>
          </fieldset>
          <fieldset>
            <legend>Interview prep</legend>
            <div className="field-grid">
              <label>Interview date <input id="prep-date" type="date" aria-describedby="prep-date-hint" /></label>
            </div>
            <p className="field-hint prep-date-hint" id="prep-date-hint">This date also appears in your placement rounds and alerts.</p>
            <label>Topics to prepare <textarea id="prep-topics" rows={3} maxLength={1500} placeholder="e.g. SQL joins, data structures, final-year project"></textarea></label>
            <div className="prep-checklist">
              <h3>Prep checklist</h3>
              <ul className="prep-list" id="prep-items" aria-label="Prep checklist"></ul>
              <div className="prep-add">
                <input id="prep-new-item" maxLength={120} aria-label="New checklist item" placeholder="e.g. Practice a mock interview" />
                <button type="button" className="secondary" id="add-prep-item">Add item</button>
              </div>
            </div>
          </fieldset>
          <fieldset className="rounds-section">
            <legend>Placement rounds</legend>
            <p className="field-hint" id="rounds-hint">Add each round in the order you expect to take it.</p>
            <div id="round-list"></div>
            <button type="button" className="secondary" id="add-round">+ Add round</button>
          </fieldset>
          <p id="form-error" className="error" role="alert" hidden></p>
        </div>
        <div className="dialog-footer">
          <button type="button" className="danger" id="delete-application" hidden>Delete application</button>
          <div className="dialog-actions">
            <button type="button" className="secondary" id="cancel-dialog">Cancel</button>
            <button type="submit" className="primary">Save application</button>
          </div>
        </div>
      </form>
      </dialog>
  );
}
