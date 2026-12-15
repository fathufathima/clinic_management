import { useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, Check, ChevronDown,
  ClipboardList, Clock3, Heart, HeartPulse, LockKeyhole, LogOut, Menu, ShieldCheck,
  Stethoscope, UserRound, Users, X
} from "lucide-react";
import { api, apiErrorMessage } from "./api.js";
import ChangePasswordPage from "./components/ChangePasswordPage.jsx";
import DoctorWorkspace from "./components/DoctorWorkspace.jsx";
import PatientWorkspace from "./components/PatientWorkspace.jsx";
import ReceptionistWorkspace from "./components/ReceptionistWorkspace.jsx";
import { roleTitles } from "./roles.js";

const roles = [
  { id: "patient", label: "Patient", detail: "Your care, made simple", icon: Heart, color: "mint" },
  { id: "doctor", label: "Doctor", detail: "A clearer clinical day", icon: Stethoscope, color: "blue" },
  { id: "receptionist", label: "Receptionist", detail: "A smoother front desk", icon: Users, color: "peach" }
];

const registrationRoles = roles.filter((item) => item.id !== "doctor");

function useAuth() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");

  useEffect(() => {
    api.get("/auth/me")
      .then(({ data }) => setUser(data.user))
      .catch((error) => {
        setUser(null);
        if (error.response?.data?.code === "token_expired") {
          setSessionNotice(error.response.data.message);
        }
      })
      .finally(() => setReady(true));
  }, []);

  async function signIn(credentials) {
    const { data } = await api.post("/auth/login", credentials);
    setUser(data.user);
    setSessionNotice("");
    return data.user;
  }

  async function signOut() {
    await api.post("/auth/logout");
    setUser(null);
  }

  return { user, ready, signIn, signOut, setUser, sessionNotice };
}

function Brand({ light = false }) {
  return (
    <Link to="/" className={`brand ${light ? "brand-light" : ""}`} aria-label="CareHub home">
      <span className="brand-mark"><HeartPulse size={21} strokeWidth={2.2} /></span>
      <span>care<span>hub</span></span>
    </Link>
  );
}

function Header({ user, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Brand />
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={`main-nav ${menuOpen ? "nav-open" : ""}`}>
          <a href="/#care">Our care</a>
          <a href="/#how-it-works">How it works</a>
          {user ? (
            <div className="nav-auth">
              <Link className="nav-dashboard" to={`/dashboard/${user.role}`}>My workspace <ArrowRight size={15} /></Link>
              <button className="nav-logout" onClick={onSignOut}>Sign out</button>
            </div>
          ) : (
            <div className="nav-auth">
              <Link className="nav-login" to="/auth/login">Log in</Link>
              <Link className="button button-dark button-small" to="/auth/signup?role=patient">Get started <ArrowUpRight size={15} /></Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

function Landing() {
  return (
    <>
      <main>
        <section className="hero">
          <div className="hero-orb orb-one" />
          <div className="hero-orb orb-two" />
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> A little more care in every connection</div>
              <h1>Better care begins with <em>feeling connected.</em></h1>
              <p className="hero-description">
                A thoughtful space for patients and care teams to stay in sync — so the important things feel a little simpler.
              </p>
              <div className="hero-actions">
                <Link to="/auth/signup?role=patient" className="button button-dark">Join as a patient <ArrowRight size={17} /></Link>
                <a href="#care" className="text-link">Explore CareHub <ArrowDownRight size={16} /></a>
              </div>
              <div className="trust-line"><ShieldCheck size={17} /> Private by design <span /> Here when you need us</div>
            </div>
            <div className="hero-art" aria-label="Care team and patient illustration">
              <div className="art-glow" />
              <div className="art-circle circle-back" />
              <div className="art-circle circle-front" />
              <div className="art-cross"><HeartPulse size={34} /></div>
              <div className="art-stethoscope"><Stethoscope size={118} strokeWidth={1.05} /></div>
              <div className="floating-card card-visit">
                <span className="floating-icon mint"><CalendarDays size={18} /></span>
                <span><strong>Care, in sync</strong><small>One connected team</small></span>
                <span className="check-dot"><Check size={12} /></span>
              </div>
              <div className="floating-card card-secure">
                <span className="secure-icon"><LockKeyhole size={17} /></span>
                <span><strong>Your privacy matters</strong><small>Secure from the start</small></span>
              </div>
              <div className="art-label">A calmer kind of healthcare</div>
            </div>
          </div>
          <div className="hero-bottom">
            <span>MADE FOR THE MOMENTS THAT MATTER</span>
            <div className="hero-bottom-rule" />
            <span>PEOPLE FIRST. ALWAYS.</span>
          </div>
        </section>

        <section className="care-section section-wrap" id="care">
          <div className="section-heading">
            <span className="section-kicker">ONE PLACE, YOUR WAY</span>
            <h2>Care looks different for everyone.</h2>
            <p>Wherever you are in your care journey, you belong here.</p>
          </div>
          <div className="role-grid">
            {roles.map(({ id, label, detail, icon: Icon, color }, index) => (
              <article className={`role-card ${color}`} key={id}>
                <div className="role-card-top"><span className="role-icon"><Icon size={21} /></span><span className="role-number">0{index + 1}</span></div>
                <h3>{label}</h3>
                <p>{detail}</p>
                <div className="role-links">
                  <Link to={`/auth/login?role=${id}`}>Sign in <ArrowRight size={15} /></Link>
                  <Link className="role-signup" to={`/auth/signup?role=${id}`}>Create account</Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="promise-section" id="how-it-works">
          <div className="promise-inner section-wrap">
            <div className="promise-copy">
              <span className="section-kicker">A BETTER WAY TO BE THERE</span>
              <h2>Less time finding your way.<br /><em>More time feeling cared for.</em></h2>
              <p>CareHub brings the right people and the right information a little closer, with a warm, secure experience designed around real life.</p>
              <Link className="text-link" to="/auth/signup?role=patient">Start your CareHub journey <ArrowRight size={16} /></Link>
            </div>
            <div className="promise-list">
              <div><span className="promise-icon"><ShieldCheck size={19} /></span><span><strong>Thoughtfully secure</strong><small>Your account and information are protected by design.</small></span><BadgeCheck size={18} className="promise-check" /></div>
              <div><span className="promise-icon peach"><Users size={19} /></span><span><strong>Made for your whole care team</strong><small>Patients and care professionals, all in one place.</small></span><BadgeCheck size={18} className="promise-check" /></div>
              <div><span className="promise-icon blue"><Clock3 size={19} /></span><span><strong>Clear, calm, and easy to use</strong><small>Because healthcare already asks enough of you.</small></span><BadgeCheck size={18} className="promise-check" /></div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function AuthPage({ auth }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const mode = location.pathname.endsWith("signup") ? "signup" : "login";
  const selectableRoles = mode === "signup" ? registrationRoles : roles;
  const previousMode = useRef(mode);
  const [role, setRole] = useState(selectableRoles.some((item) => item.id === params.get("role")) ? params.get("role") : "patient");
  const [form, setForm] = useState({ name: "", email: "", password: "", phoneNumber: "" });
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.sessionNotice || auth.sessionNotice);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const chosenRole = params.get("role");
    if (selectableRoles.some((item) => item.id === chosenRole)) setRole(chosenRole);
    if (previousMode.current !== mode) {
      setError("");
      setNotice("");
      previousMode.current = mode;
    }
  }, [params, mode, selectableRoles]);

  if (!auth.ready) return <div className="loading-screen"><span className="loading-mark"><HeartPulse size={22} /></span>Preparing your secure space...</div>;
  if (auth.user) return <Navigate to={auth.user.mustChangePassword ? "/auth/change-password" : `/dashboard/${auth.user.role}`} replace />;

  async function sendOtp() {
    setError("");
    setNotice("");
    if (!/^\+[1-9]\d{7,14}$/.test(form.phoneNumber)) {
      setError("Enter your phone number with country code, such as +919876543210.");
      return;
    }
    const widgetId = import.meta.env.VITE_MSG91_WIDGET_ID;
    if (!widgetId) {
      setError("Set VITE_MSG91_WIDGET_ID in frontend/.env and restart the frontend.");
      return;
    }

    setOtpLoading(true);
    try {
      const { data } = await api.post("/auth/send-otp", { phoneNumber: form.phoneNumber, widgetId });
      setOtpSent(true);
      setPhoneVerified(false);
      setOtp("");
      setNotice(data.message);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setOtpLoading(false);
    }
  }

  async function verifyOtp() {
    setError("");
    setNotice("");
    setOtpLoading(true);
    try {
      const { data } = await api.post("/auth/verify-otp", { otp });
      setPhoneVerified(true);
      setNotice(data.message);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (mode === "signup" && !phoneVerified) {
      setError("Verify your phone number before creating your account.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data } = await api.post("/auth/register", { ...form, role });
        setNotice(data.message);
        setTimeout(() => {
          setNotice("");
          navigate(`/auth/login?role=${role}`);
        }, 1100);
      } else {
        const user = await auth.signIn({ email: form.email, password: form.password, role });
        navigate(user.mustChangePassword ? "/auth/change-password" : `/dashboard/${user.role}`);
      }
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />
      <div className="auth-layout">
        <div className="auth-side">
          <Link to="/" className="back-home"><ArrowRight size={15} className="back-arrow" /> Back to CareHub</Link>
          <div className="auth-side-content">
            <div className="auth-heart"><HeartPulse size={23} /></div>
            <span className="section-kicker">CARE, CONNECTED</span>
            <h1>A little more support, wherever you are.</h1>
            <p>Your care journey has a home. Sign in to pick up where you left off.</p>
            <div className="auth-quote"><span>“</span><p>Healthcare feels better when you feel seen, supported, and in the loop.</p></div>
          </div>
          <div className="auth-side-foot"><ShieldCheck size={16} /> Your privacy is part of our care.</div>
        </div>

        <section className="auth-card">
          <Brand />
          <div className="auth-title">
            <span className="section-kicker">{mode === "signup" ? "A WARM WELCOME" : "WELCOME BACK"}</span>
            <h2>{mode === "signup" ? "Create your account" : "Good to see you."}</h2>
            <p>{mode === "signup" ? "Let's get you connected to the care you need." : "Choose your portal and sign in to continue."}</p>
          </div>
          <div className="role-picker-label">I’m signing in as a...</div>
          <div className="role-picker" role="group" aria-label="Select your role">
            {selectableRoles.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" className={role === id ? "selected" : ""} onClick={() => { setRole(id); setError(""); setNotice(""); }}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="auth-form">
            {mode === "signup" && (
              <label className="field">
                <span>Full name</span>
                <span className="field-input"><UserRound size={17} /><input autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="How should we address you?" required maxLength={100} /></span>
              </label>
            )}
            {mode === "signup" && (
              <div className="signup-phone">
                <label className="field">
                  <span>Mobile number</span>
                  <span className="field-input"><span className="at-icon">+</span><input type="tel" autoComplete="tel" inputMode="tel" value={form.phoneNumber} onChange={(event) => {
                    setForm({ ...form, phoneNumber: event.target.value.trim() });
                    setOtpSent(false);
                    setPhoneVerified(false);
                    setOtp("");
                  }} placeholder="+919876543210" required maxLength={16} /></span>
                </label>
                <div className="otp-actions">
                  <span>{phoneVerified ? "Phone verified" : otpSent ? "Enter the 4-digit code sent to your phone." : "Phone verification is required before you can create your account."}</span>
                  <button type="button" className="otp-send-button" onClick={sendOtp} disabled={otpLoading || phoneVerified}>
                    {otpLoading ? "Please wait..." : otpSent ? "Send again" : "Send OTP"}
                  </button>
                </div>
                {otpSent && !phoneVerified && (
                  <div className="otp-entry">
                    <label className="field">
                      <span>4-digit verification code</span>
                      <span className="field-input"><LockKeyhole size={16} /><input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="0000" maxLength={4} pattern="[0-9]{4}" /></span>
                    </label>
                    <button type="button" className="button button-dark" onClick={verifyOtp} disabled={otpLoading || otp.length !== 4}>
                      {otpLoading ? "Verifying..." : "Verify code"}
                    </button>
                  </div>
                )}
              </div>
            )}
            <label className="field">
              <span>Email address</span>
              <span className="field-input"><span className="at-icon">@</span><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" required /></span>
            </label>
            <label className="field">
              <span>Password</span>
              <span className="field-input"><LockKeyhole size={16} /><input type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"} minLength={8} required /><button className="show-password" type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span>
            </label>
            {mode === "signup" && role === "receptionist" && (
              <div className="registration-note"><Clock3 size={16} /><span><strong>Receptionist account</strong>Create doctor accounts and share their temporary credentials from your workspace.</span></div>
            )}
            {error && <div className="form-message form-error" role="alert">{error}</div>}
            {notice && <div className={`form-message ${auth.sessionNotice ? "form-error" : "form-success"}`} role="status">{notice}</div>}
            <button type="submit" className="button button-dark auth-submit" disabled={loading}>
              {loading ? "One moment..." : mode === "signup" ? "Create account" : "Sign in securely"} {!loading && <ArrowRight size={17} />}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "signup" ? "Already part of CareHub?" : role === "doctor" ? "Doctor accounts are provided by your receptionist." : "New to CareHub?"}{" "}
            {(mode === "signup" || role !== "doctor") && <Link to={`/auth/${mode === "signup" ? "login" : "signup"}?role=${role}`} onClick={() => { setError(""); setNotice(""); }}>{mode === "signup" ? "Sign in" : "Create an account"}</Link>}
          </p>
          <div className="auth-legal"><LockKeyhole size={13} /> Your information is encrypted and kept private.</div>
        </section>
      </div>
    </main>
  );
}

function ProtectedRoute({ auth, children }) {
  const { role } = useParams();
  if (!auth.ready) return <div className="loading-screen"><span className="loading-mark"><HeartPulse size={22} /></span>Preparing your secure space...</div>;
  if (!auth.user) return <Navigate to="/auth/login" replace />;
  if (auth.user.mustChangePassword) return <Navigate to="/auth/change-password" replace />;
  if (role !== auth.user.role) return <Navigate to={`/dashboard/${auth.user.role}`} replace />;
  return children;
}

function Dashboard({ auth }) {
  const { role } = useParams();
  const navigate = useNavigate();
  const [portal, setPortal] = useState(null);
  const [error, setError] = useState("");
  const [activePatientSection, setActivePatientSection] = useState("patient-appointments");

  useEffect(() => {
    let active = true;
    setPortal(null);
    api.get(`/portal/${role}`)
      .then(({ data }) => { if (active) setPortal(data); })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          auth.setUser(null);
          navigate("/auth/login", {
            replace: true,
            state: { sessionNotice: apiErrorMessage(requestError) }
          });
          return;
        }
        setError(apiErrorMessage(requestError));
      });
    return () => { active = false; };
  }, [role]);

  async function handleSignOut() {
    try {
      await auth.signOut();
      window.location.assign("/");
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        auth.setUser(null);
        navigate("/auth/login", {
          replace: true,
          state: { sessionNotice: apiErrorMessage(requestError) }
        });
        return;
      }
      setError(apiErrorMessage(requestError));
    }
  }

  function scrollToPatientSection(event, sectionId) {
    event.preventDefault();
    const section = document.getElementById(sectionId);
    if (!section) return;
    setActivePatientSection(sectionId);
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    section.focus({ preventScroll: true });
  }

  return (
    <main className={`dashboard-page ${role === "patient" ? "dashboard-page-patient" : ""}`}>
      <aside className="dashboard-sidebar">
        <Brand light />
        <div className="workspace-label">{role === "patient" ? "YOUR CARE" : "YOUR WORKSPACE"}</div>
        {role === "patient" ? (
          <>
            <a className={`workspace-link ${activePatientSection === "patient-appointments" ? "active" : ""}`} href="#patient-appointments" onClick={(event) => scrollToPatientSection(event, "patient-appointments")}><span><CalendarDays size={17} /></span> Appointments</a>
            <a className={`workspace-link ${activePatientSection === "find-a-doctor" ? "active" : ""}`} href="#find-a-doctor" onClick={(event) => scrollToPatientSection(event, "find-a-doctor")}><span><Stethoscope size={17} /></span> Find a doctor</a>
          </>
        ) : (
          <>
            <div className="workspace-link active"><span><CalendarDays size={17} /></span> Overview</div>
            <div className="workspace-link"><span><ClipboardList size={17} /></span> Care overview</div>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="privacy-card"><ShieldCheck size={18} /><strong>Your space is secure</strong><small>Only you can access your personal portal.</small></div>
          <button className="workspace-logout" onClick={handleSignOut}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <section className="dashboard-main">
        <header className="dashboard-topbar"><div><span className="workspace-crumb">CareHub <ChevronDown size={14} /> {roleTitles[role]} portal</span></div><div className="account-chip"><span className="account-avatar">{auth.user.name.slice(0, 1).toUpperCase()}</span><span><strong>{auth.user.name}</strong><small>{roleTitles[role]}</small></span></div></header>
        <div className="dashboard-content">
          <div className={`dashboard-welcome ${role === "patient" ? "dashboard-welcome-patient" : ""}`}><div><span className="section-kicker">{role === "patient" ? "YOUR PATIENT PORTAL" : "YOUR CAREHUB"}</span><h1>{role === "patient" ? `Hello, ${auth.user.name.split(" ")[0]}.` : portal?.heading || `Welcome, ${auth.user.name.split(" ")[0]}.`}</h1><p>{portal?.description || "Your secure care space is getting ready."}</p></div><div className="welcome-date"><CalendarDays size={16} /> {role === "patient" ? "Your care, in one place" : "Your personal workspace"}</div></div>
          {error && <div className="form-message form-error" role="alert">{error}</div>}
          {portal ? (
            <div className={`dashboard-metrics ${role === "patient" ? "dashboard-metrics-patient" : ""}`}>
              {portal.metrics.map((metric, index) => {
                const Icon = metric.icon === "calendar" ? CalendarDays : metric.icon === "users" ? Users : ClipboardList;
                return <article className={`metric-card metric-${index + 1}`} key={metric.label}><span className="metric-icon"><Icon size={19} /></span><small>{metric.label}</small><strong>{metric.value}</strong><span className="metric-foot"><Check size={13} /> Your portal is up to date</span></article>;
              })}
            </div>
          ) : !error && <div className="dashboard-placeholder"><span className="loading-mark"><HeartPulse size={20} /></span>Loading your workspace...</div>}
          {role === "patient" && <PatientWorkspace />}
          {role === "doctor" && <DoctorWorkspace />}
          {role === "receptionist" && <ReceptionistWorkspace />}
        </div>
      </section>
    </main>
  );
}

function Footer() {
  return <footer className="site-footer"><Brand /><span>Care that keeps everyone connected.</span><small>© {new Date().getFullYear()} CareHub. A little more care, every day.</small></footer>;
}

export default function App() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const dashboard = location.pathname.startsWith("/dashboard/");
  const [logoutError, setLogoutError] = useState("");

  async function handleSignOut() {
    try {
      await auth.signOut();
      setLogoutError("");
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        auth.setUser(null);
        navigate("/auth/login", {
          replace: true,
          state: { sessionNotice: apiErrorMessage(requestError) }
        });
        return;
      }
      setLogoutError(apiErrorMessage(requestError));
    }
  }

  return (
    <>
      {!dashboard && <Header user={auth.user} onSignOut={handleSignOut} />}
      {!dashboard && logoutError && <div className="logout-error" role="alert">{logoutError}</div>}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/auth/login" element={<AuthPage auth={auth} />} />
        <Route path="/auth/signup" element={<AuthPage auth={auth} />} />
        <Route path="/auth/change-password" element={<ChangePasswordPage auth={auth} />} />
        <Route path="/login.html" element={<Navigate to="/auth/login?role=patient" replace />} />
        <Route path="/doctor-login.html" element={<Navigate to="/auth/login?role=doctor" replace />} />
        <Route path="/dashboard/:role" element={<ProtectedRoute auth={auth}><Dashboard auth={auth} /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
