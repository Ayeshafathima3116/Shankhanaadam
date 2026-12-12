import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  CheckCircle2,
  Clock,
  Eye,
  Heading,
  Italic,
  List,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Underline,
  Users,
  X,
} from 'lucide-react';
import {
  adminCreateEmailTemplateApi,
  adminDeleteEmailTemplateApi,
  adminListEmailLogsApi,
  adminListEmailTemplatesApi,
  adminMarkEmailBounceApi,
  adminPreviewEmailAudienceApi,
  adminRetryEmailApi,
  adminSendBulkEmailApi,
  adminSendTestEmailApi,
  adminUpdateEmailTemplateApi,
} from '../../services/api';

const VARIABLES = [
  '{{fullName}}',
  '{{participantId}}',
  '{{eventName}}',
  '{{state}}',
  '{{district}}',
  '{{accommodationNeed}}',
  '{{certificateNumber}}',
];

export default function EmailCenterPanel({
  preselectedParticipantIds = [],
  initialCategory = 'General',
  onClearPreselection,
  onToast,
  onAuthError,
}) {
  const editorRef = useRef(null);
  const [templates, setTemplates] = useState([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [category, setCategory] = useState(initialCategory || 'General');
  const [subject, setSubject] = useState('Shankhanaadham 2027 — Important Update ({{participantId}})');
  const [htmlBody, setHtmlBody] = useState(
    '<p>Namaste <strong>{{fullName}}</strong>,</p><p>Greetings from <strong>{{eventName}}</strong> at Srisailam.</p><p>Your Participant ID: <strong>{{participantId}}</strong></p>'
  );

  const [filters, setFilters] = useState({
    registrationStatus: 'Confirmed',
    state: '',
    gender: '',
    attendanceFilter: '',
    certificateFilter: '',
  });
  const [audiencePreview, setAudiencePreview] = useState({ count: 0, sample: [] });
  const [loadingAudience, setLoadingAudience] = useState(false);

  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendingBulk, setSendingBulk] = useState(false);

  const [logsData, setLogsData] = useState({
    items: [],
    summary: { total: 0, sent: 0, failed: 0, bounced: 0, scheduled: 0, deliveryRate: 100 },
  });
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadTemplatesAndLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const [tplRes, logRes] = await Promise.all([
        adminListEmailTemplatesApi(),
        adminListEmailLogsApi({ status: logStatusFilter }),
      ]);
      setTemplates(tplRes.data || []);
      setSmtpConfigured(Boolean(tplRes.smtpConfigured));
      setLogsData(logRes.data || { items: [], summary: {} });
    } catch (err) {
      onAuthError(err);
    } finally {
      setLoadingLogs(false);
    }
  }, [logStatusFilter, onAuthError]);

  useEffect(() => {
    loadTemplatesAndLogs();
  }, [loadTemplatesAndLogs]);

  const refreshAudienceCount = useCallback(async () => {
    setLoadingAudience(true);
    try {
      const res = await adminPreviewEmailAudienceApi({
        ...filters,
        participantIds: preselectedParticipantIds,
      });
      setAudiencePreview(res.data || { count: 0, sample: [] });
    } catch (err) {
      onToast('error', err.message || 'Could not compute audience.');
    } finally {
      setLoadingAudience(false);
    }
  }, [filters, preselectedParticipantIds, onToast]);

  useEffect(() => {
    refreshAudienceCount();
  }, [refreshAudienceCount]);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== htmlBody) {
      editorRef.current.innerHTML = htmlBody;
    }
  }, [selectedTemplateId]);

  const applyFormat = (cmd, val = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    if (editorRef.current) setHtmlBody(editorRef.current.innerHTML);
  };

  const insertVar = (token) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, token);
    if (editorRef.current) setHtmlBody(editorRef.current.innerHTML);
  };

  const handleLoadTemplate = (tpl) => {
    setSelectedTemplateId(tpl._id);
    setTemplateName(tpl.name);
    setCategory(tpl.category || 'General');
    setSubject(tpl.subject);
    setHtmlBody(tpl.htmlBody);
    if (editorRef.current) editorRef.current.innerHTML = tpl.htmlBody;
  };

  const handleSaveTemplate = async () => {
    const currentHtml = editorRef.current?.innerHTML || htmlBody;
    try {
      if (selectedTemplateId) {
        await adminUpdateEmailTemplateApi(selectedTemplateId, {
          name: templateName || undefined,
          category,
          subject,
          htmlBody: currentHtml,
        });
        onToast('success', 'Email template updated.');
      } else {
        const res = await adminCreateEmailTemplateApi({
          name: templateName || `Template ${new Date().toLocaleDateString('en-IN')}`,
          category,
          subject,
          htmlBody: currentHtml,
        });
        setSelectedTemplateId(res.data._id);
        onToast('success', 'New email template saved.');
      }
      await loadTemplatesAndLogs();
    } catch (err) {
      onToast('error', err.message || 'Could not save template.');
    }
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) {
      onToast('error', 'Enter a test email address first.');
      return;
    }
    setSendingTest(true);
    try {
      const currentHtml = editorRef.current?.innerHTML || htmlBody;
      await adminSendTestEmailApi({ testEmail, subject, htmlBody: currentHtml });
      onToast('success', `Test email processed for ${testEmail}.`);
      await loadTemplatesAndLogs();
    } catch (err) {
      onToast('error', err.message || 'Test email failed.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleConfirmSendBulk = async () => {
    setSendingBulk(true);
    try {
      const currentHtml = editorRef.current?.innerHTML || htmlBody;
      const res = await adminSendBulkEmailApi({
        subject,
        htmlBody: currentHtml,
        category,
        templateId: selectedTemplateId || null,
        scheduledFor: scheduledFor || null,
        filters,
        participantIds: preselectedParticipantIds,
      });
      setConfirmOpen(false);
      onToast(
        'success',
        res.data.isScheduled
          ? `Scheduled ${res.data.scheduledCount} email(s) for delivery.`
          : `Processed ${res.data.totalCount} email(s): ${res.data.sentCount} sent, ${res.data.failedCount} failed.`
      );
      await loadTemplatesAndLogs();
    } catch (err) {
      onToast('error', err.message || 'Email dispatch failed.');
    } finally {
      setSendingBulk(false);
    }
  };

  const summary = logsData.summary || {};

  return (
    <div className="admin-tab-panel mt-6 space-y-6">
      {/* SMTP Status Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C49B43]/45 bg-white px-4 py-3 text-xs shadow-sm">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-[#71352D]" />
          <span className="font-bold text-[#361E13]">Email Transport Status:</span>
          <span className="rounded-full bg-[#F7F1E5] px-2.5 py-0.5 font-semibold text-[#8A5A2A]">
            {smtpConfigured
              ? 'Live SMTP Configured'
              : 'Local Audit / JSON Transport Mode (set SMTP_HOST, SMTP_USER, SMTP_PASS in backend/.env for live SMTP)'}
          </span>
        </div>
        <div className="flex flex-wrap gap-3 font-bold text-[#361E13]">
          <span>Sent: {summary.sent ?? 0}</span>
          <span>Scheduled: {summary.scheduled ?? 0}</span>
          <span className="text-[#71352D]">Failed/Bounced: {(summary.failed ?? 0) + (summary.bounced ?? 0)}</span>
          <span className="text-[#8A5A2A]">Delivery Rate: {summary.deliveryRate ?? 100}%</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Templates + Audience Filters */}
        <div className="space-y-5 lg:col-span-5">
          {/* Template Library */}
          <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                Email Templates
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedTemplateId('');
                  setTemplateName('');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-bold text-[#71352D]"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            </div>
            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto text-xs">
              {templates.map((tpl) => (
                <div
                  key={tpl._id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                    selectedTemplateId === tpl._id
                      ? 'border-[#71352D] bg-[#E8D5B5]/55'
                      : 'border-[#E8D5B5] bg-[#F7F1E5]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadTemplate(tpl)}
                    className="flex-1 text-left"
                  >
                    <p className="font-bold text-[#361E13]">{tpl.name}</p>
                    <p className="text-[10px] text-[#8A5A2A]">{tpl.category}</p>
                  </button>
                  {!tpl.isSystem && (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteEmailTemplateApi(tpl._id);
                        if (selectedTemplateId === tpl._id) setSelectedTemplateId('');
                        loadTemplatesAndLogs();
                      }}
                      className="text-[#71352D] hover:opacity-75"
                      title="Delete template"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Recipient Audience Filters */}
          <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8A5A2A] via-[#C49B43] to-[#71352D]" />
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                <Users className="h-4 w-4 text-[#71352D]" />
                Recipient Filters &amp; Audience
              </h3>
              <span className="rounded-full bg-[#71352D] px-2.5 py-0.5 text-[11px] font-bold text-[#F7F1E5]">
                {loadingAudience ? '...' : `${audiencePreview.count} matched`}
              </span>
            </div>

            {preselectedParticipantIds.length > 0 ? (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#C49B43] bg-[#F7F1E5] p-3 text-xs">
                <span className="font-bold text-[#71352D]">
                  Targeting {preselectedParticipantIds.length} selected participant(s)
                </span>
                <button
                  type="button"
                  onClick={onClearPreselection}
                  className="text-[11px] font-bold text-[#8A5A2A] underline"
                >
                  Clear Selection
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <select
                  value={filters.registrationStatus}
                  onChange={(e) => setFilters((f) => ({ ...f, registrationStatus: e.target.value }))}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-[#361E13]"
                >
                  <option value="">All Statuses</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Rejected">Rejected</option>
                </select>
                <select
                  value={filters.gender}
                  onChange={(e) => setFilters((f) => ({ ...f, gender: e.target.value }))}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-[#361E13]"
                >
                  <option value="">All Genders</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                <select
                  value={filters.attendanceFilter}
                  onChange={(e) => setFilters((f) => ({ ...f, attendanceFilter: e.target.value }))}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-[#361E13]"
                >
                  <option value="">Any Attendance</option>
                  <option value="checked-in">Checked In</option>
                  <option value="not-checked-in">Not Checked In</option>
                  <option value="day1">Day 1 Present</option>
                  <option value="day2">Day 2 Present</option>
                </select>
                <select
                  value={filters.certificateFilter}
                  onChange={(e) => setFilters((f) => ({ ...f, certificateFilter: e.target.value }))}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-[#361E13]"
                >
                  <option value="">Any Certificate</option>
                  <option value="issued">Certificate Issued</option>
                  <option value="not-issued">Not Issued</option>
                  <option value="eligible">Eligible</option>
                </select>
                <input
                  type="text"
                  placeholder="Filter by State (optional)"
                  value={filters.state}
                  onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                  className="col-span-2 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                />
              </div>
            )}

            {audiencePreview.sample?.length > 0 && (
              <div className="mt-3 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-2.5 text-[11px]">
                <p className="mb-1 flex items-center gap-1 font-bold text-[#8A5A2A]">
                  <Eye className="h-3 w-3" /> Sample Recipients:
                </p>
                {audiencePreview.sample.slice(0, 4).map((r) => (
                  <p key={r._id} className="truncate text-[#361E13]">
                    {r.participantId} &bull; {r.name} ({r.email})
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Rich Text Composer & Send Controls */}
        <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card lg:col-span-7">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8D5B5] pb-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
              Rich Text Email Composer
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="text"
                placeholder="Template name to save..."
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-1 text-xs text-[#361E13]"
              />
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="inline-flex items-center gap-1 rounded-full border border-[#C49B43] bg-[#F7F1E5] px-3 py-1 text-[11px] font-bold text-[#71352D]"
              >
                <Save className="h-3 w-3" /> Save Template
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-4">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 font-semibold text-[#361E13]"
              >
                <option value="General">General</option>
                <option value="Registration">Registration</option>
                <option value="Reminder">Reminder</option>
                <option value="Certificate">Certificate</option>
              </select>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email Subject..."
                className="sm:col-span-3 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 font-semibold text-[#361E13]"
              />
            </div>

            {/* Rich Text Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-t-xl border border-b-0 border-[#E8D5B5] bg-[#F7F1E5] p-2">
              <button type="button" onClick={() => applyFormat('bold')} className="rounded p-1.5 hover:bg-[#E8D5B5]" title="Bold">
                <Bold className="h-3.5 w-3.5 text-[#361E13]" />
              </button>
              <button type="button" onClick={() => applyFormat('italic')} className="rounded p-1.5 hover:bg-[#E8D5B5]" title="Italic">
                <Italic className="h-3.5 w-3.5 text-[#361E13]" />
              </button>
              <button type="button" onClick={() => applyFormat('underline')} className="rounded p-1.5 hover:bg-[#E8D5B5]" title="Underline">
                <Underline className="h-3.5 w-3.5 text-[#361E13]" />
              </button>
              <button type="button" onClick={() => applyFormat('insertUnorderedList')} className="rounded p-1.5 hover:bg-[#E8D5B5]" title="List">
                <List className="h-3.5 w-3.5 text-[#361E13]" />
              </button>
              <button type="button" onClick={() => applyFormat('formatBlock', '<h3>')} className="rounded p-1.5 hover:bg-[#E8D5B5]" title="Heading">
                <Heading className="h-3.5 w-3.5 text-[#361E13]" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#C49B43]/40" />
              {VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insertVar(v)}
                  className="rounded-md border border-[#C49B43]/45 bg-white px-2 py-0.5 text-[10px] font-bold text-[#71352D] hover:bg-[#E8D5B5]"
                >
                  {v}
                </button>
              ))}
            </div>

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={(e) => setHtmlBody(e.currentTarget.innerHTML)}
              dangerouslySetInnerHTML={{ __html: htmlBody }}
              className="min-h-[160px] rounded-b-xl border border-[#E8D5B5] bg-white p-3.5 text-sm leading-relaxed text-[#361E13] focus:outline-none focus:ring-2 focus:ring-[#C49B43]/35"
            />

            {/* Test Email + Schedule + Bulk Send */}
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <div className="flex gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Test recipient email..."
                  className="flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                />
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={handleSendTest}
                  className="rounded-xl border border-[#8A5A2A] bg-[#F7F1E5] px-3 py-2 font-bold text-[#361E13] hover:bg-[#E8D5B5]"
                >
                  {sendingTest ? '...' : 'Test'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-[#8A5A2A]" />
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  title="Optional scheduled send time"
                  className="flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={audiencePreview.count === 0}
              onClick={() => setConfirmOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#71352D] via-[#8A5A2A] to-[#461E19] py-2.5 font-display text-xs font-bold uppercase tracking-wider text-[#F7F1E5] shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4 text-[#C49B43]" />
              <span>
                {scheduledFor
                  ? `Schedule Email for ${audiencePreview.count} Recipient(s)`
                  : `Send Email to ${audiencePreview.count} Recipient(s)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Email History, Bounce Management & Retry Failures */}
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
            Email History &amp; Bounce Management
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <select
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-1.5 text-[#361E13]"
            >
              <option value="">All Delivery Statuses</option>
              <option value="Sent">Sent</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Failed">Failed</option>
              <option value="Bounced">Bounced</option>
            </select>
            <button
              type="button"
              onClick={loadTemplatesAndLogs}
              className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-1.5 text-[#71352D]"
              title="Refresh logs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#461E19] text-[10px] uppercase tracking-wider text-[#E8D5B5]">
              <tr>
                <th className="px-3 py-2.5">Recipient</th>
                <th className="px-3 py-2.5">Subject</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Timestamp</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D5B5]/60">
              {loadingLogs ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#71352D]" />
                  </td>
                </tr>
              ) : (logsData.items || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#8A5A2A]">
                    No email logs recorded yet.
                  </td>
                </tr>
              ) : (
                logsData.items.map((log) => (
                  <tr key={log._id} className="hover:bg-[#F7F1E5]/60">
                    <td className="px-3 py-2">
                      <p className="font-semibold text-[#361E13]">{log.recipientEmail}</p>
                      <p className="text-[10px] text-[#8A5A2A]">{log.participantId || log.recipientName}</p>
                    </td>
                    <td className="px-3 py-2 font-medium text-[#361E13]">{log.subject}</td>
                    <td className="px-3 py-2">{log.category}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          log.status === 'Sent'
                            ? 'bg-[#C49B43]/25 text-[#361E13]'
                            : log.status === 'Scheduled'
                              ? 'bg-[#E8D5B5] text-[#8A5A2A]'
                              : 'bg-[#71352D]/15 text-[#71352D]'
                        }`}
                      >
                        {log.status}
                      </span>
                      {(log.errorMessage || log.bounceReason) && (
                        <p className="mt-0.5 text-[10px] text-[#71352D]">
                          {log.bounceReason || log.errorMessage}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-[#8A5A2A]">
                      {new Date(log.sentAt || log.scheduledFor || log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                      {['Failed', 'Bounced'].includes(log.status) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminRetryEmailApi(log._id);
                            loadTemplatesAndLogs();
                          }}
                          className="rounded-lg border border-[#C49B43] bg-[#F7F1E5] px-2 py-1 text-[10px] font-bold text-[#361E13]"
                        >
                          Retry
                        </button>
                      )}
                      {log.status !== 'Bounced' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminMarkEmailBounceApi(log._id, 'Marked bounced by admin');
                            loadTemplatesAndLogs();
                          }}
                          className="rounded-lg border border-[#71352D]/35 bg-white px-2 py-1 text-[10px] font-bold text-[#71352D]"
                        >
                          Mark Bounce
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk Send Confirmation Dialog */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#361E13]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#C49B43] bg-[#F7F1E5] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#71352D]">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h4 className="font-display text-base font-bold text-[#361E13]">
                  Confirm Bulk Email Dispatch
                </h4>
              </div>
              <button type="button" onClick={() => setConfirmOpen(false)}>
                <X className="h-4 w-4 text-[#8A5A2A]" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#361E13]">
              You are about to {scheduledFor ? 'schedule' : 'send'} <strong>{subject}</strong> to{' '}
              <strong>{audiencePreview.count}</strong> participant(s). Please confirm before proceeding.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-full border border-[#8A5A2A] bg-white px-4 py-2 text-xs font-bold text-[#361E13]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingBulk}
                onClick={handleConfirmSendBulk}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#71352D] px-5 py-2 text-xs font-bold text-[#F7F1E5]"
              >
                {sendingBulk ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>Confirm &amp; Dispatch</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
