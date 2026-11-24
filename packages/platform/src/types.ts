export interface PlatformFile {
  name: string;
  data: Uint8Array;
  mimeType?: string;
}

export interface PlatformAdapter {
  readonly platform: 'web' | 'desktop';
  saveFile(filename: string, data: Uint8Array, mimeType: string): Promise<boolean>;
  openFile(accept: string): Promise<PlatformFile | null>;
  readClipboardText(): Promise<string>;
  writeClipboardText(text: string): Promise<void>;
}
