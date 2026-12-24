// Redis keeps the maximum inside one command so concurrent serverless requests cannot regress a peak.
export const STORE_MAX_PEAK_SCRIPT = `
local candidate = cjson.decode(ARGV[1])
local existing = redis.call("GET", KEYS[1])

if existing then
  local ok, current = pcall(cjson.decode, existing)
  if ok and current and tonumber(current.value) and tonumber(current.value) >= tonumber(candidate.value) then
    return existing
  end
end

local serialized = cjson.encode(candidate)
redis.call("SET", KEYS[1], serialized)
return serialized
`;
