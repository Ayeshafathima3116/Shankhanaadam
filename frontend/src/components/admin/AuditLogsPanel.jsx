import React, { useCallback, useEffect, useState } from 'react';
import { History, Loader2, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { adminListAuditLogsApi } from '../../services/api';

const INITIAL_AUDIT_FILTERS = {
  search: '',
  action: '',
  resourceType: '',
  fromDate: '',
  toDate: '',
  page: 1,
  limit: 25,
};

export default function AuditLogsPanel({ onAuthError }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState(INITIAL_AUDIT_FILTERS);
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, total: 0, totalPages: 1 },
    filterOptions: { actions: [], resourceTypes: [] },
  });
  const [loading, setLoading] = useState(false);

  const loadLogs = useCallback(
    async (override = null) => {
      setLoading(true);
      try {
        const res = await adminListAuditLogsApi(override || filters);
        setData(res.data);
      } catch (err) {
        onAuthError(err);
      } finally {
        setLoading(false);
      }
    },
    [filters, onAuthError]
  );

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const updateFilter = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val, page: 1 }));
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-2xl border border-gold-300/60 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-200 pb-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-maroon-800" />
            <h2 className="font-display text-base font-bold text-navy-950">
              {t('admin.audit.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilters(INITIAL_AUDIT_FILTERS);
              loadLogs(INITIAL_AUDIT_FILTERS);
            }}
            className="rounded-full border border-ivory-300 px-3.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-ivory-100"
          >
            {t('common.reset')}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            placeholder={t('admin.audit.searchPlaceholder')}
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs lg:col-span-2"
          />

          <select
            value={filters.action}
            onChange={(e) => updateFilter('action', e.target.value)}
            className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
          >
            <option value="">{t('admin.audit.allActions')}</option>
            {(data.filterOptions?.actions || []).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={filters.resourceType}
            onChange={(e) => updateFilter('resourceType', e.target.value)}
            className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
          >
            <option value="">{t('admin.audit.allResources')}</option>
            {(data.filterOptions?.resourceTypes || []).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) => updateFilter('fromDate', e.target.value)}
            className="rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs"
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => updateFilter('toDate', e.target.value)}
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-2.5 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => loadLogs()}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-navy-950 px-3.5 text-xs font-bold text-gold-200 hover:bg-navy-800"
              aria-label="Apply audit filters"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-navy-950 text-[11px] uppercase tracking-wider text-gold-200">
              <tr>
                <th className="px-4 py-3">{t('admin.audit.columns.timestamp')}</th>
                <th className="px-4 py-3">{t('admin.audit.columns.actor')}</th>
                <th className="px-4 py-3">{t('admin.audit.columns.action')}</th>
                <th className="px-4 py-3">{t('admin.audit.columns.resource')}</th>
                <th className="px-4 py-3">{t('admin.audit.columns.summary')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-maroon-800" />
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-navy-700/70">
                    {t('admin.audit.empty')}
                  </td>
                </tr>
              ) : (
                data.items.map((log) => (
                  <tr key={log._id} className="hover:bg-ivory-50">
                    <td className="whitespace-nowrap px-4 py-3 text-navy-700/80">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-950">{log.actorEmail || 'System'}</p>
                      <p className="text-[10px] text-navy-700/70">{log.actorRole}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md border border-gold-300 bg-gold-100/70 px-2 py-0.5 font-mono text-[10px] font-bold text-maroon-900">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold">{log.resourceType}</span>
                      {log.resourceId && (
                        <span className="block text-[10px] text-navy-700/75">
                          {log.resourceId}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-navy-900/85">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-ivory-200 px-4 py-3 text-xs">
          <span>
            {t('admin.audit.totalEvents')} <strong>{data.pagination.total}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => {
                const next = { ...filters, page: filters.page - 1 };
                setFilters(next);
                loadLogs(next);
              }}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              {t('common.prev')}
            </button>
            <span>
              {t('admin.audit.pageOf', {
                page: data.pagination.page,
                totalPages: data.pagination.totalPages,
              })}
            </span>
            <button
              type="button"
              disabled={filters.page >= data.pagination.totalPages}
              onClick={() => {
                const next = { ...filters, page: filters.page + 1 };
                setFilters(next);
                loadLogs(next);
              }}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              {t('common.next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
