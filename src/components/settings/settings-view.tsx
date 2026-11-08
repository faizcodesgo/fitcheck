"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { useTheme } from "@/components/shell/theme-button";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { DeleteDialog } from "./delete-dialog";

interface Summary {
  resumes: number;
  jobs: number;
  matches: number;
  profiles: number;
}

export function SettingsView({ summary, email }: { summary: Summary; email: string }) {
  const router = useRouter();
  const toast = useToast();
  const [theme, setTheme] = useTheme();
  const rows: [string, number][] = [
    ["Resume versions", summary.resumes],
    ["Job descriptions", summary.jobs],
    ["Match reports", summary.matches],
    ["Linked profiles", summary.profiles],
  ];

  return (
    <div className="settings-grid">
      <section className="card pad settings-row" aria-labelledby="themeH">
        <div>
          <h2 className="h3" id="themeH">
            Theme
          </h2>
          <p className="muted">Light paper is the default. Dark is remembered on this device.</p>
        </div>
        <Segmented
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </section>

      <section className="card pad" aria-labelledby="dataH">
        <h2 className="h3" id="dataH">
          Your data
        </h2>
        <p className="muted small" style={{ marginTop: 4 }}>
          Signed in as <span className="mono">{email}</span>. Resumes are private to your account. Uploaded files aren&apos;t stored, only the text we extract from them. Usage counts store the event type and time, never resume content.
        </p>
        <dl className="data-sum">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card pad settings-row danger" aria-labelledby="delDataH">
        <div>
          <h2 className="h3" id="delDataH">
            Delete my data
          </h2>
          <p className="muted">Removes every resume version, job, match report, bullet suggestion, linked profile and saved search. Your login stays.</p>
        </div>
        <DeleteDialog
          scope="data"
          trigger="Delete my data"
          title="Delete everything you've added?"
          body={`This removes ${summary.resumes} resume versions, ${summary.jobs} jobs, ${summary.matches} match reports and ${summary.profiles} linked profiles. It can't be undone.`}
          onDone={() => {
            toast("All your data is deleted. Your account is still here.");
            router.refresh();
          }}
        />
      </section>

      <section className="card pad settings-row danger" aria-labelledby="delAccH">
        <div>
          <h2 className="h3" id="delAccH">
            Delete my account
          </h2>
          <p className="muted">Everything above, plus your login. You&apos;ll be signed out.</p>
        </div>
        <DeleteDialog
          scope="account"
          trigger="Delete my account"
          title="Delete your account?"
          body="Your login and everything in it go for good. You can sign up again later with the same email."
          onDone={() => startTransition(() => signOutAction())}
        />
      </section>
    </div>
  );
}
