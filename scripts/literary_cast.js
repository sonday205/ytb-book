/**
 * ytb-book v4 — Backward-Compatible Wrapper (`literary_cast.js`)
 *
 * Re-exports the data-driven `actor_engine.js` API so HTML chapters importing
 * `./literary_cast.js` keep working.
 *
 * IMPORTANT: this skill ships NO book-specific characters. Every project defines
 * its own cast in `<project>/cast.json` and must call `registerCast(castJson)`
 * once at chapter init — unknown role ids log a console warning and fall back
 * to `scholar_host`.
 */
export {
  MOOD_PRESETS,
  POSE_PRESETS,
  LIGHTING_PRESETS,
  BASE_ARCHETYPES,
  registerRole,
  registerCast,
  getRole,
  hasRole,
  listRoles,
  blendMood,
  computeNaturalBlink,
  drawLiteraryActor,
  drawCharacterIntroCard,
  drawSupportingEnsemble,
} from "./actor_engine.js";
