/* =====================================================
   FILE: auth-ui.js
   PURPOSE: Verify Neon sessions and update shared navigation.
   ===================================================== */

const AUTH_UI_PENDING_SIGNUP_KEY = "mathworld_pending_signup";

async function loadVerifiedUser() {
  if (typeof db === "undefined") return null;

  const { data: sessionData, error: sessionError } = await db.auth.getSession();
  if (sessionError || !sessionData?.session) return null;

  const { data, error } = await db.auth.getUser();
  if (error || !data?.user) {
    await db.auth.signOut();
    return null;
  }

  const user = data.user;
  let { data: profile, error: profileError } = await db
    .from("profiles")
    .select("username, role")
    .eq("id", user.id)
    .maybeSingle();

  // A new Neon account gets its MathWorld profile after email verification.
  // Keep the pending username only on this browser until profile creation succeeds.
  if (!profile && !profileError) {
    let pending = null;
    try {
      pending = JSON.parse(localStorage.getItem(AUTH_UI_PENDING_SIGNUP_KEY) || "null");
    } catch {
      pending = null;
    }

    const pendingMatchesUser =
      pending?.email?.toLowerCase() === user.email?.toLowerCase();
    const usernameToCreate = pendingMatchesUser ? pending.username : user.name;

    // The signup stores the chosen username as Neon Auth's display name too,
    // so profile creation can still finish if email verification happened
    // in another tab or on another device.
    if (/^[A-Za-z0-9_]{3,30}$/.test(usernameToCreate || "")) {
      const { error: createError } = await db.rpc("create_my_profile", {
        chosen_username: usernameToCreate
      });

      if (!createError) {
        if (pendingMatchesUser) {
          localStorage.removeItem(AUTH_UI_PENDING_SIGNUP_KEY);
        }
        const result = await db
          .from("profiles")
          .select("username, role")
          .eq("id", user.id)
          .maybeSingle();
        profile = result.data;
        profileError = result.error;
      } else {
        console.error("Could not create MathWorld profile:", createError);
      }
    }
  }

  if (profileError || !profile) {
    console.error("MathWorld profile is unavailable:", profileError);
    await db.auth.signOut();
    return null;
  }

  user.username = profile.username;
  user.role = profile.role;
  return user;
}

// Do not cache the result: authentication can change while a page is
// open (for example, the login page first checks an anonymous session and
// then the user signs in). A cached null would incorrectly survive login.
function getVerifiedUser() {
  return loadVerifiedUser();
}

// Update the shared navigation for signed-in users.
(async function () {
  if (typeof db === "undefined") return;

  const loginLink = document.getElementById("loginLink");
  const signupLink = document.getElementById("signupLink");
  const accountLink = document.getElementById("accountLink");
  const logoutButton = document.getElementById("logoutButton");

  if (!loginLink || !signupLink || !accountLink || !logoutButton) return;

  const user = await getVerifiedUser();
  if (!user) return;

  loginLink.hidden = true;
  signupLink.hidden = true;
  accountLink.hidden = false;
  logoutButton.hidden = false;

  logoutButton.addEventListener("click", async () => {
    await db.auth.signOut();
    window.location.href = "index.html";
  });
})();
