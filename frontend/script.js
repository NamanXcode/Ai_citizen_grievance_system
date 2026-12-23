const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || !window.location.hostname;
const API_URL = (!isLocalhost || window.location.port === "8000")
    ? window.location.origin
    : "http://127.0.0.1:8000";

const form = document.getElementById("complaintForm");
const result = document.getElementById("result");

const departmentText = document.getElementById("department");
const priorityText = document.getElementById("priority");
const probabilityText = document.getElementById("probability");
const messageText = document.getElementById("message");

const confirmButton = document.getElementById("confirmButton");
const cancelButton = document.getElementById("cancelButton");

let currentComplaint = null;

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authMessage = document.getElementById("authMessage");
const session = document.getElementById("session");
const value = (id) => document.getElementById(id).value.trim();

function showView(view, message = "") {
    loginForm.hidden = view !== "login";
    registerForm.hidden = view !== "register";
    form.hidden = session.hidden = view !== "complaint";
    result.hidden = true;
    currentComplaint = null;
    authMessage.textContent = message;
    if (view === "complaint") {
        document.getElementById("welcome").textContent =
            `Signed in as ${sessionStorage.getItem("citizenName")}`;
    }
}

function logout(message) {
    sessionStorage.removeItem("citizenToken");
    sessionStorage.removeItem("citizenName");
    form.reset();
    showView("login", message);
}

async function authenticate(path, body, authForm) {
    authMessage.textContent = "Please wait...";
    try {
        const response = await fetch(`${API_URL}${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(typeof data.detail === "string" ? data.detail : "Please check your details.");
        }
        sessionStorage.setItem("citizenToken", data.access_token);
        sessionStorage.setItem("citizenName", data.name);
        authForm.reset();
        showView("complaint");
    } catch (error) {
        authMessage.textContent = error.message;
    }
}

loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    authenticate("/citizen/login", {
        email: value("loginEmail"),
        password: document.getElementById("loginPassword").value
    }, loginForm);
});

registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    authenticate("/citizen/register", {
        name: value("name"),
        email: value("email"),
        password: document.getElementById("password").value,
        age: Number(value("age")),
        city: value("city"),
        phone: value("phone")
    }, registerForm);
});

document.getElementById("showRegister").addEventListener("click", () => showView("register"));
document.getElementById("showLogin").addEventListener("click", () => showView("login"));
document.getElementById("logoutButton").addEventListener("click", () => logout(""));

showView(sessionStorage.getItem("citizenToken") ? "complaint" : "login");

form.addEventListener("submit", async (event) => {
    confirmButton.hidden = false;
    confirmButton.disabled = false;
    cancelButton.disabled = false;
    event.preventDefault();

    const complaint = document.getElementById("complaint").value.trim();

    currentComplaint = null;
    result.hidden = true;

    try {
        const response = await fetch(`${API_URL}/complaints`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${sessionStorage.getItem("citizenToken")}`
            },
            body: JSON.stringify({
                complaint: complaint,
                confirm: false
            })
        });

        if (response.status === 401) {
            logout("Please log in again.");
            return;
        }

        const data =await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to analyze complaint.");
        }

        departmentText.textContent = `Suggested department: ${data.predicted_department}`;

        priorityText.textContent = `Suggested priority: ${data.suggested_priority}`;

        probabilityText.textContent = `Estimated probability: ${data.probability_percent}%`;

        messageText.textContent = "Review the suggestions before submitting.";

        currentComplaint = { complaint };
        result.hidden = false;
        
    } catch (error) {
        messageText.textContent = error.message;
        result.hidden = false;
        confirmButton.hidden = true;
    }
});

confirmButton.addEventListener("click", async () => {
    if (!currentComplaint) return;

    confirmButton.disabled = true;
    messageText.textContent = "Submitting complaint...";

    try {
        const response = await fetch(`${API_URL}/complaints`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${sessionStorage.getItem("citizenToken")}`
            },
            body: JSON.stringify({
                complaint: currentComplaint.complaint,
                confirm: true
            })
        });

        if (response.status === 401) {
            logout("Please log in again.");
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Submission failed.");
        }

        departmentText.textContent = `Department: ${data.department}`;
        priorityText.textContent = `Priority: ${data.priority}`;
        probabilityText.textContent =  `Estimated probability: ${data.probability_percent}%`;

        messageText.textContent = `Complaint submitted successfully! ID: ${data.complaint_id}. Status: ${data.status}`;

        confirmButton.hidden = true;
        cancelButton.hidden = true;
        currentComplaint = null;
        form.reset();
    } catch (error) {
        messageText.textContent = error.message;
    } finally {
        confirmButton.disabled = false;
    }
});

cancelButton.addEventListener("click", () => {
    currentComplaint = null;
    result.hidden = true;
    confirmButton.hidden = false;
});