# Agreed Changes for the Teacher Section

## 1. Student Progress and Quiz Results

**Problem.** The student's detail page derives individual course progress and quiz scores by adjusting overall figures. These numbers can differ from what the student sees.

**Solution.** Use the same data source for the teacher and student pages in the demo. Calculate course progress by dividing the number of completed lessons by the total number of lessons and multiplying by 100. For each quiz, show the student's highest recorded score and label it “Best attempt.” If the student has made no attempts, show “Not attempted yet.”

## 2. Revealing Correct Quiz Answers

**Problem.** The results page shows correct answers and explanations while the student can still try again.

**Solution.** Show the score and remaining attempts immediately. Reveal correct answers and explanations after the deadline by default. Give the teacher the option to reveal them after the student's last allowed attempt. Record every attempt so the remaining attempts are counted correctly.

## 3. Tracking Lesson Completion

**Problem.** A student can mark a lesson complete with one click, while the teacher's reports use hard-coded completion percentages.

**Solution.** Use a working video player and mark a video lesson complete once the student has watched at least 90% of it. Mark a quiz complete when the student earns a passing score and an assignment complete when the student submits it. Keep manual completion for readings and resources. Calculate the completion rates in teacher reports from these records.

## 4. Publishing Grades and Advancing the Queue

**Problem.** A grade published by the teacher does not appear on the student's page. The teacher must open the next submission manually.

**Solution.** The “Publish and go to next” action saves the grade and feedback to the browser's `localStorage` under the submission ID. Show the published grade on the student's page from the same store. Once the grade is saved, open the next ungraded submission in the teacher's queue. Load saved grades on startup when using the same browser and site address.

## 5. Lesson Discussions and Certificates of Completion

**Problem.** Teachers can enable discussions and certificates, but the corresponding features are unavailable on the student page.

**Solution.** Store these settings in `localStorage` per course. When discussions are enabled, show a Q&A section under each lesson and associate posts with that lesson. When certificates are enabled, show “View certificate” to students who have completed every lesson under the rules in item 3. Include the student's name, the course title, and a `Print / Save as PDF` option.

## 6. Announcements to the Entire Class

**Problem.** Teachers have no way to publish a class announcement, and students have no announcements section.

**Solution.** Add an “Announcements” section to the course page. The teacher writes a title and message and publishes them. Store announcements in `localStorage` per course and show them to enrolled students, newest first. The demo works within the same browser profile.

## 7. Quiz Question Types

**Problem.** The quiz editor supports only single-select and multiple-select questions. Students cannot enter short text, long text, or numeric answers.

**Solution.** Support single-select, multiple-select, true/false, short text, long text, and numeric questions in the quiz editor. Show the appropriate input on the student page. Automatically grade selection-based and numeric questions, as well as short text questions with predefined acceptable answers. The teacher grades long text answers manually. Show “Pending grading” until the teacher grades them. Store quizzes and grading data in `localStorage`. Add a question bank and a setting to shuffle questions at the start of each attempt.

## 8. Assignment Deadline Extension for One Student

**Problem.** Changing the assignment deadline changes it for the entire class.

**Solution.** Add an “Extend deadline” action to the student list that lets the teacher select a new date and time. Store the extension in `localStorage` by assignment and student. Show that student the new deadline and use it to determine whether the submission is late. Apply the original deadline to the rest of the class.

## 9. Gradebook

**Problem.** Teachers view grades on separate pages and calculate weighted totals by hand.

**Solution.** Add a course gradebook with students as rows, assignments and quizzes as columns, and a column for the overall grade. Use saved results for the scores. Store course grading weights in `localStorage` and validate that they add up to 100%. Distinguish “Not submitted” from “Pending grading” and mark the overall grade as provisional when scores are missing. Add a CSV download.

## 10. Automatic Notifications for At-Risk Students

**Problem.** Students receive no notification when the system flags them as at risk.

**Solution.** When the frontend detects a risk, automatically show a notification in the student's notifications section explaining the reason. Use React state to show each reason only once per run. Defer notification history storage to the backend phase.

# Agreed Changes for the Student Section

## 1. Lesson Notes

**Problem.** A note written in one lesson also appears in the Notes field of other lessons.

**Solution.** Update notes in React state using the student and lesson IDs. When a student opens a lesson, show only that lesson's note. Defer persistent storage to the backend phase.

## 2. Assignment Linked to a Lesson

**Problem.** The lesson page searches for assignments by title and opens the first assignment in the course if it cannot find a match.

**Solution.** Pass the assignment ID selected in the teacher's editor through shared React state. Open that specific assignment from the student page. If the link is missing or invalid, show “No assignment linked.”

## 3. Quiz Answers and Attempt Limits

**Problem.** Answers are lost after refreshing or leaving the page, and newly completed attempts do not count toward the attempt limit.

**Solution.** Automatically save the quiz draft in `sessionStorage` by student and quiz. Restore the answers and remaining time in the same tab. Add the attempt to a shared history when the student submits it or time runs out. Use the same history to count attempts on the quiz and results pages. Disable new attempts once the limit is reached. Defer persistent storage to the backend phase.

## 4. Calculating Average Grades

**Problem.** The student page takes a simple average of percentages without applying the course grading weights.

**Solution.** Use the same calculation and teacher-defined weights on the student page and in the teacher gradebook. Show the weighted grade and the points each component contributes for each course. Mark the result as “Provisional” when scores are missing.

## 5. Asking the Teacher a Question or Requesting Grade Clarification

**Problem.** The “Ask” button only shows a demo message, and there is no field for asking about a grade.

**Solution.** Let students open a question field from the assignment page. From the grades page, open the same conversation and indicate which grade the question is about. The teacher can read and reply from the relevant submission page, and the student can read the reply in the same conversation. Use shared React state for both demo roles. Defer message delivery and persistent storage to the backend phase.

## 6. Dashboard Metrics

**Problem.** The lesson completion and grade change figures are hard-coded, and the weekly goal cannot be changed.

**Solution.** Count lessons completed in the last seven days from completion records. Compare average grades for the current and previous months using the same calculation, and show the change only when enough data is available. Set the initial weekly goal to six hours, let the student change it, and recalculate the percentage achieved. Keep demo changes in React state.

## 7. Deadline Calendar

**Problem.** The dashboard only shows the next five deadlines. There is no single page for deadlines across all courses.

**Solution.** Add weekly and monthly calendar views covering assignments and quizzes in all of the student's courses. Show the time, course, and status, with a course filter and a link to the relevant item. Use the available frontend data and apply any individual deadline extension.

## 8. Resubmission and Version History

**Problem.** After receiving teacher feedback, students cannot submit a new version or see a history of their submissions.

**Solution.** Let the teacher explain what needs to change and return the work for revision. Let the student submit a new version, which goes back into the grading queue. Show both roles the versions, their submission dates, and the feedback for each version. Use shared React state for the demo and defer persistent storage to the backend phase.

## 9. Discussion Under Each Lesson

**Problem.** Students have nowhere under a lesson to ask a question or read earlier answers.

**Solution.** If the teacher enables discussions, show a “Questions and answers” section under the lesson. The student can post a question and see the teacher's reply underneath it. Associate demo posts with the lesson ID and show them to both roles during the same run. Defer persistent storage to the backend phase.

## 10. Certificate of Completion and Remaining Steps

**Problem.** Students cannot see exactly what remains to finish the course or open a certificate after completion.

**Solution.** List the remaining steps on the course page based on the lesson completion rules and link to each relevant lesson, quiz, or assignment. Once the student completes all lessons, show the course completion status. If certificates are enabled, also show a “View certificate” button. Include the student's name, the course title, and a `Print / Save as PDF` option.

## 12. Lesson Search

**Problem.** The current search finds courses by name or category. Students cannot find an individual lesson by title.

**Solution.** Extend the current search to include lesson titles from the student's enrolled courses using the available frontend data. Show the lesson and course titles in each result. Open the matching lesson when the student selects the result.
