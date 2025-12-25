import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const WORDPRESS_URL = process.env.WORDPRESS_URL;
const CONSUMER_KEY = process.env.WORDPRESS_CONSUMER_KEY;
const CONSUMER_SECRET = process.env.WORDPRESS_CONSUMER_SECRET;

/**
 * آپلود تصویر به وردپرس
 * @param {string} imagePath - مسیر محلی تصویر
 * @param {string} filename - نام فایل
 * @returns {Promise<number>} Media ID
 */
export async function uploadImage(imagePath, filename) {
  try {
    console.log(`[WordPress] آپلود تصویر: ${filename}`);

    const formData = new FormData();
    formData.append('file', fs.createReadStream(imagePath), filename);

    const response = await axios.post(
      `${WORDPRESS_URL}/wp-json/wp/v2/media`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Basic ${Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64')}`
        },
        timeout: 30000
      }
    );

    const mediaId = response.data.id;
    console.log(`[WordPress] تصویر آپلود شد، Media ID: ${mediaId}`);

    return mediaId;

  } catch (error) {
    console.error(`[WordPress] خطا در آپلود تصویر:`, error.message);
    throw new Error(`خطا در آپلود تصویر: ${error.message}`);
  }
}

/**
 * آپلود همه تصاویر
 * @param {Array} images - آرایه تصاویر پردازش‌شده
 * @returns {Promise<Array>} آرایه Media IDs
 */
export async function uploadAllImages(images) {
  const mediaIds = [];

  for (const image of images) {
    try {
      const mediaId = await uploadImage(
        image.processedPath || image.localPath,
        image.filename
      );
      mediaIds.push(mediaId);
      
      // تاخیر کوتاه برای جلوگیری از Rate Limit
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`[WordPress] خطا در آپلود ${image.filename}:`, error.message);
      // ادامه با تصویر بعدی
    }
  }

  return mediaIds;
}

/**
 * ساخت محصول در WooCommerce
 * @param {Object} productData - داده‌های محصول
 * @param {Array} mediaIds - آرایه Media IDs
 * @param {Object} content - محتوای تولید‌شده
 * @returns {Promise<Object>} محصول ایجاد‌شده
 */
export async function createProduct(productData, mediaIds, content) {
  try {
    console.log(`[WordPress] ایجاد محصول: ${productData.productName}`);

    const product = {
      name: productData.productName,
      type: 'simple',
      status: 'draft',
      description: `${content.lead}\n\n${content.content}`,
      short_description: content.lead,
      images: mediaIds.map(id => ({ id })),
      meta_data: [
        {
          key: '_yoast_wpseo_title',
          value: content.seoTitle
        },
        {
          key: '_yoast_wpseo_metadesc',
          value: content.seoDescription
        }
      ]
    };

    // تبدیل مشخصات به Attributes
    if (productData.attributes && productData.attributes.length > 0) {
      product.attributes = productData.attributes.map(attr => ({
        id: 0,
        name: attr.label,
        options: [attr.value],
        visible: true,
        variation: false
      }));
    }

    const response = await axios.post(
      `${WORDPRESS_URL}/wp-json/wc/v3/products`,
      product,
      {
        auth: {
          username: CONSUMER_KEY,
          password: CONSUMER_SECRET
        },
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    console.log(`[WordPress] محصول با موفقیت ایجاد شد، ID: ${response.data.id}`);

    return response.data;

  } catch (error) {
    console.error('[WordPress] خطا در ایجاد محصول:', error.message);
    if (error.response) {
      console.error('[WordPress] پاسخ خطا:', error.response.data);
    }
    throw new Error(`خطا در ایجاد محصول: ${error.message}`);
  }
}

/**
 * Retry wrapper برای درخواست‌های شبکه
 */
export async function retryRequest(fn, maxRetries = 3, delay = 2000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      console.log(`[WordPress] تلاش مجدد ${i + 1}/${maxRetries}...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

