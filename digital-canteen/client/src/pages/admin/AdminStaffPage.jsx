import { useCallback, useEffect, useState } from 'react';
import { ChefHat, Edit2, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal } from '../../components/common/Modal.jsx';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  role: 'KITCHEN',
  password: '',
};

export function AdminStaffPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/staff');
      setStaff(res.staff || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load staff accounts.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      role: member.role,
      password: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editing) {
        const payload = {
          name: form.name.trim(),
          phone: form.phone.trim(),
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        };
        await api.patch(`/admin/staff/${editing.id}`, payload);
        toast.success(`Updated ${payload.name}.`);
      } else {
        await api.post('/admin/staff', {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          role: form.role,
          password: form.password,
        });
        toast.success(`Created ${form.role} account for ${form.name.trim()}.`);
      }
      setModalOpen(false);
      await loadStaff();
    } catch (err) {
      setFormError(err.message || 'Could not save staff account.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member) => {
    try {
      await api.patch(`/admin/staff/${member.id}`, { isActive: !member.isActive });
      toast.success(`${member.name} is now ${!member.isActive ? 'active' : 'deactivated'}.`);
      await loadStaff();
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Staff Accounts</h1>
          <p className="text-sm text-slate-500">
            Create and manage kitchen staff and administrator access.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <UserPlus className="h-4 w-4" />
          Add Staff Account
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    Loading staff accounts...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    No staff accounts found.
                  </td>
                </tr>
              ) : (
                staff.map((member) => {
                  const isSelf = member.id === currentUser?.id;
                  return (
                    <tr key={member.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {member.name}
                          {isSelf && (
                            <span className="ml-1.5 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                              YOU
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-400">{member.phone || 'No phone'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{member.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            member.role === 'ADMIN'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {member.role === 'ADMIN' ? (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          ) : (
                            <ChefHat className="h-3.5 w-3.5" />
                          )}
                          {member.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => toggleActive(member)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                            member.isActive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {member.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(member)}
                          className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                          title="Edit staff"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Staff Account'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="input-field"
              required
            />
          </div>

          {!editing && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="input-field"
                required
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role *</label>
              <select
                value={form.role}
                disabled={editing?.id === currentUser?.id}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                className="input-field"
              >
                <option value="KITCHEN">Kitchen Staff</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="9876543210"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {editing ? 'Reset Password (optional)' : 'Password *'}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Min 8 chars, letters & numbers"
              className="input-field"
              required={!editing}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
