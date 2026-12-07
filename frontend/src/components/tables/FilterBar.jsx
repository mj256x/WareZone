import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/FormControls';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
export function FilterBar({ children }) {
    return <div className="filter-bar">{children}</div>;
}
/** Search box that reports its value after the user stops typing. */
export function SearchInput({ value, onChange, placeholder = 'Search...' }) {
    const [draft, setDraft] = useState(value);
    const debounced = useDebouncedValue(draft, 350);
    useEffect(() => {
        if (debounced !== value)
            onChange(debounced);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced draft
    }, [debounced]);
    return (<Input type="search" className="input--search" aria-label={placeholder} placeholder={placeholder} value={draft} onChange={(event) => setDraft(event.target.value)}/>);
}
