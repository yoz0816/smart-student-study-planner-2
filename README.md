
# StudyFlow – Smart Student Study Planner

StudyFlow is a responsive, browser-based academic planning application designed to help university students organize courses, manage academic tasks, schedule study sessions, receive reminders, and monitor their learning progress in one centralized workspace.

The application also includes an administrator dashboard for monitoring registered student accounts and managing account activity.

Built with **HTML5, CSS3, and JavaScript**, StudyFlow uses the browser's **LocalStorage API** for data persistence. It runs entirely on the frontend and does not require a backend, database, frontend framework, Node.js, or npm.

---
## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Project Objectives](#2-project-objectives)
3. [Application Features](#3-application-features)
4. [Technologies Used](#4-technologies-used)
5. [Project Structure](#5-project-structure)
6. [Installation and Setup](#6-installation-and-setup)
7. [How to Use StudyFlow](#7-how-to-use-studyflow)
8. [Focus Timer and Study Tracking](#8-focus-timer-and-study-tracking)
9. [Notifications](#9-notifications)
10. [Data Storage](#10-data-storage)
11. [Security and Limitations](#11-security-and-limitations)
12. [Future Improvements](#12-future-improvements)
13. [Conclusion](#13-conclusion)

---

## 1. Project Overview

### Background and Problem

University students regularly manage multiple courses, assignments, examinations, deadlines, and independent study activities. When these responsibilities are organized across notebooks, calendars, and messaging applications, maintaining a clear academic plan can become difficult.

This can lead to missed deadlines, poorly organized study schedules, inconsistent study habits, and limited awareness of academic progress.

### Proposed Solution

StudyFlow addresses these challenges by providing a centralized digital workspace for academic planning and progress monitoring.

Students can manage their courses, create and prioritize academic tasks, schedule study sessions, organize reminders, use a focus timer, and review their learning progress.

The application also provides an administrator dashboard for managing student accounts and viewing available platform statistics.

### Target Users

StudyFlow supports two user roles:

**Student**

- Organize personal courses and academic tasks.
- Manage assignments, priorities, and deadlines.
- Schedule study sessions.
- Create and manage academic reminders.
- Track task completion and learning progress.
- Use the Pomodoro focus timer.
- View personal academic statistics.

**Administrator**

- Access the administrator dashboard.
- View registered student accounts.
- Search students by name or email.
- Activate or deactivate student accounts.
- Review recent student registrations.
- Monitor available platform statistics.

### Project Scope

StudyFlow is a frontend-only web application developed using HTML, CSS, and Vanilla JavaScript.

Application data is stored locally in the browser using LocalStorage. The application does not use a centralized server or database, and data does not automatically synchronize between different browsers or devices.

---

## 2. Project Objectives

### General Objective

To design and develop a responsive, user-friendly web application that enables university students to organize academic activities, manage study time, and monitor learning progress while providing administrators with basic student account management capabilities.

### Specific Objectives

1. **Organize academic activities:** Allow students to create and manage courses and tasks with priorities, deadlines, searching, and filtering.
2. **Improve time management:** Provide a study scheduling system that organizes sessions by date and time and prevents overlapping sessions.
3. **Reduce missed deadlines:** Provide a reminder management system with optional browser notifications.
4. **Encourage consistent study habits:** Provide a Pomodoro timer with configurable focus and short-break durations, defaulting to 25 and 5 minutes.
5. **Monitor academic progress:** Present task completion, course progress, and study activity through visual summaries and statistics.
6. **Support multiple user roles:** Provide separate student and administrator workflows.
7. **Improve usability:** Deliver a responsive interface with light and dark themes.
8. **Demonstrate practical web development:** Apply HTML, CSS, JavaScript, DOM manipulation, event handling, form validation, and browser storage.

### Technical Learning Objectives

The project demonstrates practical implementation of:

- Semantic HTML5 and page structure.
- CSS3 styling, layouts, and responsive design.
- JavaScript programming and DOM manipulation.
- Event handling and form validation.
- LocalStorage-based data persistence.
- CRUD (Create, Read, Update, Delete) operations.
- Browser Notification API.
- Client-side authentication workflows.
- Role-based application interfaces.
- Web Crypto API for password hashing.
- JSON configuration loading using Fetch API.
- Reusable visual assets and organized project architecture.

### Expected Outcome

A functional, well-structured frontend prototype that demonstrates how standard web technologies can be used to develop an academic planning and management application without requiring a backend or database.

---

## 3. Application Features

### 3.1 Student Features

| Feature | Description |
|---|---|
| Student Dashboard | Displays an overview of academic activities, statistics, and study information. |
| Course Management | Create, view, update, and archive personal courses. |
| Task Management | Create, edit, delete, search, and filter academic tasks. |
| Study Schedule | Organize study sessions by date and time while preventing overlapping sessions. |
| Progress Tracking | Monitor task completion, course progress, and study activity. |
| Reminder Management | Create, edit, complete, undo, and delete academic reminders. |
| Pomodoro Timer | Provides focus and short-break sessions, with default durations of 25 and 5 minutes. |
| Focus Statistics | Tracks completed focus sessions and accumulated focus time. |
| Browser Notifications | Displays due-reminder notifications when permission is granted and the application is running. |
| Authentication | Allows students to register, log in, and log out. |
| Profile Management | Update personal details and upload a profile photo. Images up to 5 MB are resized and compressed before storage. |
| Settings | Change appearance, notification preferences, password, and study-session preferences. |
| Theme Selection | Supports light and dark appearance modes, saved per student. |

### 3.2 Administrator Features

| Feature | Description |
|---|---|
| Administrator Dashboard and Analytics | Review platform statistics, task completion, study activity, and course performance. |
| Student Management | View registered student accounts and their academic summaries. |
| Student Search | Search student accounts by name or email address. |
| Account Management | Activate or deactivate student accounts. |
| Recent Registrations | View recently registered students. |
| Academic Records | Browse student courses, tasks, and scheduled sessions; edit or archive courses. |
| Administrator Profile and Settings | Update the administrator profile photo and name, change the workspace theme, and update the password. |

---

## 4. Technologies Used

StudyFlow is developed using standard frontend web technologies.

| Technology | Purpose |
|---|---|
| HTML5 | Application structure and semantic markup |
| CSS3 | Styling, layouts, themes, and responsive design |
| JavaScript (ES6+) | Application logic, validation, and interactions |
| JSON | External administrator configuration |
| SVG | External icons, logos, and illustrations |
| LocalStorage API | Browser-based data persistence |
| Web Crypto API | Client-side password hashing using PBKDF2-SHA-256 |
| Fetch API | Loading the administrator configuration |
| Web Notification API | Optional browser reminder notifications |
| Python 3 HTTP Server | Local development server |

### Development Requirements

- Python 3
- A modern web browser
- A code editor such as Visual Studio Code

No Node.js, npm, frontend framework, or database installation is required.

---

## 5. Project Structure

The project is organized into separate directories for configuration, visual assets, stylesheets, JavaScript functionality, and application pages.

```text
smart-student-study-planner/
│
├── assets/
│   ├── icons/
│   ├── illustrations/
│   ├── images/
│   └── logo/
│
├── config/
│   └── admin-config.json
│
├── css/
│   ├── admin.css
│   ├── admin-password-resets.css
│   ├── auth.css
│   ├── courses.css
│   ├── dashboard.css
│   ├── logout-dialog.css
│   ├── profile.css
│   ├── progress.css
│   ├── promodoro.css
│   ├── notifications.css
│   ├── schedule.css
│   ├── settings.css
│   ├── style.css
│   ├── tasks.css
│   └── theme.css
│
├── js/
│   ├── admin-academic.js
│   ├── admin-profile.js
│   ├── admin-settings.js
│   ├── admin.js
│   ├── admin-password-resets.js
│   ├── auth.js
│   ├── courses.js
│   ├── dashboard.js
│   ├── logout-dialog.js
│   ├── notifications.js
│   ├── pomodoro.js
│   ├── password-recovery.js
│   ├── profile.js
│   ├── progress.js
│   ├── schedule.js
│   ├── settings.js
│   ├── storage.js
│   ├── tasks.js
│   └── theme.js
│
├── pages/
│   ├── admin-analytics.html
│   ├── admin-courses.html
│   ├── admin-dashboard.html
│   ├── admin-profile.html
│   ├── admin-schedule.html
│   ├── admin-settings.html
│   ├── admin-tasks.html
│   ├── courses.html
│   ├── dashboard.html
│   ├── login.html
│   ├── notifications.html
│   ├── password-recovery.html
│   ├── profile.html
│   ├── progress.html
│   ├── register.html
│   ├── schedule.html
│   ├── settings.html
│   └── tasks.html
│
├── .gitignore
├── index.html
└── README.md
```

The JavaScript is divided by responsibility: `storage.js` handles LocalStorage access and shared profile-photo processing; `auth.js` handles student authentication and password operations; student feature scripts handle their associated pages; and the `admin-*.js` scripts handle administrator pages and academic records.

## 6. Installation and Setup

### Prerequisites

Before running StudyFlow, make sure you have:

1. Python 3 installed.
2. A modern web browser.
3. A code editor or terminal.

### Step 1: Get the Project

Download or clone the project repository.

If the project is already available on your computer, open a terminal and navigate to its directory:

```bash
cd ~/Downloads/smart-student-study-planner
```

You can use a different directory if you saved the project somewhere else.

### Step 2: Start the Local Server

Run the following command:

```bash
python3 -m http.server 5500
```

The server will start on port `5500`.

### Step 3: Open StudyFlow

Open your browser and visit:

```text
http://localhost:5500
```

The StudyFlow landing page should appear.

### Step 4: Stop the Server

To stop the local server, return to the terminal and press:

```text
Ctrl + C
```

### Important

Always run StudyFlow through a local HTTP server instead of opening HTML files directly.

Using `localhost` allows the browser to load external assets and JSON configuration files through HTTP and provides a secure context for browser features that recognize localhost as trustworthy.

---

## 7. How to Use StudyFlow

### 7.1 Student Workflow

1. Open the StudyFlow landing page.
2. Navigate to the registration page.
3. Create a student account using the registration form.
4. Log in using the registered account credentials.
5. Access the student dashboard.
6. Create and manage academic courses.
7. Add tasks and organize them according to their priorities and deadlines.
8. Schedule study sessions and manage the study timetable.
9. Create reminders for important academic activities.
10. Use the Pomodoro timer to support productive study sessions.
11. Review academic progress and study statistics.
12. Update profile information and adjust appearance, notification, and study preferences.

### 7.2 Administrator Workflow

StudyFlow uses an external JSON configuration file to define the default administrator account.

The administrator configuration is stored in:

```text
config/admin-config.json
```

**Default administrator profile:**

| Field | Value |
|---|---|
| Username | `admin` |
| Email | `admin@studyflow.local` |
| Role | Administrator |

#### First-Time Administrator Setup

1. Open the StudyFlow login page.
2. Enter the configured administrator username or email.
3. Submit the login form.
4. If the administrator account does not exist, StudyFlow requests an initial password.
5. Create and confirm the administrator password.
6. The password is hashed using PBKDF2-SHA-256.
7. The administrator account is saved in browser LocalStorage.
8. StudyFlow automatically starts the administrator session and opens the administrator dashboard.

After the initial setup, the administrator can log in using the configured username or email and the password created during setup.

#### Administrator Responsibilities

The administrator can:

- View registered student accounts.
- Search student accounts by name or email.
- Activate student accounts.
- Deactivate student accounts.
- Review recent registrations.
- Monitor available platform statistics.
- Browse student courses, tasks, and scheduled sessions; edit or archive courses.
- Update the administrator profile, workspace theme, and password.

**Important:** The administrator profile configuration is publicly accessible through the frontend. The password is not stored in the JSON configuration file. This implementation is intended for an academic demonstration, not production-level authentication.

---

## 8. Focus Timer and Study Tracking

StudyFlow includes a Pomodoro focus timer designed to encourage productive study sessions and effective study habits.

### 8.1 Pomodoro Timer

The timer provides two modes:

| Mode | Duration |
|---|---:|
| Focus Session | 25 minutes by default; configurable from 5 to 120 minutes |
| Short Break | 5 minutes by default; configurable from 1 to 30 minutes |

Available timer controls include:

- Start a session.
- Pause a running session.
- Resume a paused session.
- Switch between focus and break modes.
- Reset the timer.

### 8.2 Timer Persistence

The Pomodoro timer maintains its state when the student navigates between supported application pages or refreshes the browser.

The timer uses a saved completion timestamp to calculate the remaining time rather than relying only on a running JavaScript interval.

Each student's timer state is stored separately using a user-specific LocalStorage key.

### 8.3 Focus Session Tracking

When a focus session completes:

- The completed focus session is recorded.
- The configured focus duration is added to the Pomodoro focus statistics.
- The completed session is stored in the student's focus history.
- The timer switches to the short-break mode.

Break sessions do not contribute to completed focus session totals.

### 8.4 Focus Statistics

The timer displays:

- Total completed focus sessions.
- Accumulated focus time.

These statistics are stored separately from scheduled study-session statistics to avoid counting the same activity twice.

### Important Limitations

- The timer requires an open application page to update its visible countdown.
- The saved completion timestamp allows the timer to reconcile elapsed time after navigation or refresh.
- The timer does not execute continuously while the browser is closed.
- Completed focus sessions are stored locally in the browser.

---

## 9. Notifications

StudyFlow creates in-app notifications for study activity, including deadlines, overdue tasks, upcoming study sessions, and saved reminder records.

### How to View Notifications

1. Open the StudyFlow application.
2. Navigate to the Notifications page.
3. Use the All, Unread, and Read filters to review notifications.
4. Select **Enable browser alerts** and allow permission if you want browser alerts for saved reminders.

Saved reminders remain in LocalStorage and continue to generate in-app notifications. Reminder notifications open the Notifications page; there is no separate Reminders page.

### Browser Notification Requirements

- The browser must support the Notification API.
- Notification permission must be granted.
- The application must be accessed through a secure context, such as HTTPS or localhost.
- StudyFlow must remain open in an authenticated application page that loads reminder monitoring.

### Important Limitations

- Notifications are handled by client-side JavaScript.
- There is no notification server or push-notification service.
- Notifications are not delivered when the application is closed.
- Notifications do not continue after the browser or relevant application page is closed.
- Browser settings may block notifications.

---

## 10. Data Storage

StudyFlow uses the browser's LocalStorage API to store application information.

This allows users to retain their data between browser sessions without requiring a backend or database.

### Main LocalStorage Keys

| Key | Description |
|---|---|
| `studyflow_users` | Stores registered student and administrator account records. |
| `studyflow_session` | Stores the current login session. |
| `studyflow_courses` | Stores course records. |
| `studyflow_tasks` | Stores academic task records. |
| `studyflow_schedule` | Stores study session records. |
| `studyflow_reminders` | Stores academic reminder records. |
| `studyflow_theme` | Stores the theme preference used outside student-specific settings, including the administrator workspace. |
| `studyflow_settings_<userId>` | Stores an individual student's appearance, notification, and study preferences. |
| `studyflow_notified_reminders_<userId>` | Stores notification history for an individual student. |
| `studyflow_pomodoro_state_<userId>` | Stores an individual student's Pomodoro timer state. |
| `studyflow_pomodoro_history_<userId>` | Stores completed Pomodoro focus sessions for an individual student. |

Profile photos are stored in the `studyflow_users` records. Student and administrator profile pages accept images up to 5 MB, resize them to a maximum dimension of 512 pixels, and compress the stored image to 512 KB or less before saving.

### External Configuration

The default administrator profile is stored separately in:

```text
config/admin-config.json
```

This JSON file contains the administrator's profile information, including:

- Administrator ID.
- Username.
- Full name.
- Email address.
- Role.
- Account activity status.

It does not contain the administrator's password.

### Data Persistence

- Application data is stored in the browser.
- Data remains available after refreshing or reopening the browser, provided it has not been cleared.
- Focus and notification records use student-specific storage keys.
- Pomodoro state and history are stored separately for each student.
- Student academic records are associated with their respective user identifiers.
- Data does not automatically synchronize between different browsers or devices.

**Important:** Clearing browser data or LocalStorage can permanently remove the application's saved records.

---

## 11. Security and Limitations

StudyFlow is an academic frontend prototype developed for educational purposes.

Although it implements client-side authentication workflows, password hashing, and role-based application interfaces, it does not provide production-level security.

### Security Limitations

1. **Client-side authentication:** Authentication logic runs inside the browser and can be inspected or modified.
2. **Local data storage:** User records and application information are stored in browser LocalStorage.
3. **Client-side authorization:** Role checks are performed by JavaScript and are not enforced by a trusted server.
4. **Public administrator configuration:** Administrator profile information is provided through a publicly accessible JSON configuration file.
5. **Local password storage:** Passwords are hashed using PBKDF2-SHA-256 before being stored, but browser-based storage is not equivalent to secure server-side authentication.
6. **No centralized database:** Application records are stored locally rather than in a protected server-side database.
7. **No secure user isolation:** User-specific filtering in the application does not provide server-enforced data isolation.
8. **No centralized synchronization:** Data is not shared automatically between different devices or browsers.

Password hashing in the browser does not make the application equivalent to a secure server-side authentication system.

### Recommended Production Improvements

A production version should include:

- A secure backend.
- Server-side password hashing.
- Secure session management.
- Server-side authentication and authorization.
- Database-backed data storage.
- Server-enforced user data isolation.
- Secure API communication.
- Proper account recovery and administration workflows.

StudyFlow should therefore be treated as an educational prototype rather than a production-ready platform.

---

## 12. Future Improvements

Possible future enhancements include:

- Backend integration using Python and FastAPI.
- MySQL database integration.
- Secure server-side authentication and authorization.
- Cloud-based data synchronization.
- Push notifications.
- Calendar integration.
- Advanced academic analytics.
- Study recommendations.
- Exporting schedules and progress reports.
- Enhanced study streak tracking.
- Mobile application support.

These improvements could transform StudyFlow from a browser-based academic prototype into a more comprehensive student management platform.

---

## 13. Conclusion

StudyFlow provides a centralized digital environment for organizing academic activities and monitoring learning progress.

By combining course management, task tracking, study scheduling, reminders, Pomodoro focus sessions, and progress monitoring, the application aims to help university students manage their academic responsibilities more effectively.

Developed using HTML5, CSS3, Vanilla JavaScript, JSON configuration, and LocalStorage, StudyFlow demonstrates how core frontend web technologies can be combined to build a functional and responsive academic planning application.

**StudyFlow – Plan Smarter. Study Better. Achieve More.**
