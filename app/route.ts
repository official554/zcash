import shell from "../fleet.html?raw";
export const dynamic = "force-dynamic";
export function GET(){
 return new Response(shell,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","Content-Security-Policy":"object-src 'none'; base-uri 'none'; form-action 'self'"}})
}
