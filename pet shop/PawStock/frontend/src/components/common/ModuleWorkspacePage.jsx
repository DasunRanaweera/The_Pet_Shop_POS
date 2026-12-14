import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function ModuleWorkspacePage({ title, phase, description }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: title }]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" />
              {title} Module
            </CardTitle>
            <Badge variant="accent">Scheduled for {phase}</Badge>
          </div>
          <CardDescription>
            Database schemas and RBAC permissions are provisioned in Phase 1. Full UI and REST API
            workflows for this module will be activated in {phase}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
    </div>
  );
}
