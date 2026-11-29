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
