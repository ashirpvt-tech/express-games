import "server-only";
import { createMemoryStore } from "./memoryStore";
import { createSupabaseStore } from "./supabaseStore";

export * from "./types";
import type { Store } from "./types";
import { StoreError } from "./types";

let store: Store | null = null;

export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (url && key) {
    store = createSupabaseStore(url, key);
  } else if (process.env.NODE_ENV !== "production" || process.env.ALLOW_MEMORY_STORE === "1") {
    console.warn("[store] Supabase not configured: using in-memory store (scores are lost on restart)");
    store = createMemoryStore();
  } else {
    throw new StoreError("not_configured");
  }
  return store;
}
