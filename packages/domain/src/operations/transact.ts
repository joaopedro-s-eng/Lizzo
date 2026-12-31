import { BusinessError } from "../errors";
import { beginTransaction } from "./transaction";
import { postCashMovements } from "../finance/cash-movements";
import { createVariants } from "../inventory/variants";
import { recordTillEvent } from "../finance/till";
import { receiveStock, moveStock } from "../inventory/movements";
import { archiveEntry, changeStatus } from "../records/status";
import { settleSale } from "../sales/settlement";
import { voidSale } from "../sales/void";
import { sell } from "../sales/sell";
import { saveEntry } from "../records/save";

// A prévia e a API usam este cálculo. A API o repete com os registros da
// empresa e só persiste o conjunto devolvido após validar a operação inteira.
export function transact(...args: Parameters<typeof beginTransaction>) {
  const tx = beginTransaction(...args);
  const { op, changes } = tx;
  let creditCashDelta = 0;
  switch (op) {
    case "variants":
      createVariants(tx);
      break;
    case "till":
      recordTillEvent(tx);
      break;
    case "receive":
      receiveStock(tx);
      break;
    case "archive":
      archiveEntry(tx);
      break;
    case "settle":
      creditCashDelta = settleSale(tx);
      break;
    case "status":
      changeStatus(tx);
      break;
    case "void":
      creditCashDelta = voidSale(tx);
      break;
    case "move":
      moveStock(tx);
      break;
    case "sell":
      sell(tx);
      break;
    case "save":
      saveEntry(tx);
      break;
    default:
      throw new BusinessError("Ação inválida.");
  }
  postCashMovements(tx, creditCashDelta);
  return [...changes.values()];
}
