/**
 * Stores the API key in Zotero's login manager (encrypted with the OS key
 * store / primary password when set) instead of plain prefs.
 */
const ORIGIN = "chrome://zoterobse";
const REALM = "ZoteroBSE Anthropic API key";
const USER = "anthropic";

async function find(): Promise<any | undefined> {
  const logins = await Services.logins.searchLoginsAsync({ origin: ORIGIN, httpRealm: REALM });
  return logins.find((l: any) => l.username === USER);
}

export async function getApiKey(): Promise<string> {
  return (await find())?.password ?? "";
}

export async function setApiKey(key: string): Promise<void> {
  const existing = await find();
  if (existing) Services.logins.removeLogin(existing);
  key = key.trim();
  if (!key) return;
  const LoginInfo = Components.Constructor("@mozilla.org/login-manager/loginInfo;1", Components.interfaces.nsILoginInfo, "init");
  const info = new LoginInfo(ORIGIN, null, REALM, USER, key, "", "");
  await Services.logins.addLoginAsync(info);
}
