import { useEffect, useState } from "react";
import { CalendarDays, Copy, Stethoscope, UserPlus } from "lucide-react";
import { api, apiErrorMessage } from "../api.js";

function formatTime(value) {
  return new Date(value).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export default function ReceptionistWorkspace() {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [slots, setSlots] = useState([]);
  const [form, setForm] = useState({ name: "", email: "", specialty: "" });
  const [credentials, setCredentials] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = doctors.find((doctor) => doctor.id === selectedDoctor);

  async function refreshDoctors() {
    const { data } = await api.get("/doctors");
    setDoctors(data.doctors);
    setSelectedDoctor((current) => current || data.doctors[0]?.id || "");
  }

  useEffect(() => {
    let active = true;
    api.get("/doctors")
      .then(({ data }) => {
        if (!active) return;
        setDoctors(data.doctors);
        setSelectedDoctor(data.doctors[0]?.id || "");
      })
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedDoctor) {
      setSlots([]);
      return undefined;
    }
    let active = true;
    api.get(`/doctors/${selectedDoctor}/availability`)
      .then(({ data }) => { if (active) setSlots(data.slots); })
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError)); });
    return () => { active = false; };
  }, [selectedDoctor]);

  async function createDoctor(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    setCredentials(null);
    try {
      const { data } = await api.post("/receptionist/doctors", form);
      setCredentials({ email: data.doctor.email, password: data.temporaryPassword });
      setNotice(data.message);
      setForm({ name: "", email: "", specialty: "" });
      await refreshDoctors();
      setSelectedDoctor(data.doctor.id);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function copyCredentials() {
    try {
      await navigator.clipboard.writeText(`Email: ${credentials.email}\nTemporary password: ${credentials.password}`);
      setNotice("Credentials copied. Share them directly with the doctor.");
    } catch {
      setError("Could not copy credentials. Select and copy them manually.");
    }
  }

  return (
    <div className="workspace-tools">
      <section className="workspace-panel">
        <div className="workspace-panel-heading">
          <span className="panel-icon"><UserPlus size={19} /></span>
          <div><h2>Create a doctor account</h2><p>Credentials are generated once; the doctor must change the temporary password at first sign-in.</p></div>
        </div>
        <form className="workspace-form-grid" onSubmit={createDoctor}>
          <label className="workspace-field"><span>Doctor name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={100} required /></label>
          <label className="workspace-field"><span>Email address</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength={254} required /></label>
          <label className="workspace-field"><span>Specialty</span><input value={form.specialty} onChange={(event) => setForm({ ...form, specialty: event.target.value })} maxLength={100} placeholder="e.g. Cardiology" required /></label>
          <button className="button button-dark" type="submit" disabled={saving}>{saving ? "Creating..." : "Create doctor account"}</button>
        </form>
        {error && <div className="form-message form-error" role="alert">{error}</div>}
        {notice && <div className="form-message form-success" role="status">{notice}</div>}
        {credentials && (
          <div className="credential-card">
            <div><strong>Share these credentials securely</strong><small>This temporary password is displayed only now.</small></div>
            <label><span>Email</span><input readOnly value={credentials.email} /></label>
            <label><span>Temporary password</span><input readOnly value={credentials.password} /></label>
            <button type="button" className="button button-dark" onClick={copyCredentials}><Copy size={15} /> Copy credentials</button>
          </div>
        )}
      </section>

      <section className="workspace-panel">
        <div className="workspace-panel-heading">
          <span className="panel-icon peach"><Stethoscope size={19} /></span>
          <div><h2>Doctor availability</h2><p>View upcoming open appointment times managed by each doctor.</p></div>
        </div>
        <label className="workspace-field">
          <span>Doctor</span>
          <select value={selectedDoctor} onChange={(event) => setSelectedDoctor(event.target.value)} disabled={!doctors.length}>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}</option>)}
            {!doctors.length && <option value="">No doctors listed</option>}
          </select>
        </label>
        {loading ? <div className="workspace-empty">Loading doctors...</div> : !doctors.length ? (
          <div className="workspace-empty">Create a doctor account to see availability here.</div>
        ) : slots.length ? (
          <div className="appointment-list">
            {slots.map((slot) => <article className="appointment-row" key={slot.id}><div><strong>{formatTime(slot.startAt)}</strong><small>Available · 30 minutes</small></div><CalendarDays size={16} /></article>)}
          </div>
        ) : <div className="workspace-empty">{selected ? `${selected.name} has no upcoming availability.` : "Choose a doctor to view availability."}</div>}
      </section>
    </div>
  );
}
