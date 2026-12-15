import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductLogo } from './catalog-components';

describe('identidad visual del catálogo', () => {
  it('usa la ilustración compartida de KVM y conserva un fallback si falla', () => {
    const { container } = render(<ProductLogo productId="kvm" label="KVM Virtual Machine" />);
    const image = container.querySelector('img');

    expect(image?.getAttribute('src')).toBe('/branding/products/kvm-virtual-machine.png');
    expect(container.querySelector('.logo-kvm-fallback')).toBeInTheDocument();

    if (!image) throw new Error('La identidad visual KVM debe renderizar su asset.');
    fireEvent.error(image);

    expect(image).toHaveAttribute('data-failed', 'true');
    expect(container.querySelector('.logo-kvm-fallback')).toBeInTheDocument();
  });
});
