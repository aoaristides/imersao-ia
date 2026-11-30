"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { loginAction, type LoginState } from "@/app/actions/login";
import { Button } from "@/app/components/ui/button";
import { Field, fieldErrorId } from "@/app/components/ui/field";
import { Input } from "@/app/components/ui/input";

const INITIAL_STATE: LoginState = { status: "idle", email: "" };

const INVALID_CREDENTIALS_MESSAGE = "E-mail ou senha incorretos. Confira os dados e tente de novo.";
const FAILURE_MESSAGE = "Não foi possível entrar agora. Confira sua conexão e tente de novo.";

/** Formulário de "Entrar". Os campos de validação no cliente entram na T04. */
export function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);
  const [email, setEmail] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const hasInvalidCredentials = state.status === "invalid_credentials";

  // Credenciais incorretas: a senha foi limpa e o foco vai para ela. O e-mail continua preenchido.
  useEffect(() => {
    if (state.status === "invalid_credentials") {
      passwordRef.current?.focus();
    }
  }, [state]);

  return (
    <form action={formAction} noValidate className="mt-6 flex flex-col gap-4">
      <Field id="email" label="E-mail">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoFocus
          placeholder="nome@empresa.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <Field
        id="password"
        label="Senha"
        error={hasInvalidCredentials ? INVALID_CREDENTIALS_MESSAGE : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          ref={passwordRef}
          aria-invalid={hasInvalidCredentials || undefined}
          aria-describedby={hasInvalidCredentials ? fieldErrorId("password") : undefined}
        />
      </Field>
      {state.status === "failure" && (
        <p role="alert" className="text-small text-danger-fg">
          {FAILURE_MESSAGE}
        </p>
      )}
      <Button type="submit" size="lg" loading={isPending}>
        Entrar
      </Button>
    </form>
  );
}
