document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.saveUsers !== "function"
    ) {
        window.location.replace("login.html");
        return;
    }

    const session = StudyFlowStorage.getSession();
    const users = StudyFlowStorage.getUsers();

    if (!session || !session.userId || session.role !== "student" || !Array.isArray(users)) {
        StudyFlowStorage.clearSession();
        window.location.replace("login.html");
        return;
    }

    let currentUser = users.find(user =>
        user && user.id === session.userId && user.role === "student" && user.isActive !== false
    );

    if (!currentUser) {
        StudyFlowStorage.clearSession();
        window.location.replace("login.html");
        return;
    }

    const get = id => document.getElementById(id);
    const form = get("profile-form");
    const formPanel = get("personal-info-panel");
    const editProfileButton = get("edit-profile-button");
    const message = get("profile-message");
    const photoInput = get("profile-photo-input");
    const uploadButton = get("upload-photo-button");
    const removePhotoButton = get("remove-photo-button");
    const cancelButton = get("cancel-profile-button");
    const logoutButton = get("logout-button");
    const sidebar = get("sidebar");
    const menuToggle = get("menu-toggle");
    const sidebarOverlay = get("sidebar-overlay");

    const fields = {
        fullName: get("profile-full-name"),
        email: get("profile-email"),
        studentId: get("profile-student-id"),
        department: get("profile-department"),
        academicYear: get("profile-academic-year"),
        phone: get("profile-phone")
    };

    let selectedPhoto = typeof currentUser.profilePhoto === "string"
        ? currentUser.profilePhoto
        : "";
    let originalValues = {};

    function getInitials(name) {
        const words = String(name || "Student").trim().split(/\s+/).filter(Boolean);
        return words.slice(0, 2).map(word => word.charAt(0).toUpperCase()).join("") || "S";
    }

    function setAvatar(element, photo, name) {
        if (!element) return;
        element.replaceChildren();

        if (photo) {
            const image = document.createElement("img");
            image.src = photo;
            image.alt = "Student profile picture";
            element.appendChild(image);
        } else {
            element.textContent = getInitials(name);
        }
    }

    function formatMemberDate(value) {
        if (!value) return "Not available";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Not available";
        return date.toLocaleDateString("en-US", {
            month: "short",
            year: "numeric"
        });
    }

    function displayValue(value) {
        return typeof value === "string" && value.trim() ? value.trim() : "Not added";
    }

    function showMessage(text, type) {
        if (!message) return;
        message.textContent = text;
        message.className = `profile-message ${type}`;
        message.hidden = false;
    }

    function clearMessage() {
        if (!message) return;
        message.textContent = "";
        message.className = "profile-message";
        message.hidden = true;
    }

    function collectValues() {
        return {
            fullName: fields.fullName.value.trim(),
            studentId: fields.studentId.value.trim(),
            department: fields.department.value.trim(),
            academicYear: fields.academicYear.value,
            phone: fields.phone.value.trim()
        };
    }

    function saveOriginalValues() {
        originalValues = collectValues();
        selectedPhoto = typeof currentUser.profilePhoto === "string"
            ? currentUser.profilePhoto
            : "";
    }

    function updateProfileDisplay() {
        const name = currentUser.fullName || "Student";
        const photo = typeof currentUser.profilePhoto === "string"
            ? currentUser.profilePhoto
            : "";

        get("overview-name").textContent = name;
        get("overview-email").textContent = currentUser.email || "No email available";
        get("overview-student-id").textContent = displayValue(currentUser.studentId);
        get("overview-department").textContent = displayValue(currentUser.department);
        get("overview-year").textContent = displayValue(currentUser.academicYear);
        get("overview-phone").textContent = displayValue(currentUser.phone);
        get("member-since").textContent = formatMemberDate(currentUser.createdAt);
        get("topbar-name").textContent = name;

        setAvatar(get("profile-photo"), photo, name);
        setAvatar(get("editor-avatar"), photo, name);
        setAvatar(get("topbar-avatar"), photo, name);
        removePhotoButton.hidden = !photo;
    }

    function populateForm() {
        fields.fullName.value = currentUser.fullName || "";
        fields.email.value = currentUser.email || "";
        fields.studentId.value = currentUser.studentId || "";
        fields.department.value = currentUser.department || "";
        fields.academicYear.value = currentUser.academicYear || "";
        fields.phone.value = currentUser.phone || "";
        saveOriginalValues();
        updateProfileDisplay();
    }

    function setEditing(isEditing) {
        formPanel.hidden = !isEditing;
        editProfileButton.setAttribute("aria-expanded", String(isEditing));
        editProfileButton.textContent = isEditing ? "Close editor" : "Edit profile";
    }

    function refreshUsers() {
        const latestUsers = StudyFlowStorage.getUsers();
        if (!Array.isArray(latestUsers)) return null;
        const index = latestUsers.findIndex(user => user && user.id === session.userId && user.role === "student");
        if (index === -1 || latestUsers[index].isActive === false) return null;
        return { users: latestUsers, index };
    }

    form.addEventListener("submit", event => {
        event.preventDefault();
        clearMessage();

        const values = collectValues();

        if (values.fullName.length < 2 || values.fullName.length > 60) {
            showMessage("Full name must contain between 2 and 60 characters.", "error");
            fields.fullName.focus();
            return;
        }

        if (values.studentId.length > 30 || values.department.length > 80 || values.phone.length > 25) {
            showMessage("Please check the length of your profile information.", "error");
            return;
        }

        const latest = refreshUsers();
        if (!latest) {
            showMessage("Your account could not be found. Please sign in again.", "error");
            return;
        }

        const updatedUser = {
            ...latest.users[latest.index],
            ...values
        };

        if (selectedPhoto) {
            updatedUser.profilePhoto = selectedPhoto;
        } else {
            delete updatedUser.profilePhoto;
        }

        latest.users[latest.index] = updatedUser;

        if (!StudyFlowStorage.saveUsers(latest.users)) {
            showMessage("Your changes could not be saved. Please check your browser storage and try again.", "error");
            return;
        }

        currentUser = updatedUser;
        populateForm();
        showMessage("Your profile has been updated successfully.", "success");
        setEditing(false);
    });

    editProfileButton.addEventListener("click", () => {
        if (formPanel.hidden) {
            clearMessage();
            setEditing(true);
            fields.fullName.focus();
            return;
        }

        populateForm();
        clearMessage();
        setEditing(false);
    });

    cancelButton.addEventListener("click", () => {
        populateForm();
        clearMessage();
        setEditing(false);
    });

    uploadButton.addEventListener("click", () => photoInput.click());

    photoInput.addEventListener("change", async () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
            showMessage("Choose a JPG, PNG, or WebP image.", "error");
            photoInput.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showMessage("Your profile picture must be 5 MB or smaller.", "error");
            photoInput.value = "";
            return;
        }

        uploadButton.disabled = true;

        try {
            selectedPhoto = await StudyFlowStorage.compressProfilePhoto(file);
            setAvatar(get("profile-photo"), selectedPhoto, fields.fullName.value);
            setAvatar(get("editor-avatar"), selectedPhoto, fields.fullName.value);
            removePhotoButton.hidden = false;
            clearMessage();
        } catch (error) {
            console.error("StudyFlow Profile: Unable to process profile picture.", error);
            showMessage("Unable to process that image. Please choose another JPG, PNG, or WebP file.", "error");
        } finally {
            uploadButton.disabled = false;
            photoInput.value = "";
        }
    });

    removePhotoButton.addEventListener("click", () => {
        selectedPhoto = "";
        setAvatar(get("profile-photo"), "", fields.fullName.value);
        setAvatar(get("editor-avatar"), "", fields.fullName.value);
        removePhotoButton.hidden = true;
        photoInput.value = "";
        clearMessage();
    });

    fields.fullName.addEventListener("input", () => {
        if (!selectedPhoto) {
            setAvatar(get("editor-avatar"), "", fields.fullName.value);
        }
    });

    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;
            StudyFlowStorage.clearSession();
            window.location.href = "login.html";
        });
    }

    function closeSidebar() {
        if (sidebar) sidebar.classList.remove("sidebar-open");
        if (sidebarOverlay) sidebarOverlay.classList.remove("overlay-visible");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    }

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            const isOpen = sidebar.classList.toggle("sidebar-open");
            if (sidebarOverlay) sidebarOverlay.classList.toggle("overlay-visible", isOpen);
            menuToggle.setAttribute("aria-expanded", String(isOpen));
        });
    }

    if (sidebarOverlay) sidebarOverlay.addEventListener("click", closeSidebar);
    if (sidebar) sidebar.querySelectorAll("a").forEach(link => link.addEventListener("click", closeSidebar));

    populateForm();
});