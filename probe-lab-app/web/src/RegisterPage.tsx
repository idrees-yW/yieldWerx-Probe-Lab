import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { errorMessage } from './api.js';
import { useAuth } from './auth.js';
import { WaferHero } from './WaferHero.js';
import { Alert, Card, CardBody, Field, Logo } from './ui.js';
import {
  PASSWORD_MIN_LENGTH,
  productBrand,
  registrationMessages,
  selfServiceRoles,
  validateRegistration,
  type SelfServiceRole,
} from '../../shared/contracts.js';

/*
 * Self-service sign-up.
 *
 * The account matters because the assessment ladder records a result against
 * one person: on a shared login, the second person to record an assessment
 * replaces the first person's result.
 *
 * The role options are rendered from `selfServiceRoles`, the same constant the
 * route's schema enforces, so this screen can never offer a role the service
 * refuses. The refusal messages come from `registrationMessages` for the same
 * reason — the screen and the service must not spell one refusal two ways.
 */

/*
 * What each self-service role means, in the words a new joiner needs.
 *
 * Each option leads with the role's own value, because the refusal message says
 * "The role must be dev or qa" — so the words in the message are the words in
 * the list, rather than the reader having to map "Development" onto "dev".
 */
const roleLabels: Record<SelfServiceRole, string> = {
  dev: 'dev — build features and fix defects',
  qa: 'qa — design cases, automate, and run the suite',
};

export function RegisterPage(): ReactElement {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SelfServiceRole | ''>('');
  const [violations, setViolations] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = `Create your account · ${productBrand.name}`;
  }, []);

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    /* Checked here first only to save a round trip; the service validates the
       same rules from the same definitions and remains the authority. */
    const local = validateRegistration({ username, password, role });
    if (local.length > 0) {
      setViolations(local);
      return;
    }

    setSubmitting(true);
    setViolations([]);
    try {
      await register(username.trim(), password, role as SelfServiceRole);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setViolations([errorMessage(error)]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login">
      <aside className="login-aside">
        <WaferHero />
        <Logo onDark height={38} />
        <div className="login-pitch">
          <h2>Your own account, your own record</h2>
          <p className="muted">
            Assessment results, scores, and standings are recorded against the person who earned
            them. A shared login cannot do that — the next person to record an assessment would
            replace your result.
          </p>
        </div>
        <p className="login-foot">Fully offline company practice lab</p>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <Logo height={30} className="login-card-logo" />
          <div>
            <h1>Create your account</h1>
            <p className="muted">Pick the role you are practising, and you are in.</p>
          </div>
          <Card>
            <CardBody>
              <form onSubmit={onSubmit} data-testid="register-form">
                <Field label="Username" hint="Lowercase firstname.lastname, e.g. mary.chen">
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="username"
                    placeholder="mary.chen"
                    data-testid="register-username"
                  />
                </Field>
                <Field label="Password" hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    data-testid="register-password"
                  />
                </Field>
                <Field label="Role" hint="Both roles may upload wafer data">
                  <select
                    value={role}
                    onChange={(event) => setRole(event.target.value as SelfServiceRole)}
                    data-testid="register-role"
                  >
                    <option value="" disabled>
                      Choose your role
                    </option>
                    {selfServiceRoles.map((option) => (
                      <option key={option} value={option}>
                        {roleLabels[option]}
                      </option>
                    ))}
                  </select>
                </Field>
                {violations.length > 0 ? (
                  <Alert tone="error" testId="register-error">
                    {violations.length === 1 ? (
                      violations[0]
                    ) : (
                      <span className="register-violations">
                        {violations.map((violation) => (
                          <span key={violation}>{violation}</span>
                        ))}
                      </span>
                    )}
                  </Alert>
                ) : null}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                  data-testid="register-submit"
                >
                  {submitting ? 'Creating your account…' : 'Create account'}
                </button>
              </form>
            </CardBody>
          </Card>
          <p className="muted">
            Already have an account?{' '}
            <Link to="/login" data-testid="register-signin-link">
              Sign in
            </Link>
          </p>
          <p className="muted register-admin-note">{registrationMessages.selfServiceScope}</p>
        </div>
      </main>
    </div>
  );
}
