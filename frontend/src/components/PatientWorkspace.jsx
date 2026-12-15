import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Stethoscope } from "lucide-react";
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

export default function PatientWorkspace() {
  const [doctors, setDoctors] = useState([]);
  const [specialty, setSpecialty] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const specialties = useMemo(
    () => [...new Set(doctors.map((doctor) => doctor.specialty))].sort(),
    [doctors]
  );
  const visibleDoctors = useMemo(
    () => specialty ? doctors.filter((doctor) => doctor.specialty === specialty) : doctors,
    [doctors, specialty]
  );

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/doctors"), api.get("/appointments")])
      .then(([doctorResponse, appointmentResponse]) => {
        if (!active) return;
        const foundDoctors = doctorResponse.data.doctors;
        setDoctors(foundDoctors);
        setDoctorId(foundDoctors[0]?.id || "");
        setAppointments(appointmentResponse.data.appointments);
      })
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!doctorId || !visibleDoctors.some((doctor) => doctor.id === doctorId)) {
      setSlots([]);
      if (visibleDoctors.length) setDoctorId(visibleDoctors[0].id);
      else setDoctorId("");
      return;
    }

    let active = true;
    setSlots([]);
    api.get(`/doctors/${doctorId}/availability`)
      .then(({ data }) => { if (active) setSlots(data.slots); })
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError)); });
    return () => { active = false; };
  }, [doctorId, visibleDoctors]);

  async function bookSlot(slotId) {
    setBooking(slotId);
    setError("");
    setNotice("");
    try {
      await api.post(`/appointments/${slotId}`);
      setNotice("Your appointment is booked.");
      const [slotResponse, appointmentResponse] = await Promise.all([
        api.get(`/doctors/${doctorId}/availability`),
        api.get("/appointments")
      ]);
      setSlots(slotResponse.data.slots);
      setAppointments(appointmentResponse.data.appointments);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
      if (requestError.response?.status === 409) {
        api.get(`/doctors/${doctorId}/availability`)
          .then(({ data }) => setSlots(data.slots))
          .catch((refreshError) => setError(apiErrorMessage(refreshError)));
      }
    } finally {
      setBooking("");
    }
  }

  return (
    <div className="workspace-tools patient-workspace">
      <div className="patient-overview">
        <div>
          <span className="section-kicker">PLAN YOUR NEXT VISIT</span>
          <h2>Your appointments</h2>
          <p>Book a time that works for you or review your upcoming visits.</p>
        </div>
        <div className="patient-overview-stats">
          <div><CalendarDays size={18} /><strong>{appointments.length}</strong><span>Upcoming visits</span></div>
          <div><Stethoscope size={18} /><strong>{doctors.length}</strong><span>Care team doctors</span></div>
        </div>
      </div>

      <section className="workspace-panel patient-booking-panel" id="find-a-doctor" tabIndex={-1}>
        <div className="workspace-panel-heading">
          <span className="panel-icon"><Stethoscope size={19} /></span>
          <div><h2>Find a doctor</h2><p>Choose a specialty and book an available 30-minute visit.</p></div>
        </div>
        <div className="workspace-filters">
          <label className="workspace-field">
            <span>Specialty</span>
            <select value={specialty} onChange={(event) => setSpecialty(event.target.value)}>
              <option value="">All specialties</option>
              {specialties.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="workspace-field">
            <span>Doctor</span>
            <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} disabled={!visibleDoctors.length}>
              {visibleDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialty}</option>)}
              {!visibleDoctors.length && <option value="">No doctors listed</option>}
            </select>
          </label>
        </div>
        {error && <div className="form-message form-error" role="alert">{error}</div>}
        {notice && <div className="form-message form-success" role="status">{notice}</div>}
        {loading ? <div className="workspace-empty patient-empty">Finding available care...</div> : !doctors.length ? (
          <div className="workspace-empty patient-empty">No doctors are available right now. Please check back soon.</div>
        ) : !slots.length ? (
          <div className="workspace-empty patient-empty">No upcoming times are available for this doctor. Try another doctor or specialty.</div>
        ) : (
          <div className="slot-grid">
            {slots.map((slot) => (
              <article className="slot-card" key={slot.id}>
                <span className="slot-time"><CalendarDays size={17} />{formatTime(slot.startAt)}</span>
                <small><Clock3 size={14} /> 30-minute visit</small>
                <button className="button button-dark" onClick={() => bookSlot(slot.id)} disabled={Boolean(booking)}>
                  {booking === slot.id ? "Booking..." : <>Book this time <ArrowRight size={15} /></>}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="workspace-panel patient-appointments-panel" id="patient-appointments" tabIndex={-1}>
        <div className="workspace-panel-heading">
          <span className="panel-icon peach"><CalendarDays size={19} /></span>
          <div><h2>Upcoming visits</h2><p>Your confirmed appointments.</p></div>
        </div>
        {appointments.length ? (
          <div className="appointment-list">
            {appointments.map((appointment) => (
              <article className="appointment-row" key={appointment._id}>
                <span className="appointment-confirmed"><CheckCircle2 size={17} /></span>
                <div className="appointment-details"><strong>{appointment.doctor?.name || "Doctor"}</strong><small>{appointment.doctor?.specialty || "Care team"}</small><time>{formatTime(appointment.startAt)}</time></div>
                <span className="appointment-status">Booked</span>
              </article>
            ))}
          </div>
        ) : <div className="workspace-empty patient-empty">No visits booked yet. Choose an available time above to get started.</div>}
      </section>
    </div>
  );
}
