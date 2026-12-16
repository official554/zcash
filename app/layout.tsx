import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title:"Zcash · Fleet administration",description:"Manage virtual fleet accounts and requests.",
 robots:{index:false,follow:false},icons:{icon:"/icons/blue-tile-32.png"}
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>
}
