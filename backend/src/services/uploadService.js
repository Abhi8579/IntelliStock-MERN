import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import { env } from '../config/env.js';

const hasCloudinary = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

export const storeUploadedFile = async (file, folder = 'intellistock') => {
  if (!file) return null;
  if (hasCloudinary) {
    const result = await cloudinary.uploader.upload(file.path, {
      folder,
      resource_type: 'auto',
    });
    fs.unlink(file.path, () => {});
    return {
      url: result.secure_url,
      publicId: result.public_id,
      name: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    };
  }

  return {
    url: `/uploads/${file.filename}`,
    publicId: file.filename,
    name: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
  };
};
