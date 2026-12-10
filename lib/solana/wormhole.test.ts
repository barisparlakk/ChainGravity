import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  decodeWormholeWrappedMeta,
  deriveWrappedMetaPda,
  matchesCoingeckoAddress,
} from "./wormhole";
import {
  WORMHOLE_TOKEN_BRIDGE_PROGRAM,
  getKnownProgramLabel,
} from "./known-programs";

describe("wormhole wrapped meta decode", () => {
  it("decodes verified SUSHI WrappedMeta bytes (chain 2, 0x6b3595...)", () => {
    const buf = Buffer.alloc(35);
    buf.writeUInt16LE(2, 0); // Ethereum
    Buffer.from("6b3595068778dd592e39a122f4f5a5cf09c90fe2", "hex").copy(buf, 14);
    buf.writeUInt8(18, 34);

    const decoded = decodeWormholeWrappedMeta(buf);
    assert.ok(decoded);
    assert.equal(decoded.originChainId, 2);
    assert.equal(decoded.originChainName, "Ethereum");
    assert.equal(decoded.originPlatform, "ethereum");
    assert.equal(
      decoded.originAddress,
      "0x6b3595068778dd592e39a122f4f5a5cf09c90fe2",
    );
    assert.equal(decoded.originalDecimals, 18);

    assert.equal(
      matchesCoingeckoAddress(decoded, {
        ethereum: {
          contract_address: "0x6B3595068778DD592e39A122f4f5a5cF09C90fE2",
        },
      }),
      true,
    );
    assert.equal(
      matchesCoingeckoAddress(decoded, {
        ethereum: {
          contract_address: "0x000000000000000000000000000000000000dead",
        },
      }),
      false,
    );
    assert.equal(matchesCoingeckoAddress(decoded, {}), null);
  });

  it("decodes verified BAT WrappedMeta bytes (chain 2, 0x0d8775...)", () => {
    const buf = Buffer.alloc(35);
    buf.writeUInt16LE(2, 0);
    Buffer.from("0d8775f648430679a709e98d2b0cb6250d2887ef", "hex").copy(buf, 14);
    buf.writeUInt8(18, 34);

    const decoded = decodeWormholeWrappedMeta(buf);
    assert.ok(decoded);
    assert.equal(
      decoded.originAddress,
      "0x0d8775f648430679a709e98d2b0cb6250d2887ef",
    );
  });

  it("handles unknown Wormhole chain ids with null name/platform and full 32-byte hex", () => {
    const buf = Buffer.alloc(35);
    buf.writeUInt16LE(999, 0);
    buf.fill(0xab, 2, 34);
    buf.writeUInt8(8, 34);

    const decoded = decodeWormholeWrappedMeta(buf);
    assert.ok(decoded);
    assert.equal(decoded.originChainId, 999);
    assert.equal(decoded.originChainName, null);
    assert.equal(decoded.originPlatform, null);
    assert.equal(decoded.originAddress, `0x${"ab".repeat(32)}`);
    assert.equal(matchesCoingeckoAddress(decoded, { ethereum: { contract_address: "0x123" } }), null);
  });

  it("rejects buffers not equal to 35 bytes", () => {
    assert.equal(decodeWormholeWrappedMeta(Buffer.alloc(34)), null);
    assert.equal(decodeWormholeWrappedMeta(Buffer.alloc(36)), null);
  });

  it("derives deterministic WrappedMeta PDA and resolves known program labels", () => {
    // SUSHI Wormhole mint on Solana
    const pda = deriveWrappedMetaPda("ChVJXHJmpLkdnPmGquf6d7K5c44jD7m4i91V326t3554");
    assert.ok(pda.length >= 32 && pda.length <= 44);
    assert.equal(
      getKnownProgramLabel(WORMHOLE_TOKEN_BRIDGE_PROGRAM),
      "Wormhole Token Bridge",
    );
    assert.equal(getKnownProgramLabel("UnknownProgram11111111111111111111111111111"), null);
    assert.equal(getKnownProgramLabel(null), null);
  });
});
