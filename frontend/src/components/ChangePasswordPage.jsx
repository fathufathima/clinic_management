import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { api, apiErrorMessage } from "../api.js";
import { roleTitles } from "../roles.js";

export default function ChangePasswordPage({ auth }) {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!auth.ready) return <div className="loading-screen">Preparing your secure space...</div>;
  if (!auth.user) return <Navigate to="/auth/login?role=doctor" replace />;
  if (!auth.user.mustChangePassword) return <Navigate to={`/dashboard/${auth.user.role}`} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post("/auth/change-password", { password });
      auth.setUser(data.user);
      navigate(`/dashboard/${data.user.role}`, { replace: true });
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card password-change-card">
        <div className="auth-heart"><LockKeyhole size={21} /></div>
        <div className="auth-title">
          <span className="section-kicker">SECURE YOUR ACCOUNT</span>
          <h2>Set a new password</h2>
          <p>Welcome, {auth.user.name}. Replace your temporary password to continue to your {roleTitles[auth.user.role]} workspace.</p>
        </div>
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field"><span>New password</span><span className="field-input"><LockKeyhole size={16} /><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></span></label>
          <label className="field"><span>Confirm new password</span><span className="field-input"><LockKeyhole size={16} /><input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={8} required /></span></label>
          {error && <div className="form-message form-error" role="alert">{error}</div>}
          <button className="button button-dark auth-submit" type="submit" disabled={saving}>{saving ? "Saving..." : "Save new password"} {!saving && <ArrowRight size={17} />}</button>
        </form>
      </section>
    </main>
  );
}
