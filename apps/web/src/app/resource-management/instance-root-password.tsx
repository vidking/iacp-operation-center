import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';

function generatedPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(36));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function passwordError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'No se pudo confirmar el cambio con IACP.';
  const labels: Record<string, string> = {
    INSTANCE_PROTECTED: 'IACP protege esta instancia y rechazó el cambio.',
    SERVICE_MANAGEMENT_NOT_GRANTED:
      'El servicio no tiene la administración que requiere este cambio.',
    ROOT_PASSWORD_UNAVAILABLE: 'El agente invitado no está disponible para cambiar la contraseña.',
    ROOT_PASSWORD_INVALID: 'La contraseña incumple la política de IACP.',
  };
  return labels[cause.code] ?? `${cause.message}${cause.code ? ` · ${cause.code}` : ''}`;
}

export function InstanceRootPassword({
  connectionId,
  instanceId,
  instanceName,
  csrf,
}: {
  connectionId: string;
  instanceId: string;
  instanceName: string;
  csrf?: string;
}) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const valid =
    password.length >= 12 &&
    password.length <= 256 &&
    !password.includes(':') &&
    // eslint-disable-next-line no-control-regex -- IACP rejects ASCII control characters in root passwords.
    !/[\u0000-\u001f\u007f]/u.test(password);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrf || !valid || busy || saved) return;
    const confirmed = window.confirm(
      `¿Cambiar la contraseña de root del VPS ${instanceName}? IACP no la guardará ni podrá recuperarla. Este cambio no habilita ni deshabilita el acceso SSH por contraseña.`,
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
        throw new Error('La respuesta de IACP no confirma qué VPS fue actualizado.');
      setSaved(true);
      const auth = response.item.ssh_password_authentication;
      setMessage(
        auth === null
          ? 'IACP confirmó el cambio; no publicó si SSH admite autenticación por contraseña.'
          : auth
            ? 'IACP confirmó el cambio. SSH informa que acepta autenticación por contraseña; la política no fue modificada.'
            : 'IACP confirmó el cambio. SSH informa que no admite autenticación por contraseña; usa una clave pública autorizada.',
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
      setMessage('Contraseña copiada. Guárdala en tu gestor seguro; IACP no puede recuperarla.');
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
          <p>Cambio directo por IACP. La contraseña no se almacena ni se devuelve.</p>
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
          12–256 caracteres; no puede contener dos puntos ni caracteres de control. IACP aplica su
          política efectiva.
        </small>
        <div className="root-password-actions">
          {!saved ? (
            <>
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => {
                  setPassword(generatedPassword());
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
