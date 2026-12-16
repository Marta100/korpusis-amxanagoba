/** Controls one-click demo logins and simulated online payments. Set DEMO_MODE=false for real use. */
export const isDemoMode = () => process.env.DEMO_MODE !== "false";
