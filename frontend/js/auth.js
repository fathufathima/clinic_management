function getSession() {
    return null;
}

function login() {
    return null;
}

function createSession() {
    window.location.replace("../auth/login");
}

function requireRole() {
    document.documentElement.style.visibility = "hidden";
    window.location.replace("../");
    return null;
}

function logout() {
    localStorage.removeItem("medicare_session");
    window.location.replace("../");
}
