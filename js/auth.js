document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const registerForm = document.getElementById("register-form");
    const loginForm = document.getElementById("login-form");
    const message = document.getElementById("auth-message");

    if (typeof StudyFlowStorage === "undefined") {
        console.error("StudyFlowStorage is not available.");
        return;
    }

    function isValidUser(user) {
        return (
            user !== null &&
            typeof user === "object" &&
            !Array.isArray(user) &&
            typeof user.id === "string" &&
            user.id.trim() !== "" &&
            typeof user.email === "string" &&
            user.email.trim() !== "" &&
            typeof user.password === "string" &&
            ["student", "admin"].includes(user.role) &&
            typeof user.isActive === "boolean"
        );
    }

    function getUsers() {
        return StudyFlowStorage.getUsers().filter(isValidUser);
    }

    function saveUsers(users) {
        return StudyFlowStorage.saveUsers(users);
    }

    function createDefaultAdmin() {
        const users = getUsers();

        const adminAccount = {
            id: "studyflow-admin",
            username: "admin",
            fullName: "Administrator",
            email: "admin@studyflow.local",
            password: "admin1234",
            role: "admin",
            isActive: true,
            createdAt: new Date().toISOString()
        };

        const existingAccount = users.find(user =>
            user.id === adminAccount.id ||
            user.username === adminAccount.username ||
            user.email.toLowerCase() === adminAccount.email
        );

        if (existingAccount) {
            if (existingAccount.role === "admin") {
                return;
            }

            console.error(
                "Default administrator credentials conflict with an existing account."
            );
            return;
        }

        users.push(adminAccount);

        if (!saveUsers(users)) {
            console.error(
                "Unable to create the default administrator account."
            );
        }
    }

    if (loginForm) {
        createDefaultAdmin();
    }

    function showMessage(text, type) {
        if (!message) {
            return;
        }

        message.textContent = text;
        message.className = `auth-message ${type}`;
    }

    function findUserById(userId) {
        return getUsers().find(user => user.id === userId);
    }

    function redirectByRole(role) {
        if (role === "admin") {
            window.location.href = "admin-dashboard.html";
            return;
        }

        if (role === "student") {
            window.location.href = "dashboard.html";
        }
    }

    function redirectIfLoggedIn() {
        const session = StudyFlowStorage.getSession();

        if (!session) {
            return;
        }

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
        registerForm.addEventListener("submit", event => {
            event.preventDefault();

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

            const existingUser = users.find(user =>
                user.email.toLowerCase() === email
            );

            if (existingUser) {
                showMessage(
                    "An account with this email already exists.",
                    "error"
                );
                return;
            }

            const newUser = {
                id: `student-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
                fullName,
                email,
                password,
                role: "student",
                isActive: true,
                createdAt: new Date().toISOString()
            };

            users.push(newUser);

            if (!saveUsers(users)) {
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

            setTimeout(() => {
                redirectByRole(newUser.role);
            }, 800);
        });
    }
    if (loginForm) {
        loginForm.addEventListener("submit", event => {
            event.preventDefault();

            const identifier = document
                .getElementById("login-email")
                .value.trim()
                .toLowerCase();

            const password = document
                .getElementById("login-password")
                .value;

            const users = getUsers();

            const user = users.find(account => {
                const email = account.email.toLowerCase();

                const username = typeof account.username === "string"
                    ? account.username.toLowerCase()
                    : "";

                return (
                    (email === identifier || username === identifier) &&
                    account.password === password
                );
            });

            if (!user) {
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

            const sessionSaved = StudyFlowStorage.saveSession({
                userId: user.id,
                role: user.role,
                loginAt: new Date().toISOString()
            });

            if (!sessionSaved) {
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

            setTimeout(() => {
                redirectByRole(user.role);
            }, 800);
        });
    }

    if (registerForm || loginForm) {
        redirectIfLoggedIn();
    }
});
