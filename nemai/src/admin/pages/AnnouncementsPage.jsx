import { PageHeader, StatusBadge } from "../components/ui";
import { IconMegaphone } from "../components/Icons";

// Placeholder. The cards below are the planned workflow, so the real feature can drop into the
// same layout: compose -> audience -> schedule -> history. Nothing here sends anything.
const PLANNED = [
  { title: "Compose", text: "Write a title, message and optional link, with a preview of the push notification and in-app card." },
  { title: "Audience", text: "Send to everyone, or narrow by language, membership or app version." },
  { title: "Schedule", text: "Send now or pick a time, in the user's time zone or Bangkok time." },
  { title: "History", text: "See every announcement with delivery and open counts." },
];

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader title="Announcements" description="Broadcast messages to NEM AI app users." actions={<StatusBadge status="soon" />} />
      <section className="ap-card ap-soon-hero">
        <span className="ap-soon-icon" aria-hidden="true"><IconMegaphone /></span>
        <div>
          <h2>Coming soon</h2>
          <p>Announcements will let admins send notifications to app users from here. Nothing can be sent yet.</p>
        </div>
      </section>
      <div className="ap-planned" aria-label="Planned features">
        {PLANNED.map((step, index) => (
          <article key={step.title} className="ap-card ap-planned-card" aria-disabled="true">
            <span className="ap-planned-step">Step {index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </article>
        ))}
      </div>
    </>
  );
}
