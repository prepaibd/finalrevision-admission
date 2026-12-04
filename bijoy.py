"""Bijoy (SutonnyMJ) -> Unicode Bengali, wrapping bijoy2unicode with fixes:
missing glyphs (ÿ ø), and reph (©) placement which the library gets wrong."""
import bijoy2unicode.converter as _c

_c.conversionMap["ÿ"] = "ক্ষ"
_c.conversionMap["ø"] = "্ল"
_c.conversionMap["Í"] = "্ত"
_U = _c.Unicode()
_M = ""  # reph marker


def to_unicode(s):
    if not s or not s.strip():
        return s
    core = s.strip()
    lead, trail = s[:len(s) - len(s.lstrip())], s[len(s.rstrip()):]
    return lead + _conv(core) + trail


def _conv(s):
    s = s.replace("©", _M)
    out = _U.convertBijoyToUnicode(s + "⁣⁣").replace("⁣", "")
    while _M in out:
        i = out.index(_M)
        j = 1
        while i - j >= 0:
            if _U.IsBanglaBanjonborno(out[i - j]) and i - j - 1 >= 0 and _U.IsBanglaHalant(out[i - j - 1]):
                j += 2
            elif j == 1 and _U.IsBanglaKar(out[i - j]):
                j += 1
            else:
                break
        out = out[:max(i - j, 0)] + "র্" + out[max(i - j, 0):i] + out[i + 1:]
    return out
