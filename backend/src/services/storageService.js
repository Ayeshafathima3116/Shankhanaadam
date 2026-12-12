import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env, hasCloudinary } from '../config/env.js';
import { uploadBufferToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function saveParticipantPhoto(buffer, mimeType) {
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const uniqueName = `participant-${Date.now()}-${crypto.randomUUID()}.${ext}`;

  if (hasCloudinary) {
    const uploaded = await uploadBufferToCloudinary(buffer, {
      folder: 'shankha-naadam-2027/participants',
      resource_type: 'image',
      public_id: uniqueName.replace(`.${ext}`, ''),
    });
    return {
      storageType: 'cloudinary',
      filename: uniqueName,
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
      mimeType,
      size: buffer.length,
    };
  }

  await ensureDir(env.participantUploadsDir);
  const absPath = path.join(env.participantUploadsDir, uniqueName);
  await fs.writeFile(absPath, buffer);
  return {
    storageType: 'local',
    filename: uniqueName,
    path: absPath,
    mimeType,
    size: buffer.length,
  };
}

export async function removeParticipantPhoto(photoMeta) {
  if (!photoMeta) return;
  try {
    if (photoMeta.storageType === 'cloudinary' && photoMeta.publicId) {
      await deleteFromCloudinary(photoMeta.publicId, 'image');
    } else if (photoMeta.storageType === 'local' && photoMeta.path) {
      await fs.unlink(photoMeta.path);
    }
  } catch (err) {
    console.warn('[Storage] Unable to remove photo:', err.message);
  }
}

export async function loadPhotoBuffer(photoMeta) {
  if (!photoMeta) return null;
  try {
    if (photoMeta.storageType === 'local' && photoMeta.path) {
      return await fs.readFile(photoMeta.path);
    }
    if (photoMeta.storageType === 'cloudinary' && photoMeta.url) {
      const response = await fetch(photoMeta.url);
      if (!response.ok) return null;
      const arrBuf = await response.arrayBuffer();
      return Buffer.from(arrBuf);
    }
  } catch (err) {
    console.warn('[Storage] Unable to load participant photo for PDF:', err.message);
  }
  return null;
}

export async function saveGalleryMedia(buffer, mimeType, mediaType) {
  const extMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  };
  const ext = extMap[mimeType] || 'bin';
  const uniqueName = `gallery-${Date.now()}-${crypto.randomUUID()}.${ext}`;

  if (hasCloudinary) {
    const uploaded = await uploadBufferToCloudinary(buffer, {
      folder: 'shankha-naadam-2027/gallery',
      resource_type: mediaType === 'video' ? 'video' : 'image',
      public_id: uniqueName.replace(`.${ext}`, ''),
    });
    return {
      storageType: 'cloudinary',
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    };
  }

  await ensureDir(env.galleryUploadsDir);
  const absPath = path.join(env.galleryUploadsDir, uniqueName);
  await fs.writeFile(absPath, buffer);
  return {
    storageType: 'local',
    url: `/uploads/gallery/${uniqueName}`,
    publicId: uniqueName,
  };
}

export async function removeGalleryMedia(item) {
  if (!item) return;
  try {
    if (item.storageType === 'cloudinary' && item.publicId) {
      await deleteFromCloudinary(
        item.publicId,
        item.mediaType === 'video' ? 'video' : 'image'
      );
    } else if (item.storageType === 'local' && item.publicId) {
      const absPath = path.join(env.galleryUploadsDir, item.publicId);
      await fs.unlink(absPath);
    }
  } catch (err) {
    console.warn('[Storage] Unable to delete gallery file:', err.message);
  }
}

export async function saveCertificateTemplatePdf(buffer, originalName = 'certificate.pdf') {
  const uniqueName = `cert-template-${Date.now()}-${crypto.randomUUID()}.pdf`;

  if (hasCloudinary) {
    const uploaded = await uploadBufferToCloudinary(buffer, {
      folder: 'shankha-naadam-2027/certificates',
      resource_type: 'raw',
      public_id: uniqueName.replace(/\.pdf$/i, ''),
    });
    return {
      storageType: 'cloudinary',
      filename: uniqueName,
      originalName: String(originalName || uniqueName).slice(0, 180),
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
      size: buffer.length,
    };
  }

  await ensureDir(env.certificateUploadsDir);
  const absPath = path.join(env.certificateUploadsDir, uniqueName);
  await fs.writeFile(absPath, buffer);
  return {
    storageType: 'local',
    filename: uniqueName,
    originalName: String(originalName || uniqueName).slice(0, 180),
    path: absPath,
    size: buffer.length,
  };
}

export async function loadCertificateTemplateBuffer(meta) {
  if (!meta || !meta.storageType) return null;
  try {
    if (meta.storageType === 'local' && meta.path) {
      return await fs.readFile(meta.path);
    }
    if (meta.storageType === 'cloudinary' && meta.url) {
      const response = await fetch(meta.url);
      if (!response.ok) return null;
      return Buffer.from(await response.arrayBuffer());
    }
  } catch (err) {
    console.warn('[Storage] Unable to load custom certificate PDF:', err.message);
  }
  return null;
}

export async function removeCertificateTemplatePdf(meta) {
  if (!meta || !meta.storageType) return;
  try {
    if (meta.storageType === 'cloudinary' && meta.publicId) {
      await deleteFromCloudinary(meta.publicId, 'raw');
    } else if (meta.storageType === 'local' && meta.path) {
      await fs.unlink(meta.path);
    }
  } catch (err) {
    console.warn('[Storage] Unable to remove custom certificate PDF:', err.message);
  }
}
