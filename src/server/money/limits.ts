// Limits shared by the import action and next.config.ts (which cannot load the money rules).

/** The largest export file the import accepts: about ten years of entries. */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024

/** The largest picture file the server looks at (ADR 0013); browsers send far smaller ones. */
export const PICTURE_INPUT_MAX_BYTES = 1024 * 1024
