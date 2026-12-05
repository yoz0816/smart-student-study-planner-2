document.addEventListener("DOMContentLoaded", () => {
    "use strict";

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

        form: document.getElementById("task-form"),
        formPanel: document.getElementById("task-form-panel"),
        formTitle: document.getElementById("task-form-title"),
        formMessage: document.getElementById("task-form-message"),

        taskId: document.getElementById("task-id"),
        title: document.getElementById("task-title"),
        course: document.getElementById("task-course"),
        type: document.getElementById("task-type"),
        priority: document.getElementById("task-priority"),
        dueDate: document.getElementById("task-due-date"),
        status: document.getElementById("task-status"),
        description: document.getElementById("task-description"),

        list: document.getElementById("task-list"),
        emptyState: document.getElementById("tasks-empty-state"),
        search: document.getElementById("task-search"),

        statusFilter: document.getElementById("status-filter"),
        priorityFilter: document.getElementById("priority-filter"),
        courseFilter: document.getElementById("course-filter"),

        totalTasks: document.getElementById("total-tasks"),
        pendingTasks: document.getElementById("pending-tasks"),
        progressTasks: document.getElementById("progress-tasks"),
        completedTasks: document.getElementById("completed-tasks"),
        countLabel: document.getElementById("tasks-count-label"),

        addButton: document.getElementById("add-task-button"),
        emptyAddButton: document.getElementById("empty-add-task-button"),
        closeButton: document.getElementById("close-task-form"),
        cancelButton: document.getElementById("cancel-task-form"),
        saveButton: document.getElementById("save-task-button"),

        logoutButton: document.getElementById("logout-button")
    };

    const requiredElements = [
        "form",
        "formPanel",
        "formTitle",
        "taskId",
        "title",
        "course",
        "type",
        "priority",
        "dueDate",
        "status",
        "description",
        "list",
        "emptyState",
        "search",
        "statusFilter",
        "priorityFilter",
        "courseFilter",
        "totalTasks",
        "pendingTasks",
        "progressTasks",
        "completedTasks",
        "countLabel",
        "addButton",
        "emptyAddButton",
        "closeButton",
        "cancelButton",
        "saveButton",
        "logoutButton"
    ];

    const missingElements = requiredElements.filter(
        key => !elements[key]
    );

    if (missingElements.length > 0) {
        console.error(
            "StudyFlow Tasks: Missing HTML elements:",
            missingElements
        );
        return;
    }

    const userName = currentUser.fullName || "Student";

    if (elements.profileName) {
        elements.profileName.textContent = userName;
    }

    if (elements.profileAvatar) {
        elements.profileAvatar.textContent =
            userName.charAt(0).toUpperCase();
    }

    if (elements.currentDate) {
        elements.currentDate.textContent =
            new Intl.DateTimeFormat("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
            }).format(new Date());
    }



    const TASKS_KEY = "studyflow_tasks";
    const COURSES_KEY = "studyflow_courses";

    let allTasks = StudyFlowStorage.get(TASKS_KEY, []);
    const allCourses = StudyFlowStorage.get(COURSES_KEY, []);

    if (!Array.isArray(allTasks)) {
        allTasks = [];
    }

    let courses = Array.isArray(allCourses)
        ? allCourses
        : [];

    let baselineTasks = allTasks.map(task => ({ ...task }));

function getMyTasks() {
        return allTasks.filter(task =>
            task && task.userId === session.userId
        );
    }

function getMyCourses(includeArchived = true) {
        return courses.filter(course =>
            course &&
            course.userId === session.userId &&
            (includeArchived || course.isArchived !== true)
        );
    }

function tasksEqual(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
    }

function saveTasks() {
        const latestTasks = StudyFlowStorage.get(TASKS_KEY, []);

        const mergedTasks = Array.isArray(latestTasks)
            ? [...latestTasks]
            : [];

        const baselineById = new Map(
            baselineTasks
                .filter(task =>
                    task &&
                    task.userId === session.userId &&
                    task.id != null
                )
                .map(task => [String(task.id), task])
        );

        const localById = new Map(
            allTasks
                .filter(task =>
                    task &&
                    task.userId === session.userId &&
                    task.id != null
                )
                .map(task => [String(task.id), task])
        );

        baselineById.forEach((baselineTask, taskId) => {
            const localTask = localById.get(taskId);

            if (
                localTask &&
                tasksEqual(baselineTask, localTask)
            ) {
                return;
            }

            const index = mergedTasks.findIndex(task =>
                task &&
                task.userId === session.userId &&
                String(task.id) === taskId
            );

            if (index !== -1) {
                mergedTasks.splice(index, 1);
            }

            if (localTask) {
                mergedTasks.push(localTask);
            }
        });

        localById.forEach((localTask, taskId) => {
            if (baselineById.has(taskId)) {
                return;
            }

            const index = mergedTasks.findIndex(task =>
                task &&
                task.userId === session.userId &&
                String(task.id) === taskId
            );

            if (index !== -1) {
                mergedTasks.splice(index, 1);
            }

            mergedTasks.push(localTask);
        });

        const saved = StudyFlowStorage.set(
            TASKS_KEY,
            mergedTasks
        );

        if (!saved) {
            showMessage(
                "Could not save your task. Check your browser storage.",
                "error"
            );

            return false;
        }

        allTasks = mergedTasks;
        baselineTasks = mergedTasks.map(task => ({ ...task }));

        return true;
    }

    window.addEventListener("storage", event => {
        if (event.key !== TASKS_KEY) {
            return;
        }

        try {
            const updatedTasks = event.newValue
                ? JSON.parse(event.newValue)
                : [];

            allTasks = Array.isArray(updatedTasks)
                ? updatedTasks
                : [];

            baselineTasks = allTasks.map(task => ({ ...task }));

            renderTasks();

        } catch (error) {
            console.error("Could not synchronize tasks:", error);
        }
    });

    window.addEventListener("storage", event => {
        if (event.key !== COURSES_KEY && event.key !== null) {
            return;
        }

        try {
            const selectedCourse = elements.course.value;
            const selectedFilter = elements.courseFilter.value;

            const updatedCourses = event.newValue
                ? JSON.parse(event.newValue)
                : [];

            courses = Array.isArray(updatedCourses)
                ? updatedCourses
                : [];

            populateCourseSelects();

            if (Array.from(elements.course.options).some(
                option => option.value === selectedCourse
            )) {
                elements.course.value = selectedCourse;
            }

            if (Array.from(elements.courseFilter.options).some(
                option => option.value === selectedFilter
            )) {
                elements.courseFilter.value = selectedFilter;
            }

            renderTasks();
        } catch (error) {
            console.error("Could not synchronize courses:", error);
        }
    });


function showMessage(message, type = "") {
        if (!elements.formMessage) return;

        elements.formMessage.textContent = message;
        elements.formMessage.className =
            `task-form-message ${type}`.trim();
    }

function getLocalDateString() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

function isValidDate(dateString) {
        if (
            typeof dateString !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
        ) {
            return false;
        }

        const parts = dateString.split("-").map(Number);

        const year = parts[0];
        const month = parts[1];
        const day = parts[2];

        const date = new Date(year, month - 1, day);

        return (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        );
    }

function formatDate(dateString) {
        if (!dateString || !isValidDate(dateString)) {
            return "No due date";
        }

        const [year, month, day] = dateString.split("-").map(Number);

        const date = new Date(year, month - 1, day);

        return date.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

function isOverdue(task) {
        return (
            task.status !== "Completed" &&
            task.dueDate &&
            task.dueDate < getLocalDateString()
        );
    }

function getCourseName(courseId, savedName = "") {
        const course = getMyCourses().find(
            item => String(item.id) === String(courseId)
        );

        return course
            ? course.name
            : (savedName || "Course unavailable");
    }

function populateCourseSelects() {
        const myCourses = getMyCourses();
        const activeCourses = myCourses.filter(course => course.isArchived !== true);

        elements.course.replaceChildren();
        elements.courseFilter.replaceChildren();

        const coursePlaceholder = document.createElement("option");

        coursePlaceholder.value = "";
        coursePlaceholder.textContent = activeCourses.length
            ? "Select a course"
            : "Add a course first";

        elements.course.appendChild(coursePlaceholder);

        const allOption = document.createElement("option");

        allOption.value = "All";
        allOption.textContent = "All courses";

        elements.courseFilter.appendChild(allOption);

        activeCourses.forEach(course => {
            const formOption = document.createElement("option");

            formOption.value = course.id;
            formOption.textContent = `${course.code} — ${course.name}`;

            elements.course.appendChild(formOption);

            const filterOption = document.createElement("option");

            filterOption.value = course.id;
            filterOption.textContent = `${course.code} — ${course.name}`;

            elements.courseFilter.appendChild(filterOption);
        });

        elements.course.disabled = activeCourses.length === 0;
        elements.saveButton.disabled = activeCourses.length === 0;
    }

    let lastFocusedElement = null;

function openForm(task = null) {
        if (!elements.form || !elements.formPanel) return;

        lastFocusedElement = document.activeElement;

        populateCourseSelects();

        elements.form.reset();

        elements.taskId.value = "";
        elements.priority.value = "Medium";
        elements.status.value = "Pending";
        elements.dueDate.value = getLocalDateString();

        showMessage("");

        if (task) {
            elements.formTitle.textContent = "Edit task";
            elements.saveButton.textContent = "Update task";
            elements.saveButton.disabled = false;

            elements.taskId.value = task.id;
            elements.title.value = task.title || "";
            elements.course.value = task.courseId;

            elements.type.value = task.type || "Assignment";
            elements.priority.value = task.priority || "Medium";
            elements.dueDate.value = task.dueDate || "";
            elements.status.value = task.status || "Pending";
            elements.description.value = task.description || "";
        } else {
            elements.formTitle.textContent = "Create a new task";
            elements.saveButton.textContent = "Save task";
        }

        elements.formPanel.hidden = false;
        elements.formPanel.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-open");

        window.requestAnimationFrame(() => {
            elements.formPanel.classList.add("open");
            elements.title.focus();
        });
    }

function closeForm() {
        if (!elements.form || !elements.formPanel) return;

        elements.formPanel.classList.remove("open");
        elements.formPanel.setAttribute("aria-hidden", "true");

        document.body.classList.remove("modal-open");

        elements.form.reset();
        elements.taskId.value = "";

        showMessage("");

        window.setTimeout(() => {
            if (!elements.formPanel.classList.contains("open")) {
                elements.formPanel.hidden = true;
            }
        }, 200);

        if (
            lastFocusedElement &&
            document.contains(lastFocusedElement)
        ) {
            lastFocusedElement.focus();
        }

        lastFocusedElement = null;
    }
function createBadge(text, className) {
        const badge = document.createElement("span");

        badge.className = className;
        badge.textContent = text;

        return badge;
    }

function createTaskCard(task) {
        const card = document.createElement("article");

        card.className = "task-card";

        if (task.status === "Completed") {
            card.classList.add("is-completed");
        }

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "task-check";
        checkbox.checked = task.status === "Completed";

        checkbox.setAttribute(
            "aria-label",
            `Mark ${task.title} as completed`
        );

        checkbox.dataset.action = "toggle";
        checkbox.dataset.id = task.id;

        const content = document.createElement("div");
        content.className = "task-card-content";

        const top = document.createElement("div");
        top.className = "task-card-top";

        const priorityClass =
            `task-priority ${String(task.priority || "medium").toLowerCase()}`;

        const statusClass =
            `task-status ${
                task.status === "In Progress"
                    ? "in-progress"
                    : String(task.status || "pending").toLowerCase()
            }`;

        const typeBadge = createBadge(
            task.type || "Other",
            "task-type"
        );

        const priorityBadge = createBadge(
            task.priority || "Medium",
            priorityClass
        );

        const statusBadge = createBadge(
            task.status || "Pending",
            statusClass
        );

        top.append(
            typeBadge,
            priorityBadge,
            statusBadge
        );

        const title = document.createElement("h3");

        title.textContent = task.title || "Untitled task";

        const description = document.createElement("p");

        description.textContent = task.description || "";

        if (!task.description) {
            description.hidden = true;
        }

        const meta = document.createElement("div");
        meta.className = "task-card-meta";

        const course = document.createElement("span");

        course.textContent = getCourseName(
            task.courseId,
            task.courseName
        );

        const due = document.createElement("span");

        due.textContent = `Due ${formatDate(task.dueDate)}`;

        if (isOverdue(task)) {
            due.classList.add("task-overdue");
            due.textContent += " - Overdue";
        }

        meta.append(course, due);

        content.append(
            top,
            title,
            description,
            meta
        );

        const actions = document.createElement("div");
        actions.className = "task-card-actions";

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className = "task-action";
        editButton.textContent = "Edit";
        editButton.dataset.action = "edit";
        editButton.dataset.id = task.id;

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "task-action";
        deleteButton.textContent = "Delete";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = task.id;

        actions.append(
            editButton,
            deleteButton
        );

        card.append(
            checkbox,
            content,
            actions
        );

        return card;
    }

function renderTasks() {
        const myTasks = getMyTasks();

        const searchTerm = elements.search.value
            .trim()
            .toLowerCase();

        const statusValue = elements.statusFilter.value;
        const priorityValue = elements.priorityFilter.value;
        const courseValue = elements.courseFilter.value;

        const filteredTasks = myTasks
            .filter(task => {
                const title = String(
                    task.title || ""
                ).toLowerCase();

                const description = String(
                    task.description || ""
                ).toLowerCase();

                const courseName = String(
                    task.courseName || ""
                ).toLowerCase();

                const matchesSearch =
                    title.includes(searchTerm) ||
                    description.includes(searchTerm) ||
                    courseName.includes(searchTerm);

                const matchesStatus =
                    statusValue === "All" ||
                    task.status === statusValue;

                const matchesPriority =
                    priorityValue === "All" ||
                    task.priority === priorityValue;

                const matchesCourse =
                    courseValue === "All" ||
                    String(task.courseId) === courseValue;

                return (
                    matchesSearch &&
                    matchesStatus &&
                    matchesPriority &&
                    matchesCourse
                );
            })
            .sort((a, b) => {
                if (
                    a.status === "Completed" &&
                    b.status !== "Completed"
                ) {
                    return 1;
                }

                if (
                    a.status !== "Completed" &&
                    b.status === "Completed"
                ) {
                    return -1;
                }

                return String(a.dueDate || "")
                    .localeCompare(String(b.dueDate || ""));
            });

        elements.list.replaceChildren();

        filteredTasks.forEach(task => {
            elements.list.appendChild(
                createTaskCard(task)
            );
        });

        const pending = myTasks.filter(
            task => task.status === "Pending"
        ).length;

        const inProgress = myTasks.filter(
            task => task.status === "In Progress"
        ).length;

        const completed = myTasks.filter(
            task => task.status === "Completed"
        ).length;

        elements.totalTasks.textContent = myTasks.length;
        elements.pendingTasks.textContent = pending;
        elements.progressTasks.textContent = inProgress;
        elements.completedTasks.textContent = completed;

        elements.countLabel.textContent =
            `${myTasks.length} ${
                myTasks.length === 1 ? "task" : "tasks"
            }`;

        elements.emptyState.hidden =
            filteredTasks.length > 0;

        elements.list.hidden =
            filteredTasks.length === 0;

        const emptyTitle =
            elements.emptyState.querySelector("h3");

        const emptyText =
            elements.emptyState.querySelector("p");

        const emptyButton =
            elements.emptyState.querySelector("button");

        if (myTasks.length === 0) {
            emptyTitle.textContent = "No tasks yet";

            emptyText.textContent =
                getMyCourses(false).length === 0
                    ? "Add an active course first, then create tasks for it."
                    : "Create your first task and start organizing your academic work.";

            emptyButton.hidden =
                getMyCourses(false).length === 0;

        } else if (filteredTasks.length === 0) {
            emptyTitle.textContent = "No matching tasks";

            emptyText.textContent =
                "Try changing your search or filters to find your tasks.";

            emptyButton.hidden = true;
        }
    }

function handleTaskSubmit(event) {
        event.preventDefault();

        const id = elements.taskId.value;
        const title = elements.title.value.trim();
        const selectedCourseId = elements.course.value;
        const editingExistingTask = Boolean(id);

        const existingTask = editingExistingTask
            ? allTasks.find(task =>
                task &&
                task.id === id &&
                task.userId === session.userId
            )
            : null;

        const courseId = selectedCourseId ||
            (existingTask ? String(existingTask.courseId || "") : "");

        const course = getMyCourses().find(
            item => String(item.id) === String(courseId)
        );

        const type = elements.type.value;
        const priority = elements.priority.value;
        const dueDate = elements.dueDate.value;
        const status = elements.status.value;
        const description = elements.description.value.trim();
        if (
            !title ||
            !courseId ||
            !dueDate ||
            !course ||
            (course.isArchived === true && !editingExistingTask)
        ) {
            showMessage(
                "Please complete the required fields and select a valid course.",
                "error"
            );
            return;
        }
        if (!isValidDate(dueDate)) {
            showMessage(
                "Please enter a valid due date.",
                "error"
            );
            return;
        }

        const validPriorities = [
            "Low",
            "Medium",
            "High"
        ];

        const validStatuses = [
            "Pending",
            "In Progress",
            "Completed"
        ];

        const validTypes = [
            "Assignment",
            "Homework",
            "Project",
            "Exam",
            "Reading",
            "Other"
        ];

        if (
            !validPriorities.includes(priority) ||
            !validStatuses.includes(status) ||
            !validTypes.includes(type)
        ) {
            showMessage(
                "Please select valid task options.",
                "error"
            );
            return;
        }

        if (id) {
            const taskIndex = allTasks.findIndex(task =>
                task &&
                task.id === id &&
                task.userId === session.userId
            );

            if (taskIndex === -1) {
                showMessage(
                    "This task could not be found.",
                    "error"
                );
                return;
            }

            const originalTask = allTasks[taskIndex];

            allTasks[taskIndex] = {
                ...originalTask,
                title,
                courseId,
                courseName: course.name,
                type,
                priority,
                dueDate,
                status,
                description,

                completedAt: status === "Completed"
                    ? (
                        originalTask.completedAt ||
                        new Date().toISOString()
                    )
                    : null,

                updatedAt: new Date().toISOString()
            };

            if (!saveTasks()) {
                allTasks[taskIndex] = originalTask;
                return;
            }

            closeForm();
            renderTasks();

            return;
        }

        const newTask = {
            id: `task-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,

            userId: session.userId,
            title,
            courseId,
            courseName: course.name,
            type,
            priority,
            dueDate,
            status,
            description,

            completedAt: status === "Completed"
                ? new Date().toISOString()
                : null,

            createdAt: new Date().toISOString()
        };

        allTasks.push(newTask);

        if (!saveTasks()) {
            allTasks.pop();
            return;
        }

        closeForm();

        elements.search.value = "";

        elements.statusFilter.value = "All";
        elements.priorityFilter.value = "All";
        elements.courseFilter.value = "All";

        renderTasks();
    }


function handleTaskAction(event) {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const task = getMyTasks().find(
            item => item.id === button.dataset.id
        );

        if (!task) return;

        if (button.dataset.action === "edit") {
            openForm(task);
            return;
        }

        if (button.dataset.action === "delete") {
            const confirmed = window.confirm(
                `Are you sure you want to delete "${task.title}"?`
            );

            if (!confirmed) return;

            const originalTasks = allTasks;

            allTasks = allTasks.filter(item =>
                !(
                    item &&
                    item.id === task.id &&
                    item.userId === session.userId
                )
            );

            if (!saveTasks()) {
                allTasks = originalTasks;
                return;
            }

            renderTasks();
        }
    }


function handleTaskChange(event) {
        const checkbox = event.target.closest(
            'input[data-action="toggle"]'
        );

        if (!checkbox) return;

        const task = getMyTasks().find(
            item => item.id === checkbox.dataset.id
        );

        if (!task) return;

        const previousStatus = task.status;
        const previousCompletedAt = task.completedAt;

        task.status = checkbox.checked
            ? "Completed"
            : "Pending";

        task.completedAt = checkbox.checked
            ? new Date().toISOString()
            : null;

        if (!saveTasks()) {
            task.status = previousStatus;
            task.completedAt = previousCompletedAt;

            checkbox.checked =
                previousStatus === "Completed";

            return;
        }

        renderTasks();
    }

function openSidebar() {
        if (!elements.sidebar || !elements.sidebarOverlay) return;

        elements.sidebar.classList.add("open");
        elements.sidebarOverlay.classList.add("active");

        if (elements.menuToggle) {
            elements.menuToggle.setAttribute(
                "aria-expanded",
                "true"
            );
        }
    }

function closeSidebar() {
        if (!elements.sidebar || !elements.sidebarOverlay) return;

        elements.sidebar.classList.remove("open");
        elements.sidebarOverlay.classList.remove("active");

        if (elements.menuToggle) {
            elements.menuToggle.setAttribute(
                "aria-expanded",
                "false"
            );
        }
    }

    if (elements.menuToggle) {
        elements.menuToggle.addEventListener("click", () => {
            const isOpen =
                elements.sidebar.classList.contains("open");

            if (isOpen) {
                closeSidebar();
            } else {
                openSidebar();
            }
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

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();

            if (
                elements.formPanel &&
                !elements.formPanel.hidden
            ) {
                closeForm();
            }
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 850) {
            closeSidebar();
        }
    });

    elements.addButton.addEventListener("click", () => {
        openForm();
    });

    elements.emptyAddButton.addEventListener("click", () => {
        openForm();
    });

    elements.closeButton.addEventListener("click", closeForm);
    elements.cancelButton.addEventListener("click", closeForm);
    elements.formPanel.addEventListener("click", event => {
        if (event.target.id === "task-modal-backdrop") {
            closeForm();
        }
    });

    elements.form.addEventListener(
        "submit",
        handleTaskSubmit
    );
    elements.list.addEventListener(
        "click",
        handleTaskAction
    );

    elements.list.addEventListener(
        "change",
        handleTaskChange
    );

    elements.search.addEventListener(
        "input",
        renderTasks
    );

    elements.statusFilter.addEventListener(
        "change",
        renderTasks
    );

    elements.priorityFilter.addEventListener(
        "change",
        renderTasks
    );

    elements.courseFilter.addEventListener(
        "change",
        renderTasks
    );
    elements.logoutButton.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) return;

        StudyFlowStorage.clearSession();

        window.location.href = "login.html";
    });

    populateCourseSelects();
    renderTasks();

});