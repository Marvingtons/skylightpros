import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

// Every page is prerendered at build time and nothing revalidates (no ISR, no revalidatePath), so the
// prerendered HTML/RSC is read straight from Workers static assets: no R2 bucket or KV namespace.
// If a page ever needs revalidation, switch to the R2 incremental cache (see opennext.js.org/cloudflare/caching).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
