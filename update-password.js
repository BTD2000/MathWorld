/* =====================================================
   FILE: update-password.js
   PURPOSE: Explain password-change support in the Neon preview.
   ===================================================== */

const updatePasswordForm = document.getElementById("updatePasswordForm");
const updatePasswordMessage = document.getElementById("updatePasswordMessage");

if (updatePasswordForm) updatePasswordForm.hidden = true;

if (updatePasswordMessage) {
  updatePasswordMessage.textContent =
    "Password reset is not implemented in this Neon migration preview yet. The old Supabase updateUser() password flow is not supported by Neon Managed Auth.";
}
