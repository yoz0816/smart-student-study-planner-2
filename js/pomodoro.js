document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    if (
        typeof StudyFlowStorage === "undefined" ||
        typeof StudyFlowStorage.getSession !== "function" ||
        typeof StudyFlowStorage.getUsers !== "function" ||
        typeof StudyFlowStorage.get !== "function" ||
        typeof StudyFlowStorage.set !== "function"
    ) {
        return;
    }

    const session = StudyFlowStorage.getSession();

    if (!session || !session.userId || session.role !== "student") {
        return;
    }

    const currentUser = StudyFlowStorage.getUsers().find(user =>
        user &&
        user.id === session.userId &&
        user.role === "student" &&
        user.isActive !== false
    );

    if (!currentUser) {
        return;
    }

    const userId = String(currentUser.id);

    const savedSettings = StudyFlowStorage.getStudentSettings(userId);
    const savedStudyPreferences =
        savedSettings.study && typeof savedSettings.study === "object"
            ? savedSettings.study
            : {};
    const focusMinutes =
        Number.isInteger(savedStudyPreferences.sessionMinutes) &&
        savedStudyPreferences.sessionMinutes >= 5 &&
        savedStudyPreferences.sessionMinutes <= 120
            ? savedStudyPreferences.sessionMinutes
            : 25;
    const shortBreakMinutes =
        Number.isInteger(savedStudyPreferences.shortBreakMinutes) &&
        savedStudyPreferences.shortBreakMinutes >= 1 &&
        savedStudyPreferences.shortBreakMinutes <= 30
            ? savedStudyPreferences.shortBreakMinutes
            : 5;
    const FOCUS_DURATION = focusMinutes * 60 * 1000;
    const BREAK_DURATION = shortBreakMinutes * 60 * 1000;

    const STATE_KEY =
        `studyflow_pomodoro_state_${encodeURIComponent(userId)}`;

    const HISTORY_KEY =
        `studyflow_pomodoro_history_${encodeURIComponent(userId)}`;

    const DURATIONS = {
        focus: FOCUS_DURATION,
        break: BREAK_DURATION
    };

    const originalPageTitle = document.title;

function createDefaultState() {
        return {
            mode: "focus",
            remainingMs: FOCUS_DURATION,
            isRunning: false,
            endsAt: null
        };
    }

function loadState() {
        const saved = StudyFlowStorage.get(
            STATE_KEY,
            null
        );

        if (
            !saved ||
            typeof saved !== "object" ||
            !["focus", "break"].includes(saved.mode)
        ) {
            return createDefaultState();
        }

        const duration = DURATIONS[saved.mode];

        const remainingMs =
            typeof saved.remainingMs === "number" &&
            Number.isFinite(saved.remainingMs)
                ? Math.max(0, Math.min(saved.remainingMs, duration))
                : duration;

        const endsAt =
            typeof saved.endsAt === "number" &&
            Number.isFinite(saved.endsAt) &&
            saved.endsAt > 0
                ? saved.endsAt
                : null;

        return {
            mode: saved.mode,
            remainingMs,
            isRunning: saved.isRunning === true && endsAt !== null,
            endsAt
        };
    }

    let state = loadState();

function saveState() {
        const saved = StudyFlowStorage.set(
            STATE_KEY,
            state
        );

        if (!saved) {
            console.error("StudyFlow: unable to save Pomodoro state.");
        }

        return saved;
    }

function getRemainingTime() {
        if (!state.isRunning || !state.endsAt) {
            return state.remainingMs;
        }

        return Math.max(0, state.endsAt - Date.now());
    }

function getHistory() {
        const history = StudyFlowStorage.get(
            HISTORY_KEY,
            []
        );

        return Array.isArray(history) ? history : [];
    }

function recordCompletedFocus(completionId) {
        const history = getHistory();

        const alreadyRecorded = history.some(record =>
            record &&
            record.id === completionId
        );

        if (alreadyRecorded) {
            return;
        }

        history.push({
            id: completionId,
            userId,
            mode: "focus",
            durationMinutes: focusMinutes,
            completedAt: new Date().toISOString()
        });

        if (!StudyFlowStorage.set(HISTORY_KEY, history)) {
            console.error(
                "StudyFlow: unable to save completed Pomodoro session."
            );
            return;
        }

        window.dispatchEvent(new CustomEvent(
            "studyflow:pomodoro-history-changed",
            { detail: { userId } }
        ));
    }

function getFocusStatistics() {
        const history = getHistory();

        const completedSessions = history.filter(record =>
            record &&
            record.userId === userId &&
            record.mode === "focus" &&
            Number.isInteger(record.durationMinutes) &&
            record.durationMinutes > 0
        );

        return {
            sessions: completedSessions.length,
            minutes: completedSessions.reduce(
                (total, record) => total + record.durationMinutes,
                0
            )
        };
    }
function completeTimer() {
        const completedMode = state.mode;

        if (completedMode === "focus") {
            const completionId = String(state.endsAt);

            recordCompletedFocus(completionId);
        }

        state = {
            mode: completedMode === "focus" ? "break" : "focus",
            remainingMs:
                completedMode === "focus"
                    ? BREAK_DURATION
                    : FOCUS_DURATION,
            isRunning: false,
            endsAt: null
        };

        saveState();
        render();
    }

function reconcileTimer() {
        if (
            state.isRunning &&
            state.endsAt &&
            Date.now() >= state.endsAt
        ) {
            completeTimer();
        }
    }

    const widget = document.createElement("section");

    widget.className = "pomodoro-widget";
    widget.setAttribute("aria-label", "Pomodoro focus timer");

    widget.innerHTML = `
        <button class="pomodoro-launcher" type="button" aria-expanded="false" aria-controls="pomodoro-panel" aria-label="Open Pomodoro timer">
            <span class="pomodoro-launcher-dot"></span>
            <span class="pomodoro-launcher-time">${String(focusMinutes).padStart(2, "0")}:00</span>
        </button>

        <div class="pomodoro-panel" id="pomodoro-panel" hidden>
            <div class="pomodoro-header">
                <div>
                    <span class="pomodoro-eyebrow">STUDYFLOW TIMER</span>
                    <h2>Focus session</h2>
                </div>

                <button  class="pomodoro-close"type="button"aria-label="Close timer">
                    ×
                </button>
            </div>

            <div class="pomodoro-mode-switch">
                <button class="pomodoro-mode active" type="button" data-mode="focus" aria-pressed="true">
                    Focus
                </button>

                <button class="pomodoro-mode" type="button" data-mode="break" aria-pressed="false">
                    Short break
                </button>
            </div>

            <div class="pomodoro-clock">
                <div class="pomodoro-time" role="timer" aria-label="Time remaining" aria-live="off">
                    ${String(focusMinutes).padStart(2, "0")}:00
                </div>

                <p class="pomodoro-status">
                    Ready to focus?
                </p>
            </div>

            <div class="pomodoro-controls">
                <button class="pomodoro-start" type="button">
                    Start focus
                </button>

                <button  class="pomodoro-reset"type="button" aria-label="Reset timer">
                    Reset
                </button>
            </div>

            <div class="pomodoro-divider"></div>
            <div class="pomodoro-statistics">
                <div>
                    <strong class="pomodoro-session-count">0</strong>
                    <span>Completed sessions</span>
                </div>

                <div>
                    <strong class="pomodoro-total-minutes">0m</strong>
                    <span>Focus time</span>
                </div>
            </div>

            <p class="pomodoro-hint">
                Focus for ${focusMinutes} minutes, then take a ${shortBreakMinutes}-minute break.
            </p>
        </div>
    `;

    document.body.appendChild(widget);

    const elements = {
        launcher: widget.querySelector(".pomodoro-launcher"),
        launcherTime: widget.querySelector(".pomodoro-launcher-time"),

        panel: widget.querySelector(".pomodoro-panel"),
        close: widget.querySelector(".pomodoro-close"),

        time: widget.querySelector(".pomodoro-time"),
        status: widget.querySelector(".pomodoro-status"),

        start: widget.querySelector(".pomodoro-start"),
        reset: widget.querySelector(".pomodoro-reset"),

        modes: widget.querySelectorAll(".pomodoro-mode"),

        sessionCount: widget.querySelector(
            ".pomodoro-session-count"
        ),

        totalMinutes: widget.querySelector(
            ".pomodoro-total-minutes"
        )
    };


function formatTime(milliseconds) {
        const totalSeconds = Math.ceil(
            Math.max(0, milliseconds) / 1000
        );

        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(seconds).padStart(2, "0")
        );
    }

function formatFocusMinutes(minutes) {
        if (minutes < 60) {
            return `${minutes}m`;
        }

        const hours = Math.floor(minutes / 60);
        const remaining = minutes % 60;

        return remaining
            ? `${hours}h ${remaining}m`
            : `${hours}h`;
    }

function updateModeButtons() {
        elements.modes.forEach(button => {
            const isActive = button.dataset.mode === state.mode;

            button.classList.toggle("active", isActive);

            button.setAttribute(
                "aria-pressed",
                String(isActive)
            );
        });
    }

function updateStatus() {
        if (state.isRunning) {
            elements.status.textContent =
                state.mode === "focus"
                    ? "Stay focused. You've got this."
                    : "Take a breath and recharge.";
            return;
        }

        if (state.remainingMs === 0) {
            elements.status.textContent = "Session completed!";
            return;
        }

        elements.status.textContent =
            state.mode === "focus"
                ? "Ready to focus?"
                : "Ready for a short break?";
    }


function render() {
        const remaining = getRemainingTime();
        const formatted = formatTime(remaining);

        elements.time.textContent = formatted;
        elements.launcherTime.textContent = formatted;

        elements.start.textContent = state.isRunning
            ? "Pause"
            : state.remainingMs === 0
                ? "Start again"
                : "Start " + (state.mode === "focus" ? "focus" : "break");

        elements.launcher.classList.toggle(
            "is-running",
            state.isRunning
        );

        widget.dataset.mode = state.mode;

        updateModeButtons();
        updateStatus();

        const statistics = getFocusStatistics();

        elements.sessionCount.textContent =
            statistics.sessions;

        elements.totalMinutes.textContent =
            formatFocusMinutes(statistics.minutes);

        document.title = state.isRunning
            ? `${formatted} | ${originalPageTitle}`
            : originalPageTitle;
    }

function startTimer() {
        if (state.isRunning) {
            state.remainingMs = getRemainingTime();
            state.isRunning = false;
            state.endsAt = null;

            saveState();
            render();
            return;
        }

        if (state.remainingMs <= 0) {
            state.remainingMs = DURATIONS[state.mode];
        }

        state.isRunning = true;
        state.endsAt = Date.now() + state.remainingMs;

        saveState();
        render();
    }

function resetTimer() {
        state.remainingMs = DURATIONS[state.mode];
        state.isRunning = false;
        state.endsAt = null;

        saveState();
        render();
    }

function switchMode(mode) {
        if (!DURATIONS[mode] || state.mode === mode) {
            return;
        }

        state = {
            mode,
            remainingMs: DURATIONS[mode],
            isRunning: false,
            endsAt: null
        };

        saveState();
        render();
    }

function openPanel() {
        elements.panel.hidden = false;

        elements.launcher.setAttribute(
            "aria-expanded",
            "true"
        );
    }

function closePanel() {
        elements.panel.hidden = true;

        elements.launcher.setAttribute(
            "aria-expanded",
            "false"
        );
    }

    elements.launcher.addEventListener("click", () => {
        if (elements.panel.hidden) {
            openPanel();
        } else {
            closePanel();
        }
    });

    elements.close.addEventListener("click", closePanel);
    elements.start.addEventListener("click", startTimer);
    elements.reset.addEventListener("click", resetTimer);
    elements.modes.forEach(button => {
        button.addEventListener("click", () => {
            switchMode(button.dataset.mode);
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !elements.panel.hidden) {
            closePanel();
        }
    });


    const timerInterval = window.setInterval(() => {
        if (!state.isRunning) {
            return;
        }

        if (getRemainingTime() <= 0) {
            completeTimer();
            return;
        }

        render();
    }, 250);

    window.addEventListener("storage", event => {
        if (event.key === STATE_KEY) {
            state = loadState();
            reconcileTimer();
            render();
        }

        if (event.key === HISTORY_KEY) {
            render();
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            reconcileTimer();
            render();
        }
    });

    window.addEventListener("beforeunload", () => {
        window.clearInterval(timerInterval);
    });

    reconcileTimer();
    render();
});
