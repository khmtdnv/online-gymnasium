import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Alert } from '../../components/ui/alert';
import { ApiError, errorRequestId, explainError } from '../../lib/api/errors';
import { DEMO_LOGIN_PASSWORD, demoAccounts } from './demo-accounts';

const schema = z.object({
  email: z.email('Введите корректный email.'),
  password: z.string().min(1, 'Введите пароль.'),
});

/** Кнопочному демо-входу не подходят упрёки ручной формы: посетитель ничего не вводил. */
function failureText(error: unknown, demo: boolean): string {
  if (error instanceof ApiError && demo) {
    if (error.status === 401)
      return 'Демо-вход недоступен: сервер не принял демо-учётку. Попробуйте позже.';
    if (error.status === 429) {
      const minutes = error.retryAfterMs
        ? Math.max(1, Math.round(error.retryAfterMs / 60_000))
        : null;
      return minutes === null
        ? 'Демо-вход временно ограничен. Повторите позже.'
        : `Демо-вход временно ограничен. Повторите через ${minutes} мин.`;
    }
  }
  if (error instanceof ApiError && error.status === 401)
    return 'Email или пароль не подошли. Проверьте данные.';
  return explainError(error);
}

/** Форма входа «Графит»: поля с подписями-метками, демо-доступ кнопками-строками.
 * Макет: design/ink-redesign/login.html. */
export function LoginForm({
  onLogin,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [failure, setFailure] = useState<{ error: unknown; demo: boolean } | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  async function submit({ email, password }: z.infer<typeof schema>, demo: boolean) {
    setFailure(null);
    try {
      await onLogin(email, password);
    } catch (error) {
      setFailure({ error, demo });
    } finally {
      setValue('password', '');
    }
  }
  /** Демо-кнопка идёт тем же путём, что и ручной сабмит: валидация, ошибки, блокировка. */
  function loginAsDemo(email: string) {
    setValue('email', email, { shouldValidate: true });
    setValue('password', DEMO_LOGIN_PASSWORD, { shouldValidate: true });
    void handleSubmit((values) => submit(values, true))();
  }
  return (
    <form
      className="login-form"
      noValidate
      onSubmit={handleSubmit((values) => submit(values, false))}
    >
      <h2 className="label login-form-title">Вход в портал</h2>
      {failure !== null && (
        <Alert tone="error" requestId={errorRequestId(failure.error)}>
          {failureText(failure.error, failure.demo)}
        </Alert>
      )}
      <label className="login-field" htmlFor="login-email">
        <span className="label">Email</span>
        <Input
          id="login-email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          placeholder="имя@школа.рф"
          className={errors.email ? 'is-invalid' : undefined}
          {...register('email')}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'login-email-error' : undefined}
        />
        {errors.email && (
          <p className="login-field-error" id="login-email-error">
            {errors.email.message}
          </p>
        )}
      </label>
      <label className="login-field login-field-password" htmlFor="login-password">
        <span className="label">Пароль</span>
        <Input
          id="login-password"
          type={passwordVisible ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="••••••••"
          className={errors.password ? 'is-invalid' : undefined}
          {...register('password')}
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'login-password-error' : undefined}
        />
        <button
          type="button"
          className="login-reveal"
          aria-label="Показать/скрыть пароль"
          aria-pressed={passwordVisible}
          disabled={isSubmitting}
          onClick={() => {
            setPasswordVisible((visible) => !visible);
          }}
        >
          {passwordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
        {errors.password && (
          <p className="login-field-error" id="login-password-error">
            {errors.password.message}
          </p>
        )}
      </label>
      <Button type="submit" className="login-submit" disabled={isSubmitting}>
        {isSubmitting ? 'Входим…' : 'Войти'}
      </Button>
      <p className="login-note">Забыли пароль — восстановите через классного руководителя.</p>

      <div className="login-divider" aria-hidden="true">
        <span className="label">Демо-доступ</span>
      </div>
      <div className="login-demo-list" role="group" aria-label="Демо-доступ">
        {demoAccounts.map((account) => (
          <button
            key={account.email}
            type="button"
            className="login-demo-btn"
            aria-label={account.label}
            disabled={isSubmitting}
            onClick={() => {
              loginAsDemo(account.email);
            }}
          >
            <span className="login-demo-text">
              <b>{account.label}</b>
              {account.who && <small>{account.who}</small>}
            </span>
            <span className="login-demo-mark" aria-hidden="true">
              Войти →
            </span>
          </button>
        ))}
      </div>
    </form>
  );
}
