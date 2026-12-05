const StudyFlowStorage = (() => {
    "use strict";

    const KEYS = {
        USERS: "studyflow_users",
        SESSION: "studyflow_session"
    };

    function get(key, fallback = null) {
        try {
            const data = localStorage.getItem(key);

            if (data === null) {
                return fallback;
            }

            return JSON.parse(data);
        } catch (error) {
            console.error("Storage read error:", error);
            return fallback;
        }
    }

    function set(key, value) {
        try {
            const data = JSON.stringify(value);

            if (data === undefined) {
                return false;
            }

            localStorage.setItem(key, data);
            return true;
        } catch (error) {
            console.error("Storage save error:", error);
            return false;
        }
    }

    function remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error("Storage removal error:", error);
            return false;
        }
    }

    function getUsers() {
        const users = get(KEYS.USERS, []);

        return Array.isArray(users) ? users : [];
    }

    function saveUsers(users) {
        if (!Array.isArray(users)) {
            console.error("Invalid users data.");
            return false;
        }

        return set(KEYS.USERS, users);
    }

    function getSession() {
        return get(KEYS.SESSION, null);
    }

    function saveSession(session) {
        if (
            !session ||
            typeof session.userId !== "string" ||
            !["student", "admin"].includes(session.role)
        ) {
            console.error("Invalid session data.");
            return false;
        }

        return set(KEYS.SESSION, session);
    }

    function clearSession() {
        return remove(KEYS.SESSION);
    }

    return {
        get,
        set,
        remove,
        getUsers,
        saveUsers,
        getSession,
        saveSession,
        clearSession
    };

})();


document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const CHECK_INTERVAL = 15000;
    const REMINDERS_KEY = "studyflow_reminders";

    const USERS_KEY = "studyflow_users";
    const SESSION_KEY = "studyflow_session";

    let redirectingToLogin = false;

    function isProtectedPage() {
        const currentPage = window.location.pathname
            .split("/")
            .pop()
            .toLowerCase();

        return !["login.html", "register.html"].includes(currentPage);
    }

    function redirectToLogin() {
        if (redirectingToLogin) return;

        redirectingToLogin = true;

        StudyFlowStorage.clearSession();

        const loginPage = window.location.pathname.includes("/pages/")
            ? "login.html"
            : "pages/login.html";

        window.location.replace(loginPage);
    }

    function enforceActiveSession() {
        if (!isProtectedPage() || redirectingToLogin) {
            return true;
        }

        const session = StudyFlowStorage.getSession();

        if (
            !session ||
            typeof session.userId !== "string" ||
            !["student", "admin"].includes(session.role)
        ) {
            redirectToLogin();
            return false;
        }

        const user = StudyFlowStorage.getUsers().find(account =>
            account &&
            account.id !== undefined &&
            String(account.id) === String(session.userId) &&
            account.role === session.role
        );

        if (!user || user.isActive === false) {
            console.warn(
                "StudyFlow: account is inactive or no longer exists. Ending session."
            );

            redirectToLogin();
            return false;
        }

        return true;
    }

    function getActiveStudentSession() {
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

        return user ? { session, user } : null;
    }

    function parseReminderDateTime(reminder) {
        if (
            !reminder ||
            typeof reminder.date !== "string" ||
            typeof reminder.time !== "string"
        ) {
            return null;
        }

        const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reminder.date);
        const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(reminder.time);

        if (!dateMatch || !timeMatch) return null;

        const [, year, month, day] = dateMatch.map(Number);
        const [, hours, minutes] = timeMatch.map(Number);

        const date = new Date(
            year,
            month - 1,
            day,
            hours,
            minutes,
            0,
            0
        );

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }

        return date;
    }

    function checkStudentReminders() {
        if (
            !window.isSecureContext ||
            !("Notification" in window) ||
            Notification.permission !== "granted"
        ) {
            return;
        }

        const active = getActiveStudentSession();

        if (!active) return;

        const userId = String(active.user.id);
        const reminders = StudyFlowStorage.get(REMINDERS_KEY, []);

        if (!Array.isArray(reminders)) return;

        const historyKey =
            `studyflow_notified_reminders_${encodeURIComponent(userId)}`;

        const history = StudyFlowStorage.get(historyKey, {});

        const notified =
            history && typeof history === "object" && !Array.isArray(history)
                ? history
                : {};

        const now = Date.now();
        let changed = false;

        reminders.forEach(reminder => {
            if (
                !reminder ||
                String(reminder.userId) !== userId ||
                String(reminder.status || "").toLowerCase() === "completed"
            ) {
                return;
            }

            const dueDate = parseReminderDateTime(reminder);

            if (!dueDate) return;

            const dueTime = dueDate.getTime();

            if (
                dueTime > now ||
                now - dueTime > 24 * 60 * 60 * 1000
            ) {
                return;
            }

            const fingerprint = dueDate.toISOString();
            const reminderId = String(reminder.id || "");

            if (
                !reminderId ||
                notified[reminderId] === fingerprint
            ) {
                return;
            }

            try {
                const notification = new Notification(
                    `StudyFlow reminder: ${reminder.title || "Study reminder"}`,
                    {
                        body: reminder.description ||
                            `${reminder.category || reminder.type || "Reminder"} — ${reminder.date} at ${reminder.time}`,
                        tag: `studyflow-reminder-${reminderId}`,
                        timestamp: dueTime
                    }
                );

                notification.onclick = () => {
                    window.focus();
                    notification.close();

                    if (
                        !window.location.pathname.endsWith("/reminders.html")
                    ) {
                        const remindersPage =
                            window.location.pathname.includes("/pages/")
                                ? "reminders.html"
                                : "pages/reminders.html";

                        window.location.href = remindersPage;
                    }
                };

                notified[reminderId] = fingerprint;
                changed = true;

            } catch (error) {
                console.error(
                    "StudyFlow: unable to display reminder notification.",
                    error
                );
            }
        });

        if (
            changed &&
            !StudyFlowStorage.set(historyKey, notified)
        ) {
            console.error(
                "StudyFlow: unable to save reminder notification history."
            );
        }
    }
    enforceActiveSession();

    if (!redirectingToLogin) {
        checkStudentReminders();
    }
    const monitorInterval = window.setInterval(() => {
        if (!enforceActiveSession()) {
            return;
        }

        checkStudentReminders();

    }, CHECK_INTERVAL);

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            if (enforceActiveSession()) {
                checkStudentReminders();
            }
        }
    });

    window.addEventListener("storage", event => {
        if (
            event.key === USERS_KEY ||
            event.key === SESSION_KEY ||
            event.key === null
        ) {
            enforceActiveSession();
        }

        if (
            event.key === REMINDERS_KEY ||
            event.key === SESSION_KEY ||
            event.key === USERS_KEY ||
            event.key === null
        ) {
            if (!redirectingToLogin) {
                checkStudentReminders();
            }
        }
    });

    window.addEventListener("beforeunload", () => {
        window.clearInterval(monitorInterval);
    });

});
