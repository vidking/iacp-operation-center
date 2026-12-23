import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';

import { generateSecret } from './secret-value';

function passwordError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'No se pudo confirmar el cambio.';
  const labels: Record<string, string> = {
    INSTANCE_PROTECTED: 'Este VPS está protegido y no aceptó el cambio.',
    SERVICE_MANAGEMENT_NOT_GRANTED:
      'El servicio no tiene la administración que requiere este cambio.',
    ROOT_PASSWORD_UNAVAILABLE: 'El agente invitado no está disponible para cambiar la contraseña.',
    ROOT_PASSWORD_INVALID: 'La contraseña no cumple la política.',
  };
  return labels[cause.code] ?? `${cause.message}${cause.code ? ` · ${cause.code}` : ''}`;
}

export function InstanceRootPassword({
  connectionId,
  instanceId,
  instanceName,
  csrf,
  canReadStoredPassword = false,
}: {
  connectionId: string;
  instanceId: string;
  instanceName: string;
  csrf?: string;
  canReadStoredPassword?: boolean;
}) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [storedPassword, setStoredPassword] = useState<string>();
  const [storedPasswordVisible, setStoredPasswordVisible] = useState(false);
  const [readingStoredPassword, setReadingStoredPassword] = useState(false);
  const valid =
    password.length >= 12 &&
    password.length <= 256 &&
    !password.includes(':') &&
    // eslint-disable-next-line no-control-regex -- IACP rejects ASCII control characters in root passwords.
    !/[\u0000-\u001f\u007f]/u.test(password);

  useEffect(() => {
    if (!storedPassword) return;
    const timer = window.setTimeout(() => {
      setStoredPassword(undefined);
      setStoredPasswordVisible(false);
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [storedPassword]);

  async function readStoredPassword() {
    if (!csrf || !canReadStoredPassword || readingStoredPassword) return;
    setReadingStoredPassword(true);
    setStoredPassword(undefined);
    setStoredPasswordVisible(false);
    setError('');
    setMessage('');
    try {
      const response = await apiClient.getInstanceRootPassword(connectionId, instanceId);
      const item = response.item;
      if (item.instance_id !== instanceId || item.user !== 'root')
        throw new Error('La respuesta no corresponde a este VPS.');
      if (!item.root_password_known || !item.root_password) {
        setMessage(
          'No tenemos la contraseña actual. Si la cambias dentro del VPS, no la conoceremos.',
        );
        return;
      }
      setStoredPassword(item.root_password);
      setMessage(
        'Última contraseña aplicada desde el portal. Los cambios hechos dentro del VPS no se reflejan.',
      );
    } catch (cause) {
      setError(passwordError(cause));
    } finally {
      setReadingStoredPassword(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrf || !valid || busy || saved) return;
    const confirmed = window.confirm(
      `¿Cambiar la contraseña de root del VPS ${instanceName}? Podrás consultar la última contraseña aplicada desde el portal. No habilita ni deshabilita SSH por contraseña.`,
    );
    if (!confirmed) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await apiClient.setInstanceRootPassword(
        connectionId,
        instanceId,
        password,
        csrf,
      );
      if (response.item.instance_id !== instanceId || response.item.changed !== true)
        throw new Error('No se confirmó qué VPS se actualizó.');
      setStoredPassword(undefined);
      setStoredPasswordVisible(false);
      setSaved(true);
      const auth = response.item.ssh_password_authentication;
      setMessage(
        auth === null
          ? 'Contraseña cambiada.'
          : auth
            ? 'Contraseña cambiada. SSH acepta autenticación por contraseña.'
            : 'Contraseña cambiada. SSH no admite contraseña; usa una clave pública.',
      );
    } catch (cause) {
      setError(passwordError(cause));
    } finally {
      setBusy(false);
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password);
      setMessage('Contraseña copiada. Guárdala en un lugar seguro.');
    } catch {
      setError(
        'El navegador no permitió copiarla. Puedes mostrarla y guardarla en tu gestor seguro.',
      );
    }
  }

  async function copyStoredPassword() {
    if (!storedPassword) return;
    try {
      await navigator.clipboard.writeText(storedPassword);
      setMessage('Última contraseña copiada. Guárdala en tu gestor seguro.');
    } catch {
      setError(
        'El navegador no permitió copiarla. Puedes mostrarla y guardarla en tu gestor seguro.',
      );
    }
  }

  return (
    <section className="root-password-panel" aria-labelledby="root-password-title">
      <div className="root-password-heading">
        <div className="root-password-icon">
          <KeyRound size={18} />
        </div>
        <div>
          <h3 id="root-password-title">Contraseña de root</h3>
          <p>Puedes consultar la última contraseña aplicada desde el portal.</p>
        </div>
      </div>
      <form onSubmit={(event) => void submit(event)}>
        <label>
          Nueva contraseña
          <div className="root-password-input-row">
            <input
              type={visible ? 'text' : 'password'}
              value={password}
              autoComplete="new-password"
              minLength={12}
              maxLength={256}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy || saved}
              aria-describedby="root-password-policy"
            />
            <button
              className="button button-small button-tertiary"
              type="button"
              onClick={() => setVisible((current) => !current)}
              aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {visible ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>
        <small id="root-password-policy">
          12–256 caracteres; sin dos puntos ni caracteres de control.
        </small>
        {canReadStoredPassword && csrf && (
          <div className="root-password-stored">
            <strong>Contraseña más reciente</strong>
            {storedPassword ? (
              <div className="root-password-input-row">
                <input
                  aria-label="Última contraseña"
                  type={storedPasswordVisible ? 'text' : 'password'}
                  value={storedPassword}
                  readOnly
                  autoComplete="off"
                />
                <button
                  className="button button-small button-tertiary"
                  type="button"
                  onClick={() => setStoredPasswordVisible((current) => !current)}
                  aria-label={
                    storedPasswordVisible
                      ? 'Ocultar contraseña guardada'
                      : 'Mostrar contraseña guardada'
                  }
                >
                  {storedPasswordVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button
                  className="button button-small button-tertiary"
                  type="button"
                  onClick={() => void copyStoredPassword()}
                >
                  <Copy size={14} /> Copiar
                </button>
              </div>
            ) : (
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => void readStoredPassword()}
                disabled={readingStoredPassword}
              >
                {readingStoredPassword ? 'Consultando…' : 'Consultar última contraseña'}
              </button>
            )}
          </div>
        )}
        <div className="root-password-actions">
          {!saved ? (
            <>
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => {
                  setPassword(generateSecret());
                  setError('');
                }}
                disabled={busy}
              >
                <RefreshCw size={14} /> Generar segura
              </button>
              {csrf ? (
                <button
                  className="button button-small button-primary"
                  type="submit"
                  disabled={!valid || busy}
                >
                  {busy ? 'Aplicando…' : 'Cambiar contraseña'}
                </button>
              ) : (
                <span>Tu sesión puede consultar, pero no solicitar cambios.</span>
              )}
            </>
          ) : (
            <>
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => void copyPassword()}
              >
                <Copy size={14} /> Copiar para guardarla
              </button>
              <button
                className="button button-small"
                type="button"
                onClick={() => {
                  setPassword('');
                  setSaved(false);
                  setVisible(false);
                  setMessage('');
                }}
              >
                <Check size={14} /> Ya la guardé
              </button>
            </>
          )}
        </div>
      </form>
      {message ? (
        <p role="status" className="root-password-result">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="root-password-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
