import mongoose from 'mongoose';

const galleryItemSchema = new mongoose.Schema(
  {
    mediaType: {
      type: String,
      enum: ['image', 'video', 'video-link'],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    caption: { type: String, trim: true, maxlength: 600, default: '' },
    category: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Cultural Heritage',
      index: true,
    },
    eventYear: { type: Number, required: true, default: 2027, index: true },
    storageType: {
      type: String,
      enum: ['local', 'cloudinary', 'external'],
      default: 'local',
    },
    imageUrl: { type: String, trim: true, default: '' },
    url: { type: String, trim: true, default: '' },
    publicId: { type: String, default: '' },
    youtubeUrl: { type: String, trim: true, default: '' },
    youtubeVideoId: { type: String, trim: true, default: '', index: true },
    embedUrl: { type: String, trim: true, default: '' },
    thumbnailUrl: { type: String, trim: true, default: '' },
    isFeatured: { type: Boolean, default: false, index: true },
    isPublished: { type: Boolean, default: false, index: true },
    consentVerified: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

galleryItemSchema.index({ isPublished: 1, mediaType: 1, eventYear: -1, createdAt: -1 });
galleryItemSchema.index({ isPublished: 1, mediaType: 1, isFeatured: -1, createdAt: -1 });

galleryItemSchema.pre('validate', function syncMediaFields(next) {
  if (!this.description && this.caption) {
    this.description = this.caption;
  }
  if (!this.caption && this.description) {
    this.caption = this.description.slice(0, 600);
  }

  if (this.mediaType === 'image') {
    if (!this.imageUrl && this.url) this.imageUrl = this.url;
    if (!this.url && this.imageUrl) this.url = this.imageUrl;
    if (!this.url) {
      return next(new Error('Image URL is required for image gallery entries.'));
    }
  } else if (this.mediaType === 'video' && this.storageType === 'external') {
    if (!this.youtubeVideoId || !this.embedUrl) {
      return next(
        new Error('Validated YouTube video ID and embed URL are required for YouTube videos.')
      );
    }
    if (!this.url && this.youtubeUrl) {
      this.url = this.youtubeUrl;
    }
  } else if (!this.url) {
    return next(new Error('Media URL is required.'));
  }

  return next();
});

export default mongoose.model('GalleryItem', galleryItemSchema);
