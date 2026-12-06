document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.get !== "function" ||
        typeof StudyFlowStorage.set !== "function"
    ) {
        console.error("StudyFlow: Storage system is unavailable.");
        return;
    }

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


    const getElement = id => document.getElementById(id);

    const elements = {
        sidebar: getElement("sidebar"),
        menuToggle: getElement("menu-toggle"),
        sidebarOverlay: getElement("sidebar-overlay"),

        currentDate: getElement("current-date"),
        profileName: getElement("profile-name"),
        profileAvatar: getElement("profile-avatar"),

        form: getElement("course-form"),
        formPanel: getElement("course-form-panel"),
        formTitle: getElement("course-form-title"),
        formMessage: getElement("course-form-message"),

        courseId: getElement("course-id"),
        name: getElement("course-name"),
        code: getElement("course-code"),
        instructor: getElement("course-instructor"),
        credits: getElement("course-credits"),
        description: getElement("course-description"),

        grid: getElement("course-grid"),
        emptyState: getElement("courses-empty-state"),
        search: getElement("course-search"),

        totalCourses: getElement("total-courses"),
        totalCredits: getElement("total-credits"),
        countLabel: getElement("courses-count-label"),

        addButton: getElement("add-course-button"),
        emptyAddButton: getElement("empty-add-course-button"),
        closeButton: getElement("close-course-form"),
        cancelButton: getElement("cancel-course-form"),
        saveButton: getElement("save-course-button"),

        logoutButton: getElement("logout-button")
    };

    const requiredElements = [
        elements.form,
        elements.formPanel,
        elements.formTitle,
        elements.courseId,
        elements.name,
        elements.code,
        elements.instructor,
        elements.credits,
        elements.description,
        elements.grid,
        elements.emptyState,
        elements.search,
        elements.totalCourses,
        elements.totalCredits,
        elements.countLabel,
        elements.addButton,
        elements.emptyAddButton,
        elements.closeButton,
        elements.cancelButton,
        elements.saveButton,
        elements.logoutButton
    ];

    if (requiredElements.some(element => !element)) {
        console.error(
            "StudyFlow Courses: One or more required HTML elements are missing."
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



    const STORAGE_KEY = "studyflow_courses";

    let allCourses = StudyFlowStorage.get(STORAGE_KEY, []);

    if (!Array.isArray(allCourses)) {
        allCourses = [];
    }

    let baselineCourses = allCourses.map(course => ({ ...course }));

function getMyCourses(includeArchived = true) {
        return allCourses.filter(course =>
            course &&
            course.userId === session.userId &&
            (includeArchived || course.isArchived !== true)
        );
    }

function coursesEqual(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
    }

function saveCourses() {
        const latestCourses = StudyFlowStorage.get(STORAGE_KEY, []);

        const mergedCourses = Array.isArray(latestCourses)
            ? [...latestCourses]
            : [];

        const baselineById = new Map(
            baselineCourses
                .filter(course =>
                    course &&
                    course.userId === session.userId &&
                    course.id != null
                )
                .map(course => [String(course.id), course])
        );

        const localById = new Map(
            allCourses
                .filter(course =>
                    course &&
                    course.userId === session.userId &&
                    course.id != null
                )
                .map(course => [String(course.id), course])
        );

        baselineById.forEach((baselineCourse, courseId) => {
            const localCourse = localById.get(courseId);

            if (
                localCourse &&
                coursesEqual(baselineCourse, localCourse)
            ) {
                return;
            }

            const index = mergedCourses.findIndex(course =>
                course &&
                course.userId === session.userId &&
                String(course.id) === courseId
            );

            if (index !== -1) {
                mergedCourses.splice(index, 1);
            }

            if (localCourse) {
                mergedCourses.push(localCourse);
            }
        });

        localById.forEach((localCourse, courseId) => {
            if (baselineById.has(courseId)) {
                return;
            }

            const index = mergedCourses.findIndex(course =>
                course &&
                course.userId === session.userId &&
                String(course.id) === courseId
            );

            if (index !== -1) {
                mergedCourses.splice(index, 1);
            }

            mergedCourses.push(localCourse);
        });

        const saved = StudyFlowStorage.set(
            STORAGE_KEY,
            mergedCourses
        );

        if (!saved) {
            showMessage(
                "Could not save your course. Check your browser storage.",
                "error"
            );

            return false;
        }

        allCourses = mergedCourses;
        baselineCourses = mergedCourses.map(course => ({ ...course }));

        return true;
    }

    window.addEventListener("storage", event => {
        if (event.key !== STORAGE_KEY) {
            return;
        }

        try {
            const updatedCourses = event.newValue
                ? JSON.parse(event.newValue)
                : [];

            allCourses = Array.isArray(updatedCourses)
                ? updatedCourses
                : [];

            baselineCourses = allCourses.map(course => ({ ...course }));

            renderCourses();

        } catch (error) {
            console.error("Could not synchronize courses:", error);
        }
    });



function showMessage(message, type = "") {
        elements.formMessage.textContent = message;
        elements.formMessage.className =
            `course-form-message ${type}`.trim();
    }


let lastFocusedElement = null;

function openForm(course = null) {
    lastFocusedElement = document.activeElement;

    elements.form.reset();
    elements.courseId.value = "";
    elements.credits.value = 3;

    showMessage("");

    if (course) {
        elements.formTitle.textContent = "Edit course";
        elements.saveButton.textContent = "Update course";

        elements.courseId.value = course.id;
        elements.name.value = course.name || "";
        elements.code.value = course.code || "";
        elements.instructor.value = course.instructor || "";
        elements.credits.value = course.credits ?? 3;
        elements.description.value = course.description || "";
    } else {
        elements.formTitle.textContent = "Add a new course";
        elements.saveButton.textContent = "Save course";
    }

    elements.formPanel.hidden = false;
    elements.formPanel.setAttribute("aria-hidden", "false");
    elements.formPanel.classList.add("open");

    document.body.classList.add("modal-open");

    window.requestAnimationFrame(() => {
        elements.name.focus();
    });
}

function closeForm() {
    elements.formPanel.classList.remove("open");
    elements.formPanel.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");

    elements.formPanel.hidden = true;

    elements.form.reset();
    elements.courseId.value = "";

    showMessage("");

    if (lastFocusedElement && document.contains(lastFocusedElement)) {
        lastFocusedElement.focus();
    }

    lastFocusedElement = null;
}
function trapModalFocus(event) {
    if (event.key !== "Tab" || elements.formPanel.hidden) {
        return;
    }

    const focusableElements = elements.formPanel.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );

    const focusable = Array.from(focusableElements).filter(element =>
        element.offsetWidth > 0 ||
        element.offsetHeight > 0 ||
        element === document.activeElement
    );

    if (focusable.length === 0) {
        event.preventDefault();
        elements.formPanel.focus();
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (
        !event.shiftKey &&
        document.activeElement === last
    ) {
        event.preventDefault();
        first.focus();
    }
}

function createCourseCard(course) {
        const card = document.createElement("article");
        card.className = "course-card";

        const top = document.createElement("div");
        top.className = "course-card-top";

        const code = document.createElement("span");
        code.className = "course-code";
        code.textContent = course.code || "NO CODE";

        top.appendChild(code);

        const title = document.createElement("h3");
        title.textContent = course.name || "Untitled course";

        const description = document.createElement("p");
        description.className = "course-description";
        description.textContent =
            course.description || "No description added yet.";

        const meta = document.createElement("div");
        meta.className = "course-meta";

        const instructor = document.createElement("span");
        instructor.textContent =
            `Instructor: ${course.instructor || "Not specified"}`;

        const credits = document.createElement("span");
        credits.textContent =
            `${Number(course.credits) || 0} credit(s)`;

        meta.append(instructor, credits);

        const actions = document.createElement("div");
        actions.className = "course-card-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "course-action";
        editButton.textContent = "Edit";
        editButton.dataset.action = "edit";
        editButton.dataset.id = course.id;

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "course-action";
        deleteButton.textContent = "Delete";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = course.id;

        actions.append(editButton, deleteButton);

        card.append(
            top,
            title,
            description,
            meta,
            actions
        );

        return card;
    }
function renderCourses() {
        const myCourses = getMyCourses(false);

        const searchTerm = elements.search.value
            .trim()
            .toLowerCase();

        const filteredCourses = myCourses.filter(course => {
            const name = String(course.name || "").toLowerCase();
            const code = String(course.code || "").toLowerCase();
            const instructor = String(
                course.instructor || ""
            ).toLowerCase();

            return (
                name.includes(searchTerm) ||
                code.includes(searchTerm) ||
                instructor.includes(searchTerm)
            );
        });

        elements.grid.replaceChildren();

        filteredCourses.forEach(course => {
            elements.grid.appendChild(
                createCourseCard(course)
            );
        });


        elements.totalCourses.textContent = myCourses.length;

        const totalCredits = myCourses.reduce(
            (total, course) =>
                total + (Number(course.credits) || 0),
            0
        );

        elements.totalCredits.textContent = totalCredits;

        elements.countLabel.textContent =
            `${myCourses.length} ${
                myCourses.length === 1 ? "course" : "courses"
            } added`;


        elements.emptyState.hidden =
            filteredCourses.length > 0;

        elements.grid.hidden =
            filteredCourses.length === 0;

        const emptyTitle =
            elements.emptyState.querySelector("h3");

        const emptyText =
            elements.emptyState.querySelector("p");

        const emptyButton =
            elements.emptyState.querySelector("button");

        if (myCourses.length === 0) {
            emptyTitle.textContent = "No courses yet";

            emptyText.textContent =
                "Add your first course to start organizing your studies.";

            emptyButton.hidden = false;

        } else if (filteredCourses.length === 0) {
            emptyTitle.textContent = "No matching courses";

            emptyText.textContent =
                "Try searching with a different course name, code, or instructor.";

            emptyButton.hidden = true;
        }
    }


function getCourseFormData() {
        const name = elements.name.value.trim();
        const code = elements.code.value.trim().toUpperCase();
        const instructor = elements.instructor.value.trim();
        const credits = Number(elements.credits.value);
        const description = elements.description.value.trim();

        if (!name || !code) {
            showMessage(
                "Course name and course code are required.",
                "error"
            );
            return null;
        }

        if (name.length > 100 || code.length > 30) {
            showMessage("Please check the course name and code length.", "error");
            return null;
        }

        if (instructor.length > 100) {
            showMessage("Instructor name cannot exceed 100 characters.", "error");
            return null;
        }

        if (description.length > 500) {
            showMessage("Description cannot exceed 500 characters.", "error");
            return null;
        }

        if (
            elements.credits.value.trim() === "" ||
            !Number.isInteger(credits) ||
            credits < 0 ||
            credits > 30
        ) {
            showMessage(
                "Credit hours must be a whole number between 0 and 30.",
                "error"
            );
            return null;
        }

        return {
            name,
            code,
            instructor,
            credits,
            description
        };
    }

function handleCourseSubmit(event) {
        event.preventDefault();

        showMessage("");

        const formData = getCourseFormData();

        if (!formData) return;

        const id = elements.courseId.value;

        const duplicateCode = getMyCourses().some(course =>
            String(course.code || "").toLowerCase() ===
                formData.code.toLowerCase() &&
            String(course.id) !== String(id)
        );

        if (duplicateCode) {
            showMessage(
                "You already have a course with this course code.",
                "error"
            );
            return;
        }


        if (id) {
            const courseIndex = allCourses.findIndex(course =>
                course &&
                String(course.id) === String(id) &&
                course.userId === session.userId
            );

            if (courseIndex === -1) {
                showMessage(
                    "This course could not be found.",
                    "error"
                );
                return;
            }

            const originalCourse = allCourses[courseIndex];

            allCourses[courseIndex] = {
                ...originalCourse,
                ...formData,
                updatedAt: new Date().toISOString()
            };

            if (!saveCourses()) {
                allCourses[courseIndex] = originalCourse;
                return;
            }

            closeForm();
            renderCourses();

            return;
        }


        const newCourse = {
            id: `course-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,

            userId: session.userId,

            ...formData,

            createdAt: new Date().toISOString()
        };

        allCourses.push(newCourse);

        if (!saveCourses()) {
            allCourses.pop();
            return;
        }

        closeForm();

        elements.search.value = "";

        renderCourses();
    }

function handleCourseAction(event) {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button || !elements.grid.contains(button)) return;

        const course = getMyCourses().find(
            item => String(item.id) === button.dataset.id
        );

        if (!course) return;

        if (button.dataset.action === "edit") {
            openForm(course);
            return;
        }

        if (button.dataset.action === "delete") {
            const confirmed = window.confirm(
                `Are you sure you want to delete "${course.name}"?`
            );

            if (!confirmed) return;

            const courseIndex = allCourses.findIndex(item =>
                item &&
                String(item.id) === String(course.id) &&
                item.userId === session.userId
            );

            if (courseIndex === -1) return;

            const originalCourse = allCourses[courseIndex];
            allCourses[courseIndex] = {
                ...originalCourse,
                isArchived: true,
                archivedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            if (!saveCourses()) {
                allCourses[courseIndex] = originalCourse;
                return;
            }

            renderCourses();
        }
    }


function openSidebar() {
        if (!elements.sidebar || !elements.sidebarOverlay) return;

        elements.sidebar.classList.add("open");
        elements.sidebarOverlay.classList.add("active");

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            "true"
        );
    }

function closeSidebar() {
        if (!elements.sidebar || !elements.sidebarOverlay) return;

        elements.sidebar.classList.remove("open");
        elements.sidebarOverlay.classList.remove("active");

        elements.menuToggle?.setAttribute(
            "aria-expanded",
            "false"
        );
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

    elements.sidebarOverlay?.addEventListener(
        "click",
        closeSidebar
    );

    elements.sidebar?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });


    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();

            if (!elements.formPanel.hidden) {
                closeForm();
            }
        }
    });
    document.addEventListener("keydown", trapModalFocus);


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

    elements.form.addEventListener(
        "submit",
        handleCourseSubmit
    );

    elements.grid.addEventListener(
        "click",
        handleCourseAction
    );

    elements.search.addEventListener(
        "input",
        renderCourses
    );

    elements.formPanel.addEventListener("click", event => {
        if (event.target.id === "course-modal-backdrop") {
            closeForm();
        }
    });


    elements.logoutButton.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) return;

        StudyFlowStorage.clearSession();

        window.location.href = "login.html";
    });

    renderCourses();

});