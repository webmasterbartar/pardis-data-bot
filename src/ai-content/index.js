import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * تولید محتوای سئو با OpenAI
 * @param {Object} productData - داده‌های محصول
 * @returns {Promise<Object>} محتوای تولید‌شده
 */
export async function generateContent(productData) {
  const { productName, attributes } = productData;

  try {
    console.log(`[AIContent] شروع تولید محتوا برای: ${productName}`);

    // تشخیص نوع محصول از نام
    const productType = detectProductType(productName);

    // ساخت پرامپت
    const prompt = buildPrompt(productName, attributes, productType);

    // فراخوانی OpenAI API
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'تو یک نویسنده حرفه‌ای محتوای سئو برای فروشگاه اینترنتی هستی. محتوای تولیدی باید طبیعی، جذاب و بهینه برای موتورهای جستجو باشد.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    });

    const content = completion.choices[0].message.content;

    // پارس کردن محتوا
    const parsed = parseContent(content, productName);

    console.log(`[AIContent] محتوا با موفقیت تولید شد`);

    return parsed;

  } catch (error) {
    console.error('[AIContent] خطا در تولید محتوا:', error.message);
    throw new Error(`خطا در تولید محتوا: ${error.message}`);
  }
}

/**
 * ساخت پرامپت برای AI
 */
function buildPrompt(productName, attributes, productType) {
  const attributesText = attributes
    .map(attr => `${attr.label}: ${attr.value}`)
    .join('\n');

  return `برای محصول زیر محتوای سئو تولید کن:

**نام محصول:** ${productName}
**نوع محصول:** ${productType}
**مشخصات:**
${attributesText}

**خروجی مورد نیاز:**

1. **توضیح کوتاه (Lead):** 2 پاراگراف جذاب و طبیعی درباره محصول

2. **محتوای اصلی با ساختار زیر:**
   <h2>معرفی محصول</h2>
   [محتوا]
   
   <h2>مشخصات فنی</h2>
   [محتوا با استفاده از مشخصات ارائه شده]
   
   <h2>مزایا و کاربردها</h2>
   [محتوا]
   
   <h2>جمع‌بندی</h2>
   [محتوا]

3. **SEO Title:** حداکثر 60 کاراکتر، شامل نام محصول + کلمه "خرید"

4. **SEO Description:** 140 تا 160 کاراکتر، با CTA ملایم

**نکات مهم:**
- محتوا باید کاملاً طبیعی و خوانا باشد
- از کلمات کلیدی مرتبط استفاده کن
- از تکرار بی‌جا پرهیز کن
- لحن حرفه‌ای و فروشنده داشته باش

خروجی را به این فرمت JSON برگردان:
{
  "lead": "...",
  "content": "...",
  "seoTitle": "...",
  "seoDescription": "..."
}`;
}

/**
 * تشخیص نوع محصول
 */
function detectProductType(productName) {
  const name = productName.toLowerCase();
  
  if (name.includes('لپ‌تاپ') || name.includes('laptop') || name.includes('notebook')) {
    return 'لپ‌تاپ';
  }
  if (name.includes('موبایل') || name.includes('گوشی') || name.includes('phone') || name.includes('mobile')) {
    return 'موبایل';
  }
  if (name.includes('تبلت') || name.includes('tablet')) {
    return 'تبلت';
  }
  if (name.includes('کامپیوتر') || name.includes('pc') || name.includes('desktop')) {
    return 'کامپیوتر';
  }
  
  return 'الکترونیک';
}

/**
 * پارس کردن محتوای تولید‌شده
 */
function parseContent(content, productName) {
  try {
    // تلاش برای استخراج JSON از محتوا
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        lead: parsed.lead || '',
        content: parsed.content || content,
        seoTitle: parsed.seoTitle || `${productName} - خرید`,
        seoDescription: parsed.seoDescription || `خرید ${productName} با بهترین قیمت و کیفیت`
      };
    }

    // اگر JSON پیدا نشد، محتوا را به صورت دستی پارس کن
    return {
      lead: extractLead(content),
      content: content,
      seoTitle: `${productName} - خرید`,
      seoDescription: `خرید ${productName} با بهترین قیمت و کیفیت. ارسال سریع و گارانتی معتبر.`
    };

  } catch (error) {
    console.warn('[AIContent] خطا در پارس JSON، استفاده از محتوای خام');
    return {
      lead: extractLead(content),
      content: content,
      seoTitle: `${productName} - خرید`,
      seoDescription: `خرید ${productName} با بهترین قیمت و کیفیت`
    };
  }
}

/**
 * استخراج Lead از محتوا
 */
function extractLead(content) {
  const paragraphs = content.split('\n\n').filter(p => p.trim());
  return paragraphs.slice(0, 2).join('\n\n');
}

