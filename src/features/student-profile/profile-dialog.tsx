export function ProfileDialog() {
  return (
    <dialog id="profile-dialog" aria-labelledby="profile-title">
        <form id="profile-form">
        <div className="dialog-header">
          <h2 id="profile-title">Eligibility profile</h2>
          <button type="button" className="icon-button" id="close-profile" aria-label="Close profile">×</button>
        </div>
        <div className="dialog-content">
          <p className="field-hint">Fill in what you know. The eligibility check will flag anything that needs a closer look.</p>
          <div className="field-grid">
            <label>CGPA out of 10 <input name="cgpa" type="number" min="0" max="10" step="0.01" placeholder="e.g. 7.50" autoFocus /></label>
            <label>Branch code <input name="branch" maxLength={40} placeholder="e.g. CSE" /></label>
            <label>Graduation year <input name="year" type="number" min="1900" max="9999" step="1" placeholder="e.g. 2027" /></label>
            <label>Active backlogs <input name="activeBacklogs" type="number" min="0" step="1" placeholder="e.g. 0" /></label>
          </div>
          <p id="profile-error" className="error" role="alert" hidden></p>
        </div>
        <div className="dialog-footer">
          <div className="dialog-actions">
            <button type="button" className="secondary" id="cancel-profile">Cancel</button>
            <button type="submit" className="primary">Save profile</button>
          </div>
        </div>
      </form>
      </dialog>
  );
}
