import { Select } from '@/components/ui/FormControls';
import { useProductOptions } from './useProductOptions';
export function ProductSelect({ productType, placeholder = 'Select a product...', ...props }) {
    const { data, isPending } = useProductOptions(productType);
    return (<Select {...props} disabled={props.disabled || isPending}>
      <option value="">{isPending ? 'Loading products...' : placeholder}</option>
      {data?.map((product) => (<option key={product.id} value={product.id}>
          {product.sku} - {product.name} ({product.uom.code})
        </option>))}
    </Select>);
}
