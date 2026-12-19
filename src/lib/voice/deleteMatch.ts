export {
  groupSpansIntoLines,
  findDeleteMatches,
  resolveDeleteDecision,
  normalizeForMatch,
  scoreContentMatch,
  localizeLineMatch,
  DELETE_MATCH_MIN_SCORE,
  DELETE_MATCH_STRONG,
  DELETE_MATCH_NEAR,
} from '@winlinaung/pdf-toolkit/core';
export type {
  TextSpanLike,
  MatchBox,
  PlacedTextInput,
  OriginalLine,
  DeleteMatchKind,
  DeleteCandidate,
  DeleteDecision,
} from '@winlinaung/pdf-toolkit/core';
