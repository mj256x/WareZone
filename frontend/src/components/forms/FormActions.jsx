import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
export function FormActions({ submitLabel, loading, cancelTo }) {
    const navigate = useNavigate();
    return (<div className="form-actions">
      <Button onClick={() => (cancelTo ? navigate(cancelTo) : navigate(-1))} disabled={loading}>
        Cancel
      </Button>
      <Button type="submit" variant="primary" loading={loading}>
        {submitLabel}
      </Button>
    </div>);
}
