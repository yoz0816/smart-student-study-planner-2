(() => {
    "use strict";

    const STORAGE_KEY = "studyflow_theme";
    const root = document.documentElement;

    function getStudentUserId() {
        if (
            typeof StudyFlowStorage === "undefined" ||
            typeof StudyFlowStorage.getSession !== "function" ||
            typeof StudyFlowStorage.getUsers !== "function" ||
            typeof StudyFlowStorage.getStudentSettingsKey !== "function"
        ) {
            return null;
        }

        const session = StudyFlowStorage.getSession();

        if (!session || session.role !== "student" || !session.userId) {
            return null;
        }

        const user = StudyFlowStorage.getUsers().find(account =>
            account &&
            String(account.id) === String(session.userId) &&
            account.role === "student" &&
            account.isActive !== false
        );

        return user ? String(user.id) : null;
    }

    const studentUserId = getStudentUserId();
    const studentSettingsKey = studentUserId
        ? StudyFlowStorage.getStudentSettingsKey(studentUserId)
        : null;
    const themeStorageKey = studentSettingsKey || STORAGE_KEY;

    const getSavedTheme = () => {
        if (studentUserId) {
            const settings = StudyFlowStorage.getStudentSettings(studentUserId);
            const saved = settings.appearance && settings.appearance.theme;

            return saved === "dark" || saved === "light"
                ? saved
                : null;
        }

        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (saved === "dark" || saved === "light") {
                return saved;
            }
        } catch (error) {
            console.warn(
                "StudyFlow: Theme storage is unavailable."
            );
        }

        return null;
    };

    const saveTheme = theme => {
        if (studentUserId) {
            const settings = StudyFlowStorage.getStudentSettings(studentUserId);
            const appearance =
                settings.appearance &&
                typeof settings.appearance === "object" &&
                !Array.isArray(settings.appearance)
                    ? settings.appearance
                    : {};

            return StudyFlowStorage.saveStudentSettings(studentUserId, {
                ...settings,
                appearance: {
                    ...appearance,
                    theme
                }
            });
        }

        try {
            localStorage.setItem(STORAGE_KEY, theme);
            return true;
        } catch (error) {
            console.warn(
                "StudyFlow: Unable to save theme preference."
            );
            return false;
        }
    };


    const applyTheme = theme => {
        if (!["dark", "light"].includes(theme)) {
            return;
        }

        root.setAttribute("data-theme", theme);

        const button = document.getElementById("themeToggle");

        if (button) {
            const isDark = theme === "dark";

            const label = isDark
                ? "Switch to light theme"
                : "Switch to dark theme";

            button.setAttribute("aria-label", label);
            button.setAttribute("title", label);
            button.setAttribute("aria-pressed", String(!isDark));
        }

        const themeColor = document.querySelector(
            'meta[name="theme-color"]'
        );

        if (themeColor) {
            themeColor.setAttribute(
                "content",
                theme === "dark" ? "#080D18" : "#F5F7FC"
            );
        }
    };

    window.StudyFlowTheme = {
        getCurrentTheme: () => root.getAttribute("data-theme") || "dark",
        apply: theme => {
            if (theme !== "dark" && theme !== "light") {
                return false;
            }

            applyTheme(theme);
            return true;
        }
    };

    const initialTheme = getSavedTheme() || "dark";

    applyTheme(initialTheme);


    document.addEventListener("DOMContentLoaded", () => {
        const button = document.getElementById("themeToggle");

        if (!button) {
            return;
        }

        if (button.dataset.themeInitialized === "true") {
            return;
        }

        button.dataset.themeInitialized = "true";

        button.addEventListener("click", () => {
            const currentTheme = root.getAttribute("data-theme");

            const nextTheme = currentTheme === "dark"
                ? "light"
                : "dark";

            applyTheme(nextTheme);
            saveTheme(nextTheme);
        });

        applyTheme(root.getAttribute("data-theme") || "dark");
    });


    window.addEventListener("storage", event => {
        if (studentSettingsKey && event.key === studentSettingsKey) {
            applyTheme(getSavedTheme() || "dark");
            return;
        }

        if (event.key !== themeStorageKey) {
            return;
        }

        const newTheme = event.newValue;

        if (newTheme === "dark" || newTheme === "light") {
            applyTheme(newTheme);
        } else if (newTheme === null) {
            applyTheme("dark");
        }
    });

})();
