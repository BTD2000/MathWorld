/* Read-only security checks for the isolated MathWorld Neon test branch. */
document.addEventListener("DOMContentLoaded", async () => {
  const identity = document.getElementById("securityIdentity");
  const runButton = document.getElementById("runSecurityTests");
  const summary = document.getElementById("securitySummary");
  const results = document.getElementById("securityResults");
  let user = null;
  let profile = null;

  function addResult(name, status, detail) {
    const item = document.createElement("section");
    item.className = "security-test-item";
    const heading = document.createElement("h3");
    const marker = document.createElement("span");
    marker.className = "security-test-status " + status;
    marker.textContent = status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "INFO";
    heading.append(marker, document.createTextNode(name));
    const description = document.createElement("p");
    description.textContent = detail;
    item.append(heading, description);
    results.append(item);
  }

  try {
    const authResult = await db.auth.getUser();
    user = authResult.data?.user;
    if (authResult.error || !user) {
      identity.textContent = "You are not logged in. Please log in with a test member account first.";
      return;
    }

    const profileResult = await db.from("profiles")
      .select("id, username, role")
      .eq("id", user.id)
      .single();

    if (profileResult.error || !profileResult.data) {
      identity.textContent = "Could not load your profile. " + (profileResult.error?.message || "");
      return;
    }

    profile = profileResult.data;
    identity.textContent = "Signed in as " + profile.username + " (role: " + profile.role + ").";
    if (profile.role !== "member") {
      identity.textContent += " These checks are designed for a member account; use a member test account.";
      return;
    }
    runButton.disabled = false;
  } catch (error) {
    identity.textContent = "Setup failed: " + (error.message || String(error));
  }

  runButton.addEventListener("click", async () => {
    runButton.disabled = true;
    results.replaceChildren();
    summary.textContent = "Running read-only checks...";
    let passed = 0;
    let failed = 0;

    async function check(name, task, validate) {
      try {
        const result = await task();
        const outcome = validate(result);
        addResult(name, outcome.ok ? "pass" : "fail", outcome.detail);
        if (outcome.ok) passed++;
        else failed++;
      } catch (error) {
        addResult(name, "fail", error.message || String(error));
        failed++;
      }
    }

    await check(
      "Own profile is readable",
      () => db.from("profiles").select("id, username, role").eq("id", user.id).single(),
      result => ({ ok: !result.error && result.data?.id === user.id, detail: result.error?.message || "Your own profile is returned." })
    );

    await check(
      "Private solutions from other users are hidden",
      () => db.from("solutions").select("id, user_id").neq("user_id", user.id).eq("is_public", false).limit(10),
      result => ({ ok: !result.error && Array.isArray(result.data) && result.data.length === 0, detail: result.error?.message || (result.data?.length === 0 ? "No other user's private solutions were returned." : "Unexpected rows were returned: " + result.data.length) })
    );

    await check(
      "Other users' pending suggestions are hidden",
      () => db.from("problem_suggestions").select("id, suggested_by").neq("suggested_by", user.id).limit(10),
      result => ({ ok: !result.error && Array.isArray(result.data) && result.data.length === 0, detail: result.error?.message || (result.data?.length === 0 ? "No suggestions belonging to other users were returned." : "Unexpected rows were returned: " + result.data.length) })
    );

    await check(
      "Public problems are readable",
      () => db.from("problems").select("id").limit(1),
      result => ({ ok: !result.error && Array.isArray(result.data), detail: result.error?.message || "The public problems query completed." })
    );

    await check(
      "Public news is readable",
      () => db.from("news").select("id").limit(1),
      result => ({ ok: !result.error && Array.isArray(result.data), detail: result.error?.message || "The public news query completed." })
    );

    summary.textContent = passed + " passed, " + failed + " failed. These were read-only checks; no database rows were changed.";
    runButton.disabled = false;
  });
});