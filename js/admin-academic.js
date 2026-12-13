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

    let session = StudyFlowStorage.getSession();

    if (!session || session.role !== "admin") {
        StudyFlowStorage.clearSession();
        window.location.replace(LOGIN_PAGE);
        return;
    }

    let users = StudyFlowStorage.getUsers();
    let admin = null;

function verifyAdmin() {
        session = StudyFlowStorage.getSession();

        if (!session || session.role !== "admin") {
            StudyFlowStorage.clearSession();
            window.location.replace(LOGIN_PAGE);
            return false;
        }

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

    const saveArray = (key, value) => {
        try {
            return StudyFlowStorage.set(key, value) !== false;
        } catch (error) {
            console.error(`StudyFlow: Unable to save ${key}.`, error);
            return false;
        }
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

    if (pageTitle) pageTitle.textContent = title;
    if (pageDescription) pageDescription.textContent = description;

function renderAdminIdentity() {
        const adminName = admin.fullName || "Administrator";
        const nameElement = get("admin-name");
        const avatar = get("admin-avatar");
        const topbarName = get("admin-topbar-name");
        const topbarAvatar = get("admin-topbar-avatar");

        if (nameElement) nameElement.textContent = adminName;
        if (topbarName) topbarName.textContent = adminName;
        if (avatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(avatar, admin);
        } else if (avatar) {
            avatar.textContent = adminName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part[0])
                .join("")
                .toUpperCase();
        }
        if (topbarAvatar && typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(topbarAvatar, admin);
        } else if (topbarAvatar) {
            topbarAvatar.textContent = adminName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map(part => part[0])
                .join("")
                .toUpperCase();
        }
    }

    renderAdminIdentity();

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

function formatDuration(minutes) {
        return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    }

function getCourseSessionMinutes(record) {
        if (String(record.status || "").toLowerCase() !== "completed") return 0;
        if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) return 0;

        const [year, month, day] = record.date.split("-").map(Number);
        const sessionDate = new Date(year, month - 1, day);
        if (
            sessionDate.getFullYear() !== year ||
            sessionDate.getMonth() !== month - 1 ||
            sessionDate.getDate() !== day
        ) {
            return 0;
        }

        const today = new Date();
        const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        if (record.date > todayKey) return 0;

        const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
        const start = timePattern.exec(String(record.startTime || ""));
        const end = timePattern.exec(String(record.endTime || ""));
        if (!start || !end) return 0;

        const startMinutes = Number(start[1]) * 60 + Number(start[2]);
        const endMinutes = Number(end[1]) * 60 + Number(end[2]);
        return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
    }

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
        if (page === "courses") return activeCourses();
        if (page === "tasks") return visibleTasks();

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

            return studentMatch && searchMatch && statusMatch;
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
            const student = escapeHTML(personName(record.userId));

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
                        <td>${escapeHTML(record.instructor || "—")}</td>
                        <td>${escapeHTML(record.credits ?? "—")}</td>
                        <td>${formatDate(record.createdAt)}</td>
                        <td>
                            <div class="admin-course-actions">
                                <button
                                    type="button"
                                    class="admin-course-edit"
                                    data-course-action="edit"
                                    data-course-id="${escapeHTML(record.id)}"
                                >
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    class="admin-course-delete"
                                    data-course-action="delete"
                                    data-course-id="${escapeHTML(record.id)}"
                                >
                                    Delete
                                </button>
                            </div>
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


    if (page === "courses") {
        const courseModal = get("admin-course-modal");
        const courseForm = get("admin-course-edit-form");
        const courseIdInput = get("admin-edit-course-id");
        const courseNameInput = get("admin-edit-course-name");
        const courseCodeInput = get("admin-edit-course-code");
        const instructorInput = get("admin-edit-course-instructor");
        const creditsInput = get("admin-edit-course-credits");
        const descriptionInput = get("admin-edit-course-description");
        const courseMessage = get("admin-course-form-message");
        const courseSaveButton = get("admin-course-save");

        let editingCourseOwnerId = null;

        const showCourseMessage = message => {
            if (courseMessage) {
                courseMessage.textContent = message;
            }
        };

        const closeCourseModal = () => {
            if (!courseModal) return;

            courseModal.hidden = true;
            courseForm?.reset();

            editingCourseOwnerId = null;

            if (courseMessage) {
                courseMessage.textContent = "";
            }

            if (courseSaveButton) {
                courseSaveButton.disabled = false;
            }
        };

        const openCourseModal = course => {
            if (
                !courseModal ||
                !courseForm ||
                !courseIdInput ||
                !courseNameInput ||
                !courseCodeInput ||
                !instructorInput ||
                !creditsInput ||
                !descriptionInput
            ) {
                console.error("StudyFlow: Course edit modal is incomplete.");
                return;
            }

            editingCourseOwnerId = String(course.userId);

            courseIdInput.value = String(course.id);
            courseNameInput.value = course.name || "";
            courseCodeInput.value = course.code || "";
            instructorInput.value = course.instructor || "";
            creditsInput.value = course.credits ?? 0;
            descriptionInput.value = course.description || "";

            showCourseMessage("");

            courseModal.hidden = false;
            courseNameInput.focus();
        };

        tbody.addEventListener("click", event => {
            const button = event.target.closest("[data-course-action]");

            if (!button || !tbody.contains(button)) return;

            const action = button.dataset.courseAction;
            const courseId = button.dataset.courseId;

            const course = courses.find(item =>
                String(item.id) === String(courseId) &&
                item.isArchived !== true &&
                activeStudentIds.has(String(item.userId))
            );

            if (!course) {
                alert("This course is no longer available. Refreshing records.");

                refreshAcademicRecords();
                updateSidebarCounts();
                render();
                return;
            }

            if (action === "edit") {
                openCourseModal(course);
                return;
            }

            if (action !== "delete") return;

            const confirmed = window.confirm(
                `Archive "${course.name || "this course"}"?\n\n` +
                "The course will no longer appear in active course lists. " +
                "Its existing tasks and study records will be preserved."
            );

            if (!confirmed) return;

            const latestCourses = readArray("studyflow_courses");

            const latestCourse = latestCourses.find(item =>
                String(item.id) === String(courseId) &&
                String(item.userId) === String(course.userId) &&
                item.isArchived !== true
            );

            if (!latestCourse) {
                alert("This course has already been archived or is unavailable.");

                courses = latestCourses;
                updateSidebarCounts();
                render();
                return;
            }

            const now = new Date().toISOString();

            latestCourse.isArchived = true;
            latestCourse.archivedAt = now;
            latestCourse.updatedAt = now;

            const storageSaved = saveArray(
                "studyflow_courses",
                latestCourses
            );

            if (!storageSaved) {
                alert("Unable to archive the course. Please try again.");
                return;
            }

            const savedCourses = readArray("studyflow_courses");

            const savedCourse = savedCourses.find(item =>
                String(item.id) === String(courseId) &&
                String(item.userId) === String(course.userId)
            );

            if (!savedCourse || savedCourse.isArchived !== true) {
                alert("Unable to verify the archive operation. Please refresh and check the course.");
                return;
            }

            courses = savedCourses;

            updateSidebarCounts();
            render();
        });

        courseForm?.addEventListener("submit", event => {
            event.preventDefault();

            if (
                !courseIdInput ||
                !courseNameInput ||
                !courseCodeInput ||
                !instructorInput ||
                !creditsInput ||
                !descriptionInput ||
                !courseSaveButton
            ) {
                showCourseMessage("The course form is incomplete.");
                return;
            }

            const courseId = courseIdInput.value;
            const name = courseNameInput.value.trim();
            const code = courseCodeInput.value.trim();
            const instructor = instructorInput.value.trim();
            const credits = Number(creditsInput.value);
            const description = descriptionInput.value.trim();

            if (!name || !code || !instructor) {
                showCourseMessage("Please complete all required fields.");
                return;
            }

            if (
                !Number.isInteger(credits) ||
                credits < 0 ||
                credits > 30
            ) {
                showCourseMessage(
                    "Credits must be a whole number between 0 and 30."
                );
                return;
            }

            if (!editingCourseOwnerId) {
                showCourseMessage("Invalid course ownership. Close and reopen the form.");
                return;
            }

            const latestCourses = readArray("studyflow_courses");

            const courseIndex = latestCourses.findIndex(item =>
                String(item.id) === String(courseId) &&
                String(item.userId) === editingCourseOwnerId &&
                item.isArchived !== true
            );

            if (courseIndex === -1) {
                showCourseMessage("This course is no longer available.");
                return;
            }

            const existingCourse = latestCourses[courseIndex];

            const duplicateCode = latestCourses.some((item, index) =>
                index !== courseIndex &&
                String(item.userId) === String(existingCourse.userId) &&
                String(item.code || "").trim().toLowerCase() === code.toLowerCase()
            );

            if (duplicateCode) {
                showCourseMessage(
                    "This student already has a course with that course code."
                );
                return;
            }

            const now = new Date().toISOString();

            latestCourses[courseIndex] = {
                ...existingCourse,
                name,
                code,
                instructor,
                credits,
                description,
                updatedAt: now
            };

            courseSaveButton.disabled = true;

            const storageSaved = saveArray(
                "studyflow_courses",
                latestCourses
            );

            if (!storageSaved) {
                courseSaveButton.disabled = false;
                showCourseMessage(
                    "Unable to save the changes. Please try again."
                );
                return;
            }

            const savedCourses = readArray("studyflow_courses");

            const savedCourse = savedCourses.find(item =>
                String(item.id) === String(courseId) &&
                String(item.userId) === editingCourseOwnerId
            );

            const saveSucceeded = savedCourse &&
                savedCourse.isArchived !== true &&
                savedCourse.name === name &&
                savedCourse.code === code &&
                savedCourse.instructor === instructor &&
                Number(savedCourse.credits) === credits &&
                String(savedCourse.description || "") === description;

            courseSaveButton.disabled = false;

            if (!saveSucceeded) {
                showCourseMessage(
                    "Unable to verify the saved changes. Please try again."
                );
                return;
            }

            courses = savedCourses;

            closeCourseModal();
            updateSidebarCounts();
            render();
        });

        courseModal?.querySelectorAll("[data-close-course-modal]").forEach(button => {
            button.addEventListener("click", closeCourseModal);
        });

        document.addEventListener("keydown", event => {
            if (
                event.key === "Escape" &&
                courseModal &&
                !courseModal.hidden
            ) {
                closeCourseModal();
            }
        });
    }


    const logout = get("admin-logout");

    if (logout) {
        logout.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;

            StudyFlowStorage.clearSession();
            window.location.replace(LOGIN_PAGE);
        });
    }


    const watchedKeys = [
        "studyflow_session",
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
        renderAdminIdentity();

        refreshStudentOptions();
        updateSidebarCounts();
        render();
    });

    refreshStudentOptions();
    updateSidebarCounts();
    render();
});
