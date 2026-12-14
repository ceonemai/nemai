import LegalDocumentPage from "./LegalDocumentPage";
import { Line, RevealLines } from "../motion/Motion";
import { useRevealAll } from "../motion/useReveal";
import { LEGAL_DOCUMENT_TYPES } from "../../services/legalApi";
import "./PrivacyPolicies.css";

function PolicyTable({ headers, rows }) {
  return (
    <div className="legal-table-wrapper">
      <table className="legal-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} data-label={headers[cellIndex]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Bundled copy, shown only when the backend document can't be loaded.
function StaticPrivacyPolicy() {
  useRevealAll(".legal-body .legal-section > h2");

  return (
    <div className="legal-page privacy-policy-page">
      <div className="legal-content-wrapper">
        <div className="legal-header">
          <RevealLines as="h1" instant delay={120}><Line>NEM AI Privacy Policy - Mobile App</Line></RevealLines>
          <p className="last-updated">Last updated: 11 December 2026</p>
        </div>

        <div className="legal-body">
          <section className="legal-section">
            <h2>1. Who we are</h2>
            <p>
              NEM AI (“we”, “us”) makes the NEM AI app. We are based in
              Bangkok, Thailand. This policy tells you what data we collect, why
              we collect it, who receives it, and the choices you have. It
              covers the NEM AI app for iPhone and iPad and our website.
            </p>
            <p>
              NEM AI gives suggestions about health and well-being. It does not
              give medical advice, and it does not replace a doctor.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. The data we collect</h2>
            <PolicyTable
              headers={["Data", "Examples", "When we collect it"]}
              rows={[
                ["Account", "Email address, or your Sign in with Apple identifier", "When you sign in"],
                ["Profile", "Name, date of birth, sex, height, weight, language", "When you fill in onboarding or edit your profile. Each item is optional."],
                ["Health details you enter", "Medicines and health conditions", "When you add them in your profile"],
                ["Apple Health data", "Sleep and sleep stages, steps, active energy, workouts, heart rate, resting heart rate, heart rate variability, blood oxygen, breathing rate, wrist temperature and cardio fitness (VO2 max)", "Only if you allow it in the iOS Health permission, and only as section 3 describes. NEM AI never writes to Apple Health."],
                ["Chat", "Your messages, photos you add, the answers, and your ratings of answers", "When you use the chat"],
                ["Approximate location", "Your province", "Only if you allow location. Your phone works out the province. Your exact location does not leave your phone."],
                ["Notifications", "A device token for push notifications, and your notification choices", "Only if you allow notifications"],
                ["App use", "Screens you open, buttons you tap, app version, device model and iOS version", "When you use the app. These events hold no health values."],
                ["Crash reports", "What the app was doing when it crashed, device model and iOS version", "When the app crashes"],
              ]}
            />
            <p>
              We do not collect your advertising identifier, and we do not
              track you across other companies' apps or websites.
            </p>
          </section>

          <section className="legal-section">
            <h2>3. How we use your health data</h2>
            <p>
              Your Apple Health data stays on your phone until you allow NEM AI
              to use it on the screen “Use your health data in NEM AI?”. If you
              allow it:
            </p>
            <ul>
              <li>To show your scores on Home, the app sends a daily summary to our server, for example heart rate variability, resting heart rate, sleep and workouts.</li>
              <li>When you send a chat message, the app adds a short summary of today and last night, for example your steps, heart rate and sleep stages.</li>
              <li>When you tap Ask on a health page, that message also adds more detail about that page, for example breathing and oxygen at night, or heart rate through the day.</li>
            </ul>
            <p>
              You can turn this off at any time in the app. After that, the app
              sends no new Apple Health data.
            </p>
            <p>
              We never use health data for advertising or marketing, and we
              never sell it.
            </p>
          </section>

          <section className="legal-section">
            <h2>4. How we use all data</h2>
            <ul>
              <li>To run the app: your account, your profile, Home scores, health pages and chat.</li>
              <li>To answer your chat messages, through the AI service in section 5.</li>
              <li>To show health notices for your province and, if you allow it, to send you notifications about them.</li>
              <li>To find and fix problems, from crash reports and app use events.</li>
              <li>To keep the service safe, for example daily chat limits and protection against misuse.</li>
              <li>To meet the law.</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>5. Who receives your data</h2>
            <p>
              We do not sell your data, and we do not share it with advertisers
              or data brokers. These companies receive data only to run NEM AI
              for us:
            </p>
            <PolicyTable
              headers={["Company", "What it does for us", "Data it receives", "Where"]}
              rows={[
                ["Google, Gemini API", "Writes the chat answers", "Your chat messages and photos, the profile and health details that help the answer, and the health summary of section 3 if you allowed it", "United States and other countries"],
                ["Google Cloud", "Runs our servers", "All data that our servers hold, health data included", "Singapore"],
                ["Neon", "Our database", "All data that our servers store, health data included", "Singapore"],
                ["Dify", "Ran our chat before December 2026", "Chat messages and health summaries from before December 2026", "United States, European Economic Area, United Kingdom, China, Australia, and Canada"],
                ["Privy", "Sign-in", "Email address or Sign in with Apple identifier", "United States"],
                ["Google, Firebase Analytics", "App use statistics", "App use events, device model, app version. No health data.", "United States"],
                ["Google, Firebase Crashlytics", "Crash reports", "Crash reports, device model, iOS version. No health data.", "United States"],
                ["Apple", "Delivers push notifications", "Device token and the notification text", "United States"],
              ]}
            />
            <p>
              Each company that receives your data from us must protect it at
              the same level as this policy, or better. Google does not use the
              chat data that we send through the paid Gemini API to train its
              models.
            </p>
            <p>
              We also give data to authorities when the law requires it, and to
              a buyer of our company under the same protections as this policy.
            </p>
          </section>

          <section className="legal-section">
            <h2>6. Where your data is kept, and for how long</h2>
            <p>
              Our servers and database are in Singapore. Some of the companies
              in section 5 process data in other countries, as the table shows.
            </p>
            <PolicyTable
              headers={["Data", "How long we keep it"]}
              rows={[
                ["Account, profile and health details", "Until you delete your account"],
                ["Daily health summaries and scores", "Until you delete your account"],
                ["Chats", "Until you delete the chat or your account"],
                ["Crash reports and app use events", "As long as Firebase keeps them"],
              ]}
            />
          </section>

          <section className="legal-section">
            <h2>7. Your choices</h2>
            <ul>
              <li><strong>Apple Health:</strong> change what NEM AI can read in the iOS Health app, under Sharing, Apps.</li>
              <li><strong>Health data in NEM AI:</strong> turn it on or off in the app at any time.</li>
              <li><strong>Location and notifications:</strong> turn them off in iOS Settings at any time.</li>
              <li><strong>Chats:</strong> delete a chat in the chat history.</li>
              <li><strong>Your account:</strong> delete it on the Profile tab, Delete account. We then delete your account and the data linked to it.</li>
              <li><strong>Anything else</strong>, for example a copy of your data or a correction: email{" "}<a href="mailto:info@nemai.io">info@nemai.io</a>.</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>8. Security</h2>
            <p>
              We encrypt data between the app and our servers, and in our
              database. Only the people who run NEM AI can reach it, and only to
              run the service. No system is fully safe. If a breach affects your
              data, we tell you as the law requires.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Children</h2>
            <p>
              NEM AI is not for children under 13. If we learn that a child
              under 13 gave us data, we delete it.
            </p>
          </section>

          <section className="legal-section">
            <h2>10. Your rights under Thai law</h2>
            <p>
              The Thailand Personal Data Protection Act B.E. 2562 (PDPA)
              protects your data. We use your data on these legal bases: your
              consent (for example for health data, location and
              notifications), our contract with you (to run the app), our
              legitimate interests (for example to fix crashes), and the law.
            </p>
            <p>
              You have the right to see your data and get a copy, to move it to
              another service, to correct it, to delete it, to limit or object
              to its use, and to withdraw your consent at any time. To use a
              right, email <a href="mailto:info@nemai.io">info@nemai.io</a>.
              You can also complain to the Personal Data Protection Committee of
              Thailand.
            </p>
          </section>

          <section className="legal-section">
            <h2>11. Changes to this policy</h2>
            <p>
              If we change what we collect, why we use it, or who receives it,
              we tell you in the app before the change takes effect.
            </p>
          </section>

          <section className="legal-section contact-section">
            <h2>12. Contact</h2>
            <p>
              <a href="mailto:info@nemai.io">info@nemai.io</a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function PrivacyPolicies() {
  return (
    <LegalDocumentPage
      type={LEGAL_DOCUMENT_TYPES.privacyPolicy}
      className="privacy-policy-page"
      fallbackTitle="Privacy Policy"
      renderFallback={() => <StaticPrivacyPolicy />}
    />
  );
}
