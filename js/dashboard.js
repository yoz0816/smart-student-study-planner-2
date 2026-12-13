document.addEventListener("DOMContentLoaded", () => {
    function redirectToLogin(clearSession = true) {
        if (
            clearSession &&
            typeof StudyFlowStorage !== "undefined" &&
            typeof StudyFlowStorage.clearSession === "function"
        ) {
            StudyFlowStorage.clearSession();
        }

        window.location.href = "login.html";
    }

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.get !== "function" ||
        typeof StudyFlowStorage.clearSession !== "function"
    ) {
        redirectToLogin(false);
        return;
    }

    const session = StudyFlowStorage.getSession();
    const users = StudyFlowStorage.getUsers();

    if (
        !session ||
        !session.userId ||
        session.role !== "student" ||
        !Array.isArray(users)
    ) {
        redirectToLogin();
        return;
    }

    const currentUser = users.find(
        user =>
            user &&
            typeof user === "object" &&
            user.id === session.userId
    );

    if (
        !currentUser ||
        currentUser.role !== "student" ||
        currentUser.isActive === false
    ) {
        redirectToLogin();
        return;
    }

    const userId = String(currentUser.id);
    const pomodoroHistoryKey =
        `studyflow_pomodoro_history_${encodeURIComponent(userId)}`;

    const elements = {
        welcomeName: document.getElementById("welcome-name"),
        profileName: document.getElementById("profile-name"),
        profileAvatar: document.getElementById("profile-avatar"),
        currentDate: document.getElementById("current-date"),

        totalCourses: document.getElementById("total-courses"),
        totalTasks: document.getElementById("total-tasks"),
        completedTasks: document.getElementById("completed-tasks"),
        studyHours: document.getElementById("study-hours"),

        todayEmpty: document.getElementById("today-empty"),
        todayTaskList: document.getElementById("today-task-list"),

        deadlinesEmpty: document.getElementById("deadlines-empty"),
        deadlineList: document.getElementById("deadline-list"),

        todayScheduleEmpty: document.getElementById("today-schedule-empty"),
        todayScheduleList: document.getElementById("today-schedule-list"),

        courseProgressEmpty: document.getElementById("course-progress-empty"),
        courseProgressList: document.getElementById("course-progress-list"),

        weeklyHours: document.getElementById("weekly-hours"),
        weeklyChart: document.getElementById("weekly-chart"),

        recentActivityEmpty: document.getElementById("recent-activity-empty"),
        recentActivityList: document.getElementById("recent-activity-list"),

        logoutButton: document.getElementById("logout-button"),

        sidebar: document.getElementById("sidebar"),
        menuToggle: document.getElementById("menu-toggle"),
        sidebarOverlay: document.getElementById("sidebar-overlay")
    };


    const fullName =
        typeof currentUser.fullName === "string"
            ? currentUser.fullName.trim()
            : "Student";

    const firstName = fullName.split(/\s+/)[0] || "Student";

    function setText(element, value) {
        if (element) {
            element.textContent = value;
        }
    }

    setText(elements.welcomeName, firstName);
    setText(elements.profileName, fullName || "Student");

    StudyFlowStorage.renderProfileAvatar(elements.profileAvatar, currentUser);

    setText(
        elements.currentDate,
        new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        })
    );


function getLocalDateString(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

function parseLocalDate(value) {
        if (!value) {
            return null;
        }

        const dateString = String(value).trim();

        if (!dateString) {
            return null;
        }

        const datePart = dateString.slice(0, 10);
        const parts = datePart.split("-").map(Number);

        if (
            parts.length === 3 &&
            parts.every(Number.isInteger)
        ) {
            const [year, month, day] = parts;
            const date = new Date(year, month - 1, day);

            if (
                date.getFullYear() === year &&
                date.getMonth() === month - 1 &&
                date.getDate() === day
            ) {
                return date;
            }
        }

        const parsedDate = new Date(dateString);

        return Number.isNaN(parsedDate.getTime())
            ? null
            : parsedDate;
    }

function getTaskDate(task) {
        return parseLocalDate(task.dueDate);
    }



function getStudentRecords(key) {
        const records = StudyFlowStorage.get(key, []);

        if (!Array.isArray(records)) {
            return [];
        }

        return records.filter(
            record =>
                record &&
                typeof record === "object" &&
                !Array.isArray(record) &&
                record.userId === session.userId
        );
    }

    let studentCourses = getStudentRecords("studyflow_courses");
    let studentTasks = getStudentRecords("studyflow_tasks");
    let studentSessions = getStudentRecords("studyflow_schedule");


function getTaskStatus(task) {
        return String(task.status || "").trim().toLowerCase();
    }

function isTaskCompleted(task) {
        return (
            task.completed === true ||
            getTaskStatus(task) === "completed"
        );
    }

function isSessionCompleted(studySession) {
        return (
            String(studySession.status || "").trim().toLowerCase() ===
            "completed"
        );
    }

function getTaskTitle(task) {
        return task.title || "Untitled task";
    }

function getSessionDuration(studySession) {
        if (
            !studySession.startTime ||
            !studySession.endTime
        ) {
            return 0;
        }

        const startParts = String(studySession.startTime)
            .split(":")
            .map(Number);

        const endParts = String(studySession.endTime)
            .split(":")
            .map(Number);

        if (
            startParts.length !== 2 ||
            endParts.length !== 2
        ) {
            return 0;
        }

        const [startHour, startMinute] = startParts;
        const [endHour, endMinute] = endParts;

        const isValidTime = (hour, minute) =>
            Number.isInteger(hour) &&
            Number.isInteger(minute) &&
            hour >= 0 &&
            hour <= 23 &&
            minute >= 0 &&
            minute <= 59;

        if (
            !isValidTime(startHour, startMinute) ||
            !isValidTime(endHour, endMinute)
        ) {
            return 0;
        }

        const start = startHour * 60 + startMinute;
        const end = endHour * 60 + endMinute;

        return end > start ? end - start : 0;
    }

function formatHours(minutes) {
        return `${(minutes / 60).toFixed(1)}h`;
    }


function renderStatistics() {
        const completedStudentTasks = studentTasks.filter(
            isTaskCompleted
        );

        setText(
            elements.totalCourses,
            studentCourses.filter(course => course.isArchived !== true).length
        );
        setText(elements.totalTasks, studentTasks.length);

        setText(
            elements.completedTasks,
            completedStudentTasks.length
        );

        const totalMinutes = studentSessions
            .filter(isSessionCompleted)
            .reduce((total, studySession) => {
                return total + getSessionDuration(studySession);
            }, 0);

        setText(
            elements.studyHours,
            formatHours(totalMinutes)
        );
    }



function renderTodayTasks() {
        if (!elements.todayTaskList || !elements.todayEmpty) {
            return;
        }

        const today = getLocalDateString();

        const todaysTasks = studentTasks.filter(task => {
            const taskDate = getTaskDate(task);

            return (
                taskDate &&
                getLocalDateString(taskDate) === today
            );
        });

        elements.todayTaskList.replaceChildren();

        if (todaysTasks.length === 0) {
            elements.todayEmpty.style.display = "flex";
            return;
        }

        elements.todayEmpty.style.display = "none";

        todaysTasks.forEach(task => {
            const completedTask = isTaskCompleted(task);

            const item = document.createElement("div");
            item.className = `task-item ${completedTask ? "task-done" : ""}`;

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "task-check";
            checkbox.checked = completedTask;
            checkbox.disabled = true;

            checkbox.setAttribute(
                "aria-label",
                `Task: ${getTaskTitle(task)}`
            );

            const info = document.createElement("div");
            info.className = "task-item-info";

            const title = document.createElement("strong");
            title.textContent = getTaskTitle(task);

            const description = document.createElement("span");

            description.textContent = completedTask
                ? "Completed"
                : "Scheduled for today";

            info.append(title, description);
            item.append(checkbox, info);

            elements.todayTaskList.appendChild(item);
        });
    }


function renderUpcomingDeadlines() {
        if (!elements.deadlineList || !elements.deadlinesEmpty) {
            return;
        }

        const today = getLocalDateString();

        const upcomingTasks = studentTasks
            .filter(task => {
                const dueDate = getTaskDate(task);

                if (!dueDate || isTaskCompleted(task)) {
                    return false;
                }

                return getLocalDateString(dueDate) >= today;
            })
            .sort((a, b) => {
                return getTaskDate(a) - getTaskDate(b);
            })
            .slice(0, 5);

        elements.deadlineList.replaceChildren();

        if (upcomingTasks.length === 0) {
            elements.deadlinesEmpty.style.display = "flex";
            return;
        }

        elements.deadlinesEmpty.style.display = "none";

        upcomingTasks.forEach(task => {
            const item = document.createElement("div");
            item.className = "deadline-item";

            const info = document.createElement("div");
            info.className = "deadline-item-info";

            const title = document.createElement("strong");
            title.textContent = getTaskTitle(task);

            const category = document.createElement("span");
            category.textContent =
                task.courseName || "Study task";

            const date = document.createElement("span");
            date.className = "deadline-date";

            date.textContent = getTaskDate(task).toLocaleDateString(
                "en-US",
                {
                    month: "short",
                    day: "numeric"
                }
            );

            info.append(title, category);
            item.append(info, date);

            elements.deadlineList.appendChild(item);
        });
    }


function renderWeeklyActivity() {
        if (!elements.weeklyChart) {
            return;
        }

        const today = new Date();
        const dayOfWeek = today.getDay();

        const monday = new Date(today);

        monday.setDate(
            today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1)
        );

        monday.setHours(0, 0, 0, 0);

        const dayNames = [
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri",
            "Sat",
            "Sun"
        ];

        const dailyMinutes = Array(7).fill(0);

        const completedSessions = studentSessions.filter(
            isSessionCompleted
        );

        completedSessions.forEach(studySession => {
            if (!studySession.date) {
                return;
            }

            const sessionDate = parseLocalDate(studySession.date);

            if (!sessionDate) {
                return;
            }

            const sessionDay = Date.UTC(
                sessionDate.getFullYear(),
                sessionDate.getMonth(),
                sessionDate.getDate()
            );

            const mondayDay = Date.UTC(
                monday.getFullYear(),
                monday.getMonth(),
                monday.getDate()
            );

            const dayDifference = Math.round(
                (sessionDay - mondayDay) / 86400000
            );

            if (dayDifference >= 0 && dayDifference < 7) {
                dailyMinutes[dayDifference] +=
                    getSessionDuration(studySession);
            }
        });

        const weeklyTotal = dailyMinutes.reduce(
            (total, minutes) => total + minutes,
            0
        );

        setText(
            elements.weeklyHours,
            formatHours(weeklyTotal)
        );

        const columns = elements.weeklyChart.querySelectorAll(
            ".chart-column"
        );

        const maximumMinutes = Math.max(...dailyMinutes, 1);

        columns.forEach((column, index) => {
            if (index >= 7) {
                return;
            }

            const bar = column.querySelector(".chart-track span");
            const dayLabel = column.querySelector("span:last-child");

            const minutes = dailyMinutes[index];

            const percentage =
                minutes === 0
                    ? 0
                    : (minutes / maximumMinutes) * 100;

            if (bar) {
                bar.style.height = `${percentage}%`;
            }

            if (dayLabel) {
                dayLabel.textContent = dayNames[index];
            }

            column.title =
                `${dayNames[index]}: ${formatHours(minutes)}`;
        });
    }

function isValidClockTime(value) {
        return typeof value === "string" &&
            /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
    }

function formatClockTime(value) {
        if (!isValidClockTime(value)) {
            return "";
        }

        const [hours, minutes] = value.split(":").map(Number);
        const time = new Date();
        time.setHours(hours, minutes, 0, 0);

        return time.toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit"
        });
    }

function renderTodaySchedule() {
        if (!elements.todayScheduleList || !elements.todayScheduleEmpty) {
            return;
        }

        const today = getLocalDateString();
        const coursesById = new Map(
            studentCourses
                .filter(course => course.id != null)
                .map(course => [String(course.id), course])
        );
        const sessions = studentSessions
            .filter(studySession =>
                studySession.date === today &&
                isValidClockTime(studySession.startTime) &&
                isValidClockTime(studySession.endTime) &&
                studySession.endTime > studySession.startTime
            )
            .sort((first, second) =>
                first.startTime.localeCompare(second.startTime)
            );

        elements.todayScheduleList.replaceChildren();

        sessions.forEach(studySession => {
            const course = coursesById.get(String(studySession.courseId));
            const item = document.createElement("article");
            item.className = "today-schedule-item";

            const time = document.createElement("div");
            time.className = "today-schedule-time";

            const start = document.createElement("strong");
            start.textContent = formatClockTime(studySession.startTime);

            const end = document.createElement("span");
            end.textContent = `to ${formatClockTime(studySession.endTime)}`;
            time.append(start, end);

            const details = document.createElement("div");
            details.className = "today-schedule-details";

            const title = document.createElement("strong");
            title.textContent =
                studySession.topic ||
                course?.name ||
                "Study session";

            const courseName = document.createElement("span");
            courseName.textContent = course?.name || "Study session";
            details.append(title, courseName);

            item.append(time, details);

            const status = String(studySession.status || "").trim();
            if (status) {
                const badge = document.createElement("span");
                badge.className =
                    `schedule-status ${status.toLowerCase().replace(/\s+/g, "-")}`;
                badge.textContent = status;
                item.appendChild(badge);
            }

            elements.todayScheduleList.appendChild(item);
        });

        const hasSessions = sessions.length > 0;
        elements.todayScheduleEmpty.hidden = hasSessions;
        elements.todayScheduleList.hidden = !hasSessions;
    }

function renderCourseProgress() {
        if (!elements.courseProgressList || !elements.courseProgressEmpty) {
            return;
        }

        const activeCourses = studentCourses.filter(
            course => course.isArchived !== true
        );

        elements.courseProgressList.replaceChildren();

        activeCourses.forEach(course => {
            const courseTasks = studentTasks.filter(
                task =>
                    course.id != null &&
                    task.courseId != null &&
                    String(task.courseId) === String(course.id)
            );
            const completedTasks = courseTasks.filter(isTaskCompleted).length;
            const item = document.createElement("article");
            item.className = "course-progress-item";

            const heading = document.createElement("div");
            heading.className = "course-progress-heading";

            const name = document.createElement("strong");
            name.textContent = course.name || "Untitled course";
            heading.appendChild(name);

            if (courseTasks.length > 0) {
                const percentage = Math.round(
                    (completedTasks / courseTasks.length) * 100
                );
                const percentageLabel = document.createElement("span");
                percentageLabel.textContent = `${percentage}%`;
                heading.appendChild(percentageLabel);

                const track = document.createElement("div");
                track.className = "course-progress-track";
                track.setAttribute("role", "progressbar");
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                track.setAttribute("aria-valuenow", String(percentage));
                track.setAttribute(
                    "aria-label",
                    `${course.name || "Course"} task completion`
                );

                const fill = document.createElement("span");
                fill.className = "course-progress-fill";
                fill.style.width = `${percentage}%`;
                track.appendChild(fill);

                const summary = document.createElement("small");
                summary.textContent =
                    `${completedTasks} of ${courseTasks.length} tasks completed`;
                item.append(heading, track, summary);
            } else {
                const status = document.createElement("span");
                status.className = "course-progress-untracked";
                status.textContent = "No tasks linked yet";
                item.append(heading, status);
            }

            elements.courseProgressList.appendChild(item);
        });

        elements.courseProgressEmpty.hidden = activeCourses.length > 0;
        elements.courseProgressList.hidden = activeCourses.length === 0;
    }

function parseActivityTimestamp(value) {
        if (typeof value !== "string" || !value.trim()) {
            return null;
        }

        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

function getPomodoroHistory() {
        const history = StudyFlowStorage.get(pomodoroHistoryKey, []);
        if (!Array.isArray(history)) {
            return [];
        }

        const seenIds = new Set();
        return history.filter(record => {
            if (
                !record ||
                typeof record !== "object" ||
                String(record.userId) !== userId ||
                record.mode !== "focus" ||
                !Number.isInteger(record.durationMinutes) ||
                record.durationMinutes <= 0 ||
                !parseActivityTimestamp(record.completedAt) ||
                record.id == null
            ) {
                return false;
            }

            const recordId = String(record.id);
            if (seenIds.has(recordId)) {
                return false;
            }

            seenIds.add(recordId);
            return true;
        });
    }

function formatActivityDate(date) {
        return date.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit"
        });
    }

function renderRecentActivity() {
        if (!elements.recentActivityList || !elements.recentActivityEmpty) {
            return;
        }

        const activities = [];
        const addActivity = (dateValue, label, title, href, icon) => {
            const date = parseActivityTimestamp(dateValue);
            if (!date) return;

            activities.push({ date, label, title, href, icon });
        };

        studentTasks.forEach(task => {
            addActivity(
                task.createdAt,
                "New task",
                task.title || "Untitled task",
                "tasks.html",
                "check-circle.svg"
            );

            if (isTaskCompleted(task)) {
                addActivity(
                    task.completedAt,
                    "Completed task",
                    task.title || "Untitled task",
                    "tasks.html",
                    "award.svg"
                );
            }
        });

        studentCourses.forEach(course => {
            addActivity(
                course.createdAt,
                "New course",
                course.name || "Untitled course",
                "courses.html",
                "book-open.svg"
            );
        });

        studentSessions.forEach(studySession => {
            const course = studentCourses.find(
                item =>
                    item.id != null &&
                    studySession.courseId != null &&
                    String(item.id) === String(studySession.courseId)
            );
            addActivity(
                studySession.createdAt,
                "Added a study session",
                studySession.topic || course?.name || "Study session",
                "schedule.html",
                "calendar.svg"
            );
        });

        getPomodoroHistory().forEach(record => {
            addActivity(
                record.completedAt,
                "Completed focus session",
                `${record.durationMinutes} minutes of focused study`,
                "progress.html",
                "clock.svg"
            );
        });

        activities.sort((first, second) => second.date - first.date);
        const recentActivities = activities.slice(0, 6);
        elements.recentActivityList.replaceChildren();

        recentActivities.forEach(activity => {
            const item = document.createElement("a");
            item.className = "recent-activity-item";
            item.href = activity.href;

            const icon = document.createElement("span");
            icon.className = "recent-activity-icon";

            const image = document.createElement("img");
            image.src = `../assets/icons/${activity.icon}`;
            image.alt = "";
            image.setAttribute("aria-hidden", "true");
            icon.appendChild(image);

            const details = document.createElement("span");
            details.className = "recent-activity-details";

            const title = document.createElement("strong");
            title.textContent = activity.title;

            const label = document.createElement("small");
            label.textContent = activity.label;
            details.append(title, label);

            const date = document.createElement("time");
            date.dateTime = activity.date.toISOString();
            date.textContent = formatActivityDate(activity.date);

            item.append(icon, details, date);
            elements.recentActivityList.appendChild(item);
        });

        const hasActivities = recentActivities.length > 0;
        elements.recentActivityEmpty.hidden = hasActivities;
        elements.recentActivityList.hidden = !hasActivities;
    }


    if (elements.logoutButton) {
        elements.logoutButton.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;

            StudyFlowStorage.clearSession();
            window.location.href = "login.html";
        });
    }


function closeSidebar() {
        if (elements.sidebar) {
            elements.sidebar.classList.remove("sidebar-open");
        }

        if (elements.sidebarOverlay) {
            elements.sidebarOverlay.classList.remove("overlay-visible");
        }

        if (elements.menuToggle) {
            elements.menuToggle.setAttribute(
                "aria-expanded",
                "false"
            );
        }
    }

    if (elements.menuToggle && elements.sidebar) {
        elements.menuToggle.addEventListener("click", () => {
            const isOpen = elements.sidebar.classList.toggle(
                "sidebar-open"
            );

            if (elements.sidebarOverlay) {
                elements.sidebarOverlay.classList.toggle(
                    "overlay-visible",
                    isOpen
                );
            }

            elements.menuToggle.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        });
    }

    if (elements.sidebarOverlay) {
        elements.sidebarOverlay.addEventListener(
            "click",
            closeSidebar
        );
    }

    if (elements.sidebar) {
        elements.sidebar.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", closeSidebar);
        });
    }

    function renderDashboard() {
        renderStatistics();
        renderTodayTasks();
        renderUpcomingDeadlines();
        renderWeeklyActivity();
        renderTodaySchedule();
        renderCourseProgress();
        renderRecentActivity();
    }

    window.addEventListener("storage", event => {
        if (event.key === pomodoroHistoryKey) {
            renderRecentActivity();
            return;
        }

        const recordKeys = {
            "studyflow_courses": "courses",
            "studyflow_tasks": "tasks",
            "studyflow_schedule": "sessions"
        };

        if (
            event.key === null ||
            !Object.prototype.hasOwnProperty.call(recordKeys, event.key)
        ) {
            return;
        }

        if (event.key === "studyflow_courses") {
            studentCourses = getStudentRecords("studyflow_courses");
        } else if (event.key === "studyflow_tasks") {
            studentTasks = getStudentRecords("studyflow_tasks");
        } else if (event.key === "studyflow_schedule") {
            studentSessions = getStudentRecords("studyflow_schedule");
        }

        renderDashboard();
    });

    window.addEventListener("studyflow:pomodoro-history-changed", event => {
        if (event.detail?.userId !== userId) {
            return;
        }

        renderRecentActivity();
    });

    window.addEventListener("pageshow", event => {
        if (!event.persisted) {
            return;
        }

        studentCourses = getStudentRecords("studyflow_courses");
        studentTasks = getStudentRecords("studyflow_tasks");
        studentSessions = getStudentRecords("studyflow_schedule");
        renderDashboard();
    });

    renderDashboard();

});