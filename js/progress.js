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

        totalCourses: document.getElementById("progress-total-courses"),
        totalTasks: document.getElementById("progress-total-tasks"),
        completedTasks: document.getElementById("progress-completed-tasks"),
        completionRate: document.getElementById("progress-completion-rate"),

        progressRing: document.getElementById("overall-progress-ring"),
        progressPercent: document.getElementById("overall-progress-percent"),

        breakdownCompleted: document.getElementById("breakdown-completed"),
        breakdownInProgress: document.getElementById("breakdown-in-progress"),
        breakdownPending: document.getElementById("breakdown-pending"),

        studyHours: document.getElementById("progress-study-hours"),
        studyMinutes: document.getElementById("progress-study-minutes"),
        completedSessions: document.getElementById("progress-completed-sessions"),

        courseProgressCount: document.getElementById("course-progress-count"),
        courseProgressList: document.getElementById("course-progress-list"),
        courseProgressEmpty: document.getElementById("course-progress-empty"),

        weeklyChart: document.getElementById("weekly-activity-chart"),
        weeklyStudyTotal: document.getElementById("weekly-study-total")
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


    const COURSES_KEY = "studyflow_courses";
    const TASKS_KEY = "studyflow_tasks";
    const SESSIONS_KEY = "studyflow_schedule";

    const coursesData = StudyFlowStorage.get(COURSES_KEY, []);
    const tasksData = StudyFlowStorage.get(TASKS_KEY, []);
    const sessionsData = StudyFlowStorage.get(SESSIONS_KEY, []);

    let courses = Array.isArray(coursesData) ? coursesData : [];
    let tasks = Array.isArray(tasksData) ? tasksData : [];
    let sessions = Array.isArray(sessionsData) ? sessionsData : [];


function getMyCourses() {
        return courses.filter(course =>
            course &&
            course.userId === session.userId &&
            course.isArchived !== true
        );
    }


function getMyTasks() {
        return tasks.filter(task =>
            task &&
            task.userId === session.userId
        );
    }


function getMySessions() {
        return sessions.filter(item =>
            item &&
            item.userId === session.userId
        );
    }


function getLocalDateString(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


function getDuration(startTime, endTime) {
        if (!startTime || !endTime) {
            return 0;
        }

        const startParts = startTime.split(":").map(Number);
        const endParts = endTime.split(":").map(Number);

        if (
            startParts.length !== 2 ||
            endParts.length !== 2 ||
            startParts.some(value => Number.isNaN(value)) ||
            endParts.some(value => Number.isNaN(value))
        ) {
            return 0;
        }

        const startMinutes =
            startParts[0] * 60 + startParts[1];

        const endMinutes =
            endParts[0] * 60 + endParts[1];

        const duration = endMinutes - startMinutes;

        return duration > 0 ? duration : 0;
    }


function formatDuration(minutes) {
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        return `${hours}h ${remainingMinutes}m`;
    }


function formatShortDuration(minutes) {
        if (minutes === 0) {
            return "0m";
        }

        if (minutes < 60) {
            return `${minutes}m`;
        }

        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        return remainingMinutes
            ? `${hours}h ${remainingMinutes}m`
            : `${hours}h`;
    }


function getStartOfWeek(date = new Date()) {
        const start = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        );

        const day = start.getDay();
        const difference = day === 0 ? -6 : 1 - day;
        start.setDate(start.getDate() + difference);
        return start;
    }


function getDateFromOffset(startDate, offset) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + offset);
        return date;
    }


function getTaskStatus(task) {
        const status = String(task.status || "Pending")
            .trim()
            .toLowerCase();

        if (status === "completed") {
            return "Completed";
        }

        if (
            status === "in progress" ||
            status === "in-progress" ||
            status === "in_progress"
        ) {
            return "In Progress";
        }

        return "Pending";
    }


function renderSummary(myCourses, myTasks) {
        const totalTasks = myTasks.length;

        const completed = myTasks.filter(task =>
            getTaskStatus(task) === "Completed"
        ).length;

        const inProgress = myTasks.filter(task =>
            getTaskStatus(task) === "In Progress"
        ).length;

        const pending = myTasks.filter(task =>
            getTaskStatus(task) === "Pending"
        ).length;

        const completionRate = totalTasks > 0
            ? Math.round((completed / totalTasks) * 100)
            : 0;


        elements.totalCourses.textContent = myCourses.length;
        elements.totalTasks.textContent = totalTasks;
        elements.completedTasks.textContent = completed;

        elements.completionRate.textContent =
            `${completionRate}%`;

        elements.progressPercent.textContent =
            `${completionRate}%`;

        elements.progressRing.style.background = `
            conic-gradient(
                var(--accent) 0deg ${completionRate * 3.6}deg,
                var(--bg-elevated) ${completionRate * 3.6}deg 360deg
            )
        `;

        elements.progressRing.setAttribute(
            "aria-label",
            `Overall task completion: ${completionRate} percent`
        );

        elements.breakdownCompleted.textContent = completed;
        elements.breakdownInProgress.textContent = inProgress;
        elements.breakdownPending.textContent = pending;
    }


function renderStudyTime(mySessions) {
        const completedSessions = mySessions.filter(item =>
            String(item.status || "").toLowerCase() === "completed"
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

        elements.studyHours.textContent =
            formatDuration(totalMinutes);

        elements.studyMinutes.textContent =
            `${totalMinutes} minutes recorded`;

        elements.completedSessions.textContent =
            completedSessions.length;
    }


function createCourseProgressItem(course, courseTasks) {
        const completedTasks = courseTasks.filter(task =>
            getTaskStatus(task) === "Completed"
        ).length;

        const totalTasks = courseTasks.length;

        const percentage = totalTasks > 0
            ? Math.round((completedTasks / totalTasks) * 100)
            : 0;


        const item = document.createElement("article");

        item.className = "course-progress-item";
        const top = document.createElement("div");
        top.className = "course-progress-top";
        const info = document.createElement("div");
        info.className = "course-progress-info";
        const code = document.createElement("span");
        code.className = "course-progress-code";
        code.textContent = course.code || "COURSE";
        const title = document.createElement("h3");
        title.textContent = course.name || "Untitled course";
        info.append(code, title);
        const percentageLabel = document.createElement("strong");
        percentageLabel.className = "course-progress-percentage";
        percentageLabel.textContent = `${percentage}%`;
        top.append(info, percentageLabel);

        const track = document.createElement("div");
        track.className = "course-progress-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        track.setAttribute("aria-valuenow", percentage);
        track.setAttribute(
            "aria-label",
            `${course.name || "Course"} task completion`
        );

        const fill = document.createElement("div");
        fill.className = "course-progress-fill";
        fill.style.width = `${percentage}%`;
        track.appendChild(fill);
        const bottom = document.createElement("div");
        bottom.className = "course-progress-bottom";
        const completedLabel = document.createElement("span");
        completedLabel.textContent =
            `${completedTasks} of ${totalTasks} tasks completed`;
        const remainingLabel = document.createElement("span");
        remainingLabel.textContent =
            `${totalTasks - completedTasks} remaining`;
        bottom.append(completedLabel, remainingLabel);
        item.append(top, track, bottom);
        return item;
    }


function renderCourseProgress(myCourses, myTasks) {
        elements.courseProgressList.replaceChildren();

        elements.courseProgressCount.textContent =
            `${myCourses.length} ${myCourses.length === 1 ? "course" : "courses"}`;

        elements.courseProgressEmpty.hidden =
            myCourses.length > 0;

        if (myCourses.length === 0) {
            return;
        }

        myCourses.forEach(course => {
            const courseTasks = myTasks.filter(task =>
                task.courseId === course.id
            );

            elements.courseProgressList.appendChild(
                createCourseProgressItem(course, courseTasks)
            );
        });
    }

function getWeeklyActivity(mySessions) {
        const weekStart = getStartOfWeek();

        const days = [];

        for (let index = 0; index < 7; index++) {
            const date = getDateFromOffset(weekStart, index);

            const dateString = getLocalDateString(date);

            const daySessions = mySessions.filter(item =>
                item.date === dateString &&
                String(item.status || "").toLowerCase() === "completed"
            );

            const totalMinutes = daySessions.reduce(
                (total, item) => {
                    return total + getDuration(
                        item.startTime,
                        item.endTime
                    );
                },
                0
            );

            days.push({
                date: dateString,
                label: date.toLocaleDateString(undefined, {
                    weekday: "short"
                }),
                minutes: totalMinutes
            });
        }

        return days;
    }

function createWeeklyDay(day, maxMinutes, today) {
        const wrapper = document.createElement("div");

        wrapper.className = "weekly-chart-day";

        if (day.date === today) {
            wrapper.classList.add("today");
        }

        const value = document.createElement("span");
        value.className = "weekly-chart-value";
        value.textContent = formatShortDuration(day.minutes);
        const track = document.createElement("div");
        track.className = "weekly-chart-track";
        const bar = document.createElement("div");
        bar.className = "weekly-chart-bar";
        const height = maxMinutes > 0
            ? (day.minutes / maxMinutes) * 100
            : 0;
        bar.style.height = `${height}%`;
        track.appendChild(bar);
        const label = document.createElement("span");
        label.className = "weekly-chart-label";
        label.textContent = day.label;
        wrapper.append(value, track, label);
        return wrapper;
    }


function renderWeeklyActivity(mySessions) {
        const days = getWeeklyActivity(mySessions);

        const today = getLocalDateString();

        const maxMinutes = Math.max(
            ...days.map(day => day.minutes),
            0
        );

        const totalMinutes = days.reduce(
            (total, day) => total + day.minutes,
            0
        );

        elements.weeklyChart.replaceChildren();

        days.forEach(day => {
            elements.weeklyChart.appendChild(
                createWeeklyDay(day, maxMinutes, today)
            );
        });

        elements.weeklyStudyTotal.textContent =
            `${totalMinutes} minutes`;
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


    elements.menuToggle.addEventListener("click", () => {
        if (elements.sidebar.classList.contains("open")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    elements.sidebarOverlay.addEventListener(
        "click",
        closeSidebar
    );

    elements.sidebar.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

function handleLogout() {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) {
            return;
        }

        StudyFlowStorage.clearSession();

        window.location.href = "login.html";
    }

    elements.logoutButton.addEventListener(
        "click",
        handleLogout
    );

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });

function initializeProgress() {
        const myCourses = getMyCourses();
        const myTasks = getMyTasks();
        const mySessions = getMySessions();

        renderSummary(myCourses, myTasks);
        renderStudyTime(mySessions);
        renderCourseProgress(myCourses, myTasks);
        renderWeeklyActivity(mySessions);
    }

    window.addEventListener("storage", event => {
        const keys = [
            COURSES_KEY,
            TASKS_KEY,
            SESSIONS_KEY
        ];

        if (!keys.includes(event.key)) return;

        try {
            if (event.key === COURSES_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : [];

                courses = Array.isArray(updated) ? updated : [];
            }

            if (event.key === TASKS_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : [];

                tasks = Array.isArray(updated) ? updated : [];
            }

            if (event.key === SESSIONS_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : [];

                sessions = Array.isArray(updated) ? updated : [];
            }

            initializeProgress();

        } catch (error) {
            console.error("Could not synchronize progress:", error);
        }
    });

    initializeProgress();

});
