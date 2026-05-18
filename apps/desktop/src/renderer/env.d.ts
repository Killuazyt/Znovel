import type { ZnovelApi } from "./api-types.js";

declare global {
  interface Window {
    znovel?: ZnovelApi;
  }
}

export {};
