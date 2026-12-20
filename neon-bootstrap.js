/*
 * MathWorld Neon test client.
 * This branch uses the isolated Neon "mathworld-test" branch.
 * Database queries retain the existing .from() / .rpc() API.
 */
const SDK_URL = "https://esm.sh/@neon/neon-js@0.10.3?bundle";

const NEON_AUTH_URL =
  "https://ep-restless-breeze-billsjx2.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth";
const NEON_DATA_API_URL =
  "https://ep-restless-breeze-billsjx2.apirest.c-5.ap-southeast-1.aws.neon.tech/neondb/rest/v1";

function showStartupError(error) {
  console.error("MathWorld Neon startup error:", error);
  const notice = document.createElement("div");
  notice.className = "card";
  notice.setAttribute("role", "alert");
  notice.textContent =
    "MathWorld could not connect to the Neon test backend. Check your internet connection and reload the page.";
  (document.querySelector("main") || document.body).prepend(notice);
}

try {
  const { createClient } = await import(SDK_URL);

  const neonClient = createClient({
    auth: {
      url: NEON_AUTH_URL,
      allowAnonymous: true
    },
    dataApi: {
      url: NEON_DATA_API_URL
    }
  });

  const neonAuth = neonClient.auth;

  // Keep the existing page scripts on their familiar Supabase-style auth method
  // names while using Neon's native Better Auth client underneath.
  const authFacade = {
    async getSession() {
      const result = await neonAuth.getSession();
      return {
        data: { session: result.data?.session ?? null },
        error: result.error ?? null
      };
    },

    async getUser() {
      const result = await neonAuth.getSession();
      return {
        data: { user: result.data?.user ?? null },
        error: result.error ?? null
      };
    },

    async signUp({ email, password, options = {} }) {
      const result = await neonAuth.signUp.email({
        email,
        password,
        name: options.data?.username || options.data?.displayName || "MathWorld Member"
      });

      if (result.error) {
        return { data: { user: null, session: null }, error: result.error };
      }

      const sessionResult = await neonAuth.getSession();
      return {
        data: {
          user: result.data?.user ?? sessionResult.data?.user ?? null,
          session: sessionResult.data?.session ?? null
        },
        error: sessionResult.error ?? null
      };
    },

    async signInWithPassword({ email, password }) {
      const result = await neonAuth.signIn.email({ email, password });

      if (result.error) {
        return { data: { user: null, session: null }, error: result.error };
      }

      const sessionResult = await neonAuth.getSession();
      return {
        data: {
          user: sessionResult.data?.user ?? result.data?.user ?? null,
          session: sessionResult.data?.session ?? null
        },
        error: sessionResult.error ?? null
      };
    },

    async verifyOtp({ email, token, type }) {
      if (type !== "signup") {
        return {
          data: { user: null, session: null },
          error: new Error("Only signup email verification is enabled in this preview.")
        };
      }

      const result = await neonAuth.emailOtp.verifyEmail({
        email,
        otp: token
      });

      if (result.error) {
        return { data: { user: null, session: null }, error: result.error };
      }

      const sessionResult = await neonAuth.getSession();
      return {
        data: {
          user: sessionResult.data?.user ?? result.data?.user ?? null,
          session: sessionResult.data?.session ?? null
        },
        error: sessionResult.error ?? null
      };
    },

    signOut() {
      return neonAuth.signOut();
    }
  };

  window.db = new Proxy(neonClient, {
    get(target, property) {
      if (property === "auth") return authFacade;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    }
  });

  window.MathWorldBackend = Object.freeze({
    provider: "Neon",
    environment: "mathworld-test"
  });

  // Load the existing classic scripts only after the Neon client is ready.
  // This preserves their shared global scope and original order.
  const placeholders = Array.from(
    document.querySelectorAll('script[type="application/x-neon-script"][data-neon-src]')
  );

  for (const placeholder of placeholders) {
    const script = document.createElement("script");
    script.src = placeholder.dataset.neonSrc;
    script.async = false;

    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load " + script.src));
      document.head.appendChild(script);
    });

    placeholder.remove();
  }
} catch (error) {
  showStartupError(error);
}
