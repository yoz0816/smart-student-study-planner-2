document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const loginPage = "login.html";
    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.saveUsers !== "function"
    ) {
        window.location.replace(loginPage);
        return;
    }

    const session = StudyFlowStorage.getSession();
    let users = StudyFlowStorage.getUsers();
    let admin = Array.isArray(users)
        ? users.find(user =>
            user &&
            String(user.id) === String(session && session.userId) &&
            user.role === "admin" &&
            user.isActive !== false
        )
        : null;

    if (!session || session.role !== "admin" || !admin) {
        StudyFlowStorage.clearSession();
        window.location.replace(loginPage);
        return;
    }

    const get = id => document.getElementById(id);
    const elements = {
        name: get("admin-profile-name-input"),
        email: get("admin-profile-email-input"),
        message: get("admin-profile-message"),
        form: get("admin-profile-form"),
        editor: get("admin-profile-editor"),
        editButton: get("admin-profile-edit-button"),
        overviewName: get("admin-profile-overview-title"),
        overviewEmail: get("admin-profile-overview-email"),
        accountId: get("admin-profile-id"),
        created: get("admin-profile-created"),
        overviewAvatar: get("admin-profile-photo"),
        editorAvatar: get("admin-profile-editor-avatar"),
        file: get("admin-profile-file"),
        upload: get("admin-profile-upload"),
        remove: get("admin-profile-remove"),
        cancel: get("admin-profile-cancel"),
        logout: get("admin-logout")
    };

    const required = [
        elements.name,
        elements.email,
        elements.message,
        elements.form,
        elements.editor,
        elements.editButton,
        elements.overviewName,
        elements.overviewEmail,
        elements.accountId,
        elements.created,
        elements.overviewAvatar,
        elements.editorAvatar,
        elements.file,
        elements.upload,
        elements.remove,
        elements.cancel
    ];

    if (required.some(element => !element)) {
        console.error("StudyFlow Admin Profile: Required page elements are missing.");
        return;
    }

    let selectedPhoto = typeof admin.profilePhoto === "string"
        ? admin.profilePhoto
        : "";

function showMessage(text, type) {
        elements.message.textContent = text;
        elements.message.className = `admin-form-message ${type}`;
        elements.message.hidden = false;
    }

function clearMessage() {
        elements.message.textContent = "";
        elements.message.className = "admin-form-message";
        elements.message.hidden = true;
    }

function setAvatar(element, photo) {
        if (typeof StudyFlowStorage.renderProfileAvatar === "function") {
            StudyFlowStorage.renderProfileAvatar(element, {
                ...admin,
                profilePhoto: photo
            });
            return;
        }

        element.textContent = (admin.fullName || "Administrator")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("") || "A";
    }

function formatMemberDate(value) {
        if (!value) return "Not recorded";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Not recorded";
        return date.toLocaleDateString(undefined, {
            month: "short",
            year: "numeric"
        });
    }

function renderProfile() {
        const name = admin.fullName || "Administrator";
        const email = admin.email || "No email available";
        selectedPhoto = typeof admin.profilePhoto === "string"
            ? admin.profilePhoto
            : "";

        elements.name.value = name;
        elements.email.value = email;
        elements.overviewName.textContent = name;
        elements.overviewEmail.textContent = email;
        elements.accountId.textContent = String(admin.id || "—");
        elements.created.textContent = formatMemberDate(admin.createdAt);
        setAvatar(elements.overviewAvatar, selectedPhoto);
        setAvatar(elements.editorAvatar, selectedPhoto);
        const sidebarName = get("admin-name");
        const sidebarAvatar = get("admin-avatar");
        const topbarName = get("admin-topbar-name");
        const topbarAvatar = get("admin-topbar-avatar");
        if (sidebarName) sidebarName.textContent = name;
        if (sidebarAvatar) setAvatar(sidebarAvatar, selectedPhoto);
        if (topbarName) topbarName.textContent = name;
        if (topbarAvatar) setAvatar(topbarAvatar, selectedPhoto);
        elements.remove.hidden = !selectedPhoto;
        elements.file.value = "";
    }

function setEditing(isEditing) {
        elements.editor.hidden = !isEditing;
        elements.editButton.setAttribute("aria-expanded", String(isEditing));
        elements.editButton.textContent = isEditing ? "Close editor" : "Edit profile";
    }

function refreshAdmin() {
        const latestUsers = StudyFlowStorage.getUsers();
        if (!Array.isArray(latestUsers)) return false;

        const latestAdmin = latestUsers.find(user =>
            user &&
            String(user.id) === String(session.userId) &&
            user.role === "admin" &&
            user.isActive !== false
        );
        if (!latestAdmin) return false;

        users = latestUsers;
        admin = latestAdmin;
        return true;
    }

    elements.form.addEventListener("submit", event => {
        event.preventDefault();
        clearMessage();

        const fullName = elements.name.value.trim();
        if (fullName.length < 2 || fullName.length > 60) {
            showMessage("Name must contain between 2 and 60 characters.", "error");
            elements.name.focus();
            return;
        }

        if (!refreshAdmin()) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }

        const index = users.findIndex(user =>
            user &&
            String(user.id) === String(session.userId) &&
            user.role === "admin"
        );
        if (index < 0) {
            showMessage("The administrator account could not be found.", "error");
            return;
        }

        const updatedAdmin = {
            ...users[index],
            fullName
        };
        if (selectedPhoto) {
            updatedAdmin.profilePhoto = selectedPhoto;
        } else {
            delete updatedAdmin.profilePhoto;
        }
        users[index] = updatedAdmin;

        if (!StudyFlowStorage.saveUsers(users)) {
            showMessage("Unable to save your profile. Check browser storage and try again.", "error");
            return;
        }

        admin = updatedAdmin;
        renderProfile();
        showMessage("Your administrator profile has been saved.", "success");
        setEditing(false);
    });

    elements.editButton.addEventListener("click", () => {
        if (elements.editor.hidden) {
            clearMessage();
            setEditing(true);
            elements.name.focus();
            return;
        }

        renderProfile();
        clearMessage();
        setEditing(false);
    });

    elements.upload.addEventListener("click", () => elements.file.click());
    elements.file.addEventListener("change", () => {
        const file = elements.file.files && elements.file.files[0];
        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            showMessage("Choose a JPG, PNG, or WebP image.", "error");
            elements.file.value = "";
            return;
        }
        if (file.size > 1024 * 1024) {
            showMessage("Your profile photo must be 1 MB or smaller.", "error");
            elements.file.value = "";
            return;
        }

        const reader = new FileReader();
        reader.addEventListener("load", () => {
            if (typeof reader.result !== "string") {
                showMessage("Unable to read that image. Please try another file.", "error");
                return;
            }
            selectedPhoto = reader.result;
            setAvatar(elements.overviewAvatar, selectedPhoto);
            setAvatar(elements.editorAvatar, selectedPhoto);
            elements.remove.hidden = false;
            clearMessage();
        });
        reader.addEventListener("error", () => {
            showMessage("Unable to read that image. Please try again.", "error");
        });
        reader.readAsDataURL(file);
    });

    elements.remove.addEventListener("click", () => {
        selectedPhoto = "";
        setAvatar(elements.overviewAvatar, "");
        setAvatar(elements.editorAvatar, "");
        elements.remove.hidden = true;
        elements.file.value = "";
        clearMessage();
    });

    elements.cancel.addEventListener("click", () => {
        if (!refreshAdmin()) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }
        renderProfile();
        clearMessage();
        setEditing(false);
    });

    if (elements.logout) {
        elements.logout.addEventListener("click", async () => {
            if (!await StudyFlowLogout.confirm()) return;

            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
        });
    }

    window.addEventListener("storage", event => {
        if (event.key !== "studyflow_users") return;
        if (!refreshAdmin()) {
            StudyFlowStorage.clearSession();
            window.location.replace(loginPage);
            return;
        }
        renderProfile();
        setEditing(false);
    });

    renderProfile();
});
