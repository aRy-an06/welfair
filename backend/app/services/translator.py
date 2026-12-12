import asyncio
import httpx

_TRANSLATION_CACHE: dict[tuple[str, str], str] = {}


async def _google_translate_single(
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
            )
            resp.raise_for_status()
            data = resp.json()
            translated = "".join(part[0] for part in data[0] if part and part[0])
            if translated:
                _TRANSLATION_CACHE[key] = translated
                return translated
        except Exception:
            pass
    return text


async def translate_texts(
    texts: list[str],
    target_lang: str,
    source_lang: str = "auto",
) -> dict[str, str]:
    """Translate a list of strings concurrently to target_lang with caching and offline fallback."""
    unique_texts = [t for t in dict.fromkeys(texts) if t and t.strip()]
    if not unique_texts:
        return {}
    if target_lang == "en" and source_lang == "en":
        return {t: t for t in unique_texts}

    results: dict[str, str] = {}
    pending: list[str] = []
    for t in unique_texts:
        cached = _TRANSLATION_CACHE.get((target_lang, t))
        if cached is not None:
            results[t] = cached
        else:
            pending.append(t)

    if not pending:
        return results

    sem = asyncio.Semaphore(15)
    async with httpx.AsyncClient(timeout=15.0) as client:
        translated_list = await asyncio.gather(
            *[_google_translate_single(client, sem, t, target_lang, source_lang) for t in pending]
        )
        for orig, trans in zip(pending, translated_list):
            results[orig] = trans

    return results
