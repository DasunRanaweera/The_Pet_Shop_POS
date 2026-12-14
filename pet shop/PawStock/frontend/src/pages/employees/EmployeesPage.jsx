import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { formatDateTime, formatLKR, ROLE_LABELS } from '@/utils/format';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const INITIAL_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'cashier',
  phone: '',
  address: '',
  nicNumber: '',
  basicSalaryLkr: '0',
};

export default function EmployeesPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(ENDPOINTS.USERS.BASE, {
        params: {
          search: search || undefined,
          role: roleFilter || undefined,
          limit: 50,
        },
      });
      setUsers(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');
    try {
      await api.post(ENDPOINTS.USERS.BASE, {
        ...form,
        basicSalaryLkr: Number(form.basicSalaryLkr || 0),
      });
      setForm(INITIAL_FORM);
      setModalOpen(false);
      await loadEmployees();
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      setFormError(
        apiErrors?.[0]?.message || err.response?.data?.message || 'Failed to create employee.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    try {
      await api.put(`${ENDPOINTS.USERS.BASE}/${emp.id}`, { isActive: !emp.isActive });
      await loadEmployees();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update employee status.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Access Control"
        description="Manage staff accounts, roles, permissions, and account status."
        breadcrumbs={[{ label: 'Management', to: '/dashboard' }, { label: 'Employees' }]}
        actions={
          <Dialog open={modalOpen} onOpenChange={setModalOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Add Employee
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Register Staff Account</DialogTitle>
                <DialogDescription>
                  Create a new user account and linked employee record with role-based permissions.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateEmployee} className="space-y-3 mt-2">
                {formError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="emp-name">Full Name *</Label>
                    <Input
                      id="emp-name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="emp-email">Email *</Label>
                    <Input
                      id="emp-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="emp-phone">Phone *</Label>
                    <Input
                      id="emp-phone"
                      required
                      placeholder="+94 77 123 4567"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="emp-role">Role *</Label>
                    <select
                      id="emp-role"
                      className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                    >
                      {Object.entries(ROLE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="emp-password">Temporary Password *</Label>
                    <Input
                      id="emp-password"
                      type="password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="emp-salary">Basic Salary (LKR)</Label>
                    <Input
                      id="emp-salary"
                      type="number"
                      min="0"
                      value={form.basicSalaryLkr}
                      onChange={(e) => setForm({ ...form, basicSalaryLkr: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <ErrorBanner message={error} onRetry={loadEmployees} />

      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by staff name or email..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by role"
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            {Object.entries(ROLE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading employees...
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No employees found"
          description="Try clearing your search filters or register a new staff member."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Salary</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((emp) => (
                  <tr key={emp.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{emp.name}</p>
                      <p className="text-xs text-muted-foreground">{emp.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {emp.employee?.employeeCode || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{ROLE_LABELS[emp.role] || emp.role}</Badge>
                    </td>
                    <td className="px-4 py-3">{emp.employee?.phone || '—'}</td>
                    <td className="px-4 py-3">
                      {emp.employee ? formatLKR(emp.employee.basicSalaryLkr) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDateTime(emp.lastLoginAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={emp.isActive ? 'success' : 'destructive'}>
                        {emp.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleStatus(emp)}
                      >
                        {emp.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
