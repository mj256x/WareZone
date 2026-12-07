import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/common/QueryState';
import { useCurrentUser } from '@/hooks/usePermission';
import { humanize } from '@/utils/format';
export default function UnauthorizedPage() {
    const user = useCurrentUser();
    return (<div className="full-page-center">
      <div className="card" style={{ maxWidth: 480 }}>
        <EmptyState title="Access denied" description={<>
              Your role{user ? ` (${humanize(user.role)})` : ''} does not allow access to this page. Ask an administrator if you
              need it.
            </>} action={<ButtonLink to="/">Back to dashboard</ButtonLink>}/>
      </div>
    </div>);
}
