// Limits shared by the import action and next.config.ts (which cannot load the money rules).

/**
 * The largest export file the import accepts: about ten years of entries. Vercel refuses a request
 * over 4.5 MB before the app sees it, so the app's own limit is lower (MON-135).
 */
export const IMPORT_MAX_BYTES = 4_400_000

/** The largest server action request: the file with the form around it. */
export const ACTION_MAX_BYTES = 4_500_000

/** The largest picture file the server looks at (ADR 0013); browsers send far smaller ones. */
export const PICTURE_INPUT_MAX_BYTES = 1024 * 1024
