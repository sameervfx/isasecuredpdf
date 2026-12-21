/**
 * Compile-time Enterprise Offline Desktop flag.
 * Enabled via `VITE_ENTERPRISE_OFFLINE=true` when building hardened air-gapped
 * desktop installers. Vite statically replaces `import.meta.env.VITE_ENTERPRISE_OFFLINE`
 * so disabled cloud modules (ISA Sign relay, checkout modals, external QR, analytics)
 * are dead-code-eliminated from the production Enterprise bundle.
 */
export const IS_ENTERPRISE_OFFLINE: boolean =
  import.meta.env.VITE_ENTERPRISE_OFFLINE === 'true';

/**
 * Compile-time Apple iOS App Store flag.
 * Enabled via `VITE_IOS_APPSTORE=true` in iOS App Store CI builds so Vite
 * statically dead-code-eliminates all web-only external payment checkout modules
 * and URL unlock hooks from the compiled iOS binary (App Store Guideline 2.5.19).
 */
export const IS_IOS_APPSTORE: boolean =
  import.meta.env.VITE_IOS_APPSTORE === 'true';
