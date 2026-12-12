document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const dialog = document.createElement("dialog");
    dialog.className = "logout-confirm-dialog";
    dialog.setAttribute("aria-labelledby", "logout-confirm-title");
    dialog.setAttribute("aria-describedby", "logout-confirm-description");

    const content = document.createElement("div");
    content.className = "logout-confirm-content";

    const icon = document.createElement("span");
    icon.className = "logout-confirm-icon";
    icon.setAttribute("aria-hidden", "true");
    const iconImage = document.createElement("img");
    iconImage.src = "../assets/icons/log-out.svg";
    iconImage.alt = "";
    icon.appendChild(iconImage);

    const title = document.createElement("h2");
    title.id = "logout-confirm-title";
    title.textContent = "Log out?";

    const description = document.createElement("p");
    description.id = "logout-confirm-description";
    description.textContent = "Are you sure you want to log out of your StudyFlow account?";

    const actions = document.createElement("div");
    actions.className = "logout-confirm-actions";

    const cancelButton = document.createElement("button");
    cancelButton.className = "logout-confirm-cancel";
    cancelButton.type = "button";
    cancelButton.textContent = "No, stay";

    const confirmButton = document.createElement("button");
    confirmButton.className = "logout-confirm-submit";
    confirmButton.type = "button";
    confirmButton.textContent = "Yes, log out";

    actions.append(cancelButton, confirmButton);
    content.append(icon, title, description, actions);
    dialog.appendChild(content);
    document.body.appendChild(dialog);

    let confirmationPromise = null;

function confirmLogout() {
        if (confirmationPromise) return confirmationPromise;

        if (typeof dialog.showModal !== "function") {
            return Promise.resolve(
                window.confirm("Are you sure you want to log out?")
            );
        }

        confirmationPromise = new Promise(resolve => {
            dialog.addEventListener("close", () => {
                const confirmed = dialog.returnValue === "confirm";
                confirmationPromise = null;
                resolve(confirmed);
            }, { once: true });

            dialog.showModal();
            cancelButton.focus();
        });

        return confirmationPromise;
    }

    cancelButton.addEventListener("click", () => {
        dialog.close("cancel");
    });

    confirmButton.addEventListener("click", () => {
        dialog.close("confirm");
    });

    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close("cancel");
    });

    dialog.addEventListener("cancel", event => {
        event.preventDefault();
        dialog.close("cancel");
    });

    window.StudyFlowLogout = Object.freeze({
        confirm: confirmLogout
    });
});
