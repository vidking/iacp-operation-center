import { Check, Cpu, HardDrive, MemoryStick, Server } from 'lucide-react';
import { catalogCategories, type CatalogCategory } from './catalog-types';
import { remoteText } from './model';

const productLogoSources: Record<string, { src: string; className?: string }> = {
  kvm: { src: '/branding/products/kvm-virtual-machine.png', className: 'logo-kvm' },
  nextcloud: { src: '/branding/products/nextcloud.svg', className: 'logo-nextcloud' },
  n8n: { src: '/branding/products/n8n.svg', className: 'logo-n8n' },
  hermes: { src: '/branding/products/hermes-agent.png', className: 'logo-hermes' },
  openclaw: { src: '/branding/products/openclaw.svg', className: 'logo-openclaw' },
};

export function ProductLogo({ productId, label }: { productId: string; label: string }) {
  const logo = productLogoSources[productId.toLowerCase()];
  if (logo)
    return (
      <span className={`market-product-logo ${logo.className ?? ''}`} aria-hidden="true">
        {productId.toLowerCase() === 'kvm' && <Server className="logo-kvm-fallback" size={23} />}
        <img
          src={logo.src}
          alt=""
          onError={
            productId.toLowerCase() === 'kvm'
              ? (event) => event.currentTarget.setAttribute('data-failed', 'true')
              : undefined
          }
        />
      </span>
    );
  return (
    <span className="market-product-logo logo-fallback" aria-label={`${label} mark`}>
      {label
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase()}
    </span>
  );
}

export function ProductCategoryFilter({
  value,
  onChange,
  categories = catalogCategories,
}: {
  categories?: CatalogCategory[];
  value: CatalogCategory;
  onChange: (value: CatalogCategory) => void;
}) {
  const labels: Record<CatalogCategory, string> = {
    'All products': 'Todo el catálogo',
    'Virtual Machines': 'Servidores VPS',
    'Operating Systems': 'Sistemas operativos',
    Applications: 'Aplicaciones',
    'AI Agents': 'Agentes de IA',
  };
  return (
    <div className="market-category-filter" aria-label="Categorías del catálogo">
      {categories.map((category) => (
        <button
          key={category}
          type="button"
          className={value === category ? 'market-category-active' : ''}
          aria-pressed={value === category}
          onClick={() => onChange(category)}
        >
          {labels[category]}
        </button>
      ))}
    </div>
  );
}

export function ProductCard({
  product,
  selected,
  supported,
  reason,
  onSelect,
}: {
  product: Record<string, unknown>;
  selected: boolean;
  supported: boolean;
  reason: string;
  onSelect: () => void;
}) {
  const id = String(product.application_id ?? '');
  const name = remoteText(product, ['display_name', 'label', 'name', 'application_id']);
  const description = remoteText(product, ['description'], 'Sin descripción.');
  const status = product.enabled === false ? 'No disponible' : supported ? 'Disponible' : reason;
  return (
    <button
      type="button"
      className={['market-product-card', selected ? 'market-card-selected' : ''].join(' ')}
      aria-pressed={selected}
      data-testid={`product-card-${id}`}
      onClick={onSelect}
    >
      <span className="market-card-topline">
        <ProductLogo productId={id} label={name} />
        <span className={['market-availability', supported ? 'is-available' : ''].join(' ')}>
          {status}
        </span>
      </span>
      <span className="market-card-title">{name}</span>
      <span className="market-card-description">{description}</span>
      {id !== 'kvm' && product.version ? (
        <span className="market-feature-list">
          <span>Versión {String(product.version)}</span>
        </span>
      ) : null}
      <span className="market-card-action">
        {supported ? 'Configurar producto' : 'Ver detalles de capacidad'}
      </span>
    </button>
  );
}

function resourceFacts(plan: Record<string, unknown>) {
  const keys = Object.keys(plan).filter((key) =>
    /(?:vcpu|cpu|memory|ram|disk|storage|cores|sockets|bandwidth|network|ipv4|ipv6|traffic)/i.test(
      key,
    ),
  );
  return keys
    .map((key) => {
      const value = plan[key];
      if (typeof value !== 'number' && typeof value !== 'string') return null;
      let label = key.replace(/_/g, ' ');
      let rendered = String(value);
      if (/memory|ram/i.test(key)) {
        label = 'Memoria';
        const numeric = Number(value);
        if (/gb/i.test(key)) rendered = `${value} GB`;
        else if (/mb/i.test(key))
          rendered =
            Number.isFinite(numeric) && numeric >= 1024 ? `${numeric / 1024} GB` : `${value} MB`;
      } else if (/disk|storage/i.test(key)) {
        label = 'Disco';
        if (/gb/i.test(key)) rendered = `${value} GB`;
        else if (/mb/i.test(key)) rendered = `${value} MB`;
      } else if (/vcpu|cpu|cores/i.test(key)) {
        label = /cores/i.test(key) ? 'Núcleos' : 'vCPU';
        rendered = String(value);
      } else if (/sockets/i.test(key)) {
        label = 'Sockets';
      } else if (/bandwidth/i.test(key) && /mbps/i.test(key)) {
        label = 'Ancho de banda';
        rendered = `${value} Mbps`;
      }
      return { key, label, value: rendered };
    })
    .filter((item): item is { key: string; label: string; value: string } => Boolean(item));
}

export function PlanSelector({
  plans,
  value,
  onChange,
}: {
  plans: Record<string, unknown>[];
  value: string;
  onChange: (id: string) => void;
}) {
  if (plans.length === 0)
    return <p className="market-empty-state">No hay planes disponibles para esta combinación.</p>;
  return (
    <div className="market-plan-grid" data-testid="plan-selector">
      {plans.map((plan, index) => {
        const id = String(plan.plan_id ?? '');
        const selected = id === value;
        const facts = resourceFacts(plan);
        return (
          <button
            type="button"
            key={id || index}
            className={['market-plan-card', selected ? 'market-card-selected' : ''].join(' ')}
            aria-pressed={selected}
            onClick={() => onChange(id)}
          >
            <span className="market-plan-head">
              <strong>{id || `Plan ${index + 1}`}</strong>
              {selected ? <Check size={16} aria-label="Selected" /> : null}
            </span>
            {facts.length ? (
              <span className="market-plan-facts">
                {facts.map((fact) => {
                  const Icon = /memory|ram/i.test(fact.key)
                    ? MemoryStick
                    : /disk|storage/i.test(fact.key)
                      ? HardDrive
                      : Cpu;
                  return (
                    <span key={fact.key}>
                      <Icon size={15} />
                      <small>{fact.label}</small>
                      <b>{fact.value}</b>
                    </span>
                  );
                })}
              </span>
            ) : (
              <span className="market-plan-unpublished">Sin detalle de recursos.</span>
            )}
            {typeof plan.description === 'string' ? (
              <span className="market-plan-description">{plan.description}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function ImageSelector({
  images,
  value,
  onChange,
}: {
  images: Record<string, unknown>[];
  value: string;
  onChange: (id: string) => void;
}) {
  if (images.length === 0)
    return <p className="market-empty-state">No hay imágenes autorizadas compatibles.</p>;
  const grouped = new Map<string, Record<string, unknown>[]>();
  for (const image of images) {
    const distribution = remoteText(image, ['distribution', 'operating_system', 'os'], 'Other');
    grouped.set(distribution, [...(grouped.get(distribution) ?? []), image]);
  }
  const groups = [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right));
  return (
    <div className="market-image-groups" data-testid="image-selector">
      {groups.map(([distribution, entries]) => (
        <section className="market-image-group" key={distribution}>
          <h4>{distribution}</h4>
          <div className="market-image-grid">
            {entries.map((image, index) => {
              const id = String(image.image_id ?? '');
              const name = remoteText(image, ['tag', 'label', 'image_id']);
              const version = remoteText(image, ['version', 'release'], 'Versión sin indicar');
              const logoName = distribution.toLowerCase().replace(/[^a-z0-9]+/g, '');
              const logo = ['ubuntu', 'debian', 'almalinux', 'rockylinux'].find((name) =>
                logoName.startsWith(name),
              );
              const knownLogo = logo ? `/branding/products/${logo}.svg` : null;
              return (
                <button
                  type="button"
                  key={id || index}
                  className={['market-image-card', value === id ? 'market-card-selected' : ''].join(
                    ' ',
                  )}
                  aria-pressed={value === id}
                  onClick={() => onChange(id)}
                >
                  <span className="market-image-brand">
                    {knownLogo ? (
                      <img src={knownLogo} alt="" />
                    ) : (
                      <span>{distribution.slice(0, 2).toUpperCase()}</span>
                    )}
                  </span>
                  <span className="market-image-info">
                    <strong>{name}</strong>
                    <small>{version}</small>
                  </span>
                  <span className="market-image-check">
                    {value === id ? <Check size={16} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
