import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOG_DIR = path.join(__dirname, '../../logs');

/**
 * لاگ با ذخیره در فایل
 */
export async function log(level, module, message, error = null) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${level}] [${module}] ${message}`;
  
  console.log(logMessage);
  
  if (error) {
    console.error(error);
  }

  // ذخیره در فایل
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    const logFile = path.join(LOG_DIR, `${level.toLowerCase()}.log`);
    await fs.appendFile(logFile, `${logMessage}\n${error ? error.stack : ''}\n\n`);
  } catch (err) {
    console.error('خطا در نوشتن لاگ:', err.message);
  }
}

export const logger = {
  info: (module, message) => log('INFO', module, message),
  error: (module, message, err) => log('ERROR', module, message, err),
  warn: (module, message) => log('WARN', module, message)
};

