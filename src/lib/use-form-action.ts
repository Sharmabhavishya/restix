"use client";

import { useActionState, useRef, type KeyboardEvent, type SyntheticEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { formValues, initialState, type ActionState } from "./action-state";
import { isStalePage, STALE_PAGE } from "./stale-page";
import { useFormFeedback } from "./use-form-feedback";

export const SEND_FAILED = "That didn't send. Check your connection and try again. Nothing you typed is lost.";

type FormAction = (prev: ActionState, data: FormData) => Promise<ActionState>;

/**
 * useActionState for every form on ResTix, with the three things a form must not do:
 *
 * - **Lose the page when the request fails.** An action that never reached the server rejects, which
 *   would replace the whole page with the error screen. Here it becomes an error on the form.
 * - **Change answers after an error.** React 19 resets a form once its action ends, which puts ticks
 *   and dropdowns back to where they started (a "don't share my number" came back ticked). The reset
 *   is stopped whenever the result was a problem.
 * - **Send on Enter.** Enter goes to the next field; only a button sends. `enter: "submit"` turns that
 *   off for a form with one harmless field.
 *
 * Spread `form` on the `<form>`. See use-form-feedback.ts for `rev`.
 */
export function useFormAction(server: FormAction, { enter = "next" }: { enter?: "next" | "submit" } = {}) {
  const failed = useRef(false);
  const [state, action] = useActionState(async (prev: ActionState, data: FormData): Promise<ActionState> => {
    try {
      const result = (await server(prev, data)) ?? initialState;
      failed.current = Boolean(result.error || result.fieldErrors);
      return result;
    } catch (e) {
      unstable_rethrow(e); // a redirect after success arrives as a throw, and has to get through
      failed.current = true;
      return { error: isStalePage(e) ? STALE_PAGE : SEND_FAILED, values: formValues(data) };
    }
  }, initialState);
  const { ref, rev } = useFormFeedback(state);
  return {
    state,
    rev,
    form: {
      ref,
      action,
      onReset: (e: SyntheticEvent) => { if (failed.current) e.preventDefault(); },
      onKeyDown: enter === "next" ? enterGoesOn : undefined,
    },
  };
}

/** Enter in a one-line field moves to the next field that can be seen, and never sends the form. */
function enterGoesOn(e: KeyboardEvent<HTMLFormElement>) {
  const at = e.target as HTMLElement;
  if (e.key !== "Enter" || e.defaultPrevented || e.nativeEvent.isComposing || !(at instanceof HTMLInputElement) || ["submit", "button", "reset", "file"].includes(at.type)) return;
  e.preventDefault();
  const fields = [...e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]), select, textarea")]
    .filter((el) => el === at || (!(el as HTMLInputElement).disabled && el.tabIndex >= 0 && el.checkVisibility()));
  fields[fields.indexOf(at) + 1]?.focus();
}
