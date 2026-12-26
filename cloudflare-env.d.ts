declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    ORS_API_KEY?: string;
    OSRM_ROUTE_URL?: string;
    VALHALLA_ROUTE_URL?: string;
    RENAULT_TOKEN_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
