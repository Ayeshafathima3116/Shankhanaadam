import React, { useCallback, useEffect, useState } from 'react';
import { Shield, UserPlus, KeyRound, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminCreateUserApi,
  adminListUsersApi,
  adminUpdateUserApi,
} from '../../services/api';

const ROLES = [
  'Super Admin',
  'Registration Admin',
  'Attendance Coordinator',
  'Gallery Manager',
];

export default function StaffManagementPanel({ currentAdmin, onToast, onAuthError }) {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Registration Admin',
  });
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminListUsersApi();
      setUsers(res.data || []);
    } catch (err) {
      onAuthError(err);
    } finally {
      setLoading(false);
    }
  }, [onAuthError]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminCreateUserApi(form);
      onToast('success', `Created ${form.role} account for ${form.email}.`);
      setForm({ name: '', email: '', password: '', role: 'Registration Admin' });
      loadUsers();
    } catch (err) {
      onAuthError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    try {
      await adminUpdateUserApi(user._id, { role: nextRole });
      onToast('success', `Updated role for ${user.email} to ${nextRole}.`);
      loadUsers();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      await adminUpdateUserApi(user._id, { isActive: !user.isActive });
      onToast(
        'success',
        `${user.isActive ? 'Deactivated' : 'Activated'} account ${user.email}.`
      );
      loadUsers();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await adminUpdateUserApi(resetTarget._id, { password: newPassword });
      onToast('success', `Password reset for ${resetTarget.email}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      onAuthError(err);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Role Permissions Matrix */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((role) => (
          <div
            key={role}
            className="rounded-2xl border border-gold-300/50 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-maroon-900">
              <Shield className="h-4 w-4 text-gold-600" />
              <span>{role}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-navy-900/75">
              {t(`admin.staff.roles.${role}`)}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create Staff Admin Form */}
        <form
          onSubmit={handleCreate}
          className="space-y-3.5 rounded-2xl border border-gold-300/60 bg-white p-5 shadow-sm lg:col-span-4"
        >
          <div className="flex items-center gap-2 border-b border-ivory-200 pb-3">
            <UserPlus className="h-4 w-4 text-maroon-800" />
            <h2 className="font-display text-base font-bold text-navy-950">
              {t('admin.staff.createTitle')}
            </h2>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
              {t('admin.staff.fullName')}
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={t('admin.staff.namePlaceholder')}
              className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
              {t('admin.staff.email')}
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="coordinator@shankhanaadam2027.org"
              className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
              {t('admin.staff.assignedRole')}
            </label>
            <select
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
              {t('admin.staff.initialPw')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder={t('admin.staff.pwPlaceholder')}
              className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-maroon-900 py-2.5 text-xs font-bold uppercase tracking-wider text-gold-200 hover:bg-maroon-800 disabled:opacity-60"
          >
            {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{t('admin.staff.createBtn')}</span>
          </button>
        </form>

        {/* Staff Directory Table */}
        <div className="overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-sm lg:col-span-8">
          <div className="border-b border-ivory-200 px-5 py-4">
            <h2 className="font-display text-base font-bold text-navy-950">
              {t('admin.staff.directoryTitle', { count: users.length })}
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950 text-[11px] uppercase tracking-wider text-gold-200">
                <tr>
                  <th className="px-4 py-3">{t('admin.staff.columns.nameEmail')}</th>
                  <th className="px-4 py-3">{t('admin.staff.columns.role')}</th>
                  <th className="px-4 py-3">{t('admin.staff.columns.status')}</th>
                  <th className="px-4 py-3">{t('admin.staff.columns.lastLogin')}</th>
                  <th className="px-4 py-3 text-right">{t('admin.staff.columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-maroon-800" />
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.email === currentAdmin?.email;
                    return (
                      <tr key={u._id} className="hover:bg-ivory-50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-navy-950">
                            {u.name}{' '}
                            {isSelf && (
                              <span className="ml-1 rounded bg-gold-100 px-1.5 py-0.5 text-[10px] text-maroon-900">
                                {t('admin.staff.youBadge')}
                              </span>
                            )}
                          </p>
                          <p className="text-navy-700/75">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => handleRoleChange(u, e.target.value)}
                            className="rounded-lg border border-ivory-300 bg-white px-2 py-1 text-xs disabled:opacity-60"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${u.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                              }`}
                          >
                            {u.isActive ? t('admin.staff.active') : t('admin.staff.inactive')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-navy-700/80">
                          {u.lastLoginAt
                            ? new Date(u.lastLoginAt).toLocaleString('en-IN')
                            : t('admin.staff.never')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(u);
                                setNewPassword('');
                              }}
                              className="inline-flex items-center gap-1 rounded border border-ivory-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-ivory-100"
                            >
                              <KeyRound className="h-3 w-3" />
                              <span>{t('admin.staff.resetPw')}</span>
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                className="rounded border border-maroon-700/35 px-2.5 py-1 text-[11px] font-semibold text-maroon-900 hover:bg-maroon-900 hover:text-white"
                              >
                                {u.isActive ? t('admin.staff.disable') : t('admin.staff.enable')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-gold-400/50 bg-white p-6 shadow-elevated">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="absolute right-4 top-4 rounded p-1 hover:bg-ivory-100"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-lg font-bold text-navy-950">
              {t('admin.staff.resetModalTitle')}
            </h3>
            <p className="mt-1 text-xs text-navy-700/80">{resetTarget.email}</p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('admin.staff.newPwPlaceholder')}
                className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-full border px-4 py-2 text-xs font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-maroon-900 px-5 py-2 text-xs font-bold text-gold-200"
                >
                  {t('admin.staff.updatePwBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
