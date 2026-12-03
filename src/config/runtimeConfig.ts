/**
 * Compile-time Enterprise Offline Desktop flag.
 * Enabled via `VITE_ENTERPRISE_OFFLINE=true` when building hardened air-gapped
 * desktop installers. Vite statically replaces `import.meta.env.VITE_ENTERPRISE_OFFLINE`
 * so disabled cloud modules (ISA Sign relay, checkout modals, external QR, analytics)
 * are dead-code-eliminated from the production Enterprise bundle.
 */
export const IS_ENTERPRISE_OFFLINE: boolean =
  import.meta.env.VITE_ENTERPRISE_OFFLINE === 'true';
