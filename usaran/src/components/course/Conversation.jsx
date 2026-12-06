import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { getAssignment, getQuiz, sendMessage, threadFor, useLms } from '../../lib/lms';
import { getCourse } from '../../data/courses';
import { fullName, getUser } from '../../data/users';
import { Avatar } from '../ui/Misc';
import { Button } from '../ui/Button';
import { formatDateTime } from '../../lib/format';

/**
 * S5: one conversation between a student and the teacher about an item
 * (kind 'assignment' or 'quiz'). Used on the student's assignment and grades
 * pages and on the teacher's submission and quiz-results pages.
 *
 * role:  who is writing ('student' | 'teacher')
 * about: optional { label } shown on the next message, e.g. { label: 'Grade: 88/100' }
 * Messages last for this run only (backend phase).
 */
export function Conversation({ kind, itemId, studentId, role, about, title = 'Questions', placeholder, compact = false }) {
  const { language, t: translate } = useLanguage();
  useLms();
  const [text, setText] = useState('');
  const thread = threadFor(kind, itemId, studentId);
  const messages = thread?.messages ?? [];
  const studentName = fullName(getUser(studentId));
  const item = kind === 'assignment' ? getAssignment(itemId) : getQuiz(itemId);
  const teacherName = fullName(getUser(getCourse(item?.courseId)?.teacherId));

  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendMessage({ kind, itemId, studentId, from: role, text, about });
    setText('');
  };

  return (
    <section className={compact ? 'ft-convo ft-convo--compact' : 'ft-convo'} aria-label={title}>
      <h3 className="ft-convo__title"><MessageSquare aria-hidden="true" />{translate(title)}</h3>
      {messages.length === 0 ? (
        <p className="ft-convo__empty">{role === 'student' ? translate("No questions yet. Your teacher sees what you write here.") : translate("The student has not asked anything yet.")}</p>
      ) : (
        <ol className="ft-convo__list">
          {messages.map((m) => {
            const name = m.from === 'teacher' ? teacherName : studentName;
            return (
              <li key={m.id} className={`ft-msg ft-msg--${m.from}`}>
                <Avatar name={name} size={28} />
                <div className="ft-msg__body">
                  <div className="ft-msg__meta">
                    <b>{name}</b>
                    <span>{formatDateTime(m.time, language)}</span>
                  </div>
                  {m.about?.label && <span className="ft-msg__about">{translate("About:")} {m.about.label}</span>}
                  <p>{m.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <form className="ft-convo__form" onSubmit={send}>
        {about?.label && <span className="ft-msg__about">{translate("About:")} {about.label}</span>}
        <label className="sr-only" htmlFor={`convo-${kind}-${itemId}-${studentId}`}>{role === 'student' ? translate("Your question") : translate("Your reply")}</label>
        <textarea
          id={`convo-${kind}-${itemId}-${studentId}`}
          className="textarea"
          rows={compact ? 2 : 3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ? translate(placeholder) : (role === 'student' ? translate("Ask your teacher a question") : translate("Reply to {name}", { name: studentName }))}
        />
        <div className="ft-convo__actions">
          <Button type="submit" variant="primary" size="sm" icon={<Send />} disabled={!text.trim()}>
            {role === 'student' ? translate("Send question") : translate("Send reply")}
          </Button>
        </div>
      </form>
    </section>
  );
}
