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

    const currentAdmin = allUsers.find(user =>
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
        if (!value) return 0;
        const timestamp = new Date(value).getTime();
        return Number.isFinite(timestamp) ? timestamp : 0;
    }

    const adminName =
        typeof currentAdmin.fullName === "string" &&
        currentAdmin.fullName.trim()
            ? currentAdmin.fullName.trim()
            : "Administrator";

    setText("admin-name", adminName);
    setText("admin-avatar", getInitials(adminName));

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
            user.role === "student" &&
            user.id !== undefined &&
            user.id !== null
        );
    }

function isActive(student) {
        return student.isActive !== false;
    }

function updatePlatformStatistics() {
        const students = getStudents();

        const activeStudents = students.filter(isActive).length;

        const activeStudentIds = new Set(
            students
                .filter(student => student && isActive(student))
                .map(student => String(student.id))
        );

        const activeCourses = courses.filter(course =>
            course &&
            course.isArchived !== true &&
            activeStudentIds.has(String(course.userId))
        );

        
    const activeCourseById = new Map(
        activeCourses.map(course => [
            String(course.id),
            course
        ])
    );

    const activeTasks = tasks.filter(task => {
        const course = activeCourseById.get(
            String(task.courseId)
        );

        return (
            activeStudentIds.has(String(task.userId)) &&
            course &&
            String(course.userId) === String(task.userId)
        );
    });

    const activeSessions = studySessions.filter(item => {
        const course = activeCourseById.get(
            String(item.courseId)
        );

        return (
            activeStudentIds.has(String(item.userId)) &&
            course &&
            String(course.userId) === String(item.userId)
        );
    });


        setText("admin-total-students", students.length);
        setText("admin-total-courses", activeCourses.length);
        setText("admin-total-tasks", activeTasks.length);
        setText("admin-total-sessions", activeSessions.length);
        setText("admin-active-students", activeStudents);
        setText(
            "admin-inactive-students",
            students.length - activeStudents
        );

        setText("sidebar-course-count", activeCourses.length);
        setText("sidebar-task-count", activeTasks.length);
        setText("sidebar-session-count", activeSessions.length);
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

    let searchTerm = "";
    let statusFilter = "all";
    const searchInput = getElement("admin-student-search");
    const statusSelect = getElement("admin-status-filter");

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

        updatePlatformStatistics();
        renderStudents();
        renderRecentStudents();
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
        logoutButton.addEventListener("click", () => {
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
        } else if (event.key === "studyflow_courses") {
            courses = readArray("studyflow_courses");
        } else if (event.key === "studyflow_tasks") {
            tasks = readArray("studyflow_tasks");
        } else if (event.key === "studyflow_schedule") {
            studySessions = readArray("studyflow_schedule");
        } else {
            return;
        }

        updatePlatformStatistics();
        renderRecentStudents();
        renderStudents();
    });

    updatePlatformStatistics();
    renderRecentStudents();
    renderStudents();
});