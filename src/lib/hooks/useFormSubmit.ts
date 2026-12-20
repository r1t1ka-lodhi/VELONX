"use client";

import { useRef, useState, type FormEvent } from "react";

export function useFormSubmit(handler: (event: FormEvent<HTMLFormElement>) => Promise<void>) {
  const pending = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;

    pending.current = true;
    setSubmitting(true);
    try {
      await handler(event);
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  return { submit, submitting };
}
