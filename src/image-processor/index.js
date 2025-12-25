import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * پردازش تصویر: حذف پس‌زمینه، اضافه کردن واترمارک و لوگو
 * @param {string} imagePath - مسیر تصویر محلی
 * @param {Object} options - گزینه‌های پردازش
 * @returns {Promise<string>} مسیر تصویر پردازش‌شده
 */
export async function processImage(imagePath, options = {}) {
  const {
    watermarkPath = null,
    logoPath = null,
    outputSize = { width: 1200, height: 1200 },
    quality = 85
  } = options;

  try {
    console.log(`[ImageProcessor] شروع پردازش: ${path.basename(imagePath)}`);

    const processedDir = path.join(__dirname, '../../processed-images');
    await fs.mkdir(processedDir, { recursive: true });

    const outputFilename = `processed-${path.basename(imagePath)}`;
    const outputPath = path.join(processedDir, outputFilename);

    // خواندن تصویر اصلی
    let image = sharp(imagePath);

    // تغییر سایز به 1200x1200 (با حفظ نسبت)
    image = image.resize(outputSize.width, outputSize.height, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    });

    // ایجاد پس‌زمینه سفید
    const whiteBackground = sharp({
      create: {
        width: outputSize.width,
        height: outputSize.height,
        channels: 3,
        background: { r: 255, g: 255, b: 255 }
      }
    });

    // ترکیب تصویر با پس‌زمینه سفید
    const imageBuffer = await image.toBuffer();
    let composite = [
      {
        input: imageBuffer,
        gravity: 'center'
      }
    ];

    // اضافه کردن مربع سفید 150x150 در پایین چپ
    const whiteSquare = await sharp({
      create: {
        width: 150,
        height: 150,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    }).png().toBuffer();

    composite.push({
      input: whiteSquare,
      left: 0,
      top: outputSize.height - 150
    });

    // اضافه کردن واترمارک لوگو (اگر موجود باشد)
    if (logoPath && await fileExists(logoPath)) {
      try {
        const logo = await sharp(logoPath)
          .resize(200, 200, { fit: 'contain' })
          .composite([{
            input: Buffer.from([255, 255, 255, 0.3 * 255]),
            raw: { width: 1, height: 1, channels: 4 }
          }])
          .png()
          .toBuffer();

        composite.push({
          input: logo,
          left: 0,
          top: 0,
          blend: 'over'
        });

        console.log(`[ImageProcessor] واترمارک اضافه شد`);
      } catch (error) {
        console.warn(`[ImageProcessor] خطا در اضافه کردن واترمارک: ${error.message}`);
      }
    }

    // ترکیب نهایی و ذخیره
    await whiteBackground
      .composite(composite)
      .jpeg({ quality })
      .toFile(outputPath);

    console.log(`[ImageProcessor] تصویر پردازش شد: ${outputFilename}`);

    return outputPath;

  } catch (error) {
    console.error(`[ImageProcessor] خطا در پردازش تصویر:`, error.message);
    throw new Error(`خطا در پردازش تصویر: ${error.message}`);
  }
}

/**
 * پردازش همه تصاویر یک محصول
 * @param {Array} images - آرایه تصاویر با مسیر محلی
 * @param {Object} options - گزینه‌های پردازش
 * @returns {Promise<Array>} آرایه مسیرهای تصاویر پردازش‌شده
 */
export async function processAllImages(images, options = {}) {
  const processedImages = [];

  for (const image of images) {
    try {
      const processedPath = await processImage(image.localPath, options);
      processedImages.push({
        ...image,
        processedPath
      });
    } catch (error) {
      console.error(`[ImageProcessor] خطا در پردازش ${image.filename}:`, error.message);
      // ادامه با تصویر بعدی
    }
  }

  return processedImages;
}

/**
 * بررسی وجود فایل
 */
async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

