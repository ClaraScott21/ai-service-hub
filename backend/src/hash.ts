import { keccak256, toBytes } from "viem";
import type { Hex } from "../../shared/types";

/** keccak256 of the UTF-8 acceptance criteria, matching Solidity keccak256(bytes). */
export function hashAcceptanceCriteria(criteria: string): Hex {
  return keccak256(toBytes(criteria));
}
