document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const loginPage = "login.html";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.clearSession !== "function" ||
        typeof StudyFlowStorage.saveUsers !== "function"
    ) {
        window.location.replace(loginPage);
        return;
    }

    let session;
    let allUsers;

    try {
        session = StudyFlowStorage.getSession();
        allUsers = StudyFlowStorage.getUsers();
    } catch (error) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    if (
        !session ||
        session.userId === undefined ||
        session.userId === null ||
        session.role !== "admin" ||
        !Array.isArray(allUsers)
    ) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    allUsers = allUsers.filter(user =>
        user && typeof user === "object" && !Array.isArray(user)
    );

    let currentAdmin = allUsers.find(user =>
        String(user.id) === String(session.userId) &&
        user.role === "admin"
    );

    if (!currentAdmin || currentAdmin.isActive === false) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    const getElement = id => document.getElementById(id);

function setText(id, value) {
        const element = getElement(id);
        if (element) {
            element.textContent = String(value ?? "");
        }
    }

function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

function readArray(key) {
        try {
            if (typeof StudyFlowStorage.get !== "function") {
                return [];
            }

            const value = StudyFlowStorage.get(key, []);

            return Array.isArray(value)
                ? value.filter(item =>
                    item &&
                    typeof item === "object" &&
                    !Array.isArray(item)
                )
                : [];
        } catch (error) {
            console.error(`Unable to read ${key}:`, error);
            return [];
        }
    }

function formatDate(value) {
        if (!value) return "Unknown";
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Unknown";
        }

        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

function getInitials(name) {
        return String(name || "Student")
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("") || "S";
    }

function getValidTimestamp(value) {
        if (value === undefined || value === null || value === "") return null;
        const timestamp = new Date(value).getTime();
        return Number.isFinite(timestamp) ? timestamp : null;
    }

function renderAdminIdentity() {
        const adminName =
            typeof currentAdmin.fullName === "string" &&
            currentAdmin.fullName.trim()
                ? currentAdmin.fullName.trim()
                : "Administrator";

        setText("admin-name", adminName);
        const adminAvatar = getElement("admin-avatar");
        setText("admin-topbar-name", adminName);
        const topbarAvatar = getElement("admin-topbar-avatar");
        if (adminAvatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(adminAvatar, currentAdmin);
        } else {
            setText("admin-avatar", getInitials(adminName));
        }
        if (topbarAvatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(topbarAvatar, currentAdmin);
        } else {
            setText("admin-topbar-avatar", getInitials(adminName));
        }
    }

    renderAdminIdentity();

    setText(
        "admin-current-date",
        new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        })
    );

    let courses = readArray("studyflow_courses");
    let tasks = readArray("studyflow_tasks");
    let studySessions = readArray("studyflow_schedule");

function getStudents() {
        return allUsers.filter(user =>
            user &&
            typeof user === "object" &&
            !Array.isArray(user) &&
            user.role === "student" &&
            user.id !== undefined &&
            user.id !== null &&
            String(user.id).trim() !== ""
        );
    }

function isActive(student) {
        return student.isActive !== false;
    }

function getRecordKey(userId, recordId) {
        if (userId === undefined || userId === null || recordId === undefined || recordId === null) {
            return null;
        }

        return JSON.stringify([String(userId), String(recordId)]);
    }

function getValidDateKey(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return null;
        }

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
            ? value
            : null;
    }

function getDurationMinutes(startTime, endTime) {
        const pattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
        const start = pattern.exec(String(startTime || ""));
        const end = pattern.exec(String(endTime || ""));

        if (!start || !end) return 0;

        const startMinutes = Number(start[1]) * 60 + Number(start[2]);
        const endMinutes = Number(end[1]) * 60 + Number(end[2]);
        return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
    }

function normalizeTaskStatus(value) {
        const status = String(value || "")
            .trim()
            .toLowerCase()
            .replace(/[_-]+/g, " ");

        if (status === "completed") return "Completed";
        if (status === "pending") return "Pending";
        if (status === "in progress") return "In Progress";
        return null;
    }

function normalizeSessionStatus(value) {
        const status = String(value || "").trim().toLowerCase();

        if (status === "planned") return "Planned";
        if (status === "completed") return "Completed";
        if (status === "skipped") return "Skipped";
        return null;
    }

function formatDuration(minutes) {
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        return `${hours}h ${remainingMinutes}m`;
    }

function formatShortDuration(minutes) {
        if (minutes < 60) return `${minutes}m`;

        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
    }

function formatActivityDate(timestamp) {
        return new Date(timestamp).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit"
        });
    }

function buildAcademicReportData() {
        const students = getStudents();
        const studentById = new Map(
            students.map(student => [String(student.id), student])
        );
        const activeCourses = [];
        const courseByOwnerAndId = new Map();

        courses.forEach(course => {
            if (
                !course ||
                course.isArchived === true ||
                course.id === undefined ||
                course.id === null
            ) {
                return;
            }

            const student = studentById.get(String(course.userId));
            const key = getRecordKey(course.userId, course.id);

            if (!student || !key || courseByOwnerAndId.has(key)) return;

            const entry = { record: course, student, key };
            activeCourses.push(entry);
            courseByOwnerAndId.set(key, entry);
        });

        const academicTasks = [];
        const seenTaskIds = new Set();

        tasks.forEach(task => {
            const key = getRecordKey(task.userId, task.id);
            const courseKey = getRecordKey(task.userId, task.courseId);
            const courseEntry = courseKey
                ? courseByOwnerAndId.get(courseKey)
                : null;
            const status = normalizeTaskStatus(task.status);

            if (
                !key ||
                seenTaskIds.has(key) ||
                !courseEntry ||
                !status ||
                String(courseEntry.record.userId) !== String(task.userId)
            ) {
                return;
            }

            seenTaskIds.add(key);
            academicTasks.push({
                record: task,
                student: courseEntry.student,
                course: courseEntry.record,
                status
            });
        });

        const academicSessions = [];
        const seenSessionIds = new Set();

        studySessions.forEach(record => {
            const key = getRecordKey(record.userId, record.id);
            const courseKey = getRecordKey(record.userId, record.courseId);
            const courseEntry = courseKey
                ? courseByOwnerAndId.get(courseKey)
                : null;
            const status = normalizeSessionStatus(record.status);
            const date = getValidDateKey(record.date);
            const durationMinutes = getDurationMinutes(
                record.startTime,
                record.endTime
            );

            if (
                !key ||
                seenSessionIds.has(key) ||
                !courseEntry ||
                !status ||
                !date ||
                durationMinutes <= 0 ||
                String(courseEntry.record.userId) !== String(record.userId)
            ) {
                return;
            }

            seenSessionIds.add(key);
            academicSessions.push({
                record,
                student: courseEntry.student,
                course: courseEntry.record,
                status,
                date,
                durationMinutes
            });
        });

        const today = new Date();
        const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        const completedSessions = academicSessions.filter(session =>
            session.status === "Completed" &&
            session.date <= todayKey
        );
        const studentSummaries = students.map(student => {
            const studentId = String(student.id);
            const studentCourses = activeCourses.filter(entry =>
                String(entry.record.userId) === studentId
            );
            const studentTasks = academicTasks.filter(entry =>
                String(entry.student.id) === studentId
            );
            const studentSessions = academicSessions.filter(entry =>
                String(entry.student.id) === studentId
            );
            const studentCompletedSessions = completedSessions.filter(entry =>
                String(entry.student.id) === studentId
            );
            const completedTasks = studentTasks.filter(entry =>
                entry.status === "Completed"
            ).length;

            return {
                student,
                courses: studentCourses.map(entry => entry.record),
                tasks: studentTasks.map(entry => entry.record),
                sessions: studentSessions.map(entry => entry.record),
                totalCourses: studentCourses.length,
                totalTasks: studentTasks.length,
                completedTasks,
                pendingTasks: studentTasks.filter(entry =>
                    entry.status === "Pending"
                ).length,
                inProgressTasks: studentTasks.filter(entry =>
                    entry.status === "In Progress"
                ).length,
                completionRate: studentTasks.length > 0
                    ? Math.round((completedTasks / studentTasks.length) * 100)
                    : null,
                completedSessions: studentCompletedSessions.length,
                completedStudyMinutes: studentCompletedSessions.reduce(
                    (total, entry) => total + entry.durationMinutes,
                    0
                ),
                hasAcademicRecords:
                    studentCourses.length > 0 ||
                    studentTasks.length > 0 ||
                    studentSessions.length > 0
            };
        });
        const courseSummaries = activeCourses.map(entry => {
            const courseTasks = academicTasks.filter(task =>
                task.course === entry.record
            );
            const courseCompletedSessions = completedSessions.filter(session =>
                session.course === entry.record
            );
            const completedTasks = courseTasks.filter(task =>
                task.status === "Completed"
            ).length;

            return {
                course: entry.record,
                student: entry.student,
                associatedStudents: 1,
                totalTasks: courseTasks.length,
                completedTasks,
                pendingTasks: courseTasks.filter(task =>
                    task.status === "Pending"
                ).length,
                inProgressTasks: courseTasks.filter(task =>
                    task.status === "In Progress"
                ).length,
                completionRate: courseTasks.length > 0
                    ? Math.round((completedTasks / courseTasks.length) * 100)
                    : null,
                completedSessions: courseCompletedSessions.length,
                completedStudyMinutes: courseCompletedSessions.reduce(
                    (total, entry) => total + entry.durationMinutes,
                    0
                ),
                hasAcademicActivity:
                    courseTasks.length > 0 ||
                    academicSessions.some(session => session.course === entry.record)
            };
        });
        const taskCounts = {
            completed: academicTasks.filter(task => task.status === "Completed").length,
            pending: academicTasks.filter(task => task.status === "Pending").length,
            inProgress: academicTasks.filter(task => task.status === "In Progress").length
        };
        const taskCount = academicTasks.length;

        return {
            generatedAt: new Date().toISOString(),
            students: studentSummaries,
            courses: courseSummaries,
            tasks: academicTasks,
            sessions: academicSessions,
            completedSessions,
            totals: {
                registeredStudents: students.length,
                activeStudents: students.filter(isActive).length,
                inactiveStudents: students.filter(student => !isActive(student)).length,
                courses: courseSummaries.length,
                tasks: taskCount,
                sessions: academicSessions.length,
                completedTasks: taskCounts.completed,
                pendingTasks: taskCounts.pending,
                inProgressTasks: taskCounts.inProgress,
                taskCompletionRate: taskCount > 0
                    ? Math.round((taskCounts.completed / taskCount) * 100)
                    : null,
                completedSessions: completedSessions.length,
                completedStudyMinutes: completedSessions.reduce(
                    (total, session) => total + session.durationMinutes,
                    0
                ),
                taskCounts
            }
        };
    }

function updatePlatformStatistics(reportData) {
        const totals = reportData.totals;

        setText("admin-total-students", totals.registeredStudents);
        setText("admin-total-courses", totals.courses);
        setText("admin-total-tasks", totals.tasks);
        setText("admin-total-sessions", totals.sessions);
        setText("admin-active-students", totals.activeStudents);
        setText("admin-inactive-students", totals.inactiveStudents);
        setText("admin-completed-tasks", totals.completedTasks);
        setText("admin-pending-tasks", totals.pendingTasks);
        setText("admin-in-progress-tasks", totals.inProgressTasks);
        setText(
            "admin-task-completion-rate",
            totals.taskCompletionRate === null
                ? "—"
                : `${totals.taskCompletionRate}%`
        );
        setText("admin-completed-study-time", formatDuration(totals.completedStudyMinutes));
        setText("sidebar-course-count", totals.courses);
        setText("sidebar-task-count", totals.tasks);
        setText("sidebar-session-count", totals.sessions);
    }
function renderRecentStudents() {
        const container = getElement("admin-recent-students");
        const emptyState = getElement("admin-recent-empty");
        if (!container || !emptyState) return;

        const recentStudents = getStudents()
            .slice()
            .sort((a, b) =>
                getValidTimestamp(b.createdAt) -
                getValidTimestamp(a.createdAt)
            )
            .slice(0, 4);

        if (!recentStudents.length) {
            container.replaceChildren();
            emptyState.hidden = false;
            return;
        }

        emptyState.hidden = true;
        container.innerHTML = recentStudents.map(student => `
            <div class="admin-recent-item">
                <div class="admin-recent-avatar">
                    ${escapeHTML(getInitials(student.fullName))}
                </div>

                <div class="admin-recent-info">
                    <strong>
                        ${escapeHTML(student.fullName || "Student")}
                    </strong>

                    <span>
                        ${escapeHTML(student.email || "")}
                        · ${formatDate(student.createdAt)}
                    </span>
                </div>
            </div>
        `).join("");
    }

function createTextElement(tagName, className, text) {
        const element = document.createElement(tagName);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = String(text);
        return element;
    }

function createStudentAvatar(student, className = "admin-activity-avatar") {
        const avatar = createTextElement("div", className);
        const name = student.fullName || student.email || "Student";
        const photo = typeof student.profilePhoto === "string" &&
            student.profilePhoto.length <= 1400000 &&
            /^data:image\/(?:jpeg|png|webp);base64,/i.test(student.profilePhoto)
            ? student.profilePhoto
            : "";

        if (photo) {
            const image = document.createElement("img");
            image.src = photo;
            image.alt = `${name}'s profile picture`;
            avatar.appendChild(image);
        } else {
            avatar.textContent = getInitials(name);
        }

        return avatar;
    }

function getStudentDisplayName(student) {
        return student.fullName || student.email || "Student";
    }

function appendDetailRow(container, label, value) {
        const row = createTextElement("div", "admin-summary-detail");
        row.append(
            createTextElement("span", "", label),
            createTextElement("strong", "", value)
        );
        container.appendChild(row);
    }

function renderStudentActivity(reportData) {
        const container = getElement("admin-student-activity-list");
        const emptyState = getElement("admin-student-activity-empty");
        const count = getElement("admin-activity-student-count");
        if (!container || !emptyState || !count) return;

        const query = studentActivitySearchTerm;
        const matchingStudents = reportData.students.filter(summary => {
            const student = summary.student;
            const searchMatch = [
                student.fullName,
                student.studentId,
                student.email
            ].some(value =>
                String(value || "").toLowerCase().includes(query)
            );
            const recordMatch =
                studentActivityFilter === "all" ||
                (studentActivityFilter === "with-records" && summary.hasAcademicRecords) ||
                (studentActivityFilter === "no-records" && !summary.hasAcademicRecords);

            return searchMatch && recordMatch;
        }).sort((left, right) =>
            getStudentDisplayName(left.student).localeCompare(
                getStudentDisplayName(right.student)
            )
        );

        count.textContent =
            `${matchingStudents.length} of ${reportData.students.length} students`;
        container.replaceChildren();
        emptyState.hidden = matchingStudents.length > 0;

        if (matchingStudents.length === 0) {
            const heading = emptyState.querySelector("h3");
            const message = emptyState.querySelector("p");
            if (heading) {
                heading.textContent = reportData.students.length
                    ? "No students found"
                    : "No registered students";
            }
            if (message) {
                message.textContent = reportData.students.length
                    ? "No students match this search or academic-record filter."
                    : "Student academic summaries will appear after students register.";
            }
            return;
        }

        matchingStudents.forEach(summary => {
            const card = createTextElement("article", "admin-activity-card");
            const heading = createTextElement("div", "admin-activity-card-heading");
            const identity = createTextElement("div", "admin-activity-identity");
            const avatar = createStudentAvatar(summary.student);
            const identityCopy = createTextElement("div", "admin-activity-identity-copy");
            const name = createTextElement(
                "h4",
                "",
                getStudentDisplayName(summary.student)
            );
            const studentId = createTextElement(
                "p",
                "",
                `Student ID: ${summary.student.studentId || "Not provided"}`
            );
            identityCopy.append(name, studentId);
            identity.append(avatar, identityCopy);
            heading.appendChild(identity);

            const profileInfo = createTextElement("p", "admin-activity-profile-info");
            const department = summary.student.department || "Department not provided";
            const academicYear = summary.student.academicYear || "Academic year not provided";
            profileInfo.textContent = `${department} · ${academicYear}`;

            const stats = createTextElement("div", "admin-activity-stat-grid");
            [
                ["Courses", summary.totalCourses],
                ["Tasks", summary.totalTasks],
                ["Completed", summary.completedTasks],
                ["Pending", summary.pendingTasks],
                ["In progress", summary.inProgressTasks]
            ].forEach(([label, value]) => {
                const stat = createTextElement("div", "admin-activity-stat");
                stat.append(
                    createTextElement("span", "", label),
                    createTextElement("strong", "", value)
                );
                stats.appendChild(stat);
            });

            const details = document.createElement("details");
            details.className = "admin-activity-details";
            const summaryLabel = createTextElement("summary", "", "View academic summary");
            const detailsGrid = createTextElement("div", "admin-activity-details-grid");
            appendDetailRow(
                detailsGrid,
                "Task completion",
                summary.completionRate === null ? "No task data" : `${summary.completionRate}%`
            );
            appendDetailRow(detailsGrid, "Completed study sessions", summary.completedSessions);
            appendDetailRow(
                detailsGrid,
                "Completed study time",
                formatDuration(summary.completedStudyMinutes)
            );
            appendDetailRow(
                detailsGrid,
                "Email",
                summary.student.email || "Not provided"
            );

            const courseHeading = createTextElement("h5", "admin-activity-courses-heading", "Course breakdown");
            const courseList = createTextElement("ul", "admin-activity-course-list");
            const studentCourses = reportData.courses.filter(course =>
                String(course.student.id) === String(summary.student.id)
            );

            if (studentCourses.length === 0) {
                courseList.appendChild(
                    createTextElement("li", "", "No active courses recorded.")
                );
            } else {
                studentCourses.forEach(course => {
                    const taskProgress = course.completionRate === null
                        ? "No task data"
                        : `${course.completedTasks}/${course.totalTasks} tasks (${course.completionRate}%)`;
                    const courseLine = createTextElement(
                        "li",
                        "",
                        `${course.course.code || "No code"} — ${course.course.name || "Untitled course"}: ${taskProgress}; ${course.completedSessions} completed sessions`
                    );
                    courseList.appendChild(courseLine);
                });
            }

            details.append(summaryLabel, detailsGrid, courseHeading, courseList);
            card.append(heading, profileInfo, stats, details);
            container.appendChild(card);
        });
    }

function createHorizontalChartRow(label, value, maxValue, displayValue, detail) {
        const row = createTextElement("div", "admin-horizontal-chart-row");
        const heading = createTextElement("div", "admin-horizontal-chart-heading");
        heading.append(
            createTextElement("span", "admin-horizontal-chart-label", label),
            createTextElement("strong", "admin-horizontal-chart-value", displayValue)
        );

        const track = createTextElement("div", "admin-horizontal-chart-track");
        const bar = createTextElement("div", "admin-horizontal-chart-fill");
        const width = maxValue > 0
            ? Math.min(100, Math.max(0, (value / maxValue) * 100))
            : 0;
        bar.style.width = `${width}%`;
        track.appendChild(bar);
        row.append(heading, track);

        if (detail) {
            row.appendChild(createTextElement("small", "admin-horizontal-chart-detail", detail));
        }

        row.title = `${label}: ${displayValue}${detail ? `; ${detail}` : ""}`;
        row.setAttribute("role", "img");
        row.setAttribute("aria-label", row.title);
        return row;
    }

function renderStudentActivityChart(reportData) {
        const container = getElement("admin-student-activity-chart");
        const emptyState = getElement("admin-student-activity-chart-empty");
        if (!container || !emptyState) return;

        const activeSummaries = reportData.students
            .filter(summary => summary.completedSessions > 0)
            .sort((left, right) =>
                right.completedStudyMinutes - left.completedStudyMinutes ||
                right.completedSessions - left.completedSessions ||
                getStudentDisplayName(left.student).localeCompare(
                    getStudentDisplayName(right.student)
                )
            )
            .slice(0, 8);

        container.replaceChildren();
        container.hidden = activeSummaries.length === 0;
        emptyState.hidden = activeSummaries.length > 0;

        if (activeSummaries.length === 0) return;

        const maxMinutes = Math.max(
            ...activeSummaries.map(summary => summary.completedStudyMinutes),
            0
        );
        activeSummaries.forEach(summary => {
            container.appendChild(createHorizontalChartRow(
                getStudentDisplayName(summary.student),
                summary.completedStudyMinutes,
                maxMinutes,
                formatDuration(summary.completedStudyMinutes),
                `${summary.completedSessions} completed ${summary.completedSessions === 1 ? "session" : "sessions"}`
            ));
        });
    }

function renderCoursePerformance(reportData) {
        const container = getElement("admin-course-performance-list");
        const emptyState = getElement("admin-course-performance-empty");
        if (!container || !emptyState) return;

        const summaries = reportData.courses.slice().sort((left, right) =>
            String(left.course.name || "").localeCompare(
                String(right.course.name || "")
            )
        );
        container.replaceChildren();
        emptyState.hidden = summaries.length > 0;

        summaries.forEach(summary => {
            const card = createTextElement("article", "admin-course-performance-card");
            const heading = createTextElement("div", "admin-course-performance-heading");
            const titleGroup = createTextElement("div", "admin-course-performance-title");
            const courseCode = createTextElement(
                "span",
                "admin-course-performance-code",
                summary.course.code || "No course code"
            );
            const courseName = createTextElement(
                "h4",
                "",
                summary.course.name || "Untitled course"
            );
            titleGroup.append(courseCode, courseName);
            const rate = createTextElement(
                "strong",
                "admin-course-performance-rate",
                summary.completionRate === null
                    ? "No task data"
                    : `${summary.completionRate}%`
            );
            heading.append(titleGroup, rate);

            const ownerName = getStudentDisplayName(summary.student);
            const owner = createTextElement(
                "p",
                "admin-course-performance-owner",
                `${summary.associatedStudents} associated ${summary.associatedStudents === 1 ? "student" : "students"} · ${ownerName}`
            );
            card.append(heading, owner);

            if (summary.completionRate !== null) {
                const track = createTextElement("div", "admin-course-performance-track");
                track.setAttribute("role", "progressbar");
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                track.setAttribute("aria-valuenow", summary.completionRate);
                track.setAttribute(
                    "aria-label",
                    `${summary.course.name || "Course"} task completion`
                );
                const fill = createTextElement("div", "admin-course-performance-fill");
                fill.style.width = `${summary.completionRate}%`;
                track.appendChild(fill);
                card.appendChild(track);
            }

            const badges = createTextElement("div", "admin-course-performance-badges");
            if (!summary.hasAcademicActivity) {
                badges.appendChild(
                    createTextElement("span", "admin-course-badge empty", "No academic activity")
                );
            } else if (summary.completionRate !== null && summary.completionRate >= 80) {
                badges.appendChild(
                    createTextElement("span", "admin-course-badge positive", "High completion")
                );
            } else if (summary.completionRate !== null && summary.completionRate < 40) {
                badges.appendChild(
                    createTextElement("span", "admin-course-badge attention", "Low completion")
                );
            }

            if (summary.completionRate === null && summary.hasAcademicActivity) {
                badges.appendChild(
                    createTextElement("span", "admin-course-badge neutral", "No task data")
                );
            }
            if (badges.childElementCount > 0) card.appendChild(badges);

            const metrics = createTextElement("div", "admin-course-performance-metrics");
            [
                ["Total tasks", summary.totalTasks],
                ["Completed", summary.completedTasks],
                ["Pending", summary.pendingTasks],
                ["In progress", summary.inProgressTasks],
                ["Completed sessions", summary.completedSessions],
                ["Study time", formatDuration(summary.completedStudyMinutes)]
            ].forEach(([label, value]) => {
                const metric = createTextElement("div", "admin-course-performance-metric");
                metric.append(
                    createTextElement("span", "", label),
                    createTextElement("strong", "", value)
                );
                metrics.appendChild(metric);
            });
            card.appendChild(metrics);
            container.appendChild(card);
        });
    }

function createAdminInsight(tone, title, description) {
        const item = createTextElement("article", `admin-insight-item ${tone}`);
        const marker = createTextElement("span", "admin-insight-marker");
        marker.setAttribute("aria-hidden", "true");
        const copy = createTextElement("div", "admin-insight-copy");
        copy.append(
            createTextElement("strong", "", title),
            createTextElement("p", "", description)
        );
        item.append(marker, copy);
        return item;
    }

function renderAdminInsights(reportData) {
        const container = getElement("admin-insights-list");
        const emptyState = getElement("admin-insights-empty");
        if (!container || !emptyState) return;

        const insights = [];
        const totals = reportData.totals;

        if (totals.tasks > 0) {
            insights.push(createAdminInsight(
                "positive",
                "Overall task completion",
                `${totals.completedTasks} of ${totals.tasks} tasks are complete (${totals.taskCompletionRate}%).`
            ));
        }

        const coursesWithTasks = reportData.courses.filter(course =>
            course.totalTasks > 0
        );
        if (coursesWithTasks.length >= 2) {
            const highestRate = Math.max(
                ...coursesWithTasks.map(course => course.completionRate)
            );
            const highestCourses = coursesWithTasks.filter(course =>
                course.completionRate === highestRate
            );
            insights.push(createAdminInsight(
                highestRate >= 80 ? "positive" : "neutral",
                "Highest course completion",
                `${highestCourses.map(course => course.course.name || "Untitled course").join(", ")}: ${highestRate}% across recorded tasks.`
            ));
        }

        const coursesWithPending = reportData.courses.filter(course =>
            course.pendingTasks > 0
        );
        if (coursesWithPending.length > 0) {
            const highestPending = Math.max(
                ...coursesWithPending.map(course => course.pendingTasks)
            );
            const pendingCourses = coursesWithPending.filter(course =>
                course.pendingTasks === highestPending
            );
            insights.push(createAdminInsight(
                "attention",
                "Most pending tasks",
                `${pendingCourses.map(course => course.course.name || "Untitled course").join(", ")}: ${highestPending} pending ${highestPending === 1 ? "task" : "tasks"}.`
            ));
        }

        const lowCompletionCourses = coursesWithTasks.filter(course =>
            course.completionRate < 40
        );
        if (lowCompletionCourses.length > 0) {
            insights.push(createAdminInsight(
                "attention",
                "Courses below 40% completion",
                `${lowCompletionCourses.length} ${lowCompletionCourses.length === 1 ? "course has" : "courses have"} less than 40% of linked tasks completed.`
            ));
        }

        const strongStudents = reportData.students.filter(student =>
            student.completionRate !== null && student.completionRate >= 80
        );
        if (strongStudents.length > 0) {
            insights.push(createAdminInsight(
                "positive",
                "Strong task completion records",
                `${strongStudents.length} ${strongStudents.length === 1 ? "student has" : "students have"} completed at least 80% of linked tasks.`
            ));
        }

        if (totals.completedStudyMinutes > 0) {
            insights.push(createAdminInsight(
                "neutral",
                "Completed study time",
                `${formatDuration(totals.completedStudyMinutes)} across ${totals.completedSessions} completed study ${totals.completedSessions === 1 ? "session" : "sessions"}.`
            ));
        }

        container.replaceChildren(...insights);
        container.hidden = insights.length === 0;
        emptyState.hidden = insights.length > 0;
    }

function getLocalDateKey(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }

function getWeekStart(date) {
        const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const day = start.getDay();
        start.setDate(start.getDate() + (day === 0 ? -6 : 1 - day));
        return start;
    }

function createVerticalChartColumn(label, minutes, maxMinutes, accessibleLabel) {
        const column = createTextElement("div", "admin-vertical-chart-column");
        column.title = accessibleLabel;
        column.setAttribute("role", "img");
        column.setAttribute("aria-label", accessibleLabel);
        column.appendChild(
            createTextElement("span", "admin-vertical-chart-value", formatShortDuration(minutes))
        );

        const track = createTextElement("div", "admin-vertical-chart-track");
        const bar = createTextElement("div", "admin-vertical-chart-fill");
        bar.style.height = maxMinutes > 0
            ? `${(minutes / maxMinutes) * 100}%`
            : "0%";
        track.appendChild(bar);
        column.append(
            track,
            createTextElement("span", "admin-vertical-chart-label", label)
        );
        return column;
    }

function renderWeeklyStudyChart(reportData) {
        const chart = getElement("admin-weekly-activity-chart");
        const emptyState = getElement("admin-weekly-activity-empty");
        if (!chart || !emptyState) return;

        const weekStart = getWeekStart(new Date());
        const days = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(weekStart);
            date.setDate(date.getDate() + index);
            const dateKey = getLocalDateKey(date);
            const minutes = reportData.completedSessions
                .filter(session => session.date === dateKey)
                .reduce((total, session) => total + session.durationMinutes, 0);

            return {
                dateKey,
                label: date.toLocaleDateString(undefined, { weekday: "short" }),
                fullLabel: date.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric"
                }),
                minutes
            };
        });
        const weeklyMinutes = days.reduce((total, day) => total + day.minutes, 0);

        chart.replaceChildren();
        chart.hidden = weeklyMinutes === 0;
        emptyState.hidden = weeklyMinutes > 0;
        if (weeklyMinutes === 0) return;

        const maxMinutes = Math.max(...days.map(day => day.minutes), 0);
        days.forEach(day => {
            chart.appendChild(createVerticalChartColumn(
                day.label,
                day.minutes,
                maxMinutes,
                `${day.fullLabel}: ${formatDuration(day.minutes)} completed study time`
            ));
        });
    }

function renderMonthlyStudyChart(reportData) {
        const chart = getElement("admin-monthly-activity-chart");
        const emptyState = getElement("admin-monthly-activity-empty");
        if (!chart || !emptyState) return;

        const today = new Date();
        const months = Array.from({ length: 6 }, (_, index) => {
            const date = new Date(today.getFullYear(), today.getMonth() + index - 5, 1);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
            const monthSessions = reportData.completedSessions.filter(session =>
                session.date.slice(0, 7) === key
            );
            const minutes = monthSessions.reduce(
                (total, session) => total + session.durationMinutes,
                0
            );

            return {
                key,
                label: date.toLocaleDateString(undefined, { month: "short" }),
                fullLabel: date.toLocaleDateString(undefined, {
                    month: "long",
                    year: "numeric"
                }),
                sessions: monthSessions.length,
                minutes
            };
        });
        const sessionsInRange = months.reduce(
            (total, month) => total + month.sessions,
            0
        );

        chart.replaceChildren();
        chart.hidden = sessionsInRange === 0;
        emptyState.hidden = sessionsInRange > 0;
        if (sessionsInRange === 0) return;

        const maxMinutes = Math.max(...months.map(month => month.minutes), 0);
        months.forEach(month => {
            chart.appendChild(createVerticalChartColumn(
                month.label,
                month.minutes,
                maxMinutes,
                `${month.fullLabel}: ${formatDuration(month.minutes)} across ${month.sessions} completed ${month.sessions === 1 ? "session" : "sessions"}`
            ));
        });
    }

function renderTaskCompletionChart(reportData) {
        const chart = getElement("admin-task-completion-chart");
        const emptyState = getElement("admin-task-completion-empty");
        if (!chart || !emptyState) return;

        const { completed, pending, inProgress } = reportData.totals.taskCounts;
        const total = completed + pending + inProgress;
        chart.replaceChildren();
        chart.hidden = total === 0;
        emptyState.hidden = total > 0;
        if (total === 0) return;

        const stack = createTextElement("div", "admin-task-status-stack");
        stack.setAttribute("role", "img");
        stack.setAttribute(
            "aria-label",
            `${completed} completed, ${pending} pending, ${inProgress} in progress`
        );
        [
            ["completed", completed],
            ["pending", pending],
            ["in-progress", inProgress]
        ].forEach(([status, count]) => {
            const segment = createTextElement("span", `admin-task-status-segment ${status}`);
            segment.style.width = `${(count / total) * 100}%`;
            stack.appendChild(segment);
        });
        chart.appendChild(stack);

        const legend = createTextElement("div", "admin-task-status-legend");
        [
            ["completed", "Completed", completed],
            ["pending", "Pending", pending],
            ["in-progress", "In progress", inProgress]
        ].forEach(([status, label, count]) => {
            const row = createTextElement("div", "admin-task-status-row");
            const key = createTextElement("span", "admin-task-status-key");
            key.append(
                createTextElement("span", `admin-task-status-dot ${status}`),
                createTextElement("span", "", label)
            );
            row.append(
                key,
                createTextElement("strong", "", `${count} (${Math.round((count / total) * 100)}%)`)
            );
            legend.appendChild(row);
        });
        chart.appendChild(legend);
    }

function renderCourseComparisonChart(reportData) {
        const chart = getElement("admin-course-comparison-chart");
        const emptyState = getElement("admin-course-comparison-empty");
        if (!chart || !emptyState) return;

        const coursesWithTasks = reportData.courses
            .filter(course => course.totalTasks > 0)
            .sort((left, right) =>
                right.completionRate - left.completionRate ||
                String(left.course.name || "").localeCompare(
                    String(right.course.name || "")
                )
            )
            .slice(0, 8);

        chart.replaceChildren();
        chart.hidden = coursesWithTasks.length === 0;
        emptyState.hidden = coursesWithTasks.length > 0;
        if (coursesWithTasks.length === 0) return;

        coursesWithTasks.forEach(summary => {
            chart.appendChild(createHorizontalChartRow(
                summary.course.name || "Untitled course",
                summary.completionRate,
                100,
                `${summary.completionRate}%`,
                `${summary.completedTasks} of ${summary.totalTasks} tasks completed`
            ));
        });
    }

function renderDashboardAnalytics() {
        const reportData = buildAcademicReportData();
        updatePlatformStatistics(reportData);
        renderRecentStudents();
        renderStudentActivity(reportData);
        renderWeeklyStudyChart(reportData);
        renderCoursePerformance(reportData);
    }

    let studentActivitySearchTerm = "";
    let studentActivityFilter = "all";

    let searchTerm = "";
    let statusFilter = "all";
    const searchInput = getElement("admin-student-search");
    const statusSelect = getElement("admin-status-filter");
    const activitySearchInput = getElement("admin-activity-search");
    const activityFilterSelect = getElement("admin-activity-filter");

function getFilteredStudents() {
        return getStudents()
            .filter(student => {
                const name = String(student.fullName || "").toLowerCase();
                const email = String(student.email || "").toLowerCase();

                const matchesSearch =
                    name.includes(searchTerm) ||
                    email.includes(searchTerm);

                const status = isActive(student)
                    ? "active"
                    : "inactive";

                const matchesStatus =
                    statusFilter === "all" ||
                    status === statusFilter;

                return matchesSearch && matchesStatus;
            })
            .sort((a, b) =>
                String(a.fullName || "").localeCompare(
                    String(b.fullName || "")
                )
            );
    }

function renderStudents() {
        const tableBody = getElement("admin-student-table-body");
        const emptyState = getElement("admin-student-empty");
        const countElement = getElement("admin-student-count");
        if (!tableBody || !emptyState) return;

        const students = getFilteredStudents();
        const totalStudents = getStudents().length;

        if (countElement) {
            countElement.textContent =
                `${totalStudents} ${totalStudents === 1
                    ? "student"
                    : "students"}`;
        }

        if (!students.length) {
            tableBody.replaceChildren();
            emptyState.hidden = false;
            return;
        }

        emptyState.hidden = true;
        tableBody.innerHTML = students.map(student => {
            const active = isActive(student);
            const name = escapeHTML(student.fullName || "Student");
            const email = escapeHTML(student.email || "");
            const id = escapeHTML(student.id);
            const initials = escapeHTML(
                getInitials(student.fullName)
            );

            const statusClass = active ? "active" : "inactive";
            const statusText = active ? "Active" : "Deactivated";
            const actionText = active ? "Deactivate" : "Activate";
            const actionClass = active ? "deactivate" : "activate";

            return `
                <tr>
                    <td>
                        <div class="admin-student-identity">
                            <div class="admin-student-avatar">
                                ${initials}
                            </div>

                            <span class="admin-student-name">
                                ${name}
                            </span>
                        </div>
                    </td>
                    <td>${email}</td>
                    <td>${formatDate(student.createdAt)}</td>

                    <td>
                        <span class="admin-status ${statusClass}">
                            ${statusText}
                        </span>
                    </td>

                    <td>
                        <button
                            type="button"
                            class="admin-action-button ${actionClass}"
                            data-action="toggle-status"
                            data-id="${id}"
                            aria-label="${actionText} account for ${name}"
                        >
                            ${actionText}
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

function restoreStudent(
        student,
        previousIsActive,
        previousUpdatedAt
    ) {
        if (previousIsActive === undefined) {
            delete student.isActive;
        } else {
            student.isActive = previousIsActive;
        }

        if (previousUpdatedAt === undefined) {
            delete student.updatedAt;
        } else {
            student.updatedAt = previousUpdatedAt;
        }
    }

function saveStudentChanges(
        student,
        previousIsActive,
        previousUpdatedAt
    ) {
        try {
            const latestUsers = StudyFlowStorage.getUsers();

            if (!Array.isArray(latestUsers)) {
                restoreStudent(
                    student,
                    previousIsActive,
                    previousUpdatedAt
                );

                return false;
            }

            const latestStudent = latestUsers.find(user =>
                user &&
                user.role === "student" &&
                String(user.id) === String(student.id)
            );

            if (!latestStudent) {
                restoreStudent(
                    student,
                    previousIsActive,
                    previousUpdatedAt
                );

                return false;
            }

            latestStudent.isActive = student.isActive;
            latestStudent.updatedAt = student.updatedAt;

            if (StudyFlowStorage.saveUsers(latestUsers) === false) {
                restoreStudent(
                    student,
                    previousIsActive,
                    previousUpdatedAt
                );

                return false;
            }

            const savedUsers = StudyFlowStorage.getUsers();

            const savedStudent = savedUsers.find(user =>
                user &&
                user.role === "student" &&
                String(user.id) === String(student.id)
            );

            if (
                !savedStudent ||
                savedStudent.isActive !== student.isActive
            ) {
                restoreStudent(
                    student,
                    previousIsActive,
                    previousUpdatedAt
                );

                return false;
            }

            allUsers = savedUsers.filter(user =>
                user &&
                typeof user === "object" &&
                !Array.isArray(user)
            );

            return true;

        } catch (error) {
            console.error("Unable to save student changes:", error);

            restoreStudent(
                student,
                previousIsActive,
                previousUpdatedAt
            );

            return false;
        }
    }

function toggleStudentStatus(studentId) {
        const student = getStudents().find(
            user => String(user.id) === String(studentId)
        );

        if (!student) {
            window.alert(
                "The selected student account could not be found."
            );

            return;
        }

        const currentlyActive = isActive(student);

        const action = currentlyActive
            ? "deactivate"
            : "activate";

        const studentName = student.fullName || "this student";

        if (
            !window.confirm(
                `Are you sure you want to ${action} ${studentName}'s account?`
            )
        ) {
            return;
        }

        const previousIsActive = student.isActive;
        const previousUpdatedAt = student.updatedAt;

        student.isActive = !currentlyActive;
        student.updatedAt = new Date().toISOString();

        if (
            !saveStudentChanges(
                student,
                previousIsActive,
                previousUpdatedAt
            )
        ) {
            window.alert(
                "Unable to update the student account. Please try again."
            );

            return;
        }

        renderDashboardAnalytics();
        renderStudents();
    }

    if (searchInput) {
        searchInput.addEventListener("input", event => {
            searchTerm = String(
                event.target.value || ""
            ).trim().toLowerCase();

            renderStudents();
        });
    }

    if (statusSelect) {
        statusSelect.addEventListener("change", event => {
            const value = event.target.value;

            statusFilter = [
                "all",
                "active",
                "inactive"
            ].includes(value)
                ? value
                : "all";

            renderStudents();
        });
    }

    if (activitySearchInput) {
        activitySearchInput.addEventListener("input", event => {
            studentActivitySearchTerm = String(
                event.target.value || ""
            ).trim().toLowerCase();
            const reportData = buildAcademicReportData();
            renderStudentActivity(reportData);
        });
    }

    if (activityFilterSelect) {
        activityFilterSelect.addEventListener("change", event => {
            const value = event.target.value;
            studentActivityFilter = [
                "all",
                "with-records",
                "no-records"
            ].includes(value)
                ? value
                : "all";
            const reportData = buildAcademicReportData();
            renderStudentActivity(reportData);
        });
    }

    const studentTableBody = getElement(
        "admin-student-table-body"
    );

    if (studentTableBody) {
        studentTableBody.addEventListener("click", event => {
            const target = event.target;
            if (!(target instanceof Element)) return;

            const button = target.closest(
                'button[data-action="toggle-status"]'
            );

            if (
                !button ||
                !studentTableBody.contains(button)
            ) {
                return;
            }

            const studentId = button.dataset.id;

            if (studentId) {
                toggleStudentStatus(studentId);
            }
        });
    }

    const logoutButton = getElement("admin-logout");
    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;

            try {
                StudyFlowStorage.clearSession();
            } finally {
                window.location.replace(loginPage);
            }
        });
    }

    window.addEventListener("storage", event => {
        if (!event.key) return;

        if (event.key === "studyflow_users") {
            const latestUsers = StudyFlowStorage.getUsers();

            if (!Array.isArray(latestUsers)) return;

            allUsers = latestUsers.filter(user =>
                user &&
                typeof user === "object" &&
                !Array.isArray(user)
            );

            const updatedAdmin = allUsers.find(user =>
                String(user.id) === String(session.userId) &&
                user.role === "admin"
            );

            if (
                !updatedAdmin ||
                updatedAdmin.isActive === false
            ) {
                StudyFlowStorage.clearSession();
                window.location.replace(loginPage);
                return;
            }

            currentAdmin = updatedAdmin;
            renderAdminIdentity();
        } else if (event.key === "studyflow_courses") {
            courses = readArray("studyflow_courses");
        } else if (event.key === "studyflow_tasks") {
            tasks = readArray("studyflow_tasks");
        } else if (event.key === "studyflow_schedule") {
            studySessions = readArray("studyflow_schedule");
        } else {
            return;
        }

        renderDashboardAnalytics();
        renderStudents();
    });

    renderDashboardAnalytics();
    renderStudents();
});