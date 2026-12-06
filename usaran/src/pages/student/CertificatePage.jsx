import { useLanguage } from '../../i18n/LanguageProvider';
import { useParams } from 'react-router-dom';
import { Award, ChevronLeft, Printer } from 'lucide-react';

import { getCourse } from '../../data/courses';
import { fullName, getUser } from '../../data/users';
import { useDemoSession } from '../../context/DemoSession';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/Misc';
import { certificateFor, enrolledCourses, useLms } from '../../lib/lms';

const longDate = (stamp, language) => new Date(stamp).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric' });

/** S10 / T5: printable certificate of completion. */
export function CertificatePage() {
  const { t: translate, language } = useLanguage();
  useLms();
  const { id } = useParams();
  const { student } = useDemoSession();
  const course = getCourse(id);
  const enrolled = enrolledCourses().some((e) => e.course.id === id);
  const learnTo = `/student/courses/${id}/learn`;

  if (!course || !enrolled) {
    return (
      <>
        <ShellTitle title={translate("Certificate")} />
        <div className="sl-card">
          <EmptyState title={translate("Course unavailable")} text={translate("You are not enrolled in this course.")} action={<ButtonLink to="/student/courses" icon={<ChevronLeft />}>{translate("My courses")}</ButtonLink>} />
        </div>
      </>
    );
  }

  const cert = certificateFor(id);
  if (!cert.complete || !cert.enabled) {
    return (
      <>
        <ShellTitle title={translate("Certificate")} />
        <div className="sl-card">
          <EmptyState
            icon={<Award size={24} />}
            title={translate("No certificate yet")}
            text={
              !cert.enabled
                ? translate("The teacher has not turned on certificates for this course.")
                : translate("Complete every lesson of the course to get your certificate. The course page lists what is left.")
            }
            action={<ButtonLink to={learnTo} icon={<ChevronLeft />}>{translate("Back to course")}</ButtonLink>}
          />
        </div>
      </>
    );
  }

  const teacher = fullName(getUser(course.teacherId));

  return (
    <>
      <ShellTitle title={translate("Certificate")} />
      <div className="fl-cert-page">
        <div className="fl-cert-actions ft-noprint">
          <ButtonLink to={learnTo} variant="secondary" icon={<ChevronLeft />}>{translate("Back to course")}</ButtonLink>
          <Button icon={<Printer />} onClick={() => window.print()}>{translate("Print / Save as PDF")}</Button>
        </div>

        <article className="fl-cert" aria-label={translate("Certificate of completion")}>
          <div className="fl-cert__inner">
            <span className="fl-cert__seal" aria-hidden="true"><Award /></span>
            <p className="fl-cert__kicker">{translate("Certificate of completion")}</p>
            <p className="fl-cert__lead">{translate("This certifies that")}</p>
            <h2 className="fl-cert__name">{fullName(student)}</h2>
            <p className="fl-cert__lead">{translate("has completed every lesson of the course")}</p>
            <h3 className="fl-cert__course">{course.title}</h3>
            <dl className="fl-cert__meta">
              <div>
                <dt>{translate("Completed")}</dt>
                <dd>{cert.completedAt ? longDate(cert.completedAt, language) : '—'}</dd>
              </div>
              <div>
                <dt>{translate("Teacher")}</dt>
                <dd>{teacher}</dd>
              </div>
            </dl>
          </div>
        </article>
      </div>
    </>
  );
}
