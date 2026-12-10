export const WORMHOLE_TOKEN_BRIDGE_PROGRAM =
  "wormDTUJ6AWPNvk59vGQbDvGJmqbDTdgWgAqcLBCgUb";
export const SPL_TOKEN_PROGRAM =
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM =
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const SYSTEM_PROGRAM = "11111111111111111111111111111111";
export const SQUADS_V3_PROGRAM =
  "SMPLecH534NA9acpos4G6x7uf3LWbCAwZQE9e8ZekMu";
export const SQUADS_V4_PROGRAM =
  "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf";

export const KNOWN_PROGRAMS: Readonly<Record<string, string>> = {
  [WORMHOLE_TOKEN_BRIDGE_PROGRAM]: "Wormhole Token Bridge",
  [SPL_TOKEN_PROGRAM]: "SPL Token",
  [TOKEN_2022_PROGRAM]: "Token-2022",
  [SYSTEM_PROGRAM]: "System Program (wallet)",
  [SQUADS_V3_PROGRAM]: "Squads v3 multisig",
  [SQUADS_V4_PROGRAM]: "Squads v4 multisig",
};

export function getKnownProgramLabel(programId: string | null): string | null {
  if (!programId) return null;
  return KNOWN_PROGRAMS[programId] ?? null;
}
