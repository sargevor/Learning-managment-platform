# Ուսուցարան — Online Learning Management Platform (frontend)

A complete, frontend-only interface for an online learning platform with separate **student**, **teacher** and **admin** environments. Choose English, Armenian or Russian in the public header or under **Settings → Language** in the demo. The browser remembers the selection. Course and lesson content is displayed in its original language.

> This is a demonstration UI. There is no backend, database, API, or authentication. Mock data in `src/data` seeds the app; changes made in the browser go to a shared store (`src/lib/store.js`). A few of them are saved in the browser's `localStorage` and survive a reload; everything else resets. See **Shared demo data** below.

## Run

```bash
npm install
npm run dev        # development server
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build
```

Requires Node 18+. A static build that works from any folder or host (hash-based URLs) can be made with:

```bash
VITE_HASH_ROUTER=true npx vite build --base ./
```

## Tech

- React 18 + JavaScript (JSX) + Vite
- React Router 6 for routing
- Plain CSS with design tokens (`src/styles`); see Design below
- Lucide icons, self-hosted Noto Sans / Noto Serif Armenian fonts
- Hand-built SVG charts (no chart library)

## Design

- Light, airy surfaces on a cool gray background. Brand navy `#0F1E3D` is the main color (buttons, logo, active states, progress and chart fills); indigo `#4A5BD0` marks small highlights such as the serif accent word in headlines and links.
- Pastel tints (`.t-sky`, `.t-mint`, `.t-lilac`, `.t-sun`, `.t-rose`, `.t-peach`) color categories, lesson types and icon boxes (`.tint-box`).
- Photos are framed as arches, after Armenian stone architecture; the logo is the same arch.
- Noto Sans Armenian 800 for headings, Noto Serif Armenian for accent words; pill-shaped buttons, tabs and inputs; 20–28px card radii.

## Structure

```
src/
  App.jsx                 route table
  main.jsx                entry, fonts, global styles
  data/                   mock data + derived read-only views
    courses.js users.js enrollments.js assignments.js quizzes.js analytics.js lessonContent.js
    studentView.js teacherView.js
    admin.js              admin user directory, course review queue, platform totals, report series
  context/                ToastContext, DemoSession (in-memory demo state),
                          AdminData (users, review queue, categories and activity log for the admin pages)
  lib/format.js           Armenian date/number formatting, fixed demo "today" (15 Oct 2026)
  components/
    ui/                   Button, Field (Input/Select/Textarea/Checkbox/Toggle), SearchBar, Badge/StatusBadge,
                          Progress (bar/ring), StatCard, DataTable, Overlay (Modal/ConfirmDialog/Dropdown),
                          Misc (Card, PageHeader, Breadcrumbs, Tabs, Segmented, Pagination, Notice,
                          DemoFlag, Avatar, Person, Thumb, Skeleton), EmptyState
    charts/Charts.jsx     BarChart, LineChart, HBarChart, DonutChart, ChartCard
    course/               CourseCard, LessonItem, AssignmentCard, QuizCard, GradingPanel
    layout/               PublicLayout, AppShell (collapsible sidebar + top bar), Brand
    admin/AdminBits.jsx   role/status badges, share bars, activity log row
  pages/
    public/               Home, Catalog, CourseDetails, About, Login/Register, NotFound
    student/              Dashboard, MyCourses, Learn, Assignments, AssignmentDetail, Quizzes,
                          Quiz (intro → questions → review), QuizResults, Grades, Progress
    teacher/              Dashboard, Courses, CourseForm (create/edit), CourseDetail, CourseContent,
                          Assignments, AssignmentSubmissions, Quizzes, QuizEditor, Students,
                          StudentDetail, GradingCenter, Reports
    admin/                Dashboard, Users, Courses (course approval), Reports, Settings
    shared/               Profile, Settings (used by students and teachers)
  lib/visual.js           category tints and icons, demo portraits, home page photos
  styles/                 base.css (tokens), components.css, layout.css, pages.css, landing.css (home page, `lp-` classes),
                          admin.css (admin pages, `adm-` classes)
```

## Shared demo data

The teacher and student views read the same records, so what one role does shows up for the other (switch roles with the toggle in the top bar).

- `src/lib/store.js`: the store. Pages subscribe with `useLms()`.
- `src/lib/lms.js`: every calculation both roles use: lesson completion, course progress, submissions and versions, quiz scoring, weighted grades, at-risk rules, deadlines with extensions, the gradebook and its CSV.

| Kept in `localStorage` (same browser and site address) | This run only (resets on reload) |
|---|---|
| Published grades (by submission id) | Lesson completions and video progress |
| Course settings: discussions, certificate, enrolment | Lesson notes |
| Announcements | Lesson ↔ assignment/quiz links edited by the teacher |
| Quizzes edited or created by the teacher, question bank | Quiz attempts (an unfinished attempt is kept in `sessionStorage` for the tab) |
| Teacher scores for written quiz answers | Submissions, returns for revision, version history |
| Individual deadline extensions | Questions to the teacher and lesson Q&A |
| Gradebook weights | Weekly study goal, at-risk notifications |
| The signed-in teacher | |

Teachers: the demo signs in as Armen Sargsyan. To sign in as another teacher, open the avatar menu on any teacher page and pick **Sign in as another teacher**. Each teacher sees only their own courses. On a student's profile they see only the courses that student takes with them, and the grades, progress, last activity and study time from those courses. A student who takes none of their courses cannot be opened.

To reset the saved part, clear the site's storage in the browser (keys start with `usaran:v1:`).

Completion rules: a video completes after 90% of it has been played (the demo uses a short CC0 sample clip), a quiz lesson when its quiz is passed, an assignment lesson when the work is handed in; readings and resources are marked by hand.

## Routes

Public: `/`, `/courses`, `/courses/:id`, `/about`, `/login`, `/register`

Student: `/student/dashboard`, `/student/courses`, `/student/courses/:id/learn`, `/student/assignments`, `/student/assignments/:id`, `/student/quizzes`, `/student/quizzes/:id`, `/student/quizzes/:id/results`, `/student/grades`, `/student/progress`, `/student/calendar`, `/student/courses/:id/certificate`, `/student/profile`, `/student/settings`

Teacher: `/teacher/dashboard`, `/teacher/courses`, `/teacher/courses/create`, `/teacher/courses/:id`, `/teacher/courses/:id/edit`, `/teacher/courses/:id/content`, `/teacher/assignments`, `/teacher/assignments/:id/submissions`, `/teacher/quizzes`, `/teacher/quizzes/:id/edit` (use `new` as the id for a new quiz), `/teacher/students`, `/teacher/students/:id`, `/teacher/grading`, `/teacher/reports`, `/teacher/profile`, `/teacher/settings`

Admin: `/admin/dashboard`, `/admin/users` (accepts `?q=`, `?user=<id>`, `?new=1`), `/admin/courses` (accepts `?review=<id>`), `/admin/reports`, `/admin/settings` (accepts `?section=<name>`, `?category=new`)

Unknown URLs show a not-found page inside the matching environment.

## Demo roles

- On `/login`, pick **Ուսանող** (student) or **Դասավանդող** (teacher); any well-formed email and a 6+ character password work, or use "Լրացնել օրինակային տվյալներով".
- Inside the app, the switch in the top bar moves between the student, teacher and admin environments at any time. Sign-up offers only student and teacher, because admins add other admins from the Users page.
- Demo admin: Mariam Avetisyan. The admin pages share one in-memory store, so approving a course, deciding a teacher application or blocking a user updates the sidebar badges, the dashboard queue and the activity log until the page is reloaded.
- Demo student: Անի Հակոբյան. Demo teacher: Արմեն Սարգսյան (teaches React, JavaScript, Python, SQL, Algorithms).

## Notes

- Statistics on the home page, dashboards and reports are illustrative and marked with a "Ցուցադրական տվյալներ" label.
- Course thumbnails load from Unsplash; if an image cannot load, a styled placeholder is shown instead. Home page photos, category photos and demo portraits are self-hosted in `public/images` (Unsplash license).
- Export buttons show a demonstration message and do not produce files; Print uses the browser print dialog with a print stylesheet.
