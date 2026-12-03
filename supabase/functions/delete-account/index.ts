// delete-account — runs on SUPABASE'S SERVERS, not on the phone.
//
// The phone is not allowed to delete an account (that needs the secret
// "service role" key). So the app asks this function to do it.
//
// The database is already set up with ON DELETE CASCADE, which means:
// when this account is deleted, the profile and products rows
// attached to it are erased automatically.

import { createClient } from "@supabase/supabase-js";

Deno.serve(async (req) => {
  // The app always sends the logged-in user's token in this header.
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Missing token" }, 401);
  }

  // 1) Find out WHO is calling — show the badge to Supabase.
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return json({ error: "Not logged in" }, 401);
  }

  // 2) Logged in. Now grab the "master key" connection and delete
  //    exactly this one person. Their profile + products disappear
  //    automatically (ON DELETE CASCADE).
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { error } = await admin.auth.admin.deleteUser(user.id);

  if (error) {
    return json({ error: error.message }, 500);
  }

  // 3) All done.
  return json({ success: true });
});

// Tiny helper: wraps an answer in JSON (the standard format apps use).
function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}