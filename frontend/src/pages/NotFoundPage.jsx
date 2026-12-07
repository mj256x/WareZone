import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/common/QueryState';
export default function NotFoundPage() {
    return (<>
      <PageHeader title="Page not found"/>
      <div className="card">
        <EmptyState title="This page does not exist" description="The page you are looking for does not exist or was moved." action={<ButtonLink to="/">Back to dashboard</ButtonLink>}/>
      </div>
    </>);
}
