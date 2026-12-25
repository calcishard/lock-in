import { owner, json, secret } from "../../store";
import { childKey } from "../../childsmath";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await owner();
  return user ? json(await secret(childKey(user))) : json(null, 401);
}
