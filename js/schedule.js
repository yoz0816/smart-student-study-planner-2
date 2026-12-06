document.addEventListener("DOMContentLoaded", () => {

    const session = StudyFlowStorage.getSession();

    if (!session || !session.userId || session.role !== "student") {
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

    const elements = {
        sidebar: document.getElementById("sidebar"),
        menuToggle: document.getElementById("menu-toggle"),
        sidebarOverlay: document.getElementById("sidebar-overlay"),

        currentDate: document.getElementById("current-date"),
        profileName: document.getElementById("profile-name"),
        profileAvatar: document.getElementById("profile-avatar"),

        logoutButton: document.getElementById("logout-button"),

        form: document.getElementById("schedule-form"),
        formPanel: document.getElementById("schedule-form-panel"),
        modalBackdrop: document.getElementById("schedule-modal-backdrop"),
        modalDialog: document.querySelector(".schedule-modal-dialog"),
        formTitle: document.getElementById("schedule-form-title"),
        formMessage: document.getElementById("schedule-form-message"),

        sessionId: document.getElementById("session-id"),
        topic: document.getElementById("session-topic"),
        course: document.getElementById("session-course"),
        date: document.getElementById("session-date"),
        status: document.getElementById("session-status"),
        start: document.getElementById("session-start"),
        end: document.getElementById("session-end"),
        notes: document.getElementById("session-notes"),

        list: document.getElementById("schedule-session-list"),
        emptyState: document.getElementById("schedule-empty-state"),
        dateFilter: document.getElementById("schedule-date-filter"),
        selectedDayTitle: document.getElementById("selected-day-title"),
        countLabel: document.getElementById("schedule-count-label"),

        totalSessions: document.getElementById("total-sessions"),
        totalStudyHours: document.getElementById("total-study-hours"),
        upcomingSessions: document.getElementById("upcoming-sessions"),

        addButton: document.getElementById("add-session-button"),
        emptyAddButton: document.getElementById("empty-add-session-button"),
        closeButton: document.getElementById("close-schedule-form"),
        cancelButton: document.getElementById("cancel-schedule-form"),
        saveButton: document.getElementById("save-session-button"),
        todayButton: document.getElementById("today-button")
    };


    const userName = currentUser.fullName || "Student";

    elements.profileName.textContent = userName;
    elements.profileAvatar.textContent =
        userName.charAt(0).toUpperCase();


function updateCurrentDate() {
        const today = new Date();

        elements.currentDate.textContent =
            today.toLocaleDateString(undefined, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            });
    }

    updateCurrentDate();


    const SESSIONS_KEY = "studyflow_schedule";
    const COURSES_KEY = "studyflow_courses";

    let sessions = StudyFlowStorage.get(SESSIONS_KEY, []);
    let courses = StudyFlowStorage.get(COURSES_KEY, []);

    if (!Array.isArray(sessions)) sessions = [];
    if (!Array.isArray(courses)) courses = [];

    let baselineSessions = sessions.map(item => ({ ...item }));



function getLocalDateString() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


function formatDate(dateString) {
        const [year, month, day] = dateString.split("-").map(Number);

        const date = new Date(year, month - 1, day);

        return date.toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }


function formatTime(timeString) {
        if (!timeString) return "";

        const [hours, minutes] = timeString.split(":").map(Number);

        const date = new Date();

        date.setHours(hours, minutes, 0, 0);

        return date.toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit"
        });
    }


function getDuration(start, end) {
        if (!start || !end) return 0;

        const [startHour, startMinute] = start.split(":").map(Number);
        const [endHour, endMinute] = end.split(":").map(Number);

        return (
            (endHour * 60 + endMinute) -
            (startHour * 60 + startMinute)
        );
    }


function formatDuration(minutes) {
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        if (hours === 0) return `${remainingMinutes} min`;
        if (remainingMinutes === 0) return `${hours}h`;

        return `${hours}h ${remainingMinutes}m`;
    }


function isValidDate(dateString) {
        if (!dateString) return false;

        const [year, month, day] = dateString.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return (
            !Number.isNaN(date.getTime()) &&
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        );
    }



function getMyCourses() {
        return courses.filter(
            course => course && course.userId === session.userId
        );
    }


function getMySessions() {
        return sessions.filter(
            item => item && item.userId === session.userId
        );
    }


function sessionsEqual(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
    }


function saveSessions() {
        const latestSessions = StudyFlowStorage.get(SESSIONS_KEY, []);

        const mergedSessions = Array.isArray(latestSessions)
            ? [...latestSessions]
            : [];

        const baselineById = new Map(
            baselineSessions
                .filter(item => item && item.userId === session.userId && item.id != null)
                .map(item => [String(item.id), item])
        );

        const localById = new Map(
            sessions
                .filter(item => item && item.userId === session.userId && item.id != null)
                .map(item => [String(item.id), item])
        );

        baselineById.forEach((baselineSession, sessionId) => {
            const localSession = localById.get(sessionId);

            if (
                localSession &&
                sessionsEqual(baselineSession, localSession)
            ) {
                return;
            }

            const latestIndex = mergedSessions.findIndex(item =>
                item &&
                item.userId === session.userId &&
                String(item.id) === sessionId
            );

            if (latestIndex !== -1) {
                mergedSessions.splice(latestIndex, 1);
            }

            if (localSession) {
                mergedSessions.push(localSession);
            }
        });

        localById.forEach((localSession, sessionId) => {
            if (baselineById.has(sessionId)) return;

            const latestIndex = mergedSessions.findIndex(item =>
                item &&
                item.userId === session.userId &&
                String(item.id) === sessionId
            );

            if (latestIndex !== -1) {
                mergedSessions.splice(latestIndex, 1);
            }

            mergedSessions.push(localSession);
        });

        const saved = StudyFlowStorage.set(
            SESSIONS_KEY,
            mergedSessions
        );

        if (!saved) {
            showMessage(
                "Could not save your session. Check your browser storage.",
                "error"
            );

            return false;
        }

        sessions = mergedSessions;
        baselineSessions = mergedSessions.map(item => ({ ...item }));

        return true;
    }


    window.addEventListener("storage", event => {
        if (event.key === SESSIONS_KEY) {
            try {
                const updatedSessions = event.newValue
                    ? JSON.parse(event.newValue)
                    : [];

                sessions = Array.isArray(updatedSessions)
                    ? updatedSessions
                    : [];

                baselineSessions = sessions.map(item => ({ ...item }));

                renderSessions();
            } catch (error) {
                console.error("Could not synchronize schedule:", error);
            }
        }

        if (event.key === COURSES_KEY) {
            try {
                const updatedCourses = event.newValue
                    ? JSON.parse(event.newValue)
                    : [];

                courses = Array.isArray(updatedCourses)
                    ? updatedCourses
                    : [];

                const selectedCourseId = elements.course.value;

                populateCourseSelect();

                if (
                    selectedCourseId &&
                    Array.from(elements.course.options).some(
                        option => option.value === selectedCourseId
                    )
                ) {
                    elements.course.value = selectedCourseId;
                }
            } catch (error) {
                console.error("Could not synchronize courses:", error);
            }
        }
    });


function showMessage(message, type = "") {
        elements.formMessage.textContent = message;

        elements.formMessage.className =
            `schedule-form-message ${type}`;
    }


function populateCourseSelect() {
        const myCourses = getMyCourses();
        const activeCourses = myCourses.filter(course => course.isArchived !== true);

        elements.course.replaceChildren();

        const placeholder = document.createElement("option");

        placeholder.value = "";
        placeholder.textContent = activeCourses.length
            ? "Select a course"
            : "Add a course first";

        elements.course.appendChild(placeholder);

        myCourses.forEach(course => {
            const option = document.createElement("option");

            option.value = course.id;

            option.textContent =
                `${course.code || "NO CODE"} — ${course.name || "Untitled course"}${course.isArchived === true ? " (Archived)" : ""}`;
            option.disabled = course.isArchived === true;

            elements.course.appendChild(option);
        });

        elements.course.disabled = activeCourses.length === 0;
        elements.saveButton.disabled = activeCourses.length === 0;
    }


    let lastFocusedElement = null;

function openForm(studySession = null) {
        populateCourseSelect();

        elements.form.reset();
        elements.sessionId.value = "";

        elements.date.value =
            elements.dateFilter.value || getLocalDateString();

        elements.status.value = "Planned";

        showMessage("");

        if (studySession) {
            elements.formTitle.textContent = "Edit study session";
            elements.saveButton.textContent = "Update session";
            elements.saveButton.disabled = false;
            elements.saveButton.disabled = false;

            elements.sessionId.value = studySession.id;
            elements.topic.value = studySession.topic || "";
            elements.course.value = studySession.courseId || "";

            const selectedCourseOption = Array.from(elements.course.options)
                .find(option => option.value === String(studySession.courseId || ""));

            if (selectedCourseOption && selectedCourseOption.textContent.includes("(Archived)")) {
                selectedCourseOption.disabled = false;
                elements.course.disabled = false;
            }
                        elements.date.value = studySession.date || getLocalDateString();
            elements.status.value = studySession.status || "Planned";
            elements.start.value = studySession.startTime || "";
            elements.end.value = studySession.endTime || "";
            elements.notes.value = studySession.notes || "";

        } else {
            elements.formTitle.textContent = "Plan a study session";
            elements.saveButton.textContent = "Save session";
        }

        lastFocusedElement = document.activeElement;

        elements.formPanel.hidden = false;
        elements.formPanel.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-open");

        requestAnimationFrame(() => {
            elements.formPanel.classList.add("open");
            elements.topic.focus();
        });
    }


function closeForm() {
        if (elements.formPanel.hidden) return;

        elements.formPanel.classList.remove("open");
        elements.formPanel.setAttribute("aria-hidden", "true");

        document.body.classList.remove("modal-open");

        elements.form.reset();
        elements.sessionId.value = "";

        showMessage("");

        window.setTimeout(() => {
            if (!elements.formPanel.classList.contains("open")) {
                elements.formPanel.hidden = true;
            }
        }, 250);

        if (
            lastFocusedElement &&
            document.contains(lastFocusedElement)
        ) {
            lastFocusedElement.focus();
        }

        lastFocusedElement = null;
    }


function hasTimeConflict(date, startTime, endTime, ignoredId = "") {
        return getMySessions().some(item => {

            if (
                item.id === ignoredId ||
                item.date !== date
            ) {
                return false;
            }

            if (item.status !== "Planned") {
                return false;
            }

            if (!item.startTime || !item.endTime) {
                return false;
            }

            return (
                startTime < item.endTime &&
                endTime > item.startTime
            );
        });
    }


function updateStatistics(mySessions) {
        const completedSessions = mySessions.filter(
            item => item.status === "Completed"
        );

        const totalMinutes = completedSessions.reduce(
            (total, item) => {
                return total + getDuration(
                    item.startTime,
                    item.endTime
                );
            },
            0
        );

        const now = new Date();

        const upcoming = mySessions.filter(item => {

            if (
                item.status !== "Planned" ||
                !item.date ||
                !item.startTime
            ) {
                return false;
            }

            const sessionDateTime =
                new Date(`${item.date}T${item.startTime}`);

            return (
                !Number.isNaN(sessionDateTime.getTime()) &&
                sessionDateTime >= now
            );
        }).length;

        elements.totalSessions.textContent = mySessions.length;

        elements.totalStudyHours.textContent =
            formatDuration(totalMinutes);

        elements.upcomingSessions.textContent = upcoming;
    }


function createSessionCard(studySession) {
        const card = document.createElement("article");

        card.className = "schedule-session-card";
        const content = document.createElement("div");
        content.className = "session-card-content";
        const top = document.createElement("div");
        top.className = "session-card-top";
        const status = document.createElement("span");
        const sessionStatus = [
            "Planned",
            "Completed",
            "Skipped"
        ].includes(studySession.status)
            ? studySession.status
            : "Planned";

        status.className =
            `session-status ${sessionStatus.toLowerCase()}`;

        status.textContent = sessionStatus;

        top.appendChild(status);


        const title = document.createElement("h3");

        title.textContent =
            studySession.topic || "Untitled session";


        const course = document.createElement("p");

        const linkedCourse = getMyCourses().find(
            item => item.id === studySession.courseId
        );

        course.textContent = linkedCourse
            ? `${linkedCourse.code || "NO CODE"} — ${linkedCourse.name || "Untitled course"}`
            : "Course unavailable";


        const notes = document.createElement("p");
        notes.textContent = studySession.notes || "";
        notes.hidden = !studySession.notes;
        const meta = document.createElement("div");
        meta.className = "session-card-meta";
        const time = document.createElement("span");
        time.textContent =
            `${formatTime(studySession.startTime)} – ${formatTime(studySession.endTime)}`;

        const duration = document.createElement("span");

        duration.textContent =
            formatDuration(
                getDuration(
                    studySession.startTime,
                    studySession.endTime
                )
            );

        meta.append(time, duration);

        content.append(top, title, course);

        if (studySession.notes) {
            content.appendChild(notes);
        }

        content.appendChild(meta);

        const actions = document.createElement("div");

        actions.className = "session-card-actions";

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className = "session-action";
        editButton.textContent = "Edit";
        editButton.dataset.action = "edit";
        editButton.dataset.id = studySession.id;

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "session-action";
        deleteButton.textContent = "Delete";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = studySession.id;

        actions.append(editButton, deleteButton);

        card.append(content, actions);

        return card;
    }


function renderSessions() {
        const mySessions = getMySessions();

        const selectedDate =
            elements.dateFilter.value || getLocalDateString();

        updateStatistics(mySessions);

        elements.selectedDayTitle.textContent =
            selectedDate === getLocalDateString()
                ? "Today's sessions"
                : formatDate(selectedDate);

        const selectedSessions = mySessions
            .filter(item => item.date === selectedDate)
            .sort((a, b) =>
                String(a.startTime || "").localeCompare(
                    String(b.startTime || "")
                )
            );

        elements.countLabel.textContent =
            `${mySessions.length} ${mySessions.length === 1 ? "session" : "sessions"} planned`;

        elements.list.replaceChildren();

        selectedSessions.forEach(item => {
            elements.list.appendChild(
                createSessionCard(item)
            );
        });

        elements.emptyState.hidden =
            selectedSessions.length > 0;

        elements.list.hidden =
            selectedSessions.length === 0;
    }


function handleFormSubmit(event) {
        event.preventDefault();

        const id = elements.sessionId.value;
        const topic = elements.topic.value.trim();
        const courseId = elements.course.value;

        const course = getMyCourses().find(
            item => item.id === courseId
        );

        const date = elements.date.value;
        const status = elements.status.value;
        const startTime = elements.start.value;
        const endTime = elements.end.value;
        const notes = elements.notes.value.trim();

        if (
            !topic ||
            !course ||
            (course.isArchived === true && !id) ||
            !date ||
            !startTime ||
            !endTime
        ) {
            showMessage(
                "Please complete all required fields.",
                "error"
            );

            return;
        }

        if (!isValidDate(date)) {
            showMessage(
                "Please select a valid date.",
                "error"
            );

            return;
        }

        if (endTime <= startTime) {
            showMessage(
                "The end time must be later than the start time.",
                "error"
            );

            return;
        }

        if (!["Planned", "Completed", "Skipped"].includes(status)) {
            showMessage(
                "Please select a valid session status.",
                "error"
            );

            return;
        }

        if (
            status === "Planned" &&
            hasTimeConflict(date, startTime, endTime, id)
        ) {
            showMessage(
                "This session overlaps with another planned session. Choose a different time.",
                "error"
            );

            return;
        }

        if (id) {
            const index = sessions.findIndex(item =>
                item &&
                item.id === id &&
                item.userId === session.userId
            );

            if (index === -1) {
                showMessage(
                    "This study session could not be found.",
                    "error"
                );

                return;
            }

            const previousSession = sessions[index];

            sessions[index] = {
                ...previousSession,
                topic,
                courseId,
                date,
                status,
                startTime,
                endTime,
                notes,
                updatedAt: new Date().toISOString()
            };

            if (!saveSessions()) {
                sessions[index] = previousSession;
                return;
            }

        } else {

            const newSession = {
                id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                userId: session.userId,
                topic,
                courseId,
                date,
                status,
                startTime,
                endTime,
                notes,
                createdAt: new Date().toISOString()
            };

            sessions.push(newSession);

            if (!saveSessions()) {
                sessions.pop();
                return;
            }
        }

        elements.dateFilter.value = date;

        closeForm();
        renderSessions();
    }


function handleSessionAction(event) {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const studySession = getMySessions().find(
            item => item.id === button.dataset.id
        );

        if (!studySession) return;

        if (button.dataset.action === "edit") {
            openForm(studySession);
            return;
        }

        if (button.dataset.action === "delete") {
            const confirmed = window.confirm(
                `Delete the study session "${studySession.topic}"?`
            );

            if (!confirmed) return;

            const originalSessions = sessions;

            sessions = sessions.filter(item => !(
                item &&
                item.id === studySession.id &&
                item.userId === session.userId
            ));

            if (!saveSessions()) {
                sessions = originalSessions;
                return;
            }

            renderSessions();
        }
    }


function handleLogout() {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) return;

        StudyFlowStorage.clearSession();

        window.location.href = "login.html";
    }

function openSidebar() {
        elements.sidebar.classList.add("open");
        elements.sidebarOverlay.classList.add("active");

        elements.menuToggle.setAttribute(
            "aria-expanded",
            "true"
        );

        elements.sidebarOverlay.setAttribute(
            "aria-hidden",
            "false"
        );
    }


function closeSidebar() {
        elements.sidebar.classList.remove("open");
        elements.sidebarOverlay.classList.remove("active");

        elements.menuToggle.setAttribute(
            "aria-expanded",
            "false"
        );

        elements.sidebarOverlay.setAttribute(
            "aria-hidden",
            "true"
        );
    }


    elements.menuToggle.addEventListener(
        "click",
        () => {
            if (elements.sidebar.classList.contains("open")) {
                closeSidebar();
            } else {
                openSidebar();
            }
        }
    );

    elements.sidebarOverlay.addEventListener(
        "click",
        closeSidebar
    );

    elements.sidebar.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    elements.addButton.addEventListener(
        "click",
        () => openForm()
    );

    elements.emptyAddButton.addEventListener(
        "click",
        () => openForm()
    );

    elements.closeButton.addEventListener(
        "click",
        closeForm
    );

    elements.cancelButton.addEventListener(
        "click",
        closeForm
    );

    elements.modalBackdrop.addEventListener(
        "click",
        closeForm
    );

    elements.form.addEventListener(
        "submit",
        handleFormSubmit
    );

    elements.list.addEventListener(
        "click",
        handleSessionAction
    );

    elements.dateFilter.addEventListener(
        "change",
        renderSessions
    );

    elements.todayButton.addEventListener("click", () => {
        elements.dateFilter.value = getLocalDateString();
        renderSessions();
    });

    elements.logoutButton.addEventListener(
        "click",
        handleLogout
    );


    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeSidebar();

            if (!elements.formPanel.hidden) {
                closeForm();
            }
        }

        if (
            event.key === "Tab" &&
            !elements.formPanel.hidden &&
            elements.formPanel.classList.contains("open")
        ) {
            const focusableElements = elements.formPanel.querySelectorAll(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
            );

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            if (!firstElement || !lastElement) return;

            if (
                event.shiftKey &&
                document.activeElement === firstElement
            ) {
                event.preventDefault();
                lastElement.focus();

            } else if (
                !event.shiftKey &&
                document.activeElement === lastElement
            ) {
                event.preventDefault();
                firstElement.focus();
            }
        }

    });

    elements.dateFilter.value = getLocalDateString();

    populateCourseSelect();
    renderSessions();

});