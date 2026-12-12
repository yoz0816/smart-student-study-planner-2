document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.getStudentSettings !== "function" ||
        typeof StudyFlowStorage.saveStudentSettings !== "function"
    ) {
        window.location.replace("login.html");
        return;
    }

    const session = StudyFlowStorage.getSession();
    const users = StudyFlowStorage.getUsers();
    const currentUser = session && Array.isArray(users)
        ? users.find(user =>
            user &&
            String(user.id) === String(session.userId) &&
            user.role === "student" &&
            user.isActive !== false
        )
        : null;

    if (!session || !session.userId || !["student", "admin"].includes(session.role)) {
        StudyFlowStorage.clearSession();
        window.location.replace("login.html");
        return;
    }

    if (session.role !== "student") {
        window.location.replace("admin-dashboard.html");
        return;
    }

    if (!currentUser) {
        StudyFlowStorage.clearSession();
        window.location.replace("login.html");
        return;
    }

    const userId = String(currentUser.id);
    const get = id => document.getElementById(id);
    const elements = {
        message: get("settings-message"),
        settingsNavigation: get("settings-navigation"),
        logoutButton: get("logout-button"),
        menuToggle: get("menu-toggle"),
        sidebar: get("sidebar"),
        sidebarOverlay: get("sidebar-overlay"),
        themeToggle: get("themeToggle"),
        darkTheme: get("theme-dark"),
        lightTheme: get("theme-light"),
        notificationsEnabled: get("notifications-enabled"),
        notificationsReminders: get("notifications-reminders"),
        notificationsTasks: get("notifications-tasks"),
        notificationsSchedule: get("notifications-schedule"),
        notificationsCourses: get("notifications-courses"),
        studyForm: get("study-preferences-form"),
        sessionMinutes: get("session-minutes"),
        shortBreakMinutes: get("short-break-minutes"),
        longBreakMinutes: get("long-break-minutes"),
        weeklyGoalHours: get("weekly-goal-hours"),
        resetPreferencesButton: get("reset-preferences-button"),
        passwordForm: get("password-form"),
        currentPassword: get("current-password"),
        newPassword: get("new-password"),
        confirmPassword: get("confirm-password")
    };

    const requiredElements = [
        elements.message,
        elements.settingsNavigation,
        elements.logoutButton,
        elements.menuToggle,
        elements.sidebar,
        elements.sidebarOverlay,
        elements.themeToggle,
        elements.darkTheme,
        elements.lightTheme,
        elements.notificationsEnabled,
        elements.notificationsReminders,
        elements.notificationsTasks,
        elements.notificationsSchedule,
        elements.notificationsCourses,
        elements.studyForm,
        elements.sessionMinutes,
        elements.shortBreakMinutes,
        elements.longBreakMinutes,
        elements.weeklyGoalHours,
        elements.resetPreferencesButton,
        elements.passwordForm,
        elements.currentPassword,
        elements.newPassword,
        elements.confirmPassword
    ];

    if (requiredElements.some(element => !element)) {
        console.error("StudyFlow Settings: Required page elements are missing.");
        return;
    }

    const settingsNavigationItems = Array.from(
        elements.settingsNavigation.querySelectorAll("[data-settings-target]")
    );
    const settingsPanels = Array.from(
        document.querySelectorAll("[data-settings-panel]")
    );

    if (!settingsNavigationItems.length || !settingsPanels.length) {
        console.error("StudyFlow Settings: Settings navigation or panels are missing.");
        return;
    }

    const defaultSettings = () => ({
        appearance: { theme: "dark" },
        notifications: {
            enabled: true,
            reminders: true,
            taskDeadlines: true,
            studySchedule: true,
            courseUpdates: true
        },
        study: {
            sessionMinutes: 25,
            shortBreakMinutes: 5,
            longBreakMinutes: 15,
            weeklyGoalHours: 10
        }
    });

function objectOrEmpty(value) {
        return value &&
            typeof value === "object" &&
            !Array.isArray(value)
            ? value
            : {};
    }

function readInteger(value, fallback, minimum, maximum) {
        return Number.isInteger(value) && value >= minimum && value <= maximum
            ? value
            : fallback;
    }

function normalizeSettings(value) {
        const source = objectOrEmpty(value);
        const appearance = objectOrEmpty(source.appearance);
        const notifications = objectOrEmpty(source.notifications);
        const study = objectOrEmpty(source.study);
        const defaults = defaultSettings();

        return {
            ...source,
            appearance: {
                ...appearance,
                theme: appearance.theme === "light" ? "light" : "dark"
            },
            notifications: {
                ...notifications,
                enabled: typeof notifications.enabled === "boolean"
                    ? notifications.enabled
                    : defaults.notifications.enabled,
                reminders: typeof notifications.reminders === "boolean"
                    ? notifications.reminders
                    : defaults.notifications.reminders,
                taskDeadlines: typeof notifications.taskDeadlines === "boolean"
                    ? notifications.taskDeadlines
                    : defaults.notifications.taskDeadlines,
                studySchedule: typeof notifications.studySchedule === "boolean"
                    ? notifications.studySchedule
                    : defaults.notifications.studySchedule,
                courseUpdates: typeof notifications.courseUpdates === "boolean"
                    ? notifications.courseUpdates
                    : defaults.notifications.courseUpdates
            },
            study: {
                ...study,
                sessionMinutes: readInteger(
                    study.sessionMinutes,
                    defaults.study.sessionMinutes,
                    5,
                    120
                ),
                shortBreakMinutes: readInteger(
                    study.shortBreakMinutes,
                    defaults.study.shortBreakMinutes,
                    1,
                    30
                ),
                longBreakMinutes: readInteger(
                    study.longBreakMinutes,
                    defaults.study.longBreakMinutes,
                    5,
                    60
                ),
                weeklyGoalHours:
                    typeof study.weeklyGoalHours === "number" &&
                    Number.isFinite(study.weeklyGoalHours) &&
                    study.weeklyGoalHours >= 1 &&
                    study.weeklyGoalHours <= 80 &&
                    study.weeklyGoalHours * 2 % 1 === 0
                        ? study.weeklyGoalHours
                        : defaults.study.weeklyGoalHours
            }
        };
    }

    let preferences = normalizeSettings(
        StudyFlowStorage.getStudentSettings(userId)
    );

function displayValue(value) {
        return typeof value === "string" && value.trim()
            ? value.trim()
            : "Not added";
    }

function showMessage(text, type) {
        elements.message.textContent = text;
        elements.message.className = `settings-message ${type}`;
        elements.message.hidden = false;
    }

function savePreferences(nextPreferences, message) {
        if (!StudyFlowStorage.saveStudentSettings(userId, nextPreferences)) {
            showMessage(
                "Your settings could not be saved. Check your browser storage and try again.",
                "error"
            );
            return false;
        }

        preferences = normalizeSettings(nextPreferences);
        if (message) showMessage(message, "success");
        return true;
    }

function renderNotifications() {
        const values = preferences.notifications;
        elements.notificationsEnabled.checked = values.enabled;
        elements.notificationsReminders.checked = values.reminders;
        elements.notificationsTasks.checked = values.taskDeadlines;
        elements.notificationsSchedule.checked = values.studySchedule;
        elements.notificationsCourses.checked = values.courseUpdates;

        [
            elements.notificationsReminders,
            elements.notificationsTasks,
            elements.notificationsSchedule,
            elements.notificationsCourses
        ].forEach(control => {
            control.disabled = !values.enabled;
        });
    }

function renderPreferences() {
        elements.darkTheme.checked = preferences.appearance.theme === "dark";
        elements.lightTheme.checked = preferences.appearance.theme === "light";
        renderNotifications();

        elements.sessionMinutes.value = preferences.study.sessionMinutes;
        elements.shortBreakMinutes.value = preferences.study.shortBreakMinutes;
        elements.longBreakMinutes.value = preferences.study.longBreakMinutes;
        elements.weeklyGoalHours.value = preferences.study.weeklyGoalHours;

        get("account-name").textContent = displayValue(currentUser.fullName);
        get("account-email").textContent = displayValue(currentUser.email);
        get("account-student-id").textContent = displayValue(currentUser.studentId);
        get("account-department").textContent = displayValue(currentUser.department);
        get("account-year").textContent = displayValue(currentUser.academicYear);
        get("profile-name").textContent = currentUser.fullName || "Student";
        StudyFlowStorage.renderProfileAvatar(get("profile-avatar"), currentUser);
    }

function showSettingsPanel(target) {
        const selectedPanel = settingsPanels.find(
            panel => panel.dataset.settingsPanel === target
        );
        const selectedNavigationItem = settingsNavigationItems.find(
            item => item.dataset.settingsTarget === target
        );

        if (!selectedPanel || !selectedNavigationItem) {
            console.error(`StudyFlow Settings: Unknown settings category "${target}".`);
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
            showSettingsPanel(item.dataset.settingsTarget);
        });
    });

function saveNotifications() {
        const nextPreferences = {
            ...preferences,
            notifications: {
                enabled: elements.notificationsEnabled.checked,
                reminders: elements.notificationsReminders.checked,
                taskDeadlines: elements.notificationsTasks.checked,
                studySchedule: elements.notificationsSchedule.checked,
                courseUpdates: elements.notificationsCourses.checked
            }
        };

        savePreferences(nextPreferences, "Notification preferences saved.");
        renderNotifications();
    }

function getStudyValues() {
        return {
            sessionMinutes: elements.sessionMinutes.valueAsNumber,
            shortBreakMinutes: elements.shortBreakMinutes.valueAsNumber,
            longBreakMinutes: elements.longBreakMinutes.valueAsNumber,
            weeklyGoalHours: elements.weeklyGoalHours.valueAsNumber
        };
    }

    elements.darkTheme.addEventListener("change", () => {
        if (!elements.darkTheme.checked) return;

        const previousTheme = preferences.appearance.theme;
        StudyFlowTheme.apply("dark");
        const nextPreferences = {
            ...preferences,
            appearance: { ...preferences.appearance, theme: "dark" }
        };

        if (!savePreferences(nextPreferences, "Dark mode saved.")) {
            StudyFlowTheme.apply(previousTheme);
            renderPreferences();
        }
    });

    elements.lightTheme.addEventListener("change", () => {
        if (!elements.lightTheme.checked) return;

        const previousTheme = preferences.appearance.theme;
        StudyFlowTheme.apply("light");
        const nextPreferences = {
            ...preferences,
            appearance: { ...preferences.appearance, theme: "light" }
        };

        if (!savePreferences(nextPreferences, "Light mode saved.")) {
            StudyFlowTheme.apply(previousTheme);
            renderPreferences();
        }
    });

    [
        elements.notificationsEnabled,
        elements.notificationsReminders,
        elements.notificationsTasks,
        elements.notificationsSchedule,
        elements.notificationsCourses
    ].forEach(control => {
        control.addEventListener("change", saveNotifications);
    });

    elements.studyForm.addEventListener("submit", event => {
        event.preventDefault();

        const fields = [
            elements.sessionMinutes,
            elements.shortBreakMinutes,
            elements.longBreakMinutes,
            elements.weeklyGoalHours
        ];
        const invalidField = fields.find(field => !field.checkValidity());

        if (invalidField) {
            showMessage("Enter values within the ranges shown for each study preference.", "error");
            invalidField.focus();
            invalidField.reportValidity();
            return;
        }

        const nextPreferences = {
            ...preferences,
            study: getStudyValues()
        };

        savePreferences(nextPreferences, "Study preferences saved.");
    });

    elements.resetPreferencesButton.addEventListener("click", () => {
        if (!window.confirm("Reset appearance, notification, and study preferences to their defaults?")) {
            return;
        }

        const defaults = defaultSettings();

        if (savePreferences(defaults, "Preferences reset to their defaults.")) {
            StudyFlowTheme.apply(defaults.appearance.theme);
            renderPreferences();
        }
    });

    elements.passwordForm.addEventListener("submit", async event => {
        event.preventDefault();
        elements.message.hidden = true;

        const currentPassword = elements.currentPassword.value;
        const newPassword = elements.newPassword.value;
        const confirmPassword = elements.confirmPassword.value;

        if (!currentPassword) {
            showMessage("Enter your current password.", "error");
            elements.currentPassword.focus();
            return;
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            showMessage("Your new password must be between 8 and 128 characters.", "error");
            elements.newPassword.focus();
            return;
        }

        if (newPassword !== confirmPassword) {
            showMessage("The new password and confirmation do not match.", "error");
            elements.confirmPassword.focus();
            return;
        }

        if (newPassword === currentPassword) {
            showMessage("Choose a new password that differs from your current password.", "error");
            elements.newPassword.focus();
            return;
        }

        if (
            typeof StudyFlowAuth === "undefined" ||
            typeof StudyFlowAuth.changeStudentPassword !== "function"
        ) {
            showMessage("Secure password updates are unavailable on this page.", "error");
            return;
        }

        const submitButton = elements.passwordForm.querySelector(
            'button[type="submit"]'
        );
        submitButton.disabled = true;

        try {
            const result = await StudyFlowAuth.changeStudentPassword(
                userId,
                currentPassword,
                newPassword
            );

            if (!result.success) {
                const errorMessages = {
                    incorrect_password: "Your current password is incorrect.",
                    unauthorized: "Your student session is no longer valid. Please sign in again.",
                    account_unavailable: "Your student account could not be found.",
                    account_changed: "Your account changed while updating the password. Please try again.",
                    invalid_password: "Your new password must be between 8 and 128 characters.",
                    save_failed: "Your new password could not be saved. Please try again."
                };
                showMessage(
                    errorMessages[result.reason] || "Your password could not be updated.",
                    "error"
                );
                return;
            }

            elements.passwordForm.reset();
            document.querySelectorAll("[data-password-toggle]").forEach(button => {
                const input = get(button.dataset.passwordToggle);
                const image = button.querySelector("img");
                input.type = "password";
                button.setAttribute("aria-pressed", "false");
                button.setAttribute(
                    "aria-label",
                    `Show ${input.id === "current-password" ? "current" : input.id === "new-password" ? "new" : "confirmation"} password`
                );
                image.src = "../assets/icons/eye.svg";
            });
            showMessage("Your password has been updated.", "success");
        } catch (error) {
            console.error("StudyFlow Settings: password update failed.", error);
            showMessage(
                error instanceof Error
                    ? error.message
                    : "Your password could not be updated. Please try again.",
                "error"
            );
        } finally {
            submitButton.disabled = false;
        }
    });

    document.querySelectorAll("[data-password-toggle]").forEach(button => {
        button.addEventListener("click", () => {
            const input = get(button.dataset.passwordToggle);
            const image = button.querySelector("img");
            const isVisible = input.type === "text";
            input.type = isVisible ? "password" : "text";
            button.setAttribute("aria-pressed", String(!isVisible));
            button.setAttribute(
                "aria-label",
                `${isVisible ? "Show" : "Hide"} ${input.id === "current-password" ? "current" : input.id === "new-password" ? "new" : "confirmation"} password`
            );
            image.src = isVisible
                ? "../assets/icons/eye.svg"
                : "../assets/icons/eye-off.svg";
        });
    });

    elements.themeToggle.addEventListener("click", () => {
        const theme = StudyFlowTheme.getCurrentTheme();
        preferences = {
            ...preferences,
            appearance: { ...preferences.appearance, theme }
        };
        renderPreferences();
        showSettingsPanel("appearance");
    });

    const settingsKey = StudyFlowStorage.getStudentSettingsKey(userId);
    window.addEventListener("storage", event => {
        if (event.key !== settingsKey && event.key !== null) return;

        preferences = normalizeSettings(
            StudyFlowStorage.getStudentSettings(userId)
        );
        renderPreferences();
    });

    if (elements.logoutButton) {
        elements.logoutButton.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;
            StudyFlowStorage.clearSession();
            window.location.href = "login.html";
        });
    }

function closeSidebar() {
        elements.sidebar.classList.remove("sidebar-open");
        elements.sidebarOverlay.classList.remove("overlay-visible");
        elements.menuToggle.setAttribute("aria-expanded", "false");
    }

    elements.menuToggle.addEventListener("click", () => {
        const isOpen = elements.sidebar.classList.toggle("sidebar-open");
        elements.sidebarOverlay.classList.toggle("overlay-visible", isOpen);
        elements.menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    elements.sidebarOverlay.addEventListener("click", closeSidebar);
    elements.sidebar.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    renderPreferences();
});
