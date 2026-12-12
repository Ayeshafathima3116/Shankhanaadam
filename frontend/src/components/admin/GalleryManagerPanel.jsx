import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  Star,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminCreateGalleryApi,
  adminCreateYoutubeVideoApi,
  adminDeleteGalleryApi,
  adminDeleteYoutubeVideoApi,
  adminListGalleryApi,
  adminToggleYoutubeVideoStatusApi,
  adminUpdateGalleryApi,
  adminUpdateYoutubeVideoApi,
  SERVER_ORIGIN,
} from '../../services/api';
import { parseYouTubeUrl } from '../../utils/youtube';

const CATEGORIES = [
  'Cultural Heritage',
  'Srisailam',
  'Conch Tradition',
  'Video Previews',
];

const INITIAL_IMAGE_FORM = {
  title: '',
  caption: '',
  category: 'Cultural Heritage',
  eventYear: 2027,
  isPublished: true,
  file: null,
};

const INITIAL_VIDEO_FORM = {
  title: '',
  youtubeUrl: '',
  description: '',
  category: 'Video Previews',
  eventYear: 2027,
  isFeatured: false,
  isPublished: true,
};

export default function GalleryManagerPanel({ onToast, onAuthError }) {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [mediaMode, setMediaMode] = useState('image'); // 'image' | 'youtube'
  const [listFilter, setListFilter] = useState('all'); // 'all' | 'image' | 'video'
  const [editingVideoId, setEditingVideoId] = useState('');

  const [imageForm, setImageForm] = useState(INITIAL_IMAGE_FORM);
  const [videoForm, setVideoForm] = useState(INITIAL_VIDEO_FORM);
  const [videoUrlError, setVideoUrlError] = useState('');
  const [previewVideo, setPreviewVideo] = useState(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminListGalleryApi();
      setItems(res.data || []);
    } catch (err) {
      onAuthError(err);
    } finally {
      setLoading(false);
    }
  }, [onAuthError]);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const parsedVideoPreview = useMemo(
    () => parseYouTubeUrl(videoForm.youtubeUrl),
    [videoForm.youtubeUrl]
  );

  const filteredItems = useMemo(() => {
    if (listFilter === 'image') return items.filter((i) => i.mediaType === 'image');
    if (listFilter === 'video') {
      return items.filter(
        (i) => i.mediaType === 'video' || i.mediaType === 'video-link'
      );
    }
    return items;
  }, [items, listFilter]);

  const resetVideoForm = () => {
    setEditingVideoId('');
    setVideoForm(INITIAL_VIDEO_FORM);
    setVideoUrlError('');
  };

  const handleImageSubmit = async (e) => {
    e.preventDefault();
    if (!imageForm.file) {
      onToast('error', t('admin.gallery.selectImageToast'));
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', imageForm.title);
      fd.append('caption', imageForm.caption);
      fd.append('category', imageForm.category);
      fd.append('eventYear', String(imageForm.eventYear));
      fd.append('isPublished', String(imageForm.isPublished));
      fd.append('media', imageForm.file);
      await adminCreateGalleryApi(fd);
      onToast('success', t('admin.gallery.uploadedToast'));
      setImageForm(INITIAL_IMAGE_FORM);
      loadGallery();
    } catch (err) {
      onAuthError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleVideoSubmit = async (e) => {
    e.preventDefault();
    const yt = parseYouTubeUrl(videoForm.youtubeUrl);
    if (!yt.valid) {
      setVideoUrlError(t('admin.gallery.invalidYoutubeUrl'));
      return;
    }
    setVideoUrlError('');
    setSaving(true);
    try {
      const payload = {
        title: videoForm.title.trim(),
        youtubeUrl: videoForm.youtubeUrl.trim(),
        description: videoForm.description.trim(),
        category: videoForm.category,
        eventYear: Number(videoForm.eventYear) || 2027,
        isFeatured: Boolean(videoForm.isFeatured),
        isPublished: Boolean(videoForm.isPublished),
      };

      if (editingVideoId) {
        await adminUpdateYoutubeVideoApi(editingVideoId, payload);
        onToast('success', t('admin.gallery.videoUpdatedToast'));
      } else {
        await adminCreateYoutubeVideoApi(payload);
        onToast('success', t('admin.gallery.videoCreatedToast'));
      }
      resetVideoForm();
      loadGallery();
    } catch (err) {
      if (err?.code === 'INVALID_YOUTUBE_URL') {
        setVideoUrlError(err.message || t('admin.gallery.invalidYoutubeUrl'));
      } else {
        onAuthError(err);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStartEditVideo = (item) => {
    setMediaMode('youtube');
    setEditingVideoId(item._id);
    setVideoUrlError('');
    setVideoForm({
      title: item.title || '',
      youtubeUrl: item.youtubeUrl || item.url || '',
      description: item.description || item.caption || '',
      category: item.category || 'Video Previews',
      eventYear: item.eventYear || 2027,
      isFeatured: Boolean(item.isFeatured),
      isPublished: Boolean(item.isPublished),
    });
  };

  const handleTogglePublish = async (item) => {
    try {
      if (item.mediaType === 'video' || item.mediaType === 'video-link') {
        await adminToggleYoutubeVideoStatusApi(item._id, {
          isPublished: !item.isPublished,
        });
      } else {
        await adminUpdateGalleryApi(item._id, {
          isPublished: !item.isPublished,
        });
      }
      loadGallery();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleToggleFeatured = async (item) => {
    try {
      if (item.mediaType === 'video' || item.mediaType === 'video-link') {
        await adminToggleYoutubeVideoStatusApi(item._id, {
          isFeatured: !item.isFeatured,
        });
      } else {
        await adminUpdateGalleryApi(item._id, {
          isFeatured: !item.isFeatured,
        });
      }
      loadGallery();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleDeleteItem = async (item) => {
    try {
      if (item.mediaType === 'video' || item.mediaType === 'video-link') {
        await adminDeleteYoutubeVideoApi(item._id);
        if (editingVideoId === item._id) resetVideoForm();
      } else {
        await adminDeleteGalleryApi(item._id);
      }
      onToast('success', t('admin.gallery.deletedToast'));
      loadGallery();
    } catch (err) {
      onAuthError(err);
    }
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-12">
      {/* Left Form: Media-Type Toggle (Image | YouTube Video) */}
      <div className="space-y-4 rounded-2xl border border-gold-300/60 bg-white p-5 shadow-sm lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-navy-950">
            {editingVideoId
              ? t('admin.gallery.editVideoTitle')
              : t('admin.gallery.title')}
          </h2>
          {editingVideoId && (
            <button
              type="button"
              onClick={resetVideoForm}
              className="text-xs font-semibold text-maroon-800 hover:underline"
            >
              {t('admin.gallery.cancelEdit')}
            </button>
          )}
        </div>

        {/* Media Type Selector */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-ivory-100 p-1">
          <button
            type="button"
            disabled={Boolean(editingVideoId)}
            onClick={() => setMediaMode('image')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              mediaMode === 'image'
                ? 'bg-navy-950 text-gold-200 shadow-sm'
                : 'text-navy-800 hover:bg-white/70 disabled:opacity-45'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{t('admin.gallery.mediaTypeImage')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMediaMode('youtube')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              mediaMode === 'youtube'
                ? 'bg-gradient-to-r from-maroon-900 to-rose-700 text-white shadow-sm'
                : 'text-navy-800 hover:bg-white/70'
            }`}
          >
            <Youtube className="h-3.5 w-3.5" />
            <span>{t('admin.gallery.mediaTypeYoutube')}</span>
          </button>
        </div>

        {mediaMode === 'image' ? (
          <form onSubmit={handleImageSubmit} className="space-y-3">
            <input
              type="text"
              required
              placeholder={t('admin.gallery.titlePlaceholder')}
              value={imageForm.title}
              onChange={(e) =>
                setImageForm((p) => ({ ...p, title: e.target.value }))
              }
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs focus:border-gold-500 focus:bg-white focus:outline-none"
            />
            <textarea
              rows={2}
              placeholder={t('admin.gallery.captionPlaceholder')}
              value={imageForm.caption}
              onChange={(e) =>
                setImageForm((p) => ({ ...p, caption: e.target.value }))
              }
              className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs focus:border-gold-500 focus:bg-white focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={imageForm.category}
                onChange={(e) =>
                  setImageForm((p) => ({ ...p, category: e.target.value }))
                }
                className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`gallery.categories.${c}`, { defaultValue: c })}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={2000}
                max={2100}
                required
                value={imageForm.eventYear}
                onChange={(e) =>
                  setImageForm((p) => ({ ...p, eventYear: e.target.value }))
                }
                className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) =>
                setImageForm((p) => ({
                  ...p,
                  file: e.target.files?.[0] || null,
                }))
              }
              className="w-full text-xs"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={imageForm.isPublished}
                onChange={(e) =>
                  setImageForm((p) => ({
                    ...p,
                    isPublished: e.target.checked,
                  }))
                }
              />
              <span>{t('admin.gallery.publishCheck')}</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-maroon-900 py-2.5 text-xs font-bold text-gold-200 hover:bg-maroon-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{t('admin.gallery.uploadBtn')}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVideoSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-navy-900">
                {t('admin.gallery.videoTitleLabel')} *
              </label>
              <input
                type="text"
                required
                placeholder={t('admin.gallery.videoTitlePlaceholder')}
                value={videoForm.title}
                onChange={(e) =>
                  setVideoForm((p) => ({ ...p, title: e.target.value }))
                }
                className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs focus:border-gold-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-navy-900">
                {t('admin.gallery.youtubeUrlLabel')} *
              </label>
              <input
                type="url"
                required
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                value={videoForm.youtubeUrl}
                onChange={(e) => {
                  setVideoForm((p) => ({ ...p, youtubeUrl: e.target.value }));
                  if (videoUrlError) setVideoUrlError('');
                }}
                className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs focus:border-gold-500 focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-navy-700/70">
                {t('admin.gallery.youtubeSupportedFormats')}
              </p>
              {videoUrlError && (
                <p className="mt-1 text-[11px] font-semibold text-rose-700">
                  {videoUrlError}
                </p>
              )}
            </div>

            {parsedVideoPreview.valid && (
              <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/70 p-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={parsedVideoPreview.thumbnailUrl}
                    alt="YouTube thumbnail preview"
                    className="h-14 w-24 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 text-[11px]">
                    <p className="inline-flex items-center gap-1 font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t('admin.gallery.youtubeIdDetected')}</span>
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-navy-800">
                      ID: {parsedVideoPreview.youtubeVideoId}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-bold text-navy-900">
                {t('admin.gallery.videoDescLabel')}
              </label>
              <textarea
                rows={2}
                placeholder={t('admin.gallery.captionPlaceholder')}
                value={videoForm.description}
                onChange={(e) =>
                  setVideoForm((p) => ({ ...p, description: e.target.value }))
                }
                className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs focus:border-gold-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-navy-900">
                  {t('admin.gallery.categoryLabel')}
                </label>
                <select
                  value={videoForm.category}
                  onChange={(e) =>
                    setVideoForm((p) => ({ ...p, category: e.target.value }))
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`gallery.categories.${c}`, { defaultValue: c })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-navy-900">
                  {t('admin.gallery.eventYearLabel')} *
                </label>
                <input
                  type="number"
                  required
                  min={2000}
                  max={2100}
                  value={videoForm.eventYear}
                  onChange={(e) =>
                    setVideoForm((p) => ({ ...p, eventYear: e.target.value }))
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-navy-900">
                  {t('admin.gallery.featuredLabel')}
                </label>
                <select
                  value={videoForm.isFeatured ? 'yes' : 'no'}
                  onChange={(e) =>
                    setVideoForm((p) => ({
                      ...p,
                      isFeatured: e.target.value === 'yes',
                    }))
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                >
                  <option value="no">{t('common.no')}</option>
                  <option value="yes">{t('common.yes')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-navy-900">
                  {t('admin.gallery.statusLabel')}
                </label>
                <select
                  value={videoForm.isPublished ? 'published' : 'unpublished'}
                  onChange={(e) =>
                    setVideoForm((p) => ({
                      ...p,
                      isPublished: e.target.value === 'published',
                    }))
                  }
                  className="w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                >
                  <option value="published">{t('admin.gallery.published')}</option>
                  <option value="unpublished">
                    {t('admin.gallery.unpublished')}
                  </option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-maroon-900 via-rose-700 to-navy-950 py-2.5 text-xs font-bold text-gold-100 shadow-sm hover:brightness-110 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Youtube className="h-4 w-4" />
              )}
              <span>
                {editingVideoId
                  ? t('admin.gallery.saveVideoBtn')
                  : t('admin.gallery.addVideoBtn')}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Right Column: Gallery List with All / Images / Videos Filter */}
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold-300/50 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: t('gallery.tabs.all') },
              { id: 'image', label: t('gallery.tabs.photos') },
              { id: 'video', label: t('gallery.tabs.videos') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setListFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  listFilter === tab.id
                    ? 'bg-navy-950 text-gold-200'
                    : 'bg-ivory-100 text-navy-800 hover:bg-ivory-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-navy-700/75">
            {t('admin.gallery.deleteSafeNote')}
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center rounded-2xl border border-ivory-200 bg-white py-12">
            <Loader2 className="h-5 w-5 animate-spin text-maroon-800" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-ivory-200 bg-white p-8 text-center text-xs text-navy-700/75">
            {t('gallery.noItems')}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isVideo =
              item.mediaType === 'video' || item.mediaType === 'video-link';
            const parsedYt = isVideo
              ? parseYouTubeUrl(item.youtubeUrl || item.url || '')
              : { valid: false };
            const thumbSrc =
              item.thumbnailUrl ||
              (parsedYt.valid ? parsedYt.thumbnailUrl : '') ||
              (item.url?.startsWith('/uploads/')
                ? `${SERVER_ORIGIN}${item.url}`
                : item.imageUrl || item.url);

            return (
              <div
                key={item._id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-ivory-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {thumbSrc ? (
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-navy-950">
                      <img
                        src={thumbSrc}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      {isVideo && parsedYt.valid && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewVideo({
                              title: item.title,
                              embedUrl: parsedYt.embedUrl,
                              youtubeUrl: parsedYt.youtubeUrl,
                            })
                          }
                          aria-label={t('gallery.playVideo')}
                          className="absolute inset-0 flex items-center justify-center bg-navy-950/35 text-white hover:bg-navy-950/55"
                        >
                          <Play className="h-5 w-5 fill-current" />
                        </button>
                      )}
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate font-display text-sm font-bold text-navy-950">
                        {item.title}
                      </p>
                      {item.isFeatured && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-600" />
                          <span>{t('gallery.featuredBadge')}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-navy-700/75">
                      {t(`gallery.categories.${item.category}`, {
                        defaultValue: item.category,
                      })}{' '}
                      &bull; {item.eventYear} &bull;{' '}
                      <span
                        className={
                          item.isPublished
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {item.isPublished
                          ? t('admin.gallery.published')
                          : t('admin.gallery.hidden')}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isVideo && parsedYt.valid && (
                    <button
                      type="button"
                      onClick={() => handleStartEditVideo(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>{t('admin.gallery.editBtn')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(item)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      item.isFeatured
                        ? 'border-amber-300 bg-amber-100 text-amber-900'
                        : 'border-ivory-300 bg-ivory-50 text-navy-800 hover:bg-amber-50'
                    }`}
                  >
                    <Star
                      className={`h-3 w-3 ${
                        item.isFeatured ? 'fill-amber-500 text-amber-600' : ''
                      }`}
                    />
                    <span>
                      {item.isFeatured
                        ? t('admin.gallery.unfeature')
                        : t('admin.gallery.feature')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(item)}
                    className="rounded-lg border border-gold-300/70 px-3 py-1 text-xs font-semibold text-navy-900 hover:bg-ivory-100"
                  >
                    {item.isPublished
                      ? t('admin.gallery.hide')
                      : t('admin.gallery.publish')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item)}
                    className="rounded-lg p-1.5 text-maroon-700 hover:bg-rose-50"
                    aria-label={t('admin.gallery.deleteAria')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Admin Preview Video Modal */}
      {previewVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-gold-400/50 bg-navy-950 text-ivory-50 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gold-300/25 px-4 py-3">
              <p className="truncate font-display text-sm font-bold text-gold-200">
                {previewVideo.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded-full p-1 text-gold-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                title={previewVideo.title}
                src={`${previewVideo.embedUrl}?rel=0`}
                className="h-full w-full"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="flex justify-end px-4 py-2.5 text-xs">
              <a
                href={previewVideo.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-gold-200 hover:text-white"
              >
                <span>{t('gallery.watchOnYoutube')}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
