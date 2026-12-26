import { getPinataJwt } from "../config";
import { HttpError } from "../errors";

export interface PinataClient {
  pinJson(name: string, payload: unknown): Promise<{ cid: string; uri: string }>;
}

let overrideClient: PinataClient | null = null;

export function setPinataClientForTests(client: PinataClient | null): void {
  overrideClient = client;
}

export const pinataClient: PinataClient = {
  async pinJson(name: string, payload: unknown): Promise<{ cid: string; uri: string }> {
    if (overrideClient) return overrideClient.pinJson(name, payload);

    const jwt = getPinataJwt();
    if (!jwt) {
      throw new HttpError(
        503,
        "PINATA_NOT_CONFIGURED",
        "PINATA_JWT is not set in backend/.env. Dispute evidence was not pinned."
      );
    }

    const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${jwt}`,
      },
      body: JSON.stringify({
        pinataMetadata: { name },
        pinataContent: payload,
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new HttpError(502, "PINATA_PIN_FAILED", "Pinata rejected the evidence pin", {
        status: response.status,
        details: details.slice(0, 500),
      });
    }

    const body = (await response.json()) as { IpfsHash?: string };
    if (!body.IpfsHash) {
      throw new HttpError(502, "PINATA_PIN_FAILED", "Pinata response did not include IpfsHash");
    }

    return {
      cid: body.IpfsHash,
      uri: `ipfs://${body.IpfsHash}`,
    };
  },
};
