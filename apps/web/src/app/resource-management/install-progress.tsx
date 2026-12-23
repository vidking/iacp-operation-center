import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, TriangleAlert } from 'lucide-react';

export const installSteps = [
  'Preparando servidor',
  'Instalando aplicación',
  'Configurando acceso',
  'Verificando aplicación',
  'Listo para usar',
] as const;

export type InstallStage = (typeof installSteps)[number] | 'Instalación fallida';

/** Traduce estado y fase de IACP a un paso comprensible. Sin evidencia no hay paso. */
export function installStage(status: unknown, phase: unknown): InstallStage | undefined {
  const state = String(status ?? '').toLowerCase();
  const step = String(phase ?? '').toLowerCase();
  if (/fail|error/.test(state)) return 'Instalación fallida';
  if (/^(ready|delivered|succeeded|completed)$/.test(state)) return 'Listo para usar';
  if (!state && !step) return undefined;
  const text = step || state;
  if (/verif|health|check|smoke/.test(text)) return 'Verificando aplicación';
  if (/domain|dns|tls|publish|access|auth|oauth|credential|configur/.test(text))
    return 'Configurando acceso';
  if (/install|managed|recipe|compose|deploy|bootstrap|application|docker/.test(text))
    return 'Instalando aplicación';
  if (/vm|server|clone|boot|guest|provision|queued|pending|prepar|starting/.test(text))
    return 'Preparando servidor';
  return undefined;
}

export function InstallProgress({
  status,
  phase,
  onReady,
}: {
  status: unknown;
  phase: unknown;
  onReady?: () => void;
}) {
  const stage = installStage(status, phase);
  const queryClient = useQueryClient();
  const previous = useRef(stage);
  useEffect(() => {
    // Al terminar la instalación se vuelven a leer las capacidades, sin recargar el portal.
    if (stage === 'Listo para usar' && previous.current && previous.current !== stage) {
      void queryClient.invalidateQueries();
      onReady?.();
    }
    previous.current = stage;
  }, [stage, queryClient, onReady]);

  if (!stage || stage === 'Listo para usar') return null;
  if (stage === 'Instalación fallida')
    return (
      <p className="install-progress-failed" role="alert">
        <TriangleAlert size={18} aria-hidden="true" />
        <span>
          <strong>Instalación fallida</strong>
          La aplicación no quedó instalada. Tu servidor puede seguir funcionando.
        </span>
      </p>
    );
  const current = installSteps.indexOf(stage);
  return (
    <section className="install-progress" aria-label="Progreso de la instalación">
      <p role="status">{stage}…</p>
      <ol>
        {installSteps.map((name, index) => (
          <li
            key={name}
            data-state={index < current ? 'done' : index === current ? 'current' : 'next'}
            aria-current={index === current ? 'step' : undefined}
          >
            <span aria-hidden="true">{index < current ? <Check size={13} /> : index + 1}</span>
            {name}
          </li>
        ))}
      </ol>
    </section>
  );
}
