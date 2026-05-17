import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { safeStorage } from "electron";

interface SecretFile {
  apiKey?: string;
  encoding: "electron-safe-storage";
}

export class SecureStore {
  constructor(private readonly filePath: string) {}

  saveApiKey(apiKey: string): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const encrypted = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(apiKey).toString("base64")
      : Buffer.from(apiKey, "utf8").toString("base64");
    const payload: SecretFile = { apiKey: encrypted, encoding: "electron-safe-storage" };
    writeFileSync(this.filePath, JSON.stringify(payload, null, 2), "utf8");
  }

  loadApiKey(): string {
    if (!existsSync(this.filePath)) {
      return "";
    }

    const payload = JSON.parse(readFileSync(this.filePath, "utf8")) as SecretFile;
    if (!payload.apiKey) {
      return "";
    }

    const buffer = Buffer.from(payload.apiKey, "base64");
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buffer) : buffer.toString("utf8");
  }
}

