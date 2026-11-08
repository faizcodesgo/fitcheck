"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { loginAction, type LoginState } from "@/app/(auth)/actions";
import { api, errorMessage } from "@/client/api";
import { shake } from "@/client/spring";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";

type Mode = "signin" | "signup";
type Field = "name" | "email" | "password";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INITIAL: LoginState = { error: null, email: "" };

function validate(mode: Mode, fd: FormData): Partial<Record<Field, string>> {
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const errs: Partial<Record<Field, string>> = {};
  if (mode === "signup" && name.length < 2) errs.name = "Enter your name as it should appear on your resume.";
  if (!email) errs.email = "Enter your email.";
  else if (!EMAIL.test(email)) errs.email = "That doesn't look like an email. Check for a missing @ or dot.";
  if (mode === "signup" && password.length < 8) errs.password = `Use at least 8 characters (${password.length} so far).`;
  if (mode === "signin" && !password) errs.password = "Enter your password.";
  return errs;
}

export function AuthCard() {
  const formRef = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<Mode>("signin");
  const [state, signIn, signingIn] = useActionState(loginAction, INITIAL);
  const [dismissed, setDismissed] = useState<LoginState>(INITIAL);
  const [signingUp, setSigningUp] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Partial<Record<Field, string>>>({});
  const [showPw, setShowPw] = useState(false);
  const pending = signingIn || signingUp;
  const formError = localErr ?? (state !== dismissed ? state.error : null);

  useEffect(() => {
    if (state.error && formRef.current) shake(formRef.current);
  }, [state]);

  const fail = (message: string) => {
    setLocalErr(message);
    if (formRef.current) shake(formRef.current);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setFieldErr({});
    setLocalErr(null);
    setDismissed(state);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const errs = validate(mode, fd);
    setFieldErr(errs);
    setLocalErr(null);
    setDismissed(state);
    const first = (Object.keys(errs) as Field[])[0];
    if (first) {
      form.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      shake(form);
      return;
    }
    if (mode === "signin") {
      startTransition(() => signIn(fd));
      return;
    }
    setSigningUp(true);
    try {
      await api("/api/signup", { json: { name: fd.get("name"), email: fd.get("email"), password: fd.get("password") } });
      startTransition(() => signIn(fd));
    } catch (err) {
      fail(errorMessage(err));
    } finally {
      setSigningUp(false);
    }
  };

  const clear = (f: Field) => fieldErr[f] && setFieldErr((p) => ({ ...p, [f]: undefined }));

  return (
    <form ref={formRef} className="card auth" noValidate aria-labelledby="authTitle" onSubmit={onSubmit}>
      <Segmented
        label="Account"
        value={mode}
        onChange={switchMode}
        options={[
          { value: "signin", label: "Sign in" },
          { value: "signup", label: "Create account" },
        ]}
      />
      <h2 className="h3" id="authTitle">
        {mode === "signin" ? "Sign in to your resumes" : "Create your account"}
      </h2>
      {mode === "signup" && (
        <div className="field">
          <label htmlFor="auth-name">Your name</label>
          <input id="auth-name" name="name" type="text" autoComplete="name" aria-invalid={!!fieldErr.name || undefined} aria-describedby="auth-name-err" onChange={() => clear("name")} />
          <p className="err" id="auth-name-err" role="alert">
            {fieldErr.name}
          </p>
        </div>
      )}
      <div className="field">
        <label htmlFor="auth-email">College or personal email</label>
        <input id="auth-email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="name@college.edu.in" aria-invalid={!!fieldErr.email || undefined} aria-describedby="auth-email-err" onChange={() => clear("email")} />
        <p className="err" id="auth-email-err" role="alert">
          {fieldErr.email}
        </p>
      </div>
      <div className="field">
        <label htmlFor="auth-pw">
          Password {mode === "signup" && <span className="hint">at least 8 characters</span>}
        </label>
        <div className="pw-wrap">
          <input
            id="auth-pw"
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            aria-invalid={!!fieldErr.password || undefined}
            aria-describedby="auth-pw-err"
            onChange={() => clear("password")}
          />
          <button type="button" className="pw-toggle" aria-pressed={showPw} aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)}>
            {showPw ? "Hide" : "Show"}
          </button>
        </div>
        <p className="err" id="auth-pw-err" role="alert">
          {fieldErr.password}
        </p>
      </div>
      {formError && (
        <p className="form-err" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" block pending={pending}>
        {mode === "signin" ? "Sign in" : "Create account"}
      </Button>
      <p className="fine">Your resumes are private to your account. Delete everything any time from Settings.</p>
    </form>
  );
}
