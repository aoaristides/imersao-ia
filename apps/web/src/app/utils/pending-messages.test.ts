import { describe, expect, it } from "vitest";
import { withoutDelivered } from "@/app/utils/pending-messages";

const ana = { id: "p1", name: "Ana Souza", initials: "AS" };
const beto = { id: "p2", name: "Beto Lima", initials: "BL" };

describe("withoutDelivered", () => {
  it("tira a pendente de mesmo client_id e mesmo autor", () => {
    const pending = [
      { clientId: "k1", author: ana, status: "sending" },
      { clientId: "k2", author: ana, status: "failed" },
    ];

    const result = withoutDelivered(pending, { clientId: "k1", author: ana });

    expect(result).toEqual([{ clientId: "k2", author: ana, status: "failed" }]);
  });

  it("mantém as pendentes quando a Mensagem entregue é de outro autor", () => {
    const pending = [{ clientId: "k1", author: ana }];

    const result = withoutDelivered(pending, { clientId: "k1", author: beto });

    expect(result).toEqual(pending);
  });

  it("mantém as pendentes na ordem do envio", () => {
    const pending = [
      { clientId: "k1", author: ana },
      { clientId: "k2", author: ana },
      { clientId: "k3", author: ana },
    ];

    const result = withoutDelivered(pending, { clientId: "k2", author: ana });

    expect(result.map((item) => item.clientId)).toEqual(["k1", "k3"]);
  });
});
