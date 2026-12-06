document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const registerForm = document.getElementById("register-form");
    const loginForm = document.getElementById("login-form");
    const message = document.getElementById("auth-message");

    if (typeof StudyFlowStorage === "undefined") {
        console.error("StudyFlowStorage is not available.");
        return;
    }

    const PBKDF2_ITERATIONS = 120000;
    const ADMIN_CONFIG_PATH = "../config/admin-config.json";

    let adminConfigPromise = null;
    let isSubmitting = false;

function showMessage(text, type) {
        if (!message) return;

        message.textContent = text;
        message.className = `auth-message ${type}`;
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

        const password = window.prompt(
            "First-time administrator setup\n\nCreate an administrator password (at least 8 characters):"
        );

        if (password === null) {
            return null;
        }

        if (password.length < 8) {
            throw new Error(
                "The administrator password must contain at least 8 characters."
            );
        }

        const confirmation = window.prompt(
            "Confirm your new administrator password:"
        );

        if (confirmation === null) {
            return null;
        }

        if (password !== confirmation) {
            throw new Error("The administrator passwords do not match.");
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

                if (password.length < 8) {
                    showMessage(
                        "Password must contain at least 8 characters.",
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

                if (!user || !(await verifyPassword(user, password, users))) {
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
