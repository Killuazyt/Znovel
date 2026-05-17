import type { ZnovelApi } from "../preload/index.js";

declare global {
  interface Window {
    znovel: ZnovelApi;
  }
}

export {};

