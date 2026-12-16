import {requireChatGPTUser} from "../chatgpt-auth";
import {env} from "cloudflare:workers";
import {isOwner} from "../../server/access.mjs";
import Dashboard from "./Dashboard";
export const dynamic='force-dynamic';
export default async function AdminPage(){
 const identity=await requireChatGPTUser('/admin');
 if(!await isOwner(identity,env))return <main className="denied"><h1>Admin access required</h1><p>This area is reserved for the site owner.</p><a href="/">Return to the fleet</a> · <a href="/signout-with-chatgpt?return_to=%2Fadmin" target="_top">Switch accounts</a></main>
 return <Dashboard/>;
}
