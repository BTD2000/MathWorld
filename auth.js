/* =====================================================
   FILE: auth.js
   PURPOSE: Handle Neon email sign-up, OTP verification, and login.
   ===================================================== */

const mode = document.body.dataset.mode;
const authForm = document.getElementById("authForm");
const message = document.getElementById("message");
const forgotPasswordButton = document.getElementById("forgotPasswordButton");
const verificationSection = document.getElementById("verificationSection");
const verificationCode = document.getElementById("verificationCode");
const verifyEmailButton = document.getElementById("verifyEmailButton");

const PENDING_SIGNUP_KEY = "mathworld_pending_signup";

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", Boolean(isError));
}

function getPendingSignup() {
  try {
    return JSON.parse(localStorage.getItem(PENDING_SIGNUP_KEY) || "null");
  } catch {
    return null;
  }
}

async function createProfile(username) {
  const { error } = await db.rpc("create_my_profile", {
    chosen_username: username
  });

  if (error) {
    if (error.code === "23505") {
      throw new Error("That username is already taken. Please choose another one.");
    }
    throw error;
  }
}

// Password reset is temporarily disabled in this migration preview.
// Neon Managed Auth does not support the old Supabase updateUser password flow.
if (forgotPasswordButton) {
  forgotPasswordButton.addEventListener("click", () => {
    showMessage(
      "Password recovery is not available in this Neon test preview yet. Please use an account whose password you know.",
      true
    );
  });
}

// Already logged in? Go to the home page.
(async function () {
  try {
    const user = await getVerifiedUser();
    if (user) window.location.replace("index.html");
  } catch (error) {
    console.error("Session check failed:", error);
  }
})();

async function handleSignup(email, password) {
  const username = document.getElementById("username").value.trim();
  const confirmation = document.getElementById("confirmPassword").value;

  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    showMessage("Use 3 to 30 letters, numbers or underscores for your username.", true);
    return;
  }

  if (password !== confirmation) {
    showMessage("The two passwords do not match.", true);
    return;
  }

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: { username }
    }
  });

  if (error) {
    showMessage(error.message, true);
    return;
  }

  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    showMessage("This email is already registered. Try logging in instead.", true);
    return;
  }

  localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify({ email, username }));

  if (data.session) {
    try {
      await createProfile(username);
      localStorage.removeItem(PENDING_SIGNUP_KEY);
      window.location.replace("index.html");
    } catch (profileError) {
      showMessage(profileError.message || "Your account was created, but its profile could not be created.", true);
    }
    return;
  }

  authForm.hidden = true;
  if (verificationSection) verificationSection.hidden = false;
  showMessage("A verification code has been sent to your email. Enter it below to finish creating your account.");
}

if (verifyEmailButton) {
  verifyEmailButton.addEventListener("click", async () => {
    const pending = getPendingSignup();
    const token = verificationCode?.value.trim();

    if (!pending?.email || !pending?.username) {
      showMessage("Signup details were not found. Please start again.", true);
      return;
    }
    if (!token) {
      showMessage("Enter the verification code from your email.", true);
      verificationCode?.focus();
      return;
    }

    verifyEmailButton.disabled = true;
    try {
      // Verification may already have succeeded in another tab or on an
      // earlier click. Neon OTPs are single-use, so check for the matching
      // authenticated session before submitting the code again.
      const { data: existingUserData, error: sessionCheckError } = await db.auth.getUser();
      const existingEmail = existingUserData?.user?.email?.toLowerCase();
      const pendingEmail = pending.email.toLowerCase();

      if (sessionCheckError) {
        throw sessionCheckError;
      }

      if (existingEmail !== pendingEmail) {
        const { error } = await db.auth.verifyOtp({
          email: pending.email,
          token,
          type: "signup"
        });

        // Verification can complete between the session check and the OTP
        // request (for example, in another tab). Accept the result only if
        // Neon now reports a session for this exact pending email.
        if (error) {
          const { data: userData, error: userError } = await db.auth.getUser();
          const signedInEmail = userData?.user?.email?.toLowerCase();
          if (userError || signedInEmail !== pendingEmail) {
            throw error;
          }
        }
      }

      await createProfile(pending.username);
      localStorage.removeItem(PENDING_SIGNUP_KEY);
      window.location.replace("index.html");
    } catch (error) {
      console.error("Email verification failed:", error);
      showMessage(error.message || "Could not verify the code. Check it and try again.", true);
    } finally {
      verifyEmailButton.disabled = false;
    }
  });
}

async function handleLogin(email, password) {
  if (!email.includes("@")) {
    showMessage("Please log in with your email address. Username login is not available in this migration preview.", true);
    return;
  }

  const { error } = await db.auth.signInWithPassword({ email, password });

  if (error) {
    showMessage(
      error.message.toLowerCase().includes("email not verified") ||
      error.message.toLowerCase().includes("email not confirmed")
        ? "Please verify your email address first."
        : "Invalid email or password.",
      true
    );
    return;
  }

  const user = await getVerifiedUser();
  if (!user) {
    showMessage("Your profile could not be loaded. Please contact the site administrator.", true);
    await db.auth.signOut();
    return;
  }

  window.location.replace("index.html");
}

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const submitButton = authForm.querySelector("button[type='submit']");

  submitButton.disabled = true;
  try {
    if (mode === "signup") await handleSignup(email, password);
    else await handleLogin(email, password);
  } catch (error) {
    console.error("Authentication error:", error);
    showMessage(error.message || "Something went wrong. Please try again.", true);
  } finally {
    submitButton.disabled = false;
  }
});
