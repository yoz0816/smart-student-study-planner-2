document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const LOGIN_PAGE = "login.html";
    const get = id => document.getElementById(id);
    const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[ch]);

    if (typeof StudyFlowStorage === "undefined") {
        window.location.replace(LOGIN_PAGE);
        return;
    }


    const session = StudyFlowStorage.getSession();

    if (!session || session.role !== "admin") {
        StudyFlowStorage.clearSession();
        window.location.replace(LOGIN_PAGE);
        return;
    }

    let users = StudyFlowStorage.getUsers();
    let admin = null;

    function verifyAdmin() {
        users = StudyFlowStorage.getUsers();

        admin = Array.isArray(users)
            ? users.find(user =>
                user &&
                String(user.id) === String(session.userId) &&
                user.role === "admin"
            )
            : null;

        if (!admin || admin.isActive === false) {
            StudyFlowStorage.clearSession();
            window.location.replace(LOGIN_PAGE);
            return false;
        }

        return true;
    }

    if (!verifyAdmin()) return;

    const readArray = key => {
        const value = StudyFlowStorage.get(key, []);

        return Array.isArray(value)
            ? value.filter(item =>
                item &&
                typeof item === "object" &&
                !Array.isArray(item)
            )
            : [];
    };

    let students = [];
    let activeStudents = [];
    let activeStudentIds = new Set();
    let studentById = new Map();

    let courses = [];
    let tasks = [];
    let sessions = [];

    function refreshStudentIndex() {
        users = StudyFlowStorage.getUsers();

        students = Array.isArray(users)
            ? users.filter(user =>
                user &&
                user.role === "student" &&
                user.id != null
            )
            : [];

        activeStudents = students.filter(user =>
            user.isActive !== false
        );

        activeStudentIds = new Set(
            activeStudents.map(user => String(user.id))
        );

        studentById = new Map(
            students.map(user => [String(user.id), user])
        );
    }

function refreshAcademicRecords() {
        courses = readArray("studyflow_courses");
        tasks = readArray("studyflow_tasks");
        sessions = readArray("studyflow_schedule");
    }

    refreshStudentIndex();
    refreshAcademicRecords();

    const page = document.body.dataset.adminPage;
    const titleMap = {
        courses: [
            "Courses",
            "All active courses across active student accounts."
        ],

        tasks: [
            "Academic Tasks",
            "All tasks associated with active students and their courses."
        ],

        schedule: [
            "Study Schedule",
            "All study sessions associated with active students and their courses."
        ]
    };

    const [title, description] = titleMap[page] || [
        "Academic Management",
        "Platform academic records."
    ];

    if (!titleMap[page]) return;

    const pageTitle = get("admin-page-title");
    const pageDescription = get("admin-page-description");

    if (pageTitle) {
        pageTitle.textContent = title;
    }

    if (pageDescription) {
        pageDescription.textContent = description;
    }


    const adminName = admin.fullName || "Administrator";

    if (get("admin-name")) {
        get("admin-name").textContent = adminName;
    }

    if (get("admin-avatar")) {
        get("admin-avatar").textContent = adminName
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part[0])
            .join("")
            .toUpperCase();
    }

    const currentDateElement = get("admin-current-date");

    if (currentDateElement) {
        currentDateElement.textContent = new Date().toLocaleDateString(
            undefined,
            {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
            }
        );
    }

    const sidebarLinks = document.querySelectorAll(
        ".admin-sidebar-nav .sidebar-link"
    );

    sidebarLinks.forEach(link => {
        link.classList.remove("active");
        link.removeAttribute("aria-current");
    });

    const currentPageLink = document.querySelector(
        `.admin-sidebar-nav [data-admin-page="${page}"]`
    );

    if (currentPageLink) {
        currentPageLink.classList.add("active");
        currentPageLink.setAttribute("aria-current", "page");
    }

    const activeCourses = () => courses.filter(course =>
        course.isArchived !== true &&
        activeStudentIds.has(String(course.userId))
    );

    const courseById = () => new Map(
        activeCourses().map(course => [
            String(course.id),
            course
        ])
    );

    const visibleTasks = () => {
        const activeCoursesMap = courseById();

        return tasks.filter(task => {
            const course = activeCoursesMap.get(
                String(task.courseId)
            );

            return (
                activeStudentIds.has(String(task.userId)) &&
                course &&
                String(course.userId) === String(task.userId)
            );
        });
    };

    const visibleSessions = () => {
        const activeCoursesMap = courseById();

        return sessions.filter(item => {
            const course = activeCoursesMap.get(
                String(item.courseId)
            );

            return (
                activeStudentIds.has(String(item.userId)) &&
                course &&
                String(course.userId) === String(item.userId)
            );
        });
    };


    const studentFilter = get("admin-student-filter");
    const search = get("admin-record-search");
    const status = get("admin-record-status");
    const tbody = get("admin-record-body");
    const empty = get("admin-record-empty");
    const count = get("admin-record-count");

    if (
        !studentFilter ||
        !search ||
        !status ||
        !tbody ||
        !empty ||
        !count
    ) {
        console.error(
            "StudyFlow: Required academic page elements are missing."
        );
        return;
    }


function refreshStudentOptions() {
        const previousValue = studentFilter.value;

        const options = activeStudents.map(student => {
            const name = student.fullName ||
                student.email ||
                "Student";

            return `
                <option value="${escapeHTML(student.id)}">
                    ${escapeHTML(name)}
                </option>
            `;
        }).join("");

        studentFilter.innerHTML = `
            <option value="">All active students</option>
            ${options}
        `;

        if (
            previousValue &&
            activeStudentIds.has(String(previousValue))
        ) {
            studentFilter.value = previousValue;
        }
    }


    const personName = id => {
        const student = studentById.get(String(id));

        return student
            ? student.fullName || student.email || "Student"
            : "Unknown student";
    };

    const normalizeStatus = value => String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, "-");

    const statusClass = value => normalizeStatus(value)
        .replace(/[^a-z0-9-]/g, "");

    const formatDate = value => {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return escapeHTML(value);
        }

        return date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    };

    const getCourseName = (record, coursesMap) => {
        const course = coursesMap.get(String(record.courseId));

        return course?.name || record.courseName || "—";
    };


function updateSidebarCounts() {
        const courseCount = get("sidebar-course-count");
        const taskCount = get("sidebar-task-count");
        const sessionCount = get("sidebar-session-count");

        if (courseCount) {
            courseCount.textContent = activeCourses().length;
        }

        if (taskCount) {
            taskCount.textContent = visibleTasks().length;
        }

        if (sessionCount) {
            sessionCount.textContent = visibleSessions().length;
        }
    }


function getRecords() {
        if (page === "courses") {
            return activeCourses();
        }

        if (page === "tasks") {
            return visibleTasks();
        }

        return visibleSessions();
    }

function render() {
        const query = String(search.value || "")
            .trim()
            .toLowerCase();

        const selectedStudent = studentFilter.value;
        const selectedStatus = normalizeStatus(status.value);

        const coursesMap = courseById();

        let records = getRecords().filter(record => {

            const studentMatch =
                !selectedStudent ||
                String(record.userId) === String(selectedStudent);
            const courseName = getCourseName(record, coursesMap);

            let haystack = [];

            if (page === "courses") {
                haystack = [
                    record.name,
                    record.code,
                    record.instructor,
                    personName(record.userId)
                ];
            }

            if (page === "tasks") {
                haystack = [
                    record.title,
                    courseName,
                    record.type,
                    record.priority,
                    record.status,
                    personName(record.userId)
                ];
            }

            if (page === "schedule") {
                haystack = [
                    record.topic,
                    record.notes,
                    courseName,
                    record.status,
                    personName(record.userId)
                ];
            }

            const searchMatch = haystack.some(value =>
                String(value ?? "")
                    .toLowerCase()
                    .includes(query)
            );

            const recordStatus = page === "courses"
                ? "active"
                : normalizeStatus(record.status);

            const statusMatch =
                selectedStatus === "all" ||
                recordStatus === selectedStatus;

            return (
                studentMatch &&
                searchMatch &&
                statusMatch
            );
        });


        records.sort((a, b) => {
            let first = "";
            let second = "";

            if (page === "courses") {
                first = a.name || "";
                second = b.name || "";
            }

            if (page === "tasks") {
                first = a.dueDate || "";
                second = b.dueDate || "";
            }

            if (page === "schedule") {
                first = `${a.date || ""} ${a.startTime || ""}`;
                second = `${b.date || ""} ${b.startTime || ""}`;
            }

            return String(first).localeCompare(String(second));
        });

        count.textContent =
            `${records.length} ${records.length === 1 ? "record" : "records"}`;

        empty.hidden = records.length > 0;


        tbody.innerHTML = records.map(record => {

            const student = escapeHTML(
                personName(record.userId)
            );

            const courseName = escapeHTML(
                getCourseName(record, coursesMap)
            );

            if (page === "courses") {
                return `
                    <tr>
                        <td>
                            <strong>
                                ${escapeHTML(record.name || "Untitled course")}
                            </strong>
                            <small>
                                ${escapeHTML(record.code || "No course code")}
                            </small>
                        </td>

                        <td>${student}</td>

                        <td>
                            ${escapeHTML(record.instructor || "—")}
                        </td>

                        <td>
                            ${escapeHTML(record.credits ?? "—")}
                        </td>

                        <td>
                            ${formatDate(record.createdAt)}
                        </td>
                    </tr>
                `;
            }

            if (page === "tasks") {
                return `
                    <tr>
                        <td>
                            <strong>
                                ${escapeHTML(record.title || "Untitled task")}
                            </strong>
                            <small>
                                ${escapeHTML(record.type || "Task")}
                            </small>
                        </td>

                        <td>${student}</td>

                        <td>${courseName}</td>

                        <td>
                            <span class="admin-status ${statusClass(record.status)}">
                                ${escapeHTML(record.status || "Unknown")}
                            </span>
                        </td>

                        <td>
                            <span class="admin-status ${statusClass(record.priority)}">
                                ${escapeHTML(record.priority || "—")}
                            </span>
                        </td>

                        <td>${formatDate(record.dueDate)}</td>
                    </tr>
                `;
            }

            return `
                <tr>
                    <td>
                        <strong>
                            ${escapeHTML(record.topic || "Study session")}
                        </strong>
                        <small>
                            ${escapeHTML(record.notes || "No notes")}
                        </small>
                    </td>

                    <td>${student}</td>

                    <td>${courseName}</td>

                    <td>${formatDate(record.date)}</td>

                    <td>
                        ${escapeHTML(record.startTime || "—")}
                        –
                        ${escapeHTML(record.endTime || "—")}
                    </td>

                    <td>
                        <span class="admin-status ${statusClass(record.status)}">
                            ${escapeHTML(record.status || "Unknown")}
                        </span>
                    </td>
                </tr>
            `;
        }).join("");
    }


    search.addEventListener("input", render);
    studentFilter.addEventListener("change", render);
    status.addEventListener("change", render);


    const logout = get("admin-logout");

    if (logout) {
        logout.addEventListener("click", () => {
            StudyFlowStorage.clearSession();
            window.location.replace(LOGIN_PAGE);
        });
    }


    const watchedKeys = [
        "studyflow_users",
        "studyflow_courses",
        "studyflow_tasks",
        "studyflow_schedule"
    ];

    window.addEventListener("storage", event => {

        if (event.key && !watchedKeys.includes(event.key)) {
            return;
        }

        if (!verifyAdmin()) return;

        refreshStudentIndex();
        refreshAcademicRecords();

        refreshStudentOptions();
        updateSidebarCounts();
        render();
    });


    refreshStudentOptions();
    updateSidebarCounts();
    render();
});
