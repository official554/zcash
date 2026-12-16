import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../chatgpt-auth";
import {fleetAPI} from "../../../server/fleet.mjs";
export const dynamic="force-dynamic";
export async function GET(request:Request){return fleetAPI(request,env,await getChatGPTUser());}
export const POST=GET;
