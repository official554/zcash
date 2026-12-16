declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
declare module "*.html?raw" { const html:string; export default html; }
declare namespace Cloudflare {
 interface Env { FLEET_OWNER_EMAIL?:string; FLEET_PUSH_JWK?:string; }
}
