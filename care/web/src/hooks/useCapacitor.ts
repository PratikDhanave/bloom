import { useCallback, useEffect, useState } from 'react';

// Type definitions for Capacitor plugins
interface CapacitorCamera {
  getPhoto: (options: CameraOptions) => Promise<CameraPhoto>;
  requestPermissions: () => Promise<PermissionStatus>;
}

interface CameraOptions {
  quality?: number;
  allowEditing?: boolean;
  resultType?: 'uri' | 'base64' | 'dataUrl';
  source?: 'camera' | 'photos' | 'prompt';
  saveToGallery?: boolean;
  width?: number;
  height?: number;
  correctOrientation?: boolean;
}

interface CameraPhoto {
  path?: string;
  webPath?: string;
  dataUrl?: string;
  base64String?: string;
  format?: string;
  saved?: boolean;
  exif?: Record<string, unknown>;
}

interface CapacitorHaptics {
  impact: (options: ImpactOptions) => Promise<void>;
  notification: (options: NotificationOptions) => Promise<void>;
  vibrate: () => Promise<void>;
}

interface ImpactOptions {
  style: 'light' | 'medium' | 'heavy';
}

interface NotificationOptions {
  type: 'success' | 'warning' | 'error';
}

interface CapacitorFilesystem {
  writeFile: (options: WriteFileOptions) => Promise<WriteFileResult>;
  readFile: (options: ReadFileOptions) => Promise<ReadFileResult>;
  deleteFile: (options: DeleteFileOptions) => Promise<void>;
  mkdir: (options: MkdirOptions) => Promise<void>;
  rmdir: (options: RmdirOptions) => Promise<void>;
  readdir: (options: ReaddirOptions) => Promise<ReaddirResult>;
  getUri: (options: GetUriOptions) => Promise<GetUriResult>;
  stat: (options: StatOptions) => Promise<StatResult>;
}

interface WriteFileOptions {
  path: string;
  data: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
  encoding?: 'utf8' | 'ascii' | 'utf16le';
  recursive?: boolean;
}

interface WriteFileResult {
  uri: string;
}

interface ReadFileOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
  encoding?: 'utf8' | 'ascii' | 'utf16le';
}

interface ReadFileResult {
  data: string;
}

interface DeleteFileOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
}

interface MkdirOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
  recursive?: boolean;
}

interface RmdirOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
  recursive?: boolean;
}

interface ReaddirOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
}

interface ReaddirResult {
  files: string[];
}

interface GetUriOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
}

interface GetUriResult {
  uri: string;
}

interface StatOptions {
  path: string;
  directory?: 'DOCUMENTS' | 'DATA' | 'CACHE' | 'EXTERNAL' | 'EXTERNAL_STORAGE';
}

interface StatResult {
  type: 'file' | 'directory';
  size: number;
  ctime: number;
  mtime: number;
  uri: string;
}

interface PermissionStatus {
  camera: string;
  photos: string;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform: () => boolean;
      getPlatform: () => 'ios' | 'android' | 'web';
      Plugins: {
        Camera?: CapacitorCamera;
        Haptics?: CapacitorHaptics;
        Filesystem?: CapacitorFilesystem;
      };
    };
  }
}

/**
 * Hook to check if running on native platform (iOS/Android)
 */
export function useIsNative(): boolean {
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Capacitor) {
      setIsNative(window.Capacitor.isNativePlatform());
    }
  }, []);

  return isNative;
}

/**
 * Hook to get current platform
 */
export function usePlatform(): 'ios' | 'android' | 'web' {
  const [platform, setPlatform] = useState<'ios' | 'android' | 'web'>('web');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Capacitor) {
      setPlatform(window.Capacitor.getPlatform());
    }
  }, []);

  return platform;
}

/**
 * Camera hook for taking/selecting photos
 */
export function useCamera() {
  const isNative = useIsNative();

  const takePhoto = useCallback(async (options?: Partial<CameraOptions>): Promise<string | null> => {
    if (!isNative || !window.Capacitor?.Plugins?.Camera) {
      // Web fallback - use file input
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          } else {
            resolve(null);
          }
        };
        input.click();
      });
    }

    try {
      const photo = await window.Capacitor.Plugins.Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: 'dataUrl',
        source: 'camera',
        ...options,
      });
      return photo.dataUrl || null;
    } catch (err) {
      console.error('Camera error:', err);
      return null;
    }
  }, [isNative]);

  const pickPhoto = useCallback(async (options?: Partial<CameraOptions>): Promise<string | null> => {
    if (!isNative || !window.Capacitor?.Plugins?.Camera) {
      // Web fallback
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          } else {
            resolve(null);
          }
        };
        input.click();
      });
    }

    try {
      const photo = await window.Capacitor.Plugins.Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: 'dataUrl',
        source: 'photos',
        ...options,
      });
      return photo.dataUrl || null;
    } catch (err) {
      console.error('Photo picker error:', err);
      return null;
    }
  }, [isNative]);

  const requestPermissions = useCallback(async (): Promise<PermissionStatus | null> => {
    if (!isNative || !window.Capacitor?.Plugins?.Camera) return null;
    try {
      return await window.Capacitor.Plugins.Camera.requestPermissions();
    } catch (err) {
      console.error('Camera permission error:', err);
      return null;
    }
  }, [isNative]);

  return { takePhoto, pickPhoto, requestPermissions, isNative };
}

/**
 * Haptics hook for vibration feedback
 */
export function useHaptics() {
  const isNative = useIsNative();

  const impact = useCallback(async (style: 'light' | 'medium' | 'heavy' = 'medium') => {
    if (!isNative || !window.Capacitor?.Plugins?.Haptics) {
      // Web fallback - use Vibration API if available
      if ('vibrate' in navigator) {
        const patterns = { light: 10, medium: 20, heavy: 30 };
        navigator.vibrate(patterns[style]);
      }
      return;
    }

    try {
      await window.Capacitor.Plugins.Haptics.impact({ style });
    } catch (err) {
      console.error('Haptics error:', err);
    }
  }, [isNative]);

  const notification = useCallback(async (type: 'success' | 'warning' | 'error') => {
    if (!isNative || !window.Capacitor?.Plugins?.Haptics) return;

    try {
      await window.Capacitor.Plugins.Haptics.notification({ type });
    } catch (err) {
      console.error('Haptics notification error:', err);
    }
  }, [isNative]);

  const vibrate = useCallback(async () => {
    if (!isNative || !window.Capacitor?.Plugins?.Haptics) {
      if ('vibrate' in navigator) {
        navigator.vibrate(50);
      }
      return;
    }

    try {
      await window.Capacitor.Plugins.Haptics.vibrate();
    } catch (err) {
      console.error('Haptics vibrate error:', err);
    }
  }, [isNative]);

  return { impact, notification, vibrate, isNative };
}

/**
 * Filesystem hook for native file operations
 */
export function useFilesystem() {
  const isNative = useIsNative();

  const writeFile = useCallback(async (
    path: string,
    data: string,
    directory: WriteFileOptions['directory'] = 'DOCUMENTS'
  ): Promise<string | null> => {
    if (!isNative || !window.Capacitor?.Plugins?.Filesystem) {
      // Web fallback - use localStorage or download
      console.warn('Filesystem write not available on web');
      return null;
    }

    try {
      const result = await window.Capacitor.Plugins.Filesystem.writeFile({
        path,
        data,
        directory,
        recursive: true,
      });
      return result.uri;
    } catch (err) {
      console.error('Filesystem write error:', err);
      return null;
    }
  }, [isNative]);

  const readFile = useCallback(async (
    path: string,
    directory: ReadFileOptions['directory'] = 'DOCUMENTS'
  ): Promise<string | null> => {
    if (!isNative || !window.Capacitor?.Plugins?.Filesystem) {
      console.warn('Filesystem read not available on web');
      return null;
    }

    try {
      const result = await window.Capacitor.Plugins.Filesystem.readFile({
        path,
        directory,
      });
      return result.data;
    } catch (err) {
      console.error('Filesystem read error:', err);
      return null;
    }
  }, [isNative]);

  const deleteFile = useCallback(async (
    path: string,
    directory: DeleteFileOptions['directory'] = 'DOCUMENTS'
  ): Promise<boolean> => {
    if (!isNative || !window.Capacitor?.Plugins?.Filesystem) return false;

    try {
      await window.Capacitor.Plugins.Filesystem.deleteFile({ path, directory });
      return true;
    } catch (err) {
      console.error('Filesystem delete error:', err);
      return false;
    }
  }, [isNative]);

  return { writeFile, readFile, deleteFile, isNative };
}