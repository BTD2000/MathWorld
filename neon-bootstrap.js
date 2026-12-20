/*
 * MathWorld Neon test client.
 * This branch uses the isolated Neon "mathworld-test" branch.
 * The Supabase-compatible Neon SDK keeps the existing .from() / .rpc() query API.
 */
const SDK_URL = "https://esm.sh/@neon/neon-js@0.10.3/supabase?bundle";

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

  // allowAnonymous enables public read policies through Neon's anonymous JWT.
  window.db = createClient({
    auth: {
      url: NEON_AUTH_URL,
      allowAnonymous: true
    },
    dataApi: {
      url: NEON_DATA_API_URL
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
