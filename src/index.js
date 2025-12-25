import dotenv from 'dotenv';
import { scrapeProduct } from './scraper/index.js';
import { processAllImages } from './image-processor/index.js';
import { generateContent } from './ai-content/index.js';
import { uploadAllImages, createProduct, retryRequest } from './wordpress/index.js';
import { logger } from './utils/logger.js';

dotenv.config();

/**
 * پردازش یک محصول از ابتدا تا انتها
 * @param {string} productUrl - URL محصول
 */
async function processProduct(productUrl) {
  try {
    logger.info('Main', `شروع پردازش محصول: ${productUrl}`);

    // فاز 1: اسکرپ
    logger.info('Main', 'فاز 1: اسکرپ محصول...');
    const scrapedData = await scrapeProduct(productUrl);
    logger.info('Main', `اسکرپ کامل شد: ${scrapedData.productName}`);

    // فاز 2: پردازش تصاویر
    logger.info('Main', 'فاز 2: پردازش تصاویر...');
    const processedImages = await processAllImages(scrapedData.images, {
      outputSize: { width: 1200, height: 1200 },
      quality: 85
    });
    logger.info('Main', `${processedImages.length} تصویر پردازش شد`);

    // فاز 3: تولید محتوا
    logger.info('Main', 'فاز 3: تولید محتوا با AI...');
    const content = await generateContent(scrapedData);
    logger.info('Main', 'محتوای سئو تولید شد');

    // فاز 4: آپلود به وردپرس
    logger.info('Main', 'فاز 4: آپلود به وردپرس...');
    
    // آپلود تصاویر
    const mediaIds = await retryRequest(
      () => uploadAllImages(processedImages),
      3,
      2000
    );
    logger.info('Main', `${mediaIds.length} تصویر آپلود شد`);

    // ایجاد محصول
    const product = await retryRequest(
      () => createProduct(scrapedData, mediaIds, content),
      3,
      2000
    );

    logger.info('Main', `✅ محصول با موفقیت ایجاد شد! ID: ${product.id}`);
    
    return {
      success: true,
      productId: product.id,
      productName: scrapedData.productName
    };

  } catch (error) {
    logger.error('Main', 'خطا در پردازش محصول', error);
    return {
      success: false,
      error: error.message,
      productUrl
    };
  }
}

/**
 * پردازش چند محصول
 * @param {Array<string>} productUrls - آرایه URL محصولات
 */
async function processMultipleProducts(productUrls) {
  const results = [];

  for (const url of productUrls) {
    const result = await processProduct(url);
    results.push(result);

    // تاخیر بین محصولات
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  return results;
}

// اجرای اصلی
async function main() {
  // مثال استفاده
  const productUrls = [
    'https://afraa.shop/product/afp-129167-vivobook-15-p1504cva-ze-2024/'
  ];

  console.log('🚀 شروع پردازش محصولات...\n');

  const results = await processMultipleProducts(productUrls);

  console.log('\n📊 نتایج:');
  results.forEach((result, index) => {
    if (result.success) {
      console.log(`✅ محصول ${index + 1}: ${result.productName} (ID: ${result.productId})`);
    } else {
      console.log(`❌ محصول ${index + 1}: خطا - ${result.error}`);
    }
  });
}

// اجرا
main().catch(error => {
  logger.error('Main', 'خطای کلی برنامه', error);
  process.exit(1);
});

