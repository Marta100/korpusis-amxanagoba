/** Controls one-click demo logins and simulated online payments. Set DEMO_MODE=false for real use. */
export const isDemoMode = () => process.env.DEMO_MODE !== "false";

/**
 * A deployment with no database: temporary data from data.json and demo logins only.
 * Setting MONGODB_URI ends this mode, and JWT_SECRET is then required.
 */
export const isDemoOnly = () => process.env.NODE_ENV === "production" && !process.env.MONGODB_URI && isDemoMode();
