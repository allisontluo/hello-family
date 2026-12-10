import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { timingSafeEqual } from "node:crypto";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const settings = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, settings);
const webOrigin = "https://allisontluo.github.io";
const cors = {
  "Access-Control-Allow-Origin": webOrigin,
  "Access-Control-Allow-Headers": "apikey, authorization, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function response(body: object, status = 200) {
  return Response.json(body, { status, headers: cors });
}

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return response({}, 405);

  try {
    if (Number(request.headers.get("content-length")) > 4096) return response({}, 413);
    const raw = await request.text();
    if (raw.length > 4096) return response({}, 413);
    const { action, username: inputName, password, recoveryCode } = JSON.parse(raw);
    if (!["create", "signin", "recover"].includes(action) || typeof inputName !== "string" || typeof password !== "string") {
      return response({ message: "Check the information you entered." }, 400);
    }
    const username = inputName.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) return response({ message: "Use 3 to 24 letters, numbers, or underscores for your username." }, 400);
    const passwordLength = new TextEncoder().encode(password).length;
    if (passwordLength > 72 || passwordLength < (action === "signin" ? 1 : 12)) {
      return response({ message: "Use a password with at least 12 characters and at most 72 bytes." }, 400);
    }
    const limit = await admin.rpc("limit_username_request", { p_action: action });
    if (limit.error) return response({ message: "Account service is temporarily unavailable." }, 503);
    if (!limit.data) return response({ message: "Too many attempts. Try again in a few minutes." }, 429);

    if (action === "create") {
      const code = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
      const { data: existing, error: lookupError } = await admin.rpc("username_login_address", { p_username: username });
      if (lookupError) return response({ message: "Account service is temporarily unavailable." }, 503);
      if (existing) return response({ message: "That username is taken. Choose another." }, 409);
      const { error } = await admin.auth.admin.createUser({
        email: `${crypto.randomUUID()}@accounts.phoneatyourpace.invalid`,
        email_confirm: true,
        password,
        app_metadata: { pace_username: username, pace_recovery: await digest(code) },
      });
      if (error) return response({ message: "Could not create the account. Check your password or try another username." }, 400);
      return response({ recoveryCode: code });
    }

    const { data: account, error: lookupError } = await admin.rpc("username_login_address", { p_username: username });
    if (lookupError) return response({ message: "Account service is temporarily unavailable." }, 503);

    const email = account?.email;
    if (action === "recover") {
      const fail = () => response({ message: "Check your username and recovery code." }, 400);
      const code = typeof recoveryCode === "string" ? recoveryCode.trim() : "";
      if (!email || !/^[a-f0-9]{64}$/.test(code)) return fail();
      const { data, error } = await admin.auth.admin.getUserById(account.id);
      const hash = data?.user?.app_metadata.pace_recovery;
      const encode = new TextEncoder();
      if (error || typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) return fail();
      if (!timingSafeEqual(encode.encode(await digest(code)), encode.encode(hash))) return fail();
      const update = await admin.auth.admin.updateUserById(account.id, { password });
      if (update.error) return response({ message: "Could not reset the password. Try a different password." }, 400);
      return response({ reset: true });
    }

    const login = createClient(url, anonKey, settings);
    const { data, error } = await login.auth.signInWithPassword({
      email: email ?? "missing@accounts.phoneatyourpace.invalid",
      password,
    });
    if (error || !data.session || !email) {
      return response({ message: "Check your username and password, or reset your password with your recovery code." }, 401);
    }
    return response({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch {
    return response({ message: "Account service is temporarily unavailable. Try again." }, 503);
  }
});
