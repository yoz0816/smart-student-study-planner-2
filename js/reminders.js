document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function"
    ) {
        window.location.href = "login.html";
        return;
    }

    const session = StudyFlowStorage.getSession();

    if (
        !session ||
        !session.userId ||
        session.role !== "student"
    ) {
        StudyFlowStorage.clearSession();
        window.location.href = "login.html";
        return;
    }

    const users = StudyFlowStorage.getUsers();

    const currentUser = Array.isArray(users)
        ? users.find(user => user && user.id === session.userId)
        : null;

    if (
        !currentUser ||
        currentUser.role !== "student" ||
        currentUser.isActive === false
    ) {
        StudyFlowStorage.clearSession();
        window.location.href = "login.html";
        return;
    }

    const getElement = id => document.getElementById(id);

    const elements = {
        userName: getElement("profile-name"),
        userAvatar: getElement("profile-avatar"),
        currentDate: getElement("current-date"),
        logoutButton: getElement("logout-button"),

        totalCount: getElement("reminder-total-count"),
        upcomingCount: getElement("reminder-upcoming-count"),
        overdueCount: getElement("reminder-overdue-count"),
        completedCount: getElement("reminder-completed-count"),

        list: getElement("reminder-list"),
        emptyState: getElement("reminder-empty-state"),

        addButton: getElement("add-reminder-button"),
        headingAddButton: getElement("heading-add-reminder-button"),
        emptyAddButton: getElement("empty-add-reminder-button"),

        modal: getElement("reminder-modal"),
        modalBackdrop: getElement("reminder-modal-backdrop"),
        modalTitle: getElement("reminder-form-title"),
        closeButton: getElement("close-reminder-modal"),

        form: getElement("reminder-form"),
        reminderId: getElement("reminder-id"),
        title: getElement("reminder-title"),
        type: getElement("reminder-type"),
        date: getElement("reminder-date"),
        time: getElement("reminder-time"),
        priority: getElement("reminder-priority"),
        description: getElement("reminder-description"),
        error: getElement("reminder-form-error"),

        cancelButton: getElement("cancel-reminder-button"),
        saveButton: getElement("save-reminder-button"),

        filterButtons: document.querySelectorAll(
            ".reminder-filter[data-filter]"
        ),

        notificationButton: getElement(
            "notification-permission-button"
        ),

        notificationLabel: getElement(
            "notification-button-label"
        ),

        menuToggle: getElement("menu-toggle"),
        sidebar: getElement("sidebar"),
        sidebarOverlay: getElement("sidebar-overlay")
    };

    const requiredElements = [
        elements.list,
        elements.emptyState,
        elements.modal,
        elements.modalTitle,
        elements.form,
        elements.title,
        elements.type,
        elements.date,
        elements.time,
        elements.priority,
        elements.description,
        elements.saveButton
    ];

    if (requiredElements.some(element => !element)) {
        console.error(
            "StudyFlow Reminders: Required HTML elements are missing."
        );
        return;
    }

    const fullName = currentUser.fullName || "Student";

    if (elements.userName) {
        elements.userName.textContent = fullName;
    }

    StudyFlowStorage.renderProfileAvatar(elements.userAvatar, currentUser);

    if (elements.currentDate) {
        elements.currentDate.textContent = new Date().toLocaleDateString(
            "en-US",
            {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
            }
        );
    }

    const STORAGE_KEY = "studyflow_reminders";
    const NOTIFICATION_CHECK_INTERVAL = 15000;

    let allReminders = StudyFlowStorage.get(
        STORAGE_KEY,
        []
    );

    if (!Array.isArray(allReminders)) {
        allReminders = [];
    }

    function normalizeReminder(reminder) {
        let categoryValue = String(
            reminder.category || reminder.type || "other"
        ).toLowerCase();

        if (categoryValue === "deadline") {
            categoryValue = "other";
        }

        const priorityValue = String(
            reminder.priority || "medium"
        ).toLowerCase();

        return {
            ...reminder,
            category: categoryValue,
            priority: priorityValue === "normal"
                ? "medium"
                : priorityValue
        };
    }

    let reminders = allReminders
        .filter(
            reminder =>
                reminder &&
                typeof reminder === "object" &&
                reminder.userId === currentUser.id
        )
        .map(normalizeReminder);

    let baselineReminders = reminders.map(
        reminder => ({ ...reminder })
    );

    let editingReminderId = null;
    let activeFilter = "all";
    let lastFocusedElement = null;

function remindersEqual(first, second) {
        if (first === undefined || second === undefined) {
            return first === second;
        }

        return JSON.stringify(first) === JSON.stringify(second);
    }

function saveReminders() {
        const latestData = StudyFlowStorage.get(
            STORAGE_KEY,
            []
        );

        const latestReminders = Array.isArray(latestData)
            ? latestData
            : [];

        const otherUsersReminders = latestReminders.filter(
            reminder =>
                !reminder ||
                reminder.userId !== currentUser.id
        );

        const latestUserReminders = latestReminders
            .filter(
                reminder =>
                    reminder &&
                    typeof reminder === "object" &&
                    reminder.userId === currentUser.id
            )
            .map(normalizeReminder);

        const baselineById = new Map(
            baselineReminders.map(
                reminder => [String(reminder.id), reminder]
            )
        );

        const localById = new Map(
            reminders.map(
                reminder => [String(reminder.id), reminder]
            )
        );

        const latestById = new Map(
            latestUserReminders.map(
                reminder => [String(reminder.id), reminder]
            )
        );

        const mergedById = new Map(latestById);

        baselineById.forEach((baselineReminder, id) => {
            const localReminder = localById.get(id);

            if (!remindersEqual(localReminder, baselineReminder)) {
                if (localReminder) {
                    mergedById.set(id, localReminder);
                } else {
                    mergedById.delete(id);
                }
            }
        });

        localById.forEach((localReminder, id) => {
            if (!baselineById.has(id)) {
                mergedById.set(id, localReminder);
            }
        });

        const mergedUserReminders = Array.from(
            mergedById.values()
        );

        const updatedReminders = [
            ...otherUsersReminders,
            ...mergedUserReminders
        ];

        const saved = StudyFlowStorage.set(
            STORAGE_KEY,
            updatedReminders
        );

        if (!saved) {
            alert(
                "Unable to save your reminder. Please check your browser storage."
            );

            return false;
        }

        reminders = mergedUserReminders;
        baselineReminders = reminders.map(
            reminder => ({ ...reminder })
        );
        allReminders = updatedReminders;

        return true;
    }

    window.addEventListener("storage", event => {
        if (event.key !== STORAGE_KEY && event.key !== null) {
            return;
        }

        try {
            const updatedData = event.newValue
                ? JSON.parse(event.newValue)
                : [];

            allReminders = Array.isArray(updatedData)
                ? updatedData
                : [];

            reminders = allReminders
                .filter(
                    reminder =>
                        reminder &&
                        typeof reminder === "object" &&
                        String(reminder.userId) === String(currentUser.id)
                )
                .map(normalizeReminder);

            baselineReminders = reminders.map(
                reminder => ({ ...reminder })
            );

            renderReminders();
        } catch (error) {
            console.error(
                "Could not synchronize reminders:",
                error
            );
        }
    });

function createReminderId() {
        if (
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
        ) {
            return crypto.randomUUID();
        }

        return `reminder-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 9)}`;
    }

function isValidDate(dateString) {
        if (typeof dateString !== "string") {
            return false;
        }

        const parts = dateString.split("-");

        if (parts.length !== 3) {
            return false;
        }

        const [year, month, day] = parts.map(Number);

        if (
            !Number.isInteger(year) ||
            !Number.isInteger(month) ||
            !Number.isInteger(day)
        ) {
            return false;
        }

        const date = new Date(year, month - 1, day);

        return (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        );
    }

function isValidTime(timeString) {
        if (typeof timeString !== "string") {
            return false;
        }

        const parts = timeString.split(":");

        if (parts.length !== 2) {
            return false;
        }

        const [hours, minutes] = parts.map(Number);

        return (
            Number.isInteger(hours) &&
            Number.isInteger(minutes) &&
            hours >= 0 &&
            hours <= 23 &&
            minutes >= 0 &&
            minutes <= 59
        );
    }

function getReminderDateTime(reminder) {
        if (
            !reminder ||
            !isValidDate(reminder.date) ||
            !isValidTime(reminder.time)
        ) {
            return null;
        }

        const [year, month, day] =
            reminder.date.split("-").map(Number);

        const [hours, minutes] =
            reminder.time.split(":").map(Number);

        return new Date(
            year,
            month - 1,
            day,
            hours,
            minutes,
            0,
            0
        );
    }

function formatDate(dateString) {
        if (!isValidDate(dateString)) {
            return "Invalid date";
        }

        const [year, month, day] =
            dateString.split("-").map(Number);

        const date = new Date(year, month - 1, day);

        return date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

function formatTime(timeString) {
        if (!isValidTime(timeString)) {
            return "Invalid time";
        }

        const [hours, minutes] =
            timeString.split(":").map(Number);

        const date = new Date();

        date.setHours(hours, minutes, 0, 0);

        return date.toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit"
        });
    }

function getReminderStatus(reminder) {
        if (
            String(reminder.status || "").toLowerCase() ===
            "completed"
        ) {
            return "completed";
        }

        const reminderDate = getReminderDateTime(reminder);

        if (!reminderDate) {
            return "upcoming";
        }

        return reminderDate < new Date()
            ? "overdue"
            : "upcoming";
    }

function updateStatistics() {
        const upcoming = reminders.filter(
            reminder =>
                getReminderStatus(reminder) === "upcoming"
        ).length;

        const overdue = reminders.filter(
            reminder =>
                getReminderStatus(reminder) === "overdue"
        ).length;

        const completed = reminders.filter(
            reminder =>
                getReminderStatus(reminder) === "completed"
        ).length;

        if (elements.totalCount) {
            elements.totalCount.textContent = reminders.length;
        }

        if (elements.upcomingCount) {
            elements.upcomingCount.textContent = upcoming;
        }

        if (elements.overdueCount) {
            elements.overdueCount.textContent = overdue;
        }

        if (elements.completedCount) {
            elements.completedCount.textContent = completed;
        }
    }

function getFilteredReminders() {
        return reminders
            .filter(reminder => {
                if (activeFilter === "all") {
                    return true;
                }

                return (
                    getReminderStatus(reminder) === activeFilter
                );
            })
            .sort((a, b) => {
                const dateA = getReminderDateTime(a);
                const dateB = getReminderDateTime(b);

                return (
                    (dateA?.getTime() ?? Infinity) -
                    (dateB?.getTime() ?? Infinity)
                );
            });
    }

function updateFilterButtons() {
        elements.filterButtons.forEach(button => {
            const isActive =
                button.dataset.filter === activeFilter;

            button.classList.toggle("active", isActive);

            button.setAttribute(
                "aria-pressed",
                String(isActive)
            );
        });
    }

function createReminderCard(reminder) {
        const status = getReminderStatus(reminder);

        const card = document.createElement("article");
        card.className = "reminder-item";
        card.dataset.id = reminder.id;

        const main = document.createElement("div");
        main.className = "reminder-item-main";

        const marker = document.createElement("div");
        marker.className = "reminder-item-marker";
        marker.setAttribute("aria-hidden", "true");

        const content = document.createElement("div");
        content.className = "reminder-item-content";

        const title = document.createElement("h3");
        title.className = "reminder-item-title";
        title.textContent =
            reminder.title || "Untitled reminder";

        const statusLabel = document.createElement("span");
        statusLabel.className =
            `reminder-item-status ${status}`;

        statusLabel.textContent =
            status.charAt(0).toUpperCase() + status.slice(1);

        const titleRow = document.createElement("div");
        titleRow.className = "reminder-item-heading";

        titleRow.append(title, statusLabel);

        const description = document.createElement("p");
        description.className = "reminder-item-description";
        description.textContent = reminder.description || "";
        description.hidden = !reminder.description;

        const meta = document.createElement("div");
        meta.className = "reminder-item-meta";

        const typeTag = document.createElement("span");
        typeTag.className = "reminder-tag";

        const categoryLabels = {
            study: "Study session",
            assignment: "Assignment",
            exam: "Exam",
            class: "Class",
            personal: "Personal",
            other: "Other"
        };

        typeTag.textContent =
            categoryLabels[String(reminder.category || "other").toLowerCase()] ||
            "Other";

        const priority = String(
            reminder.priority || "medium"
        ).toLowerCase();

        const priorityTag = document.createElement("span");
        priorityTag.className =
            `reminder-tag reminder-priority-${priority}`;

        priorityTag.textContent =
            `${priority.charAt(0).toUpperCase() + priority.slice(1)} priority`;

        const dateLabel = document.createElement("span");
        dateLabel.textContent = formatDate(reminder.date);

        const timeLabel = document.createElement("span");
        timeLabel.textContent = formatTime(reminder.time);

        meta.append(
            typeTag,
            priorityTag,
            dateLabel,
            timeLabel
        );

        content.append(
            titleRow,
            description,
            meta
        );

        main.append(marker, content);

        const actions = document.createElement("div");
        actions.className = "reminder-item-actions";

        if (status !== "completed") {
            const completeButton =
                document.createElement("button");

            completeButton.type = "button";
            completeButton.className =
                "reminder-action-button complete-reminder";

            completeButton.textContent = "Mark complete";
            completeButton.dataset.action = "complete";
            completeButton.dataset.id = reminder.id;

            actions.appendChild(completeButton);
        } else {
            const undoButton = document.createElement("button");

            undoButton.type = "button";
            undoButton.className =
                "reminder-action-button undo-reminder";

            undoButton.textContent = "Undo";
            undoButton.dataset.action = "undo";
            undoButton.dataset.id = reminder.id;

            actions.appendChild(undoButton);
        }

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className =
            "reminder-action-button edit-reminder";

        editButton.textContent = "Edit";
        editButton.dataset.action = "edit";
        editButton.dataset.id = reminder.id;

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className =
            "reminder-action-button delete delete-reminder";

        deleteButton.textContent = "Delete";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = reminder.id;

        actions.append(editButton, deleteButton);

        card.append(main, actions);

        return card;
    }

function renderReminders() {
        const filteredReminders = getFilteredReminders();

        elements.list.replaceChildren();

        filteredReminders.forEach(reminder => {
            elements.list.appendChild(
                createReminderCard(reminder)
            );
        });

        const hasReminders = filteredReminders.length > 0;

        elements.list.hidden = !hasReminders;
        elements.emptyState.hidden = hasReminders;

        const emptyHeading =
            elements.emptyState.querySelector("h3");

        const emptyMessage =
            elements.emptyState.querySelector("p");

        if (!hasReminders) {
            const hasAnyReminders = reminders.length > 0;

            if (emptyHeading) {
                emptyHeading.textContent = hasAnyReminders
                    ? "No reminders found"
                    : "No reminders here yet";
            }

            if (emptyMessage) {
                emptyMessage.textContent = hasAnyReminders
                    ? "There are no reminders in this category."
                    : "Create a reminder to keep track of important study activities.";
            }

            if (elements.emptyAddButton) {
                elements.emptyAddButton.hidden = hasAnyReminders;
            }
        }

        updateStatistics();
        updateFilterButtons();
    }

function showError(message) {
        if (!elements.error) return;

        elements.error.textContent = message;
        elements.error.hidden = false;
    }

function clearError() {
        if (!elements.error) return;

        elements.error.textContent = "";
        elements.error.hidden = true;
    }

function getModalFocusableElements() {
        return Array.from(
            elements.modal.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
        ).filter(element => {
            return (
                !element.hidden &&
                element.getAttribute("aria-hidden") !== "true" &&
                element.getClientRects().length > 0
            );
        });
    }

function trapModalFocus(event) {
        if (
            elements.modal.hidden ||
            !elements.modal.classList.contains("open") ||
            event.key !== "Tab"
        ) {
            return;
        }

        const focusableElements = getModalFocusableElements();

        if (focusableElements.length === 0) {
            event.preventDefault();
            return;
        }

        const firstElement = focusableElements[0];
        const lastElement =
            focusableElements[focusableElements.length - 1];

        if (event.shiftKey) {
            if (
                document.activeElement === firstElement ||
                !elements.modal.contains(document.activeElement)
            ) {
                event.preventDefault();
                lastElement.focus();
            }
        } else {
            if (
                document.activeElement === lastElement ||
                !elements.modal.contains(document.activeElement)
            ) {
                event.preventDefault();
                firstElement.focus();
            }
        }
    }

function openModal() {
        lastFocusedElement = document.activeElement;

        elements.modal.hidden = false;
        elements.modal.classList.add("open");
        elements.modal.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-open");

        clearError();

        window.requestAnimationFrame(() => {
            elements.title.focus();
        });
    }

function closeModal() {
        elements.modal.classList.remove("open");
        elements.modal.setAttribute("aria-hidden", "true");
        elements.modal.hidden = true;

        document.body.classList.remove("modal-open");

        editingReminderId = null;

        elements.form.reset();

        if (elements.reminderId) {
            elements.reminderId.value = "";
        }

        elements.modalTitle.textContent = "Create reminder";
        elements.saveButton.textContent = "Save Reminder";

        clearError();

        if (
            lastFocusedElement &&
            typeof lastFocusedElement.focus === "function"
        ) {
            lastFocusedElement.focus();
        }

        lastFocusedElement = null;
    }

function resetCreateForm() {
        editingReminderId = null;

        elements.form.reset();

        if (elements.reminderId) {
            elements.reminderId.value = "";
        }

        elements.modalTitle.textContent = "Create reminder";
        elements.saveButton.textContent = "Save Reminder";

        clearError();

        openModal();
    }

function getFormData() {
        const title = elements.title.value.trim();
        const category = elements.type.value;
        const date = elements.date.value;
        const time = elements.time.value;
        const priority = elements.priority.value;
        const description =
            elements.description.value.trim();

        if (!title || !date || !time) {
            showError(
                "Please complete all required fields."
            );
            return null;
        }

        if (title.length > 100) {
            showError(
                "Reminder title cannot exceed 100 characters."
            );
            return null;
        }

        if (description.length > 500) {
            showError(
                "Description cannot exceed 500 characters."
            );
            return null;
        }

        if (!isValidDate(date)) {
            showError("Please select a valid date.");
            return null;
        }

        if (!isValidTime(time)) {
            showError("Please select a valid time.");
            return null;
        }

        const validCategories = [
            "study",
            "assignment",
            "exam",
            "class",
            "personal",
            "other"
        ];

        const validPriorities = [
            "low",
            "medium",
            "high"
        ];

        if (!validCategories.includes(category)) {
            showError("Please select a valid reminder type.");
            return null;
        }

        if (!validPriorities.includes(priority)) {
            showError("Please select a valid priority.");
            return null;
        }

        return {
            title,
            description,
            category,
            date,
            time,
            priority
        };
    }

function handleFormSubmit(event) {
        event.preventDefault();

        clearError();

        const formData = getFormData();

        if (!formData) {
            return;
        }

        const now = new Date().toISOString();

        if (editingReminderId) {
            const existingReminder = reminders.find(
                reminder =>
                    reminder.id === editingReminderId
            );

            if (!existingReminder) {
                showError(
                    "This reminder could not be found."
                );
                return;
            }

            const previousReminder = {
                ...existingReminder
            };

            Object.assign(existingReminder, {
                ...formData,
                updatedAt: now
            });

            if (
                previousReminder.date !== formData.date ||
                previousReminder.time !== formData.time
            ) {
                delete existingReminder.notificationSentAt;
            }

            if (!saveReminders()) {
                Object.assign(
                    existingReminder,
                    previousReminder
                );
                return;
            }
        } else {
            const newReminder = {
                id: createReminderId(),
                userId: currentUser.id,

                ...formData,

                status: "pending",
                completedAt: null,
                createdAt: now,
                updatedAt: now,
                notificationSentAt: null
            };

            reminders.push(newReminder);

            if (!saveReminders()) {
                reminders = reminders.filter(
                    reminder =>
                        reminder.id !== newReminder.id
                );
                return;
            }
        }

        closeModal();
        renderReminders();
        checkDueReminders();
    }

function editReminder(id) {
        const reminder = reminders.find(
            item => item.id === id
        );

        if (!reminder) {
            return;
        }

        editingReminderId = id;

        elements.reminderId.value = reminder.id;
        elements.title.value = reminder.title || "";

        elements.type.value = String(
            reminder.category || "other"
        ).toLowerCase();

        elements.date.value = reminder.date || "";
        elements.time.value = reminder.time || "";

        const savedPriority = String(
            reminder.priority || "medium"
        ).toLowerCase();

        elements.priority.value =
            savedPriority === "normal" ? "medium" : savedPriority;

        elements.description.value =
            reminder.description || "";

        elements.modalTitle.textContent = "Edit reminder";
        elements.saveButton.textContent = "Update Reminder";

        clearError();

        openModal();
    }

function completeReminder(id) {
        const reminder = reminders.find(
            item => item.id === id
        );

        if (!reminder) {
            return;
        }

        const previousStatus = reminder.status;
        const previousCompletedAt = reminder.completedAt;
        const previousUpdatedAt = reminder.updatedAt;

        const now = new Date().toISOString();

        reminder.status = "completed";
        reminder.completedAt = now;
        reminder.updatedAt = now;

        if (!saveReminders()) {
            reminder.status = previousStatus;
            reminder.completedAt = previousCompletedAt;
            reminder.updatedAt = previousUpdatedAt;
            return;
        }

        renderReminders();
    }

function undoReminder(id) {
        const reminder = reminders.find(
            item => item.id === id
        );

        if (!reminder) {
            return;
        }

        const previousStatus = reminder.status;
        const previousCompletedAt = reminder.completedAt;
        const previousUpdatedAt = reminder.updatedAt;

        reminder.status = "pending";
        reminder.completedAt = null;
        reminder.updatedAt = new Date().toISOString();

        if (!saveReminders()) {
            reminder.status = previousStatus;
            reminder.completedAt = previousCompletedAt;
            reminder.updatedAt = previousUpdatedAt;
            return;
        }

        renderReminders();
    }

function deleteReminder(id) {
        const reminder = reminders.find(
            item => item.id === id
        );

        if (!reminder) {
            return;
        }

        const confirmed = window.confirm(
            `Delete the reminder "${reminder.title}"?`
        );

        if (!confirmed) {
            return;
        }

        const previousReminders = reminders;

        reminders = reminders.filter(
            item => item.id !== id
        );

        if (!saveReminders()) {
            reminders = previousReminders;
            return;
        }

        renderReminders();
    }

function updateNotificationButton() {
        if (
            !elements.notificationButton ||
            !elements.notificationLabel
        ) {
            return;
        }

        if (!window.isSecureContext) {
            elements.notificationLabel.textContent =
                "Use localhost or HTTPS for notifications";

            elements.notificationButton.disabled = true;
            return;
        }

        if (!("Notification" in window)) {
            elements.notificationLabel.textContent =
                "Notifications unavailable";

            elements.notificationButton.disabled = true;
            return;
        }

        if (Notification.permission === "granted") {
            elements.notificationLabel.textContent =
                "Notifications enabled";

            elements.notificationButton.disabled = true;
        } else if (Notification.permission === "denied") {
            elements.notificationLabel.textContent =
                "Notifications blocked";

            elements.notificationButton.disabled = true;
        } else {
            elements.notificationLabel.textContent =
                "Enable notifications";

            elements.notificationButton.disabled = false;
        }
    }

async function requestNotificationPermission() {
        if (!window.isSecureContext) {
            alert(
                "Browser notifications require HTTPS or localhost. Open StudyFlow using http://localhost:5500."
            );

            updateNotificationButton();
            return;
        }

        if (!("Notification" in window)) {
            alert(
                "Your browser does not support notifications."
            );

            updateNotificationButton();
            return;
        }

        if (Notification.permission === "granted") {
            updateNotificationButton();
            checkDueReminders();
            return;
        }

        if (Notification.permission === "denied") {
            alert(
                "Notifications are blocked. Allow them for this site in your browser settings."
            );

            updateNotificationButton();
            return;
        }

        try {
            const permission =
                await Notification.requestPermission();

            if (permission === "granted") {
                alert(
                    "Notifications are enabled. StudyFlow will notify you when your reminders become due while this page is open."
                );

                checkDueReminders();
            } else {
                alert(
                    "Notification permission was not granted."
                );
            }
        } catch (error) {
            console.error(
                "Unable to request notification permission:",
                error
            );

            alert(
                "Unable to enable browser notifications."
            );
        }

        updateNotificationButton();
    }

function sendReminderNotification(reminder) {
        if (
            !("Notification" in window) ||
            Notification.permission !== "granted"
        ) {
            return false;
        }

        try {
            const notification = new Notification(
                "StudyFlow Reminder",
                {
                    body: `${reminder.title} — ${formatTime(reminder.time)}`,
                    tag: `studyflow-reminder-${reminder.id}`,
                    icon: "../assets/logo/favicon-32.png"
                }
            );

            notification.onclick = () => {
                window.focus();
                notification.close();
            };

            return true;
        } catch (error) {
            console.error(
                "Could not display reminder notification:",
                error
            );

            return false;
        }
    }

function checkDueReminders() {
        if (
            !window.isSecureContext ||
            !("Notification" in window) ||
            Notification.permission !== "granted"
        ) {
            return;
        }

        const now = new Date();

        let changed = false;

        reminders.forEach(reminder => {
            if (
                getReminderStatus(reminder) === "completed" ||
                reminder.notificationSentAt
            ) {
                return;
            }

            const reminderDate = getReminderDateTime(reminder);

            if (!reminderDate || reminderDate > now) {
                return;
            }

            const sent = sendReminderNotification(reminder);

            if (sent) {
                reminder.notificationSentAt =
                    new Date().toISOString();

                changed = true;
            }
        });

        if (changed) {
            saveReminders();
        }
    }


function closeSidebar() {
        elements.sidebar?.classList.remove("open");
        elements.sidebarOverlay?.classList.remove("active");

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            "false"
        );

        elements.sidebarOverlay?.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.classList.remove("sidebar-open");
    }

function toggleSidebar() {
        const isOpen =
            elements.sidebar?.classList.toggle("open") || false;

        elements.sidebarOverlay?.classList.toggle(
            "active",
            isOpen
        );

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

        elements.sidebarOverlay?.setAttribute(
            "aria-hidden",
            String(!isOpen)
        );

        document.body.classList.toggle(
            "sidebar-open",
            isOpen
        );
    }

    elements.menuToggle?.addEventListener(
        "click",
        toggleSidebar
    );

    elements.sidebarOverlay?.addEventListener(
        "click",
        closeSidebar
    );

    elements.sidebar?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 850) {
            closeSidebar();
        }
    });


    elements.addButton?.addEventListener(
        "click",
        resetCreateForm
    );

    elements.headingAddButton?.addEventListener(
        "click",
        resetCreateForm
    );

    elements.emptyAddButton?.addEventListener(
        "click",
        resetCreateForm
    );

    elements.closeButton?.addEventListener(
        "click",
        closeModal
    );

    elements.cancelButton?.addEventListener(
        "click",
        closeModal
    );

    elements.form.addEventListener(
        "submit",
        handleFormSubmit
    );

    elements.modalBackdrop?.addEventListener(
        "click",
        closeModal
    );

    document.addEventListener("keydown", event => {
        if (!elements.modal.hidden) {
            if (event.key === "Escape") {
                closeModal();
                return;
            }

            trapModalFocus(event);
        }

        if (event.key === "Escape") {
            closeSidebar();
        }
    });

    elements.list.addEventListener("click", event => {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) {
            return;
        }

        const action = button.dataset.action;
        const id = button.dataset.id;

        if (!id) {
            return;
        }

        switch (action) {
            case "complete":
                completeReminder(id);
                break;

            case "undo":
                undoReminder(id);
                break;

            case "edit":
                editReminder(id);
                break;

            case "delete":
                deleteReminder(id);
                break;
        }
    });


    elements.filterButtons.forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter || "all";

            renderReminders();
        });
    });

    elements.notificationButton?.addEventListener(
        "click",
        requestNotificationPermission
    );

    elements.logoutButton?.addEventListener(
        "click",
        async () => {
            if (!await StudyFlowLogout.confirm()) return;

            StudyFlowStorage.clearSession();

            window.location.href = "login.html";
        }
    );

    updateNotificationButton();
    renderReminders();
    checkDueReminders();

    const notificationInterval = window.setInterval(
        checkDueReminders,
        NOTIFICATION_CHECK_INTERVAL
    );

    document.addEventListener(
        "visibilitychange",
        () => {
            if (!document.hidden) {
                updateStatistics();
                updateNotificationButton();
                checkDueReminders();
            }
        }
    );

    window.addEventListener("pagehide", () => {
        window.clearInterval(notificationInterval);
    });
});
