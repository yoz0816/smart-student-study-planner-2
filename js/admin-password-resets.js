document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const loginPage = "login.html";
    const requestsKey = "studyflow_password_reset_requests";
    const session = StudyFlowStorage.getSession();
    const users = StudyFlowStorage.getUsers();

    function getActiveAdmin() {
        const activeSession = StudyFlowStorage.getSession();
        const latestUsers = StudyFlowStorage.getUsers();
        return activeSession?.role === "admin" && Array.isArray(latestUsers)
            ? latestUsers.find(user =>
                user &&
                String(user.id) === String(activeSession.userId) &&
                user.role === "admin" &&
                user.isActive !== false
            ) || null
            : null;
    }

    if (
        !session ||
        session.role !== "admin" ||
        !Array.isArray(users) ||
        !getActiveAdmin()
    ) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    const elements = {
        table: document.getElementById("admin-reset-request-table-body"),
        empty: document.getElementById("admin-reset-request-empty"),
        search: document.getElementById("admin-reset-search"),
        filter: document.getElementById("admin-reset-status-filter"),
        count: document.getElementById("admin-reset-request-count"),
        pendingCount: document.getElementById("admin-pending-reset-count"),
        sidebarCount: document.getElementById("sidebar-reset-request-count"),
        message: document.getElementById("admin-reset-message"),
        dialog: document.getElementById("admin-password-reset-dialog"),
        form: document.getElementById("admin-password-reset-form"),
        details: document.getElementById("admin-password-reset-student"),
        codePanel: document.getElementById("admin-recovery-code-panel"),
        codeValue: document.getElementById("admin-recovery-code-value"),
        codeExpiry: document.getElementById("admin-recovery-code-expiry"),
        copyCode: document.getElementById("copy-admin-recovery-code"),
        error: document.getElementById("admin-password-reset-error"),
        cancel: document.getElementById("cancel-admin-password-reset"),
        reject: document.getElementById("reject-admin-recovery-request"),
        issue: document.getElementById("issue-admin-recovery-code")
    };

    if (Object.values(elements).some(element => !element)) {
        console.error("StudyFlow password recovery admin: Required page elements are missing.");
        return;
    }

    let activeRequestId = null;
    let searchTerm = "";
    let statusFilter = "all";

function readRequests() {
        const requests = StudyFlowStorage.get(requestsKey, []);
        if (!Array.isArray(requests)) {
            console.error("StudyFlow password recovery admin: Request storage is invalid.");
            return [];
        }
        return requests.filter(request =>
            request &&
            typeof request === "object" &&
            typeof request.id === "string" &&
            typeof request.userId === "string" &&
            ["Pending", "Approved", "Completed", "Rejected"].includes(request.status)
        );
    }

function getStudent(request, activeOnly = false) {
        const latestUsers = StudyFlowStorage.getUsers();
        if (!Array.isArray(latestUsers)) return null;
        const student = latestUsers.find(account =>
            account &&
            account.role === "student" &&
            String(account.id) === String(request.userId) &&
            (!activeOnly || account.isActive !== false)
        );
        if (
            !student ||
            (request.email &&
                String(student.email || "").toLowerCase() !== String(request.email).toLowerCase())
        ) {
            return null;
        }
        return student;
    }

function createElement(tag, className = "", text = "") {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== "") element.textContent = String(text);
        return element;
    }

function formatDate(value) {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? "Unknown"
            : date.toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit"
            });
    }

function isCodeActive(request) {
        return request.status === "Approved" &&
            Boolean(request.recoveryCodeHash) &&
            new Date(request.recoveryCodeExpiresAt).getTime() > Date.now();
    }

function updatePendingCounts(requests) {
        const pending = requests.filter(request => request.status === "Pending").length;
        elements.pendingCount.textContent = String(pending);
        elements.sidebarCount.textContent = String(pending);
        elements.sidebarCount.hidden = pending === 0;
    }

function renderRequests() {
        const requests = readRequests().sort((left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
        );
        const allUsers = StudyFlowStorage.getUsers();
        const studentById = new Map(
            (Array.isArray(allUsers) ? allUsers : [])
                .filter(account => account && account.role === "student")
                .map(student => [String(student.id), student])
        );
        const matching = requests.filter(request => {
            const student = studentById.get(String(request.userId));
            const values = [
                student?.fullName,
                student?.username,
                student?.email,
                request.email
            ].map(value => String(value || "").toLowerCase());
            return values.some(value => value.includes(searchTerm)) &&
                (statusFilter === "all" || request.status === statusFilter);
        });

        updatePendingCounts(requests);
        elements.count.textContent = `${matching.length} ${matching.length === 1 ? "request" : "requests"}`;
        elements.table.replaceChildren();
        elements.empty.hidden = matching.length > 0;

        matching.forEach(request => {
            const student = studentById.get(String(request.userId));
            const row = document.createElement("tr");
            const identityCell = document.createElement("td");
            const identity = createElement("div", "admin-student-identity");
            const avatar = createElement("div", "admin-student-avatar");
            const name = student?.fullName || student?.username || "Student account unavailable";
            avatar.textContent = String(name).trim().split(/\s+/).slice(0, 2)
                .map(part => part.charAt(0).toUpperCase()).join("") || "S";
            const identityCopy = createElement("div");
            identityCopy.appendChild(createElement("strong", "admin-student-name", name));
            if (student?.username) {
                identityCopy.appendChild(createElement(
                    "span",
                    "password-reset-username",
                    `@${student.username}`
                ));
            }
            identity.append(avatar, identityCopy);
            identityCell.appendChild(identity);

            const emailCell = createElement("td", "", student?.email || request.email || "Unavailable");
            const dateCell = createElement("td", "", formatDate(request.createdAt));
            const statusCell = document.createElement("td");
            statusCell.appendChild(createElement(
                "span",
                `password-reset-status ${request.status.toLowerCase()}`,
                request.status
            ));

            const actionCell = document.createElement("td");
            const actions = createElement("div", "password-reset-row-actions");
            if (request.status === "Pending" || request.status === "Approved") {
                if (request.status === "Approved") {
                    const details = createElement("button", "admin-action-button", "Details");
                    details.type = "button";
                    details.dataset.action = "details";
                    details.dataset.id = request.id;
                    actions.appendChild(details);
                }
                const action = document.createElement("button");
                action.type = "button";
                action.className = request.status === "Pending"
                    ? "admin-action-button"
                    : `admin-action-button ${isCodeActive(request) ? "password-reset-reject" : ""}`;
                action.textContent = request.status === "Pending"
                    ? "Review"
                    : isCodeActive(request) ? "Revoke code" : "Issue code";
                action.dataset.action = request.status === "Pending"
                    ? "review"
                    : isCodeActive(request) ? "revoke" : "issue";
                action.dataset.id = request.id;
                if (request.status === "Pending" && !getStudent(request, true)) {
                    action.disabled = true;
                    action.title = "Only active student accounts can be approved.";
                }
                actions.appendChild(action);
                if (request.status === "Pending") {
                    const reject = createElement(
                        "button",
                        "admin-action-button password-reset-reject",
                        "Reject"
                    );
                    reject.type = "button";
                    reject.dataset.action = "reject";
                    reject.dataset.id = request.id;
                    actions.appendChild(reject);
                }
            } else {
                const details = createElement("button", "admin-action-button", "View details");
                details.type = "button";
                details.dataset.action = "details";
                details.dataset.id = request.id;
                actions.appendChild(details);
            }
            actionCell.appendChild(actions);
            row.append(identityCell, emailCell, dateCell, statusCell, actionCell);
            elements.table.appendChild(row);
        });
    }

function showMessage(text, isError = false) {
        elements.message.hidden = false;
        elements.message.textContent = text;
        elements.message.classList.toggle("error", isError);
    }

function appendStudentDetail(label, value) {
        const detail = createElement("div", "password-reset-detail");
        detail.append(
            createElement("span", "", label),
            createElement("strong", "", value || "Not provided")
        );
        elements.details.appendChild(detail);
    }

function openRequest(requestId) {
        if (!getActiveAdmin()) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }

        const request = readRequests().find(item => item.id === requestId);
        const student = request && getStudent(request);
        if (!request || !student) {
            showMessage("This student account or request is no longer available.", true);
            renderRequests();
            return;
        }

        activeRequestId = request.id;
        elements.details.replaceChildren();
        appendStudentDetail("Student name", student.fullName);
        appendStudentDetail("Username", student.username ? `@${student.username}` : "Not provided");
        appendStudentDetail("Email address", student.email);
        appendStudentDetail("Student ID", student.studentId);
        appendStudentDetail("Request status", request.status);
        appendStudentDetail("Request date", formatDate(request.createdAt));
        if (request.approvedAt) appendStudentDetail("Approved date", formatDate(request.approvedAt));
        if (request.recoveryCodeExpiresAt) {
            appendStudentDetail("Code expiration", formatDate(request.recoveryCodeExpiresAt));
        }
        if (request.completedAt) appendStudentDetail("Completed date", formatDate(request.completedAt));
        if (request.recoveryCodeRevokedAt) {
            appendStudentDetail("Code revoked", formatDate(request.recoveryCodeRevokedAt));
        }

        elements.codePanel.hidden = true;
        elements.codeValue.textContent = "";
        elements.codeExpiry.textContent = "";
        elements.error.textContent = "";
        elements.reject.hidden = request.status !== "Pending";
        elements.issue.hidden = request.status !== "Pending" &&
            !(request.status === "Approved" && !isCodeActive(request));
        elements.issue.textContent = request.status === "Pending"
            ? "Approve & issue code"
            : "Issue replacement code";
        elements.issue.disabled = !getStudent(request, true);
        elements.cancel.textContent = "Close";

        if (typeof elements.dialog.showModal === "function") {
            elements.dialog.showModal();
        }
    }

function saveRequestStatus(requestId, status) {
        const admin = getActiveAdmin();
        if (!admin) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return false;
        }
        const requests = StudyFlowStorage.get(requestsKey, []);
        if (!Array.isArray(requests)) {
            showMessage("Unable to read recovery requests. Please retry.", true);
            return false;
        }
        const request = requests.find(item =>
            item &&
            String(item.id) === String(requestId) &&
            item.status === "Pending"
        );
        if (!request) {
            showMessage("This request has already been updated. Refreshing the list.", true);
            renderRequests();
            return false;
        }

        Object.assign(request, {
            status,
            updatedAt: new Date().toISOString(),
            adminId: String(admin.id)
        });
        if (!StudyFlowStorage.set(requestsKey, requests)) {
            showMessage("Unable to save the request status. Please check browser storage.", true);
            return false;
        }
        return true;
    }

function rejectRequest(requestId) {
        const request = readRequests().find(item =>
            item.id === requestId && item.status === "Pending"
        );
        if (!request) return;
        const student = getStudent(request);
        const name = student?.fullName || student?.email || "this account";
        if (!window.confirm(`Reject the password recovery request for ${name}?`)) return;
        if (saveRequestStatus(requestId, "Rejected")) {
            renderRequests();
            showMessage("Recovery request rejected.", false);
        }
    }

async function issueCode() {
        const admin = getActiveAdmin();
        if (!admin) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }
        const request = readRequests().find(item => item.id === activeRequestId);
        if (
            !request ||
            !["Pending", "Approved"].includes(request.status) ||
            !getStudent(request, true)
        ) {
            elements.error.textContent = "The active student request could not be verified.";
            return;
        }

        elements.issue.disabled = true;
        try {
            const result = await window.StudyFlowAuth.adminIssueStudentRecoveryCode(
                String(admin.id),
                request.id
            );
            if (!result.success) {
                const messages = {
                    unauthorized: "Administrator authorization is no longer valid.",
                    account_unavailable: "Only active student accounts can receive recovery codes.",
                    active_code_exists: "This student already has an active recovery code. Revoke it before issuing another.",
                    request_changed: "The request changed while it was being reviewed. Refresh and retry.",
                    storage_unavailable: "Recovery requests cannot be read right now.",
                    save_failed: "The recovery code could not be saved."
                };
                elements.error.textContent = messages[result.reason] || "A recovery code could not be issued.";
                return;
            }

            elements.codeValue.textContent = result.code;
            elements.codeExpiry.textContent = `Expires ${formatDate(result.expiresAt)}. Copy it now; it cannot be shown again.`;
            elements.codePanel.hidden = false;
            elements.reject.hidden = true;
            elements.issue.hidden = true;
            elements.cancel.textContent = "Close";
            elements.error.textContent = "";
            renderRequests();
        } catch (error) {
            console.error("StudyFlow recovery code issuance failed:", error);
            elements.error.textContent = "A recovery code could not be issued. Please retry.";
        } finally {
            elements.issue.disabled = false;
        }
    }

async function revokeCode(requestId) {
        const request = readRequests().find(item => item.id === requestId);
        const student = request && getStudent(request);
        if (!request || !student || !isCodeActive(request)) {
            showMessage("This recovery code is no longer active.", true);
            renderRequests();
            return;
        }
        if (!window.confirm(`Revoke the unused recovery code for ${student.fullName || student.email}?`)) {
            return;
        }
        const admin = getActiveAdmin();
        if (!admin) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }

        const result = window.StudyFlowAuth.adminRevokeStudentRecoveryCode(
            String(admin.id),
            request.id
        );
        if (!result.success) {
            const messages = {
                unauthorized: "Administrator authorization is no longer valid.",
                request_unavailable: "This request is no longer available.",
                code_unavailable: "This recovery code is no longer active.",
                code_expired: "The recovery code has expired.",
                save_failed: "The recovery code could not be revoked."
            };
            showMessage(messages[result.reason] || "The code could not be revoked.", true);
            renderRequests();
            return;
        }
        renderRequests();
        showMessage("Recovery code revoked. You can issue a replacement code if needed.");
    }

    elements.table.addEventListener("click", event => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const button = target.closest("button[data-action]");
        if (!button || !elements.table.contains(button)) return;

        const requestId = button.dataset.id;
        if (button.dataset.action === "review" || button.dataset.action === "details") {
            openRequest(requestId);
        } else if (button.dataset.action === "reject") {
            rejectRequest(requestId);
        } else if (button.dataset.action === "issue") {
            openRequest(requestId);
        } else if (button.dataset.action === "revoke") {
            revokeCode(requestId);
        }
    });

    elements.search.addEventListener("input", () => {
        searchTerm = elements.search.value.trim().toLowerCase();
        renderRequests();
    });

    elements.filter.addEventListener("change", () => {
        statusFilter = ["all", "Pending", "Approved", "Completed", "Rejected"].includes(elements.filter.value)
            ? elements.filter.value
            : "all";
        renderRequests();
    });

    elements.form.addEventListener("submit", event => {
        event.preventDefault();
        issueCode();
    });

    elements.reject.addEventListener("click", () => {
        if (!activeRequestId) return;
        const requestId = activeRequestId;
        elements.dialog.close("rejected");
        rejectRequest(requestId);
    });

    elements.copyCode.addEventListener("click", async () => {
        const code = elements.codeValue.textContent;
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            elements.copyCode.textContent = "Copied";
        } catch (error) {
            console.error("Could not copy the recovery code:", error);
            elements.error.textContent = "Copy was unavailable. Select and copy the code manually before closing.";
        }
    });

    elements.cancel.addEventListener("click", () => elements.dialog.close("cancel"));
    elements.dialog.addEventListener("click", event => {
        if (event.target === elements.dialog) elements.dialog.close("cancel");
    });
    elements.dialog.addEventListener("close", () => {
        elements.form.reset();
        elements.details.replaceChildren();
        elements.codeValue.textContent = "";
        elements.codeExpiry.textContent = "";
        elements.codePanel.hidden = true;
        elements.copyCode.textContent = "Copy";
        elements.error.textContent = "";
        activeRequestId = null;
    });

    window.addEventListener("storage", event => {
        if (
            event.key === requestsKey ||
            event.key === "studyflow_users" ||
            event.key === "studyflow_session" ||
            event.key === null
        ) {
            if (!getActiveAdmin()) {
                StudyFlowStorage.clearSession();
                window.location.replace(loginPage);
                return;
            }
            renderRequests();
        }
    });

    renderRequests();
});
