import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      // No email verification: a new account is signed in immediately.
      // Deliberately weak: 6 characters is enough for a private app.
      validatePasswordRequirements: (password) => {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
      },
    }),
  ],
});
