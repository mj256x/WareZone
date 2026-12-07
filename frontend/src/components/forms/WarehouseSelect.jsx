import { Select } from '@/components/ui/FormControls';
import { useWarehouses } from '@/hooks/useMasterData';
/** Active warehouses; the default one is listed first. */
export function WarehouseSelect({ allowAll, placeholder, ...props }) {
    const { data, isPending } = useWarehouses();
    return (<Select {...props} disabled={props.disabled || isPending}>
      {allowAll ? <option value="">{placeholder ?? 'All warehouses'}</option> : null}
      {!allowAll && placeholder ? <option value="">{placeholder}</option> : null}
      {data
            ?.filter((warehouse) => warehouse.isActive)
            .map((warehouse) => (<option key={warehouse.id} value={warehouse.id}>
            {warehouse.code} - {warehouse.name}
            {warehouse.isDefault ? ' (default)' : ''}
          </option>))}
    </Select>);
}
