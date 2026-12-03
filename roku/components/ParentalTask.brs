sub init()
    m.top.functionName = "runParental"
end sub
' PBKDF2-HMAC-SHA256, one 32-byte block. Runs only on the Task thread.
function derivePassword(password as String, salt as String) as String
    key = CreateObject("roByteArray")
    key.FromAsciiString(password)
    hmac = CreateObject("roHMAC")
    if hmac.Setup("sha256", key) <> 0 then return ""
    bytes = CreateObject("roByteArray")
    bytes.FromAsciiString(salt)
    bytes.Push(0): bytes.Push(0): bytes.Push(0): bytes.Push(1)
    value = hmac.Process(bytes)
    out = CreateObject("roByteArray")
    for each b in value
        out.Push(b)
    end for
    for iteration = 2 to 120000
        value = hmac.Process(value)
        for i = 0 to 31
            out[i] = (out[i] or value[i]) and not (out[i] and value[i])
        end for
    end for
    return out.ToHexString()
end function
sub runParental()
    req = m.top.request
    result = {success: false, error: "Senha incorreta.", action: req.action}
    registry = CreateObject("roRegistrySection", "LangaTV")
    secret = ParseJson(registry.Read("parentalSecret"))
    now = CreateObject("roDateTime").AsSeconds()
    if Val(registry.Read("parentalRetryAt")) > now
        result.error = "Aguarde um minuto antes de tentar novamente."
    else
        valid = false
        if secret <> invalid then valid = derivePassword(req.password, secret.salt) = secret.hash
        if req.action = "setup"
            if secret = invalid or valid
                if Len(req.newPassword.Trim()) >= 4 and Len(req.newPassword) <= 64
                    salt = CreateObject("roDeviceInfo").GetRandomUUID()
                    hash = derivePassword(req.newPassword, salt)
                    if hash <> ""
                        registry.Write("parentalSecret", FormatJson({salt: salt, hash: hash}))
                        result.success = true
                    end if
                else
                    result.error = "Use uma senha de 4 a 64 caracteres."
                end if
            end if
        else
            result.success = valid
        end if
        if result.success
            registry.Write("parentalFailures", "0")
        else
            failures = Val(registry.Read("parentalFailures")) + 1
            if failures >= 5
                registry.Write("parentalRetryAt", (now + 60).ToStr())
                failures = 0
            end if
            registry.Write("parentalFailures", failures.ToStr())
        end if
        registry.Flush()
    end if
    m.top.result = result
end sub
