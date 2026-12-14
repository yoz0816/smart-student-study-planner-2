document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function"
    ) {
        window.location.replace("login.html");
        return;
    }

    const session = StudyFlowStorage.getSession();
    const users = StudyFlowStorage.getUsers();
    const user = session && Array.isArray(users)
        ? users.find(account =>
            account &&
            String(account.id) === String(session.userId) &&
            account.role === "student" &&
            account.isActive !== false
        )
        : null;

    if (!session || session.role !== "student" || !user) {
        StudyFlowStorage.clearSession();
        window.location.replace("login.html");
        return;
    }

    const USER_ID = String(user.id);
    const NOTIFICATIONS_KEY = "studyflow_notifications";
    const POLL_INTERVAL = 15000;
    const MAX_UPCOMING_MS = 24 * 60 * 60 * 1000;
    const allowedPages = new Set([
        "tasks.html",
        "schedule.html",
        "courses.html",
        "notifications.html"
    ]);
    const categoryLabels = {
        assignment: "Assignment deadline",
        overdue: "Overdue activity",
        session: "Study session",
        completed: "Task completed",
        schedule: "Schedule update",
        course: "Course update",
        reminder: "Reminder"
    };
    const categoryIcons = {
        assignment: "calendar.svg",
        overdue: "clock.svg",
        session: "book-open.svg",
        completed: "check-circle.svg",
        schedule: "calendar.svg",
        course: "book-open.svg",
        reminder: "bell.svg"
    };
    const list = document.getElementById("notification-list");
    const isPage = Boolean(list);
    const state = {
        filter: "all",
        interval: null
    };

function getNotifications() {
        const values = StudyFlowStorage.get(NOTIFICATIONS_KEY, []);
        return Array.isArray(values)
            ? values.filter(item =>
                item &&
                typeof item === "object" &&
                String(item.userId) === USER_ID &&
                !item.deletedAt
            )
            : [];
    }

function getAllNotifications() {
        const values = StudyFlowStorage.get(NOTIFICATIONS_KEY, []);
        return Array.isArray(values) ? values : [];
    }

function getUnreadCount() {
        return getNotifications().filter(item => item.isRead !== true).length;
    }

function updateBadges() {
        const unread = getUnreadCount();
        document.querySelectorAll("[data-unread-badge]").forEach(badge => {
            badge.textContent = unread > 99 ? "99+" : String(unread);
            badge.hidden = unread === 0;
            badge.setAttribute("aria-label", `${unread} unread notifications`);
        });
    }

function localDateTime(dateValue, timeValue = "23:59") {
        if (
            typeof dateValue !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ||
            typeof timeValue !== "string" ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeValue)
        ) {
            return null;
        }

        const [year, month, day] = dateValue.split("-").map(Number);
        const [hours, minutes] = timeValue.split(":").map(Number);
        const date = new Date(year, month - 1, day, hours, minutes, 0, 0);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
            ? date
            : null;
    }

function localToday() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

function makeId(type, relatedId, eventKey) {
        return `auto-${encodeURIComponent(
            `${USER_ID}|${type}|${relatedId}|${eventKey}`
        )}`;
    }

function makeNotification(type, title, message, relatedId, relatedPage, eventKey) {
        return {
            id: makeId(type, relatedId, eventKey),
            userId: USER_ID,
            title,
            message,
            type,
            relatedId: String(relatedId),
            relatedPage,
            isRead: false,
            createdAt: new Date().toISOString()
        };
    }

function generateNotifications() {
        const now = Date.now();
        const generated = [];
        const tasks = StudyFlowStorage.get("studyflow_tasks", []);
        const sessions = StudyFlowStorage.get("studyflow_schedule", []);
        const reminders = StudyFlowStorage.get("studyflow_reminders", []);
        const courses = StudyFlowStorage.get("studyflow_courses", []);

        if (Array.isArray(tasks)) {
            tasks.forEach(task => {
                if (!task || String(task.userId) !== USER_ID || task.id == null) return;
                const title = String(task.title || "Study task");
                const completed = String(task.status || "").toLowerCase() === "completed";

                if (completed) {
                    generated.push(makeNotification(
                        "completed",
                        "Task completed",
                        `You completed “${title}”.`,
                        task.id,
                        "tasks.html",
                        task.completedAt || task.updatedAt || "completed"
                    ));
                    return;
                }

                const deadline = localDateTime(task.dueDate);
                if (!deadline) return;

                const dayKey = String(task.dueDate);
                if (!completed && dayKey < localToday()) {
                    generated.push(makeNotification(
                        "overdue",
                        "Task overdue",
                        `“${title}” is past its due date.`,
                        task.id,
                        "tasks.html",
                        dayKey
                    ));
                } else if (
                    !completed &&
                    deadline.getTime() >= now &&
                    deadline.getTime() - now <= MAX_UPCOMING_MS
                ) {
                    generated.push(makeNotification(
                        "assignment",
                        "Assignment due soon",
                        `“${title}” is due ${dayKey === localToday() ? "today" : "tomorrow"}.`,
                        task.id,
                        "tasks.html",
                        dayKey
                    ));
                }
            });
        }

        if (Array.isArray(sessions)) {
            sessions.forEach(studySession => {
                if (
                    !studySession ||
                    String(studySession.userId) !== USER_ID ||
                    studySession.id == null ||
                    String(studySession.status || "").toLowerCase() !== "planned"
                ) {
                    return;
                }

                const sessionTitle = String(studySession.topic || "Study session");
                const end = localDateTime(studySession.date, studySession.endTime);
                if (end && end.getTime() < now) {
                    generated.push(makeNotification(
                        "overdue",
                        "Study session overdue",
                        `“${sessionTitle}” has passed its scheduled end time.`,
                        studySession.id,
                        "schedule.html",
                        `${studySession.date}|${studySession.endTime}`
                    ));
                    return;
                }

                const start = localDateTime(studySession.date, studySession.startTime);
                if (!start || start.getTime() < now) return;

                const eventTime = start.toISOString();

                if (start.getTime() - now <= MAX_UPCOMING_MS) {
                    generated.push(makeNotification(
                        "session",
                        "Study session coming up",
                        `“${sessionTitle}” starts ${start.toLocaleString()}.`,
                        studySession.id,
                        "schedule.html",
                        eventTime
                    ));
                }

                const changedAt = studySession.updatedAt || studySession.createdAt;
                const changedTime = changedAt ? new Date(changedAt).getTime() : NaN;
                if (
                    Number.isFinite(changedTime) &&
                    now - changedTime >= 0 &&
                    now - changedTime <= MAX_UPCOMING_MS
                ) {
                    generated.push(makeNotification(
                        "schedule",
                        "Schedule updated",
                        `Your upcoming session “${sessionTitle}” was added or changed.`,
                        studySession.id,
                        "schedule.html",
                        String(changedAt)
                    ));
                }
            });
        }

        if (Array.isArray(reminders)) {
            reminders.forEach(reminder => {
                if (
                    !reminder ||
                    String(reminder.userId) !== USER_ID ||
                    reminder.id == null
                ) {
                    return;
                }

                if (String(reminder.status || "").toLowerCase() === "completed") {
                    if (reminder.completedAt) {
                        generated.push(makeNotification(
                            "reminder",
                            "Reminder completed",
                            `You completed “${String(reminder.title || "Study reminder")}”.`,
                            reminder.id,
                            "notifications.html",
                            `completed-${reminder.completedAt}`
                        ));
                    }
                    return;
                }

                const reminderDate = localDateTime(reminder.date, reminder.time);
                if (
                    reminderDate &&
                    reminderDate.getTime() >= now &&
                    reminderDate.getTime() - now <= MAX_UPCOMING_MS
                ) {
                    generated.push(makeNotification(
                        "reminder",
                        "Reminder coming up",
                        String(reminder.title || reminder.description || "A saved study reminder is coming up."),
                        reminder.id,
                        "notifications.html",
                        reminderDate.toISOString()
                    ));
                }
            });
        }

        if (Array.isArray(courses)) {
            courses.forEach(course => {
                if (
                    !course ||
                    String(course.userId) !== USER_ID ||
                    course.id == null ||
                    course.isArchived === true
                ) {
                    return;
                }

                const changedAt = course.updatedAt || course.createdAt;
                const changedTime = changedAt ? new Date(changedAt).getTime() : NaN;
                if (
                    Number.isFinite(changedTime) &&
                    now - changedTime >= 0 &&
                    now - changedTime <= MAX_UPCOMING_MS
                ) {
                    generated.push(makeNotification(
                        "course",
                        "Course update",
                        `“${String(course.name || course.title || "A course")}” was added or updated.`,
                        course.id,
                        "courses.html",
                        `course-${changedAt}`
                    ));
                }
            });
        }

        if (!generated.length) {
            updateBadges();
            return;
        }

        const current = getAllNotifications();
        const existingIds = new Set(current.map(item => String(item?.id)));
        const additions = generated.filter(item => !existingIds.has(item.id));
        if (!additions.length) {
            updateBadges();
            return;
        }

        if (!StudyFlowStorage.set(NOTIFICATIONS_KEY, [...current, ...additions])) {
            console.error("StudyFlow notifications: Unable to persist generated notifications.");
            return;
        }

        updateBadges();
        renderNotifications();
        window.dispatchEvent(new CustomEvent("studyflow:notifications-updated"));
    }

function saveUserNotifications(updatedUserNotifications) {
        const current = getAllNotifications();
        const otherUsers = current.filter(item =>
            !item || String(item.userId) !== USER_ID
        );
        const deletedNotifications = current.filter(item =>
            item &&
            String(item.userId) === USER_ID &&
            item.deletedAt
        );
        if (!StudyFlowStorage.set(
            NOTIFICATIONS_KEY,
            [...otherUsers, ...deletedNotifications, ...updatedUserNotifications]
        )) {
            console.error("StudyFlow notifications: Unable to save notification changes.");
            return false;
        }
        updateBadges();
        renderNotifications();
        window.dispatchEvent(new CustomEvent("studyflow:notifications-updated"));
        return true;
    }

function deleteNotification(notificationId) {
        const current = getAllNotifications();
        let found = false;
        const updated = current.map(item => {
            if (
                item &&
                String(item.userId) === USER_ID &&
                String(item.id) === String(notificationId) &&
                !item.deletedAt
            ) {
                found = true;
                return { ...item, deletedAt: new Date().toISOString() };
            }
            return item;
        });

        if (!found) return;
        if (!StudyFlowStorage.set(NOTIFICATIONS_KEY, updated)) {
            console.error("StudyFlow notifications: Unable to delete notification.");
            return;
        }
        updateBadges();
        renderNotifications();
        window.dispatchEvent(new CustomEvent("studyflow:notifications-updated"));
    }

function setRead(notificationId, isRead = true) {
        const userNotifications = getNotifications().map(item =>
            String(item.id) === String(notificationId)
                ? { ...item, isRead }
                : item
        );
        saveUserNotifications(userNotifications);
    }

function updateBrowserNotificationButton(button, status) {
        if (!button) return;
        if (!("Notification" in window)) {
            button.textContent = "Browser alerts unavailable";
            button.disabled = true;
        } else if (Notification.permission === "granted") {
            button.textContent = "Browser alerts enabled";
            button.disabled = true;
        } else if (Notification.permission === "denied") {
            button.textContent = "Browser alerts blocked";
            button.disabled = true;
        } else {
            button.textContent = "Enable browser alerts";
            button.disabled = false;
        }

        if (status && !status.textContent) {
            status.hidden = true;
        }
    }

async function requestBrowserNotifications(button, status) {
        if (!window.isSecureContext) {
            status.textContent = "Browser alerts require HTTPS or localhost.";
            status.classList.add("error");
            status.hidden = false;
            return;
        }
        if (!("Notification" in window)) {
            status.textContent = "This browser does not support browser alerts.";
            status.classList.add("error");
            status.hidden = false;
            updateBrowserNotificationButton(button, status);
            return;
        }
        if (Notification.permission === "denied") {
            status.textContent = "Browser alerts are blocked. Allow them in your browser’s site settings.";
            status.classList.add("error");
            status.hidden = false;
            updateBrowserNotificationButton(button, status);
            return;
        }

        try {
            const permission = Notification.permission === "granted"
                ? "granted"
                : await Notification.requestPermission();
            status.textContent = permission === "granted"
                ? "Browser alerts are enabled. Keep StudyFlow open to receive saved-reminder alerts."
                : "Browser notification permission was not granted.";
            status.classList.toggle("error", permission !== "granted");
            status.hidden = false;
            updateBrowserNotificationButton(button, status);
        } catch (error) {
            console.error("StudyFlow could not request browser notification permission:", error);
            status.textContent = "Browser alert permission could not be requested. Please try again.";
            status.classList.add("error");
            status.hidden = false;
        }
    }

function formatDate(value) {
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? "Date unavailable"
            : date.toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit"
            });
    }

function safePage(notification) {
        const page = String(notification.relatedPage || "");
        if (page === "reminders.html") return "notifications.html";
        return allowedPages.has(page) ? page : "";
    }

function renderNotifications() {
        if (!isPage) return;

        const all = getNotifications().sort((left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
        );
        const visible = all.filter(item =>
            state.filter === "all" ||
            (state.filter === "unread" && item.isRead !== true) ||
            (state.filter === "read" && item.isRead === true)
        );
        const unread = all.filter(item => item.isRead !== true).length;
        const totalCount = document.getElementById("notification-total-count");
        const unreadCount = document.getElementById("notification-unread-count");
        const resultsCount = document.getElementById("notification-results-count");
        const emptyState = document.getElementById("notification-empty-state");
        const emptyTitle = document.getElementById("notification-empty-title");
        const emptyCopy = document.getElementById("notification-empty-copy");
        const markAllButton = document.getElementById("mark-all-read");

        if (totalCount) totalCount.textContent = String(all.length);
        if (unreadCount) unreadCount.textContent = String(unread);
        if (resultsCount) resultsCount.textContent = `${visible.length} ${visible.length === 1 ? "notification" : "notifications"}`;
        if (markAllButton) markAllButton.disabled = unread === 0;
        list.replaceChildren();

        if (!visible.length) {
            emptyState.hidden = false;
            if (state.filter === "unread" && all.length) {
                emptyTitle.textContent = "You’re all caught up";
                emptyCopy.textContent = "There are no unread notifications.";
            } else if (state.filter === "read" && all.length) {
                emptyTitle.textContent = "No read notifications";
                emptyCopy.textContent = "Notifications you have read will appear here.";
            } else {
                emptyTitle.textContent = "You’re all caught up";
                emptyCopy.textContent = "New study updates will appear here.";
            }
            return;
        }

        emptyState.hidden = true;
        visible.forEach(item => {
            const card = document.createElement("article");
            card.className = `notification-card${item.isRead === true ? " is-read" : " is-unread"}`;
            card.dataset.id = String(item.id || "");

            const iconWrap = document.createElement("span");
            iconWrap.className = `notification-card-icon notification-icon-${item.type || "reminder"}`;
            const icon = document.createElement("img");
            icon.src = `../assets/icons/${categoryIcons[item.type] || categoryIcons.reminder}`;
            icon.alt = "";
            iconWrap.appendChild(icon);

            const body = document.createElement("div");
            body.className = "notification-card-body";
            const heading = document.createElement("div");
            heading.className = "notification-card-heading";
            const page = safePage(item);
            const title = page ? document.createElement("a") : document.createElement("h2");
            title.className = "notification-title";
            title.textContent = String(item.title || "Study update");
            if (page) {
                card.classList.add("is-navigable");
                title.href = page;
                title.addEventListener("click", event => {
                    event.preventDefault();
                    if (item.isRead !== true) setRead(item.id, true);
                    window.location.href = page;
                }, { once: true });
                card.addEventListener("click", event => {
                    if (
                        event.target instanceof Element &&
                        event.target.closest("a, button")
                    ) {
                        return;
                    }
                    if (item.isRead !== true) setRead(item.id, true);
                    window.location.href = page;
                });
            }
            heading.appendChild(title);
            if (item.isRead !== true) {
                const unreadDot = document.createElement("span");
                unreadDot.className = "notification-unread-dot";
                unreadDot.setAttribute("aria-label", "Unread");
                heading.appendChild(unreadDot);
            }

            const description = document.createElement("p");
            description.className = "notification-description";
            description.textContent = String(item.message || "");
            const metadata = document.createElement("div");
            metadata.className = "notification-metadata";
            const category = document.createElement("span");
            category.className = "notification-category";
            category.textContent = categoryLabels[item.type] || "Study update";
            const readStatus = document.createElement("span");
            readStatus.className = `notification-read-state${item.isRead === true ? " read" : " unread"}`;
            readStatus.textContent = item.isRead === true ? "Read" : "Unread";
            const date = document.createElement("time");
            date.dateTime = String(item.createdAt || "");
            date.textContent = formatDate(item.createdAt);
            metadata.append(category, readStatus, date);
            body.append(heading, description, metadata);

            const actions = document.createElement("div");
            actions.className = "notification-card-actions";
            if (item.isRead !== true) {
                const readButton = document.createElement("button");
                readButton.type = "button";
                readButton.className = "notification-action";
                readButton.dataset.action = "read";
                readButton.dataset.id = String(item.id || "");
                readButton.textContent = "Mark read";
                actions.appendChild(readButton);
            }
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "notification-action notification-delete-action";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = String(item.id || "");
            deleteButton.textContent = "Delete";
            actions.appendChild(deleteButton);

            card.append(iconWrap, body, actions);
            list.appendChild(card);
        });
    }

function bindNotificationPage() {
        if (!isPage) return;

        const currentDate = document.getElementById("current-date");
        const name = document.getElementById("profile-name");
        const avatar = document.getElementById("profile-avatar");
        if (currentDate) currentDate.textContent = new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        });
        if (name) name.textContent = user.fullName || "Student";
        StudyFlowStorage.renderProfileAvatar(avatar, user);
        const permissionButton = document.getElementById("enable-browser-notifications");
        const permissionStatus = document.getElementById("notification-permission-status");
        updateBrowserNotificationButton(permissionButton, permissionStatus);
        permissionButton?.addEventListener("click", () => {
            requestBrowserNotifications(permissionButton, permissionStatus);
        });

        document.querySelectorAll(".notification-filter[data-filter]").forEach(button => {
            button.addEventListener("click", () => {
                state.filter = ["all", "unread", "read"].includes(button.dataset.filter)
                    ? button.dataset.filter
                    : "all";
                document.querySelectorAll(".notification-filter").forEach(item => {
                    const active = item === button;
                    item.classList.toggle("active", active);
                    item.setAttribute("aria-pressed", String(active));
                });
                renderNotifications();
            });
        });

        list.addEventListener("click", event => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const button = target.closest("button[data-action]");
            if (!button || !list.contains(button)) return;

            const id = button.dataset.id;
            if (button.dataset.action === "read") {
                setRead(id, true);
            } else if (button.dataset.action === "delete") {
                deleteNotification(id);
            }
        });

        const markAllButton = document.getElementById("mark-all-read");
        markAllButton?.addEventListener("click", () => {
            saveUserNotifications(getNotifications().map(item => ({ ...item, isRead: true })));
        });

        const menuToggle = document.getElementById("menu-toggle");
        const sidebar = document.getElementById("sidebar");
        const overlay = document.getElementById("sidebar-overlay");
        const closeSidebar = () => {
            sidebar?.classList.remove("sidebar-open");
            overlay?.classList.remove("overlay-visible");
            menuToggle?.setAttribute("aria-expanded", "false");
        };
        menuToggle?.addEventListener("click", () => {
            const isOpen = sidebar?.classList.toggle("sidebar-open");
            overlay?.classList.toggle("overlay-visible", Boolean(isOpen));
            menuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
        });
        overlay?.addEventListener("click", closeSidebar);
        document.getElementById("logout-button")?.addEventListener("click", async () => {
            if (window.StudyFlowLogout && !await window.StudyFlowLogout.confirm()) return;
            StudyFlowStorage.clearSession();
            window.location.replace("login.html");
        });
    }

function refreshUser() {
        const currentSession = StudyFlowStorage.getSession();
        const currentUsers = StudyFlowStorage.getUsers();
        const activeUser = currentSession && Array.isArray(currentUsers)
            ? currentUsers.find(account =>
                account &&
                String(account.id) === String(currentSession.userId) &&
                account.role === "student" &&
                account.isActive !== false
            )
            : null;
        if (
            !activeUser ||
            currentSession.role !== "student" ||
            String(activeUser.id) !== USER_ID
        ) {
            StudyFlowStorage.clearSession();
            window.location.replace("login.html");
            return false;
        }
        return true;
    }

    bindNotificationPage();
    generateNotifications();
    updateBadges();
    renderNotifications();
    state.interval = window.setInterval(() => {
        if (refreshUser()) generateNotifications();
    }, POLL_INTERVAL);

    window.addEventListener("storage", event => {
        if (
            event.key === NOTIFICATIONS_KEY ||
            event.key === "studyflow_tasks" ||
            event.key === "studyflow_schedule" ||
            event.key === "studyflow_reminders" ||
            event.key === "studyflow_courses" ||
            event.key === "studyflow_users" ||
            event.key === "studyflow_session" ||
            event.key === null
        ) {
            if (refreshUser()) {
                updateBadges();
                renderNotifications();
                generateNotifications();
            }
        }
    });

    window.addEventListener("studyflow:notifications-updated", () => {
        updateBadges();
        renderNotifications();
    });

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden && refreshUser()) {
            generateNotifications();
        }
    });

    window.addEventListener("beforeunload", () => {
        window.clearInterval(state.interval);
    });
});
