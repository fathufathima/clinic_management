function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    })[char]);
}

function formatCurrency(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function getPatientName(id) {
    return getCollection("patients").find(item => item.id === id)?.name || "Unknown";
}

function getDoctorName(id) {
    return getCollection("doctors").find(item => item.id === id)?.name || "Unknown";
}

function statusClass(status) {
    return String(status).toLowerCase().replace(/\s+/g, "-");
}

function showToast(message, type = "success") {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.className = "toast-container";
        document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function refreshIcons() {
    if (window.lucide) lucide.createIcons();
}

function initializeLayout(activePage, portal) {
    const session = getSession();
    document.querySelectorAll(".page-section").forEach(section => section.classList.add("active"));
    if (session) {
        document.querySelectorAll("[data-user-name]").forEach(el => el.textContent = session.name);
        document.querySelectorAll("[data-user-role]").forEach(el => el.textContent = session.role);
    }
    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.page === activePage);
    });
    const toggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    if (toggle && sidebar) {
        toggle.addEventListener("click", () => sidebar.classList.toggle("show"));
    }
    document.querySelectorAll("[data-logout]").forEach(button => button.addEventListener("click", logout));
    refreshIcons();
}

function confirmDelete(message = "Delete this record?") {
    return window.confirm(message);
}
