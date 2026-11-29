(() => {
    "use strict";

    const STORAGE_KEY = "studyflow_theme";
    const root = document.documentElement;


    const getSavedTheme = () => {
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
        if (event.key !== STORAGE_KEY) {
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
