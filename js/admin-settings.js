document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const loginPage = "login.html";
    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function"
    ) {
        window.location.replace(loginPage);
        return;
    }

    const session = StudyFlowStorage.getSession();
    let users = StudyFlowStorage.getUsers();
    let admin = Array.isArray(users)
        ? users.find(user =>
            user &&
            String(user.id) === String(session && session.userId) &&
            user.role === "admin" &&
            user.isActive !== false
        )
        : null;

    if (!session || session.role !== "admin" || !admin) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    const get = id => document.getElementById(id);
    const message = get("admin-settings-message");
    const themeDark = get("admin-theme-dark");
    const themeLight = get("admin-theme-light");
    const settingsNavigation = get("admin-settings-navigation");
    const accountName = get("admin-settings-name");
    const accountEmail = get("admin-settings-email");
    const passwordForm = get("admin-password-form");
    const logoutButton = get("admin-logout");

    if (
        !message ||
        !themeDark ||
        !themeLight ||
        !settingsNavigation ||
        !accountName ||
        !accountEmail ||
        !passwordForm
    ) {
        console.error("StudyFlow Admin Settings: Required page elements are missing.");
        return;
    }

    const settingsNavigationItems = Array.from(
        settingsNavigation.querySelectorAll("[data-admin-settings-target]")
    );
    const settingsPanels = Array.from(
        document.querySelectorAll("[data-admin-settings-panel]")
    );

    if (!settingsNavigationItems.length || !settingsPanels.length) {
        console.error("StudyFlow Admin Settings: Settings navigation or panels are missing.");
        return;
    }

function showMessage(text, type) {
        message.textContent = text;
        message.className = `admin-form-message ${type}`;
        message.hidden = false;
    }

function renderAdmin() {
        accountName.textContent = admin.fullName || "Administrator";
        accountEmail.textContent = admin.email || "Not available";

        const sidebarName = get("admin-name");
        const sidebarAvatar = get("admin-avatar");
        const topbarName = get("admin-topbar-name");
        const topbarAvatar = get("admin-topbar-avatar");
        if (sidebarName) sidebarName.textContent = admin.fullName || "Administrator";
        if (topbarName) topbarName.textContent = admin.fullName || "Administrator";
        if (sidebarAvatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(sidebarAvatar, admin);
        } else if (sidebarAvatar) {
            sidebarAvatar.textContent = (admin.fullName || "Administrator")
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part.charAt(0).toUpperCase())
                .join("") || "A";
        }
        if (topbarAvatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(topbarAvatar, admin);
        } else if (topbarAvatar) {
            topbarAvatar.textContent = (admin.fullName || "Administrator")
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part.charAt(0).toUpperCase())
                .join("") || "A";
        }
    }

function showSettingsPanel(target) {
        const selectedPanel = settingsPanels.find(
            panel => panel.dataset.adminSettingsPanel === target
        );
        const selectedNavigationItem = settingsNavigationItems.find(
            item => item.dataset.adminSettingsTarget === target
        );

        if (!selectedPanel || !selectedNavigationItem) {
            console.error(`StudyFlow Admin Settings: Unknown settings category "${target}".`);
            return;
        }

        settingsPanels.forEach(panel => {
            panel.hidden = panel !== selectedPanel;
        });
        settingsNavigationItems.forEach(item => {
            const isSelected = item === selectedNavigationItem;
            item.classList.toggle("active", isSelected);
            if (isSelected) {
                item.setAttribute("aria-current", "page");
            } else {
                item.removeAttribute("aria-current");
            }
        });
    }

    settingsNavigationItems.forEach(item => {
        item.addEventListener("click", () => {
            showSettingsPanel(item.dataset.adminSettingsTarget);
        });
    });

function applyAndSaveTheme(value) {
        if (!["dark", "light"].includes(value)) return;

        if (
            typeof StudyFlowTheme === "undefined" ||
            typeof StudyFlowTheme.apply !== "function" ||
            !StudyFlowTheme.apply(value)
        ) {
            showMessage("The selected theme could not be applied.", "error");
            return;
        }

        try {
            localStorage.setItem("studyflow_theme", value);
            themeDark.checked = value === "dark";
            themeLight.checked = value === "light";
            showMessage(`${value === "dark" ? "Dark" : "Light"} theme saved for this browser.`, "success");
        } catch (error) {
            console.error("StudyFlow Admin Settings: Unable to save theme.", error);
            showMessage("The theme changed, but could not be saved in browser storage.", "error");
        }
    }

function explainPasswordError(reason) {
        const messages = {
            unauthorized: "Your administrator session is no longer valid. Please sign in again.",
            invalid_password: "The new password must contain between 8 and 128 characters.",
            incorrect_password: "The current password is incorrect.",
            account_unavailable: "The administrator account is no longer available.",
            account_changed: "The account changed during this request. Please try again.",
            save_failed: "The password could not be saved. Check browser storage and try again."
        };
        return messages[reason] || "Unable to update the password. Please try again.";
    }

    passwordForm.addEventListener("submit", async event => {
        event.preventDefault();
        const currentPassword = get("admin-current-password");
        const newPassword = get("admin-new-password");
        const confirmPassword = get("admin-confirm-password");

        if (!currentPassword || !newPassword || !confirmPassword) {
            console.error("StudyFlow Admin Settings: Password inputs are missing.");
            return;
        }

        if (
            newPassword.value.length < 8 ||
            newPassword.value.length > 128
        ) {
            showMessage("The new password must contain between 8 and 128 characters.", "error");
            newPassword.focus();
            return;
        }

        if (newPassword.value !== confirmPassword.value) {
            showMessage("The new password and confirmation do not match.", "error");
            confirmPassword.focus();
            return;
        }

        if (newPassword.value === currentPassword.value) {
            showMessage("Choose a new password different from your current password.", "error");
            newPassword.focus();
            return;
        }

        if (
            typeof StudyFlowAuth === "undefined" ||
            typeof StudyFlowAuth.changeAdminPassword !== "function"
        ) {
            showMessage("Secure password updates are unavailable in this browser.", "error");
            return;
        }

        const submitButton = get("admin-password-save");
        if (submitButton) submitButton.disabled = true;

        try {
            const result = await StudyFlowAuth.changeAdminPassword(
                String(admin.id),
                currentPassword.value,
                newPassword.value
            );

            if (!result || result.success !== true) {
                showMessage(
                    explainPasswordError(result && result.reason),
                    "error"
                );
                return;
            }

            passwordForm.reset();
            passwordForm.querySelectorAll("[data-toggle-password]").forEach(button => {
                const input = get(button.dataset.togglePassword);
                if (input) input.type = "password";
                button.textContent = "Show";
                button.setAttribute("aria-pressed", "false");
            });
            showMessage("Your administrator password has been updated.", "success");
        } catch (error) {
            console.error("StudyFlow Admin Settings: Password update failed.", error);
            showMessage(
                error && error.message
                    ? error.message
                    : "Unable to update your password. Please try again.",
                "error"
            );
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });

    passwordForm.querySelectorAll("[data-toggle-password]").forEach(button => {
        button.addEventListener("click", () => {
            const input = get(button.dataset.togglePassword);
            if (!input) return;

            const isVisible = input.type === "text";
            input.type = isVisible ? "password" : "text";
            button.textContent = isVisible ? "Show" : "Hide";
            button.setAttribute("aria-pressed", String(!isVisible));
            button.setAttribute(
                "aria-label",
                `${isVisible ? "Show" : "Hide"} ${input.labels[0]?.textContent || "password"}`
            );
        });
    });

    themeDark.addEventListener("change", () => {
        if (themeDark.checked) applyAndSaveTheme("dark");
    });
    themeLight.addEventListener("change", () => {
        if (themeLight.checked) applyAndSaveTheme("light");
    });

    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;

            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
        });
    }

    window.addEventListener("storage", event => {
        if (event.key !== "studyflow_users") return;
        users = StudyFlowStorage.getUsers();
        const latestAdmin = Array.isArray(users)
            ? users.find(user =>
                user &&
                String(user.id) === String(session.userId) &&
                user.role === "admin" &&
                user.isActive !== false
            )
            : null;

        if (!latestAdmin) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }

        admin = latestAdmin;
        renderAdmin();
    });

    const currentTheme = typeof StudyFlowTheme !== "undefined" &&
        typeof StudyFlowTheme.getCurrentTheme === "function"
        ? StudyFlowTheme.getCurrentTheme()
        : "dark";
    themeDark.checked = currentTheme === "dark";
    themeLight.checked = currentTheme === "light";
    renderAdmin();
    showSettingsPanel("appearance");
});
