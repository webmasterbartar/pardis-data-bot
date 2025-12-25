import puppeteer from 'puppeteer';
import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * اسکرپ محصول از صفحه وردپرس
 * @param {string} productUrl - URL محصول
 * @returns {Promise<Object>} داده‌های استخراج‌شده
 */
export async function scrapeProduct(productUrl) {
  let browser = null;
  const timeout = 30000; // 30 ثانیه

  try {
    console.log(`[Scraper] شروع اسکرپ: ${productUrl}`);

    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    // Timeout برای صفحه
    await page.goto(productUrl, {
      waitUntil: 'networkidle2',
      timeout: timeout
    });

    // انتظار برای لود شدن محتوا
    await page.waitForSelector('h1.product_title', { timeout: 10000 });

    // استخراج نام محصول
    const productName = await page.$eval('h1.product_title', el => el.textContent.trim());

    // استخراج slug از URL
    const slug = productUrl.split('/').filter(Boolean).pop() || 'product';

    // استخراج تصاویر
    const images = await page.$$eval('.fancybox__track img', imgs => {
      return imgs
        .map(img => img.src)
        .filter(src => src && !src.startsWith('data:image'))
        .map(src => src.trim());
    });

    console.log(`[Scraper] ${images.length} تصویر پیدا شد`);

    // استخراج مشخصات محصول
    const attributes = await page.$$eval(
      '.woocommerce-product-attributes-item',
      items => {
        return items.map(item => {
          const labelEl = item.querySelector('.woocommerce-product-attributes-item__label');
          const valueEl = item.querySelector('.woocommerce-product-attributes-item__value');
          
          return {
            label: labelEl ? labelEl.textContent.trim() : '',
            value: valueEl ? valueEl.textContent.trim() : ''
          };
        }).filter(attr => attr.label && attr.value);
      }
    );

    console.log(`[Scraper] ${attributes.length} مشخصات استخراج شد`);

    // دانلود تصاویر
    const downloadsDir = path.join(__dirname, '../../downloads');
    await fs.mkdir(downloadsDir, { recursive: true });

    const downloadedImages = [];
    for (let i = 0; i < images.length; i++) {
      try {
        const imageUrl = images[i];
        const extension = path.extname(new URL(imageUrl).pathname) || '.jpg';
        const filename = `${slug}-${i + 1}${extension}`;
        const filepath = path.join(downloadsDir, filename);

        const response = await axios({
          url: imageUrl,
          method: 'GET',
          responseType: 'arraybuffer',
          timeout: 15000
        });

        await fs.writeFile(filepath, response.data);
        downloadedImages.push({
          originalUrl: imageUrl,
          localPath: filepath,
          filename: filename
        });

        console.log(`[Scraper] تصویر دانلود شد: ${filename}`);
      } catch (error) {
        console.error(`[Scraper] خطا در دانلود تصویر ${i + 1}:`, error.message);
      }
    }

    await browser.close();

    return {
      productName,
      slug,
      attributes,
      images: downloadedImages,
      productUrl
    };

  } catch (error) {
    if (browser) {
      await browser.close();
    }
    console.error('[Scraper] خطا در اسکرپ:', error.message);
    throw new Error(`خطا در اسکرپ محصول: ${error.message}`);
  }
}

