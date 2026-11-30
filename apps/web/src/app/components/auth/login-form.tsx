"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { loginAction, type LoginState } from "@/app/actions/login";
import { Button } from "@/app/components/ui/button";
import { Field, fieldErrorId } from "@/app/components/ui/field";
import { Input } from "@/app/components/ui/input";
import { type LoginFieldErrors, validateLogin } from "@/app/utils/login-validation";

const INITIAL_STATE: LoginState = { status: "idle", email: "" };

const INVALID_CREDENTIALS_MESSAGE = "E-mail ou senha incorretos. Confira os dados e tente de novo.";
const FAILURE_MESSAGE = "Não foi possível entrar agora. Confira sua conexão e tente de novo.";
const TOO_MANY_ATTEMPTS_MESSAGE = "Muitas tentativas de entrar. Aguarde alguns minutos e tente de novo.";

/** Formulário de "Entrar": valida no envio, no cliente e (de novo) no Server Action. */
export function LoginForm({ returnPath }: { returnPath: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<LoginFieldErrors | null>(null);
  const [handledState, setHandledState] = useState(state);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const focusedAtSubmitRef = useRef<HTMLElement | null>(null);

  // Credenciais incorretas: a senha é limpa; o e-mail continua preenchido.
  if (state !== handledState) {
    setHandledState(state);
    if (state.status === "invalid_credentials") {
      setPassword("");
    }
  }

  // As mensagens somem no próximo envio: enquanto ele roda ou o cliente reprova, valem só as do cliente.
  const showsServerResult = !isPending && !clientErrors;
  const serverErrors = showsServerResult && state.status === "invalid_input" ? state.fieldErrors : null;
  const fieldErrors = clientErrors ?? serverErrors ?? {};
  const emailError = fieldErrors.email;
  const hasInvalidCredentials = showsServerResult && state.status === "invalid_credentials";
  const passwordError =
    fieldErrors.password ?? (hasInvalidCredentials ? INVALID_CREDENTIALS_MESSAGE : undefined);

  // O foco vai para a Senha nas credenciais incorretas, para o primeiro campo inválido no erro de
  // validação do servidor e volta para onde estava na falha no envio.
  useEffect(() => {
    if (state.status === "invalid_credentials") {
      passwordRef.current?.focus();
    } else if (state.status === "invalid_input") {
      (state.fieldErrors.email ? emailRef : passwordRef).current?.focus();
    } else if ((state.status === "failure" || state.status === "too_many_attempts") && !isPending) {
      focusedAtSubmitRef.current?.focus();
    }
  }, [state, isPending]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const errors = validateLogin({ email, password });
    if (errors.email || errors.password) {
      // Nenhum envio sai: o Server Action não é chamado.
      event.preventDefault();
      setClientErrors(errors);
      (errors.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setClientErrors(null);
    // O botão fica desabilitado durante o envio e perderia o foco; guarda onde ele estava.
    focusedAtSubmitRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
      <input type="hidden" name="para" value={returnPath} />
      <Field id="email" label="E-mail" error={emailError}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoFocus
          placeholder="nome@empresa.com"
          ref={emailRef}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? fieldErrorId("email") : undefined}
        />
      </Field>
      <Field id="password" label="Senha" error={passwordError}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          ref={passwordRef}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? fieldErrorId("password") : undefined}
        />
      </Field>
      {showsServerResult && (state.status === "failure" || state.status === "too_many_attempts") && (
        <p role="alert" className="text-small text-danger-fg">
          {state.status === "failure" ? FAILURE_MESSAGE : TOO_MANY_ATTEMPTS_MESSAGE}
        </p>
      )}
      <Button type="submit" size="lg" loading={isPending}>
        Entrar
      </Button>
    </form>
  );
}
