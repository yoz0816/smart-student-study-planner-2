document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const requestsKey = "studyflow_password_reset_requests";
    const elements = {
        requestForm: document.getElementById("recovery-form"),
        requestEmail: document.getElementById("recovery-email"),
        message: document.getElementById("recovery-message"),
        toggleStatus: document.getElementById("toggle-recovery-status"),
        statusPanel: document.getElementById("recovery-status-panel"),
        statusForm: document.getElementById("recovery-status-form"),
        statusEmail: document.getElementById("status-email"),
        statusResult: document.getElementById("recovery-status-result"),
        completeForm: document.getElementById("complete-recovery-form"),
        codeEmail: document.getElementById("code-email"),
        code: document.getElementById("recovery-code"),
        newPassword: document.getElementById("new-recovery-password"),
        confirmPassword: document.getElementById("confirm-recovery-password")
    };

    if (Object.values(elements).some(element => !element)) {
        console.error("StudyFlow password recovery: Required form elements are missing.");
        return;
    }

function normalizeEmail(value) {
        return String(value || "").trim().toLowerCase();
    }

function isValidEmail(email) {
        return email.length <= 254 &&
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

function showMessage(text, isError = false) {
        elements.message.textContent = text;
        elements.message.className = `auth-message ${isError ? "error" : "success"}`;
    }

function showStatusMessage(text, isError = false) {
        elements.statusResult.hidden = false;
        elements.statusResult.className = `recovery-status-result ${isError ? "error" : ""}`;
        elements.statusResult.textContent = text;
    }

function getRequests() {
        const requests = StudyFlowStorage.get(requestsKey, []);
        if (!Array.isArray(requests)) {
            console.error("StudyFlow password recovery: Request storage is invalid.");
            return null;
        }
        return requests;
    }

function createRequestId() {
        return `reset-${Date.now()}-${window.crypto?.randomUUID
            ? window.crypto.randomUUID()
            : Math.random().toString(36).slice(2, 12)}`;
    }

    elements.requestForm.addEventListener("submit", event => {
        event.preventDefault();
        const email = normalizeEmail(elements.requestEmail.value);
        if (!isValidEmail(email)) {
            showMessage("Enter a valid email address.", true);
            elements.requestEmail.focus();
            return;
        }

        const users = StudyFlowStorage.getUsers();
        const student = Array.isArray(users)
            ? users.find(user =>
                user &&
                user.role === "student" &&
                user.isActive !== false &&
                normalizeEmail(user.email) === email
            )
            : null;
        const requests = getRequests();
        if (!requests) {
            showMessage("We could not submit your request. Please try again later.", true);
            return;
        }

        if (student) {
            const activeRequestExists = requests.some(request =>
                request &&
                String(request.userId) === String(student.id) &&
                ["Pending", "Approved"].includes(request.status) &&
                (
                    request.status === "Pending" ||
                    (
                        request.recoveryCodeHash &&
                        new Date(request.recoveryCodeExpiresAt).getTime() > Date.now()
                    )
                )
            );

            if (!activeRequestExists) {
                const request = {
                    id: createRequestId(),
                    userId: String(student.id),
                    email: student.email,
                    createdAt: new Date().toISOString(),
                    status: "Pending"
                };
                if (!StudyFlowStorage.set(requestsKey, [...requests, request])) {
                    showMessage("We could not submit your request. Please try again later.", true);
                    return;
                }
            }
        }

        showMessage(
            "If this is an active student account, the request has been received. Please contact the administrator for assistance."
        );
        elements.requestForm.reset();
    });

    elements.toggleStatus.addEventListener("click", () => {
        const isOpening = elements.statusPanel.hidden;
        elements.statusPanel.hidden = !isOpening;
        elements.toggleStatus.setAttribute("aria-expanded", String(isOpening));
        if (isOpening) elements.statusEmail.focus();
    });

    elements.statusForm.addEventListener("submit", event => {
        event.preventDefault();
        const email = normalizeEmail(elements.statusEmail.value);
        if (!isValidEmail(email)) {
            showStatusMessage("Enter a valid email address.", true);
            elements.statusEmail.focus();
            return;
        }

        const requests = getRequests();
        if (!requests) {
            showStatusMessage("Request status is unavailable. Please try again later.", true);
            return;
        }
        const matches = requests
            .filter(request =>
                request &&
                normalizeEmail(request.email) === email &&
                ["Pending", "Approved", "Completed", "Rejected"].includes(request.status)
            )
            .sort((left, right) =>
                new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
            );
        elements.statusResult.replaceChildren();

        if (matches.length === 0) {
            elements.completeForm.hidden = true;
            showStatusMessage(
                "No recovery request is currently available for this email. You can submit a request above if needed."
            );
            return;
        }

        const latest = matches[0];
        const result = document.createElement("div");
        result.className = "recovery-status-entry";
        const status = document.createElement("strong");
        status.textContent = latest.status;
        const description = document.createElement("p");
        const descriptions = {
            Pending: "Your request is waiting for administrator review.",
            Approved: "Your request was approved. Ask the administrator for the one-time recovery code.",
            Completed: "Your password was updated. The recovery code can no longer be used.",
            Rejected: "This request was rejected. Submit a new request if you still need help."
        };
        description.textContent = descriptions[latest.status];
        const date = document.createElement("span");
        const requestedAt = new Date(latest.createdAt);
        date.textContent = Number.isNaN(requestedAt.getTime())
            ? "Request date unavailable"
            : `Requested ${requestedAt.toLocaleString()}`;
        result.append(status, description, date);
        elements.statusResult.appendChild(result);
        elements.statusResult.hidden = false;
        elements.statusResult.className = "recovery-status-result";

        const isApproved = latest.status === "Approved";
        elements.completeForm.hidden = !isApproved;
        if (isApproved) elements.codeEmail.value = email;
    });

    elements.completeForm.addEventListener("submit", async event => {
        event.preventDefault();
        const email = normalizeEmail(elements.codeEmail.value);
        const code = elements.code.value.trim();
        const password = elements.newPassword.value;
        const confirmation = elements.confirmPassword.value;
        if (!isValidEmail(email)) {
            showMessage("Enter a valid email address.", true);
            elements.codeEmail.focus();
            return;
        }
        if (password.length < 8 || password.length > 128) {
            showMessage("Your new password must be between 8 and 128 characters.", true);
            elements.newPassword.focus();
            return;
        }
        if (password !== confirmation) {
            showMessage("The new passwords do not match.", true);
            elements.confirmPassword.focus();
            return;
        }
        if (!window.StudyFlowAuth?.completeStudentPasswordRecovery) {
            console.error("StudyFlow password recovery: Authentication service is unavailable.");
            showMessage("Password recovery is unavailable. Please try again later.", true);
            return;
        }

        const submitButton = elements.completeForm.querySelector('[type="submit"]');
        submitButton.disabled = true;
        try {
            const result = await window.StudyFlowAuth.completeStudentPasswordRecovery(
                email,
                code,
                password
            );
            if (!result.success) {
                const errors = {
                    save_failed: "Your password could not be saved. Please try again.",
                    storage_unavailable: "Password recovery is unavailable. Please try again later."
                };
                showMessage(
                    errors[result.reason] ||
                        "The recovery code is invalid, expired, or no longer available.",
                    true
                );
                return;
            }

            showMessage("Your password has been updated. You can now sign in with your new password.");
            elements.completeForm.reset();
            elements.completeForm.hidden = true;
        } catch (error) {
            console.error("StudyFlow password recovery failed:", error);
            showMessage("Password recovery could not be completed. Please try again later.", true);
        } finally {
            submitButton.disabled = false;
        }
    });
});
