document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const registerForm = document.getElementById("register-form");
    const loginForm = document.getElementById("login-form");
    const message = document.getElementById("auth-message");
    const adminSetupDialog = document.getElementById("admin-first-setup-dialog");
    const adminSetupForm = document.getElementById("admin-first-setup-form");
    const adminSetupPassword = document.getElementById("admin-first-setup-password");
    const adminSetupConfirmation = document.getElementById("admin-first-setup-confirmation");
    const adminSetupError = document.getElementById("admin-first-setup-error");
    const adminSetupCancel = document.getElementById("admin-first-setup-cancel");

    if (typeof StudyFlowStorage === "undefined") {
        console.error("StudyFlowStorage is not available.");
        return;
    }

    const PBKDF2_ITERATIONS = 120000;
    const ADMIN_CONFIG_PATH = "../config/admin-config.json";
    const PASSWORD_RESET_REQUESTS_KEY = "studyflow_password_reset_requests";
    const RECOVERY_CODE_EXPIRY_MS = 24 * 60 * 60 * 1000;

    let adminConfigPromise = null;
    let isSubmitting = false;
    let resolveAdminSetup = null;
    let pendingAdminPassword = null;

function showMessage(text, type) {
        if (!message) return;

        message.textContent = text;
        message.className = `auth-message ${type}`;
    }

function requestAdminPassword() {
        if (
            !adminSetupDialog ||
            !adminSetupForm ||
            !adminSetupPassword ||
            !adminSetupConfirmation ||
            !adminSetupError ||
            typeof adminSetupDialog.showModal !== "function"
        ) {
            throw new Error(
                "First-time administrator password setup is unavailable."
            );
        }

        if (resolveAdminSetup) {
            throw new Error(
                "Administrator password setup is already open."
            );
        }

        adminSetupForm.reset();
        adminSetupError.textContent = "";

        return new Promise((resolve, reject) => {
            resolveAdminSetup = resolve;

            try {
                adminSetupDialog.showModal();
                adminSetupPassword.focus();
            } catch (error) {
                resolveAdminSetup = null;
                reject(error);
            }
        });
    }

    if (
        adminSetupDialog &&
        adminSetupForm &&
        adminSetupPassword &&
        adminSetupConfirmation &&
        adminSetupError &&
        adminSetupCancel
    ) {
        adminSetupForm.addEventListener("submit", event => {
            event.preventDefault();

            const password = adminSetupPassword.value;
            const confirmation = adminSetupConfirmation.value;

            if (password.length < 8 || password.length > 128) {
                adminSetupError.textContent =
                    "Your password must be between 8 and 128 characters.";
                adminSetupPassword.focus();
                return;
            }

            if (password !== confirmation) {
                adminSetupError.textContent =
                    "The passwords do not match. Please try again.";
                adminSetupConfirmation.focus();
                return;
            }

            pendingAdminPassword = password;
            adminSetupDialog.close("save");
        });

        adminSetupCancel.addEventListener("click", () => {
            adminSetupDialog.close("cancel");
        });

        adminSetupDialog.addEventListener("click", event => {
            if (event.target === adminSetupDialog) {
                adminSetupDialog.close("cancel");
            }
        });

        adminSetupDialog.addEventListener("cancel", event => {
            event.preventDefault();
            adminSetupDialog.close("cancel");
        });

        adminSetupDialog.addEventListener("close", () => {
            const resolve = resolveAdminSetup;
            const password = adminSetupDialog.returnValue === "save"
                ? pendingAdminPassword
                : null;

            resolveAdminSetup = null;
            pendingAdminPassword = null;
            adminSetupForm.reset();
            adminSetupError.textContent = "";

            if (resolve) resolve(password);
        });
    }

function getUsers() {
        const users = StudyFlowStorage.getUsers();

        return Array.isArray(users)
            ? users.filter(user =>
                user &&
                typeof user === "object" &&
                !Array.isArray(user) &&
                typeof user.id === "string" &&
                typeof user.email === "string" &&
                ["student", "admin"].includes(user.role) &&
                typeof user.isActive === "boolean"
            )
            : [];
    }

function saveUsers(users) {
        return StudyFlowStorage.saveUsers(users);
    }

function bytesToHex(bytes) {
        return Array.from(bytes, byte =>
            byte.toString(16).padStart(2, "0")
        ).join("");
    }

function hexToBytes(hex) {
        if (
            typeof hex !== "string" ||
            !/^(?:[0-9a-f]{2})+$/i.test(hex)
        ) {
            return null;
        }

        const bytes = new Uint8Array(hex.length / 2);

        for (let index = 0; index < bytes.length; index++) {
            bytes[index] = parseInt(
                hex.slice(index * 2, index * 2 + 2),
                16
            );
        }

        return bytes;
    }

function ensureCryptoSupport() {
        return Boolean(
            window.isSecureContext &&
            window.crypto &&
            window.crypto.subtle &&
            window.crypto.getRandomValues
        );
    }

async function hashPassword(password, saltHex = null) {
        if (!ensureCryptoSupport()) {
            throw new Error(
                "Password hashing requires a secure browser context. Run StudyFlow through localhost or HTTPS."
            );
        }

        const salt = saltHex
            ? hexToBytes(saltHex)
            : window.crypto.getRandomValues(new Uint8Array(16));

        if (!salt) {
            throw new Error("Invalid password salt.");
        }

        const key = await window.crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
        );

        const bits = await window.crypto.subtle.deriveBits(
            {
                name: "PBKDF2",
                salt,
                iterations: PBKDF2_ITERATIONS,
                hash: "SHA-256"
            },
            key,
            256
        );

        return {
            passwordHash: bytesToHex(new Uint8Array(bits)),
            passwordSalt: bytesToHex(salt),
            passwordAlgorithm: "PBKDF2-SHA-256",
            passwordIterations: PBKDF2_ITERATIONS
        };
    }

function generateRecoveryCode() {
        const bytes = window.crypto.getRandomValues(new Uint8Array(16));
        return bytesToHex(bytes).toUpperCase().match(/.{8}/g).join("-");
    }

function normalizeRecoveryCode(code) {
        return typeof code === "string"
            ? code.replace(/[\s-]/g, "").toUpperCase()
            : "";
    }

async function hashRecoveryCode(code, saltHex) {
        if (!ensureCryptoSupport()) {
            throw new Error("Recovery code hashing requires a secure browser context.");
        }

        const salt = hexToBytes(saltHex);
        if (!salt) {
            throw new Error("Invalid recovery code salt.");
        }

        const input = new TextEncoder().encode(
            `${bytesToHex(salt)}:${normalizeRecoveryCode(code)}`
        );
        const digest = await window.crypto.subtle.digest("SHA-256", input);
        return bytesToHex(new Uint8Array(digest));
    }

function equalHexValues(first, second) {
        if (
            typeof first !== "string" ||
            typeof second !== "string" ||
            first.length !== second.length
        ) {
            return false;
        }

        let difference = 0;
        for (let index = 0; index < first.length; index++) {
            difference |= first.charCodeAt(index) ^ second.charCodeAt(index);
        }
        return difference === 0;
    }

function getPasswordResetRequests() {
        const requests = StudyFlowStorage.get(PASSWORD_RESET_REQUESTS_KEY, []);
        return Array.isArray(requests) ? requests : null;
    }

function getActiveAdmin(adminId) {
        const session = StudyFlowStorage.getSession();
        if (
            !session ||
            session.role !== "admin" ||
            String(session.userId) !== String(adminId)
        ) {
            return null;
        }

        return getUsers().find(user =>
            String(user.id) === String(adminId) &&
            user.role === "admin" &&
            user.isActive !== false
        ) || null;
    }

function getActiveStudentForRequest(request) {
        return getUsers().find(user =>
            String(user.id) === String(request.userId) &&
            user.role === "student" &&
            user.isActive !== false &&
            String(user.email || "").toLowerCase() ===
                String(request.email || "").toLowerCase()
        ) || null;
    }

function clearExpiredRecoveryCode(request, now = Date.now()) {
        const expiresAt = new Date(request.recoveryCodeExpiresAt).getTime();
        if (
            request.recoveryCodeHash &&
            (!Number.isFinite(expiresAt) || expiresAt <= now)
        ) {
            delete request.recoveryCodeHash;
            delete request.recoveryCodeSalt;
            request.recoveryCodeExpiredAt = new Date(now).toISOString();
            return true;
        }
        return false;
    }

function invalidateExpiredRecoveryCodes() {
        const requests = getPasswordResetRequests();
        if (!requests) {
            console.error("StudyFlow password recovery: Request storage is invalid.");
            return;
        }

        const now = Date.now();
        const changed = requests.reduce((updated, request) =>
            request &&
            request.status === "Approved" &&
            clearExpiredRecoveryCode(request, now) || updated,
        false);
        if (changed && !StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, requests)) {
            console.error("StudyFlow password recovery: Expired codes could not be invalidated.");
        }
    }

async function adminIssueStudentRecoveryCode(adminId, requestId) {
        if (!getActiveAdmin(adminId)) {
            return { success: false, reason: "unauthorized" };
        }

        const requests = getPasswordResetRequests();
        if (!requests) {
            return { success: false, reason: "storage_unavailable" };
        }

        const request = requests.find(item =>
            item &&
            String(item.id) === String(requestId) &&
            ["Pending", "Approved"].includes(item.status)
        );
        const student = request && getActiveStudentForRequest(request);
        if (!request || !student) {
            return { success: false, reason: "account_unavailable" };
        }

        const now = Date.now();
        let expiredCodesCleared = false;
        for (const item of requests) {
            if (
                item &&
                item.status === "Approved" &&
                String(item.userId) === String(student.id)
            ) {
                expiredCodesCleared =
                    clearExpiredRecoveryCode(item, now) || expiredCodesCleared;
            }
        }

        const anotherActiveCode = requests.some(item =>
            item &&
            item.status === "Approved" &&
            String(item.userId) === String(student.id) &&
            item.recoveryCodeHash &&
            new Date(item.recoveryCodeExpiresAt).getTime() > now
        );
        if (anotherActiveCode) {
            if (expiredCodesCleared) {
                StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, requests);
            }
            return { success: false, reason: "active_code_exists" };
        }

        const code = generateRecoveryCode();
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const saltHex = bytesToHex(salt);
        const codeHash = await hashRecoveryCode(code, saltHex);
        const approvedAt = new Date().toISOString();
        const expiresAt = new Date(now + RECOVERY_CODE_EXPIRY_MS).toISOString();

        const latestAdmin = getActiveAdmin(adminId);
        const latestRequests = getPasswordResetRequests();
        const latestRequest = latestRequests?.find(item =>
            item &&
            String(item.id) === String(requestId) &&
            ["Pending", "Approved"].includes(item.status)
        );
        const latestStudent = latestRequest && getActiveStudentForRequest(latestRequest);
        if (!latestAdmin || !latestRequest || !latestStudent) {
            return { success: false, reason: "request_changed" };
        }

        const latestNow = Date.now();
        for (const item of latestRequests) {
            if (
                item &&
                item.status === "Approved" &&
                String(item.userId) === String(latestStudent.id)
            ) {
                clearExpiredRecoveryCode(item, latestNow);
            }
        }
        const hasActiveCode = latestRequests.some(item =>
            item &&
            item.status === "Approved" &&
            String(item.userId) === String(latestStudent.id) &&
            item.recoveryCodeHash &&
            new Date(item.recoveryCodeExpiresAt).getTime() > latestNow
        );
        if (hasActiveCode) {
            return { success: false, reason: "active_code_exists" };
        }

        Object.assign(latestRequest, {
            status: "Approved",
            approvedAt,
            adminId: String(adminId),
            recoveryCodeHash: codeHash,
            recoveryCodeSalt: saltHex,
            recoveryCodeIssuedAt: approvedAt,
            recoveryCodeExpiresAt: expiresAt
        });
        delete latestRequest.recoveryCodeExpiredAt;
        delete latestRequest.recoveryCodeRevokedAt;

        if (!StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, latestRequests)) {
            return { success: false, reason: "save_failed" };
        }

        return { success: true, code, expiresAt };
    }

function adminRevokeStudentRecoveryCode(adminId, requestId) {
        if (!getActiveAdmin(adminId)) {
            return { success: false, reason: "unauthorized" };
        }

        const requests = getPasswordResetRequests();
        const request = requests?.find(item =>
            item &&
            String(item.id) === String(requestId) &&
            item.status === "Approved"
        );
        if (!request || !getActiveStudentForRequest(request)) {
            return { success: false, reason: "request_unavailable" };
        }
        if (!request.recoveryCodeHash) {
            return { success: false, reason: "code_unavailable" };
        }

        const now = Date.now();
        clearExpiredRecoveryCode(request, now);
        if (!request.recoveryCodeHash) {
            StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, requests);
            return { success: false, reason: "code_expired" };
        }

        delete request.recoveryCodeHash;
        delete request.recoveryCodeSalt;
        request.recoveryCodeRevokedAt = new Date(now).toISOString();
        if (!StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, requests)) {
            return { success: false, reason: "save_failed" };
        }
        return { success: true };
    }

async function completeStudentPasswordRecovery(email, code, newPassword) {
        const normalizedEmail = typeof email === "string"
            ? email.trim().toLowerCase()
            : "";
        const normalizedCode = normalizeRecoveryCode(code);
        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
            normalizedEmail.length > 254 ||
            !/^[0-9A-F]{32}$/.test(normalizedCode) ||
            typeof newPassword !== "string" ||
            newPassword.length < 8 ||
            newPassword.length > 128
        ) {
            return { success: false, reason: "invalid_code" };
        }

        const users = getUsers();
        const student = users.find(user =>
            user.role === "student" &&
            user.isActive !== false &&
            String(user.email || "").toLowerCase() === normalizedEmail
        );
        const requests = getPasswordResetRequests();
        if (!requests) {
            return { success: false, reason: "storage_unavailable" };
        }
        const request = student && requests.find(item =>
            item &&
            String(item.userId) === String(student.id) &&
            String(item.email || "").toLowerCase() === normalizedEmail &&
            item.status === "Approved" &&
            item.recoveryCodeHash &&
            item.recoveryCodeSalt
        );
        if (!student || !request) {
            return { success: false, reason: "invalid_code" };
        }

        const now = Date.now();
        if (clearExpiredRecoveryCode(request, now)) {
            StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, requests);
            return { success: false, reason: "invalid_code" };
        }

        const candidateHash = await hashRecoveryCode(
            normalizedCode,
            request.recoveryCodeSalt
        );
        if (!equalHexValues(candidateHash, request.recoveryCodeHash)) {
            return { success: false, reason: "invalid_code" };
        }

        const hashedPassword = await hashPassword(newPassword);
        const latestUsers = getUsers();
        const studentIndex = latestUsers.findIndex(user =>
            String(user.id) === String(student.id) &&
            user.role === "student" &&
            user.isActive !== false &&
            String(user.email || "").toLowerCase() === normalizedEmail
        );
        const latestRequests = getPasswordResetRequests();
        const latestRequest = latestRequests?.find(item =>
            item &&
            String(item.id) === String(request.id) &&
            String(item.userId) === String(student.id) &&
            item.status === "Approved" &&
            item.recoveryCodeHash === request.recoveryCodeHash &&
            item.recoveryCodeSalt === request.recoveryCodeSalt &&
            new Date(item.recoveryCodeExpiresAt).getTime() > Date.now()
        );
        if (studentIndex === -1 || !latestRequest) {
            return { success: false, reason: "invalid_code" };
        }

        const credentialKeys = [
            "password",
            "passwordHash",
            "passwordSalt",
            "passwordAlgorithm",
            "passwordIterations"
        ];
        const previousCredentials = {};
        for (const key of credentialKeys) {
            if (Object.prototype.hasOwnProperty.call(latestUsers[studentIndex], key)) {
                previousCredentials[key] = latestUsers[studentIndex][key];
            }
            delete latestUsers[studentIndex][key];
        }
        Object.assign(latestUsers[studentIndex], hashedPassword);

        if (!saveUsers(latestUsers)) {
            return { success: false, reason: "save_failed" };
        }

        latestRequest.status = "Completed";
        latestRequest.completedAt = new Date().toISOString();
        latestRequest.recoveryCodeUsedAt = latestRequest.completedAt;
        delete latestRequest.recoveryCodeHash;
        delete latestRequest.recoveryCodeSalt;
        if (!StudyFlowStorage.set(PASSWORD_RESET_REQUESTS_KEY, latestRequests)) {
            const rollbackUsers = getUsers();
            const rollbackIndex = rollbackUsers.findIndex(user =>
                String(user.id) === String(student.id) &&
                user.role === "student"
            );
            if (rollbackIndex !== -1) {
                for (const key of credentialKeys) {
                    delete rollbackUsers[rollbackIndex][key];
                }
                Object.assign(rollbackUsers[rollbackIndex], previousCredentials);
                if (!saveUsers(rollbackUsers)) {
                    console.error("StudyFlow password recovery rollback failed.");
                }
            }
            return { success: false, reason: "save_failed" };
        }

        return { success: true };
    }

async function verifyPassword(user, password, users) {
        if (typeof user.password === "string") {
            if (user.password !== password) {
                return false;
            }

            const hashed = await hashPassword(password);
            const latestUsers = getUsers();

            const latestUser = latestUsers.find(account =>
                account.id === user.id
            );

            if (!latestUser || latestUser.password !== password) {
                throw new Error(
                    "Your account changed during login. Please try again."
                );
            }

            delete latestUser.password;
            Object.assign(latestUser, hashed);

            if (!saveUsers(latestUsers)) {
                throw new Error(
                    "Your password could not be securely updated. Please try again."
                );
            }

            return true;
        }

        if (
            user.passwordAlgorithm !== "PBKDF2-SHA-256" ||
            typeof user.passwordHash !== "string" ||
            typeof user.passwordSalt !== "string"
        ) {
            return false;
        }

        const derived = await hashPassword(
            password,
            user.passwordSalt
        );

        return derived.passwordHash === user.passwordHash;
    }

function hasConfiguredPassword(user) {
        return Boolean(
            user &&
            (
                (
                    typeof user.password === "string" &&
                    user.password.length > 0
                ) ||
                (
                    user.passwordAlgorithm === "PBKDF2-SHA-256" &&
                    typeof user.passwordHash === "string" &&
                    user.passwordHash.length > 0 &&
                    typeof user.passwordSalt === "string" &&
                    user.passwordSalt.length > 0
                )
            )
        );
    }

async function saveInitialAdminPassword(userId, password) {
        const hashed = await hashPassword(password);
        const users = getUsers();
        const index = users.findIndex(account =>
            String(account.id) === String(userId) &&
            account.role === "admin" &&
            account.isActive !== false
        );

        if (index === -1) {
            throw new Error(
                "This administrator account is no longer available."
            );
        }

        const user = users[index];

        if (hasConfiguredPassword(user)) {
            return false;
        }

        delete user.password;
        Object.assign(user, hashed);

        if (!saveUsers(users)) {
            throw new Error(
                "Unable to save the administrator password. Please try again."
            );
        }

        return true;
    }

async function changeAccountPassword(userId, role, currentPassword, newPassword) {
        const session = StudyFlowStorage.getSession();

        if (
            !session ||
            session.role !== role ||
            String(session.userId) !== String(userId)
        ) {
            return { success: false, reason: "unauthorized" };
        }

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            newPassword.length < 8 ||
            newPassword.length > 128
        ) {
            return { success: false, reason: "invalid_password" };
        }

        const users = getUsers();
        const user = users.find(account =>
            String(account.id) === String(userId) &&
            account.role === role &&
            account.isActive !== false
        );

        if (!user || !(await verifyPassword(user, currentPassword, users))) {
            return { success: false, reason: "incorrect_password" };
        }

        let latestUsers = getUsers();
        let latestIndex = latestUsers.findIndex(account =>
            String(account.id) === String(userId) &&
            account.role === role &&
            account.isActive !== false
        );

        if (latestIndex === -1) {
            return { success: false, reason: "account_unavailable" };
        }

        let latestUser = latestUsers[latestIndex];

        if (!(await verifyPassword(latestUser, currentPassword, latestUsers))) {
            return { success: false, reason: "incorrect_password" };
        }

        const verifiedCredential = {
            password: latestUser.password,
            passwordHash: latestUser.passwordHash,
            passwordSalt: latestUser.passwordSalt,
            passwordAlgorithm: latestUser.passwordAlgorithm,
            passwordIterations: latestUser.passwordIterations
        };
        const hashed = await hashPassword(newPassword);

        latestUsers = getUsers();
        latestIndex = latestUsers.findIndex(account =>
            String(account.id) === String(userId) &&
            account.role === role &&
            account.isActive !== false
        );

        if (latestIndex === -1) {
            return { success: false, reason: "account_unavailable" };
        }

        latestUser = latestUsers[latestIndex];
        const credentialChanged = Object.keys(verifiedCredential).some(key =>
            latestUser[key] !== verifiedCredential[key]
        );

        if (credentialChanged) {
            return { success: false, reason: "account_changed" };
        }

        delete latestUser.password;
        Object.assign(latestUser, hashed);

        if (!saveUsers(latestUsers)) {
            return { success: false, reason: "save_failed" };
        }

        return { success: true };
    }

async function changeStudentPassword(userId, currentPassword, newPassword) {
        return changeAccountPassword(
            userId,
            "student",
            currentPassword,
            newPassword
        );
    }

async function changeAdminPassword(userId, currentPassword, newPassword) {
        return changeAccountPassword(
            userId,
            "admin",
            currentPassword,
            newPassword
        );
    }

    window.StudyFlowAuth = Object.freeze({
        changeStudentPassword,
        changeAdminPassword,
        adminIssueStudentRecoveryCode,
        adminRevokeStudentRecoveryCode,
        completeStudentPasswordRecovery
    });
    invalidateExpiredRecoveryCodes();

async function loadAdminConfig() {
        if (!adminConfigPromise) {
            adminConfigPromise = fetch(ADMIN_CONFIG_PATH)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(
                            "Unable to load administrator configuration."
                        );
                    }

                    return response.json();
                })
                .then(config => {
                    if (
                        !config ||
                        typeof config !== "object" ||
                        typeof config.id !== "string" ||
                        typeof config.username !== "string" ||
                        typeof config.fullName !== "string" ||
                        typeof config.email !== "string" ||
                        config.role !== "admin" ||
                        typeof config.isActive !== "boolean"
                    ) {
                        throw new Error(
                            "Administrator configuration is invalid."
                        );
                    }

                    return {
                        ...config,
                        username: config.username.trim(),
                        email: config.email.trim().toLowerCase()
                    };
                })
                .catch(error => {
                    adminConfigPromise = null;
                    throw error;
                });
        }

        return adminConfigPromise;
    }

function findExistingAdmin(config, users) {
        return users.find(user =>
            user.id === config.id ||
            (
                typeof user.username === "string" &&
                user.username.toLowerCase() ===
                    config.username.toLowerCase()
            ) ||
            user.email.toLowerCase() === config.email
        );
    }

async function createAdminAccount(config) {
        const users = getUsers();

        const existingAccount = findExistingAdmin(config, users);

        if (existingAccount) {
            if (existingAccount.role !== "admin") {
                throw new Error(
                    "The configured administrator details conflict with an existing account."
                );
            }

            return {
                account: existingAccount,
                password: null,
                created: false
            };
        }

        const password = await requestAdminPassword();

        if (password === null) {
            return null;
        }

        if (password.length < 8 || password.length > 128) {
            throw new Error(
                "The administrator password must contain between 8 and 128 characters."
            );
        }

        const hashed = await hashPassword(password);

        const newAdmin = {
            id: config.id,
            username: config.username,
            fullName: config.fullName,
            email: config.email,
            ...hashed,
            role: "admin",
            isActive: config.isActive,
            createdAt: new Date().toISOString()
        };

        const latestUsers = getUsers();
        const latestExistingAdmin = findExistingAdmin(config, latestUsers);

        if (latestExistingAdmin) {
            if (latestExistingAdmin.role !== "admin") {
                throw new Error(
                    "The configured administrator details conflict with an existing account."
                );
            }

            return {
                account: latestExistingAdmin,
                password: null,
                created: false
            };
        }

        latestUsers.push(newAdmin);

        if (!saveUsers(latestUsers)) {
            throw new Error(
                "Unable to create the administrator account."
            );
        }

        return {
            account: newAdmin,
            password,
            created: true
        };
    }

function findUserById(userId) {
        return getUsers().find(user => user.id === userId);
    }

function redirectByRole(role) {
        if (role === "admin") {
            window.location.href = "admin-dashboard.html";
        } else if (role === "student") {
            window.location.href = "dashboard.html";
        }
    }

function redirectIfLoggedIn() {
        const session = StudyFlowStorage.getSession();

        if (!session) return;

        if (
            typeof session.userId !== "string" ||
            !["student", "admin"].includes(session.role)
        ) {
            StudyFlowStorage.clearSession();
            return;
        }

        const user = findUserById(session.userId);

        if (
            !user ||
            user.isActive === false ||
            user.role !== session.role
        ) {
            StudyFlowStorage.clearSession();
            return;
        }

        redirectByRole(user.role);
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (isSubmitting) return;
            isSubmitting = true;

            try {
                const fullName = document
                    .getElementById("full-name")
                    .value.trim();

                const email = document
                    .getElementById("register-email")
                    .value.trim()
                    .toLowerCase();

                const password = document
                    .getElementById("register-password")
                    .value;

                const confirmPassword = document
                    .getElementById("confirm-password")
                    .value;

                if (fullName.length < 2 || fullName.length > 60) {
                    showMessage(
                        "Full name must contain between 2 and 60 characters.",
                        "error"
                    );
                    return;
                }

                if (!email) {
                    showMessage(
                        "Please enter your email address.",
                        "error"
                    );
                    return;
                }

                if (password.length < 8 || password.length > 128) {
                    showMessage(
                        "Password must contain between 8 and 128 characters.",
                        "error"
                    );
                    return;
                }

                if (password !== confirmPassword) {
                    showMessage(
                        "Your passwords do not match.",
                        "error"
                    );
                    return;
                }

                const users = getUsers();

                if (users.some(user =>
                    user.email.toLowerCase() === email
                )) {
                    showMessage(
                        "An account with this email already exists.",
                        "error"
                    );
                    return;
                }

                const hashed = await hashPassword(password);
                const latestUsers = getUsers();
                const adminConfig = await loadAdminConfig();

                if (email === adminConfig.email) {
                    showMessage(
                        "This email address is reserved for the administrator.",
                        "error"
                    );
                    return;
                }

                if (latestUsers.some(user =>
                    user.email.toLowerCase() === email
                )) {
                    showMessage(
                        "An account with this email already exists.",
                        "error"
                    );
                    return;
                }

                const newUser = {
                    id: `student-${Date.now()}-${window.crypto.randomUUID
                        ? window.crypto.randomUUID()
                        : Math.random().toString(36).slice(2, 12)}`,
                    fullName,
                    email,
                    ...hashed,
                    role: "student",
                    isActive: true,
                    createdAt: new Date().toISOString()
                };

                latestUsers.push(newUser);

                if (!saveUsers(latestUsers)) {
                    showMessage(
                        "Unable to save your account. Please try again.",
                        "error"
                    );
                    return;
                }

                const sessionSaved = StudyFlowStorage.saveSession({
                    userId: newUser.id,
                    role: newUser.role,
                    loginAt: new Date().toISOString()
                });

                if (!sessionSaved) {
                    showMessage(
                        "Your account was created, but your session could not be started. Please log in.",
                        "error"
                    );
                    return;
                }

                showMessage(
                    "Account created successfully! Welcome to StudyFlow.",
                    "success"
                );

                registerForm.reset();

                window.setTimeout(
                    () => redirectByRole(newUser.role),
                    800
                );
            } catch (error) {
                console.error("StudyFlow registration error:", error);

                showMessage(
                    error.message || "Unable to create your account. Please try again.",
                    "error"
                );
            } finally {
                isSubmitting = false;
            }
        });
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (isSubmitting) return;
            isSubmitting = true;

            try {
                const identifier = document
                    .getElementById("login-email")
                    .value.trim()
                    .toLowerCase();

                let password = document
                    .getElementById("login-password")
                    .value;

                let users = getUsers();

                let user = users.find(account => {
                    const email = account.email.toLowerCase();

                    const username =
                        typeof account.username === "string"
                            ? account.username.toLowerCase()
                            : "";

                    return (
                        email === identifier ||
                        username === identifier
                    );
                });
                if (!user) {
                    const config = await loadAdminConfig();

                    const isAdminIdentifier =
                        identifier === config.username.toLowerCase() ||
                        identifier === config.email;

                    if (isAdminIdentifier) {
                        const setup = await createAdminAccount(config);

                        if (!setup) {
                            showMessage(
                                "Administrator setup was cancelled.",
                                "error"
                            );
                            return;
                        }

                        user = setup.account;

                        if (setup.created) {
                            password = setup.password;
                        }

                        users = getUsers();
                    }
                }

                if (user && user.role === "admin" && !hasConfiguredPassword(user)) {
                    if (user.isActive === false) {
                        showMessage(
                            "Your account has been deactivated. Please contact the administrator.",
                            "error"
                        );
                        return;
                    }

                    const initialPassword = await requestAdminPassword();

                    if (initialPassword === null) {
                        showMessage(
                            "Administrator setup was cancelled.",
                            "error"
                        );
                        return;
                    }

                    const adminId = user.id;
                    const saved = await saveInitialAdminPassword(
                        adminId,
                        initialPassword
                    );

                    if (!saved) {
                        showMessage(
                            "This administrator account was configured in another session. Log in with its current password.",
                            "error"
                        );
                        return;
                    }

                    password = initialPassword;
                    users = getUsers();
                    user = users.find(account =>
                        String(account.id) === String(adminId) &&
                        account.role === "admin"
                    );
                }

                if (!user) {
                    showMessage(
                        "Incorrect username, email, or password. Please try again.",
                        "error"
                    );
                    return;
                }

                if (!password) {
                    showMessage(
                        "Please enter your password.",
                        "error"
                    );
                    return;
                }

                if (!(await verifyPassword(user, password, users))) {
                    showMessage(
                        "Incorrect username, email, or password. Please try again.",
                        "error"
                    );
                    return;
                }

                if (user.isActive === false) {
                    showMessage(
                        "Your account has been deactivated. Please contact the administrator.",
                        "error"
                    );
                    return;
                }

                if (!StudyFlowStorage.saveSession({
                    userId: user.id,
                    role: user.role,
                    loginAt: new Date().toISOString()
                })) {
                    showMessage(
                        "Unable to start your session. Please try again.",
                        "error"
                    );
                    return;
                }

                showMessage(
                    `Welcome back, ${user.fullName || "Student"}!`,
                    "success"
                );

                loginForm.reset();

                window.setTimeout(
                    () => redirectByRole(user.role),
                    800
                );
            } catch (error) {
                console.error("StudyFlow login error:", error);

                showMessage(
                    error.message || "Unable to sign in. Please try again.",
                    "error"
                );
            } finally {
                isSubmitting = false;
            }
        });
    }

    if (registerForm || loginForm) {
        redirectIfLoggedIn();
    }
});
