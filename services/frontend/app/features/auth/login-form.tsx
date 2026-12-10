import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ApiError, errorRequestId, explainError } from '../../lib/api/errors';

const schema = z.object({
  email: z.string().trim().min(1, 'Введите email.').pipe(z.email('Введите корректный email.')),
  password: z.string().min(1, 'Введите пароль.'),
});
type Credentials = z.infer<typeof schema>;
type DemoModule = typeof import('./demo-accounts');
const roles = ['Учитель', 'Ученик', 'Родитель'] as const;

function failureText(error: unknown, demo: boolean): string {
  if (error instanceof ApiError) {
    if (error.status === 401)
      return demo
        ? 'Демо-вход недоступен. Попробуйте позже.'
        : 'Email или пароль не подошли. Проверьте данные.';
    if (error.status === 429) {
      const minutes = error.retryAfterMs
        ? Math.max(1, Math.ceil(error.retryAfterMs / 60_000))
        : null;
      return minutes === null
        ? 'Слишком много попыток входа. Повторите позже.'
        : `Слишком много попыток входа. Повторите через ${minutes} мин.`;
    }
  }
  return explainError(error);
}

export function LoginForm({
  onLogin,
  loadDemo,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  loadDemo?: () => Promise<DemoModule>;
}) {
  const [failure, setFailure] = useState<{ error: unknown; demo: boolean } | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Credentials>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  async function submit(credentials: () => Credentials | Promise<Credentials>, demo = false) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setFailure(null);
    setPasswordVisible(false);
    try {
      const { email, password } = await credentials();
      await onLogin(email, password);
    } catch (error) {
      setFailure({ error, demo });
    } finally {
      setValue('password', '');
      active.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      className="login-form"
      noValidate
      onSubmit={handleSubmit((values) => submit(() => values))}
    >
      {failure !== null && (
        <Alert tone="error" requestId={errorRequestId(failure.error)}>
          {failureText(failure.error, failure.demo)}
        </Alert>
      )}
      <div className="portal-entry-field">
        <label htmlFor="login-email">Email</label>
        <Input
          id="login-email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          readOnly={busy}
          placeholder="имя@школа.рф"
          {...register('email')}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'login-email-error' : undefined}
        />
        {errors.email && (
          <p className="portal-entry-field-error" id="login-email-error">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="portal-entry-field">
        <label htmlFor="login-password">Пароль</label>
        <div className="portal-entry-password">
          <Input
            id="login-password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete="current-password"
            required
            readOnly={busy}
            {...register('password')}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
          />
          <button
            type="button"
            className="portal-entry-reveal"
            aria-label="Показать/скрыть пароль"
            aria-pressed={passwordVisible}
            disabled={busy}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password && (
          <p className="portal-entry-field-error" id="login-password-error">
            {errors.password.message}
          </p>
        )}
      </div>
      <Button type="submit" className="portal-entry-submit" disabled={busy}>
        <span aria-live="polite">{busy ? 'Входим…' : 'Войти'}</span>
      </Button>
      <p className="portal-entry-help">Забыли пароль? Обратитесь к классному руководителю.</p>
      {loadDemo && (
        <div className="portal-entry-demo" role="group" aria-label="Демо-доступ">
          <p>Посмотреть на учебных данных</p>
          <div className="portal-entry-roles">
            {roles.map((role) => (
              <button
                key={role}
                type="button"
                disabled={busy}
                onClick={() =>
                  void submit(async () => {
                    const { demoAccounts, DEMO_LOGIN_PASSWORD } = await loadDemo();
                    const account = demoAccounts.find(({ label }) => label === role);
                    if (!account) throw new Error('Демо-роль недоступна.');
                    return { email: account.email, password: DEMO_LOGIN_PASSWORD };
                  }, true)
                }
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
