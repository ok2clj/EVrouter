declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    RENAULT_TOKEN_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
