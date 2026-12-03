#!/usr/bin/env python3
"""
Kruti Dev 010 -> Unicode Devanagari Converter & Auto-Detector for VYAS ASTRA
"""
import re

# Normalize curly quotes often emitted by PDF extractors in Kruti Dev text
SMART_CHAR_FIX = {
    "\u201d": '"',   # ” -> " (श / ष half-forms)
    "\u201c": '"',
    "\u2019": "'",   # ’ -> '
    "\u2018": "'",
    "\u2013": "-",
    "\u2014": "-",
}

# Ordered longest-first replacement table (Kruti Dev 010 standard)
KD_MAP = [
    ("'", "श्"), ('"', "ष्"),
    ("f,", "िं"), ("fZ", "िर्"),
    ("ksa", "ों"), ("ksaZ", "ोंर्"),
    ("ks", "ो"), ("kS", "ौ"), ("ka", "ां"), ("kW", "ॉ"),
    ("S", "ै"), ("s", "े"), ("a", "ं"), ("W", "ॉ"),
    ("~", "्"),
    ("Q+", "फ़"), ("T+", "ज़"), ("D+", "क़"), ("G+", "ग़"), ("M+", "ड़"), ("<+", "ढ़"),
    ("+", "़"),
    (";", "य"), ("(", "त्र"), (")", "द्ध"), ("=", "त्र"),
    ("?", "घ"), ("\\", "?"),
    ("vk", "आ"), ("vks", "ओ"), ("vkS", "औ"), ("v", "अ"),
    ("bZ", "ई"), ("b", "इ"), ("m", "उ"), ("M", "ड"), ("Å", "ऊ"),
    (",s", "ऐ"), (",", "ए"),
    ("d", "क"), ("D", "क्"),
    ("[k", "ख"), ("[", "ख्"),
    ("x", "ग"), ("X", "ग्"),
    ("?k", "घ"), ("?", "घ्"),
    ("p", "च"), ("P", "च्"),
    ("N", "छ"),
    ("t", "ज"), ("T", "ज्"),
    (">", "झ"), ("÷", "झ्"),
    ("V", "ट"), ("B", "ठ"), ("M", "ड"), ("<", "ढ"),
    (".k", "ण"), (".", "ण्"),
    ("r", "त"), ("R", "त्"),
    ("Fk", "थ"), ("F", "थ्"),
    ("n", "द"),
    ("/k", "ध"), ("/", "ध्"),
    ("u", "न"), ("U", "न्"),
    ("i", "प"), ("I", "प्"),
    ("Q", "फ"), ("¶", "फ्"),
    ("c", "ब"), ("C", "ब्"),
    ("Hk", "भ"), ("H", "भ्"),
    ("e", "म"), ("E", "म्"),
    ("j", "र"),
    ("y", "ल"), ("Y", "ल्"),
    ("o", "व"), ("O", "व्"),
    ("'k", "श"), ("'K", "श"),
    ('"k', "ष"), ('"K', "ष"),
    ("l", "स"), ("L", "स्"),
    ("g", "ह"), ("º", "ह्"),
    ("K", "ज्ञ"), ("{k", "क्ष"), ("{", "क्ष्"),
    ("J", "श्र"),
    ("k", "ा"),
    ("h", "ी"),
    ("q", "ु"),
    ("w", "ू"),
    ("`", "ृ"),
    ("A", "।"),
    ("z", "्र"),
]

# Signature patterns that strongly indicate Kruti Dev ASCII text
KD_SIGNATURES = re.compile(
    r"(dhft,A|gSA|gSaA|esa\s|dk\s|ds\s|dh\s|ls\s|vkSj\s|rFkk\s|T;ksfr|osn|oSfnd|lkfgR;|foLrkj|o\.kZu|mYys\[k|f”k\{kk|f\"k\{kk)"
)
ENG_STOPWORDS = re.compile(r"\b(the|and|that|with|from|this|which|astrology|planet|house)\b", re.I)


def is_krutidev_text(text: str) -> bool:
    if not text or len(text) < 20:
        return False
    # If already mostly Devanagari, don't touch
    dev_chars = sum(1 for c in text if "\u0900" <= c <= "\u097f")
    if dev_chars > len(text) * 0.25:
        return False
    kd_hits = len(KD_SIGNATURES.findall(text))
    eng_hits = len(ENG_STOPWORDS.findall(text))
    return kd_hits >= 2 and kd_hits > eng_hits


def krutidev_to_unicode(text: str) -> str:
    if not text:
        return text
    for k, v in SMART_CHAR_FIX.items():
        text = text.replace(k, v)

    # Pre-handle common Kruti Dev conjuncts
    text = text.replace("Ø", "क्र").replace("ç", "प्र").replace("nz", "द्र")
    text = text.replace("Ù", "त्त").replace("×", "क्त्")

    # Sort map by key length descending for greedy matching
    sorted_map = sorted(KD_MAP, key=lambda kv: len(kv[0]), reverse=True)

    out = []
    i = 0
    n = len(text)
    while i < n:
        # Handle 'f' (छोटी इ की मात्रा) which precedes the consonant in Kruti Dev
        if text[i] == "f":
            i += 1
            # Read next consonant cluster
            cluster = []
            while i < n:
                matched = False
                for k, v in sorted_map:
                    if k == "f":
                        continue
                    if text.startswith(k, i):
                        cluster.append(v)
                        i += len(k)
                        matched = True
                        # Stop after a full consonant (not ending in halant '्') unless followed by matra
                        if not v.endswith("्"):
                            break
                        else:
                            continue
                if not matched or (cluster and not cluster[-1].endswith("्")):
                    break
            out.append("".join(cluster) + "ि")
            continue

        matched = False
        for k, v in sorted_map:
            if k in ("f", "Z"):
                continue
            if text.startswith(k, i):
                out.append(v)
                i += len(k)
                matched = True
                break
        if not matched:
            if text[i] == "Z":
                # Reph 'र्' attaches before the previous consonant cluster
                prev = out.pop() if out else ""
                out.append("र्" + prev)
                i += 1
            else:
                out.append(text[i])
                i += 1

    res = "".join(out)
    # Clean up common halant+aa -> full consonant artifact if any
    res = res.replace("्ा", "")
    # Fix reph placement: move र् before trailing matras/anusvara
    res = re.sub(r"([ािीुूृेैोौ])र्", r"र्\1", res)
    return res


def normalize_maybe_krutidev(text: str) -> tuple[str, bool]:
    if is_krutidev_text(text):
        return krutidev_to_unicode(text), True
    return text, False


if __name__ == "__main__":
    sample = """1- oSfnd lkfgR; dk foLrkj ls o.kZu dhft,A
2- osnkax D;k gS\\ ifBr va”k ds vk/kkj ij fdUgha nks osnkaxksa dk foLrkj ls o.kZu dhft,A
3- dkydze ds vk/kkj ij T;ksfr’k”kkL= ds fodkl dk o.kZu dhft,A
4- T;ksfr’k “kkL= ds mn~Hko vkSj fodkl dk foLrkj ls mYys[k dhft,A
5- lekt esa T;ksfr’k”kkL= dh D;k mi;ksfxrk gS\\ foLrkj ls fyf[k,A
6- fl) dhft, fd T;ksfr’k “kkL= osn dk gh vax gSA
7- f”k{kk ds {ks= esa T;ksfr’k dh D;k mi;ksfxrk gS\\ foLrkj ls mYys[k dhft,A"""
    print("Detected KrutiDev:", is_krutidev_text(sample))
    print(krutidev_to_unicode(sample))
