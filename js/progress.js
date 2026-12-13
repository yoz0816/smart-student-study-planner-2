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

        consistencyMetrics: document.getElementById("study-consistency-metrics"),
        consistencyEmpty: document.getElementById("study-consistency-empty"),
        currentStudyStreak: document.getElementById("current-study-streak"),
        longestStudyStreak: document.getElementById("longest-study-streak"),
        completedStudyDays: document.getElementById("completed-study-days"),
        averageStudyDay: document.getElementById("average-study-day"),
        mostProductiveWeekday: document.getElementById("most-productive-weekday"),
        mostProductiveWeekdayTime: document.getElementById("most-productive-weekday-time"),

        weeklyChart: document.getElementById("weekly-activity-chart"),
        weeklyStudyTotal: document.getElementById("weekly-study-total"),
        weeklyMostProductive: document.getElementById("weekly-most-productive")
    };


    const userName = currentUser.fullName || "Student";
    elements.profileName.textContent = userName;
    StudyFlowStorage.renderProfileAvatar(elements.profileAvatar, currentUser);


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
        const seenIds = new Set();

        return courses.filter(course => {
            if (
                !course ||
                typeof course !== "object" ||
                Array.isArray(course) ||
                course.userId !== session.userId ||
                course.isArchived === true
            ) {
                return false;
            }

            if (course.id === undefined || course.id === null) {
                return true;
            }

            const id = String(course.id);
            if (seenIds.has(id)) {
                return false;
            }

            seenIds.add(id);
            return true;
        });
    }


function getMyTasks() {
        const seenIds = new Set();

        return tasks.filter(task => {
            if (
                !task ||
                typeof task !== "object" ||
                Array.isArray(task) ||
                task.userId !== session.userId
            ) {
                return false;
            }

            if (task.id === undefined || task.id === null) {
                return true;
            }

            const id = String(task.id);
            if (seenIds.has(id)) {
                return false;
            }

            seenIds.add(id);
            return true;
        });
    }


function getMySessions() {
        return sessions.filter(item =>
            item &&
            typeof item === "object" &&
            !Array.isArray(item) &&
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
        const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
        const startMatch = timePattern.exec(String(startTime || ""));
        const endMatch = timePattern.exec(String(endTime || ""));

        if (!startMatch || !endMatch) {
            return 0;
        }

        const startMinutes =
            Number(startMatch[1]) * 60 + Number(startMatch[2]);

        const endMinutes =
            Number(endMatch[1]) * 60 + Number(endMatch[2]);

        const duration = endMinutes - startMinutes;
        return duration > 0 ? duration : 0;
    }


function isValidDateString(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day;
    }


function getDateOrdinal(dateString) {
        const [year, month, day] = dateString.split("-").map(Number);
        return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    }


function getCompletedStudySessions(mySessions) {
        const today = getLocalDateString();
        const seenIds = new Set();
        const completed = [];

        mySessions.forEach(item => {
            const status = String(item.status || "").trim().toLowerCase();
            const date = item.date;
            const durationMinutes = getDuration(item.startTime, item.endTime);

            if (
                status !== "completed" ||
                !isValidDateString(date) ||
                date > today ||
                durationMinutes <= 0
            ) {
                return;
            }

            const id = item.id === undefined || item.id === null
                ? JSON.stringify(item)
                : String(item.id);

            if (seenIds.has(id)) {
                return;
            }

            seenIds.add(id);
            completed.push({
                record: item,
                date,
                durationMinutes
            });
        });

        return completed;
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


function renderStudyTime(completedSessions) {
        const totalMinutes = completedSessions.reduce(
            (total, item) => total + item.durationMinutes,
            0
        );

        elements.studyHours.textContent = formatDuration(totalMinutes);
        elements.studyMinutes.textContent = `${totalMinutes} minutes recorded`;
        elements.completedSessions.textContent = completedSessions.length;
    }


function getCourseProgressRecords(myCourses, myTasks) {
        return myCourses.map(course => {
            const courseTasks = myTasks.filter(task =>
                task.courseId !== undefined &&
                task.courseId !== null &&
                course.id !== undefined &&
                course.id !== null &&
                String(task.courseId) === String(course.id)
            );
            const completedTasks = courseTasks.filter(task =>
                getTaskStatus(task) === "Completed"
            ).length;
            const totalTasks = courseTasks.length;

            return {
                course,
                totalTasks,
                completedTasks,
                remainingTasks: totalTasks - completedTasks,
                completionRate: totalTasks > 0
                    ? Math.round((completedTasks / totalTasks) * 100)
                    : null
            };
        });
    }


function createCourseProgressItem(progress) {
        const { course, totalTasks, completedTasks, remainingTasks, completionRate } = progress;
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
        percentageLabel.textContent = completionRate === null
            ? "No tasks"
            : `${completionRate}%`;
        top.append(info, percentageLabel);

        if (completionRate === null) {
            const noTasks = document.createElement("p");
            noTasks.className = "course-progress-no-data";
            noTasks.textContent = "No tasks are linked to this course yet.";
            item.append(top, noTasks);
            return item;
        }

        const track = document.createElement("div");
        track.className = "course-progress-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        track.setAttribute("aria-valuenow", completionRate);
        track.setAttribute(
            "aria-label",
            `${course.name || "Course"} task completion`
        );

        const fill = document.createElement("div");
        fill.className = "course-progress-fill";
        fill.style.width = `${completionRate}%`;
        track.appendChild(fill);

        const bottom = document.createElement("div");
        bottom.className = "course-progress-bottom";
        const completedLabel = document.createElement("span");
        completedLabel.textContent = `${completedTasks} of ${totalTasks} tasks completed`;
        const remainingLabel = document.createElement("span");
        remainingLabel.textContent = `${remainingTasks} remaining`;
        bottom.append(completedLabel, remainingLabel);
        item.append(top, track, bottom);
        return item;
    }


function renderCourseProgress(courseProgress) {
        elements.courseProgressList.replaceChildren();

        elements.courseProgressCount.textContent =
            `${courseProgress.length} ${courseProgress.length === 1 ? "course" : "courses"}`;

        elements.courseProgressEmpty.hidden = courseProgress.length > 0;
        elements.courseProgressList.hidden = courseProgress.length === 0;

        courseProgress.forEach(progress => {
            elements.courseProgressList.appendChild(
                createCourseProgressItem(progress)
            );
        });
    }


function getStudyConsistency(completedSessions) {
        const minutesByDate = new Map();
        const minutesByWeekday = Array(7).fill(0);

        completedSessions.forEach(session => {
            minutesByDate.set(
                session.date,
                (minutesByDate.get(session.date) || 0) + session.durationMinutes
            );

            const weekdayIndex =
                (new Date(`${session.date}T00:00:00Z`).getUTCDay() + 6) % 7;
            minutesByWeekday[weekdayIndex] += session.durationMinutes;
        });

        const dateOrdinals = [...minutesByDate.keys()]
            .map(getDateOrdinal)
            .sort((left, right) => left - right);
        const studyDateOrdinals = new Set(dateOrdinals);

        let longestStreak = 0;
        let currentStreakLength = 0;
        let previousOrdinal = null;

        dateOrdinals.forEach(ordinal => {
            currentStreakLength = previousOrdinal !== null && ordinal === previousOrdinal + 1
                ? currentStreakLength + 1
                : 1;
            longestStreak = Math.max(longestStreak, currentStreakLength);
            previousOrdinal = ordinal;
        });

        const todayOrdinal = getDateOrdinal(getLocalDateString());
        let currentStreak = 0;
        let streakDate = minutesByDate.has(getLocalDateString())
            ? todayOrdinal
            : todayOrdinal - 1;

        while (studyDateOrdinals.has(streakDate)) {
            currentStreak++;
            streakDate--;
        }

        const weekdayNames = Array.from({ length: 7 }, (_, index) =>
            new Date(Date.UTC(2024, 0, index + 1)).toLocaleDateString(undefined, {
                weekday: "long",
                timeZone: "UTC"
            })
        );
        const maxWeekdayMinutes = Math.max(...minutesByWeekday, 0);
        const mostProductiveWeekdays = maxWeekdayMinutes > 0
            ? weekdayNames.filter((_, index) =>
                minutesByWeekday[index] === maxWeekdayMinutes
            )
            : [];
        const totalMinutes = completedSessions.reduce(
            (total, item) => total + item.durationMinutes,
            0
        );

        return {
            activeDays: minutesByDate.size,
            averageMinutesPerActiveDay: minutesByDate.size > 0
                ? Math.round(totalMinutes / minutesByDate.size)
                : 0,
            currentStreak,
            longestStreak,
            mostProductiveWeekdays,
            mostProductiveWeekdayMinutes: maxWeekdayMinutes
        };
    }


function renderStudyConsistency(stats) {
        const hasStudyHistory = stats.activeDays > 0;
        elements.consistencyMetrics.hidden = !hasStudyHistory;
        elements.consistencyEmpty.hidden = hasStudyHistory;

        if (!hasStudyHistory) {
            return;
        }

        elements.currentStudyStreak.textContent =
            `${stats.currentStreak} ${stats.currentStreak === 1 ? "day" : "days"}`;
        elements.longestStudyStreak.textContent =
            `${stats.longestStreak} ${stats.longestStreak === 1 ? "day" : "days"}`;
        elements.completedStudyDays.textContent = stats.activeDays;
        elements.averageStudyDay.textContent =
            formatShortDuration(stats.averageMinutesPerActiveDay);
        elements.mostProductiveWeekday.textContent =
            stats.mostProductiveWeekdays.length > 0
                ? stats.mostProductiveWeekdays.join(" & ")
                : "--";
        elements.mostProductiveWeekdayTime.textContent =
            stats.mostProductiveWeekdays.length > 0
                ? `${formatDuration(stats.mostProductiveWeekdayMinutes)} total`
                : "No time recorded";
    }


function getWeeklyActivity(completedSessions) {
        const weekStart = getStartOfWeek();
        const minutesByDate = new Map();

        completedSessions.forEach(session => {
            minutesByDate.set(
                session.date,
                (minutesByDate.get(session.date) || 0) + session.durationMinutes
            );
        });

        return Array.from({ length: 7 }, (_, index) => {
            const date = getDateFromOffset(weekStart, index);
            const dateString = getLocalDateString(date);

            return {
                date: dateString,
                label: date.toLocaleDateString(undefined, { weekday: "short" }),
                fullLabel: date.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric"
                }),
                minutes: minutesByDate.get(dateString) || 0
            };
        });
    }


function createWeeklyDay(day, maxMinutes, today, isMostProductive) {
        const wrapper = document.createElement("div");
        wrapper.className = "weekly-chart-day";

        if (day.date === today) {
            wrapper.classList.add("today");
        }

        if (isMostProductive) {
            wrapper.classList.add("most-productive");
        }

        const accessibleLabel =
            `${day.fullLabel}: ${formatDuration(day.minutes)} completed study time`;
        wrapper.title = accessibleLabel;
        wrapper.setAttribute("role", "img");
        wrapper.setAttribute("aria-label", accessibleLabel);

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


function renderWeeklyActivity(completedSessions) {
        const days = getWeeklyActivity(completedSessions);
        const today = getLocalDateString();
        const maxMinutes = Math.max(...days.map(day => day.minutes), 0);
        const totalMinutes = days.reduce(
            (total, day) => total + day.minutes,
            0
        );
        const mostProductiveMinutes = Math.max(...days.map(day => day.minutes), 0);
        const mostProductiveDays = mostProductiveMinutes > 0
            ? days.filter(day => day.minutes === mostProductiveMinutes)
            : [];

        elements.weeklyChart.replaceChildren();
        elements.weeklyChart.setAttribute(
            "aria-label",
            `Completed study time for the week of ${days[0].fullLabel} through ${days[6].fullLabel}`
        );

        days.forEach(day => {
            elements.weeklyChart.appendChild(
                createWeeklyDay(
                    day,
                    maxMinutes,
                    today,
                    mostProductiveMinutes > 0 && day.minutes === mostProductiveMinutes
                )
            );
        });

        elements.weeklyStudyTotal.textContent = `${totalMinutes} minutes`;
        elements.weeklyMostProductive.textContent = mostProductiveDays.length > 0
            ? `Most productive this week: ${mostProductiveDays.map(day => day.label).join(" & ")} (${formatDuration(mostProductiveMinutes)})`
            : "No completed study time recorded this week.";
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

async function handleLogout() {
        if (!await StudyFlowLogout.confirm()) return;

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
        const completedSessions = getCompletedStudySessions(mySessions);
        const courseProgress = getCourseProgressRecords(myCourses, myTasks);
        const studyStats = getStudyConsistency(completedSessions);

        renderSummary(myCourses, myTasks);
        renderStudyTime(completedSessions);
        renderCourseProgress(courseProgress);
        renderStudyConsistency(studyStats);
        renderWeeklyActivity(completedSessions);
    }

    window.addEventListener("storage", event => {
        const keys = [
            COURSES_KEY,
            TASKS_KEY,
            SESSIONS_KEY
        ];

        if (event.key !== null && !keys.includes(event.key)) return;

        try {
            if (event.key === null || event.key === COURSES_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : event.key === null
                        ? StudyFlowStorage.get(COURSES_KEY, [])
                        : [];

                courses = Array.isArray(updated) ? updated : [];
            }

            if (event.key === null || event.key === TASKS_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : event.key === null
                        ? StudyFlowStorage.get(TASKS_KEY, [])
                        : [];

                tasks = Array.isArray(updated) ? updated : [];
            }

            if (event.key === null || event.key === SESSIONS_KEY) {
                const updated = event.newValue
                    ? JSON.parse(event.newValue)
                    : event.key === null
                        ? StudyFlowStorage.get(SESSIONS_KEY, [])
                        : [];

                sessions = Array.isArray(updated) ? updated : [];
            }

            initializeProgress();

        } catch (error) {
            console.error("Could not synchronize progress:", error);
        }
    });

    initializeProgress();

    window.addEventListener("pageshow", event => {
        if (!event.persisted) {
            return;
        }

        courses = StudyFlowStorage.get(COURSES_KEY, []);
        tasks = StudyFlowStorage.get(TASKS_KEY, []);
        sessions = StudyFlowStorage.get(SESSIONS_KEY, []);
        courses = Array.isArray(courses) ? courses : [];
        tasks = Array.isArray(tasks) ? tasks : [];
        sessions = Array.isArray(sessions) ? sessions : [];
        initializeProgress();
    });

});
