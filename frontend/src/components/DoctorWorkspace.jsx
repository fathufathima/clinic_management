import { useEffect, useState } from "react";
import { CalendarDays, Clock3, Trash2 } from "lucide-react";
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

function nextLocalTime() {
  const date = new Date();
  date.setMinutes(Math.ceil((date.getMinutes() + 1) / 30) * 30, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function DoctorWorkspace() {
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [startAt, setStartAt] = useState(nextLocalTime);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [slotResponse, appointmentResponse] = await Promise.all([
      api.get("/doctors/me/availability"),
      api.get("/appointments")
    ]);
    setSlots(slotResponse.data.slots);
    setAppointments(appointmentResponse.data.appointments);
  }

  useEffect(() => {
    let active = true;
    refresh()
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function addAvailability(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.post("/doctors/me/availability", { startAt: new Date(startAt).toISOString() });
      setNotice("Your 30-minute availability slot has been added.");
      setStartAt(nextLocalTime());
      await refresh();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function removeAvailability(slotId) {
    setError("");
    setNotice("");
    try {
      await api.delete(`/doctors/me/availability/${slotId}`);
      setNotice("Availability removed.");
      await refresh();
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      if (requestError.response?.status === 409) {
        refresh().catch((refreshError) => setError(apiErrorMessage(refreshError)));
      }
    }
  }

  return (
    <div className="workspace-tools">
      <section className="workspace-panel">
        <div className="workspace-panel-heading">
          <span className="panel-icon"><CalendarDays size={19} /></span>
          <div><h2>Manage your availability</h2><p>Add individual 30-minute slots for patients to book.</p></div>
        </div>
        <form className="workspace-inline-form" onSubmit={addAvailability}>
          <label className="workspace-field">
            <span>Available date and time</span>
            <input type="datetime-local" step="1800" value={startAt} min={nextLocalTime()} onChange={(event) => setStartAt(event.target.value)} required />
          </label>
          <button className="button button-dark" type="submit" disabled={saving}>{saving ? "Saving..." : "Add availability"}</button>
        </form>
        {error && <div className="form-message form-error" role="alert">{error}</div>}
        {notice && <div className="form-message form-success" role="status">{notice}</div>}
        {loading ? <div className="workspace-empty">Loading your schedule...</div> : (
          <div className="appointment-list">
            {slots.map((slot) => (
              <article className="appointment-row" key={slot.id}>
                <div><strong>{formatTime(slot.startAt)}</strong><small>{slot.status === "booked" ? "Booked" : "Available · 30 minutes"}</small></div>
                {slot.status === "available" && (
                  <button className="icon-button" aria-label="Remove availability" onClick={() => removeAvailability(slot.id)}><Trash2 size={16} /></button>
                )}
              </article>
            ))}
            {!slots.length && <div className="workspace-empty">Add availability so patients can book with you.</div>}
          </div>
        )}
      </section>

      <section className="workspace-panel">
        <div className="workspace-panel-heading">
          <span className="panel-icon peach"><Clock3 size={19} /></span>
          <div><h2>Upcoming appointments</h2><p>Patients who have booked one of your available times.</p></div>
        </div>
        <div className="appointment-list">
          {appointments.map((appointment) => (
            <article className="appointment-row" key={appointment._id}>
              <div><strong>{appointment.patient?.name || "Patient"}</strong><small>{formatTime(appointment.startAt)}</small></div>
              <span className="role-pill">Booked</span>
            </article>
          ))}
          {!appointments.length && <div className="workspace-empty">New bookings will appear here.</div>}
        </div>
      </section>
    </div>
  );
}
