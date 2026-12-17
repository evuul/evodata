// Saves a support ticket and updates both Redis indexes in one atomic operation.

import { kvRestRequest } from "./kvClient.js";

// Prepare both indexes before writing because Redis keeps earlier writes if a script fails.
const SAVE_TICKET_SCRIPT = `
local function nextIndex(key, limit)
  local raw = redis.call("GET", key)
  local existing = {}
  if raw then
    local ok, decoded = pcall(cjson.decode, raw)
    if not ok or type(decoded) ~= "table" then
      return nil
    end
    for index, value in pairs(decoded) do
      if type(index) ~= "number" or type(value) ~= "string" then
        return nil
      end
    end
    existing = decoded
  end
  local next = {ARGV[1]}
  for _, value in ipairs(existing) do
    if value ~= ARGV[1] and #next < limit then
      next[#next + 1] = value
    end
  end
  return cjson.encode(next)
end

local globalIndex = nextIndex(KEYS[2], 500)
local userIndex = nextIndex(KEYS[3], 200)
if not globalIndex or not userIndex then
  return redis.error_reply("Invalid support ticket index")
end
redis.call("SET", KEYS[1], ARGV[2])
redis.call("SET", KEYS[2], globalIndex)
redis.call("SET", KEYS[3], userIndex)
return 1
`.trim();

export async function persistSupportTicket(ticket, keys, request = kvRestRequest) {
  const response = await request("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([
      "EVAL", SAVE_TICKET_SCRIPT, "3",
      keys.ticket, keys.globalIndex, keys.userIndex,
      ticket.id, JSON.stringify(ticket),
    ]),
  }, { serviceName: "Support tickets KV", errorCodePrefix: "SUPPORT_TICKETS" });
  if (Number(response?.result) !== 1) throw new Error("Support ticket write failed");
}
