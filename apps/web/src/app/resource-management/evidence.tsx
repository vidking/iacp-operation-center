export function Facts({ values }: { values: [string, unknown][] }) {
  return (
    <dl className="resource-facts">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {typeof value === 'string' || typeof value === 'number' ? value : 'Sin evidencia'}
          </dd>
        </div>
      ))}
    </dl>
  );
}
