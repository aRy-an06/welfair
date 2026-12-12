import asyncio
import httpx

_TRANSLATION_CACHE: dict[tuple[str, str], str] = {}
_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}


def _needs_translation(text: str, target_lang: str) -> bool:
    if target_lang == "en":
        return any(ord(ch) > 127 for ch in text)
    return True


def _is_meaningful_translation(orig: str, translated: str, target_lang: str) -> bool:
    cleaned = translated.strip()
    if not cleaned:
        return False
    if target_lang != "en" and cleaned.lower() == orig.strip().lower():
        # Pass-through ASCII when translating into a non-English language usually means fallback
        if all(ord(ch) < 128 for ch in orig):
            return False
    return True


async def _google_gtx_raw(
    client: httpx.AsyncClient,
    text: str,
    target_lang: str,
    source_lang: str = "auto",
) -> str | None:
    try:
        resp = await client.get(
            "https://translate.googleapis.com/translate_a/single",
            params={
                "client": "gtx",
                "sl": source_lang,
                "tl": target_lang,
                "dt": "t",
                "q": text,
            },
            headers=_HEADERS,
        )
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list) and data and isinstance(data[0], list):
            translated = "".join(part[0] for part in data[0] if part and part[0])
            return translated or None
    except Exception:
        return None
    return None


async def _mymemory_single(
    client: httpx.AsyncClient,
    text: str,
    target_lang: str,
    source_lang: str = "auto",
) -> str | None:
    sl = "en" if source_lang == "auto" else source_lang
    if sl == target_lang or len(text) > 480:
        return None
    try:
        resp = await client.get(
            "https://api.mymemory.translated.net/get",
            params={"q": text, "langpair": f"{sl}|{target_lang}"},
            headers=_HEADERS,
        )
        resp.raise_for_status()
        data = resp.json()
        translated = (data.get("responseData") or {}).get("translatedText")
        if translated and isinstance(translated, str):
            return translated.strip()
    except Exception:
        return None
    return None


async def _translate_single(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    text: str,
    target_lang: str,
    source_lang: str = "auto",
) -> str:
    key = (target_lang, text)
    if key in _TRANSLATION_CACHE:
        return _TRANSLATION_CACHE[key]

    async with sem:
        gtx = await _google_gtx_raw(client, text, target_lang, source_lang)
        if gtx and _is_meaningful_translation(text, gtx, target_lang):
            _TRANSLATION_CACHE[key] = gtx
            return gtx

        mm = await _mymemory_single(client, text, target_lang, source_lang)
        if mm and _is_meaningful_translation(text, mm, target_lang):
            _TRANSLATION_CACHE[key] = mm
            return mm

    return gtx or text


async def _translate_batch(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    batch: list[str],
    target_lang: str,
    source_lang: str,
) -> dict[str, str]:
    normalized = [" ".join(t.splitlines()).strip() for t in batch]
    joined = "\n".join(normalized)

    async with sem:
        raw = await _google_gtx_raw(client, joined, target_lang, source_lang)

    if raw:
        lines = [ln.strip() for ln in raw.split("\n")]
        if len(lines) == len(batch):
            out: dict[str, str] = {}
            all_valid = True
            for orig, line in zip(batch, lines):
                if not line:
                    all_valid = False
                    break
                if _is_meaningful_translation(orig, line, target_lang):
                    _TRANSLATION_CACHE[(target_lang, orig)] = line
                out[orig] = line
            if all_valid and any(_is_meaningful_translation(o, out[o], target_lang) for o in batch):
                return out

    # Fallback per-item (Google single -> MyMemory)
    singles = await asyncio.gather(
        *[_translate_single(client, sem, t, target_lang, source_lang) for t in batch]
    )
    return dict(zip(batch, singles))


def _chunk_texts(texts: list[str], max_items: int = 16, max_chars: int = 1350) -> list[list[str]]:
    chunks: list[list[str]] = []
    current: list[str] = []
    cur_len = 0
    for item in texts:
        item_len = len(item) + 1
        if current and (len(current) >= max_items or cur_len + item_len > max_chars):
            chunks.append(current)
            current = [item]
            cur_len = item_len
        else:
            current.append(item)
            cur_len += item_len
    if current:
        chunks.append(current)
    return chunks


async def translate_texts(
    texts: list[str],
    target_lang: str,
    source_lang: str = "auto",
) -> dict[str, str]:
    """Translate a list of strings concurrently to target_lang with batching, fallbacks, and caching."""
    unique_texts = [t for t in dict.fromkeys(texts) if t and t.strip()]
    if not unique_texts:
        return {}
    if target_lang == "en" and source_lang == "en":
        return {t: t for t in unique_texts}

    results: dict[str, str] = {}
    pending: list[str] = []
    for t in unique_texts:
        if not _needs_translation(t, target_lang):
            results[t] = t
            continue
        cached = _TRANSLATION_CACHE.get((target_lang, t))
        if cached is not None:
            results[t] = cached
        else:
            pending.append(t)

    if not pending:
        return results

    chunks = _chunk_texts(pending)
    sem = asyncio.Semaphore(6)
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
        chunk_maps = await asyncio.gather(
            *[_translate_batch(client, sem, c, target_lang, source_lang) for c in chunks]
        )
        for m in chunk_maps:
            results.update(m)

    return results
