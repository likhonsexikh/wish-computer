import fs from 'fs';
import path from 'path';

export interface AppConfig {
  model: string;
}

export function loadConfig(): AppConfig {
  const configPath = path.resolve(process.cwd(), 'opencode.json');
  if (fs.existsSync(configPath)) {
    try {
      const content = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(content);
    } catch (e) {
      console.error('Failed to parse opencode.json', e);
    }
  }
  return { model: 'manus/forge' }; // Default
}
