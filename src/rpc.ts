// RPC-контракт opencode-prompt-fixer для типизированных клиентов и GUI (id: "u-prompt-fixer").
import { Rpc } from "@opencode/plugin/rpc"
import { RPC_ID, RPC_VERSION, RPC_METHODS, RPC_DEFINITION } from "./rpc-contract.mjs"

export const PromptFixerRpc = Rpc.define(RPC_DEFINITION)

export { RPC_ID, RPC_VERSION, RPC_METHODS, RPC_DEFINITION }
