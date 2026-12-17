import { redirect } from "next/navigation";
import { getCurrentUserWithProfile } from "@/lib/auth";
import { safeDestination } from "@/lib/auth/redirect";

export async function GET(request:Request){
  const user=await getCurrentUserWithProfile();
  if(!user)redirect("/auth/error?reason=session_missing");
  const dest=safeDestination(new URL(request.url).searchParams.get("next"),user.profile.role==="ADMIN"?"/admin":"/account");
  redirect(dest.startsWith("/admin")&&user.profile.role!=="ADMIN"?"/account":dest);
}
