"use client";

import { useActionState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

import { redeemInvite, type WelcomeState } from "./actions";

const fieldClass =
  "h-12 w-full rounded-xl bg-secondary px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:ring-2 aria-invalid:ring-destructive";

function Field({
  name,
  label,
  error,
  ...input
}: { name: string; label: string; error?: string } & React.ComponentProps<"input">) {
  const errorId = `${name}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={fieldClass}
        {...input}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function WelcomeForm({ initialCode }: { initialCode?: string }) {
  const [state, action, pending] = useActionState<WelcomeState, FormData>(redeemInvite, {});

  // The server can't know the user's timezone; the browser can. Read it at
  // submit time rather than in state, so there's no extra render.
  const submit = (formData: FormData) => {
    formData.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    return action(formData);
  };

  return (
    <form action={submit} className="mt-8 space-y-5" noValidate>
      <Field
        name="code"
        label="Invite code"
        placeholder="XXXX-XXXX-XXXX"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        defaultValue={state.values?.code ?? initialCode}
        error={state.errors?.code}
        required
      />
      <Field
        name="username"
        label="Username"
        placeholder="jonpaul"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        defaultValue={state.values?.username}
        error={state.errors?.username}
        required
      />
      <Field
        name="displayName"
        label="Name"
        placeholder="Optional"
        autoComplete="name"
        defaultValue={state.values?.displayName}
        error={state.errors?.displayName}
      />

      {state.errors?.form && (
        <p role="alert" className="text-sm text-destructive">
          {state.errors.form}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={cn(
          "h-12 w-full rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-[transform,opacity] active:scale-[0.98]",
          pending && "opacity-60",
        )}
      >
        {pending ? (
          <span className="flex items-center justify-center gap-2">
            <Spinner label="Joining" />
            Joining…
          </span>
        ) : (
          "Join"
        )}
      </button>
    </form>
  );
}
